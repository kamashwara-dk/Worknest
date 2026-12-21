'use client';

import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold, Code, Heading1, Heading2, Heading3, Italic, List, ListOrdered, Minus, Redo, TextQuote, Undo,
} from 'lucide-react';
import { IconButton } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      h1: e.isActive('heading', { level: 1 }),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bullets: e.isActive('bulletList'),
      numbers: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      code: e.isActive('codeBlock'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();

  const buttons = [
    { label: 'Large heading', icon: Heading1, active: state.h1, act: () => run().toggleHeading({ level: 1 }).run() },
    { label: 'Medium heading', icon: Heading2, active: state.h2, act: () => run().toggleHeading({ level: 2 }).run() },
    { label: 'Small heading', icon: Heading3, active: state.h3, act: () => run().toggleHeading({ level: 3 }).run() },
    { label: 'Bold', icon: Bold, active: state.bold, act: () => run().toggleBold().run() },
    { label: 'Italic', icon: Italic, active: state.italic, act: () => run().toggleItalic().run() },
    { label: 'Bulleted list', icon: List, active: state.bullets, act: () => run().toggleBulletList().run() },
    { label: 'Numbered list', icon: ListOrdered, active: state.numbers, act: () => run().toggleOrderedList().run() },
    { label: 'Quote', icon: TextQuote, active: state.quote, act: () => run().toggleBlockquote().run() },
    { label: 'Code block', icon: Code, active: state.code, act: () => run().toggleCodeBlock().run() },
    { label: 'Divider', icon: Minus, act: () => run().setHorizontalRule().run() },
    { label: 'Undo', icon: Undo, disabled: !state.canUndo, act: () => run().undo().run() },
    { label: 'Redo', icon: Redo, disabled: !state.canRedo, act: () => run().redo().run() },
  ];

  return (
    <div role="group" aria-label="Formatting" className="sticky top-14 z-10 short:top-12 mb-5 flex gap-0.5 overflow-x-auto border-y border-line bg-page py-1">
      {buttons.map(({ label, icon: Icon, active, disabled, act }) => (
        <IconButton
          key={label}
          label={label}
          size="icon-sm"
          disabled={disabled}
          aria-pressed={active}
          onMouseDown={(e) => e.preventDefault()}
          onClick={act}
          className={cn(active && 'bg-teal-wash text-ink')}
        >
          <Icon size={17} />
        </IconButton>
      ))}
    </div>
  );
}

/** `content` is only the starting point; the editor owns the text after that. */
export function DocumentEditor({
  content, editable, onChange,
}: {
  content: string;
  editable: boolean;
  onChange: (html: string) => void;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [StarterKit, Placeholder.configure({ placeholder: 'Start writing' })],
    content,
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
    editorProps: { attributes: { 'aria-label': 'Document text' } },
  });

  if (!editor) return null;
  return (
    <>
      {editable && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
    </>
  );
}
