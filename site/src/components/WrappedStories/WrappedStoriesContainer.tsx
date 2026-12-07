import React, { createRef, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { LONG_VALUE, StoryCard } from '@components/WrappedStories/StoryCard';
import { ShareButton } from '@components/WrappedStories/ShareButton';
import { ClothCanvas } from '@components/ClothCanvas';
import { BadgeSticker } from '@components/BadgeEmblem';
import { PostEmbed } from '@components/PostEmbed';
import { Carousel, rectOf } from '@/cloth/choreo';
import { COLORWAYS } from '@/art/palette';
import { printCanvas, printDataUrl } from '@/wraps/prints';
import type { ShareableCard, ShareInfo } from '@/types/wrappedStories';
import { isCardNavigationTouch } from '@utils/storyTouch';
import { formatAudiencePercentage, formatBadgeCount } from '@utils/formatters';
import { useShortcutKeys } from '@/hooks/useShortcutKeys';
import { useStoryNavigation } from '@/hooks/useStoryNavigation';
import '@styles/WrappedStories.css';

interface WrappedStoriesContainerProps {
  cards: ShareableCard[];
  shareInfo: ShareInfo;
  // Full screen over the page, as on phones.
  overlay?: boolean;
  onClose?: () => void;
  // Time that each card shows during autoplay, in milliseconds.
  autoPlayDuration?: number;
}

// Touch gesture limits, in pixels and milliseconds.
const SWIPE_MIN_DISTANCE = 50;
const TAP_MAX_DISTANCE = 10;
const TAP_MAX_DURATION = 300;
// A press longer than this pauses autoplay. A shorter press is a tap.
const PRESS_HOLD_DELAY = 200;

const Arrow: React.FC<{ direction: 'left' | 'right' }> = ({ direction }) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    {direction === 'left' ? (
      <path d="M12.5 4.5 7 10l5.5 5.5" />
    ) : (
      <path d="M7.5 4.5 13 10l-5.5 5.5" />
    )}
  </svg>
);

const PlayPause: React.FC<{ playing: boolean }> = ({ playing }) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    {playing ? (
      <path d="M7 4.5v11M13 4.5v11" />
    ) : (
      <path d="M6.5 4.5v11l9-5.5z" strokeLinejoin="round" />
    )}
  </svg>
);

/**
 * The stories: one card at a time, full height on a large screen and full screen on a phone.
 * Each card has its own ground; its sheet hangs beside the copy, and the sheets ride a carousel
 * that springs from card to card. The 4:5 share cards render off screen for export.
 */
