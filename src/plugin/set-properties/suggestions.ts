import parseParameters from './parse-params';
import { tokenizeParameterInput } from './tokenize-input';
import { getHistory, historyEntryToCommand } from './history';
import { flattenCommands, PropItem, propList } from './prop-list';
import { getSwapPaletteCopy } from './utils/swap/swap-position';
import { getOriginLabel, ORIGIN_TOKENS, parseOriginToken, splitOriginPrefixedToken, TransformOrigin } from './origin';

const commandCatalog = flattenCommands(propList, {});

interface getSuggestionsProps {
  query: string;
}

interface BindedCommand {
  command: PropItem;
  value: string;
  prefix: string;
  searchTerm?: string;
  nameMatchScore?: number;
}

interface Suggestion {
  name: string;
  data: string;
}

type CandidateBucket = 'exact' | 'example' | 'next' | 'error';

interface SuggestionCandidate extends Suggestion {
  score: number;
  bucket: CandidateBucket;
}

function buildTextCommandSuggestions(values: string[]): Suggestion[] {
  const lastToken = values[values.length - 1] ?? '';
  const isTexty =
    lastToken !== '' &&
    /^(?:t|t:|\+t|\+t:|pre(?:pend)?|post:\+t|all:t|all:t:|split|split:|\*t|up|upp|upper|low|lower|sent|sentence|tit|title|append|replace)/i.test(
      lastToken
    );
  if (!isTexty) return [];

  // Live payload suggestions while typing quoted text commands.
  const livePatterns: Array<{ re: RegExp; desc: string }> = [
    { re: /^t:?"(?:\\.|[^"\\])*"?$/, desc: 'Set text content' },
    { re: /^\+t:?"(?:\\.|[^"\\])*"?$/, desc: 'Append text' },
    { re: /^pre:\+t:?"(?:\\.|[^"\\])*"?$/, desc: 'Prepend text' },
    { re: /^post:\+t:?"(?:\\.|[^"\\])*"?$/, desc: 'Append text (explicit)' },
    { re: /^t:?"(?:\\.|[^"\\])*"=>(?:"(?:\\.|[^"\\])*"?)?$/, desc: 'Replace first (literal or /regex/flags)' },
    { re: /^all:t:?"(?:\\.|[^"\\])*"=>(?:"(?:\\.|[^"\\])*"?)?$/, desc: 'Replace all (literal or /regex/flags)' },
    { re: /^\*t\d*$/, desc: 'Repeat text N times' },
    { re: /^split:?$/, desc: 'Split by space delimiter' },
    { re: /^split:?"(?:\\.|[^"\\])*"?$/, desc: 'Split text into sibling clones' },
  ];
  for (const item of livePatterns) {
    if (item.re.test(lastToken)) {
      const base = values
        .slice(0, values.length - 1)
        .filter(Boolean)
        .join(' ');
      const data = base ? `${base} ${lastToken}` : lastToken;
      return [{ name: `${data} - ${canExecute(data) ? item.desc : 'Complete the quoted text command'}`, data }];
    }
  }

  const templates: Array<{ name: string; token: string; desc: string }> = [
    { name: 't', token: 't""', desc: 'Set text content' },
    { name: 'append', token: '+t""', desc: 'Append text' },
    { name: 'prepend', token: 'pre:+t""', desc: 'Prepend text' },
    { name: 'append', token: 'post:+t""', desc: 'Append text (explicit)' },
    { name: 'replace', token: 't""=>""', desc: 'Replace first (literal or /regex/flags)' },
    { name: 'replace-all', token: 'all:t""=>""', desc: 'Replace all (literal or /regex/flags)' },
    { name: 'repeat', token: '*t2', desc: 'Repeat text 2x' },
    { name: 'split', token: 'split', desc: 'Split by space delimiter' },
    { name: 'split', token: 'split""', desc: 'Split text into sibling clones' },
    { name: 'upper', token: 'upper', desc: 'Transform actual text to uppercase' },
    { name: 'lower', token: 'lower', desc: 'Transform actual text to lowercase' },
    { name: 'sentence', token: 'sentence', desc: 'Transform actual text to sentence case' },
    { name: 'title', token: 'title', desc: 'Transform actual text to title case' },
  ];

  const base = values
    .slice(0, values.length - 1)
    .filter(Boolean)
    .join(' ');
  const prefix = lastToken.toLowerCase();
  const matches = templates
    .filter((item) => prefix === '' || item.name.startsWith(prefix) || item.token.toLowerCase().startsWith(prefix))
    .sort((a, b) => {
      const score = (item: typeof templates[number]) =>
        item.name === prefix ? 3 : item.token.toLowerCase() === prefix ? 2 : item.name.startsWith(prefix) ? 1 : 0;
      return score(b) - score(a);
    });
  if (matches.length === 0) return [];

  return matches.slice(0, 10).map((item) => {
    const data = base ? `${base} ${item.token}` : item.token;
    return { name: `${data} - ${item.desc}`, data };
  });
}

function isSequentialPrefix(prefix: string) {
  return ['++', '--', '**', '//'].includes(prefix);
}

function isFactorPrefix(prefix: string) {
  return ['*', '/', '**', '//'].includes(prefix);
}

function hasOperatorPrefix(token: string) {
  return /^(\+\+|--|\*\*|\/\/|\+|-|\*|\/)/.test(token);
}

const SCOPED_SCALE_RE = /^sc:((?:\+\+|--|\*\*|\/\/|\+|-|\*|\/)?)([wh])(.*)$/i;

function normalizeScopedScaleToken(token: string) {
  const match = token.match(SCOPED_SCALE_RE);
  if (!match) return token;

  const [, operator, axisRaw, remainder] = match;
  const axis = axisRaw.toLowerCase();
  if (operator === '') return `sc:${axis}${remainder}`;
  return `${operator}sc:${axis}${remainder}`;
}

function isOriginQueryToken(token: string) {
  if (!token) return false;
  if (hasOperatorPrefix(token)) return false;
  if (!/^[a-z]{1,2}:?$/i.test(token)) return false;

  const trimmed = token.trim().toLowerCase();
  const candidate = trimmed.endsWith(':') ? trimmed.slice(0, -1) : trimmed;
  return ORIGIN_TOKENS.some((origin) => origin.startsWith(candidate));
}

function isExactCommandShortcut(token: string, flattenedCommands: Record<string, PropItem>) {
  const normalized = normalizeScopedScaleToken(token.trim());
  return normalized in flattenedCommands;
}

