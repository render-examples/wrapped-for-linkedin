/**
 * Render all cards as PNG files for one share.
 */

import { exportCardsAsImagesBatch } from '@exports/batchImageExporter';
import { dataUrlToFile } from '@utils/webShare';

/**
 * Render the cards as PNG files in card order, named wrapped_<year>_01.png, wrapped_<year>_02.png, and so on.
 * Throw if any card fails, so a share never has fewer cards.
 */
export async function renderCardFiles(cardElements: HTMLElement[], year: number): Promise<File[]> {
  const dataUrls = await exportCardsAsImagesBatch(cardElements);
  return Promise.all(
    dataUrls.map((dataUrl, index) =>
      dataUrlToFile(dataUrl, `wrapped_${year}_${String(index + 1).padStart(2, '0')}.png`),
    ),
  );
}
