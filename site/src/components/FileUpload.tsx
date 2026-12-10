import React, { useCallback, useRef, useState } from 'react';
import { ErrorCode, useDropzone, type FileRejection } from 'react-dropzone';
import type { ParsedExcelData } from '@utils/excel/types';
import { useCache } from '@/hooks/useCache';
import { useSampleData } from '@/hooks/useSampleData';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { BurnText } from '@components/BurnText';
import { HeroWraps } from '@components/HeroWraps';
import { BRAND } from '@/art/palette';
import { isTouchDevice } from '@utils/webShare';
import '@styles/FileUpload.css';

// Real exports are under 200 KB.
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ANALYTICS_URL =
  'https://www.linkedin.com/analytics/creator/content/?metricType=ENGAGEMENTS&timeRange=past_365_days';

const REJECTION_MESSAGES: Record<string, string> = {
  [ErrorCode.FileTooLarge]:
    'This file is larger than 10 MB. A LinkedIn analytics export is smaller.',
  [ErrorCode.FileInvalidType]:
    'Upload an Excel (.xlsx) file. Export it from your LinkedIn analytics.',
  [ErrorCode.TooManyFiles]: 'Upload one file at a time.',
};

function rejectionMessage(rejections: FileRejection[]): string {
  const code = rejections[0]?.errors[0]?.code;
  return (code && REJECTION_MESSAGES[code]) || REJECTION_MESSAGES[ErrorCode.FileInvalidType];
}

interface FileUploadProps {
  onDataLoaded: (data: ParsedExcelData) => void;
  onError: (message: string) => void;
  error: string | null;
  onDismissError: () => void;
}

const Flow: React.FC<{ delay: number; className: string; children: React.ReactNode }> = ({
  delay,
  className,
  children,
}) => (
  <div
    className={`lift-in ${className}`}
    style={{ '--delay': `${delay}ms` } as React.CSSProperties}
  >
    {children}
  </div>
);

