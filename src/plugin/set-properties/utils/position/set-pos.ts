import notifyError from '../../../utils/error';
import { ErrorType } from '../../../utils/errorType';
import { supportedNodes } from './supported-nodes';
import { ensureAbsolutePositioning, parseNumberWithOptionalUnit } from '../node-safety';
import { getOriginFactors, TransformOrigin } from '../../origin';

interface SetPositionProps {
  param: string;
  value: string; // Can be single value or "x,y"; each part may end in % (percent of parent)
  nodes: readonly SceneNode[];
  origin?: TransformOrigin;
}

type Axis = 'x' | 'y';

function parentSize(node: SceneNode, axis: Axis) {
  const parent = node.parent;
  if (!parent || parent === figma.currentPage || !('width' in parent) || !('height' in parent)) return null;
  return axis === 'x' ? parent.width : parent.height;
}

// Resolves one coordinate. Plain numbers are px. A % is a share of the parent's width (x) or height (y).
// The origin picks which point of the layer lands on the coordinate (default: top left, so x is the left edge).
function resolveCoordinate(raw: string, node: SceneNode, axis: Axis, origin?: TransformOrigin): number | null {
  const trimmed = raw.trim();
  const numeric = parseNumberWithOptionalUnit(trimmed, ['px', '%']);
  if (numeric === null) return null;

  let target = numeric;
  if (trimmed.endsWith('%')) {
    const size = parentSize(node, axis);
    if (size === null) return null;
    target = (size * numeric) / 100;
  }

  if (origin && 'width' in node && 'height' in node) {
    const factors = getOriginFactors(origin);
    target -= axis === 'x' ? node.width * factors.ax : node.height * factors.ay;
  }
  return Number.isFinite(target) ? target : null;
}

export function validateGroupPosition(param: string, value: string, nodes: readonly SceneNode[], origin?: TransformOrigin) {
  const parent = nodes[0]?.parent;
  if (!nodes.length || !parent || nodes.some((node) => node.parent !== parent || !('x' in node) || !('y' in node) || !('width' in node) || !('height' in node) || ('rotation' in node && node.rotation !== 0))) {
    throw new Error(`${ErrorType.UNSUPPORTED_PROP}: sel position requires unrotated layers in one coordinate space`);
  }
  if ('layoutMode' in parent && parent.layoutMode !== 'NONE') {
    throw new Error(`${ErrorType.UNSUPPORTED_PROP}: sel position is not supported in Auto Layout`);
  }
  const parts = value.split(',').map((part) => part.trim());
  if (parts.some((part) => parseNumberWithOptionalUnit(part, ['px', '%']) === null)) {
    throw new Error(`${ErrorType.INVALID_VAL}: ${param}${value}`);
  }
  const left = Math.min(...nodes.map((node) => node.x));
  const top = Math.min(...nodes.map((node) => node.y));
  const right = Math.max(...nodes.map((node) => node.x + node.width));
  const bottom = Math.max(...nodes.map((node) => node.y + node.height));
  const { ax, ay } = getOriginFactors(origin ?? 'tl');
  const resolveGroup = (raw: string, axis: Axis, size: number, anchor: number) => {
    const numeric = parseNumberWithOptionalUnit(raw, ['px', '%']);
    if (numeric === null) return null;
    let target = numeric;
    if (raw.endsWith('%')) {
      const parentExtent = parentSize(nodes[0], axis);
      if (parentExtent === null) return null;
      target = parentExtent * numeric / 100;
    }
    return Number.isFinite(target - size * anchor) ? target - size * anchor : null;
  };
  const nextX = param === 'x' || param === 'xy' ? resolveGroup(parts[0], 'x', right - left, ax) : null;
  const nextY = param === 'y' || param === 'xy' ? resolveGroup(param === 'xy' ? parts[1] ?? parts[0] : parts[0], 'y', bottom - top, ay) : null;
  if ((param === 'x' || param === 'xy') && nextX === null) throw new Error(`${ErrorType.INVALID_VAL}: ${param}${value}`);
  if ((param === 'y' || param === 'xy') && nextY === null) throw new Error(`${ErrorType.INVALID_VAL}: ${param}${value}`);
  const dx = nextX === null ? 0 : nextX - left;
  const dy = nextY === null ? 0 : nextY - top;
  return { dx, dy };
}

export function setGroupPosition(param: string, value: string, nodes: readonly SceneNode[], origin?: TransformOrigin) {
  const { dx, dy } = validateGroupPosition(param, value, nodes, origin);
  for (const node of nodes) {
    ensureAbsolutePositioning(node);
    node.x += dx;
    node.y += dy;
  }
}

export default function setPosition({ param, value, nodes, origin }: SetPositionProps) {
  const parts = value.split(',').map((v) => v.trim());

  if (parts.some((v) => parseNumberWithOptionalUnit(v, ['px', '%']) === null)) {
    notifyError({
      type: ErrorType.INVALID_VAL,
      message: param,
    });
    return;
  }

  for (const node of nodes) {
    const nodeCheck = supportedNodes.find((type) => node.type === type);

    if (!nodeCheck) {
      notifyError({
        type: ErrorType.UNSUPPORTED_PROP,
        message: `Position is not applicable on node type ${node.type}`,
      });
      continue;
    }

    const isXY = /xy\b/.test(param);
    const isX = !isXY && /x\b/.test(param);
    const isY = !isXY && /y\b/.test(param);
    if (!isXY && !isX && !isY) {
      notifyError({
        type: ErrorType.INVALID_CMD,
        message: param,
      });
      continue;
    }

    const nextX = isXY || isX ? resolveCoordinate(parts[0], node, 'x', origin) : null;
    const nextY = isXY ? resolveCoordinate(parts[1] ?? parts[0], node, 'y', origin) : isY ? resolveCoordinate(parts[0], node, 'y', origin) : null;
    if ((isXY || isX) && nextX === null) {
      notifyError({ type: ErrorType.INVALID_VAL, message: param });
      continue;
    }
    if ((isXY || isY) && nextY === null) {
      notifyError({ type: ErrorType.INVALID_VAL, message: param });
      continue;
    }

    // Ensure absolute positioning for nodes inside frames with layout
    ensureAbsolutePositioning(node);

    if (nextX !== null) node.x = nextX;
    if (nextY !== null) node.y = nextY;
  }
}
