import { addHistory } from './history';
import parameterRouting from './param-routing';
import parseParameters from './parse-params';
import { ErrorType } from '../utils/errorType';
import { applyModifiedCommand } from './modifiers/apply-modified-token';
import { applyScopedScaleCommand } from './modifiers/apply-scoped-scale-token';
import { parseOriginToken, TransformOrigin } from './origin';
import applyTextCommand from './utils/text/apply-text-command';
import { flattenCommands, propList } from './prop-list';
import { ParsedParameter } from './parse-params';
import { setGroupPosition, validateGroupPosition } from './utils/position/set-pos';
import { validateAlignment } from './utils/arrange/align';

interface LoopScope {
  length: number;
  index: number;
  mode: 'selected' | 'numeric';
  value: number;
  rangeEnd: number;
  name?: string;
  id?: string;
}

interface EachSpec {
  start?: number;
  end?: number;
  body: string;
}

const flatCommands = flattenCommands(propList, {});
const ALIGNMENT_COMMANDS = new Set(['al', 'ac', 'ar', 'at', 'am', 'ab', 'atl', 'atr', 'abl', 'abr', 'acm']);

function asActiveNode(node: SceneNode): SceneNode | null {
  return 'removed' in node && node.removed ? null : node;
}

function dedupeSelection(nodes: readonly SceneNode[]) {
  const unique = new Map<string, SceneNode>();
  for (const node of nodes) {
    const activeNode = asActiveNode(node);
    if (!activeNode) continue;
    if (!unique.has(activeNode.id)) unique.set(activeNode.id, activeNode);
  }
  return Array.from(unique.values());
}

function parseEachToken(token: string): EachSpec | null {
  const parsed = parseParameters({ each: token })[0];
  const group = parsed?.modifierGroup;
  if (!group || group.kind !== 'each') return null;
  return { start: group.start, end: group.end, body: group.body };
}

function resolveLoopVariable(dollarCount: number, key: 'n' | 'N' | 'name' | 'id', stack: readonly LoopScope[]) {
  const target = stack[stack.length - dollarCount];
  if (!target) throw new Error(`Invalid Value: $${key} has no enclosing loop at this depth`);
  if (key === 'name' || key === 'id') {
    const value = target[key];
    if (value === undefined) throw new Error(`Invalid Value: $${key} requires a selected-layer loop`);
    return value;
  }
  return String(key === 'n' ? target.value : target.rangeEnd - target.index * (target.mode === 'numeric' ? Math.sign(target.rangeEnd - target.value || 1) : 1));
}

function substituteLoopVariables(input: string, stack: readonly LoopScope[]) {
  if (/\$+i\b/.test(input)) throw new Error('Invalid Value: $i is retired; use $n or $N');
  return input.replace(/(\$+)(n|N|name|id)\b/g, (_whole, dollars: string, key: 'n' | 'N' | 'name' | 'id') =>
    stack.length ? resolveLoopVariable(dollars.length, key, stack) : _whole
  );
}

async function executeSharedSelection(
  parsedParams: ParsedParameter[],
  scopes: readonly LoopScope[],
  origin?: TransformOrigin
): Promise<number> {
  const nodes = dedupeSelection(figma.currentPage.selection ?? []);
  if (!nodes.length) throw new Error('No nodes selected.');
  validateSharedSelectionCommands(parsedParams);
  let currentOrigin = origin;
  for (const item of parsedParams) {
    if (item.modifierGroup?.kind === 'origin') {
      const token = item.raw ?? item.param;
      currentOrigin = token.match(/^(tl|tr|bl|br|t|l|c|r|b):/)?.[1] as TransformOrigin | undefined;
      if (!currentOrigin) throw new Error(`${ErrorType.INVALID_VAL}: ${token}`);
      const inner = parseParameters({ modifier: item.modifierGroup.body });
      await executeSharedSelection(inner, scopes, currentOrigin);
      continue;
    }
    if (item.originModifier) {
      currentOrigin = parseOriginToken(item.raw ?? item.param) ?? undefined;
      continue;
    }
    if (['x', 'y', 'xy'].includes(item.param)) {
      setGroupPosition(item.param, item.value, nodes, currentOrigin);
    } else {
      const matched = await parameterRouting({ param: item.param, value: item.value, nodes, origin: currentOrigin });
      if (!matched) throw new Error(`${ErrorType.INVALID_CMD}: ${item.param}`);
    }
  }
  return parsedParams.length;
}