function buildOriginSuggestions(values: string[], lastToken: string): Suggestion[] {
  const trimmed = lastToken.trim().toLowerCase();
  const prefix = trimmed.endsWith(':') ? trimmed.slice(0, -1) : trimmed;

  const base = values
    .slice(0, values.length - 1)
    .filter((value) => value.trim() !== '')
    .join(' ');

  const suggestions: Suggestion[] = [];
  for (const origin of ORIGIN_TOKENS) {
    if (!origin.startsWith(prefix)) continue;

    const token = `${origin}:`;
    const label = getOriginLabel(origin);
    const name = base
      ? `${base} ${token} - Set transform origin to ${label}`
      : `${token} - Set transform origin to ${label}`;
    const data = base ? `${base} ${token}` : token;
    suggestions.push({ name, data });
  }

  if (suggestions.length === 0) {
    const exact = parseOriginToken(lastToken);
    if (exact) {
      const token = `${exact}:`;
      const label = getOriginLabel(exact);
      const name = base
        ? `${base} ${token} - Set transform origin to ${label}`
        : `${token} - Set transform origin to ${label}`;
      const data = base ? `${base} ${token}` : token;
      suggestions.push({ name, data });
    }
  }

  return suggestions;
}

function valueHasExplicitUnit(value: string) {
  return /(px|%|deg)$/i.test(value);
}

function isNumericValue(value: string, allowedUnits: readonly string[] = []) {
  const match = value.trim().match(/^(-?\d*\.?\d+)([a-z%]+)?$/i);
  if (!match) return false;

  const unit = (match[2] ?? '').toLowerCase();
  if (!unit) return true;
  return allowedUnits.map((entry) => entry.toLowerCase()).includes(unit);
}

function isPairNumericValue(value: string, allowedUnits: readonly string[] = []) {
  const [left, right] = value.split(',');
  if (right === undefined) return false;
  return isNumericValue(left, allowedUnits) && isNumericValue(right, allowedUnits);
}

function isAxisModeCommand(command: PropItem) {
  if (command.valueKind) return command.valueKind === 'axis';
  return ['fit', 'fill', 'hug'].includes(command.shortcut);
}

function isAxisValue(value: string) {
  const normalized = value.trim().toLowerCase();
  return normalized === '' || normalized === 'w' || normalized === 'h';
}

function allowedUnitsForCommand(command: PropItem) {
  if (command.allowedUnits && command.allowedUnits.length > 0) return command.allowedUnits;
  const shortcut = command.shortcut;
  if (shortcut === 'op') return ['%'];
  if (shortcut === 'rot') return ['deg'];
  if (shortcut === 'ts') return ['px'];
  if (shortcut === 'ls' || shortcut === 'lh') return ['px', '%'];
  if (shortcut === 'w' || shortcut === 'h' || shortcut === 'wh') return ['px', '%'];
  return ['px'];
}

function isScalarAllowedForCommand(command: PropItem, value: string, scalarUnit: string) {
  if (command.valueKind === 'integer') return /^\d+$/.test(value.trim());
  if (command.valueKind === 'pair' && value.includes(','))
    return isPairNumericValue(value, allowedUnitsForCommand(command));

  const unit = scalarUnit.toLowerCase();
  if (!unit) return true;
  return allowedUnitsForCommand(command).includes(unit);
}

function parseScalarValue(value: string) {
  const match = value.match(/^(-?\d*\.?\d+)(?:([+\-*/])(-?\d*\.?\d+))?(px|%|deg)?$/i);
  if (!match) return null;

  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;
  const progressionOp = (match[2] as '+' | '-' | '*' | '/' | undefined) ?? null;
  const progressionValue = match[3] !== undefined ? Number(match[3]) : null;
  if (progressionValue !== null && !Number.isFinite(progressionValue)) return null;
  if (progressionOp === '/' && progressionValue === 0) return null;

  return {
    num,
    progressionOp,
    progressionValue,
    unit: (match[4] ?? '').toLowerCase(),
  };
}

function parseRangeValue(value: string) {
  const match = value.match(/^(-?\d*\.?\d+)\.\.(-?\d*\.?\d+)$/);
  if (!match) return null;

  const start = Number(match[1]);
  const end = Number(match[2]);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;

  return { start, end };
}

function parseRangeExpression(value: string) {
  const match = value.match(/^(-?\d*\.?\d+(?:\.\.-?\d*\.?\d+)?)([+\-*/])(-?\d*\.?\d+(?:\.\.-?\d*\.?\d+)?)$/);
  if (!match) return null;

  const left = parseRangeValue(match[1]) ?? parseScalarValue(match[1]);
  const right = parseRangeValue(match[3]) ?? parseScalarValue(match[3]);
  if (!left || !right) return null;

  const leftIsRange = 'end' in left;
  const rightIsRange = 'end' in right;
  if (!leftIsRange && !rightIsRange) return null;

  return {
    op: match[2] as '+' | '-' | '*' | '/',
    left: match[1],
    right: match[3],
  };
}

function hasMalformedRangeValue(value: string) {
  if (!value.includes('..')) return false;
  if (parseRangeValue(value) !== null) return false;
  if (parseRangeExpression(value) !== null) return false;
  return true;
}

function hasProgressionSuffix(value: string) {
  return /^-?\d*\.?\d+(?:[+\-*/]-?\d*\.?\d+)(?:px|%)?$/i.test(value);
}

function rangeTouchesOrCrossesZero(start: number, end: number) {
  if (start === 0 || end === 0) return true;
  return (start < 0 && end > 0) || (start > 0 && end < 0);
}

function formatOperatorMessage(prefix: string, command: PropItem, renderedValue: string) {
  if (prefix && !command.supportsModifiers) {
    return `Error: ${command.name} does not support modifier operators`;
  }

  const leadingNumeric = renderedValue.match(/^-?\d*\.?\d+/);
  if ((prefix === '/' || prefix === '//') && leadingNumeric && Number(leadingNumeric[0]) === 0) {
    return `Error: Division by zero is not allowed`;
  }

  switch (prefix) {
    case '+':
      return `Increase ${command.name} by ${renderedValue}`;
    case '-':
      return `Decrease ${command.name} by ${renderedValue}`;
    case '*':
      return `Multiply ${command.name} by ${renderedValue}`;
    case '/':
      return `Divide ${command.name} by ${renderedValue}`;
    case '++':
      return `Cumulatively increase ${command.name} by ${renderedValue}`;
    case '--':
      return `Cumulatively decrease ${command.name} by ${renderedValue}`;
    case '**':
      return `Cumulatively multiply ${command.name} by ${renderedValue}`;
    case '//':
      return `Cumulatively divide ${command.name} by ${renderedValue}`;
    default:
      if (command.message) return `${command.message} ${renderedValue}`;
      return `${defaultSetLabel(command.name)} ${renderedValue}`;
  }
}

