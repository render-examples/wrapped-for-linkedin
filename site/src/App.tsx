import { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { FileUpload } from '@components/FileUpload';
import { UnifiedDashboard } from '@components/UnifiedDashboard';
import { ErrorDisplay } from '@components/ErrorDisplay';
import { Header } from '@components/Header';
import { PageCurtain } from '@components/PageCurtain';
import { prepareCurtain } from '@/wraps/curtain';
import { useCache } from '@/hooks/useCache';
import { useShortcutKeys } from '@/hooks/useShortcutKeys';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { storageManager } from '@utils/storageManager';
import { currentYear } from '@utils/currentYear';
import type { ParsedExcelData } from '@utils/excel/types';
import '@/App.css';

// The page the curtain uncovers: the cards for some data, or the landing page.
type Next = { data: ParsedExcelData | null };

function App() {
  // Read the cache before the first render, so a reload goes straight back to the cards.
  const [data, setData] = useState<ParsedExcelData | null>(
    () => storageManager.load()?.data ?? null,
  );
  const [error, setError] = useState<string | null>(null);
  const [curtain, setCurtain] = useState<Next | null>(null);
  const { clear: clearCache } = useCache();
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => (reducedMotion ? undefined : prepareCurtain()), [reducedMotion]);

  // Change pages behind a sheet of wrapping paper, or at once with reduced motion.
  const changePage = useCallback(
    (next: Next) => {
      setError(null);
      if (reducedMotion) {
        setData(next.data);
        window.scrollTo(0, 0);
      } else {
        setCurtain(next);
      }
    },
    [reducedMotion],
  );

  const handleDataLoaded = useCallback(
    (parsed: ParsedExcelData) => changePage({ data: parsed }),
    [changePage],
  );

  const handleClearCache = useCallback(() => {
    clearCache();
    changePage({ data: null });
  }, [clearCache, changePage]);

  const handleCovered = useCallback(() => {
    if (!curtain) return;
    setData(curtain.data);
    window.scrollTo(0, 0);
  }, [curtain]);

  const handleLogoClick = () => {
    if (data) handleClearCache();
    else setError(null);
  };

  // Escape returns to the home page. It does nothing while a modal or menu has the key.
  useShortcutKeys((event) => {
    if (event.key === 'Escape' && data && !curtain) {
      handleClearCache();
    }
  });

  return (
    <div className={`app ${data ? 'app-wrapped' : 'app-landing'}`}>
      <Header onLogoClick={handleLogoClick} />

      <main className="app-main">
        {/* Cached data can cause a render error, so Try again also clears the cache. */}
        <ErrorBoundary
          fallbackRender={({ resetErrorBoundary }) => (
            <ErrorDisplay
              error="The app could not show this data. Upload your file again."
              onRetry={resetErrorBoundary}
            />
          )}
          onReset={handleClearCache}
          onError={(renderError) => console.error('Render error:', renderError)}
          resetKeys={[data]}
        >
          {data ? (
            <UnifiedDashboard data={data} onUploadNewData={handleClearCache} />
          ) : (
            <FileUpload
              onDataLoaded={handleDataLoaded}
              onError={setError}
              error={error}
              onDismissError={() => setError(null)}
            />
          )}
        </ErrorBoundary>
      </main>

      <footer className="app-footer">
        <div className="footer-blur" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="container footer-inner">
          <p className="footer-disclaimer">
            Wrapped for LinkedIn is not affiliated with LinkedIn or Microsoft.
          </p>
          <nav className="footer-links" aria-label="Render and the project">
            <a
              className="link link-quiet"
              href="https://x.com/render"
              target="_blank"
              rel="noopener noreferrer"
            >
              X
            </a>
            <a
              className="link link-quiet"
              href="https://www.linkedin.com/company/renderco"
              target="_blank"
              rel="noopener noreferrer"
            >
              LinkedIn
            </a>
            <a
              className="link link-quiet"
              href="https://github.com/render-examples/wrapped-for-linkedin"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
          </nav>
          <p className="footer-copyright">© Render {currentYear()}</p>
        </div>
      </footer>

      {curtain && <PageCurtain onCovered={handleCovered} onDone={() => setCurtain(null)} />}
    </div>
  );
}

export default App;
