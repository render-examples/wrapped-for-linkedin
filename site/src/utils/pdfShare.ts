/**
 * Share the PDF of all cards on a phone.
 */

import type { ShareInfo } from '@/types/wrappedStories';
import { openLinkedInShare } from '@utils/linkedinShareLink';
import { downloadFile } from '@utils/webShare';

/**
 * Download the PDF, copy the post text, and open LinkedIn. Return true when the post text was copied.
 * The LinkedIn app does not take a PDF from the share sheet, so the user attaches the downloaded file.
 * Call this directly from a tap handler. Safari blocks the download, the copy, and the new tab after an await.
 */
export function sharePdfToLinkedIn(file: File, shareInfo: ShareInfo): Promise<boolean> {
  downloadFile(file);
  return openLinkedInShare(shareInfo);
}
