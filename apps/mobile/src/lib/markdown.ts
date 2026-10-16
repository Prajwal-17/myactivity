export type MarkdownSegment =
  | { kind: 'markdown'; text: string }
  | { kind: 'task'; text: string; checked: boolean; line: number };
export function markdownSegments(source: string): MarkdownSegment[] {
  const result: MarkdownSegment[] = [];
  let buffer: string[] = [];
  let fence: string | null = null;
  function flush() {
    if (buffer.length) {
      result.push({ kind: 'markdown', text: buffer.join('\n') });
      buffer = [];
    }
  }
  for (const [index, line] of source.split('\n').entries()) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      if (!fence) fence = marker[0];
      else if (fence === marker[0]) fence = null;
      buffer.push(line);
      continue;
    }
    const match =
      !fence &&
      /^\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s*(.*)$/.exec(line);
    if (match) {
      flush();
      result.push({
        kind: 'task',
        checked: match[1].toLowerCase() === 'x',
        text: match[2],
        line: index + 1,
      });
    } else buffer.push(line);
  }
  flush();
  return result;
}
