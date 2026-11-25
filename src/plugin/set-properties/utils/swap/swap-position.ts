import notifyError from '../../../utils/error';
import { ErrorType } from '../../../utils/errorType';
import { isAutoLayoutParent } from '../node-safety';

type Point = { x: number; y: number };
type Parent = BaseNode & ChildrenMixin;
type Snapshot = { node: SceneNode; parent: Parent; index: number; x: number; y: number };
export type SwapPaletteCopy = { title: string; subtitle: string; name: string; data: string };

function report(message: string): never { notifyError({ type: ErrorType.UNSUPPORTED_PROP, message }); throw new Error(message); }
function selectedPair(nodes: readonly SceneNode[]) {
  if (nodes.length < 2) return report('Select two layers to swap');
  if (nodes.length > 2) return report('Select exactly two layers to swap');
  if (nodes[0].id === nodes[1].id) return report('These layers cannot be swapped');
  return [nodes[0], nodes[1]] as const;
}
function visibleAnchor(node: SceneNode): Point {
  const bounds = node.absoluteBoundingBox ?? ('absoluteRenderBounds' in node ? node.absoluteRenderBounds : null);
  return bounds ? { x: bounds.x, y: bounds.y } : { x: node.absoluteTransform[0][2], y: node.absoluteTransform[1][2] };
}
function toLocal(parent: Parent, point: Point): Point | null {
  if (!('absoluteTransform' in parent)) return point;
  const [[a, c, e], [b, d, f]] = parent.absoluteTransform; const determinant = a * d - b * c;
  if (determinant === 0) return null;
  return { x: (d * (point.x - e) - c * (point.y - f)) / determinant, y: (-b * (point.x - e) + a * (point.y - f)) / determinant };
}
function place(node: SceneNode, point: Point): boolean {
  if (!node.parent || isAutoLayoutParent(node.parent)) return true;
  const anchor = visibleAnchor(node);
  const origin = { x: node.absoluteTransform[0][2], y: node.absoluteTransform[1][2] };
  const targetOrigin = { x: point.x + origin.x - anchor.x, y: point.y + origin.y - anchor.y };
  const local = toLocal(node.parent, targetOrigin); if (!local) return false; node.x = local.x; node.y = local.y; return true;
}
function destinationAccepts(parent: Parent, node: SceneNode): boolean {
  if ('locked' in parent && parent.locked) return false;
  if ('type' in parent && (parent.type === 'COMPONENT' || parent.type === 'INSTANCE' || parent.type === 'COMPONENT_SET')) return false;
  let cursor: BaseNode | null = parent; while (cursor) { if (cursor === node) return false; cursor = cursor.parent; }
  return true;
}
function restrictionReason(a: SceneNode, b: SceneNode): string | null {
  const parents = [a.parent, b.parent];
  if (parents.some((parent) => parent && 'locked' in parent && parent.locked)) return 'locked container';
  if (parents.some((parent) => parent && 'type' in parent && (parent.type === 'COMPONENT' || parent.type === 'INSTANCE' || parent.type === 'COMPONENT_SET'))) return 'component or instance restriction';
  if (!a.parent || !b.parent) return 'missing parent';
  if (a.parent !== b.parent && (!destinationAccepts(a.parent as Parent, b) || !destinationAccepts(b.parent as Parent, a))) return 'incompatible destination';
  return null;
}
export function getSwapPaletteCopy(param: string, nodes: readonly SceneNode[]): SwapPaletteCopy {
  const helper = param !== 'reverse' && param !== 'rotate' && (nodes.length < 2 ? 'Select two layers to swap' : nodes.length > 2 ? 'Select exactly two layers to swap' : null);
  if (helper) return { title: helper, subtitle: '', name: helper, data: param };
  if (param === 'reverse' || param === 'rotate') {
    if (nodes.length < 3) return { title: 'Select at least three layers to reorder', subtitle: '', name: 'Select at least three layers to reorder', data: param };
    const sameParent = nodes[0].parent && nodes[0].parent === nodes[1].parent;
    const auto = sameParent && isAutoLayoutParent(nodes[0].parent);
    const title = param === 'reverse' ? 'Reverse positions' : 'Rotate positions';
    const subtitle = !sameParent ? 'Unavailable across different containers' : auto
      ? param === 'reverse' ? 'Reverse layer order' : 'Move each layer to the next order slot'
      : param === 'reverse' ? 'Reverse layers in visual order' : 'Move each layer to the next position';
    return { title, subtitle, name: `${title} - ${subtitle}`, data: param };
  }
  const [a, b] = nodes;
  const pa = a.parent, pb = b.parent;
  const restriction = restrictionReason(a, b);
  if (restriction) return { title: 'These layers cannot be swapped', subtitle: restriction, name: `These layers cannot be swapped - ${restriction}`, data: param };
  const cross = pa !== pb;
  if ((param === 'swapx' || param === 'swapy') && pa === pb && !isAutoLayoutParent(pa)) {
    const title = param === 'swapx' ? 'Swap horizontal positions' : 'Swap vertical positions';
    const subtitle = param === 'swapx' ? 'Keep vertical positions' : 'Keep horizontal positions';
    return { title, subtitle, name: `${title} - ${subtitle}`, data: param };
  }
  if (param === 'swapx' || param === 'swapy') return { title: 'These layers cannot be swapped', subtitle: 'axis swaps require free-positioned siblings in one container', name: 'These layers cannot be swapped - axis swaps require free-positioned siblings in one container', data: param };
  const title = cross ? 'Swap items across containers' : isAutoLayoutParent(pa) ? 'Swap order' : 'Swap positions';
  return { title, subtitle: title, name: `${title} - ${title}`, data: 'swap' };
}
function restore(snapshot: Snapshot) { snapshot.parent.insertChild(Math.min(snapshot.index, snapshot.parent.children.length), snapshot.node); snapshot.node.x = snapshot.x; snapshot.node.y = snapshot.y; }
function applyOrder(parent: Parent, target: readonly SceneNode[]) {
  target.forEach((node, index) => {
    if (parent.children[index] !== node) parent.insertChild(index, node);
  });
}
function crossContainer(a: SceneNode, b: SceneNode, pa: Parent, pb: Parent) {
  const ia = pa.children.indexOf(a), ib = pb.children.indexOf(b);
  if (ia < 0 || ib < 0) return report('These layers cannot be swapped: selected layers are not in their containers');
  if (!destinationAccepts(pb, a) || !destinationAccepts(pa, b)) return report('These layers cannot be swapped: incompatible destination or locked container');
  const sa: Snapshot = { node: a, parent: pa, index: ia, x: a.x, y: a.y }, sb: Snapshot = { node: b, parent: pb, index: ib, x: b.x, y: b.y };
  const aa = visibleAnchor(a), ab = visibleAnchor(b);
  if (!isAutoLayoutParent(pb) && !toLocal(pb, ab)) return report('These layers cannot be swapped: invalid destination transform');
  if (!isAutoLayoutParent(pa) && !toLocal(pa, aa)) return report('These layers cannot be swapped: invalid destination transform');
  try {
    pa.insertChild(ia, b);
    pb.insertChild(ib, a);
    if (!place(a, ab) || !place(b, aa)) throw new Error('invalid destination transform');
  } catch (error) {
    try { restore(sb); restore(sa); } catch (_) { /* best effort after host failure */ }
    return report(`These layers cannot be swapped: ${(error as Error).message}`);
  }
}
export function swapSelectedElements({ param, nodes }: { param?: string; nodes: readonly SceneNode[] }) {
  const pair = selectedPair(nodes); const axis = param === 'swapx' ? 'x' : param === 'swapy' ? 'y' : param === 'swap' ? '' : null;
  if (axis === null) return report(`Invalid swap axis token: ${param ?? ''}`);
  const [a, b] = pair; const pa = a.parent, pb = b.parent;
  if (!pa || !pb || !('children' in pa) || !('children' in pb)) return report('These layers cannot be swapped: missing parent');
  const restriction = restrictionReason(a, b);
  if (restriction) return report(`These layers cannot be swapped: ${restriction}`);
  if (axis && (pa !== pb || isAutoLayoutParent(pa))) return report('These layers cannot be swapped: axis swaps require free-positioned siblings in one container');
  if (pa !== pb) return crossContainer(a, b, pa, pb);
  if (isAutoLayoutParent(pa)) {
    const ia = pa.children.indexOf(a), ib = pa.children.indexOf(b); if (ia < 0 || ib < 0) return report('These layers cannot be swapped: selected layers are not siblings');
    const original = pa.children.slice();
    try { const finalOrder = pa.children.slice(); finalOrder[ia] = b; finalOrder[ib] = a; applyOrder(pa, finalOrder as readonly SceneNode[]); }
    catch (error) { try { original.forEach((node, index) => pa.insertChild(index, node)); } catch (_) { /* best effort */ } return report(`These layers cannot be swapped: ${(error as Error).message}`); }
    return;
  }
  const aa = visibleAnchor(a), ab = visibleAnchor(b); const targetA = { x: axis === 'y' ? aa.x : ab.x, y: axis === 'x' ? aa.y : ab.y }, targetB = { x: axis === 'y' ? ab.x : aa.x, y: axis === 'x' ? ab.y : aa.y };
  if (!toLocal(pa, targetA) || !toLocal(pa, targetB)) return report('These layers cannot be swapped: invalid parent transform');
  try { if (!place(a, targetA) || !place(b, targetB)) throw new Error('invalid parent transform'); }
  catch (error) { place(a, aa); place(b, ab); return report(`These layers cannot be swapped: ${(error as Error).message}`); }
}
function visualOrder(nodes: readonly SceneNode[]) { return nodes.slice().sort((a, b) => { const aa = visibleAnchor(a), ab = visibleAnchor(b); return aa.y - ab.y || aa.x - ab.x || a.id.localeCompare(b.id); }); }
export function reorderSelectedElements(mode: 'reverse' | 'rotate', nodes: readonly SceneNode[]) {
  if (nodes.length < 3) return report('Select at least three layers to reorder'); const parents = new Set(nodes.map((node) => node.parent)); if (parents.size !== 1 || !nodes[0].parent) return report('Unavailable across different containers');
  const parent = nodes[0].parent as Parent; const ordered = isAutoLayoutParent(parent) ? nodes.slice().sort((a, b) => parent.children.indexOf(a) - parent.children.indexOf(b)) : visualOrder(nodes); const targets = mode === 'reverse' ? ordered.slice().reverse() : [...ordered.slice(1), ordered[0]];
  if (isAutoLayoutParent(parent)) { const original = Array.from(parent.children) as SceneNode[]; try { const finalOrder = original.slice(); ordered.forEach((node, index) => { finalOrder[parent.children.indexOf(node)] = targets[index]; }); applyOrder(parent, finalOrder); } catch (error) { try { applyOrder(parent, original); } catch (_) { /* best effort */ } return report(`These layers cannot be reordered: ${(error as Error).message}`); } return; }
  const anchors = new Map(ordered.map((node, index) => [node.id, visibleAnchor(targets[index])])); const original = new Map(ordered.map((node) => [node.id, visibleAnchor(node)]));
  try { ordered.forEach((node) => { if (!place(node, anchors.get(node.id)!)) throw new Error('invalid parent transform'); }); } catch (error) { ordered.forEach((node) => place(node, original.get(node.id)!)); return report(`These layers cannot be reordered: ${(error as Error).message}`); }
}
