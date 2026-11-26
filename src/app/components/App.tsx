import React from 'react';
import logo from '../assets/logo.svg';
import '../styles/ui.css';
import { invertRgbPreservingAlpha } from '../../shared/invert-rgba';

function App() {
  // Template UI is currently not wired to plugin runtime execution.
  const textbox = React.useRef<HTMLInputElement>(undefined);

  const countRef = React.useCallback((element: HTMLInputElement) => {
    if (element) element.value = '5';
    textbox.current = element;
  }, []);

  const onCreate = () => {
    const count = parseInt(textbox.current.value, 10);
    parent.postMessage({ pluginMessage: { type: 'create-rectangles', count } }, '*');
  };

  const onCancel = () => {
    parent.postMessage({ pluginMessage: { type: 'cancel' } }, '*');
  };

  React.useEffect(() => {
    // This is how we read messages sent from the plugin controller
    window.onmessage = async (event) => {
      const payload = event.data.pluginMessage;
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

      const { type, message } = payload;
      if (type === 'create-rectangles') {
        console.log(`Figma Says: ${message}`);
      }
    };
  }, []);

  return (
    <div>
      <img src={logo} />
      <h2>Rectangle Creator</h2>
      <p>
        Count: <input ref={countRef} />
      </p>
      <button id="create" onClick={onCreate}>
        Create
      </button>
      <button onClick={onCancel}>Cancel</button>
    </div>
  );
}

export default App;
