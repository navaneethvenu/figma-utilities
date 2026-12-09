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
}

const commandCatalog = flattenCommands(propList, {});
const sortedCommands = Object.values(commandCatalog).sort((a, b) => b.shortcut.length - a.shortcut.length);

const OP_PREFIX_RE = /^(\+\+|--|\*\*|\/\/|\+|-|\*|\/)?/;
const TEXT_QUOTED = '"((?:\\\\.|[^"\\\\])*)"';

function parseEachCommandToken(token: string): ParsedParameter | null {
  if (!token.startsWith('each')) return null;

  let index = 4;
  if (token[index] !== '(') {
    const rangeMatch = token.slice(index).match(/^(-?\d+)\.\.(-?\d+)\(/);
    if (!rangeMatch) return null;
    index += rangeMatch[0].length - 1;
  }

  if (token[index] !== '(' || !token.endsWith(')')) return null;

  let inQuotes = false;
  let escaped = false;
  let depth = 0;
  let closeIndex = -1;

  for (let i = index; i < token.length; i++) {
    const ch = token[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (inQuotes) continue;

    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) {
        closeIndex = i;
        break;
      }
      if (depth < 0) return null;
    }
  }

  if (closeIndex !== token.length - 1) return null;
  const body = token.slice(index + 1, closeIndex).trim();
  if (body === '') return null;

  return { param: token, value: '', raw: token, eachCommand: true };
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

const LEGACY_DOCK_OUT = /^D(TL|TR|BL|BR|L|R|T|B)?(?=$|-?\d|\.)/;
const LEGACY_TEXT_CASE: Record<string, string> = {
  original: 'rc',
  none: 'rc',
  upper: 'uc',
  uppercase: 'uc',
  lower: 'lc',
  lowercase: 'lc',
  title: 'tc',
  smallcaps: 'smc',
  small_caps: 'smc',
};

// Removed commands. They stop parsing and name their replacement in one line.
function removedCommandMessage(token: string): string | null {
  const dock = token.match(LEGACY_DOCK_OUT);
  if (dock) return `${dock[0]} is now ${dock[0] === 'D' ? 'do' : `do${dock[0].slice(1).toLowerCase()}`}`;
  const rewrite = { upper: 'ucr', lower: 'lcr', title: 'tcr', sentence: 'senr' } as Record<string, string>;
  if (Object.prototype.hasOwnProperty.call(rewrite, token)) return `${token} is now ${rewrite[token]}`;
  const tt = token.match(/^tt([A-Za-z_]*)/);
  if (tt) {
    const kind = tt[1].toLowerCase();
    if (kind === 'smallcapsforced' || kind === 'small_caps_forced') return `${tt[0]} is removed. Use smc`;
    const next = LEGACY_TEXT_CASE[kind];
    return next ? `${tt[0]} is now ${next}` : 'tt is removed. Use uc, lc, tc, smc or rc';
  }
  return null;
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
      .flatMap((value) => splitOriginPrefixedToken(value))
      .filter((value) => value.trim() !== '');

    for (const value of values) {
      const removed = removedCommandMessage(value);
      if (removed) throw new Error(removed);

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

      const parsedEachCommand = parseEachCommandToken(value);
      if (parsedEachCommand) {
        parsedParams.push(parsedEachCommand);
        continue;
      }
      if (value.startsWith('each')) {
        throw new Error(`Invalid Value: ${value}`);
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