export const WrappedStoriesContainer: React.FC<WrappedStoriesContainerProps> = ({
  cards,
  shareInfo,
  overlay = false,
  onClose,
  autoPlayDuration = 6500,
}) => {
  const totalCards = cards.length;
  const { currentIndex, isBackward, next, previous, jumpTo } = useStoryNavigation(totalCards);
  const [userPaused, setUserPaused] = useState(false);
  const [isPressHolding, setIsPressHolding] = useState(false);
  const pressHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const visualRef = useRef<HTMLDivElement>(null);
  const [sheetSize, setSheetSize] = useState<{ width: number; height: number } | null>(null);
  const [clothUnsupported, setClothUnsupported] = useState(false);

  // The card before the current one keeps its ground under the wipe.
  const [indices, setIndices] = useState({
    current: currentIndex,
    previous: null as number | null,
  });
  if (indices.current !== currentIndex) {
    setIndices({ current: currentIndex, previous: indices.current });
  }

  const isAutoPlaying = !userPaused && !isPressHolding;

  // The PDF export reads every card, so each card gets a ref.
  const cardRefs = useMemo(
    () => Array.from({ length: totalCards }, () => createRef<HTMLDivElement>()),
    [totalCards],
  );

  useEffect(() => {
    if (!isAutoPlaying || totalCards === 0) return;
    const timer = setTimeout(next, autoPlayDuration);
    return () => clearTimeout(timer);
  }, [currentIndex, isAutoPlaying, autoPlayDuration, totalCards, next]);

  useEffect(() => {
    const pressHoldTimer = pressHoldTimerRef;
    return () => {
      if (pressHoldTimer.current) clearTimeout(pressHoldTimer.current);
    };
  }, []);

  // Full screen, the page under the stories doesn't scroll.
  useEffect(() => {
    if (!overlay) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [overlay]);

  // Sheets size to the space beside the copy.
  useEffect(() => {
    const visual = visualRef.current;
    if (!visual) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const sheetHeight = Math.round(Math.min(height * 0.84, (width * 0.82) / 0.8));
      setSheetSize((current) =>
        current && Math.abs(current.height - sheetHeight) < 6
          ? current
          : { width: Math.round(sheetHeight * 0.8), height: sheetHeight },
      );
    });
    observer.observe(visual);
    return () => observer.disconnect();
  }, []);

  const carousel = useMemo(
    () =>
      new Carousel({
        angle: 0,
        spacing: 1.6,
        lean: 0.12,
        turn: -0.2,
        loop: false,
      }),
    [],
  );

  useEffect(() => carousel.track(rectOf(visualRef)), [carousel]);
  useEffect(() => carousel.goTo(currentIndex), [carousel, currentIndex]);

  const sources = useMemo(
    () =>
      sheetSize
        ? cards.map((card) => ({
            key: card.id,
            image: printCanvas(card.print),
            width: sheetSize.width,
            height: sheetSize.height,
          }))
        : [],
    [cards, sheetSize],
  );

  const handlePauseAutoPlay = useCallback(() => setUserPaused(true), []);
  const handleToggleAutoPlay = () => setUserPaused((paused) => !paused);

  useShortcutKeys((event) => {
    if (event.key === 'ArrowRight') {
      next();
    } else if (event.key === 'ArrowLeft') {
      previous();
    } else if (event.key === ' ' && !(event.target as Element | null)?.closest?.('button, a')) {
      event.preventDefault();
      setUserPaused((paused) => !paused);
    } else if (event.key === 'Escape' && overlay && onClose) {
      // Close the stories, rather than going back to the home page.
      event.preventDefault();
      onClose();
    }
  });

  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isCardNavigationTouch(e.target as Element, e.currentTarget)) {
      touchStartRef.current = null;
      return;
    }
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: Date.now() };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const touchStart = touchStartRef.current;
    if (!touchStart) return;
    touchStartRef.current = null;
    const touchDuration = Date.now() - touchStart.time;
    const horizontalDifference = touchStart.x - e.changedTouches[0].clientX;
    const verticalDifference = Math.abs(touchStart.y - e.changedTouches[0].clientY);
    const isSwipe =
      Math.abs(horizontalDifference) > SWIPE_MIN_DISTANCE &&
      verticalDifference < SWIPE_MIN_DISTANCE;
    const isTap =
      Math.abs(horizontalDifference) < TAP_MAX_DISTANCE &&
      verticalDifference < TAP_MAX_DISTANCE &&
      touchDuration < TAP_MAX_DURATION;
    if (isSwipe) {
      if (horizontalDifference > 0) next();
      else previous();
    } else if (isTap) {
      // A tap on the right side goes to the next card. A tap on the left third goes back.
      const rect = e.currentTarget.getBoundingClientRect();
      if (touchStart.x > rect.left + rect.width / 3) next();
      else previous();
    }
  };

  // Press and hold pauses autoplay, as in stories apps.
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isCardNavigationTouch(e.target as Element, e.currentTarget)) return;
    if (pressHoldTimerRef.current) clearTimeout(pressHoldTimerRef.current);
    pressHoldTimerRef.current = setTimeout(() => {
      pressHoldTimerRef.current = null;
      setIsPressHolding(true);
    }, PRESS_HOLD_DELAY);
  };

  const handlePointerUp = () => {
    if (pressHoldTimerRef.current) {
      clearTimeout(pressHoldTimerRef.current);
      pressHoldTimerRef.current = null;
    }
    setIsPressHolding(false);
  };

  if (totalCards === 0) return null;

  const card = cards[currentIndex];
  const colorway = COLORWAYS[card.colorway];
  const direction = isBackward ? 'backward' : 'forward';

  return (
    <section
      className={`stage ${overlay ? 'stage-overlay' : ''}`}
      data-dark={colorway.dark || undefined}
      data-header-fg={colorway.fg}
      style={
        {
          '--stage-ground': colorway.ground,
          '--stage-fg': colorway.fg,
          '--stage-light': colorway.light,
        } as React.CSSProperties
      }
      aria-label="Your Wrapped for LinkedIn cards"
      aria-roledescription="stories"
    >
      <div className="stage-grounds" aria-hidden="true">
        {cards.map((c, index) => (
          <span
            key={c.id}
            className={`stage-ground ${index === currentIndex ? 'is-current' : ''} ${
              index === indices.previous && index !== currentIndex ? 'is-previous' : ''
            } wipe-${direction}`}
            style={{ background: COLORWAYS[c.colorway].ground }}
          />
        ))}
      </div>

      <div className="stage-frame">
        <div className="stage-top">
          <ol className="stage-progress">
            {cards.map((c, index) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={`stage-step ${index === currentIndex ? 'is-current' : ''} ${
                    index < currentIndex ? 'is-seen' : ''
                  }`}
                  onClick={() => jumpTo(index)}
                  aria-label={`${c.title}, card ${index + 1} of ${totalCards}`}
                  aria-current={index === currentIndex ? 'step' : undefined}
                >
                  <span className="stage-step-bar">
                    {index === currentIndex && (
                      <span
                        key={`${currentIndex}-${isAutoPlaying}`}
                        className={`stage-step-fill ${isAutoPlaying ? 'is-playing' : ''}`}
                        style={
                          { '--auto-play-duration': `${autoPlayDuration}ms` } as React.CSSProperties
                        }
                      />
                    )}
                  </span>
                  <span className="stage-step-label">{c.title}</span>
                </button>
              </li>
            ))}
          </ol>
          {overlay && onClose && (
            <button className="stage-close" onClick={onClose} aria-label="Close your cards">
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <path d="M5 5l10 10M15 5 5 15" />
              </svg>
            </button>
          )}
        </div>

        <div
          className="stage-body"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {/* Screen readers announce the copy only when the user moves between cards. */}
          <div className="stage-copy" key={card.id} aria-live={isAutoPlaying ? 'off' : 'polite'}>
            <StageCopy card={card} />
          </div>

          <div className="stage-visual" ref={visualRef}>
            {clothUnsupported ? (
              <img
                className="stage-flat"
                key={`${card.id}-flat`}
                src={printDataUrl(card.print)}
                alt=""
              />
            ) : (
              <ClothCanvas
                sources={sources}
                choreography={carousel}
                shadow={0.16}
                onUnsupported={() => setClothUnsupported(true)}
              />
            )}
            {card.type === 'top-post' && card.data.url && (
              <div className="stage-post" key={`${card.id}-post`}>
                <PostEmbed url={card.data.url} title="Your top post" variant="card" />
              </div>
            )}
            {card.printCaption && (
              <p className="stage-caption" key={`${card.id}-caption`}>
                {card.printCaption}
              </p>
            )}
          </div>
        </div>

        <div className="stage-controls">
          <div className="stage-nav">
            <button className="stage-icon" onClick={previous} aria-label="Previous card">
              <Arrow direction="left" />
            </button>
            <button
              className="stage-icon"
              onClick={handleToggleAutoPlay}
              aria-label={userPaused ? 'Play cards' : 'Pause cards'}
            >
              <PlayPause playing={!userPaused} />
            </button>
            <button className="stage-icon" onClick={next} aria-label="Next card">
              <Arrow direction="right" />
            </button>
            <span className="stage-count">
              {currentIndex + 1} of {totalCards}
            </span>
          </div>
          <ShareButton
            cardId={card.id}
            cardRef={cardRefs[currentIndex]}
            allCardRefs={cardRefs}
            shareInfo={shareInfo}
            onPauseAutoPlay={handlePauseAutoPlay}
          />
        </div>
      </div>

      {/* The share cards, off screen, for the PNG and PDF exports. */}
      <div className="export-deck" aria-hidden="true" inert>
        {cards.map((c, index) => (
          <StoryCard
            key={c.id}
            card={c}
            index={index}
            total={totalCards}
            year={shareInfo.year}
            cardRef={cardRefs[index]}
          />
        ))}
      </div>
    </section>
  );
};

