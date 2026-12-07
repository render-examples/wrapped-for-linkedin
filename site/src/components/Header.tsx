import React, { useEffect, useRef } from 'react';
import { currentYear } from '@utils/currentYear';
import '@styles/Header.css';

interface HeaderProps {
  onLogoClick?: () => void;
}

/**
 * The app header. Over paper it blurs what passes under it. Over a section that sets
 * `data-header-fg`, such as the story stage, it drops its paper and takes that color, so the
 * section runs to the top of the window.
 */
export const Header: React.FC<HeaderProps> = ({ onLogoClick }) => {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      const header = ref.current;
      if (!header) return;
      const under = document
        .elementsFromPoint(window.innerWidth / 2, header.offsetHeight / 2)
        .find((el): el is HTMLElement => el instanceof HTMLElement && !!el.dataset.headerFg);
      if (under) {
        root.dataset.header = 'section';
        root.style.setProperty('--header-fg', under.dataset.headerFg!);
      } else {
        delete root.dataset.header;
      }
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    // A section can change its color, or come and go, without the page scrolling.
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-header-fg'],
    });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      observer.disconnect();
      delete root.dataset.header;
    };
  }, []);

  return (
    <header className="app-header" ref={ref}>
      <div className="header-blur" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="container header-inner">
        <button className="header-title" onClick={onLogoClick} title="Wrapped for LinkedIn home">
          <span>Wrapped for LinkedIn</span>
          <span className="header-chip">{currentYear()}</span>
        </button>

        <a
          href={`https://dashboard.render.com/register?utm_source=${currentYear()}_seasonal_wrapped`}
          target="_blank"
          rel="noopener noreferrer"
          className="header-render"
        >
          <span className="header-render-label">Built on</span>
          <span className="header-render-logo" role="img" aria-label="Render" />
        </a>
      </div>
    </header>
  );
};
