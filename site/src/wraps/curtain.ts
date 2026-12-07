/**
 * The page curtain's sheets: layers of wrapping paper a little larger than the window.
 */

import type { SheetSource } from '@/cloth/scene';
import { wrapCanvas, type WrapId } from '@/wraps/patterns';

// The layers, bottom first: each wrap and its size against the window. The top one covers it.
const LAYERS: [WrapId, number][] = [
  ['hearts', 1.25],
  ['thumbs', 1.3],
  ['reactions', 1.5],
];

// The largest print side, a size every WebGL2 device can take as a texture.
const MAX_PRINT = 4096;
// Motifs on the curtain print at about this size on the page, in CSS pixels.
const MOTIF = 170;

/** The curtain's sheets for the window as it is now. Their prints are cached once drawn. */
export function curtainSheets(): SheetSource[] {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  return LAYERS.map(([id, scale], k) => {
    const sheetW = width * scale;
    const sheetH = height * scale;
    const top = k === LAYERS.length - 1;
    // Lower layers show only in passing, so they print at a lower resolution.
    const print = Math.min(MAX_PRINT / Math.max(sheetW, sheetH), ratio * (top ? 1 : 0.6));
    const density = Math.min(sheetW, sheetH) / MOTIF / 4;
    return {
      key: `curtain-${id}`,
      image: wrapCanvas(id, Math.round(sheetW * print), Math.round(sheetH * print), density),
      width: sheetW,
      height: sheetH,
      loose: true,
    };
  });
}

/** Draw the curtain's prints ahead of time, when the browser is idle. Returns a cancel. */
export function prepareCurtain(): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(() => curtainSheets());
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(() => curtainSheets(), 400);
  return () => window.clearTimeout(handle);
}
