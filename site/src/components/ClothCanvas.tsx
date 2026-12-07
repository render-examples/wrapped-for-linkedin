import React, { useEffect, useEffectEvent, useRef } from 'react';
import { ClothScene, type Choreography, type SheetSource } from '@/cloth/scene';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import '@styles/ClothCanvas.css';

interface ClothCanvasProps {
  sources: SheetSource[];
  choreography: Choreography;
  // Fill the window instead of the parent element.
  fixed?: boolean;
  className?: string;
  shadow?: number;
  // Show the grab cursor over the sheets. The choreography handles the drag.
  grabbable?: boolean;
  // Draw the sheets as layers, each over the ones before it.
  stacked?: boolean;
  onUnsupported?: () => void;
}

// Over these, the pointer means the control, not the sheet under it.
export const CLOTH_CONTROLS = 'a, button, input, label, [role="alert"]';

/**
 * A canvas of cloth sheets. It fills its parent (or the window) and ignores the pointer itself;
 * it listens on the window, so the page over it stays interactive and the pointer still brushes
 * the sheets.
 */
export const ClothCanvas: React.FC<ClothCanvasProps> = ({
  sources,
  choreography,
  fixed = false,
  className,
  shadow,
  grabbable = false,
  stacked = false,
  onUnsupported,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<ClothScene | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const handleUnsupported = useEffectEvent(() => onUnsupported?.());
  const initial = useEffectEvent(() => ({ sources, choreography }));
  const isGrabbable = useEffectEvent(() => grabbable);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let scene: ClothScene;
    try {
      scene = new ClothScene(canvas, reducedMotion);
    } catch (error) {
      console.warn('Cloth unavailable:', error);
      handleUnsupported();
      return;
    }
    sceneRef.current = scene;
    const first = initial();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      scene.resize(rect.width, rect.height);
    };
    resize();
    scene.setSheets(first.sources);
    scene.setChoreography(first.choreography);

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const root = document.documentElement;
    const overSheet = (event: PointerEvent) =>
      !(event.target as Element).closest?.(CLOTH_CONTROLS) &&
      scene.hitTest(event.clientX, event.clientY);
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      scene.movePointer(event.clientX, event.clientY);
      if (isGrabbable() && root.dataset.cloth !== 'grabbing') {
        root.dataset.cloth = overSheet(event) ? 'grab' : '';
      }
    };
    const leave = () => {
      scene.leavePointer();
      if (root.dataset.cloth === 'grab') root.dataset.cloth = '';
    };
    // The sheets drift under a still pointer, so check again on press. This listens in the
    // capture phase, so it runs before the choreography's own press handler.
    const press = (event: PointerEvent) => {
      if (!isGrabbable() || event.pointerType === 'touch') return;
      root.dataset.cloth = overSheet(event) ? 'grab' : '';
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', press, { capture: true });
    document.addEventListener('pointerleave', leave);

    // Draw only while on screen.
    const visibility = new IntersectionObserver(([entry]) =>
      entry.isIntersecting ? scene.start() : scene.stop(),
    );
    visibility.observe(canvas);

    return () => {
      observer.disconnect();
      visibility.disconnect();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', press, { capture: true });
      document.removeEventListener('pointerleave', leave);
      if (root.dataset.cloth === 'grab') root.dataset.cloth = '';
      scene.dispose();
      sceneRef.current = null;
    };
  }, [reducedMotion]);

  useEffect(() => {
    sceneRef.current?.setSheets(sources);
  }, [sources]);

  // This runs after the mount effect, so a new scene also gets the props.
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (shadow !== undefined) scene.shadowAlpha = shadow;
    scene.stacked = stacked;
  }, [shadow, stacked, reducedMotion]);

  useEffect(() => {
    sceneRef.current?.setChoreography(choreography);
  }, [choreography]);

  return (
    <canvas
      ref={canvasRef}
      className={['cloth-canvas', fixed && 'cloth-canvas-fixed', className]
        .filter(Boolean)
        .join(' ')}
      aria-hidden="true"
    />
  );
};
