import { describe, expect, it, vi } from 'vitest';
import { sharePdfToLinkedIn } from './pdfShare';

const pdf = new File(['x'], 'wrapped_2026.pdf', { type: 'application/pdf' });
const shareInfo = { impressions: '1', membersReached: '1', year: 2026 };

describe('sharePdfToLinkedIn', () => {
  it('downloads the PDF, then opens LinkedIn, once each', async () => {
    const download = vi.fn();
    const open = vi.fn().mockResolvedValue(true);

    const copied = await sharePdfToLinkedIn(pdf, shareInfo, { download, open });

    expect(download).toHaveBeenCalledOnce();
    expect(download).toHaveBeenCalledWith(pdf);
    expect(open).toHaveBeenCalledOnce();
    expect(open).toHaveBeenCalledWith(shareInfo);
    expect(download.mock.invocationCallOrder[0]).toBeLessThan(open.mock.invocationCallOrder[0]);
    expect(copied).toBe(true);
  });

  it('returns false when the copy fails', async () => {
    const copied = await sharePdfToLinkedIn(pdf, shareInfo, {
      download: vi.fn(),
      open: vi.fn().mockResolvedValue(false),
    });

    expect(copied).toBe(false);
  });
});
