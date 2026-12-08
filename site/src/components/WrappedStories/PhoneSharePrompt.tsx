import React, { useCallback, useState } from 'react';
import { buildShareText, openLinkedInShare } from '@utils/linkedinShareLink';
import { downloadFile, isLinkedInInAppBrowser, shareFile } from '@utils/webShare';
import { ShareModal } from '@components/WrappedStories/ShareModal';
import type { ExportType } from '@components/WrappedStories/DownloadInstructions';
import type { ShareInfo } from '@/types/wrappedStories';
import '@styles/PhoneSharePrompt.css';

interface PhoneSharePromptProps {
  file: File;
  shareInfo: ShareInfo;
  exportType: ExportType;
  onDismiss: () => void;
}

/**
 * On phones, tell the user how to attach the saved file, and open LinkedIn.
 * The page cannot open LinkedIn or copy text after the export, so the user taps Open LinkedIn.
 */
export const PhoneSharePrompt: React.FC<PhoneSharePromptProps> = ({
  file,
  shareInfo,
  exportType,
  onDismiss,
}) => {
  const [copied, setCopied] = useState(false);
  const isPdf = exportType === 'all-cards';
  const inAppBrowser = isLinkedInInAppBrowser();

  const handleOpenLinkedIn = useCallback(async () => {
    if (await openLinkedInShare(shareInfo)) {
      setCopied(true);
    }
  }, [shareInfo]);

  // A PDF downloads to Files. A PNG goes through the share sheet, because only Save Image puts it in Photos.
  const handleSaveAgain = useCallback(async () => {
    if (isPdf) {
      downloadFile(file);
      return;
    }
    if ((await shareFile(file, buildShareText(shareInfo))) === 'failed') {
      downloadFile(file);
    }
  }, [file, isPdf, shareInfo]);

  return (
    <ShareModal
      title={isPdf ? 'Your cards are saved' : 'Save your card'}
      closeLabel="Close share prompt"
      onDismiss={onDismiss}
      className="phone-share-modal"
    >
      <div className="instructions-content">
        {inAppBrowser && (
          <p className="instructions-text">
            <b>Open this page in your browser to share your cards.</b> The LinkedIn app browser can
            fail to save files.
          </p>
        )}
        {isPdf ? (
          <p className="instructions-text">
            Tap <b>Open LinkedIn</b>. We copy your post text. Paste it, attach the PDF from Files
            &gt; Downloads, and post. In Chrome, look in Files &gt; Chrome.
          </p>
        ) : (
          <p className="instructions-text">
            In the share sheet, tap <b>Save Image</b>. Then tap <b>Open LinkedIn</b>. We copy your
            post text. Paste it, attach the image from Photos, and post.
          </p>
        )}
      </div>

      <div className="phone-share-actions">
        <button className="button primary btn-share-linkedin" onClick={handleOpenLinkedIn}>
          <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
          Open LinkedIn
        </button>
        <button className="button secondary phone-share-save" onClick={handleSaveAgain}>
          Save again
        </button>
        <p className="instructions-copied" role="status">
          {copied && 'Post text copied. Paste it into your post.'}
        </p>
      </div>
    </ShareModal>
  );
};
