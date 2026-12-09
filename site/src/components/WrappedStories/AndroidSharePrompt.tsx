import React, { useCallback, useState } from 'react';
import { buildShareText } from '@utils/linkedinShareLink';
import { shareFile } from '@utils/webShare';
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
  onFallback: () => void;
  onDismiss: () => void;
}

/**
 * On Android and other phones that are not iPhone, share the file to LinkedIn from a new tap.
 * The PNG prompt shows only when the share sheet could not open on the PNG tap.
 * The LinkedIn app does not take a PDF from the share sheet, so the PDF button downloads it and opens LinkedIn.
 */
export const AndroidSharePrompt: React.FC<AndroidSharePromptProps> = ({
  file,
  shareInfo,
  exportType,
  onFallback,
  onDismiss,
}) => {
  const [isSharing, setIsSharing] = useState(false);
  const [copyStatus, setCopyStatus] = useState<CopyStatusValue>('idle');
  const isPdf = exportType === 'all-cards';

  // Close the prompt after a share. Download the image when the share fails.
  const handleShareImage = useCallback(async () => {
    setIsSharing(true);
    const result = await shareFile(file, buildShareText(shareInfo));
    setIsSharing(false);
    if (result === 'shared') {
      onDismiss();
    } else if (result === 'failed') {
      onFallback();
    }
  }, [file, shareInfo, onDismiss, onFallback]);

  const handleSharePdf = useCallback(async () => {
    setCopyStatus((await sharePdfToLinkedIn(file, shareInfo)) ? 'copied' : 'failed');
  }, [file, shareInfo]);

  return (
    <ShareModal
      title={isPdf ? 'Your cards are ready' : 'Your card is ready'}
      closeLabel="Close share prompt"
      onDismiss={onDismiss}
      className="phone-share-modal"
    >
      <InAppBrowserNote />
      <div className="phone-share-steps">
        <p className="instructions-text">
          {isPdf ? (
            <>
              Tap <b>Share to LinkedIn</b>. We save your cards as a PDF, copy your post text, and
              open LinkedIn. Paste the text, attach the PDF from Files &gt; Downloads, and post.
            </>
          ) : (
            <>
              Tap <b>Share to LinkedIn</b>, then pick LinkedIn. We also copy your post text, so you
              can paste it into your post.
            </>
          )}
        </p>
        <button
          className="button primary btn-share-linkedin"
          onClick={isPdf ? handleSharePdf : handleShareImage}
          disabled={isSharing}
        >
          <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
          Share to LinkedIn
        </button>
        {!isPdf && (
          <button className="button secondary phone-share-save" onClick={onFallback}>
            Download instead
          </button>
        )}
        <CopyStatus status={copyStatus} text={buildShareText(shareInfo)} />
      </div>
    </ShareModal>
  );
};
