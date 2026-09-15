export type PastedTask = {
  title: string;
  parentIndex: number | null;
  completed: boolean;
};

/** Parse plain lines or Markdown lists. Indentation establishes ancestry, not a fixed tab width. */
export function parseTaskPaste(text: string): PastedTask[] {
  if (text.length > 60_000)
    throw new Error('Paste a smaller list (up to 100 tasks).');
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const tasks: PastedTask[] = [];
  const stack: { indent: number; index: number }[] = [];
  let listMode = false;
  for (const line of lines) {
    if (!line.trim()) continue;
    const indent = (line.match(/^\s*/)?.[0] ?? '').replace(
      /\t/g,
      '    ',
    ).length;
    const trimmed = line.trim();
    const item = trimmed.match(
      /^(?:[-+*•]|\d+[.)])\s+(?:\[([ xX])\]\s*)?(.*)$/,
    );
    const bareCheck = trimmed.match(/^\[([ xX])\]\s+(.*)$/);
    // An indented continuation is part of the preceding list item, not a new task.
    if (
      !item &&
      !bareCheck &&
      listMode &&
      stack.length &&
      indent > stack.at(-1)!.indent
    ) {
      tasks[stack.at(-1)!.index].title += '\n' + trimmed;
      continue;
    }
    const title = (item?.[2] ?? bareCheck?.[2] ?? trimmed).trim();
    if (!title) continue;
    listMode = Boolean(item || bareCheck);
    while (stack.length && stack.at(-1)!.indent >= indent) stack.pop();
    tasks.push({
      title,
      parentIndex: stack.at(-1)?.index ?? null,
      completed: /x/i.test(item?.[1] ?? bareCheck?.[1] ?? ''),
    });
    stack.push({ indent, index: tasks.length - 1 });
  }
  if (tasks.length > 100) throw new Error('Paste up to 100 tasks at a time.');
  if (tasks.some((task) => task.title.length > 500))
    throw new Error(
      'Keep each task under 500 characters. Paste longer text into notes.',
    );
  return tasks;
}
