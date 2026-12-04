/**
 * Wrapping paper. Each wrap is a sheet in brand colors, printed in a repeat the way gift wrap is.
 * Some repeat LinkedIn's reactions, some set its system icons on colored shapes, and the rest
 * are abstract.
 *
 * Wraps draw once into a canvas and are cached. The cloth uses the canvas as a texture, and the
 * share cards use its data URL.
 */

import { BRAND, mixHex } from '@/art/palette';
import {
  drawGlyph,
  REACTION_COLORS,
  REACTIONS,
  type ReactionId,
  type SystemIconId,
} from '@/wraps/glyphs';

export type WrapId =
  | 'reactions'
  | 'hearts'
  | 'thumbs'
  | 'claps'
  | 'faces'
  | 'bulbs'
  | 'support'
  | 'people'
  | 'briefcases'
  | 'bells'
  | 'posts'
  | 'globes'
  | 'waves'
  | 'dots'
  | 'stripes'
  | 'confetti'
  | 'moons'
  | 'rings';

type Ctx = CanvasRenderingContext2D;

interface Wrap {
  ground: string;
  // `density` multiplies how many motifs fit across, for big sheets.
  draw: (ctx: Ctx, w: number, h: number, random: () => number, density: number) => void;
}

export const WRAP_WIDTH = 1024;
export const WRAP_HEIGHT = 1280;

const { ink, paper } = BRAND;

export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Columns for a sheet: `across` on the short side, more on a wide sheet, so motifs keep their size.
function columns(w: number, h: number, across: number): number {
  return Math.max(across, Math.round((w / Math.min(w, h)) * across));
}

/** Cells in a half-drop repeat: every other column drops by half a cell. Runs past the edges. */
function halfDrop(
  w: number,
  cols: number,
  rowsVisible: number,
  h: number,
  each: (x: number, y: number, col: number, row: number) => void,
) {
  const cw = w / cols;
  const ch = h / rowsVisible;
  for (let col = -1; col <= cols; col++) {
    for (let row = -1; row <= rowsVisible; row++) {
      const x = (col + 0.5) * cw;
      const y = (row + 0.5 + (col % 2 === 0 ? 0 : 0.5)) * ch;
      each(x, y, col, row);
    }
  }
}

function dot(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function reactionWrap(ground: string, ids: ReactionId[], across: number, filler?: string): Wrap {
  return {
    ground,
    draw(ctx, w, h, random, density) {
      const cols = columns(w, h, Math.round(across * density));
      const cell = w / cols;
      const rows = Math.round(h / cell);
      if (filler) {
        ctx.fillStyle = filler;
        halfDrop(w, cols, rows, h, (x, y) => dot(ctx, x + cell / 2, y, cell * 0.045));
      }
      halfDrop(w, cols, rows, h, (x, y, col, row) => {
        const id = ids[(((col + row * 2) % ids.length) + ids.length) % ids.length];
        const angle = (random() - 0.5) * 0.45;
        drawGlyph(ctx, id, x, y, cell * 0.82, REACTION_COLORS[id], { angle });
      });
    },
  };
}

type Shape = 'circle' | 'square' | 'arch' | 'leaf';

function shapePath(ctx: Ctx, shape: Shape, x: number, y: number, size: number) {
  const s = size / 2;
  ctx.beginPath();
  if (shape === 'circle') ctx.arc(x, y, s, 0, Math.PI * 2);
  else if (shape === 'square') ctx.roundRect(x - s, y - s, size, size, size * 0.16);
  else if (shape === 'arch')
    ctx.roundRect(x - s, y - s, size, size, [s, s, size * 0.06, size * 0.06]);
  else ctx.roundRect(x - s, y - s, size, size, [s, size * 0.08, s, size * 0.08]);
}

interface TileOptions {
  icons: SystemIconId[];
  shapes: Shape[];
  colors: string[];
  across?: number;
}

// System icons on colored shapes, in a straight grid, the shapes and colors turning over.
function tileWrap(ground: string, { icons, shapes, colors, across = 4 }: TileOptions): Wrap {
  return {
    ground,
    draw(ctx, w, h, _random, density) {
      const cols = columns(w, h, Math.round(across * density));
      const cell = w / cols;
      const rows = Math.ceil(h / cell);
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = (col + 0.5) * cell;
          const y = (row + 0.5) * cell;
          const n = col + row * 3;
          const color = colors[(col + row * 2) % colors.length];
          ctx.fillStyle = color;
          shapePath(ctx, shapes[n % shapes.length], x, y, cell * 0.8);
          ctx.fill();
          drawGlyph(
            ctx,
            icons[(col * 2 + row) % icons.length],
            x,
            y,
            cell * 0.5,
            { line: ink },
            { weight: 1.7, tint: mixHex(color, paper, 0.7) },
          );
        }
      }
    },
  };
}

