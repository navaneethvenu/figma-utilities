import notifyError from '../../../utils/error';
import { ErrorType } from '../../../utils/errorType';
import { supportedNodes, SupportedNodes } from './supported-nodes';
import { ensureAbsolutePositioning } from '../node-safety';
import { resolveDockDistance } from './resolve-dock-distance';

interface dockProps {
  param: string;
  nodes: readonly SceneNode[];
  value: string;
}

export default function dockWithConstraints({ param, nodes, value }: dockProps) {
  const direction = param.slice(1);
  const distances = nodes.map((node) => ({
    horizontal: /l|r/.test(direction) ? resolveDockDistance(value, node, 'x') : null,
    vertical: /t|b/.test(direction) ? resolveDockDistance(value, node, 'y') : null,
  }));
  if (distances.some((item) => (/l|r/.test(direction) && item.horizontal === null) || (/t|b/.test(direction) && item.vertical === null))) {
    notifyError({
      type: ErrorType.INVALID_VAL,
      message: param,
    });
    return;
  }

  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index];
    const offsetX = distances[index].horizontal;
    const offsetY = distances[index].vertical;
    const nodeCheck = supportedNodes.find((type) => node.type === type);
    let assertedNode = node as SupportedNodes;

    const parentNode = assertedNode.parent;

    //Unsupported Parent
    if (parentNode === figma.currentPage)
      notifyError({
        type: ErrorType.UNSUPPORTED_PROP,
        message: `Dock is not applicable on top level objects`,
      });
    else {
      if (nodeCheck !== undefined) {
        if (!('width' in parentNode) || !('height' in parentNode)) {
          notifyError({
            type: ErrorType.UNSUPPORTED_PROP,
            message: `Dock is not applicable for parent type ${parentNode.type}`,
          });
          continue;
        }

        ensureAbsolutePositioning(assertedNode);

        if (param.includes('l')) {
          assertedNode.x = offsetX as number;
          assertedNode.constraints = {
            horizontal: 'MIN',
            vertical: assertedNode.constraints.vertical,
          };
        }
        if (param.includes('r')) {
          assertedNode.x = (parentNode as SupportedNodes).width - (offsetX as number) - assertedNode.width;
          assertedNode.constraints = {
            horizontal: 'MAX',
            vertical: assertedNode.constraints.vertical,
          };
        }
        if (param.includes('t')) {
          assertedNode.y = offsetY as number;
          assertedNode.constraints = {
            horizontal: assertedNode.constraints.horizontal,
            vertical: 'MIN',
          };
        }
        if (param.includes('b')) {
          assertedNode.y = (parentNode as SupportedNodes).height - (offsetY as number) - assertedNode.height;
          assertedNode.constraints = {
            horizontal: assertedNode.constraints.horizontal,
            vertical: 'MAX',
          };
        }
      }

      //Unsupported Prop
      else {
        notifyError({
          type: ErrorType.UNSUPPORTED_PROP,
          message: `Dock is not applicable on node type ${node.type}`,
        });
      }
    }
  }
}
