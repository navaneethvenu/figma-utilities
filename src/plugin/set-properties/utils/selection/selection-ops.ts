import notifyError from '../../../utils/error';
import applyAutolayout from '../autolayout/apply-autolayout';
import { ErrorType } from '../../../utils/errorType';
import { captureGridSlot, restoreGridSlot } from '../wrap/grid-slot';

interface SelectionOpsProps {
  param: string;
  value?: string;
  nodes: readonly SceneNode[];
}

function isContainer(node: BaseNode | null): node is BaseNode & ChildrenMixin {
  return !!node && 'children' in node;
}

function dedupeStable(nodes: SceneNode[]): SceneNode[] {
  const seen = new Set<string>();
  const ordered: SceneNode[] = [];
  for (const node of nodes) {
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    ordered.push(node);
  }
  return ordered;
}

function notifyOk(message: string) {
  figma.notify(message);
}

// sela - select all siblings in the common parent; page top-level when nothing is selected.
function selectAll(nodes: readonly SceneNode[]) {
  if (!nodes.length) {
    figma.currentPage.selection = [...figma.currentPage.children];
    notifyOk(`Selected ${figma.currentPage.children.length} top-level layers`);
    return;
  }
  const parents = new Set<BaseNode & ChildrenMixin>();
  for (const node of nodes) {
    if (isContainer(node.parent)) parents.add(node.parent);
  }
  const next: SceneNode[] = [];
  for (const parent of parents) {
    for (const child of parent.children) next.push(child);
  }
  const ordered = dedupeStable(next);
  figma.currentPage.selection = ordered;
  notifyOk(`Selected ${ordered.length} sibling${ordered.length === 1 ? '' : 's'}`);
}

// group - one group in the common parent; refuses across parents, nothing moves.
function groupNodes(nodes: readonly SceneNode[]) {
  if (nodes.length < 2) {
    notifyError({ type: ErrorType.INVALID_VAL, message: 'group needs at least two selected layers' });
    return;
  }
  const parent = nodes[0].parent;
  if (!isContainer(parent) || nodes.some((n) => n.parent !== parent)) {
    notifyError({
      type: ErrorType.UNSUPPORTED_PROP,
      message: 'These layers cannot be grouped: selected layers are in different containers',
    });
    return;
  }
  const lowestIndex = Math.min(...nodes.map((n) => parent.children.indexOf(n)));
  const gridSlot = captureGridSlot(nodes);
  const group = figma.group(nodes, parent, Math.max(lowestIndex, 0));
  restoreGridSlot(group, gridSlot);
  group.name = 'Group';
  figma.currentPage.selection = [group];
  notifyOk(`Grouped ${nodes.length} layers`);
}

// ungroup - every selected GROUP; non-groups skipped with a count, never an error on mixed selections.
function ungroupNodes(nodes: readonly SceneNode[]) {
  const groups = nodes.filter((n): n is GroupNode => n.type === 'GROUP');
  const skipped = nodes.length - groups.length;
  if (!groups.length) {
    notifyError({ type: ErrorType.UNSUPPORTED_PROP, message: 'ungroup applies to groups; none selected' });
    return;
  }
  const freed: SceneNode[] = [];
  for (const g of groups) {
    freed.push(...figma.ungroup(g));
  }
  figma.currentPage.selection = freed;
  notifyOk(`Ungrouped ${groups.length} group${groups.length === 1 ? '' : 's'}${skipped ? `, skipped ${skipped} non-group${skipped === 1 ? '' : 's'}` : ''}`);
}

// lock / unlock, hide / show - plain toggles over the selection.
function setLocked(nodes: readonly SceneNode[], locked: boolean) {
  for (const node of nodes) node.locked = locked;
  notifyOk(`${locked ? 'Locked' : 'Unlocked'} ${nodes.length} layer${nodes.length === 1 ? '' : 's'}`);
}

function setVisible(nodes: readonly SceneNode[], visible: boolean) {
  for (const node of nodes) node.visible = visible;
  notifyOk(`${visible ? 'Showed' : 'Hid'} ${nodes.length} layer${nodes.length === 1 ? '' : 's'}`);
}

