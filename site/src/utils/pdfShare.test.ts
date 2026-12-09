import { describe, expect, it, vi } from 'vitest';
import { buildShareText } from '@utils/linkedinShareLink';
import { sharePdfToLinkedIn } from './pdfShare';

const pdf = new File(['x'], 'wrapped_2026.pdf', { type: 'application/pdf' });
const shareInfo = { impressions: '1', membersReached: '1', year: 2026 };
const deps = (overrides = {}) => ({
  download: vi.fn(),
  canShare: () => true,
  share: vi.fn().mockResolvedValue('shared'),
  open: vi.fn().mockResolvedValue(true),
  ...overrides,
});

describe('sharePdfToLinkedIn', () => {
  it('downloads the PDF, then shares the post text', async () => {
    const d = deps();

    const result = await sharePdfToLinkedIn(pdf, shareInfo, {}, d);

    expect(d.download).toHaveBeenCalledOnce();
    expect(d.download).toHaveBeenCalledWith(pdf);
    expect(d.share).toHaveBeenCalledWith(buildShareText(shareInfo));
    expect(d.download.mock.invocationCallOrder[0]).toBeLessThan(
      d.share.mock.invocationCallOrder[0],
    );
    expect(d.open).not.toHaveBeenCalled();
    expect(result).toEqual({ kind: 'share', result: 'shared' });
  });

  it('calls share in the same tick as the call', () => {
    const d = deps();
    void sharePdfToLinkedIn(pdf, shareInfo, {}, d);
    expect(d.share).toHaveBeenCalledOnce();
  });

  it('does not download with skipDownload', async () => {
    const d = deps();
    await sharePdfToLinkedIn(pdf, shareInfo, { skipDownload: true }, d);
    expect(d.download).not.toHaveBeenCalled();
    expect(d.share).toHaveBeenCalledOnce();
  });

  it('opens the LinkedIn link when the browser cannot share', async () => {
    const d = deps({ canShare: () => false, open: vi.fn().mockResolvedValue(false) });

    const result = await sharePdfToLinkedIn(pdf, shareInfo, {}, d);

    expect(d.download).toHaveBeenCalledOnce();
    expect(d.share).not.toHaveBeenCalled();
    expect(d.open).toHaveBeenCalledWith(shareInfo);
    expect(result).toEqual({ kind: 'link', copied: false });
  });
});
