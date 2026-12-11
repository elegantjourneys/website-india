import { isHtmlContent, sanitizeRichHtml } from "@/lib/rich-text";

export function RichTextContent({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  if (!content) return null;

  if (!isHtmlContent(content)) {
    return (
      <div className={`whitespace-pre-line ${className}`}>{content}</div>
    );
  }

  const safeHtml = sanitizeRichHtml(content);

  return (
    <div
      className={`${className} [&_a]:font-medium [&_a]:text-blue-600 [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-[#B4833E] [&_blockquote]:pl-4 [&_blockquote]:italic [&_h2]:font-editorial [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-slate-900 [&_h3]:mt-2.5 [&_h3]:mb-1 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-slate-900 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_p]:mb-2.5 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
