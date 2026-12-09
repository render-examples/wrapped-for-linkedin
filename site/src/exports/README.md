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
4. Wait for images to load, then render the PNG. On WebKit, render it twice and keep the second PNG.
5. Store the PNG in the cache and remove the container.

WebKit is Safari and every browser on iPhone. It can draw the card before it decodes the art image, so the first PNG can have no art. `npm run test:webkit` exports the cards in WebKit with Playwright and fails when a card has no art. Install the browser once with `npx playwright install webkit`.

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

On phones, `deliverFile` in `utils/webShare.ts` returns a prompt mode. `ios` shows `IosSharePrompt.tsx`, and `phone` shows `AndroidSharePrompt.tsx`. "Android" means every touch device that `isIOS()` does not match. `navigator.share()` works only during a tap or a short time after it, so `ShareButton.tsx` renders the PNG for the current card when the share menu opens.

### Android, PNG

When the user taps **PNG** and the file is ready, the share sheet opens at once with the image and the post text, and the page copies the text. No prompt opens. The user taps LinkedIn, and the LinkedIn app opens a new post with the image. The app ignores the text from the share sheet, so the user pastes the copied text.

When the file is not ready, or the share fails, the **Your card is ready** prompt opens. **Share to LinkedIn** opens the share sheet and closes the prompt. **Download instead**, or a failed share, downloads the image and shows the download instructions.

### Android, PDF

`deliverFile` does not download the PDF. The **Your cards are ready** prompt opens, and its **Share to LinkedIn** button calls `sharePdfToLinkedIn` in `utils/pdfShare.ts`. One tap downloads the PDF and opens the share sheet with only the post text. The page also copies the text. The user taps LinkedIn, and the LinkedIn app opens a new post with the text in it. Then the user attaches the PDF with **Document** and picks it from **Recent files**.

The LinkedIn Android app fills in a new post from a share with text only, but it drops the text from a share that also has a file. For this reason the share does not include the PDF. A second tap shares the text again but does not download the PDF again.

If the share fails, the prompt shows an **Open LinkedIn** button. It copies the text and opens LinkedIn from a new tap. If the browser has no share sheet, **Share to LinkedIn** copies the text and opens LinkedIn.

### iPhone, PNG

`deliverFile` returns `ios` for every file and does not download it. The prompt opens first. **Save photo** opens the share sheet, and the user taps **Save Image**. A downloaded PNG goes to Files, and the LinkedIn photo picker does not show Files.

### iPhone, PDF

**Save PDF** opens the share sheet with only the PDF, and the user taps **Save to Files**. The share has no post text, because iOS can then hide **Save to Files** or save a text file. Safari's PDF viewer on iPhone has no share icon, so the page opens the PDF in a new tab only when the share is not possible.

The iPhone prompt shows three steps in order: the save step and its button, the **Open LinkedIn** step and its button, and the attach step. **Open LinkedIn** copies the post text and opens LinkedIn. The LinkedIn app ignores the text in the link and can open to the feed, so the last step tells the user to start a post and paste the text.

### Copy Failure

If the copy fails, the iPhone prompt shows the post text in a box the user can copy from. The Android PDF prompt shows the box only after **Open LinkedIn** or when the browser has no share sheet. The Android PNG prompt and the PDF text share do not, because `shareFile` and `shareText` do not report the copy result. Phone browsers allow `window.open` and clipboard writes only during a tap, so the page cannot copy or open LinkedIn when the export finishes.

On Android, the share menu has a note that says the post text is copied. On iPhone, the note says that sharing works best on a computer or an Android phone. In the LinkedIn app browser, the note tells the user to open the page in their browser, because that browser can lack the share sheet and can fail to save files.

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
