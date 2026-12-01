import notifyError from '../../../utils/error';
import { ErrorType } from '../../../utils/errorType';
interface SwapParams { nodes: readonly SceneNode[]; }
function descendants(nodes: readonly SceneNode[]): SceneNode[] { const result: SceneNode[] = []; const visit = (node: SceneNode) => { result.push(node); if ('children' in node) node.children.forEach(visit); }; nodes.forEach(visit); return result; }
function hasBindings(paint: any) { return !!paint?.boundVariables && Object.keys(paint.boundVariables).length > 0; }
export function swapSelectedFills({ nodes }: SwapParams) {
  const selected = figma.getSelectionColors();
  if (!selected || selected.paints.length !== 2) { notifyError({ type: ErrorType.INV_SELECTION, message: 'Exactly two unique fills must exist in the selection.' }); return; }
  const [first, second] = selected.paints; const firstJSON = JSON.stringify(first), secondJSON = JSON.stringify(second);
  const affected = descendants(nodes).filter((node): node is SceneNode & { fills: Paint[] } => 'fills' in node && Array.isArray((node as any).fills));
  if (affected.some((node) => (node as any).fillStyleId || (node as any).fills.some(hasBindings))) {
    notifyError({ type: ErrorType.UNSUPPORTED_PROP, message: 'Cannot swap fills on style-backed or variable-bound paints.' });
    return;
  }
  const before = affected.map((node) => ({ node, fills: JSON.parse(JSON.stringify(node.fills)) }));
  try { for (const { node } of before) node.fills = node.fills.map((paint) => { const json = JSON.stringify(paint); return json === firstJSON ? second : json === secondJSON ? first : paint; }); figma.notify('Swapped the two fills across selection'); }
  catch (error) { try { before.forEach(({ node, fills }) => { node.fills = fills; }); } catch { /* best effort */ } notifyError({ type: ErrorType.UNSUPPORTED_PROP, message: `Could not swap fills: ${error instanceof Error ? error.message : String(error)}` }); }
}
