import assert from 'node:assert/strict';
import { taskLinks } from '../lib/task-links.ts';
for (const text of [
  'Read https://example.com/guide.',
  'See (https://example.com/path_(one)).',
  'Two https://one.example/?a=1&b=2 and www.two.example/test!',
  '[Docs](https://example.com/docs) then notes',
  'No links',
  '<script>alert(1)</script> javascript:alert(1)',
])
  assert.equal(
    taskLinks(text)
      .map((part) => part.text)
      .join(''),
    text,
  );
assert.equal(
  taskLinks('Read https://example.com/guide.')[1].href,
  'https://example.com/guide',
);
assert.equal(
  taskLinks('(https://example.com/path_(one)).')[1].href,
  'https://example.com/path_(one)',
);
assert.equal(taskLinks('www.example.com')[0].href, 'https://www.example.com/');
assert(
  !taskLinks(
    'javascript:alert(1) data:text/html,bad https://user:pass@example.com',
  ).some((part) => part.href),
);
console.log(
  'PASS: safe clickable URLs, punctuation, balanced parentheses and literal text preservation.',
);
