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
  // Show the iPhone flow: the user taps to open the share sheet for the file.
  ios: boolean;
  onDismiss: () => void;
}

// Open the file in a new tab, so this page keeps the user's data. Revoke the URL after the tab loads it.
function openInNewTab(file: File): void {
  const url = URL.createObjectURL(file);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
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
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const isPdf = exportType === 'all-cards';
  const inAppBrowser = isLinkedInInAppBrowser();

  const handleOpenLinkedIn = useCallback(async () => {
    setCopyStatus((await openLinkedInShare(shareInfo)) ? 'copied' : 'failed');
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

  // Open the share sheet with only the PDF, so the user can tap Save to Files.
  // The PDF viewer on iPhone has no share icon, so open the PDF in it only when the share is not possible.
  const handleSavePdf = useCallback(async () => {
    if (getShareMode(file) === 'download') {
      openInNewTab(file);
      return;
    }
    if ((await shareFile(file, buildShareText(shareInfo), { fileOnly: true })) === 'failed') {
      openInNewTab(file);
    }
  }, [file, shareInfo]);

  // Open the share sheet, so the user can tap Save Image.
  const handleSaveImage = useCallback(() => {
    void shareFile(file, buildShareText(shareInfo));
  }, [file, shareInfo]);

  const inAppNote = inAppBrowser && (
    <p className="instructions-text">
      <b>Open this page in your browser to share your cards.</b> The LinkedIn app browser can fail
      to save files.
    </p>
  );

  const pasteText = 'If LinkedIn opens your feed, start a post and paste the text.';

  let saveText: React.ReactNode;
  let attachText: React.ReactNode;
  let onSave: () => void;
  if (ios && isPdf) {
    saveText = (
      <>
        Tap <b>Save PDF</b>, then tap <b>Save to Files</b> in the share sheet, then <b>Save</b>.
      </>
    );
    attachText = (
      <>
        {pasteText} Tap <b>+</b>, tap <b>Add a document</b>, tap <b>Choose file</b>, and pick the
        PDF from Recents. Give the document a title, such as "My {shareInfo.year} Wrapped".
      </>
    );
    onSave = handleSavePdf;
  } else if (ios) {
    saveText = (
      <>
        Tap <b>Save photo</b>, then tap <b>Save Image</b> in the share sheet.
      </>
    );
    attachText = (
      <>
        {pasteText} Tap <b>Add media</b>, pick the image from Photos, and post.
      </>
    );
    onSave = handleSaveImage;
  } else if (isPdf) {
    saveText = (
      <>
        Tap <b>Save PDF</b>, then tap <b>Save to Files</b> in the share sheet.
      </>
    );
    attachText = <>{pasteText} Attach the PDF from Files, and post.</>;
    onSave = handleSave;
  } else {
    saveText = (
      <>
        In the share sheet, tap <b>Save Image</b>. If the share sheet closed, tap <b>Save photo</b>.
      </>
    );
    attachText = <>{pasteText} Attach the image from Photos, and post.</>;
    onSave = handleSave;
  }

  let title: string;
  if (ios) {
    title = isPdf ? 'Share your cards' : 'Share your card';
  } else {
    title = isPdf ? 'Save your cards' : 'Save your card';
  }

  return (
    <ShareModal
      title={title}
      closeLabel="Close share prompt"
      onDismiss={onDismiss}
      className="phone-share-modal"
    >
      {inAppNote && <div className="instructions-content">{inAppNote}</div>}
      <ol className="phone-share-steps">
        <li>
          <p className="instructions-text">{saveText}</p>
          <button className="button primary phone-share-save" onClick={onSave}>
            {isPdf ? 'Save PDF' : 'Save photo'}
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
          <p className="instructions-copied" role="status">
            {copyStatus === 'copied' && 'Post text copied. Paste it into your post if it is empty.'}
            {copyStatus === 'failed' &&
              'We could not copy the post text. Copy it from the box below.'}
          </p>
          {copyStatus === 'failed' && (
            <textarea
              className="phone-share-text"
              readOnly
              value={buildShareText(shareInfo)}
              aria-label="Post text"
              rows={5}
              onFocus={(event) => event.currentTarget.select()}
            />
          )}
        </li>
        <li>
          <p className="instructions-text">{attachText}</p>
        </li>
      </ol>
    </ShareModal>
  );
};
