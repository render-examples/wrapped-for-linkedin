/**
 * A sheet of wrapping paper as cloth, after Codrops' DomGL Cloth.
 *
 * Particles are joined by XPBD distance constraints: stiff along the weave, a little give on the
 * diagonals, more on the bends. The center is pinned to a moving frame (its carrier). Every other
 * particle springs back toward its place on the flat sheet, tries to keep the carrier's speed,
 * and meets air on its face, so a moving sheet trails and billows, then settles flat. The pointer
 * pushes the sheet like a brush, by velocity over a soft area, never by grabbing a point, so the
 * sheet can't be pinched or knotted.
 *
 * Units are CSS pixels, so a sheet laid flat at z = 0 is the size of its box on the page.
 */

// Pull toward the flat sheet, per second squared, easing off past REACH of the height.
export const STARCH = 42;
const REACH = 0.28;
const BEYOND = 0.12;
// Pull toward the carrier's velocity, per second.
const HOLD = 8;
// Air on the face, and plain damping.
const DRAG = 11;
const DAMP = 0.8;
// Gusts grow with the carrier's speed, up to GALE, and never quite stop.
const EDDY = 0.09;
const GALE = 1400;
export const BREEZE = 10;
// The fastest a carrier can tow the sheet, and the fastest that speed can change.
const CARRY = 2200;
const JOLT = 16000;
// The pointer's brush.
const BRUSH = 22;
const PRESS = 0.6;
// XPBD compliance: none along the weave, a little on the diagonals, more on the bends.
const SHEAR = 5e-7;
const BEND = 2.5e-5;
const SUBSTEPS = 6;
// Particles within this many cells of the center are pinned to the carrier.
const CROWN = 1.5;

/** Where the sheet is held: its center, its across and up axes, and its face normal. */
export interface Frame {
  c: [number, number, number];
  u: [number, number, number];
  v: [number, number, number];
  n: [number, number, number];
}

export interface Brush {
  // The pointer on the page, in world units, and its velocity.
  x: number;
  y: number;
  vx: number;
  vy: number;
  reach: number;
}

export function flatFrame(x: number, y: number, z = 0): Frame {
  return { c: [x, y, z], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] };
}

export class Sheet {
  readonly nx: number;
  readonly ny: number;
  private readonly count: number;
  readonly w: number;
  readonly h: number;
  readonly pos: Float32Array;
  private readonly prev: Float32Array;
  private readonly vel: Float32Array;
  private readonly normal: Float32Array;
  private readonly home: Float32Array;
  private readonly inv: Float32Array;
  private readonly gust: Float32Array;
  private readonly a: Uint16Array;
  private readonly b: Uint16Array;
  private readonly rest: Float32Array;
  private readonly soft: Float32Array;
  private frame: Frame = flatFrame(0, 0);
  private felt: [number, number, number] = [0, 0, 0];
  private placed = false;
  // How hard the sheet pulls back to flat, and how much it moves in still air.
  starch = STARCH;
  breeze = BREEZE;

