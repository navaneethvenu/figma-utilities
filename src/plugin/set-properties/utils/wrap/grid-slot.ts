// Keeps a new wrapper in the grid cell of the layers it wraps, like Figma's own wrap and group.
// A grid parent places a new child in the next free cell, so the cell is read before wrapping and set after.
export interface GridSlot {
  row: number;
  col: number;
  rowSpan: number;
  colSpan: number;
}

interface GridChildLike {
  gridRowAnchorIndex?: unknown;
  gridColumnAnchorIndex?: unknown;
  gridRowSpan?: unknown;
  gridColumnSpan?: unknown;
  setGridChildPosition?: unknown;
}

function span(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;
}

function isGridChild(node: SceneNode): boolean {
  const candidate = node as unknown as GridChildLike;
  return typeof candidate.setGridChildPosition === 'function' && typeof candidate.gridRowAnchorIndex === 'number' && typeof candidate.gridColumnAnchorIndex === 'number';
}

// The cell area covered by these layers (one layer: its own cell and spans), or null outside a grid.
export function captureGridSlot(nodes: readonly SceneNode[]): GridSlot | null {
  const parent = nodes[0]?.parent as (BaseNode & { layoutMode?: string }) | null | undefined;
  if (!parent || parent.layoutMode !== 'GRID' || !nodes.every(isGridChild)) return null;
  const cells = nodes.map((n) => {
    const g = n as unknown as GridChildLike;
    const row = g.gridRowAnchorIndex as number;
    const col = g.gridColumnAnchorIndex as number;
    return { row, col, rowEnd: row + span(g.gridRowSpan), colEnd: col + span(g.gridColumnSpan) };
  });
  const row = Math.min(...cells.map((c) => c.row));
  const col = Math.min(...cells.map((c) => c.col));
  return {
    row,
    col,
    rowSpan: Math.max(...cells.map((c) => c.rowEnd)) - row,
    colSpan: Math.max(...cells.map((c) => c.colEnd)) - col,
  };
}

// Call after the wrapped layers have left their cells, so the cell is free.
export function restoreGridSlot(wrapper: SceneNode, slot: GridSlot | null) {
  if (!slot) return;
  const target = wrapper as unknown as GridChildLike & { gridRowSpan: number; gridColumnSpan: number; setGridChildPosition: (row: number, col: number) => void };
  if (typeof target.setGridChildPosition !== 'function') return;
  target.setGridChildPosition(slot.row, slot.col);
  if ('gridRowSpan' in target) target.gridRowSpan = slot.rowSpan;
  if ('gridColumnSpan' in target) target.gridColumnSpan = slot.colSpan;
}
