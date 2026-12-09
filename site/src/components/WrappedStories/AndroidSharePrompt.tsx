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
    <ul className="share-bullets instructions-text">
      <li>
        Tap <b>Share to LinkedIn</b>. The PDF downloads to your <b>Downloads</b> folder, we copy
        your post text, and LinkedIn opens.
      </li>
      <li>Start a post and paste the text.</li>
      <li>
        Tap <b>+</b>, tap <b>Add a document</b>, tap <b>Choose file</b>, and pick the PDF from{' '}
        <b>Downloads</b>.
      </li>
      <li>Give the document a title, such as "Wrapped".</li>
    </ul>
  ) : (
    <p className="instructions-text">
      Tap <b>LinkedIn</b> in the share sheet. LinkedIn opens a new post with your card and the post
      text. If the share sheet closed, tap <b>Share to LinkedIn</b>.
    </p>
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
        {text}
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
