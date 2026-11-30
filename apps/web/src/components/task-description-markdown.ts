import {
  Fragment,
  type Node as ProseMirrorNode,
  type Schema,
} from '@tiptap/pm/model';

// Recover Markdown that was pasted as rich text by an earlier editor. In that
// form the URL may already be linked while the surrounding syntax is literal.
function normalizeParagraph(node: ProseMirrorNode, schema: Schema) {
  const text = node.textBetween(0, node.content.size, '\n', '\ufffc');
  const pattern = /\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/gi;
  const link = schema.marks.link;
  if (!link) return node;

  let offset = 0;
  let content = Fragment.empty;
  for (const match of text.matchAll(pattern)) {
    const start = match.index;
    const end = start + match[0].length;
    if (start > 0 && text[start - 1] === '!') continue;
    let inCode = false;
    node.nodesBetween(start, end, (child) => {
      if (!child.isText || child.marks.some((mark) => mark.type.spec.code))
        inCode = true;
    });
    if (inCode) continue;
    let parsed: URL;
    try {
      parsed = new URL(match[2]);
    } catch {
      continue;
    }
    if (!['http:', 'https:', 'mailto:'].includes(parsed.protocol)) continue;

    content = content.append(node.content.cut(offset, start));
    const label = node.content.cut(start + 1, start + 1 + match[1].length);
    const linkMark = link.create({ href: match[2] });
    const linked: ProseMirrorNode[] = [];
    label.forEach((part) => {
      if (!part.isText || !part.text) return;
      linked.push(
        schema.text(
          part.text,
          linkMark.addToSet(part.marks.filter((mark) => mark.type !== link)),
        ),
      );
    });
    content = content.append(Fragment.fromArray(linked));
    offset = end;
  }
  if (!offset) return node;
  return node.copy(content.append(node.content.cut(offset)));
}

function normalizeNode(
  node: ProseMirrorNode,
  schema: Schema,
): ProseMirrorNode[] {
  if (node.isText || node.type.spec.code) return [node];
  if (node.type.name === 'paragraph') return [normalizeParagraph(node, schema)];

  const children: ProseMirrorNode[] = [];
  node.forEach((child) => children.push(...normalizeNode(child, schema)));
  if (node.type.name !== 'bulletList')
    return [node.copy(Fragment.fromArray(children))];

  const taskList = schema.nodes.taskList;
  const taskItem = schema.nodes.taskItem;
  if (!taskList || !taskItem) return [node.copy(Fragment.fromArray(children))];
  const groups: ProseMirrorNode[] = [];
  let group: ProseMirrorNode[] = [];
  let groupIsTask = false;
  function flush() {
    if (!group.length) return;
    const type = groupIsTask ? taskList : node.type;
    groups.push(type.create(groupIsTask ? undefined : node.attrs, group));
    group = [];
  }
  for (const item of children) {
    const paragraph = item.firstChild;
    const match =
      paragraph?.type.name === 'paragraph'
        ? /^\[([ xX])\](?:[ \t]+|$)/.exec(paragraph.textContent)
        : null;
    let converted: ProseMirrorNode | null = null;
    if (match && paragraph) {
      const blocks: ProseMirrorNode[] = [
        paragraph.copy(paragraph.content.cut(match[0].length)),
      ];
      item.forEach((child, _offset, index) => {
        if (index > 0) blocks.push(child);
      });
      const content = Fragment.fromArray(blocks);
      if (taskItem.validContent(content))
        converted = taskItem.create(
          { checked: match[1].toLowerCase() === 'x' },
          content,
        );
    }
    const isTask = Boolean(converted);
    if (group.length && groupIsTask !== isTask) flush();
    groupIsTask = isTask;
    group.push(converted ?? item);
  }
  flush();
  return groups;
}

export function normalizeDescriptionContent(content: Fragment, schema: Schema) {
  const children: ProseMirrorNode[] = [];
  content.forEach((node) => children.push(...normalizeNode(node, schema)));
  return Fragment.fromArray(children);
}

export function clipboardContainsFormatting(html: string) {
  if (!html) return false;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  if (
    doc.body.querySelector(
      'strong, b, em, i, u, s, del, ul, ol, blockquote, pre, code, img, table, h1, h2, h3, h4, h5, h6, input',
    )
  )
    return true;
  // Some clipboard sources linkify a URL inside otherwise literal Markdown.
  // A labelled rich-text link, however, carries information plain text loses.
  return Array.from(doc.body.querySelectorAll('a[href]')).some(
    (anchor) => anchor.textContent?.trim() !== anchor.getAttribute('href'),
  );
}

// Common rich-text sources use native checkboxes inside ordinary list items.
// Preserve their state before the editor's HTML parser discards the inputs.
export function normalizePastedCheckboxes(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let changed = false;
  for (const item of doc.body.querySelectorAll('ul > li')) {
    if (
      item.getAttribute('data-type') === 'taskItem' ||
      item.parentElement?.getAttribute('data-type') === 'taskList'
    )
      continue;
    const input = item.querySelector<HTMLInputElement>(
      ':scope > input[type="checkbox"], :scope > label > input[type="checkbox"]',
    );
    if (!input) continue;
    const checked = input.checked;
    const label = input.parentElement;
    input.remove();
    if (label?.tagName === 'LABEL' && !label.textContent?.trim())
      label.remove();
    const first = Array.from(item.childNodes).find(
      (node) => node.nodeType !== Node.TEXT_NODE || node.textContent?.trim(),
    );
    const container = first instanceof HTMLParagraphElement ? first : item;
    container.insertBefore(
      doc.createTextNode(checked ? '[x] ' : '[ ] '),
      container.firstChild,
    );
    changed = true;
  }
  return changed ? doc.body.innerHTML : html;
}