  constructor(w: number, h: number, nx = 16, ny = 20) {
    this.w = w;
    this.h = h;
    this.nx = nx;
    this.ny = ny;
    this.count = nx * ny;
    this.pos = new Float32Array(this.count * 3);
    this.prev = new Float32Array(this.count * 3);
    this.vel = new Float32Array(this.count * 3);
    this.normal = new Float32Array(this.count * 3);
    this.home = new Float32Array(this.count * 2);
    this.inv = new Float32Array(this.count);
    this.gust = new Float32Array(this.count);

    const dx = w / (nx - 1);
    const dy = h / (ny - 1);
    const ring = new Float32Array(this.count);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        const hx = i * dx - w / 2;
        const hy = h / 2 - j * dy;
        this.home[k * 2] = hx;
        this.home[k * 2 + 1] = hy;
        ring[k] = Math.hypot(hx / dx, hy / dy);
        this.inv[k] = ring[k] <= CROWN ? 0 : 1;
      }
    }

    const links: [number, number, number, number][] = [];
    const link = (i0: number, j0: number, i1: number, j1: number, soft: number) => {
      if (i1 < 0 || i1 >= nx || j1 >= ny) return;
      const rest = Math.hypot((i1 - i0) * dx, (j1 - j0) * dy);
      links.push([j0 * nx + i0, j1 * nx + i1, rest, soft]);
    };
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        link(i, j, i + 1, j, 0);
        link(i, j, i, j + 1, 0);
        link(i, j, i + 1, j + 1, SHEAR);
        link(i, j, i - 1, j + 1, SHEAR);
        link(i, j, i + 2, j, BEND);
        link(i, j, i, j + 2, BEND);
      }
    }
    // Solve from the pin outward, so each pass carries the pin's hold to the edges.
    links.sort((p, q) => Math.min(ring[p[0]], ring[p[1]]) - Math.min(ring[q[0]], ring[q[1]]));
    this.a = Uint16Array.from(links, (l) => l[0]);
    this.b = Uint16Array.from(links, (l) => l[1]);
    this.rest = Float32Array.from(links, (l) => l[2]);
    this.soft = Float32Array.from(links, (l) => l[3]);
  }

  get isPlaced() {
    return this.placed;
  }

  /** Put the sheet flat on a frame, at rest. */
  place(frame: Frame) {
    const { count, pos, prev, vel, home } = this;
    const { c, u, v } = frame;
    for (let i = 0; i < count; i++) {
      const hx = home[i * 2];
      const hy = home[i * 2 + 1];
      pos[i * 3] = c[0] + u[0] * hx + v[0] * hy;
      pos[i * 3 + 1] = c[1] + u[1] * hx + v[1] * hy;
      pos[i * 3 + 2] = c[2] + u[2] * hx + v[2] * hy;
    }
    prev.set(pos);
    vel.fill(0);
    this.felt = [0, 0, 0];
    this.frame = frame;
    this.placed = true;
    this.computeNormals();
  }

  step(dt: number, frame: Frame, time: number, brush: Brush | null = null) {
    if (!this.placed) this.place(frame);
    const { count, pos, prev, vel, normal, home, inv, gust, a, b, rest, soft } = this;
    const span = Math.min(dt, 1 / 30);
    if (span <= 0) return;

    const from: [number, number, number] = [...this.frame.c];
    const to = frame.c;

    // The carrier's velocity, held to what paper could be towed at.
    let wx = (to[0] - from[0]) / span;
    let wy = (to[1] - from[1]) / span;
    let wz = (to[2] - from[2]) / span;
    const fast = Math.hypot(wx, wy, wz);
    if (fast > CARRY) {
      wx *= CARRY / fast;
      wy *= CARRY / fast;
      wz *= CARRY / fast;
    }
    const jx = wx - this.felt[0];
    const jy = wy - this.felt[1];
    const jz = wz - this.felt[2];
    const jolt = Math.hypot(jx, jy, jz);
    const most = JOLT * span;
    if (jolt > most) {
      wx = this.felt[0] + (jx * most) / jolt;
      wy = this.felt[1] + (jy * most) / jolt;
      wz = this.felt[2] + (jz * most) / jolt;
    }
    this.felt = [wx, wy, wz];

    // Whatever the towed speed can't cover, the whole sheet jumps, so it never tears.
    const cx = to[0] - from[0] - wx * span;
    const cy = to[1] - from[1] - wy * span;
    const cz = to[2] - from[2] - wz * span;
    if (cx || cy || cz) {
      for (let i = 0; i < count; i++) {
        pos[i * 3] += cx;
        pos[i * 3 + 1] += cy;
        pos[i * 3 + 2] += cz;
      }
      from[0] += cx;
      from[1] += cy;
      from[2] += cz;
    }

    const { u, v, n } = frame;
    const eddy = Math.min(Math.hypot(wx, wy, wz), GALE) * EDDY + this.breeze;
    const starch = this.starch;
    this.computeNormals();
    for (let i = 0; i < count; i++) {
      const x = pos[i * 3];
      const y = pos[i * 3 + 1];
      gust[i] =
        eddy * (Math.sin(x * 0.011 + time * 2.3) + Math.sin(y * 0.016 - time * 1.7 + x * 0.004));
    }

    const reach = REACH * this.h;
    const brushSpeed = brush ? Math.hypot(brush.vx, brush.vy) : 0;
    const h = span / SUBSTEPS;
    const hh = h * h;

    for (let s = 1; s <= SUBSTEPS; s++) {
      const t = s / SUBSTEPS;
      const ox = from[0] + (to[0] - from[0]) * t;
      const oy = from[1] + (to[1] - from[1]) * t;
      const oz = from[2] + (to[2] - from[2]) * t;

      for (let i = 0; i < count; i++) {
        const k = i * 3;
        const hx = home[i * 2];
        const hy = home[i * 2 + 1];
        const px = ox + u[0] * hx + v[0] * hy;
        const py = oy + u[1] * hx + v[1] * hy;
        const pz = oz + u[2] * hx + v[2] * hy;
        prev[k] = pos[k];
        prev[k + 1] = pos[k + 1];
        prev[k + 2] = pos[k + 2];

        if (!inv[i]) {
          pos[k] = px;
          pos[k + 1] = py;
          pos[k + 2] = pz;
          continue;
        }

        let vx = vel[k];
        let vy = vel[k + 1];
        let vz = vel[k + 2];

        // Air moving across the face, with the gust blowing along the sheet's normal.
        const ax = vx - n[0] * gust[i];
        const ay = vy - n[1] * gust[i];
        const az = vz - n[2] * gust[i];
        const nX = normal[k];
        const nY = normal[k + 1];
        const nZ = normal[k + 2];
        const into = ax * nX + ay * nY + az * nZ;

        const farX = pos[k] - px;
        const farY = pos[k + 1] - py;
        const farZ = pos[k + 2] - pz;
        const off = Math.hypot(farX, farY, farZ);
        const pull = starch * (off > reach ? (reach + (off - reach) * BEYOND) / off : 1);

        vx += (-pull * farX - HOLD * (vx - wx) - DRAG * into * nX - DAMP * vx) * h;
        vy += (-pull * farY - HOLD * (vy - wy) - DRAG * into * nY - DAMP * vy) * h;
        vz += (-pull * farZ - HOLD * (vz - wz) - DRAG * into * nZ - DAMP * vz) * h;

        if (brush) {
          const bx = px - brush.x;
          const by = py - brush.y;
          const under = Math.exp(-(bx * bx + by * by) / (brush.reach * brush.reach));
          if (under > 0.01) {
            const hold = BRUSH * under * h;
            vx += (brush.vx - (vx - wx)) * hold;
            vy += (brush.vy - (vy - wy)) * hold;
            vz += (-PRESS * brushSpeed - (vz - wz)) * hold;
          }
        }

        vel[k] = vx;
        vel[k + 1] = vy;
        vel[k + 2] = vz;
        pos[k] += vx * h;
        pos[k + 1] += vy * h;
        pos[k + 2] += vz * h;
      }

      for (let c = 0; c < a.length; c++) {
        const ia = a[c];
        const ib = b[c];
        const wa = inv[ia];
        const wb = inv[ib];
        const wsum = wa + wb;
        if (wsum === 0) continue;
        const pa = ia * 3;
        const pb = ib * 3;
        const dx = pos[pa] - pos[pb];
        const dy = pos[pa + 1] - pos[pb + 1];
        const dz = pos[pa + 2] - pos[pb + 2];
        const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (length < 1e-6) continue;
        const lambda = -(length - rest[c]) / (wsum + soft[c] / hh) / length;
        pos[pa] += wa * lambda * dx;
        pos[pa + 1] += wa * lambda * dy;
        pos[pa + 2] += wa * lambda * dz;
        pos[pb] -= wb * lambda * dx;
        pos[pb + 1] -= wb * lambda * dy;
        pos[pb + 2] -= wb * lambda * dz;
      }

      for (let i = 0; i < count; i++) {
        if (!inv[i]) continue;
        const k = i * 3;
        vel[k] = (pos[k] - prev[k]) / h;
        vel[k + 1] = (pos[k + 1] - prev[k + 1]) / h;
        vel[k + 2] = (pos[k + 2] - prev[k + 2]) / h;
      }
    }

    this.frame = frame;
  }

  private computeNormals() {
    gridNormals(this.pos, this.normal, this.nx, this.ny);
  }
}

