import { MAX_TASK_NOTES_LENGTH } from '@myactivity/shared/domain/constants';
import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extension-placeholder';
import { Image } from '@tiptap/extension-image';
import { Extension } from '@tiptap/core';
import { Fragment, Slice } from '@tiptap/pm/model';
import { Plugin, TextSelection } from '@tiptap/pm/state';
import {
  clipboardContainsFormatting,
  normalizeDescriptionContent,
  normalizePastedCheckboxes,
} from './task-description-markdown';

const DescriptionLimit = Extension.create({
  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin({
        filterTransaction(transaction, state) {
          if (!transaction.docChanged) return true;
          const markdown = editor.markdown;
          if (!markdown) return true;
          const next = markdown.serialize(transaction.doc.toJSON());
          if (next.length <= MAX_TASK_NOTES_LENGTH) return true;
          return next.length < markdown.serialize(state.doc.toJSON()).length;
        },
      }),
    ];
  },
});

export function TaskDescription({
  initialValue,
  disabled,
  onChange,
}: {
  initialValue: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        link: { openOnClick: true, autolink: true, markdownLinks: true },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit,
      Image,
      Placeholder.configure({ placeholder: 'Add notes…' }),
      Markdown.configure({ markedOptions: { breaks: true } }),
      DescriptionLimit,
    ],
    content: initialValue,
    contentType: 'markdown',
    editorProps: {
      transformPastedHTML: normalizePastedCheckboxes,
      handlePaste(_view, event): boolean {
        const clipboard = event.clipboardData;
        if (
          !editor ||
          !clipboard ||
          clipboardContainsFormatting(clipboard.getData('text/html'))
        )
          return false;
        const text = clipboard.getData('text/plain');
        if (
          !/^(?:\s*(?:[-*+] |\d+\. |#{1,6} |> |```))|\[[^\]]+\]\([^)]+\)/m.test(
            text,
          )
        )
          return false;
        event.preventDefault();
        return editor.commands.insertContent(text, { contentType: 'markdown' });
      },
      transformPasted(slice) {
        if (!editor) return slice;
        const content = normalizeDescriptionContent(
          slice.content,
          editor.schema,
        );
        return content.eq(slice.content)
          ? slice
          : new Slice(content, slice.openStart, slice.openEnd);
      },
      handleKeyDown(view, event): boolean {
        if (event.key !== ' ' || event.isComposing || !editor) return false;
        const { $from, empty } = view.state.selection;
        const match = /^\[([ xX])\]$/.exec($from.parent.textContent);
        if (!empty || !match || $from.parentOffset !== match[0].length)
          return false;
        let depth = $from.depth;
        while (depth > 0 && $from.node(depth).type.name !== 'bulletList')
          depth--;
        if (!depth) return false;

        const listPos = $from.before(depth);
        const itemIndex = $from.index(depth);
        const transaction = view.state.tr.insertText(' ', $from.pos);
        const list = transaction.doc.nodeAt(listPos);
        if (!list) return false;
        const content = normalizeDescriptionContent(
          Fragment.from(list),
          view.state.schema,
        );
        let index = 0;
        let cursor: number | undefined;
        content.forEach((group, groupOffset) => {
          group.forEach((_item, itemOffset) => {
            if (index++ === itemIndex)
              cursor = listPos + groupOffset + itemOffset + 3;
          });
        });
        if (cursor === undefined || content.eq(Fragment.from(list)))
          return false;
        transaction.replaceWith(listPos, listPos + list.nodeSize, content);
        transaction.setSelection(TextSelection.create(transaction.doc, cursor));
        event.preventDefault();
        view.dispatch(transaction.scrollIntoView());
        return true;
      },
      attributes: {
        'aria-label': 'Notes',
        'aria-multiline': 'true',
        role: 'textbox',
        class: 'task-description-editor outline-none',
      },
    },
    onCreate: ({ editor }) => {
      const content = normalizeDescriptionContent(
        editor.state.doc.content,
        editor.schema,
      );
      if (!content.eq(editor.state.doc.content))
        editor.commands.setContent(editor.state.doc.copy(content), {
          emitUpdate: false,
        });
    },
    onUpdate: ({ editor }) => onChange(editor.getMarkdown()),
  });

  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [disabled, editor]);

  return (
    <EditorContent
      editor={editor}
      className="composer-note-preview mt-1 max-h-52 overflow-y-auto text-sm leading-6 [overflow-wrap:anywhere]"
    />
  );
}
