import React, { useState } from 'react';
import { buildShareText, openLinkedInShare } from '@utils/linkedinShareLink';
import { shareFiles } from '@utils/webShare';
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
  needsManualCopy: boolean;
  onFallback: () => void;
  onDismiss: () => void;
}

/** Share the images from a tap. Keep the caption and its link out of the share sheet. */
export const IosSharePrompt: React.FC<IosSharePromptProps> = ({
  files,
  shareInfo,
  exportType,
  needsManualCopy,
  onFallback,
  onDismiss,
}) => {
  const [copyStatus, setCopyStatus] = useState<CopyStatusValue>('idle');
  const [isSharing, setIsSharing] = useState(false);
  const postText = buildShareText(shareInfo);
  const isPdf = exportType === 'all-cards';
  const saveAction = files.length === 1 ? 'Save Image' : `Save ${files.length} Images`;

  const handleShare = async () => {
    setIsSharing(true);
    const { result, copied } = await shareFiles(files, postText, { fileOnly: !isPdf });
    setIsSharing(false);
    if (result === 'failed') {
      onFallback();
      return;
    }
    setCopyStatus(copied ? 'copied' : 'failed');
  };

  const handleOpenLinkedIn = async () => {
    setCopyStatus((await openLinkedInShare(shareInfo)) ? 'copied' : 'failed');
  };

  // The card was handed off from the menu. Only the clipboard write needs attention.
  if (needsManualCopy) {
    return (
      <ShareModal
        title="Copy your caption"
        closeLabel="Close share prompt"
        onDismiss={onDismiss}
        className="phone-share-modal"
      >
        <div className="phone-share-steps">
          <CopyStatus status="failed" text={postText} />
        </div>
      </ShareModal>
    );
  }

  return (
    <ShareModal
      title={exportType === 'current-card' ? 'Share your card' : 'Share your cards'}
      closeLabel="Close share prompt"
      onDismiss={onDismiss}
      className="phone-share-modal"
    >
      <InAppBrowserNote />
      {isPdf ? (
        <div className="phone-share-steps">
          <p className="instructions-text">
            Tap <b>Save PDF</b>, then choose <b>Save to Files</b> in the share sheet.
          </p>
          <button
            className="button primary phone-share-save"
            onClick={handleShare}
            disabled={isSharing}
          >
            Save PDF
          </button>
          <button className="button secondary btn-share-linkedin" onClick={handleOpenLinkedIn}>
            Open LinkedIn
          </button>
          <CopyStatus status={copyStatus} text={postText} />
          <p className="instructions-text">
            Start a post, attach the PDF as a document, and paste your post text.
          </p>
        </div>
      ) : (
        <div className="phone-share-steps">
          <p className="instructions-text">
            Choose <b>LinkedIn</b> in the share sheet. When your post opens, paste your caption. We
            copy it when you share.
          </p>
          <button
            className="button primary btn-share-linkedin"
            onClick={handleShare}
            disabled={isSharing}
          >
            <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
            Share to LinkedIn
          </button>
          <CopyStatus status={copyStatus} text={postText} />
          <p className="instructions-text">
            If LinkedIn is under <b>More</b>, tap <b>Edit</b> there to add it to Favorites.
          </p>
          <p className="instructions-text">
            You can also tap <b>{saveAction}</b> in the share sheet. Then start a post in LinkedIn
            and add the saved {files.length === 1 ? 'image' : 'images'} from Photos.
          </p>
        </div>
      )}
    </ShareModal>
  );
};
