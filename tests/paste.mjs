import assert from 'node:assert/strict';
import { parseTaskPaste } from '../lib/parse-task-paste.ts';
const parsed = parseTaskPaste(
  '- [ ] Ship ToDo\r\n  - [x] Keyboard controls\r\n    * Touch support\r\n  1. Test mobile\r\n- [X] Deploy',
);
assert.deepEqual(parsed, [
  { title: 'Ship ToDo', parentIndex: null, completed: false },
  { title: 'Keyboard controls', parentIndex: null, completed: true },
  { title: 'Touch support', parentIndex: null, completed: false },
  { title: 'Test mobile', parentIndex: null, completed: false },
  { title: 'Deploy', parentIndex: null, completed: true },
]);
assert.deepEqual(
  parseTaskPaste('Parent\n\tChild\n\t\tGrandchild\nSibling').map(
    (t) => t.parentIndex,
  ),
  [null, null, null, null],
);
assert.equal(
  parseTaskPaste('- A task\n  with a continuation')[0].title,
  'A task',
);
assert.deepEqual(
  parseTaskPaste('[x] Done\n[ ] Later').map((t) => t.completed),
  [true, false],
);
assert.equal(
  parseTaskPaste('https://example.com/a-b')[0].title,
  'https://example.com/a-b',
);
assert.equal(parseTaskPaste('   \n').length, 0);
assert.throws(() => parseTaskPaste('x'.repeat(501)), /500/);
assert.throws(
  () => parseTaskPaste(Array(101).fill('- task').join('\n')),
  /100/,
);
assert.equal(
  parseTaskPaste('  - first\n    - nested\n  - sibling')[1].parentIndex,
  null,
);
console.log(
  'PASS: flat clipboard tasks, checked items, tabs, list continuations, CRLF, URLs, and atomic validation limits.',
);

assert.deepEqual(
  parseTaskPaste('# Heading\n  - child\nPlain text').map((t) => t.title),
  ['Heading', 'child', 'Plain text'],
);
