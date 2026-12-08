import React from 'react';
import '../styles/ui.css';
import { invertRgbPreservingAlpha } from '../../shared/invert-rgba';
import { contentExceedsWidth } from '../chip-collapse';
import { composeSuggestion, cursorScope, hiddenSides } from '../cursor-scope';
import { ChipRow } from './ChipRow';
import { commandForEnter, lastCommandFromHistory, placeholderText } from '../last-command';

interface Suggestion {
  name: string;
  data: string;
}

function splitSuggestion(item: Suggestion) {
  const separator = item.name.indexOf(' - ');
  if (separator < 0) {
    return { name: item.name || item.data, description: '' };
  }
  return { name: item.name.slice(0, separator), description: item.name.slice(separator + 3) };
}

function errorMessage(item: Suggestion | undefined) {
  if (!item) return '';
  const { description } = splitSuggestion(item);
  return description.startsWith('Error:') ? description : '';
}

function isDidYouMean(item: Suggestion) {
  return splitSuggestion(item).description.startsWith('Did you mean:');
}

// Marks that the list on screen was not asked for the text now in the input (after an up/down walk or a fill).
const LIST_NOT_ASKED = '\u0000';

function splitTokens(name: string) {
  return name.trim().split(/\s+/).filter(Boolean);
}

