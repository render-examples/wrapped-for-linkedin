import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ClothCanvas } from '@components/ClothCanvas';
import { BurnText } from '@components/BurnText';
import { rectOf, Scatter, type Slot } from '@/cloth/choreo';
import { BRAND } from '@/art/palette';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { currentYear } from '@utils/currentYear';
import { WRAP_ASPECT, wrapCanvas, type WrapId } from '@/wraps/patterns';
import '@styles/FinalMessage.css';

interface FinalMessageProps {
  onUploadNewData?: () => void;
}

// Each sheet: its wrap, its size against the others, and where it lands.
type Toss = [WrapId, number, Slot];

const WIDE: Toss[] = [
  ['hearts', 1.1, { x: -0.84, y: 0.5, z: 40, angle: 0.24, lean: 0.12, turn: 0.32 }],
  ['claps', 0.82, { x: -0.66, y: -0.62, z: -60, angle: -0.34, lean: 0.1, turn: -0.2 }],
  ['reactions', 0.7, { x: -0.9, y: -0.2, z: 80, angle: 0.3, lean: 0.06, turn: 0.24 }],
  ['bells', 0.62, { x: -0.38, y: 0.96, z: -120, angle: -0.18, lean: 0.14, turn: -0.3 }],
  ['support', 0.66, { x: 0.36, y: -0.98, z: -40, angle: 0.3, lean: 0.12, turn: 0.26 }],
  ['thumbs', 1.04, { x: 0.86, y: 0.54, z: 30, angle: -0.28, lean: 0.12, turn: -0.34 }],
  ['confetti', 0.86, { x: 0.68, y: -0.6, z: 70, angle: 0.38, lean: 0.08, turn: 0.22 }],
  ['faces', 0.6, { x: 1.0, y: -0.02, z: -90, angle: -0.5, lean: 0.06, turn: -0.4 }],
  ['bulbs', 0.58, { x: 0.18, y: 1.0, z: 60, angle: 0.2, lean: 0.12, turn: 0.3 }],
  ['people', 0.6, { x: -0.16, y: -1.02, z: -100, angle: -0.26, lean: 0.1, turn: -0.2 }],
];

const NARROW: Toss[] = [
  ['hearts', 1, { x: -0.6, y: 0.66, z: 40, angle: 0.26, lean: 0.1, turn: 0.2 }],
  ['thumbs', 0.86, { x: 0.62, y: 0.7, z: -40, angle: -0.3, lean: 0.1, turn: -0.2 }],
  ['claps', 0.9, { x: -0.6, y: -0.74, z: 50, angle: -0.32, lean: 0.1, turn: -0.2 }],
  ['confetti', 0.84, { x: 0.62, y: -0.72, z: -20, angle: 0.34, lean: 0.08, turn: 0.2 }],
  ['support', 0.6, { x: 0.02, y: -0.94, z: -90, angle: -0.16, lean: 0.1, turn: 0.16 }],
];

/**
 * The closing moment: the sign-off in the middle of an ink ground, with sheets of wrapping paper
 * tossed in around it when it comes on screen. They sway, and drift with the scroll.
 */
export const FinalMessage: React.FC<FinalMessageProps> = ({ onUploadNewData }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const compact = useMediaQuery('(max-width: 767px)');
  const tosses = compact ? NARROW : WIDE;
  const [base, setBase] = useState<number | null>(null);
  const [seen, setSeen] = useState(false);
  const [clothUnsupported, setClothUnsupported] = useState(false);

  // Sheets size to the section, and the heading burns in once it's on screen.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const next = Math.round(Math.min(height * 0.36, width * (compact ? 0.42 : 0.2), 330));
      setBase((current) => (current && Math.abs(current - next) < 8 ? current : next));
    });
    resize.observe(section);
    const view = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setSeen(true);
      },
      { threshold: 0.35 },
    );
    view.observe(section);
    return () => {
      resize.disconnect();
      view.disconnect();
    };
  }, [compact]);

  const scatter = useMemo(() => new Scatter(tosses.map(([, , slot]) => slot)), [tosses]);
  useEffect(() => scatter.track(rectOf(sectionRef)), [scatter]);

  useEffect(() => {
    let last = window.scrollY;
    const scroll = () => {
      scatter.scrollBy(window.scrollY - last);
      last = window.scrollY;
    };
    window.addEventListener('scroll', scroll, { passive: true });
    return () => window.removeEventListener('scroll', scroll);
  }, [scatter]);

  const sources = useMemo(
    () =>
      base
        ? tosses.map(([id, scale]) => {
            const height = Math.round(base * scale);
            return {
              key: id,
              image: wrapCanvas(id),
              width: Math.round(height * WRAP_ASPECT),
              height,
            };
          })
        : [],
    [base, tosses],
  );

  return (
    <section
      className="final-message"
      ref={sectionRef}
      aria-labelledby="final-title"
      data-header-fg={BRAND.paper}
    >
      {!clothUnsupported && (
        <ClothCanvas
          sources={sources}
          choreography={scatter}
          shadow={0.22}
          onUnsupported={() => setClothUnsupported(true)}
        />
      )}
      <div className="container final-inner">
        <h2 className="final-message-title" id="final-title">
          <BurnText
            lines={[`See you in ${currentYear() + 1}`]}
            burn={[BRAND.lime, BRAND.sky]}
            play={seen}
          />
        </h2>
        <p className="final-message-subtitle">
          Share a card or the whole set, then come back next December. This app is open source and
          runs entirely in your browser, so you can deploy your own copy to Render for free.
        </p>
        <div className="final-actions">
          <a className="button primary" href="#top" onClick={() => window.scrollTo({ top: 0 })}>
            Back to your cards
          </a>
          <a
            className="button secondary"
            href="https://render.com/deploy?repo=https://github.com/render-examples/wrapped-for-linkedin"
            target="_blank"
            rel="noopener noreferrer"
          >
            Deploy your own ↗
          </a>
          {onUploadNewData && (
            <button className="link link-quiet final-new" onClick={onUploadNewData}>
              Use another file
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
