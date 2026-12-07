/**
 * Export story cards as PNG images with html-to-image.
 *
 * Each card is cloned into a fixed-size off-screen container, so the PNG is
 * 1080 × 1350 on every device. The clone gets the `story-card-export` class,
 * which the stylesheet uses for export-only layout.
 */

import { toPng } from 'html-to-image';
import hashSum from 'hash-sum';
import { imageCache } from '@exports/imageCache';

export const EXPORT_WIDTH = 1080;
export const EXPORT_HEIGHT = 1350;

// The clone is laid out at this CSS size and scaled up to EXPORT_WIDTH × EXPORT_HEIGHT.
const EXPORT_CSS_WIDTH = 432;
const EXPORT_CSS_HEIGHT = (EXPORT_CSS_WIDTH * EXPORT_HEIGHT) / EXPORT_WIDTH;
const EXPORT_PIXEL_RATIO = EXPORT_WIDTH / EXPORT_CSS_WIDTH;
const EXPORT_ZINDEX = 999999;

// Elements that only make sense on screen.
const SCREEN_ONLY_SELECTORS = ['.share-button-wrapper', '.card-logo'].join(', ');

// Each card has its own ground. Fall back to the page background from the `--bg` token.
function getBackgroundColor(element: HTMLElement): string {
  const style = getComputedStyle(element);
  const ground = style.backgroundColor;
  return ground && ground !== 'rgba(0, 0, 0, 0)' ? ground : style.getPropertyValue('--bg').trim();
}

// Remove screen-only elements and mark the clone for export-only layout.
function prepareCloneContent(clone: HTMLElement): void {
  clone.querySelectorAll(SCREEN_ONLY_SELECTORS).forEach((el) => el.remove());

  clone.classList.remove('previous');
  clone.classList.add('active', 'story-card-export');
}

/**
 * html-to-image does not render gradient text (`background-clip: text`)
 * correctly. Replace it with solid text in the element's own color.
 * Call this after the clone is in the DOM, so computed styles are available.
 */
function flattenGradientText(clone: HTMLElement): void {
  const elements = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>('*'))];
  for (const el of elements) {
    const style = getComputedStyle(el);
    const clip = style.getPropertyValue('-webkit-background-clip') || style.backgroundClip;
    if (clip !== 'text') {
      continue;
    }
    el.style.setProperty('background', 'none', 'important');
    el.style.setProperty('-webkit-background-clip', 'border-box', 'important');
    el.style.setProperty('background-clip', 'border-box', 'important');
    el.style.setProperty('-webkit-text-fill-color', 'currentColor', 'important');
  }
}

function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'));
  return Promise.all(
    images.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          }),
    ),
  ).then(() => undefined);
}

function getCacheKey(element: HTMLElement): string {
  return `card-${hashSum(element.innerHTML)}`;
}

// Lay out the clone at the export size in a hidden container on the page.
// html-to-image needs the clone in the DOM to read computed styles.
function mountOffscreen(clone: HTMLElement): HTMLElement {
  Object.assign(clone.style, {
    position: 'relative',
    inset: 'auto',
    width: `${EXPORT_CSS_WIDTH}px`,
    height: `${EXPORT_CSS_HEIGHT}px`,
    margin: '0',
    opacity: '1',
    transform: 'none',
    transition: 'none',
    visibility: 'visible',
    borderRadius: '0',
    overflow: 'hidden',
  });

  const container = document.createElement('div');
  Object.assign(container.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    width: `${EXPORT_CSS_WIDTH}px`,
    height: `${EXPORT_CSS_HEIGHT}px`,
    zIndex: String(EXPORT_ZINDEX),
    pointerEvents: 'none',
    opacity: '0',
  });

  container.appendChild(clone);
  document.body.appendChild(container);
  return container;
}

/**
 * Export a single card as a 1080 × 1350 PNG.
 * Results are cached by card content.
 * @returns A data URL of the PNG.
 */
export async function exportCardAsImage(element: HTMLElement): Promise<string> {
  try {
    const cacheKey = getCacheKey(element);
    const cached = imageCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const clone = element.cloneNode(true) as HTMLElement;
    prepareCloneContent(clone);
    const container = mountOffscreen(clone);

    try {
      flattenGradientText(clone);
      await waitForImages(clone);

      const dataUrl = await toPng(clone, {
        cacheBust: true,
        pixelRatio: EXPORT_PIXEL_RATIO,
        width: EXPORT_CSS_WIDTH,
        height: EXPORT_CSS_HEIGHT,
        backgroundColor: getBackgroundColor(clone),
      });

      imageCache.set(cacheKey, dataUrl);
      return dataUrl;
    } finally {
      container.remove();
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Failed to export card as image: ${errorMessage}`);
  }
}
