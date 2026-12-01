export interface ImageFillInvertResult {
  layersChanged: number;
  imageFillsChanged: number;
  skippedImages: number;
  failures: number;
  skippedLayers: number;
  failedLayers: number;
  skippedPaints: number;
  skipReasons: Record<string, number>;
}

interface InvertImageResponse {
  type: 'hotkey-invert-image-result';
  id: string;
  bytes?: Uint8Array;
  error?: string;
}

let responseTimeoutMs = 10000;
export function setImageInvertResponseTimeoutForTests(timeoutMs: number) {
  responseTimeoutMs = timeoutMs;
}
const pendingResponses = new Map<string, { resolve: (bytes: Uint8Array) => void; reject: (error: Error) => void; timeout: ReturnType<typeof setTimeout> }>();

export function handleInvertImageResponse(message: InvertImageResponse) {
  const pending = pendingResponses.get(message.id);
  if (!pending) return;
  pendingResponses.delete(message.id);
  clearTimeout(pending.timeout);
  if (message.error || !message.bytes || !ArrayBuffer.isView(message.bytes) || message.bytes.byteLength === 0) {
    pending.reject(new Error(message.error ?? 'Image inversion returned invalid or empty data.'));
  } else pending.resolve(new Uint8Array(message.bytes.buffer, message.bytes.byteOffset, message.bytes.byteLength));
}

function isImagePaint(paint: Paint): paint is ImagePaint & { imageHash: string } {
  return paint.type === 'IMAGE' && typeof paint.imageHash === 'string' && paint.imageHash.length > 0;
}

function hasVariableBinding(value: unknown) {
  return Boolean(value && typeof value === 'object' && Object.keys(value as object).length > 0);
}

function invertColor(color: any) {
  if (!color || ![color.r, color.g, color.b].every((value) => typeof value === 'number' && Number.isFinite(value))) return null;
  return { ...color, r: 1 - color.r, g: 1 - color.g, b: 1 - color.b };
}

function invertStaticPaint(paint: Paint): Paint | null {
  const source = paint as any;
  if (hasVariableBinding(source.boundVariables)) return null;
  if (paint.type === 'SOLID') {
    const color = invertColor(source.color);
    return color ? ({ ...source, color } as Paint) : null;
  }
  if (paint.type === 'GRADIENT_LINEAR' || paint.type === 'GRADIENT_RADIAL' || paint.type === 'GRADIENT_ANGULAR' || paint.type === 'GRADIENT_DIAMOND') {
    if (!Array.isArray(source.gradientStops) || source.gradientStops.some((stop: any) => !invertColor(stop.color))) return null;
    return { ...source, gradientStops: source.gradientStops.map((stop: any) => ({ ...stop, color: invertColor(stop.color) })) } as Paint;
  }
  return paint;
}
function skip(result: ImageFillInvertResult, reason: string, image = false) { result.skippedPaints++; result.skipReasons[reason] = (result.skipReasons[reason] ?? 0) + 1; if (image) result.skippedImages++; }

