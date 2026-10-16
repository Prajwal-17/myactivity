import { describe, expect, it } from 'vitest';
import { taskClipboardText } from '@myactivity/shared/domain/task-copy';

const tasks = [
  {
    title: 'Plan',
    notes: 'Keep [reference](https://example.com)',
    done: false,
    subtasks: [
      { title: 'Draft', done: true },
      { title: 'Review', done: false },
    ],
  },
  { title: 'Shipped', done: true, subtasks: [] },
];
describe('clipboard task export', () => {
  it('preserves checklist state, notes, links and subtask indentation', () => {
    expect(taskClipboardText(tasks)).toBe(
      '- [ ] Plan\n  Keep [reference](https://example.com)\n  - [x] Draft\n  - [ ] Review\n- [x] Shipped',
    );
  });
  it('excludes completed tasks and subtasks for unchecked copying', () => {
    expect(taskClipboardText(tasks, true)).toBe(
      '- [ ] Plan\n  Keep [reference](https://example.com)\n  - [ ] Review',
    );
  });
  it('respects hidden completed subtasks and empty scopes', () => {
    expect(taskClipboardText(tasks.slice(0, 1), false, true)).not.toContain(
      'Draft',
    );
    expect(taskClipboardText([], false)).toBe('');
    expect(taskClipboardText(tasks.slice(1), true)).toBe('');
  });
});
