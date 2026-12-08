# Export system

The export system turns story cards into PNG images and a multi-page PDF. The browser renders the files.

## Files

| File                    | Purpose                                                                  |
| ----------------------- | ------------------------------------------------------------------------ |
| `imageExport.ts`        | Exports one card as a PNG with html-to-image.                            |
| `imageCache.ts`         | Keeps recent PNGs in memory, so an unchanged card is not rendered again. |
| `batchImageExporter.ts` | Exports several cards in parallel batches.                               |
| `pdfExport.ts`          | Puts the PNGs into a PDF, one card per page.                             |

## Single card: `imageExport.ts`

`exportCardAsImage(element)` returns a PNG data URL. The elements come from the hidden deck of share cards in `WrappedStoriesContainer.tsx`, so the export doesn't depend on what the story stage shows.

The PNG is 1080 × 1350 on every device. The function lays out a clone of the card at 432 × 540 CSS pixels and renders it at a pixel ratio of 2.5. The clone gets the `story-card-export` class, which the stylesheet uses for export-only layout.

The function does these steps:

1. Check the cache. The cache key uses a hash of the card HTML.
2. Clone the card.
3. Add the clone to a hidden container on the page. Each card's print is an image, a wrap or the best month calendar, so the clone keeps it as is.
4. Wait for images to load, then render the PNG.
5. Store the PNG in the cache and remove the container.

The PNG background is the card's own ground color. The `story-card-export` class turns off the card's entrance animations, so the PNG is the finished frame.

## Cache: `imageCache.ts`

`imageCache` is a least recently used (LRU) cache. It holds at most 12 images and 15 MB. When it goes over a limit, it removes the least recently used entries first.

## Batch export: `batchImageExporter.ts`

`exportCardsAsImagesBatch(cards)` returns the PNG data URLs in the same order as the cards.

The function exports 8 cards at a time. If any card fails, the function throws one error with the failure count and the first error message.

## PDF export: `pdfExport.ts`

`buildCardsPDF(cards)` renders the cards with the batch exporter and returns the PDF as a `Blob`. It does not download the file. The caller saves or shares it.

Each page is 216 mm wide and has the same aspect ratio as the card, so the card fills the page with no margin. The function loads jsPDF only when the user exports a PDF.

## Sharing on phones

`navigator.share()` works only during a tap or a short time after it. A PNG export can take longer than that, so `ShareButton.tsx` renders the PNG for the current card when the share menu opens on a phone. When the user taps **PNG** and the file is ready, the share sheet opens at once. When the file is not ready, the user sees the **Your card is ready** prompt and taps again to share.

On phones, the PDF does not use the share sheet, because the LinkedIn app does not take a PDF from it. When the PDF is ready, `PdfSharePrompt.tsx` shows the **Your cards are ready** prompt. Its **Share to LinkedIn** button calls `sharePdfToLinkedIn` in `utils/pdfShare.ts`, which downloads the PDF, copies the post text, and opens LinkedIn from the same tap. iOS Safari can block a download that does not come from a tap, so the download waits for the tap.

On touch devices, the share menu has a note that says the post text is copied. In the LinkedIn app browser, the note tells the user to open the page in their browser, because that browser can lack the share sheet and can fail to save files.

Desktops do not render ahead. They download the file.

## Examples

```typescript
import { exportCardAsImage } from '@exports/imageExport';
import { buildCardsPDF } from '@exports/pdfExport';

const dataUrl = await exportCardAsImage(cardElement);

const pdf = await buildCardsPDF(cardElements);
```

## Errors

Each export function throws an `Error` with a message that names the failed step:

- `Failed to export card as image: ...` for a single card.
- `Batch image export failed: ...` when one or more cards in a batch fail.
- `PDF export failed: ...` when the PDF step fails.
- `No cards provided for ...` when the card list is empty.

## Dependencies

- `html-to-image` renders the card to a PNG.
- `jspdf` builds the PDF.
- `hash-sum` makes the cache keys.
