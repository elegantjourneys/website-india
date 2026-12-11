"use client";

import { useEffect, useRef } from "react";
import {
  Bold,
  Eraser,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Underline,
} from "lucide-react";

const EDITOR_TOOLS: {
  label: string;
  icon: typeof Bold;
  command?: string;
  arg?: string;
  isLink?: boolean;
}[] = [
  { label: "Bold", icon: Bold, command: "bold" },
  { label: "Italic", icon: Italic, command: "italic" },
  { label: "Underline", icon: Underline, command: "underline" },
  { label: "Subheading", icon: Heading3, command: "formatBlock", arg: "<h3>" },
  { label: "Bullet List", icon: List, command: "insertUnorderedList" },
  { label: "Numbered List", icon: ListOrdered, command: "insertOrderedList" },
  { label: "Quote", icon: Quote, command: "formatBlock", arg: "<blockquote>" },
  { label: "Insert Link", icon: Link2, isLink: true },
  { label: "Clear Formatting", icon: Eraser, command: "removeFormat" },
];

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write formatted description...",
  minHeightClass = "min-h-[140px]",
}: {
  value: string;
  onChange: (nextHtml: string) => void;
  placeholder?: string;
  minHeightClass?: string;
}) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastSyncedRef = useRef<string>(value);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastSyncedRef.current && el.innerHTML !== value) {
      el.innerHTML = value || "";
      lastSyncedRef.current = value;
    }
  }, [value]);

  useEffect(() => {
    const el = editorRef.current;
    if (el && value && !el.innerHTML) {
      el.innerHTML = value;
      lastSyncedRef.current = value;
    }
    // Initial mount hydration only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function syncFromDom() {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    const cleaned = html === "<br>" || html === "<p><br></p>" ? "" : html;
    lastSyncedRef.current = cleaned;
    onChange(cleaned);
  }

  function runCommand(command: string, arg?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    syncFromDom();
  }

  function handleToolAction(tool: (typeof EDITOR_TOOLS)[number]) {
    if (tool.isLink) {
      const url = window.prompt("Enter link URL (https://...):");
      if (!url) return;
      const trimmed = url.trim();
      if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith("/")) return;
      runCommand("createLink", trimmed);
      return;
    }
    if (tool.command) {
      runCommand(tool.command, tool.arg);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-2.5 py-1.5">
        {EDITOR_TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.label}
              type="button"
              title={tool.label}
              onMouseDown={(e) => {
                e.preventDefault();
                handleToolAction(tool);
              }}
              className="rounded-lg p-1.5 text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900"
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>

      <div className="relative">
        {!value && (
          <span className="pointer-events-none absolute top-3 left-3.5 text-sm text-slate-400">
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={syncFromDom}
          onBlur={syncFromDom}
          className={`${minHeightClass} w-full px-3.5 py-3 text-sm leading-relaxed text-slate-900 focus:outline-none [&_a]:text-blue-600 [&_a]:underline [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-[#B4833E] [&_blockquote]:pl-3 [&_blockquote]:italic [&_h3]:mt-2 [&_h3]:mb-1 [&_h3]:text-base [&_h3]:font-bold [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5`}
        />
      </div>
    </div>
  );
}
