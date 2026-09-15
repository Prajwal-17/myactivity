export type PastedTask = {
  title: string;
  parentIndex: number | null;
  completed: boolean;
};
/** Every nonempty line becomes a peer task. Whitespace never implies nesting. */
export function parseTaskPaste(text: string): PastedTask[] {
  if (text.length > 60_000)
    throw new Error('Paste a smaller list (up to 100 tasks).');
  const tasks: PastedTask[] = [];
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    let title = line.trim();
    if (
      !title ||
      title.startsWith('```') ||
      /^(?:---+|___+|\*\*\*+)$/.test(title)
    )
      continue;
    title = title.replace(/^(?:[-+*•]|\d+[.)])\s+/, '');
    const check = title.match(/^\[([ xX])\]\s*/);
    title = title
      .replace(/^\[([ xX])\]\s*/, '')
      .replace(/^#{1,6}\s+/, '')
      .replace(/^>\s?/, '')
      .trim();
    if (title)
      tasks.push({
        title,
        parentIndex: null,
        completed: /x/i.test(check?.[1] ?? ''),
      });
  }
  if (tasks.length > 100) throw new Error('Paste up to 100 tasks at a time.');
  if (tasks.some((t) => t.title.length > 500))
    throw new Error(
      'Keep each task under 500 characters. Paste longer text into notes.',
    );
  return tasks;
}
