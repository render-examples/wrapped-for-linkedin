/// <reference lib="dom" />
/// <reference lib="es2024.promise" />
// Check the app's iPhone share flow with Google Chrome and a mock system share sheet.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';
import { createServer } from 'vite';

type ShareAttempt = {
  keys: string[];
  text?: string;
  files: { name: string; type: string; size: number }[];
};
declare global {
  interface Window {
    shareTest: {
      attempts: ShareAttempt[];
      captions: string[];
    };
  }
}

const root = fileURLToPath(new URL('../', import.meta.url));
const fixture = fileURLToPath(new URL('../fixtures/all-badges.xlsx', import.meta.url));
const server = await createServer({ root, logLevel: 'error', server: { port: 0 } });
await server.listen();
try {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage(devices['iPhone 13']);
    const origin = new URL(server.resolvedUrls!.local[0]).origin;
    await page.route(/^https?:\/\//, (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
    );
    await page.addInitScript(() => {
      window.shareTest = { attempts: [], captions: [] };
      Object.defineProperties(navigator, {
        canShare: { value: (data: ShareData) => Boolean(data.files?.length) },
        share: {
          value: async (data: ShareData) => {
            window.shareTest.attempts.push({
              keys: Object.keys(data).sort(),
              text: data.text,
              files: (data.files ?? []).map(({ name, type, size }) => ({ name, type, size })),
            });
          },
        },
        clipboard: {
          value: {
            writeText: async (text: string) => window.shareTest.captions.push(text),
          },
        },
      });
    });
    await page.goto(origin);
    await page.setInputFiles('input[type=file]', fixture);
    const share = page.getByRole('button', { name: 'Share', exact: true });
    const currentCard = page.getByRole('menuitem', { name: /This card/i });
    const prompt = page.getByRole('dialog', { name: 'Share your card', exact: true });
    const shareToLinkedIn = prompt.getByRole('button', { name: 'Share to LinkedIn' });

    // Delay the real renderer's logo request so the first tap arrives before the PNG is ready.
    const gate = Promise.withResolvers<void>();
    await page.route(/\/images\/render\/render-logo-[^/]+\.svg\?/, async (route) => {
      await gate.promise;
      await route.continue();
    });
    await share.tap();
    await currentCard.tap();
    await page.getByRole('button', { name: /Exporting/ }).waitFor();
    gate.resolve();
    await shareToLinkedIn.waitFor();
    assert.match(await prompt.innerText(), /(?:choose|pick) LinkedIn/i);
    assert.match(await prompt.innerText(), /Save Image/i);
    assert.equal(await page.evaluate(() => window.shareTest.attempts.length), 0);
    await shareToLinkedIn.tap();
    await prompt.getByRole('button', { name: 'Close share prompt' }).tap();

    // Once the PNG is ready, tapping the card opens the share sheet directly.
    await share.tap();
    const menuNote = await page.getByRole('menu').getByRole('note').innerText();
    assert.match(menuNote, /(?:choose|pick) LinkedIn/i);
    assert.match(menuNote, /Save Image/i);
    await currentCard.tap();
    await page.waitForFunction(() => window.shareTest.attempts.length === 2);
    assert.equal(await prompt.isVisible(), false);
    const { attempts, captions } = await page.evaluate(() => window.shareTest);
    assert.equal(captions.length, 2);
    assert.match(captions[0], /#WrappedForLinkedIn/);
    assert.doesNotMatch(captions[0], /https?:\/\/|www\.|wrappedforlinkedin\.onrender\.com/i);
    assert.equal(captions[1], captions[0]);
    for (const [index, { keys, text, files }] of attempts.entries()) {
      assert.deepEqual(keys, ['files', 'text']);
      assert.equal(text, captions[index]);
      assert.equal(files.length, 1);
      assert.match(files[0].name, /^wrapped-for-linkedin-.+\.png$/);
      assert.equal(files[0].type, 'image/png');
      assert.ok(files[0].size > 0);
    }

    // The separate Save Image action opens a file-only sheet for the same card.
    await share.tap();
    await page.getByRole('menuitem', { name: /Save Image/i }).tap();
    await page.waitForFunction(() => window.shareTest.attempts.length === 3);
    const saved = await page.evaluate(() => window.shareTest.attempts[2]);
    assert.deepEqual(saved.keys, ['files']);
    assert.deepEqual(saved.files, attempts[0].files);
    console.log('PASS: iPhone shared the PNG with its URL-free caption and saved the image alone.');
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