// History rows show one chip per word; quoted text with spaces stays in one chip.
function historyTokens(command: string) {
  return command.match(/(?:[^\s"]+|"[^"]*"?)+/g) ?? [];
}

function displayTokens(name: string, query: string, cursorPosition: number, collapse: boolean) {
  const tokens = splitTokens(name);
  if (!collapse) return tokens;

  const atEnd = cursorPosition >= query.length;
  if (atEnd) {
    if (tokens.length <= 1) return tokens;
    return ['…', tokens[tokens.length - 1]];
  }
  // Cursor inside the query: show the cursor word with a "…" on each side that has hidden words.
  const sides = hiddenSides(query, cursorPosition);
  const chip = tokens[tokens.length - 1];
  if (!chip) return tokens;
  const visible = [];
  if (sides.before) visible.push('…');
  visible.push(chip);
  if (sides.after) visible.push('…');
  return visible;
}

function renderDescription(description: string) {
  const sections = description.split(/(Usage:|Example:)/);
  let muted = false;
  return sections.map((section, index) => {
    if (section === 'Usage:' || section === 'Example:') muted = true;
    return <span className={muted ? 'palette-description-muted' : undefined} key={`${section}-${index}`}>{section}</span>;
  });
}

function renderFooterError(message: string) {
  const [line, hint] = message.split('\n');
  return <span>{line}{hint && <><br />{hint}</>}</span>;
}

function ArrowIcon({ direction }: { direction: 'up' | 'down' }) {
  return <svg className="palette-footer-icon" viewBox="0 0 16 16" aria-hidden="true"><path d={direction === 'up' ? 'M8 12V4m0 0L4.5 7.5M8 4l3.5 3.5' : 'M8 4v8m0 0 3.5-3.5M8 12 4.5 8.5'} /></svg>;
}

function EnterIcon() {
  return <svg className="palette-footer-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4v5h9m0 0-2.5-2.5M12 9l-2.5 2.5" /></svg>;
}

function App() {
  const [query, setQuery] = React.useState('');
  const [cursorPosition, setCursorPosition] = React.useState(0);
  // The cursor the rows are drawn for. It moves together with the suggestions, so chips and description never belong to different words.
  const [shownCursor, setShownCursor] = React.useState(0);
  const cursorRef = React.useRef(0);
  const movePending = React.useRef(false);
  // Up/down fills the input from the list. The selection change that causes must not ask for new suggestions,
  // or the list changes under the walk.
  const walkSelectUntil = React.useRef(0);
  const lastPrefix = React.useRef('');
  const [overflowingRows, setOverflowingRows] = React.useState<Record<string, boolean>>({});
  const [items, setItems] = React.useState<Suggestion[]>([]);
  const [active, setActive] = React.useState(0);
  const [status, setStatus] = React.useState('');
  const [lastCommand, setLastCommand] = React.useState('');
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);
  const pending = React.useRef(0);
  const walkDraft = React.useRef('');
  const walkMode = React.useRef<'empty' | 'typed'>('empty');
  // Chips animate only when the cursor moves to another word with the text unchanged.
  // The suggestions for the new word arrive a moment later, so the window stays open briefly.
  const motionUntil = React.useRef(0);
  const animateChips = performance.now() < motionUntil.current;

  // Focus on open; the controller pre-sends default suggestions.
  React.useEffect(() => {
    // Figma's plugin frame often is not the focused window yet when React mounts, so one focus() call is lost.
    // Ask again as the frame settles, and whenever the frame gets focus. Stop once the user has typed or clicked elsewhere.
    const focusInput = () => {
      const input = inputRef.current;
      if (input && document.activeElement !== input) input.focus({ preventScroll: true });
    };
    focusInput();
    const retries = [0, 50, 150, 400, 800].map((delay) => window.setTimeout(focusInput, delay));
    const frame = requestAnimationFrame(focusInput);
    window.addEventListener('focus', focusInput);
    const stopRetries = () => {
      retries.forEach((id) => window.clearTimeout(id));
      cancelAnimationFrame(frame);
    };
    window.addEventListener('keydown', stopRetries, { once: true });
    window.onmessage = async (event) => {
      const payload = event.data?.pluginMessage;
      if (!payload) return;
      // LIVE production path: image inversion for inv on image fills. Never drop this.
      if (payload?.type === 'hotkey-invert-image') {
        let bitmap: ImageBitmap | undefined;
        try {
          if (!payload.bytes || payload.bytes.byteLength === 0 || payload.bytes.byteLength > 64 * 1024 * 1024) {
            throw new Error('Image data is empty or exceeds the 64 MB processing limit.');
          }
          const blob = new Blob([payload.bytes]);
          bitmap = await createImageBitmap(blob);
          if (bitmap.width === 0 || bitmap.height === 0 || bitmap.width > 4096 || bitmap.height > 4096) {
            throw new Error('Image dimensions are unsupported for Figma image fills.');
          }
          if (bitmap.width * bitmap.height > 16_777_216) {
            throw new Error('Image is too large to process safely in the UI canvas.');
          }
          const canvas = document.createElement('canvas');
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Canvas 2D context is unavailable.');
          context.drawImage(bitmap, 0, 0);
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
          invertRgbPreservingAlpha(pixels.data);
          context.putImageData(pixels, 0, 0);
          const result = await new Promise<Uint8Array>((resolve, reject) => {
            canvas.toBlob(async (encoded) => {
              if (!encoded) return reject(new Error('Canvas could not encode the inverted image.'));
              try {
                const bytes = new Uint8Array(await encoded.arrayBuffer());
                if (bytes.length === 0) throw new Error('Canvas encoded an empty image.');
                resolve(bytes);
              } catch (error) {
                reject(error);
              }
            }, 'image/png');
          });
          parent.postMessage({ pluginMessage: { type: 'hotkey-invert-image-result', id: payload.id, bytes: result } }, '*');
        } catch (error) {
          parent.postMessage({
            pluginMessage: { type: 'hotkey-invert-image-result', id: payload.id, error: error instanceof Error ? error.message : 'Image decode failed.' },
          }, '*');
        } finally {
          bitmap?.close();
        }
        return;
      }
      if (payload.type === 'hotkey-history') {
        setLastCommand(lastCommandFromHistory(payload.history));
        return;
      }
      if (payload.type === 'hotkey-suggestions') {
        if (payload.req !== pending.current) return; // stale response
        if (movePending.current) {
          movePending.current = false;
          motionUntil.current = performance.now() + 400;
        }
        setItems(payload.items || []);
        setActive(0);
        setShownCursor(cursorRef.current);
      } else if (payload.type === 'hotkey-executed') {
        setStatus(payload.ok ? `Ran: ${payload.command}` : payload.message || 'Command did not run');
        if (payload.ok && !payload.keepOpen) {
          // Enter: the command ran, so the window closes. An error never reaches here, so it stays open.
          parent.postMessage({ pluginMessage: { type: 'hotkey-close' } }, '*');
        } else if (payload.ok) {
          walkDraft.current = '';
          walkMode.current = 'empty';
          setQuery('');
          cursorRef.current = 0;
          setShownCursor(0);
          setItems([]);
          parent.postMessage({ pluginMessage: { type: 'hotkey-history' } }, '*');
          sendQuery('');
          inputRef.current?.focus();
        }
      }
    };
    parent.postMessage({ pluginMessage: { type: 'hotkey-history' } }, '*');
    // The controller's one-time push of the default list can arrive before this listener exists (cold or slow plugin frame) and is then lost.
    // Ask for the default list ourselves now that the listener is attached.
    sendQuery('');
  }, []);

  const sendQuery = (q: string) => {
    lastPrefix.current = q;
    pending.current += 1;
    parent.postMessage({ pluginMessage: { type: 'hotkey-query', query: q, req: pending.current } }, '*');
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    motionUntil.current = 0;
    movePending.current = false;
    walkDraft.current = e.target.value;
    walkMode.current = e.target.value ? 'typed' : 'empty';
    setQuery(e.target.value);
    const position = e.target.selectionStart ?? e.target.value.length;
    setCursorPosition(position);
    cursorRef.current = position;
    setShownCursor(position);
    setActive(0);
    setStatus('');
    const value = e.target.value;
    sendQuery(cursorScope(value, position).prefix);
  };

  const fill = (item: Suggestion) => {
    if (errorMessage(item)) return;
    const composed = composeSuggestion(query, cursorPosition, item.data);
    walkDraft.current = composed.query;
    walkMode.current = query ? 'typed' : 'empty';
    const index = items.indexOf(item);
    setActive(index < 0 ? 0 : index);
    walkSelectUntil.current = performance.now() + 250;
    setQuery(composed.query);
    setCursorPosition(composed.cursor);
    cursorRef.current = composed.cursor;
    setShownCursor(composed.cursor);
    lastPrefix.current = LIST_NOT_ASKED; // the list is still the old one, so the first cursor move re-asks for the word under it
    setStatus('');
    requestAnimationFrame(() => {
      const input = inputRef.current;
      input?.focus();
      input?.setSelectionRange(composed.cursor, composed.cursor);
    });
  };

  const execute = (item: Suggestion, keepOpen = true) => {
    if (errorMessage(item)) return;
    parent.postMessage({ pluginMessage: { type: 'hotkey-execute', command: composeSuggestion(query, cursorPosition, item.data).query, keepOpen } }, '*');
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const visibleItems = items.filter((item) => !errorMessage(item));
      if (!visibleItems.length) return;
      const scopePrefix = cursorScope(query, cursorPosition).prefix;
      const current = visibleItems.findIndex((item) => item.data === scopePrefix);
      const offset = e.key === 'ArrowDown' ? 1 : -1;
      // Empty input: Up starts at the bottom (oldest) row and climbs; Down starts at the top (newest) row.
      const next = current < 0 && !scopePrefix
        ? (e.key === 'ArrowUp' ? visibleItems.length - 1 : 0)
        : (current + offset + visibleItems.length) % visibleItems.length;
      const nextItem = visibleItems[next];
      const nextItemIndex = items.indexOf(nextItem);
      setActive(nextItemIndex);
      const composed = composeSuggestion(query, cursorPosition, nextItem.data);
      setQuery(composed.query);
      walkSelectUntil.current = performance.now() + 250;
      setCursorPosition(composed.cursor);
      cursorRef.current = composed.cursor;
      setShownCursor(composed.cursor);
      lastPrefix.current = LIST_NOT_ASKED; // the list is still the old one, so the first cursor move re-asks for the word under it
      requestAnimationFrame(() => {
        const input = inputRef.current;
        input?.focus();
        input?.setSelectionRange(composed.cursor, composed.cursor);
      });
      setStatus('');
    } else if (e.key === 'n' && e.ctrlKey) {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === 'p' && e.ctrlKey) {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (/^sc:[wh]$/i.test(query.trim())) {
        setStatus(`sc:${query.trim().slice(-1).toLowerCase()} needs a value. Try sc:${query.trim().slice(-1).toLowerCase()}120.`);
        return;
      }
      const toRun = commandForEnter(query, lastCommand);
      if (toRun === null) return;
      // Enter runs and closes the window on success; Shift+Enter runs and keeps it open. An error keeps it open either way.
      parent.postMessage({ pluginMessage: { type: 'hotkey-execute', command: toRun, keepOpen: e.shiftKey } }, '*');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (items[active]) fill(items[active]);
    } else if (e.key === 'Escape') {
      parent.postMessage({ pluginMessage: { type: 'hotkey-close' } }, '*');
    }
  };

  const activeError = errorMessage(items[0]);

  React.useLayoutEffect(() => {
    const rows = Array.from(listRef.current?.querySelectorAll('.typing-row') ?? []) as HTMLElement[];
    const next: Record<string, boolean> = {};
    rows.forEach((row) => {
      const key = row.dataset.command;
      const chips = row.querySelector('.palette-name') as HTMLElement | null;
      if (key && chips) next[key] = contentExceedsWidth(chips.scrollWidth, chips.clientWidth);
    });
    setOverflowingRows((previous) => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
  }, [items, query, shownCursor]);

  React.useEffect(() => {
    const activeRow = listRef.current?.querySelector('.active') as HTMLElement | null;
    activeRow?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (activeRow?.classList.contains('history-row')) {
      activeRow.scrollLeft = activeRow.scrollWidth;
    }
  }, [active]);

  return (
    <div className="palette" onKeyDown={onKeyDown}>
      <div className="palette-input-row">
        <input
          ref={inputRef}
          autoFocus
          className="palette-input"
          value={query}
          onChange={onChange}
          placeholder={placeholderText(lastCommand)}
          spellCheck={false}
          autoComplete="off"
          onSelect={(e) => {
            if (performance.now() < walkSelectUntil.current) return; // caused by the up/down fill, state is already set
            const position = e.currentTarget.selectionStart ?? e.currentTarget.value.length;
            if (e.currentTarget.value === query && position !== cursorPosition) motionUntil.current = performance.now() + 400;
            setCursorPosition(position);
            cursorRef.current = position;
            const prefix = cursorScope(e.currentTarget.value, position).prefix;
            if (prefix !== lastPrefix.current) {
              // Chips wait for the suggestions of the new word, then both change together.
              movePending.current = e.currentTarget.value === query;
              if (!movePending.current) setShownCursor(position);
              setActive(0);
              sendQuery(prefix);
            } else {
              setShownCursor(position);
            }
          }}
        />
      </div>
      <ul className="palette-list" ref={listRef}>
        {items.map((item, i) => {
          const { name, description } = splitSuggestion(item);
          if (description.startsWith('Error:')) return null;
          const isHistoryRow = !query && item.name === item.data;
          const isTypingRow = Boolean(query) && !isHistoryRow;
          const isNextRow = description.startsWith('Next:');
          const isMidChain = shownCursor < query.length;
          // A suggestion row always shows only the cursor word (with … for hidden words), also at the end of a chain.
          // History entries have no description of their own, so they keep their full chips until they overflow.
          const hasDescription = description !== '';
          const shouldCollapse = isTypingRow && (isNextRow || isMidChain || hasDescription || overflowingRows[item.data] === true);
          return (
            <li
              key={isHistoryRow ? `${item.data}-${i}` : `row-${i}`}
              data-command={isTypingRow ? item.data : undefined}
              className={`${i === active ? 'active ' : ''}${isHistoryRow ? 'history-row' : isTypingRow ? 'typing-row' : ''}`.trim()}
              onClick={() => isDidYouMean(item) ? fill(item) : execute(item)}
            >
              {isHistoryRow ? <span className="history-command">{historyTokens(item.data).map((token, tokenIndex) => <span className="palette-token" key={`${token}-${tokenIndex}`}>{token}</span>)}</span> : <>
                <span className="palette-name">
                  <ChipRow tokens={displayTokens(name, query, shownCursor, shouldCollapse)} animate={animateChips} />
                </span>
                <span className="palette-description">{renderDescription(description)}</span>
              </>}
            </li>
          );
        })}
        {!items.length && query && <li className="empty">No matching commands</li>}
      </ul>
      <div className={`palette-footer${activeError ? ' error' : ''}`} role={activeError ? 'alert' : undefined}>
        {status || (activeError ? renderFooterError(activeError) : <>
          <span className="palette-footer-left"><span className="palette-footer-group"><span className="palette-keycaps"><span className="palette-keycap"><ArrowIcon direction="up" /></span><span className="palette-keycap"><ArrowIcon direction="down" /></span></span><span>to traverse the list</span></span></span>
          <span className="palette-footer-right"><span className="palette-footer-group"><span className="palette-keycap"><EnterIcon /></span><span>Enter</span></span><span className="palette-footer-group"><span className="palette-keycap palette-keycap-esc">esc</span><span>Close</span></span></span>
        </>)}
      </div>
    </div>
  );
}

export default App;
