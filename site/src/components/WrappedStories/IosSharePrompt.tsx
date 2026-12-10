import React, { useCallback, useState } from 'react';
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
  onFallback: () => void;
  onDismiss: () => void;
}

/**
 * On iPhone and iPad, tell the user how to share the files to LinkedIn.
 * A downloaded PNG goes to Files, and the LinkedIn photo picker does not show Files, so the user shares through the share sheet.
 * The page cannot share, open LinkedIn, or copy text after the export, so each step needs a tap.
 */
export const IosSharePrompt: React.FC<IosSharePromptProps> = ({
  files,
  shareInfo,
  exportType,
  onFallback,
  onDismiss,
}) => {
  const [copyStatus, setCopyStatus] = useState<CopyStatusValue>('idle');
  const isPhotos = exportType === 'all-photos';

  const handleOpenLinkedIn = useCallback(async () => {
    setCopyStatus((await openLinkedInShare(shareInfo)) ? 'copied' : 'failed');
  }, [shareInfo]);

  // Open the share sheet, so the user can tap Save Image.
  // Leave the text out of a share of all cards, because it can hide Save Images. Download the cards when that share fails.
  const handleSave = useCallback(async () => {
    const { result } = await shareFiles(files, buildShareText(shareInfo), { fileOnly: isPhotos });
    if (isPhotos && result === 'failed') {
      onFallback();
    }
  }, [files, shareInfo, isPhotos, onFallback]);

  const saveLabel = isPhotos ? 'Save photos' : 'Save photo';
  const saveSheetLabel = isPhotos ? `Save ${files.length} Images` : 'Save Image';

  return (
    <ShareModal
      title={isPhotos ? 'Share your cards' : 'Share your card'}
      closeLabel="Close share prompt"
      onDismiss={onDismiss}
      className="phone-share-modal"
    >
      <InAppBrowserNote />
      <div className="instructions-content">
        <p className="instructions-text">
          <b>This app is not natively supported on iPhone.</b> For best results on iPhone, use the
          Safari browser, not the LinkedIn app. Then follow these steps.
        </p>
      </div>
      <ol className="phone-share-steps">
        <li>
          <p className="instructions-text">
            Tap <b>{saveLabel}</b>, then tap <b>{saveSheetLabel}</b> in the share sheet.
          </p>
          <button className="button primary phone-share-save" onClick={handleSave}>
            {saveLabel}
          </button>
        </li>
        <li>
          <p className="instructions-text">
            Tap <b>Open LinkedIn</b>. We copy your post text for the caption.
          </p>
          <button className="button primary btn-share-linkedin" onClick={handleOpenLinkedIn}>
            <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
            Open LinkedIn
          </button>
          <CopyStatus status={copyStatus} text={buildShareText(shareInfo)} />
        </li>
        <li>
          <p className="instructions-text">
            Start a post and paste the text. Tap the photo icon, pick the{' '}
            {isPhotos ? 'images' : 'image'} from Photos, and post.
          </p>
        </li>
      </ol>
    </ShareModal>
  );
};
