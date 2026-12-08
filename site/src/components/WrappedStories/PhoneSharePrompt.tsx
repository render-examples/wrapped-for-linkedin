import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  // Show the iPhone flow: the user taps to save the file, and the PDF opens in a new tab.
  ios: boolean;
  onDismiss: () => void;
}

/**
 * On phones, tell the user how to save and attach the file, and open LinkedIn.
 * iPhone has its own flow, because a downloaded PNG goes to Files and a downloaded PDF replaces the page.
 * The page cannot share, open LinkedIn, or copy text after the export, so each step needs a tap.
 */
export const PhoneSharePrompt: React.FC<PhoneSharePromptProps> = ({
  file,
  shareInfo,
  exportType,
  ios,
  onDismiss,
}) => {
  const [copied, setCopied] = useState(false);
  const pdfUrlRef = useRef<string | null>(null);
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

  // Revoke the PDF URL when the prompt closes. The new tab needs it until the user saves the PDF.
  useEffect(
    () => () => {
      if (pdfUrlRef.current) {
        URL.revokeObjectURL(pdfUrlRef.current);
      }
    },
    [],
  );

  // Open the PDF in a new tab, so this page keeps the user's data. The user saves it from the PDF viewer.
  // Open the share sheet when the browser blocks the new tab.
  const handleOpenPdf = useCallback(() => {
    pdfUrlRef.current ??= URL.createObjectURL(file);
    if (!window.open(pdfUrlRef.current, '_blank')) {
      void shareFile(file, buildShareText(shareInfo));
    }
  }, [file, shareInfo]);

  // Open the share sheet, so the user can tap Save Image.
  const handleSaveImage = useCallback(() => {
    void shareFile(file, buildShareText(shareInfo));
  }, [file, shareInfo]);

  const openLinkedInButton = (
    <button className="button primary btn-share-linkedin" onClick={handleOpenLinkedIn}>
      <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
      Open LinkedIn
    </button>
  );

  const inAppNote = inAppBrowser && (
    <p className="instructions-text">
      <b>Open this page in your browser to share your cards.</b> The LinkedIn app browser can fail
      to save files.
    </p>
  );

  if (ios) {
    return (
      <ShareModal
        title={isPdf ? 'Share your cards' : 'Share your card'}
        closeLabel="Close share prompt"
        onDismiss={onDismiss}
        className="phone-share-modal"
      >
        <div className="instructions-content">
          {inAppNote}
          {isPdf ? (
            <p className="instructions-text">
              Tap <b>Open PDF</b>. In the PDF viewer, tap the share icon, then <b>Save to Files</b>,
              then come back to this tab. Then tap <b>Open LinkedIn</b>. We copy your post text, in
              case LinkedIn does not fill it in. Tap <b>+</b>, tap <b>Add a document</b>, and pick
              the PDF from Files. LinkedIn asks for a document title before it attaches the PDF.
              Give it a name, such as "My {shareInfo.year} Wrapped".
            </p>
          ) : (
            <p className="instructions-text">
              Tap <b>Save image</b>, then tap <b>Save Image</b> in the share sheet. Then tap{' '}
              <b>Open LinkedIn</b>. We copy your post text, in case LinkedIn does not fill it in.
              Tap <b>Add media</b>, pick the image from Photos, and post.
            </p>
          )}
        </div>

        <div className="phone-share-actions">
          <button
            className="button primary phone-share-save"
            onClick={isPdf ? handleOpenPdf : handleSaveImage}
          >
            {isPdf ? 'Open PDF' : 'Save image'}
          </button>
          {openLinkedInButton}
          <p className="instructions-copied" role="status">
            {copied && 'Post text copied. Paste it into your post if it is empty.'}
          </p>
        </div>
      </ShareModal>
    );
  }

  return (
    <ShareModal
      title={isPdf ? 'Save your cards' : 'Save your card'}
      closeLabel="Close share prompt"
      onDismiss={onDismiss}
      className="phone-share-modal"
    >
      <div className="instructions-content">
        {inAppNote}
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
