# Export system

The export system turns story cards into PNG images and a multi-page PDF. The browser renders the files.

## Files

| File                    | Purpose                                                                       |
| ----------------------- | ----------------------------------------------------------------------------- |
| `imageExport.ts`        | Exports one card as a PNG with html-to-image.                                 |
| `imageCache.ts`         | Keeps recent PNGs in memory, so an unchanged card is not rendered again.      |
| `batchImageExporter.ts` | Exports several cards in parallel batches.                                    |
| `pdfExport.ts`          | Puts the PNGs into a PDF, one card per page.                                  |
| `cardFiles.ts`          | Renders all cards as PNG files, named in card order, for one share on phones. |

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

On phones, `deliverFiles` in `utils/webShare.ts` returns a prompt mode. `ios` shows `IosSharePrompt.tsx`, and `phone` shows `AndroidSharePrompt.tsx`. "Android" means every touch device that `isIOS()` does not match. `navigator.share()` works only during a tap or a short time after it, so `ShareButton.tsx` renders the files when the share menu opens. It renders the PNG for the current card first. Then `renderCardFiles` in `cardFiles.ts` renders every card as a PNG. It renders them once while the stories are open.

On touch devices, **All cards** shares all cards as PNG photos in one share. Phones do not build a PDF. The files are named `wrapped_<year>_01.png`, `wrapped_<year>_02.png`, and so on, in card order. If one card fails to render, the share does not start and the error message shows.

### Android, PNG

When the user taps **This card** and the file is ready, the share sheet opens at once with the image and the post text, and the page copies the text. No prompt opens. The user taps LinkedIn, and the LinkedIn app opens a new post with the image. The app ignores the text from the share sheet, so the user pastes the copied text.

When the browser cannot share the file, the image downloads and the download instructions show.

When the file is not ready, or the share fails, the **Your card is ready** prompt opens. **Share to LinkedIn** opens the share sheet and closes the prompt. **Download instead**, or a failed share, downloads the image and shows the download instructions.

### Android, all cards

When the user taps **All cards** and the files are ready, the share sheet opens at once with every card, and the page copies the post text. The share has no text, because the LinkedIn Android app drops the text from a share with files. The user taps LinkedIn, and the app opens a new post with every card attached. Then the user pastes the text.

When the files are not ready, a spinner shows until they are, and then the **Your cards are ready** prompt opens. The prompt also opens when the share fails. Its **Share to LinkedIn** button opens the share sheet again and shows whether the text was copied. **Download instead**, or a failed share, downloads every PNG and shows the download instructions.

When the browser cannot share all the files, every PNG downloads, and the download instructions tell the user to attach the cards in order. A browser can ask the user to allow several downloads from one tap, so the instructions tell the user to allow them.

### iPhone, PNG

**This card** passes the PNG and a caption to `navigator.share`. The caption omits the Wrapped website URL to avoid creating a competing link preview. The site copies the same caption to the clipboard. The user chooses **LinkedIn**, checks that the photo is attached, and pastes only if the draft text is empty. If copying fails, the prompt shows the caption for manual copying.

Sharing text with an image can hide the iOS **Save Image** action. The site’s **Save Image** menu item opens the sheet with just the PNG so the user can save it to Photos. Both menu items open the sheet immediately when the image is ready. If rendering finishes after the menu tap, the prompt offers a fresh tap for the chosen action. A failed direct share can be retried from the prompt. [iPhone sharing rationale and device check](./iphone-linkedin-sharing.md)

### iPhone, all cards

The **Share your cards** prompt opens first. **Share to LinkedIn** copies the post text and opens the share sheet with every card. The images travel together without text so iOS can offer **Save Images**. The user picks LinkedIn and pastes the text. If LinkedIn is not in the share sheet, the user taps **Save Images** and adds the photos in LinkedIn. If the share fails, every PNG downloads and the download instructions show.

### Copy Failure

If the copy fails, the iPhone prompts and the Android all-cards prompt show the post text in a box the user can copy from. The Android PNG prompt closes after the share, so it does not show the box. Phone browsers allow `window.open` and clipboard writes only during a tap, so the page cannot copy or open LinkedIn when the export finishes.

On Android, the share menu tells the user the post text is copied. On iPhone, the menu explains how to choose LinkedIn or save the image. In the LinkedIn app browser, the note tells the user to open the page in their browser, because that browser can lack the share sheet and can fail to save files.

Desktops do not render ahead. They download a PNG of one card or a PDF of all cards.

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

On phones, `ShareButton` shows "We could not create your cards. Try again." when the cards for one share fail to render. It logs the original error.

## Dependencies

- `html-to-image` renders the card to a PNG.
- `jspdf` builds the PDF.
- `hash-sum` makes the cache keys.
