import React, { useState, useCallback, useRef, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { autoUpdate, flip, offset, shift, size, useFloating } from '@floating-ui/react-dom';
import { exportCardAsImage } from '@exports/imageExport';
import { buildCardsPDF } from '@exports/pdfExport';
import {
  DownloadInstructions,
  type ExportType,
} from '@components/WrappedStories/DownloadInstructions';
import { NativeSharePrompt } from '@components/WrappedStories/NativeSharePrompt';
import { PdfSharePrompt } from '@components/WrappedStories/PdfSharePrompt';
import {
  canShareFiles,
  dataUrlToFile,
  downloadFile,
  getShareMode,
  isLinkedInInAppBrowser,
  isTouchDevice,
  shareFile,
  type ShareMode,
} from '@utils/webShare';
import { buildShareText } from '@utils/linkedinShareLink';
import { Icon } from '@components/Icon';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { ShareInfo } from '@/types/wrappedStories';
import '@styles/ShareButton.css';

interface ShareButtonProps {
  cardId: string;
  cardRef: React.RefObject<HTMLDivElement | null>;
  allCardRefs: React.RefObject<HTMLDivElement | null>[];
  shareInfo: ShareInfo;
  onPauseAutoPlay: () => void;
}

type CardFile = { cardId: string; file: File };

// 'pdf' is the phone prompt that downloads the PDF and opens LinkedIn.
type PromptMode = ShareMode | 'pdf';

/**
 * Return the share menu note for touch devices, or null on desktop.
 * Desktop puts the post text in the LinkedIn link, so it copies nothing.
 */
function getMenuNote(): string | null {
  if (!isTouchDevice()) {
    return null;
  }
  if (isLinkedInInAppBrowser()) {
    return 'Open this page in your browser to share your cards.';
  }
  if (canShareFiles()) {
    return 'We copy your post text when you share. For one card, pick LinkedIn in the share sheet. Then paste the text into your post.';
  }
  return 'We copy your post text when you share. Paste it into your LinkedIn post.';
}

/**
 * A share button with a menu. Export the current card as a PNG, or all cards as one PDF.
 */
export const ShareButton: React.FC<ShareButtonProps> = ({
  cardId,
  cardRef,
  allCardRefs,
  shareInfo,
  onPauseAutoPlay,
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [exportType, setExportType] = useState<ExportType>('current-card');
  const [error, setError] = useState<string | null>(null);
  const [exportedFile, setExportedFile] = useState<File | null>(null);
  const [shareMode, setShareMode] = useState<PromptMode>('download');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // On phones, CSS shows the menu as a bottom sheet, so the floating styles are not used.
  const isPhone = useMediaQuery('(max-width: 480px)');
  // Keep the menu next to the button when the page scrolls or resizes.
  // Flip it above the button when there is no space below.
  const { refs, floatingStyles } = useFloating({
    open: isDropdownOpen,
    placement: 'bottom',
    strategy: 'absolute',
    // Use top and left, because the lift-in animation sets transform.
    transform: false,
    middleware: [
      offset(10),
      flip({ padding: 10 }),
      shift({ padding: 10 }),
      size({
        padding: 10,
        apply({ availableHeight, elements }) {
          const phone = window.matchMedia('(max-width: 480px)').matches;
          elements.floating.style.maxHeight = phone ? '' : `${Math.max(0, availableHeight)}px`;
        },
      }),
    ],
    whileElementsMounted: autoUpdate,
  });
  const menuId = useId();
  // On phones, the PNG renders when the menu opens, so the PNG tap can open the share sheet at once.
  // Both values store the card ID. Each use checks it, so a file for another card is never shared.
  const [prerendered, setPrerendered] = useState<CardFile | null>(null);
  const prerenderRef = useRef<{ cardId: string; promise: Promise<File> } | null>(null);

  // Move focus into the menu when it opens, so keyboard users can reach the options.
  // The menu is in a portal at the end of the page, so Tab from the button does not reach it.
  // Do not scroll, because the menu can be at the top of the page before it gets its position.
  useEffect(() => {
    if (isDropdownOpen) {
      dropdownRef.current
        ?.querySelector<HTMLElement>('[role="menuitem"]')
        ?.focus({ preventScroll: true });
    }
  }, [isDropdownOpen]);

  // Safari can restore the page from its back-forward cache after a download or a visit to LinkedIn.
  // The open modal then has broken images, so close it. The share button opens a new one.
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setIsDropdownOpen(false);
        setShowInstructions(false);
        setExportedFile(null);
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  const closeDropdown = useCallback(() => setIsDropdownOpen(false), []);

  // Close the menu on Escape and return focus to the share button. Move between the items
  // with the arrow keys, Home, and End. Stop each handled key, so the story viewer ignores it.
  const handleMenuKeyDown = useCallback((event: React.KeyboardEvent) => {
    const items = Array.from(
      dropdownRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    const current = items.indexOf(document.activeElement as HTMLElement);
    let next: number;
    switch (event.key) {
      case 'Escape':
        event.stopPropagation();
        event.preventDefault();
        setIsDropdownOpen(false);
        buttonRef.current?.focus();
        return;
      case 'ArrowDown':
        next = (current + 1) % items.length;
        break;
      case 'ArrowUp':
        next = (current - 1 + items.length) % items.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = items.length - 1;
        break;
      default:
        return;
    }
    event.stopPropagation();
    event.preventDefault();
    items[next]?.focus();
  }, []);

  /**
   * Download the file on desktop. On touch devices, keep it for the share prompt.
   * The LinkedIn app does not take a PDF from the share sheet, so phones get the PDF prompt.
   */
  const deliverFile = useCallback((file: File, type: ExportType) => {
    const mode = type === 'all-cards' && isTouchDevice() ? 'pdf' : getShareMode(file);
    setExportedFile(file);
    setShareMode(mode);
    if (mode === 'download') {
      downloadFile(file);
    }
    setShowInstructions(true);
  }, []);

  const closeInstructions = useCallback(() => setShowInstructions(false), []);

  const handleFallbackDownload = useCallback(() => {
    if (exportedFile) {
      downloadFile(exportedFile);
    }
    setShareMode('download');
  }, [exportedFile]);

  /**
   * Render the current card as a PNG file.
   */
  const renderCardFile = useCallback(async (): Promise<File> => {
    const element = cardRef.current;
    if (!element) {
      throw new Error('Card element not found');
    }
    const imageDataUrl = await exportCardAsImage(element);
    return dataUrlToFile(imageDataUrl, `wrapped-for-linkedin-${cardId}.png`);
  }, [cardRef, cardId]);

  /**
   * Start the PNG render in the background, once per card.
   */
  const startPrerender = useCallback(() => {
    if (prerenderRef.current?.cardId === cardId) {
      return;
    }
    const promise = renderCardFile();
    prerenderRef.current = { cardId, promise };
    promise.then(
      (file) => {
        if (prerenderRef.current?.promise === promise) {
          setPrerendered({ cardId, file });
        }
      },
      () => {
        // The normal export path shows the error. Clear the ref so that path renders again.
        if (prerenderRef.current?.promise === promise) {
          prerenderRef.current = null;
        }
      },
    );
  }, [cardId, renderCardFile]);

  /**
   * Close the menu and clear the last error before an export or a share.
   */
  const beginExport = useCallback((type: ExportType) => {
    setError(null);
    setIsDropdownOpen(false);
    setExportType(type);
  }, []);

  /**
   * Run an export, show the spinner while it runs, and deliver the file.
   * The task throws to show an error message.
   */
  const runExport = useCallback(
    async (type: ExportType, task: () => Promise<File>, fallbackMessage: string) => {
      beginExport(type);
      setIsExporting(true);
      try {
        deliverFile(await task(), type);
      } catch (err) {
        setError(err instanceof Error ? err.message : fallbackMessage);
        console.error('Export failed:', err);
      } finally {
        setIsExporting(false);
      }
    },
    [beginExport, deliverFile],
  );

  const handlePNGExport = useCallback(async () => {
    // Call share before any await. Browsers allow a share only during or just after a tap.
    if (prerendered?.cardId === cardId) {
      const file = prerendered.file;
      beginExport('current-card');
      const result = await shareFile(file, buildShareText(shareInfo));
      if (result === 'failed') {
        setExportedFile(file);
        setShareMode('native');
        setShowInstructions(true);
      }
      return;
    }

    const pending = prerenderRef.current?.cardId === cardId ? prerenderRef.current.promise : null;
    await runExport('current-card', () => pending ?? renderCardFile(), 'Failed to export card');
  }, [cardId, prerendered, shareInfo, beginExport, renderCardFile, runExport]);

  /**
   * Export all cards as one PDF.
   */
  const handlePDFExport = useCallback(async () => {
    await runExport(
      'all-cards',
      async () => {
        const cardElements = allCardRefs
          .map((ref) => ref.current)
          .filter((element) => element !== null);
        if (cardElements.length === 0) {
          throw new Error('Card elements not found. Make sure cards are displayed first.');
        }
        const pdf = await buildCardsPDF(cardElements);
        return new File([pdf], `wrapped_${shareInfo.year}.pdf`, { type: 'application/pdf' });
      },
      'Failed to export PDF',
    );
  }, [allCardRefs, shareInfo, runExport]);

  const handleToggleDropdown = useCallback(() => {
    if (isExporting) {
      return;
    }
    if (!isDropdownOpen) {
      setError(null);
      onPauseAutoPlay();
      if (canShareFiles()) {
        startPrerender();
      }
    }
    setIsDropdownOpen((prev) => !prev);
  }, [isExporting, isDropdownOpen, onPauseAutoPlay, startPrerender]);

  const menuNote = isDropdownOpen ? getMenuNote() : null;

  return (
    <div className="share-button-wrapper">
      <div className="share-button-container">
        <button
          ref={(node) => {
            buttonRef.current = node;
            refs.setReference(node);
          }}
          className="button primary share-button"
          onClick={handleToggleDropdown}
          disabled={isExporting}
          aria-haspopup="menu"
          aria-expanded={isDropdownOpen}
          aria-controls={isDropdownOpen ? menuId : undefined}
        >
          {isExporting ? (
            <>
              <span className="spinner" aria-hidden="true" />
              <span>Exporting…</span>
            </>
          ) : (
            <>
              <span>Share</span>
              <svg
                className="button-arrow"
                width="14"
                height="14"
                viewBox="0 0 14 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <path d="M3 11 11 3M5 3h6v6" />
              </svg>
            </>
          )}
        </button>
      </div>

      {/* The portal puts the menu outside the card's stacking context. */}
      {isDropdownOpen &&
        !isExporting &&
        createPortal(
          <>
            <div className="share-dropdown-backdrop" onClick={closeDropdown} />
            <div
              id={menuId}
              className="share-dropdown-menu"
              style={isPhone ? undefined : floatingStyles}
              ref={(node) => {
                dropdownRef.current = node;
                refs.setFloating(node);
              }}
              role="menu"
              aria-label="Share"
              onKeyDown={handleMenuKeyDown}
            >
              <button role="menuitem" className="dropdown-option" onClick={handlePNGExport}>
                <span className="option-tag">PNG</span>
                <span className="option-content">
                  <span className="option-title">This card</span>
                  <span className="option-description">1080 × 1350, for a LinkedIn post</span>
                </span>
              </button>

              <button role="menuitem" className="dropdown-option" onClick={handlePDFExport}>
                <span className="option-tag">PDF</span>
                <span className="option-content">
                  <span className="option-title">All {allCardRefs.length} cards</span>
                  <span className="option-description">One document, posts as a carousel</span>
                </span>
              </button>

              {menuNote && (
                <p role="note" className="share-menu-note">
                  {menuNote}
                </p>
              )}
            </div>
          </>,
          document.body,
        )}

      {error && (
        <div className="share-feedback error">
          <span className="share-feedback-icon">
            <Icon name="error" />
          </span>
          {error}
        </div>
      )}

      {/* The portal puts the modal outside the card's stacking context. */}
      {showInstructions &&
        createPortal(
          shareMode === 'pdf' && exportedFile ? (
            <PdfSharePrompt
              file={exportedFile}
              shareInfo={shareInfo}
              onDismiss={closeInstructions}
            />
          ) : shareMode === 'native' && exportedFile ? (
            <NativeSharePrompt
              file={exportedFile}
              shareInfo={shareInfo}
              exportType={exportType}
              onShared={closeInstructions}
              onFallback={handleFallbackDownload}
              onDismiss={closeInstructions}
            />
          ) : (
            <DownloadInstructions
              shareInfo={shareInfo}
              exportType={exportType}
              onDismiss={closeInstructions}
            />
          ),
          document.body,
        )}
    </div>
  );
};