// rename:"..." - every selected layer gets exactly the name; $n counts forward and $N counts backward (1-based).
function renameNodes(param: string, value: string | undefined, nodes: readonly SceneNode[]) {
  const match = `${param}${value ?? ''}`.match(/^rename:?"([\s\S]*)"$/);
  const raw = match ? match[1] : value;
  if (raw === undefined) {
    notifyError({ type: ErrorType.INVALID_VAL, message: 'Use rename:"name" ($n = forward number, $N = reverse number)' });
    return;
  }
  const template = raw;
  if (!template.length) {
    notifyError({ type: ErrorType.INVALID_VAL, message: 'rename needs a name: rename:"name"' });
    return;
  }
  nodes.forEach((node, i) => {
    node.name = template.replace(/\$n/g, String(i + 1)).replace(/\$N/g, String(nodes.length - i));
  });
  notifyOk(`Renamed ${nodes.length} layer${nodes.length === 1 ? '' : 's'}`);
}

// frame - one frame around the whole selection, like Figma's Frame selection. Refuses with one line when nothing is selected.
function frameNodes(nodes: readonly SceneNode[]): FrameNode | null {
  if (nodes.length === 0) {
    notifyError({ type: ErrorType.INVALID_VAL, message: 'frame needs at least one selected layer' });
    return null;
  }
  const parent = nodes[0].parent;
  if (!isContainer(parent) || nodes.some((n) => n.parent !== parent)) {
    notifyError({
      type: ErrorType.UNSUPPORTED_PROP,
      message: 'These layers cannot be framed: selected layers are in different containers',
    });
    return null;
  }
  const container = parent as BaseNode & ChildrenMixin;
  const lowestIndex = Math.min(...nodes.map((n) => container.children.indexOf(n)));
  const left = Math.min(...nodes.map((n) => n.x));
  const top = Math.min(...nodes.map((n) => n.y));
  const right = Math.max(...nodes.map((n) => n.x + n.width));
  const bottom = Math.max(...nodes.map((n) => n.y + n.height));
  const gridSlot = captureGridSlot(nodes);
  const frame = figma.createFrame();
  frame.name = 'Frame';
  container.insertChild(Math.max(lowestIndex, 0), frame);
  frame.x = left;
  frame.y = top;
  frame.resizeWithoutConstraints(Math.max(right - left, 1), Math.max(bottom - top, 1));
  for (const node of nodes) {
    const relX = node.x - left;
    const relY = node.y - top;
    frame.appendChild(node);
    node.x = relX;
    node.y = relY;
  }
  restoreGridSlot(frame, gridSlot);
  figma.currentPage.selection = [frame];
  notifyOk(`Framed ${nodes.length} layer${nodes.length === 1 ? '' : 's'}`);
  return frame;
}

// alf family - auto-layout frame: Shift+A semantics. A single selected frame/component gets auto layout
// applied directly; anything else is wrapped in one frame first. alf infers the direction from the
// children; alfh and alfv force horizontal or vertical.
function autoLayoutFrame(nodes: readonly SceneNode[], direction: 'AUTO' | 'HORIZONTAL' | 'VERTICAL' = 'AUTO') {
  if (nodes.length === 0) {
    notifyError({ type: ErrorType.INVALID_VAL, message: 'alf needs at least one selected layer' });
    return;
  }
  let target: SceneNode;
  if (nodes.length === 1 && 'children' in nodes[0] && 'layoutMode' in nodes[0]) {
    target = nodes[0];
  } else {
    const framed = frameNodes(nodes);
    if (!framed) return;
    target = framed;
  }
  applyAutolayout({ direction, nodes: [target] });
}

export default function selectionOps({ param, value, nodes }: SelectionOpsProps) {
  const token = param.trim();
  if (/^sela\b/.test(token)) return selectAll(nodes);
  if (/^group\b/.test(token)) return groupNodes(nodes);
  if (/^ungroup\b/.test(token)) return ungroupNodes(nodes);
  if (/^lock\b/.test(token)) return setLocked(nodes, true);
  if (/^unlock\b/.test(token)) return setLocked(nodes, false);
  if (/^hide\b/.test(token)) return setVisible(nodes, false);
  if (/^show\b/.test(token)) return setVisible(nodes, true);
  if (/^frame\b/.test(token)) { frameNodes(nodes); return; }
  if (/^alfh\b/.test(token)) { autoLayoutFrame(nodes, 'HORIZONTAL'); return; }
  if (/^alfv\b/.test(token)) { autoLayoutFrame(nodes, 'VERTICAL'); return; }
  if (/^alf\b/.test(token)) { autoLayoutFrame(nodes); return; }
  if (/^rename\b/.test(token)) return renameNodes(token, value, nodes);
  notifyError({ type: ErrorType.INVALID_CMD, message: param });
}
