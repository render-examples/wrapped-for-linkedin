import React, { useCallback, useState } from 'react';
import { buildShareText, openLinkedInShare } from '@utils/linkedinShareLink';
import { downloadFile, getShareMode, isLinkedInInAppBrowser, shareFile } from '@utils/webShare';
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
 * On phones, tell the user how to save and attach the file, and open LinkedIn.
 * The page cannot share, open LinkedIn, or copy text after the export, so each step needs a tap.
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

  // Open the share sheet, so the user can tap Save to Files or Save Image.
  // Download the file when the browser cannot share it.
  const handleSave = useCallback(async () => {
    if (getShareMode(file) === 'download') {
      downloadFile(file);
      return;
    }
    if ((await shareFile(file, buildShareText(shareInfo))) === 'failed') {
      downloadFile(file);
    }
  }, [file, shareInfo]);

  const openLinkedInButton = (
    <button className="button primary btn-share-linkedin" onClick={handleOpenLinkedIn}>
      <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
      Open LinkedIn
    </button>
  );

  return (
    <ShareModal
      title={isPdf ? 'Save your cards' : 'Save your card'}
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
            Tap <b>Save PDF</b>, then tap <b>Save to Files</b> in the share sheet. Then tap{' '}
            <b>Open LinkedIn</b>. We copy your post text. Paste it, attach the PDF from Files, and
            post.
          </p>
        ) : (
          <p className="instructions-text">
            In the share sheet, tap <b>Save Image</b>. Then tap <b>Open LinkedIn</b>. We copy your
            post text. Paste it, attach the image from Photos, and post.
          </p>
        )}
      </div>

      <div className="phone-share-actions">
        {isPdf ? (
          <>
            <button className="button primary phone-share-save" onClick={handleSave}>
              Save PDF
            </button>
            {openLinkedInButton}
          </>
        ) : (
          <>
            {openLinkedInButton}
            <button className="button secondary phone-share-save" onClick={handleSave}>
              Save again
            </button>
          </>
        )}
        <p className="instructions-copied" role="status">
          {copied && 'Post text copied. Paste it into your post.'}
        </p>
      </div>
    </ShareModal>
  );
};