function validateModifierSyntax(parsedParams: ParsedParameter[], scopes: readonly LoopScope[]) {
  for (const item of parsedParams) {
    const group = item.modifierGroup;
    if (group && /\$+i\b/.test(group.body)) {
      throw new Error('Invalid Value: $i is retired; use $n or $N');
    }
    if (!group) continue;
    if (group.kind === 'origin') {
      validateModifierSyntax(parseParameters({ modifier: group.body }), scopes);
      continue;
    }
    if (group.kind === 'sel') {
      if (scopes.length) throw new Error(`${ErrorType.INVALID_CMD}: each and sel cannot be combined`);
      const nested = parseParameters({ modifier: group.body });
      validateSharedSelectionCommands(nested);
      const nodes = dedupeSelection(figma.currentPage.selection ?? []);
      if (!nodes.length) throw new Error('No nodes selected.');
      let groupOrigin: TransformOrigin | undefined;
      for (const entry of nested) {
        if (entry.originModifier) {
          groupOrigin = parseOriginToken(entry.raw ?? entry.param) ?? undefined;
          continue;
        }
        if (entry.modifierGroup?.kind === 'origin') {
          const originToken = (entry.raw ?? entry.param).match(/^(tl|tr|bl|br|t|l|c|r|b):/)?.[1];
          groupOrigin = originToken as TransformOrigin | undefined;
          if (!groupOrigin) throw new Error(`${ErrorType.INVALID_VAL}: ${entry.raw ?? entry.param}`);
          const inner = parseParameters({ modifier: entry.modifierGroup.body });
          for (const child of inner) {
            if (['x', 'y', 'xy'].includes(child.param)) validateGroupPosition(child.param, child.value, nodes, groupOrigin);
            else if (ALIGNMENT_COMMANDS.has(child.param)) validateAlignment(nodes);
            else throw new Error(`${ErrorType.INVALID_CMD}: sel does not support ${child.param}`);
          }
          continue;
        }
        if (['x', 'y', 'xy'].includes(entry.param)) validateGroupPosition(entry.param, entry.value, nodes, groupOrigin);
        else if (ALIGNMENT_COMMANDS.has(entry.param)) validateAlignment(nodes);
      }
      validateModifierSyntax(nested, scopes);
      continue;
    }

    const numeric = group.start !== undefined && group.end !== undefined;
    if ((group.start === undefined) !== (group.end === undefined)) throw new Error(`${ErrorType.INVALID_VAL}: ${item.raw ?? item.param}`);
    const layerNodes = numeric ? [null] : dedupeSelection(figma.currentPage.selection ?? []);
    if (!layerNodes.length) throw new Error('No nodes selected.');
    const start = group.start ?? 1;
    const end = group.end ?? start;
    const step = start <= end ? 1 : -1;
    for (const layerNode of layerNodes) {
      if (!numeric && !layerNode) continue;
      const count = numeric ? Math.abs(end - start) + 1 : layerNodes.length;
      for (let index = 0; index < count; index++) {
        const value = numeric ? start + index * step : index + 1;
        const activeNode = layerNode ? asActiveNode(layerNode) : null;
        const loopScope: LoopScope = {
          length: count,
          index,
          mode: numeric ? 'numeric' : 'selected',
          value,
          rangeEnd: numeric ? end : count,
          name: activeNode?.name,
          id: activeNode?.id,
        };
        const rendered = substituteLoopVariables(group.body, [...scopes, loopScope]);
        validateModifierSyntax(parseParameters({ modifier: rendered }), [...scopes, loopScope]);
      }
      if (numeric) break;
    }
  }
}

