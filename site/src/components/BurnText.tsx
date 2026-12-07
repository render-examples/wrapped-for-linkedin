import React, { Fragment, useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import '@styles/BurnText.css';

// The most a title's letters take to arrive, whatever its length.
const SPREAD_MS = 760;
// The longest delay between one letter and the next.
const MAX_STEP_MS = 24;

interface BurnTextProps {
  // Lines of the heading.
  lines: string[];
  // The two colors that burn off the letters, top first.
  burn: [string, string];
  // Start after this many milliseconds.
  delay?: number;
  // Hold the letters back until this turns true.
  play?: boolean;
}

/**
 * The Sandboxes heading burn: each letter fades and lifts out of a blur while a tinted gradient
 * burns off it from the top, leaving the heading's own color. Reduced motion renders the plain
 * text. The split letters are hidden from assistive tech, which reads the text once.
 */
export const BurnText: React.FC<BurnTextProps> = ({ lines, burn, delay = 0, play = true }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = usePrefersReducedMotion();
  const count = lines.join('').replace(/\s/g, '').length;
  const step = Math.min(MAX_STEP_MS, SPREAD_MS / Math.max(1, count));

  useEffect(() => {
    const element = ref.current;
    if (reduced || !element || !play) return;
    // Wait a frame, so the letters have a start to leave from.
    const frame = requestAnimationFrame(() => {
      element.getBoundingClientRect();
      element.dataset.in = '';
    });
    return () => cancelAnimationFrame(frame);
  }, [reduced, play]);

  if (reduced) {
    return (
      <>
        {lines.map((line, i) => (
          <span key={i} className="burn-line">
            {line}
          </span>
        ))}
      </>
    );
  }

  let index = 0;
  return (
    <span
      ref={ref}
      className="burn"
      style={
        {
          '--burn-step': `${step}ms`,
          '--burn-delay': `${delay}ms`,
          '--burn-a': burn[0],
          '--burn-b': burn[1],
        } as React.CSSProperties
      }
    >
      <span className="visually-hidden">{lines.join(' ')}</span>
      <span aria-hidden="true">
        {lines.map((line, li) => (
          <span key={li} className="burn-line">
            {line.split(' ').map((word, wi, words) => (
              <Fragment key={wi}>
                <span className="burn-word">
                  {[...word].map((ch, ci) => (
                    <span
                      key={ci}
                      className="burn-char"
                      style={{ '--i': index++ } as React.CSSProperties}
                    >
                      {ch}
                    </span>
                  ))}
                </span>
                {wi < words.length - 1 && ' '}
              </Fragment>
            ))}
          </span>
        ))}
      </span>
    </span>
  );
};
