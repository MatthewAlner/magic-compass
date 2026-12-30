import { createRandom } from './random';
import { layOutSlabs } from './slab-layout';

const CELLS = 24;

describe('layOutSlabs', () => {
  const slabs = layOutSlabs(CELLS, createRandom(7));

  it('covers every cell exactly once, carrying on over the edges', () => {
    const coverCounts = new Array<number>(CELLS * CELLS).fill(0);
    for (const { column, row, columns, rows } of slabs) {
      for (let across = 0; across < columns; across++) {
        for (let down = 0; down < rows; down++) {
          coverCounts[((row + down) % CELLS) * CELLS + ((column + across) % CELLS)]++;
        }
      }
    }
    expect(coverCounts.every(count => count === 1)).toBe(true);
  });

  it('mixes large and small slabs', () => {
    const sizes = new Set(slabs.map(({ columns, rows }) => `${columns}x${rows}`));
    expect(sizes).toEqual(new Set(['2x2', '2x1', '1x2', '1x1']));
  });

  it('has no joint running straight across, which would show where the pattern repeats', () => {
    for (let line = 0; line < CELLS; line++) {
      const crossesRow = slabs.some(({ row, rows }) => rows === 2 && (row + 1) % CELLS === line);
      const crossesColumn = slabs.some(({ column, columns }) => columns === 2 && (column + 1) % CELLS === line);
      expect(crossesRow && crossesColumn).toBe(true);
    }
  });
});
