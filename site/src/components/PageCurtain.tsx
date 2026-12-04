import React, { useEffect, useMemo, useState } from 'react';
import { ClothCanvas } from '@components/ClothCanvas';
import { Curtain } from '@/cloth/choreo';
import { curtainSheets } from '@/wraps/curtain';
import '@styles/PageCurtain.css';

interface PageCurtainProps {
  // Swap the page under the curtain here.
  onCovered: () => void;
  onDone: () => void;
}

/**
 * A page transition that unwraps the page: layers of wrapping paper sweep in until the page is
 * covered, the page changes under them, and they peel away again, top first.
 */
export const PageCurtain: React.FC<PageCurtainProps> = ({ onCovered, onDone }) => {
  const [failed, setFailed] = useState(false);
  const choreography = useMemo(() => new Curtain(), []);
  const [sources] = useState(curtainSheets);

  useEffect(() => choreography.listen(onCovered, onDone), [choreography, onCovered, onDone]);

  // Without WebGL, swap the page at once.
  useEffect(() => {
    if (!failed) return;
    onCovered();
    onDone();
  }, [failed, onCovered, onDone]);

  return (
    <div className="page-curtain" aria-hidden="true">
      <ClothCanvas
        fixed
        stacked
        sources={sources}
        choreography={choreography}
        shadow={0.16}
        onUnsupported={() => setFailed(true)}
      />
    </div>
  );
};