function globe(ctx: Ctx, x: number, y: number, r: number, fill: string, line: string) {
  ctx.fillStyle = fill;
  dot(ctx, x, y, r);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = line;
  ctx.lineWidth = r * 0.09;
  for (const rx of [0.38, 0.76]) {
    ctx.beginPath();
    ctx.ellipse(x, y, r * rx, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  for (const k of [-0.5, 0, 0.5]) {
    ctx.moveTo(x - r, y + r * k);
    ctx.lineTo(x + r, y + r * k);
  }
  ctx.stroke();
  ctx.restore();
  ctx.lineWidth = r * 0.12;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

function pin(ctx: Ctx, x: number, y: number, r: number, fill: string, line: string) {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 1.9);
  ctx.bezierCurveTo(x - r * 0.4, y + r * 1.2, x - r, y + r * 0.62, x - r, y);
  ctx.arc(x, y, r, Math.PI, 0);
  ctx.bezierCurveTo(x + r, y + r * 0.62, x + r * 0.4, y + r * 1.2, x, y + r * 1.9);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = r * 0.24;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = paper;
  dot(ctx, x, y, r * 0.36);
  ctx.stroke();
}

const WRAPS: Record<WrapId, Wrap> = {
  reactions: reactionWrap(paper, REACTIONS, 4),
  hearts: reactionWrap(BRAND.plum, ['love'], 4, BRAND.pink),
  thumbs: reactionWrap(BRAND.iris600, ['like'], 4, BRAND.periwinkle),
  claps: reactionWrap(BRAND.ochre, ['celebrate'], 4, BRAND.lime),
  faces: reactionWrap(BRAND.umber, ['curious'], 4, BRAND.pink),
  bulbs: reactionWrap(BRAND.moss, ['insightful'], 4, BRAND.lime),
  support: reactionWrap(BRAND.pink, ['support'], 4, BRAND.iris600),

  people: tileWrap(ink, {
    icons: ['people'],
    shapes: ['arch', 'circle'],
    colors: [BRAND.lime, BRAND.pink, BRAND.sky, BRAND.periwinkle],
  }),
  briefcases: tileWrap(BRAND.moss, {
    icons: ['briefcase'],
    shapes: ['square', 'leaf'],
    colors: [BRAND.lime, BRAND.sky, BRAND.pink],
  }),
  bells: tileWrap(BRAND.iris600, {
    icons: ['bell'],
    shapes: ['circle', 'arch'],
    colors: [BRAND.pink, BRAND.lime, BRAND.sky],
  }),
  posts: tileWrap(BRAND.plum, {
    icons: ['image', 'video', 'message'],
    shapes: ['square', 'circle', 'arch', 'leaf'],
    colors: [BRAND.periwinkle, BRAND.lime, BRAND.vermilion, BRAND.sky, BRAND.pink],
  }),
  globes: {
    ground: BRAND.periwinkle,
    draw(ctx, w, h) {
      const cols = columns(w, h, 3);
      const cell = w / cols;
      const rows = Math.round(h / cell);
      const fills = [BRAND.sky, BRAND.lime, BRAND.pink];
      halfDrop(w, cols, rows, h, (x, y, col, row) => {
        globe(ctx, x, y, cell * 0.3, fills[(((col + row) % 3) + 3) % 3], BRAND.iris900);
        pin(ctx, x + cell * 0.5, y - cell * 0.08, cell * 0.075, BRAND.vermilion, BRAND.iris900);
      });
    },
  },

  waves: {
    ground: ink,
    draw(ctx, w, h) {
      ctx.strokeStyle = BRAND.sky;
      ctx.lineWidth = w * 0.045;
      ctx.lineCap = 'round';
      const rows = 8;
      for (let r = 0; r < rows; r++) {
        const y0 = ((r + 0.5) / rows) * h;
        ctx.beginPath();
        for (let x = -20; x <= w + 20; x += 8) {
          const y = y0 + Math.sin((x / w) * Math.PI * 4) * h * 0.022;
          if (x === -20) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
  },
  dots: {
    ground: BRAND.tonalInk,
    draw(ctx, w, h) {
      const cols = 5;
      const cell = w / cols;
      const sizes = [0.12, 0.22, 0.32];
      ctx.fillStyle = BRAND.lime;
      let i = 0;
      for (let y = 0; y * cell < h; y++) {
        for (let x = 0; x < cols; x++) {
          dot(ctx, x * cell + cell / 2, y * cell + cell / 2, cell * sizes[i++ % 3]);
        }
      }
    },
  },
  stripes: {
    ground: BRAND.ochre,
    draw(ctx, w, h) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 5);
      ctx.fillStyle = paper;
      const band = w * 0.09;
      for (let x = -h * 1.2; x < h * 1.2; x += band * 2.4) ctx.fillRect(x, -h, band, h * 2);
      ctx.restore();
    },
  },
  confetti: {
    ground: BRAND.plum,
    draw(ctx, w, h, random) {
      const colors = [BRAND.lime, BRAND.sky, BRAND.pink, BRAND.vermilion, BRAND.periwinkle];
      const step = w / 9;
      for (let y = 0; y < h + step; y += step) {
        for (let x = 0; x < w + step; x += step) {
          const cx = x + (random() - 0.5) * step * 0.8;
          const cy = y + (random() - 0.5) * step * 0.8;
          const s = step * (0.16 + random() * 0.14);
          ctx.fillStyle = colors[Math.floor(random() * colors.length)];
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(random() * Math.PI);
          const kind = random();
          if (kind < 0.4) ctx.fillRect(-s, -s * 0.35, s * 2, s * 0.7);
          else if (kind < 0.7) dot(ctx, 0, 0, s * 0.6);
          else {
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = s * 0.45;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-s, 0);
            ctx.quadraticCurveTo(-s / 2, -s * 0.8, 0, 0);
            ctx.quadraticCurveTo(s / 2, s * 0.8, s, 0);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    },
  },
  moons: {
    ground: BRAND.moss,
    // Half discs in pairs, curves meeting at the center line, in two columns.
    draw(ctx, w, h) {
      ctx.fillStyle = BRAND.pink;
      const r = w * 0.12;
      const rows = 4;
      for (let row = 0; row < rows; row++) {
        const y = ((row + 0.5) / rows) * h;
        const flip = row % 2 ? Math.PI : 0;
        for (const cx of [w * 0.27, w * 0.73]) {
          ctx.beginPath();
          ctx.arc(cx - r, y, r, -Math.PI / 2 + flip, Math.PI / 2 + flip);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx + r, y, r, Math.PI / 2 + flip, Math.PI * 1.5 + flip);
          ctx.closePath();
          ctx.fill();
        }
      }
    },
  },
  rings: {
    ground: BRAND.periwinkle,
    draw(ctx, w, h) {
      ctx.strokeStyle = BRAND.iris900;
      ctx.lineWidth = w * 0.035;
      for (let r = w * 0.06; r < Math.hypot(w, h) * 0.6; r += w * 0.085) {
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.46, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
  },
};

let grainTile: HTMLCanvasElement | null = null;

// Print grain: a tile of light and dark specks.
function grain(): HTMLCanvasElement {
  if (grainTile) return grainTile;
  grainTile = document.createElement('canvas');
  grainTile.width = grainTile.height = 256;
  const ctx = grainTile.getContext('2d')!;
  const image = ctx.createImageData(256, 256);
  const random = seeded(7);
  for (let i = 0; i < 256 * 256; i++) {
    const n = (random() + random() + random()) / 3 - 0.5;
    const v = n > 0 ? 255 : 0;
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = v;
    image.data[i * 4 + 3] = Math.min(255, Math.abs(n) * 2.6 * 255);
  }
  ctx.putImageData(image, 0, 0);
  return grainTile;
}

/** Lay paper grain over a finished sheet. */
export function addGrain(ctx: Ctx, width: number, height: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = ctx.createPattern(grain(), 'repeat')!;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

const canvases = new Map<string, HTMLCanvasElement>();
const urls = new Map<WrapId, string>();

export function wrapGround(id: WrapId): string {
  return WRAPS[id].ground;
}

/**
 * The wrap drawn at a size, WRAP_WIDTH × WRAP_HEIGHT by default. `density` multiplies how many
 * motifs fit across, so a big sheet keeps its motifs at a gift-wrap scale.
 */
export function wrapCanvas(
  id: WrapId,
  width = WRAP_WIDTH,
  height = WRAP_HEIGHT,
  density = 1,
): HTMLCanvasElement {
  const key = `${id}@${width}x${height}x${density}`;
  const cached = canvases.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const wrap = WRAPS[id];
  ctx.fillStyle = wrap.ground;
  ctx.fillRect(0, 0, width, height);
  wrap.draw(ctx, width, height, seeded(id.length * 131 + id.charCodeAt(0)), density);
  addGrain(ctx, width, height);
  canvases.set(key, canvas);
  return canvas;
}

/** The wrap as a JPEG data URL, for images and exports. */
export function wrapDataUrl(id: WrapId): string {
  let url = urls.get(id);
  if (!url) {
    url = wrapCanvas(id).toDataURL('image/jpeg', 0.9);
    urls.set(id, url);
  }
  return url;
}
