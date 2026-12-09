import React, { useState } from 'react';
import { Info } from '@phosphor-icons/react';
import { buildShareText, openLinkedInShare } from '@utils/linkedinShareLink';
import { isIOS, isTouchDevice } from '@utils/webShare';
import { ShareModal } from '@components/WrappedStories/ShareModal';
import type { ShareInfo } from '@/types/wrappedStories';

// 'all-cards' is the PDF on desktop. 'all-photos' is all cards as PNGs on touch devices.
export type ExportType = 'current-card' | 'save-image' | 'all-cards' | 'all-photos';

interface DownloadInstructionsProps {
  shareInfo: ShareInfo;
  exportType: ExportType;
  // The number of downloaded files. The steps for all cards as PNGs use it.
  fileCount: number;
  onDismiss: () => void;
}

/**
 * Show the steps to attach a downloaded export to a LinkedIn post.
 * The steps are different for a PNG of one card, PNGs of all cards, and a PDF of all cards.
 */
export const DownloadInstructions: React.FC<DownloadInstructionsProps> = ({
  shareInfo,
  exportType,
  fileCount,
  onDismiss,
}) => {
  const touch = isTouchDevice();
  const isSingleCard = exportType === 'current-card' || exportType === 'save-image';
  const includeUrl = !(isSingleCard && isIOS());
  const click = touch ? 'Tap' : 'Click';
  const clicking = touch ? 'tapping' : 'clicking';
  const [copied, setCopied] = useState(false);
  // The card files are numbered 01, 02, and so on.
  const lastCardNumber = String(fileCount).padStart(2, '0');

  const handleShare = async () => {
    if (await openLinkedInShare(buildShareText(shareInfo, { includeUrl }))) {
      setCopied(true);
    }
  };

  return (
    <ShareModal title="Download complete" closeLabel="Close instructions" onDismiss={onDismiss}>
      <div className="instructions-actions">
        <button
          className="button primary btn-share-linkedin"
          onClick={handleShare}
          aria-label="Share on LinkedIn with prepared text"
        >
          <img src="/images/dashboard/linkedin-logo.png" alt="" className="btn-linkedin-icon" />
          Share on LinkedIn
        </button>
        <p className="instructions-copied" role="status">
          {copied && 'Post text copied, in case LinkedIn does not fill it in.'}
        </p>
      </div>

      <div className="instructions-content">
        <p className="instructions-text">Follow these steps to share your Wrapped for LinkedIn:</p>

        <div className="instructions-steps">
          <p className="instruction-step">
            1. <b>Open LinkedIn.</b>
            {touch
              ? ' Tap the button above. It copies your post text and opens LinkedIn. Start a post and paste the text.'
              : ' Click the button above to open LinkedIn with a prepared post.'}
          </p>
          {includeUrl && (
            <>
              <p className="instruction-step">
                <strong>Note:</strong>
                {` Close the link preview by ${clicking} `}
                <strong>X</strong> before attaching media.
              </p>
              <img
                src="/images/share/close-embed.png"
                alt="Close the link embed"
                className="instruction-image"
              />
            </>
          )}
          {isSingleCard ? (
            <>
              <p className="instruction-step">
                2. <b>Attach your card.</b>
                {` ${click} the image icon in the bottom left of the post modal. Select your Wrapped for LinkedIn card image (PNG file).`}
              </p>
              <img
                src="/images/share/add-media.png"
                alt={`${click} the image icon`}
                className="instruction-image"
              />
            </>
          ) : exportType === 'all-photos' ? (
            <>
              <p className="instruction-step">
                2. <b>Attach your cards.</b>
                {` ${click} the image icon in the bottom left of the post. Select all ${fileCount} card images. Keep them in order, from 01 to ${lastCardNumber}. If your browser asks, allow it to download several files.`}
              </p>
              <img
                src="/images/share/add-media.png"
                alt={`${click} the image icon`}
                className="instruction-image"
              />
            </>
          ) : (
            <>
              <p className="instruction-step">
                2. <b>Attach your cards.</b>
                {` ${click} the `}
                <b>+</b>
                {` icon at the bottom of the post modal to expand options. ${click} the document icon (second from the right) to upload a file and select your Wrapped for LinkedIn PDF file.`}
              </p>
              <div className="instruction-images-column">
                <img
                  src="/images/share/more.png"
                  alt={`${click} the plus icon to expand options`}
                  className="instruction-image"
                />
                <img
                  src="/images/share/add-a-document.png"
                  alt={`${click} the document icon to upload`}
                  className="instruction-image"
                />
              </div>
              <p className="instruction-step">
                <b>Name it.</b>
                {' Give your LinkedIn PDF a name like "wrapped".'}
              </p>
            </>
          )}
        </div>

        <div className="instructions-disclaimer">
          <p className="disclaimer-text">
            <Info weight="fill" className="disclaimer-icon" aria-hidden="true" />
            We can't automatically attach the file to your LinkedIn post without violating
            LinkedIn's terms of service. These manual steps ensure we stay compliant and respect
            LinkedIn's policies.
          </p>
        </div>
      </div>
    </ShareModal>
  );
};
