export function invertRgbPreservingAlpha(pixels: Uint8ClampedArray): void {
  if (pixels.length % 4 !== 0) throw new Error('RGBA pixel data must contain complete pixels.');
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 255 - pixels[i];
    pixels[i + 1] = 255 - pixels[i + 1];
    pixels[i + 2] = 255 - pixels[i + 2];
  }
}
