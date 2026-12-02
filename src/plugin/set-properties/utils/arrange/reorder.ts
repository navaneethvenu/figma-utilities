import notifyError from '../../../utils/error';
import { ErrorType } from '../../../utils/errorType';

type Parent = BaseNode & ChildrenMixin;
function fail(message: string): never { notifyError({ type: ErrorType.UNSUPPORTED_PROP, message }); throw new Error(message); }
function sameParent(nodes: readonly SceneNode[]): Parent {
  const parent = nodes[0]?.parent;
  if (!parent || nodes.some((node) => node.parent !== parent) || !('children' in parent)) return fail('These layers must share one parent');
  return parent as Parent;
}
export function arrangeLayers(mode: 'front' | 'fwd' | 'back' | 'bwd' | 'dh' | 'dv' | 'tidy', nodes: readonly SceneNode[]) {
  if (nodes.length < 1) return fail('Select at least one layer');
  const parent = sameParent(nodes);
  if (mode === 'front' || mode === 'back' || mode === 'fwd' || mode === 'bwd') {
    const selected = new Set(nodes);
    const order = parent.children.slice() as SceneNode[];
    let desired = order.slice();
    if (mode === 'front' || mode === 'back') {
      const chosen = order.filter((node) => selected.has(node));
      const others = order.filter((node) => !selected.has(node));
      desired = mode === 'front' ? [...others, ...chosen] : [...chosen, ...others];
    } else if (mode === 'fwd') {
      for (let i = order.length - 1; i >= 0; i--) if (selected.has(desired[i]) && (i === 0 || !selected.has(desired[i - 1]))) {
        let end = i; while (end + 1 < desired.length && selected.has(desired[end + 1])) end++;
        if (end < desired.length - 1 && !selected.has(desired[end + 1])) { const next = desired[end + 1]; desired.splice(end + 1, 1); desired.splice(i, 0, next); }
      }
    } else if (mode === 'bwd') {
      for (let i = 0; i < desired.length; i++) if (selected.has(desired[i]) && (i === 0 || !selected.has(desired[i - 1]))) {
        let end = i; while (end + 1 < desired.length && selected.has(desired[end + 1])) end++;
        if (i > 0 && !selected.has(desired[i - 1])) { const previous = desired[i - 1]; desired.splice(i - 1, 1); desired.splice(end, 0, previous); }
      }
    }
    // Moving an existing child changes later indices. Apply from the end so each
    // already-correct suffix remains stable under native insertChild semantics.
    for (let index = desired.length - 1; index >= 0; index--) {
      const node = desired[index];
      if (parent.children[index] !== node) parent.insertChild(index, node);
    }
    return;
  }
  if (nodes.length < 2) return fail('Select at least two layers to arrange');
  if (mode === 'tidy' && nodes.some((node) => node.locked)) return fail('Tidy up cannot move locked layers');
  if ('layoutMode' in parent && parent.layoutMode !== 'NONE') return fail(mode === 'tidy' ? 'Tidy up requires free-positioned siblings' : 'Distribution requires free-positioned siblings');
  if (nodes.some((node) => 'rotation' in node && node.rotation !== 0)) return fail(mode === 'tidy' ? 'Tidy up requires unrotated siblings' : 'Distribution requires unrotated siblings');
  const xSpan = Math.max(...nodes.map((node) => node.x + node.width)) - Math.min(...nodes.map((node) => node.x));
  const ySpan = Math.max(...nodes.map((node) => node.y + node.height)) - Math.min(...nodes.map((node) => node.y));
  const axis = mode === 'dh' || (mode === 'tidy' && xSpan >= ySpan) ? 'x' : 'y';
  const ordered = nodes.slice().sort((a, b) => (axis === 'x' ? a.x - b.x : a.y - b.y));
  const first = axis === 'x' ? ordered[0].x : ordered[0].y;
  const last = axis === 'x' ? ordered[ordered.length - 1].x : ordered[ordered.length - 1].y;
  const totalSize = ordered.reduce((sum, node) => sum + (axis === 'x' ? node.width : node.height), 0);
  const end = last + (axis === 'x' ? ordered.at(-1)!.width : ordered.at(-1)!.height);
  const gap = (end - first - totalSize) / (ordered.length - 1);
  let cursor = first;
  ordered.forEach((node) => { if (axis === 'x') node.x = cursor; else node.y = cursor; cursor += (axis === 'x' ? node.width : node.height) + gap; });
}
