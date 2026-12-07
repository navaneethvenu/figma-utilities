// The command box opens empty. The last command that ran shows as grey placeholder text,
// and Enter on an empty box runs it. With no history the box keeps its plain hint.
export const EMPTY_HINT = 'Type a command...';

export function lastCommandFromHistory(history: unknown): string {
  if (!Array.isArray(history)) return '';
  const first = history[0];
  return typeof first === 'string' ? first.trim() : '';
}

export function placeholderText(lastCommand: string): string {
  const command = lastCommand.trim();
  return command ? `Enter to run: ${command}` : EMPTY_HINT;
}

// Returns the command Enter should run, or null when there is nothing to run.
export function commandForEnter(query: string, lastCommand: string): string | null {
  if (query.trim()) return query;
  const command = lastCommand.trim();
  return command || null;
}