function validateSharedSelectionCommands(items: readonly ParsedParameter[]): void {
  for (const item of items) {
    if (item.eachCommand || item.modified || item.scopedScaleModifier || item.textCommand || (item.modifierGroup && item.modifierGroup.kind !== 'origin')) {
      throw new Error(`${ErrorType.INVALID_CMD}: sel does not support ${item.raw ?? item.param}`);
    }
    if (item.originModifier) continue;
    if (item.modifierGroup?.kind === 'origin') {
      validateSharedSelectionCommands(parseParameters({ modifier: item.modifierGroup.body }));
      continue;
    }
    if (!['x', 'y', 'xy'].includes(item.param) && !ALIGNMENT_COMMANDS.has(item.param)) {
      throw new Error(`${ErrorType.INVALID_CMD}: sel does not support ${item.raw ?? item.param}`);
    }
  }
}

async function executeParsedParams(
  parsedParams: ParsedParameter[],
  scopes: readonly LoopScope[],
  inheritedOrigin?: TransformOrigin
): Promise<number> {
  let currentOrigin: TransformOrigin | undefined = inheritedOrigin;
  let executableCount = 0;

  for (const {
    param,
    value,
    raw,
    modified,
    scopedScaleModifier,
    originModifier,
    textCommand,
    eachCommand,
    modifierGroup,
  } of parsedParams) {
    const currentSelection = figma.currentPage.selection ?? [];

    if (originModifier) {
      const parsedOrigin = parseOriginToken(raw ?? param);
      if (!parsedOrigin) {
        throw new Error(`${ErrorType.INVALID_VAL}: ${raw ?? param}`);
      }
      currentOrigin = parsedOrigin;
      continue;
    }

    if (modifierGroup) {
      if (modifierGroup.kind === 'origin') {
        const nestedParams = parseParameters({ modifier: modifierGroup.body });
        const groupOrigin = (raw ?? param).match(/^(tl|tr|bl|br|t|l|c|r|b):/)?.[1] as TransformOrigin | undefined;
        if (!groupOrigin) throw new Error(`${ErrorType.INVALID_VAL}: ${raw ?? param}`);
        executableCount += await executeParsedParams(nestedParams, scopes, groupOrigin);
        continue;
      }
      if (modifierGroup.kind === 'sel') {
        const nestedParams = parseParameters({ modifier: modifierGroup.body });
        if (scopes.length) throw new Error(`${ErrorType.INVALID_CMD}: each and sel cannot be combined`);
        if (nestedParams.some((item) => item.eachCommand || item.modifierGroup)) {
          throw new Error(`${ErrorType.INVALID_CMD}: sel cannot contain each or another modifier group`);
        }
        executableCount += await executeSharedSelection(nestedParams, scopes, currentOrigin);
        continue;
      }
    }

    if (eachCommand) {
      const eachToken = raw ?? param;
      const parsedEach = parseEachToken(eachToken);
      if (!parsedEach) {
        throw new Error(`${ErrorType.INVALID_VAL}: ${eachToken}`);
      }

      const selectionSnapshot = dedupeSelection(currentSelection);
      const loopValues =
        parsedEach.start !== undefined && parsedEach.end !== undefined
          ? (() => {
              const values: number[] = [];
              const step = parsedEach.start <= parsedEach.end ? 1 : -1;
              for (let n = parsedEach.start; step > 0 ? n <= parsedEach.end : n >= parsedEach.end; n += step) {
                values.push(n);
              }
              return values;
            })()
          : null;

      if (!loopValues && selectionSnapshot.length === 0) {
        throw new Error('No nodes selected.');
      }

      const collectedSelection: SceneNode[] = [];
      try {
      if (loopValues) {
        const length = loopValues.length;
        for (let i = 0; i < length; i++) {
          const valueAtIndex = loopValues[i];
          const loopScope: LoopScope = {
            length,
            index: i,
            mode: 'numeric',
            value: valueAtIndex,
            rangeEnd: parsedEach.end as number,
          };

          figma.currentPage.selection = selectionSnapshot;
          const renderedBody = substituteLoopVariables(parsedEach.body, [...scopes, loopScope]);
          const nestedParams = parseParameters({ each: renderedBody });
          const nestedCount = await executeParsedParams(nestedParams, [...scopes, loopScope], currentOrigin);
          if (nestedCount === 0) {
            throw new Error(`${ErrorType.INVALID_CMD}: each body produced no commands`);
          }
          collectedSelection.push(...(figma.currentPage.selection ?? []));
        }
      } else {
        const length = selectionSnapshot.length;
        for (let i = 0; i < length; i++) {
          const loopNode = selectionSnapshot[i];
          const activeNode = asActiveNode(loopNode);
          if (!activeNode) continue;

          const loopScope: LoopScope = {
            length,
            index: i,
            mode: 'selected',
            value: i + 1,
            rangeEnd: length,
            name: activeNode.name,
            id: activeNode.id,
          };

          figma.currentPage.selection = [activeNode];
          const renderedBody = substituteLoopVariables(parsedEach.body, [...scopes, loopScope]);
          const nestedParams = parseParameters({ each: renderedBody });
          const nestedCount = await executeParsedParams(nestedParams, [...scopes, loopScope], currentOrigin);
          if (nestedCount === 0) {
            throw new Error(`${ErrorType.INVALID_CMD}: each body produced no commands`);
          }
          collectedSelection.push(...(figma.currentPage.selection ?? []));
        }
      }
      } catch (error) {
        figma.currentPage.selection = selectionSnapshot;
        throw error;
      }

      figma.currentPage.selection = dedupeSelection(collectedSelection);
      executableCount++;
      continue;
    }

    if (modified) {
      if (currentSelection.length === 0) throw new Error('No nodes selected.');
      await applyModifiedCommand(raw ?? param, currentSelection, currentOrigin);
      executableCount++;
      continue;
    }

    if (scopedScaleModifier) {
      if (currentSelection.length === 0) throw new Error('No nodes selected.');
      await applyScopedScaleCommand(raw ?? param, currentSelection, currentOrigin);
      executableCount++;
      continue;
    }

    if (textCommand) {
      if (currentSelection.length === 0) throw new Error('No nodes selected.');
      await applyTextCommand(raw ?? param, currentSelection);
      executableCount++;
      continue;
    }

    const commandDef = flatCommands[param];
    const requiresSelection = commandDef ? commandDef.requiresSelection !== false : true;
    if (requiresSelection && currentSelection.length === 0) throw new Error('No nodes selected.');

    const matched = await parameterRouting({ param, value, nodes: currentSelection, origin: currentOrigin });
    if (!matched) {
      throw new Error(`${ErrorType.INVALID_CMD}: ${param}${value}`);
    }
    executableCount++;
  }

  return executableCount;
}

export default async function setProperties(parameters: { [key: string]: string }) {
  try {
    const parsedParams = parseParameters(parameters);
    validateModifierSyntax(parsedParams, []);
    const executableCount = await executeParsedParams(parsedParams, []);

    if (executableCount === 0) {
      throw new Error(`${ErrorType.INVALID_CMD}: origin modifier requires a following command`);
    }

    await addHistory(parsedParams);
    figma.commitUndo();

    if (!parsedParams.some(({ param }) => param === 'inv')) figma.notify('Properties set successfully.');
  } catch (e: any) {
    console.log(e);
    figma.notify(e.message);
    throw e;
  }
}
