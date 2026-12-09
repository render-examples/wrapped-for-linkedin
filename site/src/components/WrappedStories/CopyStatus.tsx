import React from 'react';
import '@styles/SharePrompt.css';

export type CopyStatusValue = 'idle' | 'copied' | 'failed';

interface CopyStatusProps {
  status: CopyStatusValue;
  text: string;
}

/**
 * Show whether the post text was copied. When the copy failed, show the text so the user can copy it.
 */
export const CopyStatus: React.FC<CopyStatusProps> = ({ status, text }) => (
  <>
    <p className="instructions-copied" role="status">
      {status === 'copied' && 'Post text copied. Paste it into your post if it is empty.'}
      {status === 'failed' && 'We could not copy the post text. Copy it from the box below.'}
    </p>
    {status === 'failed' && (
      <textarea
        className="phone-share-text"
        readOnly
        value={text}
        aria-label="Post text"
        rows={5}
        onFocus={(event) => event.currentTarget.select()}
      />
    )}
  </>
);
