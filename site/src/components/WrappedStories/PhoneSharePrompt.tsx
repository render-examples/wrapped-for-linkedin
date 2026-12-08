import React, { useCallback, useState } from 'react';
import { sharePdfToLinkedIn } from '@utils/pdfShare';
import { isLinkedInInAppBrowser } from '@utils/webShare';
import { ShareModal } from '@components/WrappedStories/ShareModal';
import type { ShareInfo } from '@/types/wrappedStories';
import '@styles/NativeSharePrompt.css';

interface PdfSharePromptProps {
  file: File;
  shareInfo: ShareInfo;
  onDismiss: () => void;
}

/**
 * On phones, download the PDF and open LinkedIn from one tap.
 * The download runs from a new tap, because iOS Safari can block a download after a slow export.
 */
export const PdfSharePrompt: React.FC<PdfSharePromptProps> = ({ file, shareInfo, onDismiss }) => {
  const [copied, setCopied] = useState(false);
  const inAppBrowser = isLinkedInInAppBrowser();

  const handleShare = useCallback(async () => {
    if (await sharePdfToLinkedIn(file, shareInfo)) {
      setCopied(true);
    }
  }, [file, shareInfo]);

  return (
    <ShareModal
      title="Your cards are ready"
      closeLabel="Close share prompt"
      onDismiss={onDismiss}
      className="native-share-modal"
    >
      <div className="instructions-content">
        {inAppBrowser && (
          <p className="instructions-text">
            <b>Open this page in your browser to share your cards.</b> The LinkedIn app browser can
            fail to save files.
          </p>
        )}
        <p className="instructions-text">
          Tap <b>Share to LinkedIn</b>. We save your cards as a PDF, copy your post text, and open
          LinkedIn. Paste the text, attach the PDF from Files &gt; Downloads, and post.
        </p>
      </div>

      <div className="native-share-actions">
        <button className="button primary btn-share-linkedin" onClick={handleShare}>
          <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
          Share to LinkedIn
        </button>
        <p className="instructions-copied" role="status">
          {copied && 'Post text copied. Paste it into your post.'}
        </p>
      </div>
    </ShareModal>
  );
};
