import { parseNumberWithOptionalUnit } from '../node-safety';

export type DockAxis = 'x' | 'y';

export function isDockValueValid(value: string) {
  return /^-?(?:\d*\.)?\d+(?:px|%)?$/i.test(value) || /^(?:w|h)(?:\*-?(?:\d*\.)?\d+)?$/i.test(value);
}

export function resolveDockDistance(value: string, node: SceneNode, axis: DockAxis): number | null {
  const trimmed = value.trim();
  const sizeReference = trimmed.match(/^(w|h)(?:\*(-?(?:\d*\.)?\d+))?$/i);
  if (sizeReference) {
    const dimension = sizeReference[1].toLowerCase() === 'w' ? 'width' : 'height';
    if ((axis === 'x' && dimension !== 'width') || (axis === 'y' && dimension !== 'height')) return null;
    if (!(dimension in node)) return null;
    const multiplier = sizeReference[2] === undefined ? 1 : Number(sizeReference[2]);
    const size = (node as SceneNode & { width: number; height: number })[dimension];
    const result = size * multiplier;
    return Number.isFinite(result) ? result : null;
  }

  const parsed = parseNumberWithOptionalUnit(trimmed, ['px', '%']);
  if (parsed === null) return null;
  if (!trimmed.endsWith('%')) return parsed;
  const parent = node.parent;
  if (!parent || parent === figma.currentPage || !('width' in parent) || !('height' in parent)) return null;
  const extent = axis === 'x' ? parent.width : parent.height;
  const result = extent * parsed / 100;
  return Number.isFinite(result) ? result : null;
}

export function currentDockOffset(param: string, node: SceneNode): number | null {
  const parent = node.parent;
  if (!parent || parent === figma.currentPage || !('width' in parent) || !('height' in parent) || !('x' in node) || !('y' in node) || !('width' in node) || !('height' in node)) return null;
  const direction = param.replace(/^do/, '');
  const outside = param.startsWith('do');
  const horizontal = direction.includes('l') ? (outside ? -node.x - node.width : node.x)
    : direction.includes('r') ? (outside ? node.x - parent.width : parent.width - node.x - node.width) : null;
  const vertical = direction.includes('t') ? (outside ? -node.y - node.height : node.y)
    : direction.includes('b') ? (outside ? node.y - parent.height : parent.height - node.y - node.height) : null;
  if (horizontal !== null && vertical !== null) return horizontal === vertical ? horizontal : null;
  return horizontal ?? vertical;
}
