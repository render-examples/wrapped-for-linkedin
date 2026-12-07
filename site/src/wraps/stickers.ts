/**
 * Round stickers with one reaction on them, for badges.
 */

import { drawGlyph, REACTION_COLORS, type ReactionId } from '@/wraps/glyphs';

const urls = new Map<string, string>();

/** A sticker as a PNG data URL: a disc in `ground` with the reaction on it. */
export function stickerDataUrl(reaction: ReactionId, ground: string, size = 256): string {
  const key = `${reaction}-${ground}-${size}`;
  const cached = urls.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = ground;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();
  drawGlyph(ctx, reaction, size / 2, size / 2, size * 0.74, REACTION_COLORS[reaction]);
  const url = canvas.toDataURL('image/png');
  urls.set(key, url);
  return url;
}
