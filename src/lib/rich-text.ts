export function isHtmlContent(value: string): boolean {
  return /<\/?(?:p|br|strong|b|em|i|u|h[1-6]|ul|ol|li|blockquote|a|div|span)\b[^>]*>/i.test(
    value
  );
}

export function stripHtmlTags(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function sanitizeRichHtml(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/<(?:iframe|object|embed|form|input|button)[^>]*>[\s\S]*?<\/(?:iframe|object|embed|form|input|button)>/gi, "")
    .replace(/<(?:iframe|object|embed|input)[^>]*\/?>/gi, "")
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript\s*:/gi, "");
}
