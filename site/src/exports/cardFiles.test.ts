import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exportCardsAsImagesBatch } from '@exports/batchImageExporter';
import { renderCardFiles } from '@exports/cardFiles';

vi.mock('@exports/batchImageExporter', () => ({ exportCardsAsImagesBatch: vi.fn() }));

const pngDataUrl = 'data:image/png;base64,iVBORw0KGgo=';
const elements = [1, 2, 3].map(() => ({}) as HTMLElement);

describe('renderCardFiles', () => {
  beforeEach(() => {
    vi.mocked(exportCardsAsImagesBatch).mockReset();
  });

  it('names the files in card order', async () => {
    vi.mocked(exportCardsAsImagesBatch).mockResolvedValue([pngDataUrl, pngDataUrl, pngDataUrl]);
    const files = await renderCardFiles(elements, 2026);
    expect(files.map((file) => file.name)).toEqual([
      'wrapped_2026_01.png',
      'wrapped_2026_02.png',
      'wrapped_2026_03.png',
    ]);
    expect(files.every((file) => file.type === 'image/png')).toBe(true);
    expect(exportCardsAsImagesBatch).toHaveBeenCalledWith(elements);
  });

  it('throws when a card fails to render', async () => {
    const error = new Error('render failed');
    vi.mocked(exportCardsAsImagesBatch).mockRejectedValue(error);
    await expect(renderCardFiles(elements, 2026)).rejects.toBe(error);
  });
});
