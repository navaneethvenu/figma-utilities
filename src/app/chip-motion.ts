// Motion for chips in a typing row when the cursor moves to another word.
// Same things move as in the Figma "Dialog - New" motion file; timing is smoother:
// one ease-out curve, 240 ms for size, padding and blur, 160 ms for the fade.
export const CHIP_MOVE_MS = 240;
export const CHIP_FADE_MS = 160;
// When a lot of width changes at once (a whole chain opening or closing), the rest of the
// row slides that far. At 240 ms the ease-out curve moved it over 100 px per frame, which
// read as a jump, so the move gets longer with the distance, up to 480 ms.
export const CHIP_MOVE_MAX_MS = 480;
export const CHIP_TRAVEL_FREE_PX = 100;
export const CHIP_TRAVEL_MS_PER_PX = 0.8;
export const CHIP_EASE = 'cubic-bezier(0.2, 0, 0, 1)';
export const CHIP_GAP_PX = 4;
export const CHIP_BLUR_PX = 4;
// An end chip (first or last in the row) keeps its padding and border when it starts,
// so it never starts from zero width. Middle chips start from zero width.
export const CHIP_PADDING_X_PX = 4;
export const CHIP_BORDER_PX = 1;
export const END_CHIP_MIN_PX = 2 * (CHIP_PADDING_X_PX + CHIP_BORDER_PX);

export interface Chip {
  id: string;
  text: string;
  end: boolean;
  entering: boolean;
  leaving: boolean;
}

export function chipId(tokens: string[], index: number) {
  const text = tokens[index];
  if (text === '…') return index === 0 ? '…:start' : '…:end';
  let occurrence = 0;
  for (let i = 0; i < index; i += 1) if (tokens[i] === text) occurrence += 1;
  return `${text}:${occurrence}`;
}

export function isEndChip(index: number, count: number) {
  return index === 0 || index === count - 1;
}

// Keeps chips that stay, marks new ones as entering, and keeps removed ones as leaving
// right after the chip that used to come before them, so they can shrink out.
// At most this many shrinking chips stay on screen when moves come fast. Older ones are dropped.
export const CHIP_MAX_LEAVING = 3;

export function reconcileChips(previous: Chip[], tokens: string[]): Chip[] {
  const nextIds = tokens.map((_, i) => chipId(tokens, i));
  const next: Chip[] = tokens.map((text, i) => ({
    id: nextIds[i],
    text,
    end: isEndChip(i, tokens.length),
    entering: !previous.some((chip) => !chip.leaving && chip.id === nextIds[i]),
    leaving: false,
  }));
  const after: Record<string, Chip[]> = {};
  let anchorId = '';
  previous.forEach((chip) => {
    if (chip.leaving) {
      // A chip that is still shrinking keeps shrinking. If its word comes back it is re-added
      // as an entering chip and grows from its current size.
      if (!nextIds.includes(chip.id)) (after[anchorId] ??= []).push(chip);
      return;
    }
    if (nextIds.includes(chip.id)) {
      anchorId = chip.id;
      return;
    }
    (after[anchorId] ??= []).push({ ...chip, entering: false, leaving: true });
  });
  const result: Chip[] = [...(after[''] ?? [])];
  next.forEach((chip) => {
    result.push(chip, ...(after[chip.id] ?? []));
  });
  let extra = result.filter((chip) => chip.leaving).length - CHIP_MAX_LEAVING;
  return result.filter((chip) => !(chip.leaving && extra-- > 0));
}

export function enterKeyframes(end: boolean, naturalWidth: number): Keyframe[] {
  const startWidth = end ? END_CHIP_MIN_PX : 0;
  const startPad = end ? CHIP_PADDING_X_PX : 0;
  const startBorder = end ? CHIP_BORDER_PX : 0;
  return [
    {
      maxWidth: `${startWidth}px`,
      paddingLeft: `${startPad}px`,
      paddingRight: `${startPad}px`,
      borderLeftWidth: `${startBorder}px`,
      borderRightWidth: `${startBorder}px`,
      marginLeft: end ? '0px' : `${-CHIP_GAP_PX}px`,
      filter: `blur(${CHIP_BLUR_PX}px)`,
    },
    {
      maxWidth: `${naturalWidth}px`,
      paddingLeft: `${CHIP_PADDING_X_PX}px`,
      paddingRight: `${CHIP_PADDING_X_PX}px`,
      borderLeftWidth: `${CHIP_BORDER_PX}px`,
      borderRightWidth: `${CHIP_BORDER_PX}px`,
      marginLeft: '0px',
      filter: 'blur(0px)',
    },
  ];
}

export function leaveKeyframes(naturalWidth: number): Keyframe[] {
  const [, steady] = enterKeyframes(false, naturalWidth);
  const [gone] = enterKeyframes(false, 0);
  return [steady, gone];
}

export const fadeIn: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];
export const fadeOut: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];

export function moveDuration(travelPx: number) {
  const extra = Math.max(0, travelPx - CHIP_TRAVEL_FREE_PX) * CHIP_TRAVEL_MS_PER_PX;
  return Math.round(Math.min(CHIP_MOVE_MAX_MS, CHIP_MOVE_MS + extra));
}
