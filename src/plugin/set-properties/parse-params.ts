import { tokenizeParameterInput } from './tokenize-input';
import { isValueValidForCommand } from './value-validation';
import { flattenCommands, propList } from './prop-list';
import parseModifiedToken from './modifiers/parse-modified-token';
import parseScopedScaleToken from './modifiers/parse-scoped-scale-token';
import { parseOriginToken, splitOriginPrefixedToken } from './origin';
export interface ParsedParameter {
  param: string;
  value: string;
  raw?: string;
  modified?: boolean;
  scopedScaleModifier?: boolean;
  originModifier?: boolean;
  textCommand?: boolean;
  eachCommand?: boolean;
  modifierGroup?: { kind: 'origin' | 'each' | 'sel'; start?: number; end?: number; body: string };
}

const commandCatalog = flattenCommands(propList, {});
const sortedCommands = Object.values(commandCatalog).sort((a, b) => b.shortcut.length - a.shortcut.length);

const OP_PREFIX_RE = /^(\+\+|--|\*\*|\/\/|\+|-|\*|\/)?/;
const TEXT_QUOTED = '"((?:\\\\.|[^"\\\\])*)"';

function modifierBody(token: string, prefix: string): string | null {
  const tail = token.slice(prefix.length);
  if (!tail.startsWith('(')) return tail.trim() || null;
  if (!tail.endsWith(')')) return null;
  let depth = 0;
  let inQuotes = false;
  let escaped = false;
  for (let i = 0; i < tail.length; i++) {
    const ch = tail[i];
    if (escaped) { escaped = false; continue; }
    if (ch === '\\') { escaped = true; continue; }
    if (ch === '"') { inQuotes = !inQuotes; continue; }
    if (inQuotes) continue;
    if (ch === '(') depth++;
    else if (ch === ')' && --depth === 0 && i !== tail.length - 1) return null;
    else if (depth < 0) return null;
  }
  return depth === 0 ? tail.slice(1, -1).trim() || null : null;
}

function parseModifierToken(token: string): ParsedParameter | null {
  const eachMatch = token.match(/^each(?:(-?\d+)\.\.(-?\d+))?:/);
  if (eachMatch) {
    if (eachMatch[1] !== undefined && (!Number.isSafeInteger(Number(eachMatch[1])) || !Number.isSafeInteger(Number(eachMatch[2])))) return null;
    const body = modifierBody(token, eachMatch[0]);
    if (!body) return null;
    return { param: token, value: '', raw: token, eachCommand: true,
      modifierGroup: { kind: 'each', start: eachMatch[1] === undefined ? undefined : Number(eachMatch[1]), end: eachMatch[2] === undefined ? undefined : Number(eachMatch[2]), body } };
  }
  if (token.startsWith('sel:')) {
    const body = modifierBody(token, 'sel:');
    return body ? { param: token, value: '', raw: token, modifierGroup: { kind: 'sel', body } } : null;
  }
  if (/^each\b/.test(token) || token.startsWith('each(')) return null;
  const originMatch = token.match(/^(tl|tr|bl|br|t|l|c|r|b):/);
  if (originMatch && token.slice(originMatch[0].length).startsWith('(')) {
    const body = modifierBody(token, originMatch[0]);
    return body ? { param: token, value: '', raw: token, modifierGroup: { kind: 'origin', body } } : null;
  }
  return null;
}

function parseTextCommandToken(token: string): ParsedParameter | null {
  const replaceFirstRe = new RegExp(`^t:?${TEXT_QUOTED}=>${TEXT_QUOTED}$`);
  const replaceAllRe = new RegExp(`^all:t:?${TEXT_QUOTED}=>${TEXT_QUOTED}$`);
  const namedReplaceRe = new RegExp(`^replace:?${TEXT_QUOTED}=>${TEXT_QUOTED}$`);
  const namedReplaceAllRe = new RegExp(`^replaceall:?${TEXT_QUOTED}=>${TEXT_QUOTED}$`);
  const setRe = new RegExp(`^t:?${TEXT_QUOTED}$`);
  const namedAppendRe = new RegExp(`^append:?${TEXT_QUOTED}$`);
  const namedPrependRe = new RegExp(`^prepend:?${TEXT_QUOTED}$`);
  const appendRe = new RegExp(`^\\+t:?${TEXT_QUOTED}$`);
  const prependRe = new RegExp(`^pre:\\+t:?${TEXT_QUOTED}$`);
  const postAppendRe = new RegExp(`^post:\\+t:?${TEXT_QUOTED}$`);
  const splitRe = new RegExp(`^split:?${TEXT_QUOTED}$`);

  if (
    replaceFirstRe.test(token) ||
    replaceAllRe.test(token) ||
    namedReplaceRe.test(token) ||
    namedReplaceAllRe.test(token) ||
    setRe.test(token) ||
    namedAppendRe.test(token) ||
    namedPrependRe.test(token) ||
    appendRe.test(token) ||
    prependRe.test(token) ||
    postAppendRe.test(token) ||
    token === 'split' ||
    token === 'split:' ||
    splitRe.test(token) ||
    /^\*t\d+$/.test(token)
  ) {
    return { param: token, value: '', raw: token, textCommand: true };
  }

  return null;
}

