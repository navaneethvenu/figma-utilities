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

// The size, padding, blur and opacity a chip has right now, read before its animation is replaced.
function currentFrame(element: HTMLElement) {
  const style = window.getComputedStyle(element);
  return {
    opacity: Number(style.opacity),
    frame: {
      maxWidth: `${element.getBoundingClientRect().width}px`,
      paddingLeft: style.paddingLeft,
      paddingRight: style.paddingRight,
      borderLeftWidth: style.borderLeftWidth,
      borderRightWidth: style.borderRightWidth,
      marginLeft: style.marginLeft,
      filter: style.filter,
    } as Keyframe,
  };
}

function reducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Renders one chip per token. When the tokens change because the cursor moved to another
// word (animate = true), new chips grow in and old chips shrink out.
export function ChipRow({ tokens, animate }: { tokens: string[]; animate: boolean }) {
  const [chips, setChips] = React.useState<Chip[]>(() => reconcileChips([], tokens).map((chip) => ({ ...chip, entering: false })));
  const elements = React.useRef(new Map<string, HTMLElement>());
  const started = React.useRef(new WeakSet<Chip>());
  const running = React.useRef(new Map<string, Animation[]>());
  const natural = React.useRef(new Map<string, number>());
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
      const element = elements.current.get(chip.id);
      // Remember the steady width of every chip that is not in the middle of an animation.
      if (element && !running.current.get(chip.id)?.length && !chip.leaving) natural.current.set(chip.id, element.getBoundingClientRect().width);
    });
    chips.forEach((chip) => {
      if (started.current.has(chip) || (!chip.entering && !chip.leaving)) return;
      started.current.add(chip);
      const element = elements.current.get(chip.id);
      if (!element || typeof element.animate !== 'function') {
        if (chip.leaving) setChips((previous) => previous.filter((item) => item !== chip));
        return;
      }
      // Every earlier animation of this element goes, including finished ones that keep a fill (a shrunk chip stays
      // invisible otherwise when its word comes back).
      const busy = running.current.get(chip.id) ?? [];
      // A chip that is already moving continues from where it is now, never from its full size.
      const from = busy.length ? currentFrame(element) : null;
      const width = natural.current.get(chip.id) ?? element.getBoundingClientRect().width;
      busy.forEach((animation) => animation.cancel());
      running.current.delete(chip.id);
      element.style.pointerEvents = '';
      const track = (...animations: Animation[]) => running.current.set(chip.id, animations);
      if (chip.entering) {
        const frames = enterKeyframes(chip.end, width);
        const move = element.animate(from ? [from.frame, frames[1]] : frames, { duration, easing: CHIP_EASE });
        const fade = element.animate(from ? [{ opacity: from.opacity }, { opacity: 1 }] : fadeIn, { duration: CHIP_FADE_MS, easing: CHIP_EASE });
        track(move, fade);
      } else {
        element.style.pointerEvents = 'none';
        const frames = leaveKeyframes(width);
        const move = element.animate(from ? [from.frame, frames[1]] : frames, { duration, easing: CHIP_EASE, fill: 'forwards' });
        const fade = element.animate(from ? [{ opacity: from.opacity }, { opacity: 0 }] : fadeOut, { duration: CHIP_FADE_MS, easing: CHIP_EASE, fill: 'forwards' });
        track(move, fade);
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