export const FileUpload: React.FC<FileUploadProps> = ({
  onDataLoaded,
  onError,
  error,
  onDismissError,
}) => {
  const touch = isTouchDevice();
  const compact = useMediaQuery('(max-width: 1023px)');
  const laneRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const [isReading, setIsReading] = useState(false);
  const [clothUnsupported, setClothUnsupported] = useState(false);
  const { save: saveToCache } = useCache();

  const sampleData = useSampleData(onDataLoaded, (sampleError) => onError(sampleError.message));

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      setIsReading(true);
      onDismissError();
      try {
        const { processExcelFile } = await import('@utils/excel/excelProcessor');
        const data = await processExcelFile(acceptedFiles[0]);
        saveToCache(data);
        onDataLoaded(data);
      } catch (processError) {
        const errorMessage =
          processError instanceof Error ? processError.message : 'Failed to process file';
        console.error('Error processing file:', processError);
        onError(errorMessage);
      } finally {
        setIsReading(false);
      }
    },
    [saveToCache, onDataLoaded, onError, onDismissError],
  );

  const isBusy = sampleData.isLoading || isReading;

  // The whole landing page takes a drop. The button opens the file picker.
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
    },
    maxSize: MAX_FILE_SIZE,
    maxFiles: 1,
    multiple: false,
    noClick: true,
    noKeyboard: true,
    onDropRejected: (rejections) => onError(rejectionMessage(rejections)),
    disabled: isBusy,
  });

  return (
    <section {...getRootProps({ className: 'landing' })} aria-labelledby="landing-title">
      <input {...getInputProps()} aria-label="LinkedIn analytics file" />
      <div className="landing-grid" aria-hidden="true" />
      <div ref={laneRef} className="landing-lane" aria-hidden="true" />
      {!clothUnsupported && (
        <HeroWraps
          laneRef={compact ? bandRef : laneRef}
          compact={compact}
          onUnsupported={() => setClothUnsupported(true)}
        />
      )}

      <div className="container landing-inner">
        <div className="landing-copy">
          <h1 className="landing-title" id="landing-title">
            <BurnText
              lines={['Your LinkedIn', 'year, wrapped.']}
              burn={[BRAND.vermilion, BRAND.pink]}
            />
          </h1>

          <Flow delay={420} className="landing-lede">
            <p>Drop in your LinkedIn analytics export and get your year back as cards to post.</p>
          </Flow>

          <Flow delay={620} className="landing-actions">
            <a
              className="button secondary"
              href={ANALYTICS_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open your analytics ↗
            </a>
            <button className="button primary" onClick={open} disabled={isBusy}>
              {isReading ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Reading your file…
                </>
              ) : (
                <>
                  <svg
                    className="button-icon"
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M8 10.5V2.5M4.75 5.75 8 2.5l3.25 3.25M2.5 10v3.5h11V10" />
                  </svg>
                  Upload
                </>
              )}
            </button>
          </Flow>

          <Flow delay={660} className="landing-sample">
            <button
              className="link link-underline"
              onClick={sampleData.loadSampleData}
              disabled={isBusy}
              aria-busy={sampleData.isLoading}
            >
              {sampleData.isLoading ? 'Loading sample…' : 'Try it with sample data'}
            </button>
          </Flow>

          {error && (
            <div className="landing-error" role="alert">
              <p>{error}</p>
              <button className="link link-quiet" onClick={onDismissError}>
                Dismiss
              </button>
            </div>
          )}

          <div ref={bandRef} className="landing-band" aria-hidden="true" />

          <Flow delay={820} className="landing-foot">
            <h2 className="landing-steps-title">
              <b>How to export your LinkedIn data</b>
            </h2>
            <ol className="landing-steps">
              <li>
                <span className="landing-step-index">1</span>
                <span>
                  <a
                    className="link link-quiet landing-step-title"
                    href={ANALYTICS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open your analytics ↗
                  </a>
                </span>
              </li>
              {touch && (
                <li>
                  <span className="landing-step-index">2</span>
                  <span>
                    <span className="landing-step-title">
                      Tap <b>7 days</b> and change <br></br> the date range to <b>365 days</b>
                    </span>
                  </span>
                </li>
              )}
              <li>
                <span className="landing-step-index">{touch ? 3 : 2}</span>
                <span>
                  <span className="landing-step-title">Click Export</span>
                </span>
              </li>
              <li>
                <span className="landing-step-index">{touch ? 4 : 3}</span>
                <span>
                  <span className="landing-step-title">
                    {touch ? 'Tap Upload and choose the file' : 'Upload analytics here'}
                  </span>
                </span>
              </li>
            </ol>
            <p className="landing-demo">
              <a
                className="link"
                href="https://youtu.be/HGn5hnNFuTw"
                target="_blank"
                rel="noopener noreferrer"
              >
                Watch the demo
              </a>
              .
            </p>
            <div className="landing-hint">
              <p>
                {touch
                  ? 'Open your analytics in your browser, export your .xlsx file, then tap `Upload` above. The LinkedIn app cannot export the file. If the app opens, press and hold `Open your analytics` and choose Open in New Tab.'
                  : 'Export your .xlsx file from LinkedIn, then click `Upload` above or drop the file anywhere on this page.'}
              </p>
              <p className="landing-privacy">
                Everything runs in your browser, so your data is safe.{' '}
                <a
                  className="link"
                  href="https://github.com/render-examples/wrapped-for-linkedin/blob/main/site/src/utils/excel/excelProcessor.ts"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Read the source
                </a>
              </p>
            </div>
          </Flow>
        </div>
      </div>

      {isDragActive && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-window">
            <span className="drop-window-handle drop-window-handle-tl" />
            <span className="drop-window-handle drop-window-handle-tr" />
            <span className="drop-window-handle drop-window-handle-bl" />
            <span className="drop-window-handle drop-window-handle-br" />
            <p className="drop-window-title">Drop to unwrap</p>
          </div>
        </div>
      )}
    </section>
  );
};
