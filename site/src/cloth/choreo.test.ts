import { describe, expect, it } from 'vitest';
import { Carousel } from '@/cloth/choreo';
import type { View } from '@/cloth/scene';
import type { Sheet } from '@/cloth/sheet';

const DT = 1 / 60;
const view: View = {
  width: 1440,
  height: 900,
  still: false,
  eye: 450 / Math.tan((14 * Math.PI) / 180),
  toWorld: (x, y) => [x - 720, 450 - y],
};
const sheets = Array.from({ length: 8 }, () => ({ w: 320, h: 400 }) as unknown as Sheet);

function deck() {
  return new Carousel({
    lane: () => ({ x: 374, y: 342, width: 1066, height: 612 }),
    angle: 1.0,
    yaw: -0.62,
    rotation: 0.7,
    spacing: 0.6,
    turn: -0.42,
    arc: -1.05,
    jitter: 0.13,
  });
}

const centers = (carousel: Carousel) =>
  carousel.pose(DT, 0, view, sheets).map(({ frame }) => frame.c);

describe('Carousel pull', () => {
  it('springs home from a pull without a jump, swinging past the lane once or twice', () => {
    const carousel = deck();
    const rest = centers(carousel);

    carousel.startDrag(1000, 600);
    for (let i = 1; i <= 20; i++) {
      carousel.drag(0, DT, [-8 * i, -8 * i]);
      centers(carousel);
    }
    let before = centers(carousel);
    const pulled = before.map((c, k) => Math.hypot(c[0] - rest[k][0], c[1] - rest[k][1]));
    const grabbed = pulled.indexOf(Math.max(...pulled));
    expect(pulled[grabbed]).toBeGreaterThan(60);
    const direction = [
      (before[grabbed][0] - rest[grabbed][0]) / pulled[grabbed],
      (before[grabbed][1] - rest[grabbed][1]) / pulled[grabbed],
    ];

    carousel.endDrag();
    let largestStep = 0;
    let deepestSwing = 0;
    for (let frame = 0; frame < 150; frame++) {
      const now = centers(carousel);
      now.forEach((c, k) => {
        largestStep = Math.max(largestStep, Math.hypot(c[0] - before[k][0], c[1] - before[k][1]));
      });
      const offset =
        (now[grabbed][0] - rest[grabbed][0]) * direction[0] +
        (now[grabbed][1] - rest[grabbed][1]) * direction[1];
      deepestSwing = Math.min(deepestSwing, offset);
      before = now;
    }

    expect(largestStep).toBeLessThan(pulled[grabbed] * 0.2);
    expect(deepestSwing).toBeLessThan(-pulled[grabbed] * 0.15);
    const settled = before[grabbed];
    expect(Math.hypot(settled[0] - rest[grabbed][0], settled[1] - rest[grabbed][1])).toBeLessThan(
      pulled[grabbed] * 0.05,
    );
  });

  it("doesn't fling when the pointer rests before release", () => {
    const carousel = deck();
    carousel.startDrag(1000, 600);
    for (let i = 0; i < 10; i++) {
      carousel.drag(-30, DT);
      centers(carousel);
    }
    for (let i = 0; i < 20; i++) centers(carousel);
    carousel.endDrag();
    const released = carousel.position;
    for (let i = 0; i < 60; i++) centers(carousel);
    expect(Math.abs(carousel.position - released)).toBeLessThan(20);
  });
});
