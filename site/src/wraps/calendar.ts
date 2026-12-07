/**
 * A wrap printed with the user's year: one tile per month, filled from the bottom to its value,
 * with the best month all vermilion under a celebrate reaction. Portrait sheets lay the months
 * out 3 × 4 and wide ones 6 × 2.
 */

import { BRAND, mixHex } from '@/art/palette';
import { drawGlyph, REACTION_COLORS } from '@/wraps/glyphs';
import { addGrain, WRAP_HEIGHT, WRAP_WIDTH } from '@/wraps/patterns';

export interface CalendarMonth {
  // For example "Mar".
  label: string;
  value: number;
  // The value as shown, for example "1.6K".
  display: string;
}

export interface CalendarSpec {
  months: CalendarMonth[];
  // Index of the best month.
  best: number;
}

const GROUND = BRAND.plum;
const LOW = mixHex(BRAND.plum, BRAND.paper, 0.14);
const FONT = '"PP Neue Montreal", "Helvetica Neue", Arial, sans-serif';

// The weights the calendar draws with.
const FACES = [`500 16px ${FONT}`, `400 16px ${FONT}`];

export function isCalendarFontLoaded(): boolean {
  return FACES.every((face) => document.fonts.check(face));
}

/** Load the calendar's web font. Draw the calendar again after this resolves. */
export async function loadCalendarFont(): Promise<void> {
  await Promise.all(FACES.map((face) => document.fonts.load(face)));
}

const canvases = new Map<string, HTMLCanvasElement>();

export function calendarCanvas(
  spec: CalendarSpec,
  width = WRAP_WIDTH,
  height = WRAP_HEIGHT,
): HTMLCanvasElement {
  const key = `${JSON.stringify(spec)}@${width}x${height}`;
  const cached = canvases.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, width, height);

  const wide = width > height;
  const cols = wide ? 6 : 3;
  const rows = Math.ceil(spec.months.length / cols);
  const short = Math.min(width, height);
  const margin = short * 0.07;
  const gap = short * 0.03;
  const tileW = (width - margin * 2 - gap * (cols - 1)) / cols;
  const tileH = (height - margin * 2 - gap * (rows - 1)) / rows;
  const max = Math.max(1, ...spec.months.map((month) => month.value));
  const labelSize = Math.min(tileW, tileH) * 0.2;
  const valueSize = labelSize * 0.62;
  const labelFont = `500 ${labelSize}px ${FONT}`;
  const pad = labelSize * 0.7;

  spec.months.forEach((month, i) => {
    const x = margin + (i % cols) * (tileW + gap);
    const y = margin + Math.floor(i / cols) * (tileH + gap);
    const best = i === spec.best;
    const level = best ? tileH : (month.value / max) * tileH;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, tileW, tileH, short * 0.03);
    ctx.fillStyle = LOW;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = best ? BRAND.vermilion : BRAND.pink;
    ctx.fillRect(x, y + tileH - level, tileW, level);
    ctx.restore();

    if (best) {
      const size = Math.min(tileW, tileH) * 0.62;
      drawGlyph(
        ctx,
        'celebrate',
        x + tileW - size * 0.5,
        y + tileH - size * 0.48,
        size,
        REACTION_COLORS.celebrate,
        { angle: -0.12 },
      );
    }

    // Type takes the color for whichever side of the fill its middle is on.
    const onFill = (middle: number) => tileH - level < middle;
    ctx.textBaseline = 'top';
    ctx.font = labelFont;
    ctx.fillStyle = onFill(pad + labelSize * 0.4) ? BRAND.plum : BRAND.paper;
    ctx.fillText(month.label, x + pad, y + pad);
    ctx.font = `400 ${valueSize}px ${FONT}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = onFill(tileH - pad - valueSize * 0.4) ? BRAND.plum : BRAND.paper;
    ctx.fillText(month.display, x + pad, y + tileH - pad);
  });

  addGrain(ctx, width, height);
  // Before the web font loads, the canvas uses a fallback face. Draw again next time.
  if (isCalendarFontLoaded()) canvases.set(key, canvas);
  return canvas;
}
