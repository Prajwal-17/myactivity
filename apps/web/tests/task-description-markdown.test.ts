import { describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Markdown } from '@tiptap/markdown';
import { normalizeDescriptionContent } from '../src/components/task-description-markdown';

function editorFor(markdown: string) {
  return new Editor({
    element: null,
    extensions: [
      StarterKit,
      TaskList,
      TaskItem.configure({ nested: true }),
      Markdown,
    ],
    content: markdown,
    contentType: 'markdown',
  });
}

describe('description Markdown recovery', () => {
  it('repairs mixed lists and links while preserving nested content and marks', () => {
    const editor = editorFor(
      [
        '- Keep **bold**',
        '- \\[ \\] Todo',
        '  - Nested detail',
        '- \\[x\\] Done',
        '- Last item',
        '',
        'Visit \\[Website\\]([https://example.com](https://example.com)).',
      ].join('\n'),
    );
    const normalized = normalizeDescriptionContent(
      editor.state.doc.content,
      editor.schema,
    );
    const doc = editor.state.doc.copy(normalized);
    expect(doc.type.validContent(doc.content)).toBe(true);
    expect(doc.childCount).toBe(4);
    expect(doc.child(0).type.name).toBe('bulletList');
    expect(doc.child(1).type.name).toBe('taskList');
    expect(doc.child(1).child(0).attrs.checked).toBe(false);
    expect(doc.child(1).child(1).attrs.checked).toBe(true);
    expect(doc.child(1).textContent).toContain('Nested detail');
    expect(doc.child(2).textContent).toContain('Last item');
    expect(
      doc.child(0).firstChild?.firstChild?.lastChild?.marks[0]?.type.name,
    ).toBe('bold');
    expect(doc.child(3).textContent).toBe('Visit Website.');
    expect(doc.child(3).child(1).marks[0].attrs.href).toBe(
      'https://example.com',
    );
    expect(
      normalizeDescriptionContent(normalized, editor.schema).eq(normalized),
    ).toBe(true);
    editor.destroy();
  });

  it('leaves fenced code and unsafe link syntax as text', () => {
    const editor = editorFor(
      [
        '```',
        '- [ ] example',
        '[bad](https://example.com)',
        '```',
        '',
        '\\[bad\\](javascript:alert)',
      ].join('\n'),
    );
    const normalized = normalizeDescriptionContent(
      editor.state.doc.content,
      editor.schema,
    );
    expect(normalized.eq(editor.state.doc.content)).toBe(true);
    editor.destroy();
  });
});