/**
 * Normals for a grid of points, `nx` across and `ny` down, from central differences. Writes into
 * `out`, which has the same layout as `pos`.
 */
export function gridNormals(pos: Float32Array, out: Float32Array, nx: number, ny: number) {
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const l = (j * nx + Math.max(i - 1, 0)) * 3;
      const r = (j * nx + Math.min(i + 1, nx - 1)) * 3;
      const up = (Math.max(j - 1, 0) * nx + i) * 3;
      const dn = (Math.min(j + 1, ny - 1) * nx + i) * 3;
      const ax = pos[r] - pos[l];
      const ay = pos[r + 1] - pos[l + 1];
      const az = pos[r + 2] - pos[l + 2];
      const bx = pos[up] - pos[dn];
      const by = pos[up + 1] - pos[dn + 1];
      const bz = pos[up + 2] - pos[dn + 2];
      const x = ay * bz - az * by;
      const y = az * bx - ax * bz;
      const z = ax * by - ay * bx;
      const length = Math.hypot(x, y, z) || 1;
      const k = (j * nx + i) * 3;
      out[k] = x / length;
      out[k + 1] = y / length;
      out[k + 2] = z / length;
    }
  }
}

/**
 * The sheet's particles, smoothed to twice the grid with Catmull-Rom midpoints, for drawing.
 * Writes into `out`, which holds (2nx - 1) × (2ny - 1) points.
 */
export function refine(sheet: Sheet, out: Float32Array, rows: Float32Array) {
  const { nx, ny, pos } = sheet;
  const rx = nx * 2 - 1;
  const mid = (p0: number, p1: number, p2: number, p3: number) => (-p0 + 9 * p1 + 9 * p2 - p3) / 16;
  // Along each row of particles.
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      for (let c = 0; c < 3; c++) {
        const at = (ii: number) => pos[(j * nx + Math.min(Math.max(ii, 0), nx - 1)) * 3 + c];
        rows[(j * rx + i * 2) * 3 + c] = at(i);
        if (i < nx - 1)
          rows[(j * rx + i * 2 + 1) * 3 + c] = mid(at(i - 1), at(i), at(i + 1), at(i + 2));
      }
    }
  }
  // Then down each column of the refined rows.
  for (let i = 0; i < rx; i++) {
    for (let j = 0; j < ny; j++) {
      for (let c = 0; c < 3; c++) {
        const at = (jj: number) => rows[(Math.min(Math.max(jj, 0), ny - 1) * rx + i) * 3 + c];
        out[(j * 2 * rx + i) * 3 + c] = at(j);
        if (j < ny - 1)
          out[((j * 2 + 1) * rx + i) * 3 + c] = mid(at(j - 1), at(j), at(j + 1), at(j + 2));
      }
    }
  }
}
