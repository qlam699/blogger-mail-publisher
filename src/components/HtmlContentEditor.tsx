"use client";

import { useEffect, useRef, useState } from "react";
import { htmlToMarkdown, markdownToHtml } from "@/lib/markdown";

type EditorView = "visual" | "html" | "markdown";

interface HtmlContentEditorProps {
  value: string;
  onChange: (html: string) => void;
  className?: string;
  placeholder?: string;
}

function stripScripts(html: string): string {
  return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
}

function ToolbarButton({
  label,
  title,
  onClick,
}: {
  label: string;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
    >
      {label}
    </button>
  );
}

export function HtmlContentEditor({
  value,
  onChange,
  className = "",
  placeholder = "<p>Mở đầu...</p>\n<h2>Mục 1</h2>\n<p>...</p>",
}: HtmlContentEditorProps) {
  const [view, setView] = useState<EditorView>("visual");
  const [markdown, setMarkdown] = useState("");
  const [focused, setFocused] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const focusedRef = useRef(false);
  const lastEmittedRef = useRef(value);

  useEffect(() => {
    const el = editorRef.current;
    if (!el || view !== "visual") return;
    if (focusedRef.current) return;
    if (value === lastEmittedRef.current && el.innerHTML === value) return;
    el.innerHTML = value || "";
    lastEmittedRef.current = value;
  }, [value, view]);

  function emitHtml(html: string) {
    const cleaned = stripScripts(html);
    lastEmittedRef.current = cleaned;
    onChange(cleaned);
  }

  function readVisualHtml(): string {
    return stripScripts(editorRef.current?.innerHTML ?? "");
  }

  function switchView(next: EditorView) {
    if (next === view) return;

    let currentHtml = value;
    if (view === "visual") {
      currentHtml = readVisualHtml();
      emitHtml(currentHtml);
    }

    if (next === "markdown") {
      setMarkdown(htmlToMarkdown(currentHtml));
    }

    if (next === "visual") {
      const html = stripScripts(value);
      lastEmittedRef.current = html;
      requestAnimationFrame(() => {
        const el = editorRef.current;
        if (el) el.innerHTML = html || "";
      });
    }

    setView(next);
  }

  function runCommand(command: string, commandValue?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    emitHtml(readVisualHtml());
  }

  function insertLink() {
    const url = window.prompt("URL liên kết:");
    if (!url?.trim()) return;
    runCommand("createLink", url.trim());
  }

  const isEmptyVisual = !value.replace(/<br\s*\/?>/gi, "").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, "").trim();

  return (
    <div className={`overflow-hidden rounded-xl border border-zinc-300 dark:border-zinc-700 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="inline-flex rounded-lg border border-zinc-200 p-0.5 dark:border-zinc-700">
          <button
            type="button"
            onClick={() => switchView("visual")}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              view === "visual"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            Visual
          </button>
          <button
            type="button"
            onClick={() => switchView("markdown")}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              view === "markdown"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            Markdown
          </button>
          <button
            type="button"
            onClick={() => switchView("html")}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              view === "html"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            HTML
          </button>
        </div>

        {view === "visual" && (
          <div className="flex flex-wrap gap-1">
            <ToolbarButton label="B" title="Bold" onClick={() => runCommand("bold")} />
            <ToolbarButton label="I" title="Italic" onClick={() => runCommand("italic")} />
            <ToolbarButton label="P" title="Paragraph" onClick={() => runCommand("formatBlock", "p")} />
            <ToolbarButton label="H2" title="Heading 2" onClick={() => runCommand("formatBlock", "h2")} />
            <ToolbarButton label="UL" title="Bullet list" onClick={() => runCommand("insertUnorderedList")} />
            <ToolbarButton label="OL" title="Numbered list" onClick={() => runCommand("insertOrderedList")} />
            <ToolbarButton
              label="Quote"
              title="Blockquote"
              onClick={() => runCommand("formatBlock", "blockquote")}
            />
            <ToolbarButton label="Link" title="Insert link" onClick={insertLink} />
          </div>
        )}
      </div>

      {view === "visual" ? (
        <div className="relative">
          {isEmptyVisual && !focused && (
            <p className="pointer-events-none absolute left-4 top-3 text-sm text-zinc-400">
              Viết nội dung… (đổi sang HTML bất cứ lúc nào)
            </p>
          )}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            className="min-h-[280px] px-4 py-3 text-sm leading-relaxed text-zinc-900 outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500 dark:text-zinc-100 prose prose-zinc max-w-none dark:prose-invert"
            onFocus={() => {
              focusedRef.current = true;
              setFocused(true);
            }}
            onBlur={() => {
              focusedRef.current = false;
              setFocused(false);
              emitHtml(readVisualHtml());
            }}
            onInput={() => emitHtml(readVisualHtml())}
            onPaste={(e) => {
              e.preventDefault();
              const text = e.clipboardData.getData("text/html") || e.clipboardData.getData("text/plain");
              const cleaned = stripScripts(text);
              document.execCommand("insertHTML", false, cleaned);
              emitHtml(readVisualHtml());
            }}
          />
        </div>
      ) : view === "markdown" ? (
        <textarea
          value={markdown}
          onChange={(e) => {
            setMarkdown(e.target.value);
            emitHtml(markdownToHtml(e.target.value));
          }}
          rows={14}
          placeholder={"Mở đầu...\n\n## Mục 1\n\n- Ý 1\n- Ý 2\n\n**Đậm**, *nghiêng*, [liên kết](https://example.com)"}
          spellCheck={false}
          className="min-h-[280px] w-full resize-y bg-white px-4 py-3 font-mono text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500 dark:bg-zinc-950 dark:text-zinc-100"
        />
      ) : (
        <textarea
          value={value}
          onChange={(e) => emitHtml(e.target.value)}
          rows={14}
          placeholder={placeholder}
          spellCheck={false}
          className="min-h-[280px] w-full resize-y bg-white px-4 py-3 font-mono text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500 dark:bg-zinc-950 dark:text-zinc-100"
        />
      )}
    </div>
  );
}
