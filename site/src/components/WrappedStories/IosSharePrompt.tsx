import React, { useCallback, useState } from 'react';
import { buildShareText, openLinkedInShare } from '@utils/linkedinShareLink';
import { getShareMode, shareFiles } from '@utils/webShare';
import { ShareModal } from '@components/WrappedStories/ShareModal';
import { CopyStatus, type CopyStatusValue } from '@components/WrappedStories/CopyStatus';
import { InAppBrowserNote } from '@components/WrappedStories/InAppBrowserNote';
import type { ExportType } from '@components/WrappedStories/DownloadInstructions';
import type { ShareInfo } from '@/types/wrappedStories';
import '@styles/SharePrompt.css';

interface IosSharePromptProps {
  files: File[];
  shareInfo: ShareInfo;
  exportType: ExportType;
  onDismiss: () => void;
}

// Open the file in a new tab, so this page keeps the user's data. Revoke the URL after the tab loads it.
function openInNewTab(file: File): void {
  const url = URL.createObjectURL(file);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * On iPhone and iPad, tell the user how to save and attach the file, and open LinkedIn.
 * A downloaded PNG goes to Files and a downloaded PDF replaces the page, so the user saves through the share sheet.
 * The page cannot share, open LinkedIn, or copy text after the export, so each step needs a tap.
 */
export const IosSharePrompt: React.FC<IosSharePromptProps> = ({
  files,
  shareInfo,
  exportType,
  onDismiss,
}) => {
  const [copyStatus, setCopyStatus] = useState<CopyStatusValue>('idle');
  const isPdf = exportType === 'all-cards';

  const handleOpenLinkedIn = useCallback(async () => {
    setCopyStatus((await openLinkedInShare(shareInfo)) ? 'copied' : 'failed');
  }, [shareInfo]);

  // Open the share sheet with only the PDF, so the user can tap Save to Files.
  // The PDF viewer on iPhone has no share icon, so open the PDF in it only when the share is not possible.
  const handleSavePdf = useCallback(async () => {
    if (getShareMode([files[0]]) === 'download') {
      openInNewTab(files[0]);
      return;
    }
    if (
      (await shareFiles([files[0]], buildShareText(shareInfo), { fileOnly: true })) === 'failed'
    ) {
      openInNewTab(files[0]);
    }
  }, [files, shareInfo]);

  // Open the share sheet, so the user can tap Save Image.
  const handleSaveImage = useCallback(() => {
    void shareFiles([files[0]], buildShareText(shareInfo));
  }, [files, shareInfo]);

  const pasteText = 'If LinkedIn opens your feed, start a post and paste the text.';

  const saveText = isPdf ? (
    <>
      Tap <b>Save PDF</b>, then tap <b>Save to Files</b> in the share sheet, then <b>Save</b>.
    </>
  ) : (
    <>
      Tap <b>Save photo</b>, then tap <b>Save Image</b> in the share sheet.
    </>
  );
  const attachText = isPdf ? (
    <>
      {pasteText} Tap <b>+</b>, tap <b>Add a document</b>, tap <b>Choose file</b>, and pick the PDF
      from Recents. Give the document a title like "Wrapped".
    </>
  ) : (
    <>
      {pasteText} Tap <b>Add media</b>, pick the image from Photos, and post.
    </>
  );

  return (
    <ShareModal
      title={isPdf ? 'Share your cards' : 'Share your card'}
      closeLabel="Close share prompt"
      onDismiss={onDismiss}
      className="phone-share-modal"
    >
      <InAppBrowserNote />
      <ol className="phone-share-steps">
        <li>
          <p className="instructions-text">{saveText}</p>
          <button
            className="button primary phone-share-save"
            onClick={isPdf ? handleSavePdf : handleSaveImage}
          >
            {isPdf ? 'Save PDF' : 'Save photo'}
          </button>
        </li>
        <li>
          <p className="instructions-text">
            Tap <b>Open LinkedIn</b>. We copy your post text, in case LinkedIn does not fill it in.
          </p>
          <button className="button primary btn-share-linkedin" onClick={handleOpenLinkedIn}>
            <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
            Open LinkedIn
          </button>
          <CopyStatus status={copyStatus} text={buildShareText(shareInfo)} />
        </li>
        <li>
          <p className="instructions-text">{attachText}</p>
        </li>
      </ol>
    </ShareModal>
  );
};
