import {
  MAX_ATTACHMENT_SIZE,
  isPreviewableImageType,
} from '@myactivity/shared/domain/constants';
import {
  taskClipboardText,
  type CopyableTask,
} from '@myactivity/shared/domain/task-copy';
import { useStore } from '@/src/store';
import { toast } from 'sonner';
import { readTaskFile, taskFiles } from './attachment-transfer';
import { downloadUrl } from './files';

export type ClipboardTask = CopyableTask & { id?: string };

let copyVersion = 0;

function dataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read the attachment.'));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function pastedTaskImages(html: string) {
  const content = document.createElement('template');
  content.innerHTML = html;
  return Array.from(content.content.querySelectorAll('img')).flatMap(
    (image) => {
      const src = image.getAttribute('src') ?? '';
      const data = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/]+=*)$/i.exec(
        src,
      );
      if (
        !data ||
        !isPreviewableImageType(data[1]) ||
        data[2].length > Math.ceil(MAX_ATTACHMENT_SIZE / 3) * 4
      )
        return [];
      try {
        const bytes = Uint8Array.from(atob(data[2]), (byte) =>
          byte.charCodeAt(0),
        );
        return [
          new File([bytes], image.alt || 'pasted.' + data[1].split('/')[1], {
            type: data[1],
          }),
        ];
      } catch {
        return [];
      }
    },
  );
}

async function clipboardPng(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    if (blob.type === 'image/png') return blob;
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare the clipboard image.');
    context.drawImage(bitmap, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((png) => {
        if (png) resolve(png);
        else reject(new Error('Could not prepare the clipboard image.'));
      });
    });
  } finally {
    bitmap.close();
  }
}

export async function copyTasks(
  tasks: ClipboardTask[],
  uncheckedOnly = false,
  hideCompletedSubtasks = false,
) {
  const version = ++copyVersion;
  const { user, hasAttachments } = useStore.getState();
  const account = user?.id;
  const textFor = (items: ClipboardTask[]) =>
    taskClipboardText(items, uncheckedOnly, hideCompletedSubtasks);
  const included = uncheckedOnly ? tasks.filter((task) => !task.done) : tasks;
  const text = textFor(included);
  const clipboard = navigator.clipboard;
  const hasFiles = included.some(({ id }) => id && hasAttachments[id]);
  if (
    !account ||
    !hasFiles ||
    !clipboard?.write ||
    typeof ClipboardItem === 'undefined'
  ) {
    try {
      await clipboard.writeText(text);
      if (hasFiles)
        toast.warning(
          'Copied task text. Clipboard attachments are unavailable.',
        );
      else toast.success('Copied to clipboard');
    } catch {
      toast.error('Could not copy. Allow clipboard access and try again.');
    }
    return;
  }

  const progress = toast.loading('Preparing task attachments…');
  const signal = AbortSignal.timeout(15000);
  let incomplete = false;
  const content = document.createElement('div');
  let firstImage: Blob | undefined;
  for (const task of included) {
    const block = document.createElement('pre');
    block.textContent = textFor([task]);
    content.append(block);
    if (!task.id || !hasAttachments[task.id]) continue;
    if (version !== copyVersion || useStore.getState().user?.id !== account)
      break;

    const attachments = await taskFiles(task.id, signal).catch(() => {
      incomplete = true;
      return [];
    });
    for (const attachment of attachments) {
      try {
        if (isPreviewableImageType(attachment.contentType)) {
          const blob = await readTaskFile(attachment, account, signal);
          const image = document.createElement('img');
          image.alt = attachment.fileName;
          image.src = await dataUrl(blob);
          content.append(image);
          firstImage ??= blob;
        } else {
          const link = document.createElement('a');
          link.textContent = attachment.fileName;
          link.href = new URL(downloadUrl(attachment.id), location.origin).href;
          content.append(link, document.createElement('br'));
        }
      } catch {
        incomplete = true;
      }
    }
  }

  const formats: Record<string, Blob> = {
    'text/html': new Blob([content.outerHTML], { type: 'text/html' }),
    'text/plain': new Blob([text], { type: 'text/plain' }),
  };
  if (firstImage) {
    try {
      formats['image/png'] = await clipboardPng(firstImage);
    } catch {
      // The original image is still available in the rich-text format.
    }
  }

  async function write(retry = false) {
    if (version !== copyVersion) {
      toast.dismiss(progress);
      return;
    }
    const status = { id: progress, action: undefined };
    if (useStore.getState().user?.id !== account) {
      toast.error('The account changed. Copy the task again.', status);
      return;
    }
    try {
      await clipboard.write([new ClipboardItem(formats)]);
      if (incomplete)
        toast.warning(
          'Copied available content. Some attachments could not be loaded.',
          status,
        );
      else toast.success('Copied to clipboard', status);
    } catch (error) {
      if (
        !retry &&
        error instanceof DOMException &&
        error.name === 'NotAllowedError'
      ) {
        // Some browsers require a fresh click after attachment downloads.
        toast.info('Task is ready to copy', {
          id: progress,
          duration: 12000,
          action: {
            label: 'Copy now',
            onClick: (event) => {
              event.preventDefault();
              toast.loading('Copying task…', status);
              void write(true);
            },
          },
        });
      } else {
        toast.error(
          'Could not copy. Allow clipboard access and try again.',
          status,
        );
      }
    }
  }

  await write();
}
