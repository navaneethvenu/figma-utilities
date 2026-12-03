// An origin piece ("t:") and the command after it ("-h12") were typed as one word, "t:-h12".
// The parser splits them, so join them back with no space. Older saved entries get the same repair.
const ORIGIN_PIECE_RE = /^(tl|tr|bl|br|t|b|l|r|c):$/i;

export function historyEntryToCommand(entry: { param: string; value: string; raw?: string }[]): string {
  let out = '';
  let joinNext = false;
  entry.forEach(({ param, value, raw }, index) => {
    const piece = raw ?? `${param}${value}`;
    if (index > 0 && !joinNext) out += ' ';
    out += piece;
    joinNext = ORIGIN_PIECE_RE.test(piece) && index < entry.length - 1;
  });
  return out;
}
