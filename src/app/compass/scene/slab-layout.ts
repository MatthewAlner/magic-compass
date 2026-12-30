/** Where a slab lies and how big it is, in cells the size of the smallest slab. */
export interface Slab {
  column: number;
  row: number;
  columns: number;
  rows: number;
}

/** Mostly large slabs, with smaller ones between them. */
const SIZES = [
  { columns: 2, rows: 2, weight: 6 },
  { columns: 2, rows: 1, weight: 1 },
  { columns: 1, rows: 2, weight: 1 },
  { columns: 1, rows: 1, weight: 1 },
];

/** How many of the cells along the far edges are filled first. */
const EDGE_SHARE = 0.3;

/** A patchwork filling a square of cells. Slabs carry on over its edges, so that copies of it join up. */
export function layOutSlabs(cells: number, random: () => number): Slab[] {
  const isTaken = new Array<boolean>(cells * cells).fill(false);
  const findCells = ({ column, row, columns, rows }: Slab): number[] =>
    Array.from({ length: columns * rows }, (_, i) => {
      const cellColumn = (column + (i % columns)) % cells;
      const cellRow = (row + Math.floor(i / columns)) % cells;
      return cellRow * cells + cellColumn;
    });

  const slabs: Slab[] = [];
  const allCells = isTaken.map((_, i) => i);
  // Going strictly in order would fill the near edges first, leaving nothing able to carry on over the far ones.
  const edgeCells = allCells.filter(
    i => (i % cells === cells - 1 || i >= cells * (cells - 1)) && random() < EDGE_SHARE,
  );
  for (const i of [...edgeCells, ...allCells]) {
    if (isTaken[i]) {
      continue;
    }
    const options = SIZES.map(size => ({ ...size, column: i % cells, row: Math.floor(i / cells) })).filter(option =>
      findCells(option).every(cell => !isTaken[cell]),
    );
    const { column, row, columns, rows } = pickByWeight(options, random);
    const slab = { column, row, columns, rows };
    slabs.push(slab);
    for (const cell of findCells(slab)) {
      isTaken[cell] = true;
    }
  }
  return slabs;
}

function pickByWeight<Option extends { weight: number }>(options: Option[], random: () => number): Option {
  let remaining = random() * options.reduce((sum, option) => sum + option.weight, 0);
  return options.find(option => (remaining -= option.weight) < 0) ?? options[options.length - 1];
}
