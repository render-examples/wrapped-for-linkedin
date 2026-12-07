import React, { useEffect, useMemo, useState } from 'react';
import { CLOTH_CONTROLS, ClothCanvas } from '@components/ClothCanvas';
import { Carousel, rectOf } from '@/cloth/choreo';
import { WRAP_ASPECT, wrapCanvas, type WrapId } from '@/wraps/patterns';

// The order the sheets come by in: mostly reactions, with icon prints and abstract ones between.
const HERO_WRAPS: WrapId[] = [
  'hearts',
  'reactions',
  'people',
  'thumbs',
  'waves',
  'claps',
  'bells',
  'support',
  'confetti',
  'faces',
  'posts',
  'bulbs',
  'dots',
  'globes',
];

// A drag must move this far before it takes over from the page.
const SLOP = 5;

interface HeroWrapsProps {
  // The lane the sheets travel along.
  laneRef: React.RefObject<HTMLElement | null>;
  compact: boolean;
  onUnsupported?: () => void;
}

/**
 * The landing page's carousel of wrapping paper: a fanned deck on a gentle arc, receding into the
 * distance. It drifts on its own, glides with the wheel or the page's scroll, and follows a drag,
 * coasting after a fling. A drag can stretch the sheets off the arc; they spring back.
 */
export const HeroWraps: React.FC<HeroWrapsProps> = ({ laneRef, compact, onUnsupported }) => {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  // Sheets size to the lane on phones and to the window on desktop.
  useEffect(() => {
    const lane = laneRef.current;
    if (!lane) return;
    const observer = new ResizeObserver(([entry]) => {
      const { height } = entry.contentRect;
      const sheetHeight = Math.round(
        compact
          ? Math.min(height * 0.72, 340)
          : Math.min(window.innerHeight * 0.5, 500, window.innerWidth * 0.3),
      );
      setSize((current) =>
        current && Math.abs(current.height - sheetHeight) < 8
          ? current
          : { width: Math.round(sheetHeight * WRAP_ASPECT), height: sheetHeight },
      );
    });
    observer.observe(lane);
    return () => observer.disconnect();
  }, [laneRef, compact]);

  const carousel = useMemo(
    () =>
      compact
        ? new Carousel({
            angle: 0.1,
            yaw: 0.42,
            rotation: 0.16,
            spacing: 0.72,
            lean: 0.12,
            turn: 0.18,
            drift: -26,
          })
        : new Carousel({
            angle: 1.0,
            yaw: -0.62,
            rotation: 0.7,
            spacing: 0.6,
            lean: 0.12,
            turn: -0.42,
            drift: -26,
            arc: -1.05,
            jitter: 0.13,
          }),
    [compact],
  );

  useEffect(() => carousel.track(rectOf(laneRef)), [carousel, laneRef]);

  const sources = useMemo(
    () =>
      size
        ? HERO_WRAPS.map((id) => ({
            key: id,
            image: wrapCanvas(id),
            width: size.width,
            height: size.height,
          }))
        : [],
    [size],
  );

  // The wheel glides the deck along. On a phone, the page's own scroll does.
  useEffect(() => {
    const wheel = (event: WheelEvent) => {
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      carousel.scrollBy(-(event.deltaY + event.deltaX) * scale * 0.9);
    };
    let last = window.scrollY;
    const scroll = () => {
      carousel.scrollBy(-(window.scrollY - last) * 1.2);
      last = window.scrollY;
    };
    window.addEventListener('wheel', wheel, { passive: true });
    if (compact) window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('scroll', scroll);
    };
  }, [carousel, compact]);

  // A drag that starts on a sheet, or runs along the lane, moves the deck with the pointer.
  useEffect(() => {
    const root = document.documentElement;
    let start: { x: number; y: number; onSheet: boolean } | null = null;
    let last = { x: 0, y: 0, t: 0 };
    let claimed = false;

    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const target = event.target as Element;
      if (!target.closest('.landing')) return;
      if (target.closest(CLOTH_CONTROLS)) return;
      start = { x: event.clientX, y: event.clientY, onSheet: root.dataset.cloth === 'grab' };
      last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
      claimed = false;
    };
    const move = (event: PointerEvent) => {
      if (!start) return;
      const [ax, ay] = carousel.direction;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!claimed) {
        const onLane = Math.abs(dx * ax + dy * ay);
        const across = Math.abs(dx * ay - dy * ax);
        if (Math.hypot(dx, dy) < SLOP) return;
        // On a phone, a drag across the lane is the page scrolling.
        if (!start.onSheet && onLane < across) {
          start = null;
          return;
        }
        claimed = true;
        carousel.startDrag(start.x, start.y);
        root.dataset.cloth = 'grabbing';
      }
      event.preventDefault();
      const step = (event.clientX - last.x) * ax + (event.clientY - last.y) * ay;
      carousel.drag(-step, (event.timeStamp - last.t) / 1000, [dx, dy]);
      last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
    };
    const up = () => {
      if (claimed) {
        carousel.endDrag();
        root.dataset.cloth = '';
      }
      claimed = false;
      start = null;
    };
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [carousel]);

  return (
    <ClothCanvas
      sources={sources}
      choreography={carousel}
      fixed={!compact}
      grabbable
      onUnsupported={onUnsupported}
    />
  );
};
