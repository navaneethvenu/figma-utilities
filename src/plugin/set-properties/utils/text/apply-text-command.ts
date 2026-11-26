import { notifyWarning } from '../../../utils/error';
import { ErrorType } from '../../../utils/errorType';

type TextTarget = { node: TextNode; start: number; end: number };
const Q = '"((?:\\\\.|[^"\\\\])*)"';
const SET = new RegExp(`^t:?${Q}$`);
const APPEND = new RegExp(`^(?:append|\\+t):?${Q}$`);
const PREPEND = new RegExp(`^(?:prepend|pre:\\+t):?${Q}$`);
const POST = new RegExp(`^(?:post:\\+t):?${Q}$`);
const FIRST = new RegExp(`^(?:replace|t):?${Q}=>${Q}$`);
const ALL = new RegExp(`^(?:replaceall|all:t):?${Q}=>${Q}$`);

function decode(value: string) { return value.replace(/\\(.)/g, '$1'); }
function expandReplacement(template: string, match: RegExpExecArray, whole: string): string {
  const offset = match.index ?? 0;
  return template.replace(/\$\$|\$&|\$`|\$'|\$\d{1,2}|\$<[^>]+>/g, (token) => {
    if (token === '$$') return '$';
    if (token === '$&') return match[0];
    if (token === '$`') return whole.slice(0, offset);
    if (token === "$'") return whole.slice(offset + match[0].length);
    if (token.startsWith('$<')) {
      const name = token.slice(2, -1);
      return match.groups ? (match.groups[name] ?? '') : token;
    }
    const digits = token.slice(1);
    if (digits[0] === '0') {
      const zeroPrefixedIndex = Number(digits.slice(1));
      return zeroPrefixedIndex > 0 && zeroPrefixedIndex < match.length ? (match[zeroPrefixedIndex] ?? '') : token;
    }
    const index = Number(digits);
    if (index < match.length) return match[index] ?? '';
    if (digits.length === 2 && Number(digits[0]) < match.length) return `${match[Number(digits[0])] ?? ''}${digits[1]}`;
    return token;
  });
}
function targets(nodes: readonly SceneNode[]): TextTarget[] {
  const range = figma.currentPage.selectedTextRange;
  if (range) return [{ node: range.node, start: range.start, end: range.end }];
  return nodes.filter((node): node is TextNode => node.type === 'TEXT').map((node) => ({ node, start: 0, end: node.characters.length }));
}
function mutation(from: string, to: string, all: boolean) {
  const source = decode(from), replacement = decode(to);
  if (!source) throw new Error(`${ErrorType.INVALID_VAL}: replace "from" cannot be empty`);
  const literal = source.match(/^\/([\s\S]*)\/([dgimsuy]*)$/);
  if (literal) {
    let flags = literal[2] || ''; flags = all ? (flags.includes('g') ? flags : `${flags}g`) : flags.replace('g', '');
    const regex = new RegExp(literal[1], flags);
    const fn: any = (value: string) => value.replace(regex, replacement);
    const collector = new RegExp(literal[1], flags.includes('g') ? flags : `${flags}g`);
    fn.editList = (value: string) => { collector.lastIndex = 0; const edits = []; let match: RegExpExecArray | null; while ((match = collector.exec(value))) { edits.push({ start: match.index, end: match.index + match[0].length, value: expandReplacement(replacement, match, value) }); if (!all) break; if (match[0] === '') { const codePoint = value.codePointAt(collector.lastIndex); collector.lastIndex += flags.includes('u') && codePoint && codePoint > 0xffff ? 2 : 1; } } return edits; };
    return fn;
  }
  const fn: any = all ? (value: string) => value.split(source).join(replacement) : (value: string) => { const i = value.indexOf(source); return i < 0 ? value : `${value.slice(0, i)}${replacement}${value.slice(i + source.length)}`; };
  fn.editList = (value: string) => { const ranges = []; let fromIndex = 0; while (fromIndex <= value.length) { const index = value.indexOf(source, fromIndex); if (index < 0) break; ranges.push({ start: index, end: index + source.length, value: replacement }); if (!all) break; fromIndex = index + source.length; } return ranges; };
  return fn;
}
async function apply(nodes: readonly SceneNode[], change: (value: string) => string, label: string) {
  const list = targets(nodes);
  if (!list.length) throw new Error(`${ErrorType.UNSUPPORTED_PROP}: ${label} is only applicable on text nodes`);
  let succeeded = 0;
  for (const target of list) {
    try {
      const fonts = target.node.characters.length ? target.node.getRangeAllFontNames(0, target.node.characters.length) : target.node.fontName === figma.mixed ? [] : [target.node.fontName];
      for (const font of fonts) await figma.loadFontAsync(font);
    } catch (error) {
      notifyWarning({ type: ErrorType.UNSUPPORTED_PROP, message: `Cannot update text on ${target.node.name}: required fonts are not loaded/available (${error instanceof Error ? error.message : String(error)})` });
      continue;
    }
    let fullOriginal: string;
    let styledSegments: any[];
    try {
      fullOriginal = target.node.characters;
      const getStyledTextSegments = (target.node as any).getStyledTextSegments;
      if (typeof getStyledTextSegments !== 'function') throw new Error('styled text snapshot API is unavailable');
      styledSegments = getStyledTextSegments.call(target.node, [
        'fontName', 'fontSize', 'fills', 'textCase', 'textDecoration', 'textDecorationStyle',
        'textDecorationOffset', 'textDecorationThickness', 'textDecorationColor', 'textDecorationSkipInk',
        'letterSpacing', 'lineHeight', 'textStyleId', 'fillStyleId', 'hyperlink', 'listOptions',
        'listSpacing', 'indentation', 'paragraphIndent', 'paragraphSpacing', 'openTypeFeatures',
        'boundVariables', 'textStyleOverrides',
      ]);
      if (!Array.isArray(styledSegments)) throw new Error('styled text snapshot is not an array');
    } catch (error) {
      notifyWarning({ type: ErrorType.UNSUPPORTED_PROP, message: `Cannot snapshot text on ${target.node.name}; no mutation performed (${error instanceof Error ? error.message : String(error)})` });
      continue;
    }
    let covered = 0;
    const validCoverage = styledSegments.length > 0 && styledSegments.every((segment) => {
      const start = segment?.start;
      const end = segment?.end;
      const valid = Number.isInteger(start) && Number.isInteger(end) && start === covered && end > start && end <= fullOriginal.length && (!segment.characters || segment.characters.length === end - start);
      if (valid) covered = end;
      return valid;
    }) && covered === fullOriginal.length;
    if (!validCoverage) {
      notifyWarning({ type: ErrorType.UNSUPPORTED_PROP, message: `Cannot safely update text on ${target.node.name}; styled text snapshot is incomplete` });
      continue;
    }
    const unsupportedSnapshot = styledSegments.some((segment) =>
      Object.keys(segment.boundVariables ?? {}).length > 0 ||
      Object.keys(segment.openTypeFeatures ?? {}).length > 0 ||
      (segment.textStyleOverrides?.length ?? 0) > 0
    );
    if (unsupportedSnapshot) {
      notifyWarning({ type: ErrorType.UNSUPPORTED_PROP, message: `Cannot safely update text on ${target.node.name}; bound variables, OpenType overrides, or text-style overrides cannot be restored` });
      continue;
    }
    if (!fullOriginal) {
      notifyWarning({ type: ErrorType.UNSUPPORTED_PROP, message: `Cannot safely update empty text on ${target.node.name}; original typography cannot be restored after a host failure` });
      continue;
    }
    const missingSetter = styledSegments.some((segment) => {
      const node = target.node as any;
      return (segment.fontName !== undefined && typeof node.setRangeFontName !== 'function') ||
        (segment.fontSize !== undefined && typeof node.setRangeFontSize !== 'function') ||
        (segment.fills !== undefined && typeof node.setRangeFills !== 'function') ||
        (segment.textCase !== undefined && typeof node.setRangeTextCase !== 'function') ||
        (segment.textDecoration !== undefined && typeof node.setRangeTextDecoration !== 'function') ||
        (segment.textDecorationStyle !== undefined && typeof node.setRangeTextDecorationStyle !== 'function') ||
        (segment.textDecorationOffset !== undefined && typeof node.setRangeTextDecorationOffset !== 'function') ||
        (segment.textDecorationThickness !== undefined && typeof node.setRangeTextDecorationThickness !== 'function') ||
        (segment.textDecorationColor !== undefined && typeof node.setRangeTextDecorationColor !== 'function') ||
        (segment.textDecorationSkipInk !== undefined && typeof node.setRangeTextDecorationSkipInk !== 'function') ||
        (segment.letterSpacing !== undefined && typeof node.setRangeLetterSpacing !== 'function') ||
        (segment.lineHeight !== undefined && typeof node.setRangeLineHeight !== 'function') ||
        (segment.hyperlink !== undefined && typeof node.setRangeHyperlink !== 'function') ||
        (segment.listOptions !== undefined && typeof node.setRangeListOptions !== 'function') ||
        (segment.listSpacing !== undefined && typeof node.setRangeListSpacing !== 'function') ||
        (segment.indentation !== undefined && typeof node.setRangeIndentation !== 'function') ||
        (segment.paragraphIndent !== undefined && typeof node.setRangeParagraphIndent !== 'function') ||
        (segment.paragraphSpacing !== undefined && typeof node.setRangeParagraphSpacing !== 'function') ||
        (segment.textStyleId !== undefined && segment.textStyleId !== figma.mixed && typeof node.setRangeTextStyleIdAsync !== 'function' && typeof node.setRangeTextStyleId !== 'function') ||
        (segment.fillStyleId !== undefined && segment.fillStyleId !== figma.mixed && typeof node.setRangeFillStyleIdAsync !== 'function' && typeof node.setRangeFillStyleId !== 'function');
    });
    if (missingSetter) {
      notifyWarning({ type: ErrorType.UNSUPPORTED_PROP, message: `Cannot safely update text on ${target.node.name}; required restoration setter is unavailable` });
      continue;
    }
    try {
      const current = target.node.characters;
      const replacement = label === 'append' || label === 'prepend' ? change('') : change(current.slice(target.start, target.end));
      if (label === 'append') { if (replacement) target.node.insertCharacters(target.end, replacement, 'AFTER'); }
      else if (label === 'prepend') { if (replacement) target.node.insertCharacters(target.start, replacement, 'BEFORE'); }
      else if (label === 'text') { target.node.deleteCharacters(target.start, target.end); if (replacement) target.node.insertCharacters(target.start, replacement, 'BEFORE'); }
      else { const edits = (change as any).editList ? (change as any).editList(current.slice(target.start, target.end)) : [{ start: 0, end: target.end - target.start, value: replacement }]; for (const edit of edits.reverse()) { target.node.deleteCharacters(target.start + edit.start, target.start + edit.end); if (edit.value) target.node.insertCharacters(target.start + edit.start, edit.value, 'BEFORE'); } }
      succeeded++;
    } catch (error) {
      try {
        const currentLength = target.node.characters.length;
        target.node.deleteCharacters(0, currentLength);
        if (fullOriginal) target.node.insertCharacters(0, fullOriginal, 'BEFORE');
        for (const segment of styledSegments ?? []) {
          const start = segment.start;
          const end = segment.end;
          if (end <= start) continue;
          const node = target.node as any;
          if (segment.textStyleId && segment.textStyleId !== figma.mixed) {
            if (typeof node.setRangeTextStyleIdAsync === 'function') await node.setRangeTextStyleIdAsync(start, end, segment.textStyleId);
            else node.setRangeTextStyleId(start, end, segment.textStyleId);
          }
          if (segment.fillStyleId && segment.fillStyleId !== figma.mixed) {
            if (typeof node.setRangeFillStyleIdAsync === 'function') await node.setRangeFillStyleIdAsync(start, end, segment.fillStyleId);
            else node.setRangeFillStyleId(start, end, segment.fillStyleId);
          }
          if (segment.fontName && typeof node.setRangeFontName === 'function') node.setRangeFontName(start, end, segment.fontName);
          if (segment.fontSize !== undefined && typeof node.setRangeFontSize === 'function') node.setRangeFontSize(start, end, segment.fontSize);
          if (segment.fills && typeof node.setRangeFills === 'function') node.setRangeFills(start, end, segment.fills);
          if (segment.textCase && typeof node.setRangeTextCase === 'function') node.setRangeTextCase(start, end, segment.textCase);
          if (segment.textDecoration && typeof node.setRangeTextDecoration === 'function') node.setRangeTextDecoration(start, end, segment.textDecoration);
          if (segment.textDecorationStyle && typeof node.setRangeTextDecorationStyle === 'function') node.setRangeTextDecorationStyle(start, end, segment.textDecorationStyle);
          if (segment.textDecorationOffset && typeof node.setRangeTextDecorationOffset === 'function') node.setRangeTextDecorationOffset(start, end, segment.textDecorationOffset);
          if (segment.textDecorationThickness && typeof node.setRangeTextDecorationThickness === 'function') node.setRangeTextDecorationThickness(start, end, segment.textDecorationThickness);
          if (segment.textDecorationColor && typeof node.setRangeTextDecorationColor === 'function') node.setRangeTextDecorationColor(start, end, segment.textDecorationColor);
          if (segment.textDecorationSkipInk !== undefined && typeof node.setRangeTextDecorationSkipInk === 'function') node.setRangeTextDecorationSkipInk(start, end, segment.textDecorationSkipInk);
          if (segment.letterSpacing && typeof node.setRangeLetterSpacing === 'function') node.setRangeLetterSpacing(start, end, segment.letterSpacing);
          if (segment.lineHeight && typeof node.setRangeLineHeight === 'function') node.setRangeLineHeight(start, end, segment.lineHeight);
          if (segment.hyperlink !== undefined && typeof node.setRangeHyperlink === 'function') node.setRangeHyperlink(start, end, segment.hyperlink);
          if (segment.listOptions && typeof node.setRangeListOptions === 'function') node.setRangeListOptions(start, end, segment.listOptions);
          if (segment.listSpacing !== undefined && typeof node.setRangeListSpacing === 'function') node.setRangeListSpacing(start, end, segment.listSpacing);
          if (segment.indentation !== undefined && typeof node.setRangeIndentation === 'function') node.setRangeIndentation(start, end, segment.indentation);
          if (segment.paragraphIndent !== undefined && typeof node.setRangeParagraphIndent === 'function') node.setRangeParagraphIndent(start, end, segment.paragraphIndent);
          if (segment.paragraphSpacing !== undefined && typeof node.setRangeParagraphSpacing === 'function') node.setRangeParagraphSpacing(start, end, segment.paragraphSpacing);
        }
      } catch (rollbackError) {
        notifyWarning({ type: ErrorType.UNSUPPORTED_PROP, message: `Could not restore text on ${target.node.name}: ${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)}` });
      }
      notifyWarning({ type: ErrorType.UNSUPPORTED_PROP, message: `Cannot update text on ${target.node.name}: ${error instanceof Error ? error.message : String(error)}` });
    }
  }
  if (succeeded === 0) throw new Error(`${ErrorType.UNSUPPORTED_PROP}: ${label} failed for all selected text nodes`);
}
export default async function applyTextCommand(token: string, nodes: readonly SceneNode[]) {
  let match: RegExpMatchArray | null;
  if ((match = token.match(PREPEND))) { const value = decode(match[1]); if (!value) return; return apply(nodes, (current) => `${value}${current}`, 'prepend'); }
  if ((match = token.match(APPEND)) || (match = token.match(POST))) { const value = decode(match[1]); if (!value) return; return apply(nodes, (current) => `${current}${value}`, 'append'); }
  if ((match = token.match(ALL))) return apply(nodes, mutation(match[1], match[2], true), 'replaceall');
  if ((match = token.match(FIRST))) return apply(nodes, mutation(match[1], match[2], false), 'replace');
  const setMatch = token.match(SET);
  if (setMatch) return apply(nodes, () => decode(setMatch[1]), 'text');
  throw new Error(`${ErrorType.INVALID_CMD}: ${token}`);
}