function formatAxisMessage(prefix: string, command: PropItem, value: string) {
  if (prefix && !command.supportsModifiers) {
    return `Error: ${command.name} does not support modifier operators`;
  }

  const normalized = value.trim().toLowerCase();
  if (command.shortcut === 'fit') {
    if (normalized === 'w') return 'Fit element to parent width';
    if (normalized === 'h') return 'Fit element to parent height';
    return 'Fit element to parent width and height';
  }
  if (command.shortcut === 'fill') {
    if (normalized === 'w') return 'Set auto-layout sizing to fill width';
    if (normalized === 'h') return 'Set auto-layout sizing to fill height';
    return 'Set auto-layout sizing to fill width and height';
  }
  if (command.shortcut === 'hug') {
    if (normalized === 'w') return 'Set auto-layout sizing to hug width';
    if (normalized === 'h') return 'Set auto-layout sizing to hug height';
    return 'Set auto-layout sizing to hug width and height';
  }

  return `Set ${command.name} to ${value}`;
}

function withOriginHint(baseMessage: string, command: PropItem, origin: TransformOrigin | null) {
  if (!origin) return baseMessage;
  if (command.supportsOrigin) return `${baseMessage} (origin: ${getOriginLabel(origin)})`;
  return `${baseMessage} (origin ignored)`;
}

function formatOperatorPlaceholder(prefix: string, command: PropItem) {
  if (prefix && !command.supportsModifiers) {
    return `Error: ${command.name} does not support modifier operators`;
  }

  switch (prefix) {
    case '+':
      return `Increase ${command.name} by (Enter Value)`;
    case '-':
      return `Decrease ${command.name} by (Enter Value)`;
    case '*':
      return `Multiply ${command.name} by (Enter Value)`;
    case '/':
      return `Divide ${command.name} by (Enter Value)`;
    case '++':
      return `Cumulatively increase ${command.name} by (Enter Value)`;
    case '--':
      return `Cumulatively decrease ${command.name} by (Enter Value)`;
    case '**':
      return `Cumulatively multiply ${command.name} by (Enter Value)`;
    case '//':
      return `Cumulatively divide ${command.name} by (Enter Value)`;
    default:
      return `${defaultSetLabel(command.name)} (Enter Value)`;
  }
}

function defaultSetLabel(commandName: string) {
  const trimmed = commandName.trim();
  if (/^set\s+/i.test(trimmed)) {
    return `${trimmed} to`;
  }
  return `Set ${trimmed} to`;
}

function renderScalarValue(raw: string, defaultUnit: string, prefix: string) {
  const parsed = parseScalarValue(raw);
  if (!parsed) return raw;

  const normalized = String(parsed.num);
  const shouldAppendDefaultUnit = !isFactorPrefix(prefix);
  const withUnit = parsed.unit
    ? `${normalized}${parsed.unit}`
    : shouldAppendDefaultUnit
    ? `${normalized}${defaultUnit}`.trim()
    : normalized;
  if (parsed.progressionOp && parsed.progressionValue !== null) {
    const op = parsed.progressionOp;
    const val = parsed.progressionValue;
    const renderedVal = op === '+' || op === '-' ? Math.abs(val) : val;
    return `${withUnit}${op}${renderedVal}`;
  }
  if (parsed.unit) return withUnit;
  if (valueHasExplicitUnit(raw)) return raw;
  return withUnit;
}

function formatRangeMessage(prefix: string, command: PropItem, start: number, end: number, unit: string) {
  if (prefix && !command.supportsModifiers) {
    return `Error: ${command.name} does not support modifier operators`;
  }

  const from = unit ? `${start}${unit}` : `${start}`;
  const to = unit ? `${end}${unit}` : `${end}`;

  switch (prefix) {
    case '+':
      return `Increase ${command.name} from ${from} to ${to} across selection`;
    case '-':
      return `Decrease ${command.name} from ${from} to ${to} across selection`;
    case '*':
      return `Multiply ${command.name} from ${from} to ${to} across selection`;
    case '/':
      if (rangeTouchesOrCrossesZero(start, end)) {
        return `Error: Division range cannot touch or cross zero`;
      }
      return `Divide ${command.name} from ${from} to ${to} across selection`;
    case '++':
      return `Cumulatively increase ${command.name} from ${from} to ${to} across selection`;
    case '--':
      return `Cumulatively decrease ${command.name} from ${from} to ${to} across selection`;
    case '**':
      return `Cumulatively multiply ${command.name} from ${from} to ${to} across selection`;
    case '//':
      if (rangeTouchesOrCrossesZero(start, end)) {
        return `Error: Division range cannot touch or cross zero`;
      }
      return `Cumulatively divide ${command.name} from ${from} to ${to} across selection`;
    default:
      return `Set ${command.name} from ${from} to ${to} across selection`;
  }
}

function splitToken(token: string, flattenedCommands?: Record<string, PropItem>) {
  const operatorMatch = token.match(/^(\+\+|--|\*\*|\/\/|\+|-|\*|\/)?(.*)$/);
  if (!operatorMatch) return null;

  const prefix = operatorMatch[1] ?? '';
  const rest = operatorMatch[2] ?? '';
  if (!rest) return null;

  if (flattenedCommands) {
    const commands = Object.values(flattenedCommands).sort((a, b) => b.shortcut.length - a.shortcut.length);

    for (const command of commands) {
      if (!rest.startsWith(command.shortcut)) continue;

      const value = rest.slice(command.shortcut.length);
      if (command.hasValue === false) {
        if (value === '') return { prefix, param: command.shortcut, value: '' };
        continue;
      }

      return { prefix, param: command.shortcut, value };
    }
  }

  const fallbackMatch = rest.match(/^([A-Za-z]+(?::[A-Za-z]+)?)(.*)$/);
  if (!fallbackMatch) return null;

  return { prefix, param: fallbackMatch[1], value: fallbackMatch[2] ?? '' };
}

function composeTokenWithContext(contextTokens: string[], nextToken: string) {
  if (contextTokens.length === 0) return nextToken;

  const tokens = [...contextTokens];
  const last = tokens[tokens.length - 1];
  if (parseOriginToken(last)) {
    tokens[tokens.length - 1] = `${last}${nextToken}`;
    return tokens.join(' ');
  }

  tokens.push(nextToken);
  return tokens.join(' ');
}

function getCommandExamples(command: PropItem) {
  return (command.examples ?? []).filter((example) => canExecute(example.token));
}

function invalidValueHint(command: PropItem) {
  if (command.invalidValueHint) return command.invalidValueHint;
  const usage = command.hasValue === false ? command.shortcut : `${command.shortcut}<value>`;

  if (command.valueKind === 'axis') {
    return `Use optional axis value: empty, w, or h (e.g. ${command.shortcut}, ${command.shortcut}w, ${command.shortcut}h)`;
  }
  if (command.valueKind === 'integer') {
    return `Use a whole number (e.g. ${command.shortcut}3)`;
  }
  if (command.valueKind === 'pair') {
    return `Use a pair value (e.g. ${command.shortcut}120,80 or ${command.shortcut}80%,50%)`;
  }

  const allowedUnits = allowedUnitsForCommand(command);
  if (allowedUnits.length > 1) {
    return `Use a number with optional ${allowedUnits.join('/')} (e.g. ${command.shortcut}16${allowedUnits[0]})`;
  }
  if (allowedUnits.length === 1 && allowedUnits[0] !== 'px') {
    return `Use a number with optional ${allowedUnits[0]} (e.g. ${command.shortcut}80${allowedUnits[0]})`;
  }

  return `Enter a valid value (e.g. ${usage})`;
}

