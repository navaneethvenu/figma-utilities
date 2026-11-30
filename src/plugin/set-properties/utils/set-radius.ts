import notifyError from '../../utils/error';
import { ErrorType } from '../../utils/errorType';
import { parseNumberWithOptionalUnit } from './node-safety';

interface setRadiusProps {
  param: string;
  value: string;
  nodes: readonly SceneNode[];
}

export default function setRadius({ param, value, nodes }: setRadiusProps) {
  const radius = parseNumberWithOptionalUnit(value, ['px']);

  // In a mixed selection, skip layers that have no corner radius (e.g. text) and apply to the rest.
  // Only report "not applicable" when nothing in the selection supports radius.
  const radiusTypes = ['FRAME', 'RECTANGLE', 'POLYGON', 'ELLIPSE', 'STAR', 'VECTOR'];
  const supportedNodes = nodes.filter((n) => radiusTypes.includes(n.type));
  const targetNodes = supportedNodes.length > 0 ? supportedNodes : nodes;

  for (const node of targetNodes) {
    const nodeTypeCheck =
      node.type === 'FRAME' ||
      node.type === 'RECTANGLE' ||
      node.type === 'POLYGON' ||
      node.type === 'ELLIPSE' ||
      node.type === 'STAR' ||
      node.type === 'VECTOR';
    const specificRadiusNodeTypeCheck = node.type === 'FRAME' || node.type === 'RECTANGLE';
    const individualRadiiErrorMessage = 'Individual Radii are not applicable on node type';

    if (nodeTypeCheck) {
      if (radius !== null && Number.isFinite(radius)) {
        //Top Corner Radii
        if (/rt.*/.test(param)) {
          //Top Left Corner Radius
          if (/rtl\b/.test(param)) {
            if (specificRadiusNodeTypeCheck) {
              node.topLeftRadius = radius;
            } else {
              //Unsupported Prop
              notifyError({
                type: ErrorType.UNSUPPORTED_PROP,
                message: `${individualRadiiErrorMessage} ${node.type}`,
              });
            }
          }

          //Top Right Corner Radius
          else if (/rtr\b/.test(param)) {
            if (specificRadiusNodeTypeCheck) {
              node.topRightRadius = radius;
            } else {
              //Unsupported Prop
              notifyError({
                type: ErrorType.UNSUPPORTED_PROP,
                message: `${individualRadiiErrorMessage} ${node.type}`,
              });
            }
          }

          //Both Radii
          else if (/rt\b/.test(param)) {
            if (specificRadiusNodeTypeCheck) {
              node.topLeftRadius = radius;
              node.topRightRadius = radius;
            } else {
              //Unsupported Prop
              notifyError({
                type: ErrorType.UNSUPPORTED_PROP,
                message: `${individualRadiiErrorMessage} ${node.type}`,
              });
            }
          }

          //Invalid Command
          else {
            notifyError({
              type: ErrorType.INVALID_CMD,
              message: param,
            });
          }
        }

        //Bottom Corner Radii
        else if (/rb.*/.test(param)) {
          //Bottom Left Corner Radius
          if (/rbl\b/.test(param)) {
            if (specificRadiusNodeTypeCheck) {
              node.bottomLeftRadius = radius;
            } else {
              //Unsupported Prop
              notifyError({
                type: ErrorType.UNSUPPORTED_PROP,
                message: `${individualRadiiErrorMessage} ${node.type}`,
              });
            }
          }

          //Bottom Right Corner Radius
          else if (/rbr\b/.test(param)) {
            if (specificRadiusNodeTypeCheck) {
              node.bottomRightRadius = radius;
            } else {
              //Unsupported Prop
              notifyError({
                type: ErrorType.UNSUPPORTED_PROP,
                message: `${individualRadiiErrorMessage} ${node.type}`,
              });
            }
          }

          //Both Radii
          else if (/rb\b/.test(param)) {
            if (specificRadiusNodeTypeCheck) {
              node.bottomLeftRadius = radius;
              node.bottomRightRadius = radius;
            } else {
              //Unsupported Prop
              notifyError({
                type: ErrorType.UNSUPPORTED_PROP,
                message: `${individualRadiiErrorMessage} ${node.type}`,
              });
            }
          }

          //Invalid Command
          else {
            notifyError({
              type: ErrorType.INVALID_CMD,
              message: param,
            });
          }
        }

        //Left Corner Radii
        else if (/rl.*/.test(param)) {
          if (specificRadiusNodeTypeCheck) {
            node.topLeftRadius = radius;
            node.bottomLeftRadius = radius;
          } else {
            //Unsupported Prop
            notifyError({
              type: ErrorType.UNSUPPORTED_PROP,
              message: `${individualRadiiErrorMessage} ${node.type}`,
            });
          }
        }

        //Right Corner Radii
        else if (/rr.*/.test(param)) {
          if (specificRadiusNodeTypeCheck) {
            node.topRightRadius = radius;
            node.bottomRightRadius = radius;
          } else {
            //Unsupported Prop
            notifyError({
              type: ErrorType.UNSUPPORTED_PROP,
              message: `${individualRadiiErrorMessage} ${node.type}`,
            });
          }
        }

        //Complete Corner Radius
        else if (/r\b/.test(param)) {
          node.cornerRadius = radius;
        }

        //Invalid Command
        else {
          notifyError({
            type: ErrorType.INVALID_CMD,
            message: param,
          });
        }
      }

      //Invalid Value
      else {
        notifyError({
          type: ErrorType.INVALID_VAL,
          message: param,
        });
      }
    }
    //Unsupported Prop
    else {
      notifyError({
        type: ErrorType.UNSUPPORTED_PROP,
        message: `Radius is not applicable on node type ${node.type}`,
      });
    }
  }
}
