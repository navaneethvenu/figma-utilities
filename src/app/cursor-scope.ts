// Splits the query at the word under the cursor. Suggestions are asked for the
// part up to the end of that word (prefix); the words after it (tail) stay as typed.
interface CursorScope {
  prefix: string;
  tail: string;
}

export function cursorScope(query: string, cursorPosition: number): CursorScope {
  if (cursorPosition >= query.length) return { prefix: query, tail: '' };
  let end = cursorPosition;
  while (end < query.length && !/\s/.test(query[end])) end += 1;
  const prefix = query.slice(0, end).trimEnd();
  return { prefix, tail: query.slice(prefix.length) };
}

// Replaces the cursor word's chain with the chosen suggestion and keeps the tail.
export function composeSuggestion(query: string, cursorPosition: number, suggestionData: string): { query: string; cursor: number } {
  const { tail } = cursorScope(query, cursorPosition);
  return { query: suggestionData + tail, cursor: suggestionData.length };
}

// Index of the word that suggestions are asked for: the last word of the prefix.
// Chips in a typing row use this too, so the chip, the description and the suggestions
// always point at the same word, including when the cursor sits at the start of a word.
const ORIGIN_PIECE = /^(?:tl|tr|bl|br|t|b|l|r|c):$/i;

export function cursorWordIndex(query: string, cursorPosition: number): number {
  const words = cursorScope(query, cursorPosition).prefix.trim().split(/\s+/).filter(Boolean);
  // An origin piece ("tr:") typed apart from its command ("-h12") is one chip with it, so it is one word here.
  const merged = words.filter((word, index) => !(ORIGIN_PIECE.test(word) && /^[A-Za-z+\-*/]/.test(words[index + 1] ?? '')));
  return Math.max(merged.length - 1, 0);
}

// Which sides of the cursor word have hidden words in a collapsed typing row.
// Words before it hide behind a leading "…", words after it behind a trailing "…".
export function hiddenSides(query: string, cursorPosition: number): { before: boolean; after: boolean } {
  const { tail } = cursorScope(query, cursorPosition);
  return { before: cursorWordIndex(query, cursorPosition) > 0, after: tail.trim().length > 0 };
}