function displayUnitForCommand(command: PropItem) {
  if (command.defaultUnit !== undefined) return command.defaultUnit;
  if (command.unit && command.unit !== 'hex') return command.unit;
  if (command.valueKind === 'paint' || command.valueKind === 'integer') return '';
  if (command.hasValue) return 'px';
  return '';
}

function getAlternateUnitsForCommand(command: PropItem, explicitUnit: string, prefix: string) {
  if (explicitUnit) return [];
  if (prefix !== '') return [];

  const defaultUnit = displayUnitForCommand(command);
  if (!defaultUnit) return [];

  const validUnits = allowedUnitsForCommand(command);
  if (validUnits.length <= 1) return [];

  return validUnits.filter((unit) => unit !== defaultUnit);
}

function getLikelyNextShortcuts(previousCommand: string | undefined, flattenedCommands: Record<string, PropItem>) {
  if (previousCommand) {
    const configured = flattenedCommands[previousCommand]?.nextShortcuts;
    if (configured && configured.length > 0) return configured;
  }

  const fallback = ['w', 'h', 'fit', 'fill', 'hug', 'x', 'y', 'r', 'f', 's', 'op', 'rot', 'p', 'sw', 'gap'];
  if (!previousCommand) return fallback;

  if (['w', 'h', 'wh', 'sc:w', 'sc:h'].includes(previousCommand))
    return ['fit', 'fill', 'hug', 'x', 'y', 'r', 'f', 's', 'op', 'rot'];
  if (['fit', 'fill', 'hug'].includes(previousCommand)) return ['w', 'h', 'x', 'y', 'r', 'f', 's'];
  if (['x', 'y'].includes(previousCommand)) return ['w', 'h', 'r', 'f', 'op'];
  if (['f', 's'].includes(previousCommand)) return ['op', 'sw', 'r', 'w', 'h'];
  if (['r', 'sw', 'p', 'gap'].includes(previousCommand)) return ['f', 's', 'op', 'w', 'h'];
  if (['op', 'rot'].includes(previousCommand)) return ['w', 'h', 'x', 'y', 'f'];

  return fallback;
}

function selectDiverseCandidates(candidates: SuggestionCandidate[], limit = 12): Suggestion[] {
  const byData = new Map<string, SuggestionCandidate>();
  for (const candidate of candidates) {
    const existing = byData.get(candidate.data);
    if (!existing || candidate.score > existing.score) {
      byData.set(candidate.data, candidate);
    }
  }

  const deduped = Array.from(byData.values()).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const picked = deduped.slice(0, limit);

  return picked.map((candidate) => ({ name: candidate.name, data: candidate.data }));
}

function buildNextCommandSuggestions(
  flattenedCommands: Record<string, PropItem>,
  contextTokens: string[],
  previousCommand?: string
) {
  const suggestions: SuggestionCandidate[] = [];
  const nextShortcuts = getLikelyNextShortcuts(previousCommand, flattenedCommands);

  for (let i = 0; i < nextShortcuts.length; i++) {
    const shortcut = nextShortcuts[i];
    const command = flattenedCommands[shortcut];
    if (!command || !command.action) continue;

    const example = getCommandExamples(command)[0];
    const token = command.hasValue ? example?.token ?? `${shortcut}100` : shortcut;
    const composed = composeTokenWithContext(contextTokens, token);
    suggestions.push({
      name: `${composed} - Next: ${example?.help ?? command.name}`,
      data: composed,
      score: 80 - i,
      bucket: 'next',
    });
  }

  return selectDiverseCandidates(suggestions, 10);
}

function buildPendingValueSuggestions(command: PropItem, contextTokens: string[]) {
  const examples = getCommandExamples(command);
  if (examples.length === 0) return [];

  const suggestions: SuggestionCandidate[] = [];
  for (let i = 0; i < Math.min(examples.length, 3); i++) {
    const example = examples[i];
    const composed = composeTokenWithContext(contextTokens, example.token);
    suggestions.push({
      name: `${composed} - ${example.help}`,
      data: composed,
      score: 96 - i,
      bucket: 'example',
    });
  }

  return selectDiverseCandidates(suggestions, 8);
}

function buildErrorSuggestion(query: string, message: string): Suggestion[] {
  return [
    {
      name: `${query} - Error: ${message}`,
      data: query,
    },
  ];
}

function buildDidYouMeanSuggestion(data: string): Suggestion {
  return { name: `${data} - Did you mean: ${data}`, data };
}

