// Keeps a new wrapper where the wrapped layers were in a grid, like Figma's own wrap and group.
// MANUAL grids keep each child in its cell and a new child takes the first free cell, so the cell is set by hand.
// ROW_AUTO_FLOW grids place children by layer order, setGridChildPosition throws there, so only the index matters.
export interface GridSlot {
  mode: 'MANUAL' | 'ROW_AUTO_FLOW';
  row: number;
  col: number;
  rowSpan: number;
  colSpan: number;
  index: number;
}

type GridParent = BaseNode & ChildrenMixin & {
  layoutMode?: string;
  gridItemsPositioning?: string;
  appendChildAt?: (node: SceneNode, row: number, col: number) => void;
};

interface GridChildLike {
  gridRowAnchorIndex?: unknown;
  gridColumnAnchorIndex?: unknown;
  gridRowSpan?: unknown;
  gridColumnSpan?: unknown;
  setGridChildPosition?: (row: number, col: number) => void;
}

function span(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;
}

function isGridChild(node: SceneNode): boolean {
  const candidate = node as unknown as GridChildLike;
  return typeof candidate.setGridChildPosition === 'function' && typeof candidate.gridRowAnchorIndex === 'number' && typeof candidate.gridColumnAnchorIndex === 'number';
}

// The cell area and layer index of these layers (one layer: its own cell and spans), or null outside a grid.
export function captureGridSlot(nodes: readonly SceneNode[]): GridSlot | null {
  const parent = nodes[0]?.parent as GridParent | null | undefined;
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
    mode: parent.gridItemsPositioning === 'ROW_AUTO_FLOW' ? 'ROW_AUTO_FLOW' : 'MANUAL',
    row,
    col,
    rowSpan: Math.max(...cells.map((c) => c.rowEnd)) - row,
    colSpan: Math.max(...cells.map((c) => c.colEnd)) - col,
    index: Math.min(...nodes.map((n) => (n.parent as GridParent).children.indexOf(n))),
  };
}

function trySet(action: () => void): boolean {
  try {
    action();
    return true;
  } catch {
    return false;
  }
}

// What differs from the original slot, as one plain line, or null when the wrapper sits where the layers were.
function check(wrapper: SceneNode, slot: GridSlot): string | null {
  const parent = wrapper.parent as GridParent | null;
  if (!parent) return 'Wrapper is not in the grid';
  if (parent.children.indexOf(wrapper) !== slot.index) return 'Wrapper is not at the same layer position as the wrapped layers';
  if (slot.mode === 'ROW_AUTO_FLOW') return null;
  const g = wrapper as unknown as GridChildLike;
  if (g.gridRowAnchorIndex !== slot.row || g.gridColumnAnchorIndex !== slot.col) {
    return `Wrapper is in grid cell ${String(g.gridRowAnchorIndex)},${String(g.gridColumnAnchorIndex)} instead of ${slot.row},${slot.col}`;
  }
  if (span(g.gridRowSpan) !== slot.rowSpan || span(g.gridColumnSpan) !== slot.colSpan) return 'Wrapper has a different grid span than the wrapped layers';
  return null;
}

function setCellAndSpans(wrapper: SceneNode, slot: GridSlot) {
  const g = wrapper as unknown as GridChildLike & { gridRowSpan: number; gridColumnSpan: number };
  if (typeof g.setGridChildPosition === 'function') trySet(() => g.setGridChildPosition!(slot.row, slot.col));
  if ('gridRowSpan' in g) trySet(() => { g.gridRowSpan = slot.rowSpan; });
  if ('gridColumnSpan' in g) trySet(() => { g.gridColumnSpan = slot.colSpan; });
}

function report(message: string | null) {
  if (message && typeof figma !== 'undefined' && typeof figma.notify === 'function') figma.notify(message);
  return message;
}

// For a wrapper that is already in the grid and whose layers have left their cells (group, frame around a selection).
export function restoreGridSlot(wrapper: SceneNode, slot: GridSlot | null): string | null {
  if (!slot) return null;
  if (slot.mode === 'MANUAL') setCellAndSpans(wrapper, slot);
  return report(check(wrapper, slot));
}

// For a wrapper built outside the grid with the layer already inside it: puts it in the layer's cell and index.
export function placeWrapperInGrid(parent: GridParent, wrapper: SceneNode, slot: GridSlot): string | null {
  if (slot.mode === 'MANUAL') {
    if (typeof parent.appendChildAt !== 'function' || !trySet(() => parent.appendChildAt!(wrapper, slot.row, slot.col))) {
      parent.insertChild(slot.index, wrapper);
    }
  }
  if (wrapper.parent !== parent) parent.insertChild(slot.index, wrapper);
  else if (parent.children.indexOf(wrapper) !== slot.index) parent.insertChild(slot.index, wrapper);
  if (slot.mode === 'MANUAL') setCellAndSpans(wrapper, slot);
  return report(check(wrapper, slot));
}
