import notifyError from '../../../utils/error';
import { ErrorType } from '../../../utils/errorType';

type Mode = 'al' | 'ac' | 'ar' | 'at' | 'am' | 'ab';
export function alignLayers(mode: Mode, nodes: readonly SceneNode[]) {
  if (!nodes.length) { notifyError({ type: ErrorType.UNSUPPORTED_PROP, message: 'Select at least one layer' }); return; }
  const parent = nodes[0].parent;
  if (!parent || nodes.some((node) => node.parent !== parent) || ('layoutMode' in parent && parent.layoutMode !== 'NONE') || nodes.some((node) => 'rotation' in node && node.rotation !== 0)) { notifyError({ type: ErrorType.UNSUPPORTED_PROP, message: 'alignment requires shared free-positioned siblings' }); return; }
  const bounds = nodes.map((node) => ({ node, left: node.x, top: node.y, right: node.x + node.width, bottom: node.y + node.height }));
  const left = Math.min(...bounds.map((item) => item.left));
  const top = Math.min(...bounds.map((item) => item.top));
  const right = Math.max(...bounds.map((item) => item.right));
  const bottom = Math.max(...bounds.map((item) => item.bottom));
  const center = (left + right) / 2;
  const middle = (top + bottom) / 2;
  for (const item of bounds) {
    if (mode === 'al') item.node.x = left;
    if (mode === 'ac') item.node.x = center - item.node.width / 2;
    if (mode === 'ar') item.node.x = right - item.node.width;
    if (mode === 'at') item.node.y = top;
    if (mode === 'am') item.node.y = middle - item.node.height / 2;
    if (mode === 'ab') item.node.y = bottom - item.node.height;
  }
}
