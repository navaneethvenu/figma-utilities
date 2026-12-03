import React from 'react';
import {
  CHIP_EASE,
  CHIP_FADE_MS,
  CHIP_GAP_PX,
  Chip,
  enterKeyframes,
  fadeIn,
  fadeOut,
  leaveKeyframes,
  moveDuration,
  reconcileChips,
} from '../chip-motion';

function reducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Renders one chip per token. When the tokens change because the cursor moved to another
// word (animate = true), new chips grow in and old chips shrink out.
export function ChipRow({ tokens, animate }: { tokens: string[]; animate: boolean }) {
  const [chips, setChips] = React.useState<Chip[]>(() => reconcileChips([], tokens).map((chip) => ({ ...chip, entering: false })));
  const elements = React.useRef(new Map<string, HTMLElement>());
  const started = React.useRef(new WeakSet<Chip>());
  const tokenKey = tokens.join('\u0000');

  React.useLayoutEffect(() => {
    setChips((previous) => {
      const live = previous.filter((chip) => !chip.leaving).map((chip) => chip.text).join('\u0000');
      if (live === tokenKey) return previous;
      const next = reconcileChips(previous, tokens);
      if (animate && !reducedMotion()) return next;
      return next.filter((chip) => !chip.leaving).map((chip) => ({ ...chip, entering: false }));
    });
  }, [tokenKey]);

  React.useLayoutEffect(() => {
    const fresh = chips.filter((chip) => !started.current.has(chip) && (chip.entering || chip.leaving));
    const travel = fresh.reduce((sum, chip) => sum + (elements.current.get(chip.id)?.getBoundingClientRect().width ?? 0) + CHIP_GAP_PX, 0);
    const duration = moveDuration(travel);
    chips.forEach((chip) => {
      if (started.current.has(chip) || (!chip.entering && !chip.leaving)) return;
      started.current.add(chip);
      const element = elements.current.get(chip.id);
      if (!element || typeof element.animate !== 'function') {
        if (chip.leaving) setChips((previous) => previous.filter((item) => item !== chip));
        return;
      }
      const width = element.getBoundingClientRect().width;
      if (chip.entering) {
        element.animate(enterKeyframes(chip.end, width), { duration, easing: CHIP_EASE });
        element.animate(fadeIn, { duration: CHIP_FADE_MS, easing: CHIP_EASE });
      } else {
        element.style.pointerEvents = 'none';
        const move = element.animate(leaveKeyframes(width), { duration, easing: CHIP_EASE, fill: 'forwards' });
        element.animate(fadeOut, { duration: CHIP_FADE_MS, easing: CHIP_EASE, fill: 'forwards' });
        move.onfinish = () => setChips((previous) => previous.filter((item) => item !== chip));
      }
    });
  }, [chips]);

  return (
    <>
      {chips.map((chip) => (
        <span
          className="palette-token"
          key={chip.id}
          ref={(node) => {
            if (node) elements.current.set(chip.id, node);
            else elements.current.delete(chip.id);
          }}
        >
          {chip.text}
        </span>
      ))}
    </>
  );
}
