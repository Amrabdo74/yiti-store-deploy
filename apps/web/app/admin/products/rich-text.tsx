"use client";

import { useEffect, useRef, useState } from "react";
import { fieldLabel } from "../ui";

/**
 * The description editor.
 *
 * The old admin gives this field a formatting toolbar (Summernote) and the shop
 * is used to writing descriptions as text with lists and links, not as markup.
 * This is the same idea without a dependency: a contenteditable area with the
 * controls that matter for a product description, a source view for whoever
 * wants the HTML, and one hidden input carrying the HTML into the form.
 */

type Command = { label: string; title: string; run: () => void; active?: boolean };

export function RichTextEditor({
  name,
  defaultValue,
  label = "الوصف",
}: {
  name: string;
  defaultValue: string;
  label?: string;
}) {
  const editor = useRef<HTMLDivElement | null>(null);
  const [html, setHtml] = useState(defaultValue);
  const [source, setSource] = useState(false);

  // The editable area owns its own DOM, so it is filled once and never
  // re-rendered from state while the person is typing in it.
  useEffect(() => {
    if (editor.current && editor.current.innerHTML !== defaultValue) {
      editor.current.innerHTML = defaultValue;
    }
  }, [defaultValue]);

  function sync() {
    if (editor.current) setHtml(editor.current.innerHTML);
  }

  function exec(command: string, value?: string) {
    editor.current?.focus();
    document.execCommand(command, false, value);
    sync();
  }

  const commands: Command[] = [
    { label: "B", title: "عريض", run: () => exec("bold") },
    { label: "I", title: "مائل", run: () => exec("italic") },
    { label: "U", title: "تحته خط", run: () => exec("underline") },
    { label: "H", title: "عنوان", run: () => exec("formatBlock", "h2") },
    { label: "¶", title: "فقرة", run: () => exec("formatBlock", "p") },
    { label: "•", title: "قائمة نقطية", run: () => exec("insertUnorderedList") },
    { label: "1.", title: "قائمة مرقمة", run: () => exec("insertOrderedList") },
    {
      label: "🔗",
      title: "رابط",
      run: () => {
        const url = window.prompt("عنوان الرابط (https://...)");
        if (url) exec("createLink", url);
      },
    },
    {
      label: "⨯",
      title: "إزالة التنسيق",
      run: () => exec("removeFormat"),
    },
  ];

  return (
    <div className="block text-sm sm:col-span-2">
      <span className={fieldLabel}>{label}</span>
      <div className="mt-1 overflow-hidden rounded-[var(--radius-control)] border border-line bg-surface">
        <div className="flex flex-wrap items-center gap-1 border-b border-line bg-canvas px-1.5 py-1">
          {!source
            ? commands.map((command) => (
                <button
                  key={command.title}
                  type="button"
                  title={command.title}
                  aria-label={command.title}
                  onClick={command.run}
                  className="inline-flex h-7 min-w-7 items-center justify-center rounded px-1.5 text-xs font-medium text-ink-soft hover:bg-surface hover:text-ink"
                >
                  {command.label}
                </button>
              ))
            : null}
          <button
            type="button"
            onClick={() => {
              if (source) {
                // Coming back from source: the textarea's text becomes the markup.
                if (editor.current) editor.current.innerHTML = html;
              } else {
                sync();
              }
              setSource((current) => !current);
            }}
            className="ms-auto inline-flex h-7 items-center rounded px-2 text-xs text-brand-700 hover:bg-surface"
          >
            {source ? "معاينة" : "HTML"}
          </button>
        </div>

        {source ? (
          <textarea
            value={html}
            onChange={(event) => setHtml(event.target.value)}
            rows={8}
            dir="ltr"
            spellCheck={false}
            className="block w-full resize-y bg-surface px-3 py-2 font-mono text-xs text-ink-soft outline-none"
          />
        ) : (
          <div
            ref={editor}
            contentEditable
            dir="auto"
            onInput={sync}
            onBlur={sync}
            suppressContentEditableWarning
            className="min-h-40 max-w-none px-3 py-2 text-sm leading-7 text-ink outline-none [&_a]:text-brand-700 [&_a]:underline [&_h2]:mt-2 [&_h2]:text-base [&_h2]:font-semibold [&_li]:my-1 [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5"
          />
        )}
      </div>
      <input type="hidden" name={name} value={html} readOnly />
    </div>
  );
}
