import React, { useState, useCallback, useRef, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { autoUpdate, flip, offset, shift, size, useFloating } from '@floating-ui/react-dom';
import { exportCardAsImage } from '@exports/imageExport';
import { buildCardsPDF } from '@exports/pdfExport';
import { renderCardFiles } from '@exports/cardFiles';
import {
  DownloadInstructions,
  type ExportType,
} from '@components/WrappedStories/DownloadInstructions';
import { AndroidSharePrompt } from '@components/WrappedStories/AndroidSharePrompt';
import { IosSharePrompt } from '@components/WrappedStories/IosSharePrompt';
import {
  canShareFiles,
  dataUrlToFile,
  deliverFiles,
  downloadFile,
  isIOS,
  isLinkedInInAppBrowser,
  isTouchDevice,
  shareFiles,
  type PromptMode,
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

/**
 * Return the share menu note for touch devices, or null on desktop.
 * Desktop puts the post text in the LinkedIn link, so it needs no note.
 */
function getMenuNote(): string | null {
  if (!isTouchDevice()) {
    return null;
  }
  if (isLinkedInInAppBrowser()) {
    return 'Open this page in your browser to share your cards.';
  }
  if (isIOS()) {
    return 'Pick LinkedIn in the share sheet (under More if needed). Paste the copied caption if the draft is empty. To add the card from Photos, choose Save Image here.';
  }
  if (canShareFiles()) {
    return 'We copy your post text when you share. Pick LinkedIn in the share sheet, then paste the text into your post.';
  }
  return 'We copy your post text when you share. Paste it into your LinkedIn post.';
}

/**
 * A share button with a menu. Export the current card as a PNG.
 * Export all cards as one PDF on desktop, or as PNG photos for one share on touch devices.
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
  const [exportedFiles, setExportedFiles] = useState<File[]>([]);
  const [promptMode, setPromptMode] = useState<PromptMode>('download');
  const [needsManualCopy, setNeedsManualCopy] = useState(false);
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
  // On phones, all cards also render as PNGs when the menu opens, once per mount.
  // The files do not depend on the current card, so they stay valid when the user moves to another card.
  const [cardFiles, setCardFiles] = useState<File[] | null>(null);
  const cardFilesRef = useRef<Promise<File[]> | null>(null);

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
        setExportedFiles([]);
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
   * Show the prompt for exported files.
   */
  const showPrompt = useCallback((files: File[], mode: PromptMode, manualCopy = false) => {
    setExportedFiles(files);
    setPromptMode(mode);
    setNeedsManualCopy(manualCopy);
    setShowInstructions(true);
  }, []);

  const closeInstructions = useCallback(() => setShowInstructions(false), []);

  const handleFallbackDownload = useCallback(() => {
    for (const file of exportedFiles) {
      downloadFile(file);
    }
    setPromptMode('download');
  }, [exportedFiles]);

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
   * Return the elements of all cards, in card order.
   */
  const getCardElements = useCallback((): HTMLElement[] => {
    const cardElements = allCardRefs
      .map((ref) => ref.current)
      .filter((element) => element !== null);
    if (cardElements.length === 0) {
      throw new Error('Card elements not found. Make sure cards are displayed first.');
    }
    return cardElements;
  }, [allCardRefs]);

  /**
   * Start the PNG render in the background, once per card. Return the pending render.
   */
  const startPrerender = useCallback((): Promise<File> => {
    if (prerenderRef.current?.cardId === cardId) {
      return prerenderRef.current.promise;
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
    return promise;
  }, [cardId, renderCardFile]);

  /**
   * Start the render of all cards in the background, once per mount, after the given render.
   * The current card renders first, so the image cache gives it to this render.
   */
  const startCardFilesPrerender = useCallback(
    (after: Promise<unknown>) => {
      if (cardFilesRef.current) {
        return;
      }
      const promise = after
        .catch(() => undefined)
        .then(() => renderCardFiles(getCardElements(), shareInfo.year));
      cardFilesRef.current = promise;
      promise.then(
        (files) => {
          if (cardFilesRef.current === promise) {
            setCardFiles(files);
          }
        },
        () => {
          // The normal export path shows the error. Clear the ref so that path renders again.
          if (cardFilesRef.current === promise) {
            cardFilesRef.current = null;
          }
        },
      );
    },
    [getCardElements, shareInfo.year],
  );

  /**
   * Close the menu and clear the last error before an export or a share.
   */
  const beginExport = useCallback((type: ExportType) => {
    setError(null);
    setIsDropdownOpen(false);
    setExportType(type);
  }, []);

  /**
   * Run an export, show the spinner while it runs, and deliver the files.
   * The task throws to show an error message.
   */
  const runExport = useCallback(
    async (type: ExportType, task: () => Promise<File[]>, fallbackMessage: string) => {
      beginExport(type);
      setIsExporting(true);
      try {
        const files = await task();
        showPrompt(files, deliverFiles(files));
      } catch (err) {
        setError(err instanceof Error ? err.message : fallbackMessage);
        console.error('Export failed:', err);
      } finally {
        setIsExporting(false);
      }
    },
    [beginExport, showPrompt],
  );

  /**
   * Deliver files that rendered before the tap. Call this before any await.
   * Browsers allow a share only during or just after a tap.
   * On iPhone, share one ready card immediately. All cards still use the iPhone prompt.
   */
  const deliverReadyFiles = useCallback(
    async (type: 'current-card' | 'save-image' | 'all-photos', files: File[]) => {
      beginExport(type);
      const mode = deliverFiles(files);
      if (mode === 'download' || (mode === 'ios' && type === 'all-photos')) {
        showPrompt(files, mode);
        return;
      }
      const caption = buildShareText(shareInfo, { includeUrl: mode !== 'ios' });
      const { result, copied } = await shareFiles(files, caption, {
        fileOnly: type === 'save-image' || type === 'all-photos',
      });
      if (result === 'failed') {
        showPrompt(files, mode);
      } else if (mode === 'ios' && result === 'shared' && !copied) {
        showPrompt(files, mode, true);
      }
    },
    [shareInfo, beginExport, showPrompt],
  );

  const handlePNGExport = useCallback(
    async (type: 'current-card' | 'save-image') => {
      if (prerendered?.cardId === cardId) {
        await deliverReadyFiles(type, [prerendered.file]);
        return;
      }

      const pending = prerenderRef.current?.cardId === cardId ? prerenderRef.current.promise : null;
      await runExport(
        type,
        async () => [await (pending ?? renderCardFile())],
        'Failed to export card',
      );
    },
    [cardId, prerendered, deliverReadyFiles, renderCardFile, runExport],
  );

  /**
   * Export all cards as one PDF.
   */
  const handlePDFExport = useCallback(async () => {
    await runExport(
      'all-cards',
      async () => {
        const pdf = await buildCardsPDF(getCardElements());
        return [new File([pdf], `wrapped_${shareInfo.year}.pdf`, { type: 'application/pdf' })];
      },
      'Failed to export PDF',
    );
  }, [getCardElements, shareInfo, runExport]);

  /**
   * Share all cards as PNG photos in one share, on touch devices.
   * The share contains only the photos. The caption is copied separately.
   */
  const handlePhotosExport = useCallback(async () => {
    if (cardFiles) {
      await deliverReadyFiles('all-photos', cardFiles);
      return;
    }

    const pending = cardFilesRef.current;
    await runExport(
      'all-photos',
      () =>
        (pending ?? renderCardFiles(getCardElements(), shareInfo.year)).catch((err: unknown) => {
          throw new Error('We could not create your cards. Try again.', { cause: err });
        }),
      'We could not create your cards. Try again.',
    );
  }, [cardFiles, shareInfo, deliverReadyFiles, runExport, getCardElements]);

  const handleToggleDropdown = useCallback(() => {
    if (isExporting) {
      return;
    }
    if (!isDropdownOpen) {
      setError(null);
      onPauseAutoPlay();
      if (canShareFiles()) {
        startCardFilesPrerender(startPrerender());
      }
    }
    setIsDropdownOpen((prev) => !prev);
  }, [isExporting, isDropdownOpen, onPauseAutoPlay, startPrerender, startCardFilesPrerender]);

  const menuNote = isDropdownOpen ? getMenuNote() : null;
  const cardCount = allCardRefs.length;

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
              aria-describedby={menuNote ? `${menuId}-note` : undefined}
              onKeyDown={handleMenuKeyDown}
            >
              <button
                role="menuitem"
                className="dropdown-option"
                onClick={() => handlePNGExport('current-card')}
              >
                <span className="option-tag">PNG</span>
                <span className="option-content">
                  <span className="option-title">This card</span>
                  <span className="option-description">1080 × 1350, for a LinkedIn post</span>
                </span>
              </button>

              {isTouchDevice() ? (
                <button role="menuitem" className="dropdown-option" onClick={handlePhotosExport}>
                  <span className="option-tag">PNG</span>
                  <span className="option-content">
                    <span className="option-title">All {cardCount} cards</span>
                    <span className="option-description">
                      {cardCount} photos, for one LinkedIn post
                    </span>
                  </span>
                </button>
              ) : (
                <button role="menuitem" className="dropdown-option" onClick={handlePDFExport}>
                  <span className="option-tag">PDF</span>
                  <span className="option-content">
                    <span className="option-title">All {cardCount} cards</span>
                    <span className="option-description">One document, posts as a carousel</span>
                  </span>
                </button>
              )}

              {isIOS() && (
                <button
                  role="menuitem"
                  className="dropdown-option"
                  onClick={() => handlePNGExport('save-image')}
                >
                  <span className="option-tag">PNG</span>
                  <span className="option-content">
                    <span className="option-title">Save Image</span>
                    <span className="option-description">Save the current card to Photos</span>
                  </span>
                </button>
              )}

              {menuNote && (
                <p id={`${menuId}-note`} role="note" className="share-menu-note">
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
          promptMode === 'ios' && exportedFiles.length > 0 ? (
            <IosSharePrompt
              files={exportedFiles}
              needsManualCopy={needsManualCopy}
              shareInfo={shareInfo}
              exportType={exportType}
              onFallback={handleFallbackDownload}
              onDismiss={closeInstructions}
            />
          ) : promptMode === 'phone' && exportedFiles.length > 0 ? (
            <AndroidSharePrompt
              files={exportedFiles}
              shareInfo={shareInfo}
              exportType={exportType}
              onFallback={handleFallbackDownload}
              onDismiss={closeInstructions}
            />
          ) : (
            <DownloadInstructions
              shareInfo={shareInfo}
              exportType={exportType}
              fileCount={exportedFiles.length}
              onDismiss={closeInstructions}
            />
          ),
          document.body,
        )}
    </div>
  );
};
