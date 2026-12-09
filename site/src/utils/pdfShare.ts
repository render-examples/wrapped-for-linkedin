/**
 * Share the PDF of all cards on Android.
 */

import type { ShareInfo } from '@/types/wrappedStories';
import { buildShareText, openLinkedInShare } from '@utils/linkedinShareLink';
import { canShareText, downloadFile, shareText, type TextShareOutcome } from '@utils/webShare';

export type PdfShareResult =
  ({ kind: 'share' } & TextShareOutcome) | { kind: 'link'; copied: boolean };

export interface PdfShareDeps {
  download: (file: File) => void;
  canShare: () => boolean;
  share: (text: string) => Promise<TextShareOutcome>;
  open: (input: ShareInfo) => Promise<boolean>;
}

const defaultDeps: PdfShareDeps = {
  download: downloadFile,
  canShare: canShareText,
  share: shareText,
  open: openLinkedInShare,
};

/**
 * Download the PDF and open the share sheet with the post text, so the user can pick LinkedIn.
 * Skip the download when the PDF is already downloaded. Open the LinkedIn link when the browser cannot share.
 * Call this directly from a tap handler. The browser blocks the download, the share, and the new tab after an await.
 */
export async function sharePdfToLinkedIn(
  file: File,
  shareInfo: ShareInfo,
  { skipDownload = false }: { skipDownload?: boolean } = {},
  deps: PdfShareDeps = defaultDeps,
): Promise<PdfShareResult> {
  if (!skipDownload) {
    deps.download(file);
  }
  if (deps.canShare()) {
    return { kind: 'share', ...(await deps.share(buildShareText(shareInfo))) };
  }
  return { kind: 'link', copied: await deps.open(shareInfo) };
}
