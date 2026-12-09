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

/** Share prepared files from a fresh tap when the menu couldn't open the sheet. */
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
  const isPdf = exportType === 'all-cards';
  const saveImage = exportType === 'save-image';
  const isSingleCard = exportType === 'current-card' || saveImage;
  const postText = buildShareText(shareInfo, { includeUrl: !isSingleCard });
  const saveAction = files.length === 1 ? 'Save Image' : `Save ${files.length} Images`;

  const handleShare = async () => {
    setIsSharing(true);
    const { result, copied } = await shareFiles(files, postText, {
      fileOnly: saveImage || exportType === 'all-photos',
    });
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
      title={saveImage ? 'Save your card' : isSingleCard ? 'Share your card' : 'Share your cards'}
      closeLabel="Close share prompt"
      onDismiss={onDismiss}
      className="phone-share-modal"
    >
      <InAppBrowserNote />
      {saveImage ? (
        <div className="phone-share-steps">
          <p className="instructions-text">
            Choose <b>Save Image</b> in the share sheet, then add the saved card from Photos in
            LinkedIn.
          </p>
          <button
            className="button primary phone-share-save"
            onClick={handleShare}
            disabled={isSharing}
          >
            Save Image
          </button>
          <CopyStatus status={copyStatus} text={postText} />
        </div>
      ) : isPdf ? (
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
            Choose <b>LinkedIn</b> in the share sheet.{' '}
            {isSingleCard
              ? 'We send the caption with the card. If the draft is empty, paste the copied caption.'
              : 'We copy your caption so you can paste it into your post.'}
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
            To add {isSingleCard ? 'the card' : 'the cards'} from Photos, choose <b>{saveAction}</b>{' '}
            {isSingleCard ? 'from the Wrapped share menu.' : 'in the share sheet.'}
          </p>
        </div>
      )}
    </ShareModal>
  );
};
