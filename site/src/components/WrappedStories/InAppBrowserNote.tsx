import React from 'react';
import { isLinkedInInAppBrowser } from '@utils/webShare';

/**
 * In the LinkedIn app browser, tell the user to open the page in their browser. Render nothing elsewhere.
 */
export const InAppBrowserNote: React.FC = () =>
  isLinkedInInAppBrowser() ? (
    <div className="instructions-content">
      <p className="instructions-text">
        <b>Open this page in your browser to share your cards.</b> The LinkedIn app browser can fail
        to save files.
      </p>
    </div>
  ) : null;
