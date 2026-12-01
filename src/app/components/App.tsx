import React from 'react';
import '../styles/ui.css';
import { invertRgbPreservingAlpha } from '../../shared/invert-rgba';
import { moveHistory, HistoryNavigationState } from '../history-navigation';

interface Suggestion {
  name: string;
  data: string;
}

function splitSuggestion(item: Suggestion) {
  const separator = item.name.indexOf(' - ');
  if (separator < 0) {
    if (item.name === item.data) return { shortcut: '', label: item.name };
    return { shortcut: item.data, label: item.name };
  }
  return { shortcut: item.name.slice(0, separator), label: item.name.slice(separator + 3) };
}

function errorMessage(item: Suggestion | undefined) {
  if (!item) return '';
  const { label } = splitSuggestion(item);
  return label.startsWith('Error:') ? label : '';
}

function App() {
  const [query, setQuery] = React.useState('');
  const [items, setItems] = React.useState<Suggestion[]>([]);
  const [active, setActive] = React.useState(0);
  const [status, setStatus] = React.useState('');
  const [history, setHistory] = React.useState<string[]>([]);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);
  const pending = React.useRef(0);
  const historyState = React.useRef<HistoryNavigationState>({ index: null, draft: '' });

  // Focus on open; the controller pre-sends default suggestions.
  React.useEffect(() => {
    inputRef.current?.focus();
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
      if (payload.type === 'hotkey-suggestions') {
        if (payload.req !== pending.current) return; // stale response
        setItems(payload.items || []);
        setActive(0);
      } else if (payload.type === 'hotkey-history') {
        setHistory(Array.isArray(payload.history) ? payload.history : []);
      } else if (payload.type === 'hotkey-executed') {
        setStatus(payload.ok ? `Ran: ${payload.command}` : payload.message || 'Command did not run');
        if (payload.ok) {
          historyState.current = { index: null, draft: '' };
          setQuery('');
          setItems([]);
          parent.postMessage({ pluginMessage: { type: 'hotkey-history' } }, '*');
          sendQuery('');
          inputRef.current?.focus();
        }
      }
    };
    parent.postMessage({ pluginMessage: { type: 'hotkey-history' } }, '*');
  }, []);

  const sendQuery = (q: string) => {
    pending.current += 1;
    parent.postMessage({ pluginMessage: { type: 'hotkey-query', query: q, req: pending.current } }, '*');
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    historyState.current = { index: null, draft: e.target.value };
    setQuery(e.target.value);
    setStatus('');
    sendQuery(e.target.value);
  };

  const fill = (item: Suggestion) => {
    if (errorMessage(item)) return;
    historyState.current = { index: null, draft: item.data };
    setQuery(item.data);
    setStatus('');
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const result = moveHistory(historyState.current, history, e.key === 'ArrowUp' ? 'up' : 'down', query);
      historyState.current = result.state;
      setQuery(result.query);
      requestAnimationFrame(() => {
        const input = inputRef.current;
        input?.focus();
        input?.setSelectionRange(result.query.length, result.query.length);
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
      parent.postMessage({ pluginMessage: { type: 'hotkey-execute', command: query } }, '*');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (items[active]) fill(items[active]);
    } else if (e.key === 'Escape') {
      parent.postMessage({ pluginMessage: { type: 'hotkey-close' } }, '*');
    }
  };

  const activeError = errorMessage(items[0]);

  React.useEffect(() => {
    listRef.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <div className="palette" onKeyDown={onKeyDown}>
      <input
        ref={inputRef}
        className="palette-input"
        value={query}
        onChange={onChange}
        placeholder="Type a command..."
        spellCheck={false}
        autoComplete="off"
      />
      <ul className="palette-list" ref={listRef}>
        {items.map((item, i) => {
          const { shortcut, label } = splitSuggestion(item);
          if (label.startsWith('Error:')) return null;
          return (
            <li
              key={`${item.data}-${i}`}
              className={i === active ? 'active' : ''}
              onMouseEnter={() => setActive(i)}
              onClick={() => fill(item)}
            >
              <span className="palette-shortcut">{shortcut}</span>
              <span className="palette-command">{label}</span>
            </li>
          );
        })}
        {!items.length && query && <li className="empty">No matching commands</li>}
      </ul>
      <div className={`palette-footer${activeError ? ' error' : ''}`} role={activeError ? 'alert' : undefined}>
        {status || activeError || 'Up/Down history · Tab fill · Enter run · Esc close'}
      </div>
    </div>
  );
}

export default App;
