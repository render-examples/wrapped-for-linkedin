import { describe, expect, it, vi } from 'vitest';
import { downloadFile } from '@utils/webShare';
import { openLinkedInShare } from '@utils/linkedinShareLink';
import { sharePdfToLinkedIn } from './pdfShare';

vi.mock('@utils/webShare', () => ({ downloadFile: vi.fn() }));
vi.mock('@utils/linkedinShareLink', () => ({
  openLinkedInShare: vi.fn().mockResolvedValue(true),
}));

const pdf = new File(['x'], 'wrapped_2026.pdf', { type: 'application/pdf' });
const shareInfo = { impressions: '1', membersReached: '1', year: 2026 };

describe('sharePdfToLinkedIn', () => {
  it('downloads the PDF, then opens LinkedIn, once each', async () => {
    const copied = await sharePdfToLinkedIn(pdf, shareInfo);

    expect(downloadFile).toHaveBeenCalledOnce();
    expect(downloadFile).toHaveBeenCalledWith(pdf);
    expect(openLinkedInShare).toHaveBeenCalledOnce();
    expect(openLinkedInShare).toHaveBeenCalledWith(shareInfo);
    expect(vi.mocked(downloadFile).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(openLinkedInShare).mock.invocationCallOrder[0],
    );
    expect(copied).toBe(true);
  });
});
