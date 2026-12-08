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
