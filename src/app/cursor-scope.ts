// Splits the query at the word under the cursor. Suggestions are asked for the
// part up to the end of that word (prefix); the words after it (tail) stay as typed.
export interface CursorScope {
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
