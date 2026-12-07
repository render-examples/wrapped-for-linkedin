/**
 * What a card is printed with: a wrap, or the calendar of the user's year.
 */

import { calendarCanvas, type CalendarSpec } from '@/wraps/calendar';
import { wrapCanvas, WRAP_HEIGHT, WRAP_WIDTH, type WrapId } from '@/wraps/patterns';

export type Print = { wrap: WrapId } | { calendar: CalendarSpec };

export function printCanvas(
  print: Print,
  width = WRAP_WIDTH,
  height = WRAP_HEIGHT,
): HTMLCanvasElement {
  return 'wrap' in print
    ? wrapCanvas(print.wrap, width, height)
    : calendarCanvas(print.calendar, width, height);
}

// Keyed by canvas, so a calendar drawn again after its font loads gets a new URL.
const urls = new WeakMap<HTMLCanvasElement, string>();

/** The print as a JPEG data URL, for images and exports. */
export function printDataUrl(print: Print, width = WRAP_WIDTH, height = WRAP_HEIGHT): string {
  const canvas = printCanvas(print, width, height);
  let url = urls.get(canvas);
  if (!url) {
    url = canvas.toDataURL('image/jpeg', 0.9);
    urls.set(canvas, url);
  }
  return url;
}
