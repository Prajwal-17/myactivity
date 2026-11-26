import { describe, expect, it } from 'vitest';
import { packOverlaps } from '../src/features/calendar/layout';
import { visibleBlockEnd } from '../src/features/calendar/time-grid';

describe('packOverlaps', () => {
  it('keeps non-overlapping blocks full width in their own clusters', () => {
    const packed = packOverlaps([
      { id: 'a', start: 540, end: 600 },
      { id: 'b', start: 600, end: 660 },
      { id: 'c', start: 700, end: 760 },
    ]);
    expect(packed).toEqual([
      { id: 'a', start: 540, end: 600, column: 0, columns: 1 },
      { id: 'b', start: 600, end: 660, column: 0, columns: 1 },
      { id: 'c', start: 700, end: 760, column: 0, columns: 1 },
    ]);
  });

  it('gives overlapping blocks equal lanes', () => {
    const packed = packOverlaps([
      { id: 'a', start: 540, end: 600 },
      { id: 'b', start: 570, end: 630 },
    ]);
    expect(
      packed.map((block) => [block.id, block.column, block.columns]),
    ).toEqual([
      ['a', 0, 2],
      ['b', 1, 2],
    ]);
  });

  it('stacks a third overlapping block into a new lane', () => {
    const packed = packOverlaps([
      { id: 'a', start: 540, end: 660 },
      { id: 'b', start: 560, end: 620 },
      { id: 'c', start: 600, end: 700 },
    ]);
    expect(
      packed.map((block) => [block.id, block.column, block.columns]),
    ).toEqual([
      ['a', 0, 3],
      ['b', 1, 3],
      ['c', 2, 3],
    ]);
  });

  it('reuses a lane once its block ends', () => {
    const packed = packOverlaps([
      { id: 'a', start: 540, end: 600 },
      { id: 'b', start: 560, end: 620 },
      { id: 'c', start: 610, end: 660 },
    ]);
    // c starts after a ends, so it takes the first lane; b still holds lane 1.
    expect(
      packed.map((block) => [block.id, block.column, block.columns]),
    ).toEqual([
      ['a', 0, 2],
      ['b', 1, 2],
      ['c', 0, 2],
    ]);
  });

  it('separates clusters so equal lanes stay local', () => {
    const packed = packOverlaps([
      { id: 'a', start: 540, end: 600 },
      { id: 'b', start: 570, end: 630 },
      { id: 'c', start: 700, end: 760 },
      { id: 'd', start: 700, end: 760 },
    ]);
    expect(
      packed.map((block) => [block.id, block.column, block.columns]),
    ).toEqual([
      ['a', 0, 2],
      ['b', 1, 2],
      ['c', 0, 2],
      ['d', 1, 2],
    ]);
  });

  it('handles back-to-back blocks that only touch', () => {
    const packed = packOverlaps([
      { id: 'a', start: 540, end: 600 },
      { id: 'b', start: 600, end: 660 },
    ]);
    expect(packed.every((block) => block.columns === 1)).toBe(true);
  });

  it('keeps visually overlapping short tasks in separate lanes', () => {
    const spans = [
      { id: 'a', start: 540, end: 555 },
      { id: 'b', start: 555, end: 570 },
    ];
    const packed = packOverlaps(
      spans.map((span) => ({ ...span, end: visibleBlockEnd(span) })),
    );
    expect(packed.map(({ column, columns }) => [column, columns])).toEqual([
      [0, 2],
      [1, 2],
    ]);
  });
});