const Line: React.FC<{ delay: number; className: string; children: React.ReactNode }> = ({
  delay,
  className,
  children,
}) => (
  <p
    className={`stage-rise ${className}`}
    style={{ '--delay': `${delay}ms` } as React.CSSProperties}
  >
    <span>{children}</span>
  </p>
);

const Follow: React.FC<{ delay: number; className?: string; children: React.ReactNode }> = ({
  delay,
  className,
  children,
}) => (
  <div
    className={`stage-follow ${className ?? ''}`}
    style={{ '--delay': `${delay}ms` } as React.CSSProperties}
  >
    {children}
  </div>
);

/** The copy for a card, at stage size. */
const StageCopy: React.FC<{ card: ShareableCard }> = ({ card }) => {
  const { data } = card;
  const long = (data.value?.length ?? 0) > LONG_VALUE;
  const value = data.value && (
    <Line delay={140} className={`stage-value ${long ? 'stage-value-long' : ''}`}>
      {data.value}
    </Line>
  );
  const label = data.label && (
    <Line delay={60} className="stage-label">
      {data.label}
    </Line>
  );

  switch (card.type) {
    case 'audience-snapshot':
      return (
        <>
          {label}
          <Line delay={140} className="stage-value stage-value-long">
            Who saw your posts
          </Line>
          <Follow delay={420} className="stage-audience">
            {card.data.sections.map((section) => (
              <div key={section.label} className="stage-audience-section">
                <p className="stage-audience-label">{section.label}</p>
                <ol>
                  {section.items.map((item) => (
                    <li key={item.name}>
                      <span>{item.name}</span>
                      <span>{formatAudiencePercentage(item.percentage)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </Follow>
        </>
      );

    case 'badges':
      return (
        <>
          {label}
          <Line delay={140} className="stage-value stage-value-long">
            {formatBadgeCount(card.data.badges.length)}
          </Line>
          <Follow delay={420} className="stage-badges">
            <ul>
              {card.data.badges.map((badge) => (
                <li key={badge.id}>
                  <BadgeSticker id={badge.id} className="stage-badge-sticker" />
                  <span className="stage-badge-name">{badge.name}</span>
                  <span className="stage-badge-rule">{badge.description}</span>
                </li>
              ))}
            </ul>
          </Follow>
        </>
      );

    case 'year-summary':
      return (
        <>
          {label}
          {value}
          <Follow delay={420} className="stage-metrics">
            <dl>
              {(
                [
                  ['Impressions', data.impressions],
                  ['People reached', data.membersReached],
                  ['Engagements', data.engagements],
                  ['New followers', data.newFollowers],
                ] as const
              ).map(([name, amount]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{amount}</dd>
                </div>
              ))}
            </dl>
          </Follow>
        </>
      );

    case 'top-post':
      return (
        <>
          {label}
          {value}
          <Follow delay={400}>
            <p className="stage-context">{data.context}</p>
          </Follow>
          <Follow delay={520} className="stage-metrics">
            <dl>
              {data.date && (
                <div>
                  <dt>Published</dt>
                  <dd>{data.date}</dd>
                </div>
              )}
              {data.impressions && (
                <div>
                  <dt>Impressions</dt>
                  <dd>{data.impressions}</dd>
                </div>
              )}
            </dl>
            {data.url && (
              <a className="stage-link" href={data.url} target="_blank" rel="noopener noreferrer">
                Open the post ↗
              </a>
            )}
          </Follow>
        </>
      );

    default:
      return (
        <>
          {label}
          {value}
          {data.context && (
            <Follow delay={400}>
              <p className="stage-context">{data.context}</p>
            </Follow>
          )}
        </>
      );
  }
};
