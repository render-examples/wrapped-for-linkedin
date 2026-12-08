import React, { useCallback, useState } from 'react';
import { buildShareText } from '@utils/linkedinShareLink';
import { downloadFile, shareFile } from '@utils/webShare';
import { sharePdfToLinkedIn } from '@utils/pdfShare';
import { ShareModal } from '@components/WrappedStories/ShareModal';
import { CopyStatus, type CopyStatusValue } from '@components/WrappedStories/CopyStatus';
import { InAppBrowserNote } from '@components/WrappedStories/InAppBrowserNote';
import type { ExportType } from '@components/WrappedStories/DownloadInstructions';
import type { ShareInfo } from '@/types/wrappedStories';
import '@styles/SharePrompt.css';

interface AndroidSharePromptProps {
  file: File;
  shareInfo: ShareInfo;
  exportType: ExportType;
  onDismiss: () => void;
}

/**
 * On Android and other phones that are not iPhone, share the file to LinkedIn with one tap.
 * For a PNG, the share sheet sends the image to LinkedIn. For the PDF, the page downloads it and opens LinkedIn.
 */
export const AndroidSharePrompt: React.FC<AndroidSharePromptProps> = ({
  file,
  shareInfo,
  exportType,
  onDismiss,
}) => {
  const [copyStatus, setCopyStatus] = useState<CopyStatusValue>('idle');
  const isPdf = exportType === 'all-cards';

  // Open the share sheet with the image and the post text. Download the image when the share fails.
  const handleShareImage = useCallback(async () => {
    if ((await shareFile(file, buildShareText(shareInfo))) === 'failed') {
      downloadFile(file);
    }
  }, [file, shareInfo]);

  const handleSharePdf = useCallback(async () => {
    setCopyStatus((await sharePdfToLinkedIn(file, shareInfo)) ? 'copied' : 'failed');
  }, [file, shareInfo]);

  const text = isPdf ? (
    <>
      Tap <b>Share to LinkedIn</b>. We save the PDF to Downloads, copy your post text, and open
      LinkedIn. Paste the text, attach the PDF from Downloads, and post.
    </>
  ) : (
    <>
      Pick <b>LinkedIn</b> in the share sheet. LinkedIn attaches your card. Paste the post text,
      which we copied, and post.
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
      <div className="phone-share-steps">
        <p className="instructions-text">{text}</p>
        <button
          className="button primary btn-share-linkedin"
          onClick={isPdf ? handleSharePdf : handleShareImage}
        >
          <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
          Share to LinkedIn
        </button>
        <CopyStatus status={copyStatus} text={buildShareText(shareInfo)} />
      </div>
    </ShareModal>
  );
};
