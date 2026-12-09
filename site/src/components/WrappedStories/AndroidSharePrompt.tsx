import React, { useCallback, useState } from 'react';
import { buildShareText } from '@utils/linkedinShareLink';
import { shareFiles } from '@utils/webShare';
import { ShareModal } from '@components/WrappedStories/ShareModal';
import { CopyStatus, type CopyStatusValue } from '@components/WrappedStories/CopyStatus';
import { InAppBrowserNote } from '@components/WrappedStories/InAppBrowserNote';
import type { ExportType } from '@components/WrappedStories/DownloadInstructions';
import type { ShareInfo } from '@/types/wrappedStories';
import '@styles/SharePrompt.css';

interface AndroidSharePromptProps {
  files: File[];
  shareInfo: ShareInfo;
  exportType: ExportType;
  onFallback: () => void;
  onDismiss: () => void;
}

/**
 * On Android and other phones that are not iPhone, share the files to LinkedIn from a new tap.
 * The prompt shows only when the share sheet could not open on the menu tap.
 * The LinkedIn Android app drops the text from a share with files, so the photos share leaves out the text and copies it.
 */
export const AndroidSharePrompt: React.FC<AndroidSharePromptProps> = ({
  files,
  shareInfo,
  exportType,
  onFallback,
  onDismiss,
}) => {
  const [isSharing, setIsSharing] = useState(false);
  const [copyStatus, setCopyStatus] = useState<CopyStatusValue>('idle');
  const isPhotos = exportType === 'all-photos';

  // Download the files when the share fails. Close the prompt after a share of one card.
  // After a share of all cards, keep the prompt open, so the user can copy the text if the copy failed.
  const handleShare = useCallback(async () => {
    setIsSharing(true);
    setCopyStatus('idle');
    const { result, copied } = await shareFiles(files, buildShareText(shareInfo), {
      fileOnly: isPhotos,
    });
    setIsSharing(false);
    if (result === 'failed') {
      onFallback();
    } else if (result === 'shared') {
      if (isPhotos) {
        setCopyStatus(copied ? 'copied' : 'failed');
      } else {
        onDismiss();
      }
    }
  }, [files, shareInfo, isPhotos, onDismiss, onFallback]);

  return (
    <ShareModal
      title={isPhotos ? 'Your cards are ready' : 'Your card is ready'}
      closeLabel="Close share prompt"
      onDismiss={onDismiss}
      className="phone-share-modal"
    >
      <InAppBrowserNote />
      <div className="phone-share-steps">
        {isPhotos ? (
          <ul className="phone-share-list instructions-text">
            <li>
              Tap <b>Share to LinkedIn</b>, then pick <b>LinkedIn</b>. All {files.length} cards open
              in a new post.
            </li>
            <li>Paste your post text. We copy it when you tap the button.</li>
            <li>
              Tap <b>Post</b>.
            </li>
          </ul>
        ) : (
          <p className="instructions-text">
            Tap <b>Share to LinkedIn</b>, then pick LinkedIn. We also copy your post text, so you
            can paste it into your post.
          </p>
        )}
        <button
          className="button primary btn-share-linkedin"
          onClick={handleShare}
          disabled={isSharing}
        >
          <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
          Share to LinkedIn
        </button>
        <button className="button secondary phone-share-save" onClick={onFallback}>
          Download instead
        </button>
        {isPhotos && <CopyStatus status={copyStatus} text={buildShareText(shareInfo)} />}
      </div>
    </ShareModal>
  );
};