function parseToken(token: string): ParsedParameter | null {
  const commands = sortedCommands;

  for (const command of commands) {
    if (!token.startsWith(command.shortcut)) continue;

    const value = token.slice(command.shortcut.length);

    if (command.hasValue === false) {
      if (value === '' && command.action) return { param: command.shortcut, value: '' };
      continue;
    }

    if (isValueValidForCommand(command, value)) {
      return { param: command.shortcut, value };
    }
  }

  return null;
}

function isModifierEnabledCommand(command: string) {
  const flattened = commandCatalog;
  const prop = flattened[command];
  return Boolean(prop?.supportsModifiers);
}

function isInvalidValueForKnownCommand(token: string): boolean {
  const commands = sortedCommands;

  const prefixMatch = token.match(OP_PREFIX_RE);
  const prefix = prefixMatch?.[0] ?? '';
  const rest = token.slice(prefix.length);

  for (const command of commands) {
    if (!rest.startsWith(command.shortcut)) continue;
    if (command.hasValue === false) return false;

    const value = rest.slice(command.shortcut.length);
    if (value === '') return false;
    if (isValueValidForCommand(command, value)) return false;
    if (value.includes('..')) return true;
    if (value.startsWith('.') || value.endsWith('.')) return true;
    return true;
  }

  return false;
}

export default function parseParameters(parameters: { [key: string]: string }): ParsedParameter[] {
  const parsedParams: ParsedParameter[] = [];

  for (const key in parameters) {
    const rawValues = tokenizeParameterInput(parameters[key]);
    const values = rawValues.map((value, index) => {
      const next = rawValues[index + 1];
      if (value === 'reverse' && next === 'positions') return 'reverse';
      if (value === 'rotate' && next === 'positions') return 'rotate';
      return value;
    }).filter((value, index) => !(rawValues[index - 1] === 'reverse' && value === 'positions') && !(rawValues[index - 1] === 'rotate' && value === 'positions'))
      .filter((value) => value.trim() !== '');

    for (const value of values) {
      const parsedModifier = parseModifierToken(value);
      if (parsedModifier) {
        parsedParams.push(parsedModifier);
        continue;
      }

      const parsedOrigin = parseOriginToken(value);
      if (parsedOrigin) {
        parsedParams.push({ param: value, value: '', raw: value, originModifier: true });
        continue;
      }

      const parsedTextCommand = parseTextCommandToken(value);
      if (parsedTextCommand) {
        parsedParams.push(parsedTextCommand);
        continue;
      }

      if (value.startsWith('each')) {
        throw new Error(`Invalid Value: ${value}`);
      }

      const compactOrigin = splitOriginPrefixedToken(value);
      if (compactOrigin.length > 1) {
        for (const part of compactOrigin) {
          const parsedOriginPart = parseOriginToken(part);
          if (parsedOriginPart) parsedParams.push({ param: part, value: '', raw: part, originModifier: true });
          else {
            const partMayBeModified = part.includes('..') || part.startsWith('sc:') || /^[+\-*/]/.test(part);
            const parsedModifiedPart = partMayBeModified ? parseModifiedToken(part) : null;
            if (parsedModifiedPart && isModifierEnabledCommand(parsedModifiedPart.command)) {
              parsedParams.push({ param: part, value: '', raw: part, modified: true });
            } else {
              const parsedPart = parseToken(part);
              if (!parsedPart) throw new Error(`Invalid Command: ${part}`);
              parsedParams.push(parsedPart);
            }
          }
        }
        continue;
      }

      const mayBeModified =
        value.includes('..') ||
        value.startsWith('sc:') ||
        value.startsWith('++') ||
        value.startsWith('--') ||
        value.startsWith('**') ||
        value.startsWith('//') ||
        value.startsWith('+') ||
        value.startsWith('-') ||
        value.startsWith('*') ||
        value.startsWith('/');

      if (mayBeModified) {
        const parsedScopedScale = parseScopedScaleToken(value);
        if (parsedScopedScale) {
          parsedParams.push({ param: value, value: '', raw: value, scopedScaleModifier: true });
          continue;
        }

        const parsedModified = parseModifiedToken(value);
        if (parsedModified && isModifierEnabledCommand(parsedModified.command)) {
          parsedParams.push({ param: value, value: '', raw: value, modified: true });
          continue;
        }
      }

      const parsed = parseToken(value);
      if (!parsed) {
        if (isInvalidValueForKnownCommand(value)) {
          throw new Error(`Invalid Value: ${value}`);
        }
        throw new Error(`Invalid Command: ${value}`);
      }
      parsedParams.push(parsed);
    }
  }

  return parsedParams;
}
