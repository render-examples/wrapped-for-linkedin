/**
 * Draws the glyphs in `glyphData.ts` in brand colors. Outlines print heavier than LinkedIn's,
 * which makes the glyphs friendlier at wrap scale without changing their drawing.
 */

import { BRAND, mixHex } from '@/art/palette';
import {
  GLYPHS,
  type GlyphId,
  type GlyphRole,
  type ReactionId,
  type SystemIconId,
} from '@/wraps/glyphData';

export type { GlyphId, ReactionId, SystemIconId };

export type GlyphColors = Partial<Record<GlyphRole, string>> & { line: string };

const MINT = mixHex(BRAND.lime, BRAND.sky, 0.5);

export const REACTION_COLORS: Record<ReactionId, GlyphColors> = {
  like: { body: BRAND.sky, line: BRAND.iris900 },
  celebrate: { body: MINT, back: mixHex(MINT, BRAND.moss, 0.28), line: BRAND.moss },
  curious: { body: BRAND.pink, line: BRAND.plum },
  support: {
    body: BRAND.periwinkle,
    back: BRAND.iris400,
    accent: BRAND.vermilion,
    line: BRAND.iris900,
    accentLine: BRAND.umber,
  },
  love: { body: BRAND.vermilion, line: BRAND.umber },
  insightful: { body: BRAND.lime, back: BRAND.ochre, line: BRAND.moss },
};

export const REACTIONS: ReactionId[] = [
  'like',
  'celebrate',
  'support',
  'love',
  'insightful',
  'curious',
];

export function isReaction(id: GlyphId): id is ReactionId {
  return id in REACTION_COLORS;
}

const paths = new Map<string, Path2D>();
const silhouettes = new Map<string, Path2D[]>();

function pathOf(d: string): Path2D {
  let path = paths.get(d);
  if (!path) {
    path = new Path2D(d);
    paths.set(d, path);
  }
  return path;
}

// Each contour on its own. Filled one by one, an outline's contours fill its whole silhouette.
function silhouetteOf(d: string): Path2D[] {
  let parts = silhouettes.get(d);
  if (!parts) {
    parts = d
      .split(/(?=M)/)
      .filter(Boolean)
      .map((part) => new Path2D(part));
    silhouettes.set(d, parts);
  }
  return parts;
}

interface DrawOptions {
  angle?: number;
  // Outline weight, as a multiple of the source's.
  weight?: number;
  // System icons only: a color inside the outline.
  tint?: string;
}

/** Draw a glyph centered on (x, y), `size` across. */
export function drawGlyph(
  ctx: CanvasRenderingContext2D,
  id: GlyphId,
  x: number,
  y: number,
  size: number,
  colors: GlyphColors,
  { angle = 0, weight = 1.5, tint }: DrawOptions = {},
) {
  const glyph = GLYPHS[id];
  const scale = size / glyph.size;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.translate(-glyph.size / 2, -glyph.size / 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (isReaction(id)) {
    for (const layer of glyph.layers) {
      const path = pathOf(layer.d);
      const fill = layer.fill && colors[layer.fill];
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill(path, layer.evenodd ? 'evenodd' : 'nonzero');
      }
      const stroke = layer.stroke && colors[layer.stroke];
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = (layer.width ?? 2) * weight;
        ctx.stroke(path);
      }
    }
  } else {
    if (tint) {
      ctx.fillStyle = tint;
      for (const layer of glyph.layers) {
        for (const part of silhouetteOf(layer.d)) ctx.fill(part);
      }
    }
    ctx.fillStyle = ctx.strokeStyle = colors.line;
    ctx.lineWidth = 1.5 * (weight - 1);
    for (const layer of glyph.layers) {
      const path = pathOf(layer.d);
      ctx.fill(path, layer.evenodd ? 'evenodd' : 'nonzero');
      if (weight > 1) ctx.stroke(path);
    }
  }
  ctx.restore();
}
