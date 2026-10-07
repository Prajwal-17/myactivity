/** Toggle only the source line identified by the rendered Markdown task item. */
export function toggleMarkdownTask(text: string, line: number): string {
  return text
    .split('\n')
    .map((value, index) =>
      index === line - 1
        ? value.replace(
            /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]/,
            (_, prefix: string, checked: string) =>
              `${prefix}[${checked.toLowerCase() === 'x' ? ' ' : 'x'}]`,
          )
        : value,
    )
    .join('\n');
}
