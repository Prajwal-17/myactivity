export type TextPart = { text: string; href?: string };

/** Linkify web URLs as text, never HTML or executable URL schemes. */
export function taskLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  const pattern = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index!;
    let label = match[0].replace(/[.,!?;:]+$/, '');
    for (const [open, close] of [
      ['(', ')'],
      ['[', ']'],
      ['{', '}'],
    ]) {
      while (
        label.endsWith(close) &&
        label.split(close).length > label.split(open).length
      )
        label = label.slice(0, -1);
    }
    let href: string;
    try {
      const url = new URL(/^www\./i.test(label) ? `https://${label}` : label);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        !url.hostname ||
        url.username ||
        url.password
      )
        continue;
      href = url.href;
    } catch {
      continue;
    }
    if (start > end) parts.push({ text: text.slice(end, start) });
    parts.push({ text: label, href });
    end = start + label.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}