function nextImageId() {
  return `invert-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function invertImageBytes(bytes: Uint8Array): Promise<Uint8Array> {
  const id = nextImageId();

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      pendingResponses.delete(id);
      reject(new Error('Hidden image-processing UI did not respond before timeout.'));
    }, responseTimeoutMs);
    pendingResponses.set(id, { resolve, reject, timeout });
    try {
      figma.ui.postMessage({ type: 'hotkey-invert-image', id, bytes });
    } catch (error) {
      clearTimeout(timeout);
      pendingResponses.delete(id);
      reject(error instanceof Error ? error : new Error('Could not send image to the processing UI.'));
    }
  });
}

async function invertImageHash(hash: string): Promise<string> {
  const image = figma.getImageByHash(hash);
  if (!image) throw new Error('Image is no longer available.');

  const sourceBytes = await image.getBytesAsync();
  const invertedBytes = await invertImageBytes(sourceBytes);
  return figma.createImage(invertedBytes).hash;
}

export async function invertImageFills(nodes: readonly SceneNode[]): Promise<ImageFillInvertResult> {
  const result: ImageFillInvertResult = { layersChanged: 0, imageFillsChanged: 0, skippedImages: 0, failures: 0, skippedLayers: 0, failedLayers: 0, skippedPaints: 0, skipReasons: {} };
  const imageHashes = new Set<string>();
  const fillsByNode = new Map<SceneNode, readonly Paint[]>();

  for (const node of nodes) {
    if (!('fills' in node) || node.fills === figma.mixed || !Array.isArray(node.fills) || Boolean((node as any).fillStyleId)) {
      result.skippedLayers++;
      continue;
    }
    const fills = node.fills;
    fillsByNode.set(node, fills);
    for (const paint of fills) {
      if (hasVariableBinding((paint as any).boundVariables)) { skip(result, 'variable-bound-paint', paint.type === 'IMAGE'); continue; }
      if (paint.type === 'IMAGE' && !isImagePaint(paint)) { skip(result, 'image-unavailable', true); continue; }
      if (isImagePaint(paint)) imageHashes.add(paint.imageHash);
      else if (paint.type !== 'SOLID' && !paint.type.startsWith('GRADIENT_')) skip(result, 'unsupported-paint');
    }
  }

  const hasStaticPaint = Array.from(fillsByNode.values()).some((fills) => fills.some((paint) => paint.type === 'SOLID' || paint.type.startsWith('GRADIENT_')));
  if (imageHashes.size === 0 && !hasStaticPaint) {
    const detail = [
      result.skippedImages > 0 ? `${result.skippedImages} image fill${result.skippedImages === 1 ? '' : 's'} skipped` : '',
      result.skippedLayers > 0 ? `${result.skippedLayers} layer${result.skippedLayers === 1 ? '' : 's'} unsupported or mixed` : '',
    ].filter(Boolean).join('; ');
    figma.notify(`Invert image fills: no invertible image fills found${detail ? `; ${detail}` : ''}.`);
    return result;
  }

  const replacementHashes = new Map<string, string>();
  for (const hash of imageHashes) {
    try {
      replacementHashes.set(hash, await invertImageHash(hash));
    } catch (error) {
      result.failures++;
      console.error(`Could not invert image ${hash}`, error);
    }
  }

  for (const [node, fills] of fillsByNode) {
    let changed = false;
    let changedFills = 0;
    const nextFills = fills.map((paint) => {
      if (!isImagePaint(paint)) {
        if (hasVariableBinding((paint as any).boundVariables)) return paint;
        const inverted = invertStaticPaint(paint);
        if (inverted && inverted !== paint) { changed = true; changedFills++; return inverted; }
        if (paint.type === 'SOLID' || paint.type.startsWith('GRADIENT_')) skip(result, 'invalid-static-paint');
        return paint;
      }
      if (hasVariableBinding((paint as any).boundVariables)) return paint;
      const replacementHash = replacementHashes.get(paint.imageHash);
      if (!replacementHash) {
        result.skippedImages++;
        return paint;
      }
      changed = true;
      changedFills++;
      return { ...paint, imageHash: replacementHash };
    });

    if (changed) {
      try {
        (node as SceneNode & { fills: readonly Paint[] }).fills = nextFills;
        result.layersChanged++;
        result.imageFillsChanged += changedFills;
      } catch (error) {
        result.failedLayers++;
        result.failures++;
        console.error(`Could not update image fills on ${node.id}`, error);
      }
    }
  }

  const summary = `Invert fills: inverted ${result.imageFillsChanged} fill${result.imageFillsChanged === 1 ? '' : 's'} on ${result.layersChanged} layer${result.layersChanged === 1 ? '' : 's'}.`;
  const detail = [
    result.failures > 0 ? `${result.failures} operation${result.failures === 1 ? '' : 's'} failed` : '',
    result.skippedImages > 0 ? `${result.skippedImages} image fill${result.skippedImages === 1 ? '' : 's'} skipped` : '',
    result.skippedLayers > 0 ? `${result.skippedLayers} layer${result.skippedLayers === 1 ? '' : 's'} unsupported or mixed` : '',
  ].filter(Boolean).join('; ');
  figma.notify(summary + (detail ? ` ${detail}.` : ''));
  return result;
}
