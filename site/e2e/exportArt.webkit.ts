/// <reference lib="dom" />
// Check in WebKit that exported PNGs have the card art. Safari can drop it.
// Run with `npm run test:webkit`. Install the browser once with `npx playwright install webkit`.
import { webkit } from 'playwright';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(root, 'fixtures', 'all-badges.xlsx');
// A band with art has hundreds of colors. A band without it has one or two.
const MIN_ART_COLORS = 50;

const server = await createServer({ root, logLevel: 'error', server: { port: 0 } });
await server.listen();
const browser = await webkit.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(server.resolvedUrls!.local[0]);
  await page.setInputFiles('input[type=file]', fixture);
  await page.waitForSelector('.story-card .card-art-image');

  // Export every card with art in one batch, as the PDF does, and count the colors in each art band.
  const counts = await page.evaluate(async () => {
    // Vite serves the module. TypeScript cannot resolve the URL, so the type is given here.
    const exporter = '/src/exports/batchImageExporter.ts';
    const { exportCardsAsImagesBatch } = (await import(exporter)) as {
      exportCardsAsImagesBatch: (cards: HTMLElement[]) => Promise<string[]>;
    };
    const cards = Array.from(document.querySelectorAll<HTMLElement>('.story-card')).filter((card) =>
      card.querySelector('.card-art-image'),
    );
    const urls = await exportCardsAsImagesBatch(cards);
    return Promise.all(
      urls.map(async (url, i) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        const art = cards[i].querySelector('.card-art')!.getBoundingClientRect();
        const card = cards[i].getBoundingClientRect();
        const scale = image.width / card.width;
        const pixels = context.getImageData(
          0,
          Math.round((art.top - card.top) * scale),
          image.width,
          Math.round(art.height * scale),
        ).data;
        const colors = new Set<string>();
        for (let p = 0; p < pixels.length; p += 4 * 97) {
          colors.add(`${pixels[p]},${pixels[p + 1]},${pixels[p + 2]}`);
        }
        return colors.size;
      }),
    );
  });

  const missing = counts.filter((count) => count < MIN_ART_COLORS).length;
  console.log(`Art colors per card: ${counts.join(', ')}`);
  if (counts.length === 0 || missing > 0) {
    console.error(`FAIL: ${missing} of ${counts.length} cards have no art.`);
    process.exitCode = 1;
  } else {
    console.log(`PASS: all ${counts.length} cards have art.`);
  }
} finally {
  await browser.close();
  await server.close();
}
