export type TitlePart = {
  text: string;
  start: number;
  end: number;
  url?: string;
  label?: string;
};

export function taskTitleParts(title: string): TitlePart[] {
  const parts: TitlePart[] = [];
  const pattern =
    /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<>]+/gi;
  let cursor = 0;
  for (const match of title.matchAll(pattern)) {
    const start = match.index!;
    const raw = match[0];
    const url = match[2] ?? raw.replace(/[.,!?:;]+$/, '');
    try {
      if (!['http:', 'https:'].includes(new URL(url).protocol)) continue;
    } catch {
      continue;
    }
    const end = start + (match[2] ? raw.length : url.length);
    if (start > cursor)
      parts.push({
        text: title.slice(cursor, start),
        start: cursor,
        end: start,
      });
    parts.push({
      text: title.slice(start, end),
      start,
      end,
      url,
      label: match[1] || new URL(url).hostname.replace(/^www\./, ''),
    });
    cursor = end;
  }
  if (cursor < title.length)
    parts.push({ text: title.slice(cursor), start: cursor, end: title.length });
  return parts;
}
