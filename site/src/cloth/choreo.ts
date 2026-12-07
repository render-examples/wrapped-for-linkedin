/**
 * Where the sheets are held, frame by frame. The sheets themselves only follow: when a carrier
 * moves, the cloth trails and billows behind it, then settles.
 */

import { flatFrame, type Frame, type Sheet } from '@/cloth/sheet';
import type { Choreography, SheetPose, View } from '@/cloth/scene';

/** A box on the page, in CSS pixels in the window. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A function that reads an element's box in the window, for a lane or a slot. */
export function rectOf(ref: { current: Element | null }): () => Box | null {
  return () => {
    const rect = ref.current?.getBoundingClientRect();
    return rect && rect.width > 0
      ? { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
      : null;
  };
}

type Vec = [number, number, number];

const normalize = (v: Vec): Vec => {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
};

/**
 * A sheet's axes for a direction on the page, leaned back by `lean` and turned by `turn`
 * (radians). The sheet's across axis runs along the direction.
 */
function basis(angle: number, lean: number, turn: number): Pick<Frame, 'u' | 'v' | 'n'> {
  const u0: Vec = [Math.cos(angle), Math.sin(angle), 0];
  const v0: Vec = [-Math.sin(angle), Math.cos(angle), 0];
  // Lean: the top tips away from the viewer.
  const v1 = normalize([v0[0] * Math.cos(lean), v0[1] * Math.cos(lean), -Math.sin(lean)]);
  const n1 = normalize([v0[0] * Math.sin(lean), v0[1] * Math.sin(lean), Math.cos(lean)]);
  // Turn: the leading side swings away.
  const u = normalize([
    u0[0] * Math.cos(turn) - n1[0] * Math.sin(turn),
    u0[1] * Math.cos(turn) - n1[1] * Math.sin(turn),
    u0[2] * Math.cos(turn) - n1[2] * Math.sin(turn),
  ]);
  const n = normalize([
    n1[0] * Math.cos(turn) + u0[0] * Math.sin(turn),
    n1[1] * Math.cos(turn) + u0[1] * Math.sin(turn),
    n1[2] * Math.cos(turn) + u0[2] * Math.sin(turn),
  ]);
  return { u, v: v1, n };
}

// A box on the page, in world units: its center.
function center(box: Box, view: View): [number, number] {
  return view.toWorld(box.x + box.width / 2, box.y + box.height / 2);
}

function offscreen(x: number, y: number, sheet: Sheet, view: View): boolean {
  const reach = Math.hypot(sheet.w, sheet.h) * 0.75;
  return Math.abs(x) > view.width / 2 + reach || Math.abs(y) > view.height / 2 + reach;
}

const hidden = (sheets: readonly Sheet[]): SheetPose[] =>
  sheets.map(() => ({ frame: flatFrame(0, 0), visible: false }));

interface CarouselOptions {
  // The lane the sheets travel along. Set it later with track().
  lane?: () => Box | null;
  // Direction of travel on the page, radians, counterclockwise from the right.
  angle: number;
  // How far the lane recedes from the viewer as it goes, radians. A fanned deck in perspective.
  yaw?: number;
  // The sheets' own turn on the page. The direction of travel by default.
  rotation?: number;
  // Distance between sheet centers, as a multiple of a sheet's length along the lane.
  // Under 1, the sheets overlap.
  spacing: number;
  lean?: number;
  turn?: number;
  // Pixels per second the carousel drifts on its own.
  drift?: number;
  // Loop the sheets end to end. Off, the carousel has a first and a last sheet.
  loop?: boolean;
  // Where along the lane the current position sits: 0 is the lane's center.
  anchor?: number;
  // How much the lane bends, in radians of turn per 1000 pixels of travel. Negative bends
  // clockwise. The sheets turn with it, so the deck fans out on an arc.
  arc?: number;
  // The most each sheet strays from the lane's rotation, in radians, so the deck looks dealt by
  // hand. Each sheet keeps its own stray.
  jitter?: number;
}

// How far a drag can pull sheets off the lane, in pixels, before the pull runs out of give.
const GIVE = 220;

// A steady value from -1 to 1 for a sheet and a channel.
function stray(k: number, channel: number): number {
  const x = Math.sin(k * 127.1 + channel * 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/**
 * Sheets on a lane, like the cloth carousel on Codrops. The position drifts, eases along with
 * scrolling, follows a drag, coasts after a fling, or springs to a target. A drag can also pull
 * the grabbed sheet and its neighbors off the lane, like a rubber band; they spring back on
 * release.
 */
export class Carousel implements Choreography {
  position = 0;
  private velocity = 0;
  // Scroll still to travel. It's spent a little each frame, so a wheel's steps glide.
  private pending = 0;
  private target: number | null = null;
  private targetIndex: number | null = null;
  private dragging = false;
  // The drag's grip: where it started in the window, the sheet nearest it, and how far the
  // pointer has moved since, in window pixels.
  private grip: { x: number; y: number; sheet: number | null; dx: number; dy: number } | null =
    null;
  // The pull off the lane, in world units, chasing its target on an elastic spring.
  private pull: [number, number] = [0, 0];
  private pullVelocity: [number, number] = [0, 0];
  // The last sheet grabbed, kept after release so the pull springs home with the sheets it
  // took, and how much of the pull each sheet carries, eased so a new grab hands it over.
  private held: number | null = null;
  private shares: number[] = [];
  // Seconds since the pointer last moved in a drag. Resting before release spends the fling.
  private rest = 0;
  private tangent: [number, number];
  // Screen pixels per pixel of travel at the grabbed sheet: less where the lane recedes.
  private gripScale: number;
  private readonly options: Required<CarouselOptions>;

  constructor(options: CarouselOptions) {
    this.options = {
      lane: () => null,
      yaw: 0,
      lean: 0.18,
      turn: 0,
      drift: 0,
      loop: true,
      anchor: 0,
      arc: 0,
      jitter: 0,
      rotation: options.angle,
      ...options,
    };
    this.tangent = [Math.cos(options.angle), Math.sin(options.angle)];
    this.gripScale = Math.cos(this.options.yaw);
  }

  // A sheet's length along the lane, given its turn against the direction of travel.
  private extent(sheet: Sheet): number {
    const off = this.options.angle - this.options.rotation;
    return Math.abs(sheet.w * Math.cos(off)) + Math.abs(sheet.h * Math.sin(off));
  }

  /** The lane's direction on the page at the grabbed sheet, where y runs down. */
  get direction(): [number, number] {
    return [this.tangent[0], -this.tangent[1]];
  }

  /** Follow a lane on the page. */
  track(lane: () => Box | null) {
    this.options.lane = lane;
  }

  /** Travel by pixels along the lane, eased over the next few frames, as from a wheel. */
  scrollBy(pixels: number) {
    this.target = null;
    this.targetIndex = null;
    this.pending += pixels;
  }

  /** Start a drag at a point in the window. */
  startDrag(x = 0, y = 0) {
    this.dragging = true;
    this.target = null;
    this.targetIndex = null;
    this.pending = 0;
    this.velocity = 0;
    this.grip = { x, y, sheet: null, dx: 0, dy: 0 };
  }

  /**
   * Follow the pointer: `pixels` along the lane on screen since the last move, and the pointer's
   * whole move since the drag started, for the pull off the lane.
   */
  drag(pixels: number, dt: number, moved?: [number, number]) {
    // The grabbed sheet stays under the pointer, wherever it sits in depth.
    const travel = pixels / this.gripScale;
    this.position += travel;
    // Averaged over the last few moves, so one jumpy event doesn't set the fling.
    if (dt > 0) this.velocity += (travel / dt - this.velocity) * (1 - Math.exp(-dt / 0.06));
    this.rest = 0;
    if (this.grip && moved) [this.grip.dx, this.grip.dy] = moved;
  }

  endDrag() {
    this.dragging = false;
    this.grip = null;
  }

  /** Spring to a sheet, by its index. */
  goTo(index: number) {
    this.targetIndex = index;
  }

  pose(dt: number, _now: number, view: View, sheets: readonly Sheet[]): SheetPose[] {
    const { lane, angle, yaw, rotation, spacing, lean, turn, drift, loop, anchor, arc, jitter } =
      this.options;
    const box = lane();
    if (!box || sheets.length === 0) return hidden(sheets);

    const step = this.extent(sheets[0]) * spacing;
    if (this.targetIndex !== null) this.target = this.targetIndex * step;

    if (this.target !== null) {
      // A critically damped spring: quick to leave, slow to arrive, no overshoot.
      const omega = 7;
      const displacement = this.position - this.target;
      this.velocity += (-2 * omega * this.velocity - omega * omega * displacement) * dt;
      this.position += this.velocity * dt;
    } else if (this.dragging) {
      this.rest += dt;
      if (this.rest > 0.05) this.velocity *= Math.exp(-dt * 20);
    } else {
      const spend = this.pending * (1 - Math.exp(-dt * 7));
      this.pending -= spend;
      this.velocity *= Math.exp(-dt * 2.2);
      this.position += (drift + this.velocity) * dt + spend;
    }

    const loopLength = step * sheets.length;
    const [cx, cy] = center(box, view);
    const start = anchor * Math.hypot(box.width, box.height) * 0.5;
    const bend = arc / 1000;
    // A point on the lane, `d` pixels from its center, on the page plane, and its heading.
    const onLane = (d: number): [number, number, number] => {
      const heading = angle + bend * d;
      if (Math.abs(bend) < 1e-6) return [d * Math.cos(angle), d * Math.sin(angle), heading];
      return [
        (Math.sin(heading) - Math.sin(angle)) / bend,
        (Math.cos(angle) - Math.cos(heading)) / bend,
        heading,
      ];
    };

    const placed = sheets.map((_, k) => {
      let s = k * step - this.position;
      let snap = false;
      if (loop) {
        const wrapped =
          ((((s + loopLength / 2) % loopLength) + loopLength) % loopLength) - loopLength / 2;
        snap = Math.abs(wrapped - s) > 1;
        s = wrapped;
      }
      const [px, py, heading] = onLane(s + start);
      return {
        x: cx + Math.cos(yaw) * px,
        y: cy + Math.cos(yaw) * py,
        z: -Math.sin(yaw) * (s + start),
        heading,
        snap,
      };
    });

    this.stretch(dt, view, placed);
    const grabbed = this.grip?.sheet ?? this.held;
    const reach = Math.hypot(...this.pull) / GIVE;
    const handover = 1 - Math.exp(-dt * 10);

    return sheets.map((sheet, k) => {
      const { x: lx, y: ly, z: lz, heading, snap } = placed[k];
      // Sheets near the grabbed one come along with the pull, the grabbed one most.
      let gap = grabbed === null ? Infinity : Math.abs(k - grabbed);
      if (loop) gap = Math.min(gap, sheets.length - gap);
      const aimShare = Math.exp(-(gap * gap) / 4);
      const previous = this.shares[k] ?? aimShare;
      const share = previous + (aimShare - previous) * handover;
      this.shares[k] = share;
      const x = lx + this.pull[0] * share;
      const y = ly + this.pull[1] * share;
      const z = lz + reach * share * 80;
      // In-plane strays can be generous. Lean and turn tilt the sheet's plane, so they stay small
      // enough that neighbors never cut through each other.
      const axes = basis(
        rotation + (heading - angle) + jitter * stray(k, 1),
        lean + jitter * 0.3 * stray(k, 2),
        turn + jitter * 0.3 * stray(k, 3),
      );
      const visible = !offscreen(x, y, sheet, view);
      return { frame: { c: [x, y, z], ...axes }, visible, snap: snap && !visible };
    });
  }

  // Find the grabbed sheet, aim the pull at the pointer's move across the lane, and spring
  // toward it, or back to the lane once the drag ends.
  private stretch(
    dt: number,
    view: View,
    placed: { x: number; y: number; z: number; heading: number }[],
  ): void {
    const grip = this.grip;
    if (grip && grip.sheet === null) {
      const [gx, gy] = view.toWorld(grip.x, grip.y);
      let best = Infinity;
      placed.forEach(({ x, y }, k) => {
        const distance = Math.hypot(x - gx, y - gy);
        if (distance < best) {
          best = distance;
          grip.sheet = k;
        }
      });
      this.held = grip.sheet;
    }
    let aim: [number, number] = [0, 0];
    if (grip && grip.sheet !== null) {
      const { heading, z } = placed[grip.sheet];
      this.tangent = [Math.cos(heading), Math.sin(heading)];
      const depth = view.eye > z ? view.eye / (view.eye - z) : 1;
      this.gripScale = Math.cos(this.options.yaw) * depth;
      // The pointer's move across the lane, at the grabbed sheet's depth. It follows closely at
      // first, then stiffens.
      const mx = grip.dx / depth;
      const my = -grip.dy / depth;
      const along = mx * this.tangent[0] + my * this.tangent[1];
      const ax = mx - along * this.tangent[0];
      const ay = my - along * this.tangent[1];
      const length = Math.hypot(ax, ay);
      if (length > 0) {
        const give = GIVE * Math.tanh(length / (GIVE * 1.1));
        aim = [(ax / length) * give, (ay / length) * give];
      }
    }
    // An underdamped spring, so a released pull swings past the lane and wobbles home over about
    // a second. Held, it keeps up with the pointer.
    const omega = grip ? 18 : 9;
    const damping = 2 * (grip ? 0.7 : 0.32) * omega;
    for (const i of [0, 1] as const) {
      this.pullVelocity[i] +=
        (-omega * omega * (this.pull[i] - aim[i]) - damping * this.pullVelocity[i]) * dt;
      this.pull[i] += this.pullVelocity[i] * dt;
    }
  }
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const clamp01 = (t: number) => Math.min(Math.max(t, 0), 1);

/**
 * Layers of wrapping paper sweep in from the right, one over another, until the top one covers
 * the page. Then they peel away to the left, top first, unwrapping the page under them.
 * `onCovered` fires once the page is hidden, so the page under it can change. The last sheet is
 * the top layer, and it must cover the window.
 */
export class Curtain implements Choreography {
  private start: number | null = null;
  private covered = false;
  private done = false;
  // Timings, in seconds: a layer's sweep in, the hold while the page is covered, a layer's peel
  // away, and the delay between layers.
  static readonly IN = 0.72;
  static readonly HOLD = 0.16;
  static readonly OUT = 0.78;
  static readonly STAGGER = 0.11;
  private onCovered: () => void = () => {};
  private onDone: () => void = () => {};

  listen(onCovered: () => void, onDone: () => void) {
    this.onCovered = onCovered;
    this.onDone = onDone;
  }

  pose(_dt: number, now: number, view: View, sheets: readonly Sheet[]): SheetPose[] {
    if (this.start === null) this.start = now;
    const t = (now - this.start) / 1000;
    const { IN, HOLD, OUT, STAGGER } = Curtain;
    const top = sheets.length - 1;
    const coveredAt = top * STAGGER + IN;
    const outAt = coveredAt + HOLD;
    const doneAt = outAt + top * STAGGER + OUT;

    if (!this.covered && t >= coveredAt + 0.04) {
      this.covered = true;
      this.onCovered();
    }
    if (!this.done && t >= doneAt) {
      this.done = true;
      this.onDone();
    }

    return sheets.map((sheet, k) => {
      const under = top - k;
      const travel = view.width / 2 + Math.hypot(sheet.w, sheet.h) / 2;
      const enter = easeInOut(clamp01((t - k * STAGGER) / IN));
      // The top layer leaves first.
      const leave = easeInOut(clamp01((t - outAt - under * STAGGER) / OUT));
      const x = travel * (1 - enter) - travel * leave;
      // Lower layers sit a little askew, so their edges show as they come and go.
      const tilt = under * (k % 2 ? 0.07 : -0.09);
      const lift = under * (k % 2 ? 1 : -1) * view.height * 0.05;
      // Each layer rolls into its travel and swings back, and arcs a little on the way.
      const roll = (1 - enter) * 0.12 - leave * 0.14;
      const arc = Math.sin(Math.PI * enter) * 0.04 + Math.sin(Math.PI * leave) * 0.05;
      const y = lift + (Math.sin(Math.PI * (1 - enter)) - Math.sin(Math.PI * leave)) * 40;
      const axes = basis(tilt + roll, 0.04 + arc, 0.08 * (1 - enter) - 0.1 * leave);
      return {
        frame: { c: [x, y, k * 6], ...axes },
        visible: !this.done && enter > 0 && leave < 1,
      };
    });
  }
}

/** Where one sheet rests in a Scatter, relative to the box. */
export interface Slot {
  // From -1 to 1 across and down the box, from its center. y runs up.
  x: number;
  y: number;
  // Toward the viewer, in pixels. Nearer sheets drift more with the scroll.
  z: number;
  angle: number;
  lean: number;
  turn: number;
}

/**
 * Sheets tossed around a box: they fly in from below when the box comes on screen, land in their
 * slots, sway, and drift with the scroll.
 */
export class Scatter implements Choreography {
  private box: () => Box | null = () => null;
  private start: number | null = null;
  private drift = 0;
  private driftVelocity = 0;
  private readonly slots: Slot[];

  constructor(slots: Slot[]) {
    this.slots = slots;
  }

  /** Scatter the sheets around a box on the page. */
  track(box: () => Box | null) {
    this.box = box;
  }

  /** The page scrolled by pixels. The sheets lag behind and catch up. */
  scrollBy(pixels: number) {
    this.driftVelocity += pixels * 6;
  }

  pose(dt: number, now: number, view: View, sheets: readonly Sheet[]): SheetPose[] {
    const box = this.box();
    if (!box) return hidden(sheets);
    const [cx, cy] = center(box, view);
    const onScreen = box.y < view.height && box.y + box.height > 0;
    if (this.start === null && onScreen) this.start = now;
    const t = view.still ? Infinity : this.start === null ? 0 : (now - this.start) / 1000;
    const clock = now / 1000;

    // A spring that pulls the drift back to rest.
    this.driftVelocity += (-60 * this.drift - 12 * this.driftVelocity) * dt;
    this.drift += this.driftVelocity * dt;

    return sheets.map((sheet, k) => {
      const slot = this.slots[k % this.slots.length];
      const land = easeOut(clamp01((t - 0.09 * k) / 1.5));
      const fall = (1 - land) * view.height * 0.7;
      const phase = k * 1.7;
      const sway = Math.sin(clock * 0.7 + phase) * 0.04;
      const bob = Math.sin(clock * 0.9 + phase) * 6;
      const depth = 1 + slot.z / 300;
      const x = cx + (slot.x * box.width) / 2;
      const y = cy + (slot.y * box.height) / 2 - fall + bob - this.drift * depth;
      const spin = (1 - land) * (k % 2 ? 0.45 : -0.45);
      const axes = basis(slot.angle + sway + spin, slot.lean, slot.turn + sway * 2);
      return {
        frame: { c: [x, y, slot.z], ...axes },
        visible: land > 0 && !offscreen(x, y, sheet, view),
      };
    });
  }
}
