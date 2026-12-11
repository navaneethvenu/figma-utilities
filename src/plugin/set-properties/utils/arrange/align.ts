import { ErrorType } from '../../../utils/errorType';

export type Mode =
  | 'al'
  | 'ac'
  | 'ar'
  | 'at'
  | 'am'
  | 'ab'
  | 'atl'
  | 'atr'
  | 'abl'
  | 'abr'
  | 'acm';

const LEFT_MODES: ReadonlySet<Mode> = new Set(['al', 'atl', 'abl']);
const RIGHT_MODES: ReadonlySet<Mode> = new Set(['ar', 'atr', 'abr']);
const HCENTER_MODES: ReadonlySet<Mode> = new Set(['ac', 'acm']);
const TOP_MODES: ReadonlySet<Mode> = new Set(['at', 'atl', 'atr']);
const BOTTOM_MODES: ReadonlySet<Mode> = new Set(['ab', 'abl', 'abr']);
const VCENTER_MODES: ReadonlySet<Mode> = new Set(['am', 'acm']);

function failAlignment(message: string): never {
  throw new Error(`${ErrorType.UNSUPPORTED_PROP}: ${message}`);
}

function setConstraints(node: SceneNode, mode: Mode) {
  if (!('constraints' in node)) {
    failAlignment(`alignment constraints are not available on ${node.type}`);
  }
  const constraints = (node as SceneNode & ConstraintMixin).constraints;
  const horizontal = LEFT_MODES.has(mode) ? 'MIN' : HCENTER_MODES.has(mode) ? 'CENTER' : RIGHT_MODES.has(mode) ? 'MAX' : constraints.horizontal;
  const vertical = TOP_MODES.has(mode) ? 'MIN' : VCENTER_MODES.has(mode) ? 'CENTER' : BOTTOM_MODES.has(mode) ? 'MAX' : constraints.vertical;
  (node as SceneNode & ConstraintMixin).constraints = { horizontal, vertical };
}

export function validateAlignment(nodes: readonly SceneNode[]) {
  if (!nodes.length) failAlignment('Select at least one layer');
  const parent = nodes[0].parent;
  if (!parent || nodes.some((node) => node.parent !== parent) || ('layoutMode' in parent && parent.layoutMode !== 'NONE') || nodes.some((node) => 'rotation' in node && node.rotation !== 0)) failAlignment('alignment requires shared free-positioned siblings');
  for (const node of nodes) {
    const nodeType = node.type;
    if (!('constraints' in node)) failAlignment(`alignment constraints are not available on ${nodeType}`);
    if (!('x' in node) || !('y' in node) || !('width' in node) || !('height' in node)) failAlignment(`alignment geometry is not available on ${nodeType}`);
  }
  if (nodes.length === 1) {
    if (!('width' in parent) || !('height' in parent)) failAlignment('align to parent requires a parent with dimensions');
  }
}

export function alignLayers(mode: Mode, nodes: readonly SceneNode[]) {
  validateAlignment(nodes);
  const parent = nodes[0].parent;
  if (nodes.length === 1) {
    const frame = parent as unknown as { width: number; height: number };
    const node = nodes[0];
    if (LEFT_MODES.has(mode)) node.x = 0;
    if (RIGHT_MODES.has(mode)) node.x = frame.width - node.width;
    if (HCENTER_MODES.has(mode)) node.x = (frame.width - node.width) / 2;
    if (TOP_MODES.has(mode)) node.y = 0;
    if (BOTTOM_MODES.has(mode)) node.y = frame.height - node.height;
    if (VCENTER_MODES.has(mode)) node.y = (frame.height - node.height) / 2;
    setConstraints(node, mode);
    return;
  }
  const bounds = nodes.map((node) => ({ node, left: node.x, top: node.y, right: node.x + node.width, bottom: node.y + node.height }));
  const left = Math.min(...bounds.map((item) => item.left));
  const top = Math.min(...bounds.map((item) => item.top));
  const right = Math.max(...bounds.map((item) => item.right));
  const bottom = Math.max(...bounds.map((item) => item.bottom));
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  for (const { node } of bounds) {
    if (!('constraints' in node)) failAlignment(`alignment constraints are not available on ${node.type}`);
  }
  for (const item of bounds) {
    if (LEFT_MODES.has(mode)) item.node.x = left;
    if (RIGHT_MODES.has(mode)) item.node.x = right - item.node.width;
    if (HCENTER_MODES.has(mode)) item.node.x = centerX - item.node.width / 2;
    if (TOP_MODES.has(mode)) item.node.y = top;
    if (BOTTOM_MODES.has(mode)) item.node.y = bottom - item.node.height;
    if (VCENTER_MODES.has(mode)) item.node.y = centerY - item.node.height / 2;
    setConstraints(item.node, mode);
  }
}
