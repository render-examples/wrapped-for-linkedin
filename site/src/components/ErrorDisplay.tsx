import React from 'react';
import '@styles/ErrorDisplay.css';

interface ErrorDisplayProps {
  error: string;
  onRetry?: () => void;
}

export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({ error, onRetry }) => (
  <section className="container error-container" role="alert">
    <h2 className="error-title">We couldn’t show your year</h2>
    <p className="error-message">{error}</p>
    {onRetry && (
      <button className="button primary retry-button" onClick={onRetry}>
        Try again
      </button>
    )}
  </section>
);
