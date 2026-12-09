import React, { useCallback, useState } from 'react';
import { buildShareText, openLinkedInShare } from '@utils/linkedinShareLink';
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
 * The LinkedIn Android app drops the text from a share with a file, so the PDF button downloads the PDF and shares only the text.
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
  // 'shared' and 'share-failed' are results of the PDF text share.
  const [pdfStatus, setPdfStatus] = useState<'idle' | 'shared' | 'share-failed'>('idle');
  const [downloaded, setDownloaded] = useState(false);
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

  // Download the PDF on the first tap only, so a second tap does not save a copy of the file.
  const handleSharePdf = useCallback(async () => {
    const pending = sharePdfToLinkedIn(file, shareInfo, { skipDownload: downloaded });
    setDownloaded(true);
    setIsSharing(true);
    setPdfStatus('idle');
    setCopyStatus('idle');
    const outcome = await pending;
    setIsSharing(false);
    if (outcome.kind === 'link') {
      setCopyStatus(outcome.copied ? 'copied' : 'failed');
    } else if (outcome.result === 'shared') {
      setPdfStatus('shared');
    } else if (outcome.result === 'failed') {
      setPdfStatus('share-failed');
    }
  }, [file, shareInfo, downloaded]);

  // When the share sheet fails, open LinkedIn from a new tap.
  const handleOpenLinkedIn = useCallback(async () => {
    setCopyStatus((await openLinkedInShare(shareInfo)) ? 'copied' : 'failed');
  }, [shareInfo]);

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
              Tap <b>Share to LinkedIn</b>. We save your cards as a PDF and open the share sheet
              with your post text. Pick <b>LinkedIn</b>. Then tap <b>+</b>, then <b>Document</b>,
              and choose the PDF from <b>Recent files</b>.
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
        {pdfStatus === 'share-failed' && (
          <button className="button secondary phone-share-save" onClick={handleOpenLinkedIn}>
            Open LinkedIn
          </button>
        )}
        {pdfStatus === 'shared' ? (
          <p className="instructions-copied" role="status">
            If the post is empty, paste the text. We copied it.
          </p>
        ) : (
          <CopyStatus status={copyStatus} text={buildShareText(shareInfo)} />
        )}
      </div>
    </ShareModal>
  );
};
