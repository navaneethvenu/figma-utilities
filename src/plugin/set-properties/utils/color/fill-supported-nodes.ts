import { figjamNodes, FigjamNodes } from '../figjam-nodes';
import { sceneNode } from '../scene-node';

type UnsupportedFillNodes =
  | SliceNode
  | GroupNode
  | TransformGroupNode
  | SlideRowNode
  | SlideGridNode
  | InteractiveSlideElementNode
  | FigjamNodes;

const unsupportedFillNodes: NodeType[] = [
  'SLICE',
  'GROUP',
  'TRANSFORM_GROUP',
  'SLIDE_ROW',
  'SLIDE_GRID',
  'INTERACTIVE_SLIDE_ELEMENT',
  ...figjamNodes,
];

export type SupportedFillNodes = Exclude<SceneNode, UnsupportedFillNodes>;

export const supportedFillNodes: NodeType[] = sceneNode.filter((nodeType) => !unsupportedFillNodes.includes(nodeType));