function typoSuggestion(query: string): Suggestion | null {
  const match = query.trim().match(/^sc([wh])(.*)$/i);
  if (match) return buildDidYouMeanSuggestion(`sc:${match[1].toLowerCase()}${match[2]}`);

  if (!/^[a-z]+$/i.test(query.trim()) || query.trim().toLowerCase() === 'zz') return null;
  const wanted = query.trim().toLowerCase();
  const matchByName = Object.values(commandCatalog)
    .map((command) => ({ command, score: fuzzyNameScore(wanted, command.shortcut) ?? fuzzyNameScore(wanted, command.name) }))
    .filter((item) => item.score !== null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
  if (!matchByName || (matchByName.score ?? 0) < 70) return null;
  const command = matchByName.command;
  const example = getCommandExamples(command)[0];
  return buildDidYouMeanSuggestion(command.hasValue ? example?.token ?? command.shortcut : command.shortcut);
}

function buildPendingValueRecoverySuggestions(
  command: PropItem,
  contextTokens: string[],
  nextToken: string
): Suggestion[] {
  const examples = getCommandExamples(command);
  if (examples.length === 0) {
    return buildErrorSuggestion(
      composeTokenWithContext(contextTokens, `${command.shortcut} ${nextToken}`),
      `${command.shortcut} needs a value before ${nextToken}`
    );
  }

  const recovery: SuggestionCandidate[] = [];
  for (let i = 0; i < Math.min(examples.length, 3); i++) {
    const example = examples[i];
    const composed = composeTokenWithContext(contextTokens, `${example.token} ${nextToken}`);
    recovery.push({
      name: `${composed} - ${example.help}, then continue with ${nextToken}`,
      data: composed,
      score: 96 - i,
      bucket: 'example',
    });
  }

  const query = composeTokenWithContext(contextTokens, `${command.shortcut} ${nextToken}`);
  recovery.push({
    name: `${query} - Error: ${command.shortcut} needs a value before ${nextToken}`,
    data: query,
    score: 70,
    bucket: 'error',
  });

  return selectDiverseCandidates(recovery, 8);
}

function isKnownCommandToken(token: string, flattenedCommands: Record<string, PropItem>) {
  const parsed = splitToken(token, flattenedCommands);
  if (!parsed) return false;

  const { prefix, param } = parsed;
  const directPrefixedShortcut = `${prefix}${param}`;
  const directPrefixedCommand = prefix ? flattenedCommands[directPrefixedShortcut] : undefined;
  const key = directPrefixedCommand ? directPrefixedShortcut : param;
  if (key in flattenedCommands) return true;

  for (const command in flattenedCommands) {
    if (command.startsWith(param)) return true;
  }

  return false;
}

function isOperatorOnlyToken(token: string) {
  return /^(\+\+|--|\*\*|\/\/|\+|-|\*|\/)$/.test(token.trim());
}

function fuzzyNameScore(query: string, name: string) {
  const normalizedQuery = query.trim().toLowerCase();
  const normalizedName = name.trim().toLowerCase();
  if (!normalizedQuery || !normalizedName) return null;
  if (normalizedName === normalizedQuery) return 92;
  const substringIndex = normalizedName.indexOf(normalizedQuery);
  if (substringIndex >= 0) return 90 - substringIndex / 100;

  const words = normalizedName.split(/[^a-z0-9]+/).filter(Boolean);
  const initials = words.map((word) => word[0]).join('');
  if (initials.includes(normalizedQuery)) return 82 - initials.indexOf(normalizedQuery) / 100;

  for (const word of words) {
    let queryIndex = 0;
    let lastIndex = -1;
    let gap = 0;
    for (let index = 0; index < word.length && queryIndex < normalizedQuery.length; index++) {
      if (word[index] !== normalizedQuery[queryIndex]) continue;
      if (lastIndex >= 0) gap += index - lastIndex - 1;
      lastIndex = index;
      queryIndex++;
    }
    if (queryIndex === normalizedQuery.length && gap <= normalizedQuery.length) {
      return 70 - gap - (word.length - normalizedQuery.length) / 100;
    }
  }
  return null;
}

function getCommandSuggestions({ query }: getSuggestionsProps) {
  const flattenedCommands = commandCatalog;

  const contextualToken = query.trim().toLowerCase();
  const contextualCommand = contextualToken === 'swap positions' || contextualToken === 'swap' ? 'swap'
    : contextualToken === 'swapx' ? 'swapx'
      : contextualToken === 'swapy' ? 'swapy'
        : contextualToken === 'reverse positions' || contextualToken === 'reverse' ? 'reverse'
          : contextualToken === 'rotate positions' || contextualToken === 'rotate' ? 'rotate' : null;
  if (contextualCommand) {
    const copy = getSwapPaletteCopy(contextualCommand, figma.currentPage.selection ?? []);
    return [{ name: copy.name, data: copy.data }];
  }

  if (!query) return [];

  const values = tokenizeParameterInput(query, true)
    .flatMap((value) => splitOriginPrefixedToken(value))
    .map((value) => normalizeScopedScaleToken(value))
    .filter((value) => value.trim() !== '');
  if (query.endsWith(' ')) values.push('');
  if (values.length === 0) return [];

  const textSuggestions = buildTextCommandSuggestions(values);
  if (textSuggestions.length > 0) return textSuggestions;

  const lastToken = values[values.length - 1];

  const trimmedLastToken = lastToken.trim();
  const shouldPrioritizeOriginSuggestions =
    trimmedLastToken !== '' &&
    isOriginQueryToken(lastToken) &&
    (trimmedLastToken.endsWith(':') || !isExactCommandShortcut(lastToken, flattenedCommands));

  if (shouldPrioritizeOriginSuggestions) {
    return buildOriginSuggestions(values, lastToken);
  }

  let suggestionRow: BindedCommand[] = [];
  let activeOrigin: TransformOrigin | null = null;
  const contextTokens = values.slice(0, values.length - 1);

  for (let i = 0; i < contextTokens.length; i++) {
    const token = contextTokens[i];
    if (token.trim() === '') continue;

    const parsedOrigin = parseOriginToken(token);
    if (parsedOrigin) {
      activeOrigin = parsedOrigin;
      continue;
    }

    const shared = parseParameters({ context: token });
    if (shared.some((item) => item.textCommand || item.eachCommand)) continue;
    const parsed = splitToken(token, flattenedCommands);
    if (!parsed) {
      return buildErrorSuggestion(query, `Invalid command token "${token}"`);
    }

    const { prefix, param, value: paramVal } = parsed;
    const directPrefixedShortcut = `${prefix}${param}`;
    const directPrefixedCommand = prefix ? flattenedCommands[directPrefixedShortcut] : undefined;
    const key = directPrefixedCommand ? directPrefixedShortcut : param;
    if (!(key in flattenedCommands)) {
      return buildErrorSuggestion(query, `Invalid command "${param}"`);
    }

    const contextCommand = flattenedCommands[key];
    if (contextCommand.hasValue && paramVal === '' && !canExecute(token)) {
      const priorContext = contextTokens.slice(0, i).filter(Boolean);
      const nextToken = values[i + 1] ?? '';
      if (nextToken) {
        if (!isKnownCommandToken(nextToken, flattenedCommands)) {
          const pending = buildPendingValueSuggestions(contextCommand, priorContext);
          const error = buildErrorSuggestion(query, `Invalid command "${nextToken}"`);
          return [...error, ...pending];
        }
        return buildPendingValueRecoverySuggestions(contextCommand, priorContext, nextToken);
      }
      return buildPendingValueSuggestions(contextCommand, priorContext);
    }

    suggestionRow.push({
      command: contextCommand,
      value: paramVal,
      prefix: directPrefixedCommand ? '' : prefix,
      searchTerm: token,
    });
  }

  if (lastToken === '') {
    const previous = suggestionRow.length > 0 ? suggestionRow[suggestionRow.length - 1] : undefined;
    if (previous && previous.command.hasValue && previous.value === '' && !canExecute(previous.command.shortcut)) {
      const baseContext = contextTokens.filter(Boolean).slice(0, -1);
      return buildPendingValueSuggestions(previous.command, baseContext);
    }

    const previousCommand = previous?.command.shortcut;
    return buildNextCommandSuggestions(flattenedCommands, contextTokens.filter(Boolean), previousCommand);
  } else {
    const parsedLast = splitToken(lastToken, flattenedCommands);
    if (!parsedLast) {
      if (isOperatorOnlyToken(lastToken)) {
        return buildErrorSuggestion(query, `Use operator with a command (e.g. ++h8 or ++w8+2)`);
      }
      return buildErrorSuggestion(query, `Invalid token "${lastToken}"`);
    }

    const { prefix, param, value: paramVal } = parsedLast;
    const directPrefixedShortcut = `${prefix}${param}`;
    const directPrefixedCommand = prefix ? flattenedCommands[directPrefixedShortcut] : undefined;

    if (directPrefixedCommand) {
      suggestionRow.push({
        command: directPrefixedCommand,
        value: paramVal,
        prefix: '',
        searchTerm: lastToken,
      });
    } else {
      suggestionRow.push({
        command: { name: '', shortcut: param, hasValue: true },
        value: paramVal,
        prefix,
        searchTerm: lastToken,
      });
    }
  }

  return generateSuggestions(suggestionRow, flattenedCommands, activeOrigin, contextTokens.filter(Boolean));
}

function generateSuggestions(
  suggestionRow: BindedCommand[],
  flattenedCommands: Record<string, PropItem>,
  activeOrigin: TransformOrigin | null,
  contextTokens: string[]
): Suggestion[] {
  const candidates: SuggestionCandidate[] = [];
  const suggestionCommands: BindedCommand[][] = [];

  if (suggestionRow.length === 0) return [];

  const lastItem: BindedCommand = suggestionRow[suggestionRow.length - 1];
  const commandVariants: BindedCommand[] = getSuggestedCommands(lastItem, flattenedCommands);

  for (const commandVariant of commandVariants) {
    suggestionCommands.push([...suggestionRow.slice(0, suggestionRow.length - 1), commandVariant]);
  }

  for (const suggestionCommandList of suggestionCommands) {
    const lastCommand = suggestionCommandList[suggestionCommandList.length - 1];

    let lastMessage = '';
    const alternateUnitCandidates: Array<{ renderedValue: string; unitIndex: number }> = [];
    const { value, command } = lastCommand;
    let hasError = false;

    if (command.hasValue) {
      if (lastCommand.value !== '') {
        if (command.valueKind === 'paint') {
          if (lastCommand.prefix !== '') {
            lastMessage = `Error: ${command.name} does not support modifier operators`;
            hasError = true;
          } else if (command.validateValue ? command.validateValue(value) : true) {
            lastMessage = command.message ? `${command.message} ${value}` : `${defaultSetLabel(command.name)} ${value}`;
          } else {
            lastMessage = invalidValueHint(command);
            hasError = true;
          }
        } else if (command.valueKind === 'none' && command.validateValue) {
          if (lastCommand.prefix !== '') {
            lastMessage = `Error: ${command.name} does not support modifier operators`;
            hasError = true;
          } else if (command.validateValue(value)) {
            lastMessage = command.message ? `${command.message} ${value}` : `${defaultSetLabel(command.name)} ${value}`;
          } else {
            lastMessage = invalidValueHint(command);
            hasError = true;
          }
        } else {
          const range = parseRangeValue(value);
          const rangeExpression = parseRangeExpression(value);
          const scalar = parseScalarValue(value);
          const pairValue = command.valueKind === 'pair' && isPairNumericValue(value, allowedUnitsForCommand(command));
          const axisValue = isAxisModeCommand(command) && isAxisValue(value);

          const supportsRange = Boolean(command.supportsModifiers);
          const requiresUnitlessScalar = lastCommand.prefix !== '';
          const isValidScalarValue =
            scalar !== null &&
            (scalar.num >= 0 || command.allowsNegative === true) &&
            (scalar.progressionOp === null || ['++', '--', '**', '//'].includes(lastCommand.prefix)) &&
            (!requiresUnitlessScalar || scalar.unit === '') &&
            isScalarAllowedForCommand(command, value, scalar.unit);
          const isValidAxisValue = axisValue && lastCommand.prefix === '';
          const isValidValue =
            (supportsRange && range !== null) ||
            (supportsRange && rangeExpression !== null && isSequentialPrefix(lastCommand.prefix)) ||
            pairValue ||
            isValidAxisValue ||
            isValidScalarValue;

          if (hasMalformedRangeValue(value)) {
            lastMessage = `Invalid range format. Use start..end (e.g. ${command.shortcut}100..300)`;
            hasError = true;
          } else if (hasProgressionSuffix(value) && !isSequentialPrefix(lastCommand.prefix)) {
            lastMessage = `Progression needs sequential operators (++, --, **, //)`;
            hasError = true;
          } else if (isValidValue) {
            const defaultUnit = displayUnitForCommand(command);
            if (range) {
              lastMessage = formatRangeMessage(lastCommand.prefix, command, range.start, range.end, defaultUnit);
            } else if (pairValue) {
              lastMessage = formatOperatorMessage(lastCommand.prefix, command, value);
            } else if (rangeExpression) {
              lastMessage = formatOperatorMessage(lastCommand.prefix, command, value);
            } else if (isValidAxisValue) {
              lastMessage = formatAxisMessage(lastCommand.prefix, command, value);
            } else {
              const renderedValue = renderScalarValue(value, defaultUnit, lastCommand.prefix);
              lastMessage = formatOperatorMessage(lastCommand.prefix, command, renderedValue);

              const alternateUnits = getAlternateUnitsForCommand(command, scalar?.unit ?? '', lastCommand.prefix);
              for (let i = 0; i < alternateUnits.length; i++) {
                const altUnit = alternateUnits[i];
                const altRenderedValue = renderScalarValue(value, altUnit, lastCommand.prefix);
                alternateUnitCandidates.push({ renderedValue: altRenderedValue, unitIndex: i });
              }
            }
          } else {
            lastMessage = invalidValueHint(command);
            hasError = true;
          }
        }
      } else {
        if (isAxisModeCommand(command) && lastCommand.prefix === '') {
          lastMessage = formatAxisMessage(lastCommand.prefix, command, '');
        } else {
          lastMessage = formatOperatorPlaceholder(lastCommand.prefix, command);
        }
      }
    } else {
      if (command.message) lastMessage = command.message;
      else lastMessage = command.name;
    }
    const rawToken = `${lastCommand.prefix}${command.shortcut}${command.hasValue ? value : ''}`;
    if (!canExecute(rawToken) && !(command.hasValue && value === '' && lastCommand.prefix === '')) {
      hasError = true;
      lastMessage =
        lastCommand.prefix && !command.supportsModifiers
          ? `Error: ${command.name} does not support modifier operators`
          : `Error: ${invalidValueHint(command)}`;
      alternateUnitCandidates.length = 0;
    }
    lastMessage = withOriginHint(lastMessage, command, activeOrigin);

    const suggestionToken = `${lastCommand.prefix}${command.shortcut}${command.hasValue ? value : ''}`;
    const composed = composeTokenWithContext(contextTokens, suggestionToken);
    const normalizedSearchTerm = lastItem.searchTerm?.replace(/^\+\+|^--|^\*\*|^\/\/|^\+|^-|^\*|^\//, '');
    const isExactShortcut =
      command.shortcut === lastItem.command.shortcut &&
      (normalizedSearchTerm === command.shortcut ||
        (command.hasValue && value !== '' && normalizedSearchTerm === `${command.shortcut}${value}`));
    const scoreBase = isExactShortcut ? 200 : (lastCommand.nameMatchScore ?? 0) - (hasError ? 50 : 0);
    candidates.push({
      name: `${composed} - ${lastMessage}`,
      data: composed,
      score: scoreBase,
      bucket: hasError ? 'error' : 'exact',
    });

    for (const alt of alternateUnitCandidates) {
      const altSuggestionToken = `${lastCommand.prefix}${command.shortcut}${alt.renderedValue}`;
      const altComposed = composeTokenWithContext(contextTokens, altSuggestionToken);
      const altMessage = withOriginHint(
        formatOperatorMessage(lastCommand.prefix, command, alt.renderedValue),
        command,
        activeOrigin
      );

      candidates.push({
        name: `${altComposed} - ${altMessage}`,
        data: altComposed,
        score: scoreBase - 5 - alt.unitIndex,
        bucket: 'example',
      });
    }

    if (command.action) {
      const examples = getCommandExamples(command);
      if (command.hasValue && (lastCommand.value === '' || hasError) && examples.length > 0) {
        for (let i = 0; i < Math.min(examples.length, 2); i++) {
          const example = examples[i];
          const composedExample = composeTokenWithContext(contextTokens, example.token);
          candidates.push({
            name: `${composedExample} - ${example.help}`,
            data: composedExample,
            score: scoreBase - 10 - i,
            bucket: 'example',
          });
        }
      }
    }
  }

  return selectDiverseCandidates(candidates);
}

function getSuggestedCommands(item: BindedCommand, flattenedCommands: Record<string, PropItem>) {
  const commands: BindedCommand[] = [];
  const nameQuery = item.searchTerm?.replace(/^(\+\+|--|\*\*|\/\/|\+|-|\*|\/)/, '') ?? '';
  for (const command in flattenedCommands) {
    const candidate = flattenedCommands[command];
    const shortcutMatch =
      command === item.command.shortcut || (nameQuery.length <= command.length && command.startsWith(nameQuery));
    const nameScore = fuzzyNameScore(nameQuery, candidate.name);
    const knownCommand = flattenedCommands[item.command.shortcut];
    const knownIntent = Boolean(knownCommand && (item.value === '' || /^[#@0-9.,+\-]/.test(item.value)));
    if (shortcutMatch || (!knownIntent && nameScore !== null)) {
      commands.push({
        command: candidate,
        value: item.value,
        prefix: item.prefix,
        searchTerm: item.searchTerm,
        nameMatchScore: nameScore ?? 0,
      });
    }
  }

  commands.sort((a, b) => {
    const aExact = a.command.shortcut === item.command.shortcut ? 1 : 0;
    const bExact = b.command.shortcut === item.command.shortcut ? 1 : 0;
    if (aExact !== bExact) return bExact - aExact;
    const aNameScore = a.nameMatchScore ?? fuzzyNameScore(nameQuery, a.command.searchText ?? a.command.name) ?? 0;
    const bNameScore = b.nameMatchScore ?? fuzzyNameScore(nameQuery, b.command.searchText ?? b.command.name) ?? 0;
    if (aNameScore !== bNameScore) return bNameScore - aNameScore;
    return a.command.shortcut.length - b.command.shortcut.length;
  });

  return commands.slice(0, 24);
}

function canExecute(query: string) {
  try {
    return parseParameters({ suggestion: query }).length > 0;
  } catch {
    return false;
  }
}

function nameSearch(query: string, commands: Record<string, PropItem>): Suggestion[] {
  const normalized = query.trim().toLowerCase();
  const scored = Object.values(commands)
    .map((command) => {
      const name = command.name.toLowerCase().replace(/^set /, '');
      const words = name.split(/[^a-z0-9]+/).filter(Boolean);
      const score =
        command.name.toLowerCase() === normalized || name === normalized
          ? 150
          : command.shortcut.startsWith(query.trim())
          ? 140
          : words.some((word) => word === normalized)
          ? 130
          : words.some((word) => word.startsWith(normalized))
          ? 110
          : fuzzyNameScore(normalized, name);
      return { command, score: normalized.length < 3 && score !== null && score < 100 ? null : score };
    })
    .filter((item) => item.score !== null)
    .sort(
      (a, b) =>
        b.score! - a.score! ||
        a.command.shortcut.length - b.command.shortcut.length ||
        a.command.shortcut.localeCompare(b.command.shortcut)
    );
  return scored.slice(0, 12).map(({ command }) => {
    const example = getCommandExamples(command)[0];
    const data = command.hasValue ? example?.token ?? command.shortcut : command.shortcut;
    return { data, name: `${data} - ${command.name}${command.hasValue && !example ? ' (Enter Value)' : ''}` };
  });
}

// A plain word that names no command can still match the help text of a command's examples
// ("second" finds "Replace only the second fill"). Whole words that start with the query count.
function helpSearch(query: string, commands: Record<string, PropItem>): Suggestion[] {
  const wanted = query.trim().toLowerCase();
  if (!/^[a-z]{4,}$/.test(wanted)) return [];
  const hits: Suggestion[] = [];
  const seen = new Set<string>();
  const ordered = Object.values(commands).sort(
    (a, b) => a.shortcut.length - b.shortcut.length || a.shortcut.localeCompare(b.shortcut)
  );
  for (const command of ordered) {
    for (const example of getCommandExamples(command)) {
      const words = example.help.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
      if (!words.some((word) => word.startsWith(wanted)) || seen.has(example.token)) continue;
      seen.add(example.token);
      hits.push({ data: example.token, name: `${example.token} - ${example.help}` });
    }
  }
  return hits.slice(0, 12);
}

export default function getSuggestions({ query }: getSuggestionsProps): Suggestion[] {
  if (!query) return [];
  const commands = commandCatalog;
  const typo = typoSuggestion(query);
  const modifierExamples = query.trim();
  if (/^each:?$/i.test(modifierExamples)) {
    return [
      { data: 'each:h100', name: 'each:h100 - Run one command once per selected layer' },
      { data: 'each:(h100 w50)', name: 'each:(h100 w50) - Run a command chain per layer' },
      { data: 'each1..3:(h$$n)', name: 'each1..3:(h$$n) - Repeat a numeric loop; $n is its value and $$n is the outer loop value' },
    ];
  }
  if (modifierExamples.toLowerCase() === 'sel:') {
    return [
      { data: 'sel:xy24,40', name: 'sel:xy24,40 - Move the shared selection bounds and keep spacing' },
      { data: 'sel:al', name: 'sel:al - Align layers to the shared selection bounds' },
    ];
  }
  if (/^(?:tl|tr|bl|br|t|l|c|r|b):$/i.test(modifierExamples)) {
    return [{ data: `${modifierExamples}(x24 y30)`, name: `${modifierExamples}(x24 y30) - Apply the origin to both commands` }];
  }
  if (/^sc([wh]).*$/i.test(query.trim())) {
    const axis = query.trim().slice(2, 3).toLowerCase();
    const normalized = `sc:${axis}${query.trim().slice(3)}`;
    if (query.trim().toLowerCase() !== normalized) {
      const recovery = getCommandSuggestions({ query: 's' }).filter((item) => !item.name.includes('Error:'));
      return [typo!, ...buildErrorSuggestion(query, `Invalid command or value "${query}"`), ...recovery];
    }
  }
  if (query.trim().toLowerCase() === 'zz') {
    return buildErrorSuggestion(query, 'zz is not a Hotkey command.\nTry w, h, x, y, r, f or s to see commands');
  }
  const exactCommand = Object.values(commands).find((command) => command.shortcut === query.trim());
  if (exactCommand && exactCommand.hasValue === false) {
    const exact = { data: exactCommand.shortcut, name: `${exactCommand.shortcut} - ${exactCommand.name}` };
    // The exact command stays first (it is what Enter runs). Related commands follow, so a group name such as
    // "swap" still lists its siblings (swapf, swapx, swapy) instead of hiding them.
    const wanted = query.trim().toLowerCase();
    const relatedCommands = Object.fromEntries(
      Object.entries(commands).filter(
        ([key, command]) =>
          key !== exactCommand.shortcut &&
          (key.toLowerCase().startsWith(wanted) ||
            command.name.toLowerCase().split(/[^a-z0-9]+/).includes(wanted))
      )
    );
    const related = nameSearch(query, relatedCommands).filter((item) => item.data !== exact.data);
    return [exact, ...related];
  }
  const textDiscovery: Record<string, string> = {
    text: 't:"text"', content: 't:"text"', find: 'replace:"find"=>"replace"',
    first: 'replace:"find"=>"replace"', all: 'replaceall:"find"=>"replace"',
    append: 'append:"text"', prepend: 'prepend:"text"', replace: 'replace:"find"=>"replace"',
  };
  const discoveredText = textDiscovery[query.trim().toLowerCase()];
  if (discoveredText) {
    const discovered = [{ data: discoveredText, name: `${discoveredText} - Text command` }];
    if (query.trim().toLowerCase() !== 'text') return discovered;
    // Searching "text" also lists every command in the text group (font, spacing, case, rewrite).
    const group = Object.values(commands)
      .filter((command) => command.action && /(^|\s)text(\s|$)/i.test(command.searchText ?? ''))
      .sort((x, y) => x.shortcut.length - y.shortcut.length || x.shortcut.localeCompare(y.shortcut))
      .slice(0, 23)
      .map((command) => {
        const example = getCommandExamples(command)[0];
        const data = command.hasValue ? example?.token ?? command.shortcut : command.shortcut;
        return { data, name: `${data} - ${command.name}${command.hasValue && !example ? ' (Enter Value)' : ''}` };
      });
    return [...discovered, ...group.filter((item) => item.data !== discoveredText)];
  }
  if (/^[a-z]{4,}$/i.test(query.trim())) {
    const wanted = query.trim().toLowerCase();
    const strongName = Object.values(commands).some((command) =>
      command.name.toLowerCase().split(/[^a-z0-9]+/).some((word) => word.startsWith(wanted))
    );
    if (!strongName && !canExecute(query)) {
      const byHelp = helpSearch(query, commands);
      if (byHelp.length) return byHelp;
    }
  }
  let tokens: string[];
  try {
    tokens = tokenizeParameterInput(query, true).flatMap(splitOriginPrefixedToken);
  } catch (error) {
    return buildErrorSuggestion(query, String(error));
  }
  const trailing = /\s$/.test(query);
  const last = trailing ? '' : tokens[tokens.length - 1] ?? '';
  const context = trailing ? tokens : tokens.slice(0, -1);
  // A phrase is name intent only when it is not an executable/partial command chain.
  if (
    !trailing &&
    Object.values(commands).some((command) => command.name.toLowerCase() === query.trim().toLowerCase())
  ) {
    return nameSearch(query, commands);
  }
  const first = tokens[0] ?? '';
  const firstParsed = splitToken(first, commands);
  const firstIsCommand =
    canExecute(first) ||
    Boolean(
      firstParsed &&
        firstParsed.param in commands &&
        (firstParsed.value === '' || /^[#@0-9.,+\-]/.test(firstParsed.value))
    );
  if (
    !trailing &&
    !/^(?:append|prepend|replace(?:-all)?|repeat)$/.test(query) &&
    !firstIsCommand &&
    !parseOriginToken(first) &&
    !/^(?:each|t[":]|\+t[":]|pre:|post:|all:|split|\*t\d)/.test(first)
  ) {
    const named = nameSearch(query, commands);
    if (named.length) return named;
  }
  for (let index = 0; index < context.length; index++) {
    const token = context[index];
    if (canExecute(token)) continue;
    const parsed = splitToken(token, commands);
    const command = parsed ? commands[parsed.param] : undefined;
    if (command?.hasValue && parsed?.value === '' && !parsed.prefix) {
      return buildPendingValueSuggestions(command, context.slice(0, index));
    }
    return buildErrorSuggestion(query, `Invalid earlier command or value "${token}"`);
  }
  if (/^each/.test(last) && !canExecute(last))
    return buildErrorSuggestion(query, 'Use each:command, each:(command chain), or each1..3:(command chain)');
  if (last) {
    try {
      const parsed = parseParameters({ last });
      if (parsed.some((item) => item.eachCommand)) {
        return [{ data: query, name: `${query} - Loop over selection or range (body validated when run)` }];
      }
    } catch {
      /* Incomplete final input is handled by completion below. */
    }
  }
  try {
    const suggestions = getCommandSuggestions({ query });
    if (typo) return [typo, ...suggestions];
    if (suggestions.length > 0) return suggestions;
    return buildErrorSuggestion(query, `${query} is not a Hotkey command.`);
  } catch (error) {
    return buildErrorSuggestion(query, String(error));
  }
}

export async function getDefaultSuggestions() {
  const history = await getHistory();
  const suggestions: { name: string; data: string }[] = [];

  for (const historySuggestion of history) {
    const suggestionText = historyEntryToCommand(historySuggestion);
    suggestions.push({
      name: suggestionText,
      data: suggestionText,
    });
  }

  if (suggestions.length > 0) return suggestions;

  const usefulShortcuts = ['w', 'h', 'x', 'y', 'f', 's', 'op', 'rot'];
  for (const shortcut of usefulShortcuts) {
    const command = commandCatalog[shortcut];
    if (!command) continue;
    const example = getCommandExamples(command)[0];
    const data = command.hasValue ? example?.token ?? shortcut : shortcut;
    suggestions.push({ name: `${data} - ${command.name}`, data });
  }

  return suggestions;
}
