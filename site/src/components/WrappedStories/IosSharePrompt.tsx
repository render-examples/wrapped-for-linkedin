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
  const handleSaveImage = useCallback(() => {
    void shareFiles(files, buildShareText(shareInfo));
  }, [files, shareInfo]);

  // Copy the post text and open the share sheet with only the cards.
  // iOS drops the text from a share with files, and a share with text can hide Save Image.
  // Download the cards when the share fails.
  const handleSharePhotos = useCallback(async () => {
    setCopyStatus('idle');
    const { result, copied } = await shareFiles(files, buildShareText(shareInfo), {
      fileOnly: true,
    });
    if (result === 'failed') {
      onFallback();
      return;
    }
    setCopyStatus(copied ? 'copied' : 'failed');
  }, [files, shareInfo, onFallback]);

  const steps = isPhotos ? (
    <>
      <li>
        <p className="instructions-text">
          Tap <b>Share to LinkedIn</b>. We copy your post text and open the share sheet.
        </p>
        <button className="button primary btn-share-linkedin" onClick={handleSharePhotos}>
          <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
          Share to LinkedIn
        </button>
        <CopyStatus status={copyStatus} text={buildShareText(shareInfo)} />
      </li>
      <li>
        <p className="instructions-text">
          Pick <b>LinkedIn</b>. If LinkedIn is not in the list, tap{' '}
          <b>Save {files.length} Images</b>, then open LinkedIn and add the photos from Photos.
        </p>
      </li>
      <li>
        <p className="instructions-text">
          Paste your post text and tap <b>Post</b>.
        </p>
      </li>
    </>
  ) : (
    <>
      <li>
        <p className="instructions-text">
          Tap <b>Save photo</b>, then tap <b>Save Image</b> in the share sheet.
        </p>
        <button className="button primary phone-share-save" onClick={handleSaveImage}>
          Save photo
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
        <p className="instructions-text">
          If LinkedIn opens your feed, start a post and paste the text. Tap <b>Add media</b>, pick
          the image from Photos, and post.
        </p>
      </li>
    </>
  );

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
      <ol className="phone-share-steps">{steps}</ol>
    </ShareModal>
  );
};
