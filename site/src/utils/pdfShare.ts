/**
 * Share the PDF of all cards on Android.
 */

import type { ShareInfo } from '@/types/wrappedStories';
import { buildShareText, openLinkedInShare } from '@utils/linkedinShareLink';
import { downloadFile, shareText, type ShareResult } from '@utils/webShare';

export type PdfShareResult =
  | { kind: 'share'; result: ShareResult }
  | { kind: 'link'; copied: boolean };

interface PdfShareDeps {
  download: (file: File) => void;
  canShare: () => boolean;
  share: (text: string) => Promise<ShareResult>;
  open: (input: ShareInfo) => Promise<boolean>;
}

// Do not use navigator.canShare({ text }). Some browsers return false for text-only data even when share works.
const defaultDeps: PdfShareDeps = {
  download: downloadFile,
  canShare: () => typeof navigator.share === 'function',
  share: (text) => shareText(text),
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
    return { kind: 'share', result: await deps.share(buildShareText(shareInfo)) };
  }
  return { kind: 'link', copied: await deps.open(shareInfo) };
}
