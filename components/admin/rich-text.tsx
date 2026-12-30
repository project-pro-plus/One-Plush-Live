"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Quote, Redo2, Undo2 } from "lucide-react";
import { useId } from "react";
import { cn } from "cn";
import { promptDialog } from "@/components/ui/confirm-dialog";

/**
 * Rich text for descriptions, pages and journal posts. Only simple formatting is offered;
 * the server cleans the HTML again before saving it.
 */
export function RichText({
  label,
  value,
  onChange,
  hint,
  error,
  minHeight = "10rem",
}: {
  label: string;
  value: string;
  onChange: (html: string) => void;
  hint?: string;
  error?: string;
  minHeight?: string;
}) {
  const id = useId();
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: true, protocols: ["https", "mailto", "tel"] },
      }),
    ],
    content: value,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        id,
        "aria-labelledby": `${id}-label`,
        class: "prose-admin min-h-[var(--rt-h)] px-3 py-2 text-sm leading-relaxed outline-none",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e && {
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        h2: e.isActive("heading", { level: 2 }),
        h3: e.isActive("heading", { level: 3 }),
        ul: e.isActive("bulletList"),
        ol: e.isActive("orderedList"),
        quote: e.isActive("blockquote"),
        link: e.isActive("link"),
      },
  });
  const tools = editor && [
    { Icon: Bold, label: "Bold", on: state?.bold, run: () => editor.chain().focus().toggleBold().run() },
    { Icon: Italic, label: "Italic", on: state?.italic, run: () => editor.chain().focus().toggleItalic().run() },
    {
      Icon: Heading2,
      label: "Heading",
      on: state?.h2,
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      Icon: Heading3,
      label: "Small heading",
      on: state?.h3,
      run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    { Icon: List, label: "Bullet list", on: state?.ul, run: () => editor.chain().focus().toggleBulletList().run() },
    {
      Icon: ListOrdered,
      label: "Numbered list",
      on: state?.ol,
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    { Icon: Quote, label: "Quote", on: state?.quote, run: () => editor.chain().focus().toggleBlockquote().run() },
    {
      Icon: Link2,
      label: "Link",
      on: state?.link,
      run: async () => {
        const prev = editor.getAttributes("link").href as string | undefined;
        const href = await promptDialog({
          title: prev ? "Edit link" : "Add a link",
          message: "Leave it empty to remove the link.",
          label: "Link address",
          placeholder: "https://… or /page",
          defaultValue: prev ?? "",
          confirmLabel: "Save link",
        });
        if (href === null) return;
        if (!href) editor.chain().focus().unsetLink().run();
        else editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
      },
    },
    { Icon: Undo2, label: "Undo", run: () => editor.chain().focus().undo().run() },
    { Icon: Redo2, label: "Redo", run: () => editor.chain().focus().redo().run() },
  ];
  return (
    <div>
      <p id={`${id}-label`} className="mb-1.5 block text-[0.66rem] font-medium tracking-[0.12em] text-ink uppercase">
        {label}
      </p>
      <div
        className={cn("border bg-white focus-within:border-ink", error ? "border-danger" : "border-line")}
        style={{ "--rt-h": minHeight } as React.CSSProperties}
      >
        <div
          role="toolbar"
          aria-label={`${label} formatting`}
          className="flex flex-wrap gap-0.5 border-b border-line p-1"
        >
          {tools?.map(({ Icon, label: l, on, run }) => (
            <button
              key={l}
              type="button"
              onClick={run}
              aria-label={l}
              aria-pressed={on ?? undefined}
              title={l}
              className={cn("grid size-8 place-items-center hover:bg-sand", on && "bg-sand")}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
        <EditorContent editor={editor} />
      </div>
      {hint && !error && <p className="mt-1 text-xs text-taupe-strong">{hint}</p>}
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
