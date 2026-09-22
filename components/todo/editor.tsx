'use client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form } from '@/components/ui/form';
import { Field, FieldLabel } from '@/components/ui/field';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold,
  Italic,
  Strikethrough,
  List,
  ListOrdered,
  ListTodo,
  Code,
  Heading2,
  Link as LinkIcon,
} from 'lucide-react';
import type { Doc } from '@/lib/core/types';
import { useEffect, useRef, useState } from 'react';
import { Modal } from './primitives';
export function DescriptionEditor({
  value,
  onChange,
}: {
  value: Doc;
  onChange: (doc: Doc) => void;
}) {
  const change = useRef(onChange);
  useEffect(() => {
    change.current = onChange;
  }, [onChange]);
  const [link, setLink] = useState<string | null>(null);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        link: { openOnClick: false, protocols: ['http', 'https', 'mailto'] },
      }),
      TaskList,
      TaskItem.configure({
        nested: false,
        HTMLAttributes: { 'data-type': 'taskItem' },
      }),
      Placeholder.configure({ placeholder: 'Description' }),
    ],
    content: value,
    editorProps: {
      attributes: {
        'aria-label': 'Task description',
        class: 'description-editor',
      },
    },
    onUpdate: ({ editor }) => change.current(editor.getJSON() as Doc),
  });
  useEffect(() => {
    if (
      editor &&
      !editor.isFocused &&
      JSON.stringify(editor.getJSON()) !== JSON.stringify(value)
    )
      editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);
  if (!editor) return <div className="editor-loading">Loading editor…</div>;
  const buttons = [
    {
      label: 'Bold',
      icon: Bold,
      active: 'bold',
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: 'Italic',
      icon: Italic,
      active: 'italic',
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: 'Strikethrough',
      icon: Strikethrough,
      active: 'strike',
      run: () => editor.chain().focus().toggleStrike().run(),
    },
    {
      label: 'Heading',
      icon: Heading2,
      active: 'heading',
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: 'Bulleted list',
      icon: List,
      active: 'bulletList',
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: 'Numbered list',
      icon: ListOrdered,
      active: 'orderedList',
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      label: 'Description checklist',
      icon: ListTodo,
      active: 'taskList',
      run: () => editor.chain().focus().toggleTaskList().run(),
    },
    {
      label: 'Code block',
      icon: Code,
      active: 'codeBlock',
      run: () => editor.chain().focus().toggleCodeBlock().run(),
    },
    {
      label: 'Link',
      icon: LinkIcon,
      active: 'link',
      run: () => setLink(editor.getAttributes('link').href ?? ''),
    },
  ];
  return (
    <div className="rich-editor">
      <div className="editor-toolbar" aria-label="Description formatting">
        {buttons.map((b) => (
          <Button
            variant="ghost"
            key={b.label}
            aria-label={b.label}
            title={b.label}
            aria-pressed={editor.isActive(b.active)}
            className="icon-button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={b.run}
          >
            <b.icon size={15} />
          </Button>
        ))}
      </div>
      <EditorContent editor={editor} />
      <Modal
        open={link !== null}
        onClose={() => setLink(null)}
        title="Add a link"
      >
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            if (link && /^(https?:\/\/|mailto:|\/\?task=)/i.test(link))
              editor
                .chain()
                .focus()
                .extendMarkRange('link')
                .setLink({ href: link })
                .run();
            else if (!link) editor.chain().focus().unsetLink().run();
            setLink(null);
          }}
        >
          <Field>
            <FieldLabel htmlFor="editor-field-0">
              Web or email address
            </FieldLabel>
            <Input
              id="editor-field-0"
              type="text"
              value={link ?? ''}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://"
            />
          </Field>
          <Button variant="default" type="submit" className="primary">
            Save link
          </Button>
        </Form>
      </Modal>
    </div>
  );
}
