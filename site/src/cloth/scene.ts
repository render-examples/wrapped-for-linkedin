/**
 * Draws sheets of wrapping paper as cloth. A choreography says where each sheet is held every
 * frame (a carousel, a curtain, or a scatter); the scene simulates and draws them.
 *
 * World units are CSS pixels with the origin at the canvas center and y up, and the camera sits
 * where a sheet flat at z = 0 is drawn at exactly its size on the page.
 */

import { createProgram } from '@/cloth/gl';
import { BRAND, hexToRgb } from '@/art/palette';
import { BREEZE, gridNormals, refine, Sheet, STARCH, type Brush, type Frame } from '@/cloth/sheet';

export interface SheetSource {
  key: string;
  image: TexImageSource;
  width: number;
  height: number;
  // Soft paper that billows more and settles slower, for big sheets in flight.
  loose?: boolean;
}

export interface SheetPose {
  frame: Frame;
  visible: boolean;
  // Put the sheet flat on its frame first, as after a jump.
  snap?: boolean;
}

export interface View {
  width: number;
  height: number;
  // Drawn once, without motion. Choreographies show their settled state.
  still: boolean;
  // The camera's distance from the page plane. A point at depth z draws at eye / (eye - z) scale.
  eye: number;
  // CSS pixels in the window to world units.
  toWorld(x: number, y: number): [number, number];
}

export interface Choreography {
  pose(dt: number, now: number, view: View, sheets: readonly Sheet[]): SheetPose[];
}

const FOV = (28 * Math.PI) / 180;
// The projection's scale for FOV: 1 / tan(FOV / 2).
const FOCAL = 1 / Math.tan(FOV / 2);

const UNIFORMS = [
  'uViewProj',
  'uShadowPass',
  'uShadowDir',
  'uGroundZ',
  'uTex',
  'uEye',
  'uBack',
  'uShadowInk',
  'uShadowAlpha',
] as const;

type Uniform = (typeof UNIFORMS)[number];

const VERTEX = /* glsl */ `#version 300 es
in vec3 aPos;
in vec3 aNormal;
in vec2 aUv;
uniform mat4 uViewProj;
uniform float uShadowPass;
uniform vec3 uShadowDir;
uniform float uGroundZ;
out vec3 vNormal;
out vec2 vUv;
out vec3 vWorld;
void main() {
  vec3 p = aPos;
  if (uShadowPass > 0.5) {
    p += uShadowDir * ((uGroundZ - p.z) / uShadowDir.z);
  }
  vNormal = aNormal;
  vUv = aUv;
  vWorld = p;
  gl_Position = uViewProj * vec4(p, 1.0);
}
`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec3 vNormal;
in vec2 vUv;
in vec3 vWorld;
uniform sampler2D uTex;
uniform vec3 uEye;
uniform vec3 uBack;
uniform vec3 uShadowInk;
uniform float uShadowPass;
uniform float uShadowAlpha;
out vec4 outColor;
void main() {
  if (uShadowPass > 0.5) {
    float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float a = smoothstep(-0.02, 0.22, e) * uShadowAlpha;
    outColor = vec4(uShadowInk * a, a);
    return;
  }
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uEye - vWorld);
  vec3 L = normalize(vec3(-0.35, 0.5, 0.8));
  float d = dot(N, L);
  float light = 0.7 + 0.32 * max(d, 0.0) + 0.1 * min(d, 0.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 36.0) * 0.14;
  vec3 print = texture(uTex, vUv).rgb;
  // The back of wrapping paper is plain, with the print showing faintly through.
  vec3 base = gl_FrontFacing ? print : mix(uBack, print, 0.07);
  outColor = vec4(clamp(base * light + spec, 0.0, 1.0), 1.0);
}
`;

interface Drawn {
  sheet: Sheet;
  key: string;
  texture: WebGLTexture;
  vao: WebGLVertexArrayObject;
  posBuffer: WebGLBuffer;
  normalBuffer: WebGLBuffer;
  uvBuffer: WebGLBuffer;
  indexBuffer: WebGLBuffer;
  refined: Float32Array;
  rows: Float32Array;
  normals: Float32Array;
  indexCount: number;
  visible: boolean;
}

export class ClothScene {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private u: Record<Uniform, WebGLUniformLocation | null>;
  private drawn: Drawn[] = [];
  private textures = new Map<string, WebGLTexture>();
  private choreography: Choreography | null = null;
  private raf: number | null = null;
  private last = 0;
  private time = 0;
  private width = 1;
  private height = 1;
  private viewProj = new Float32Array(16);
  private eye = 1;
  private pointer: { x: number; y: number; vx: number; vy: number; at: number } | null = null;
  private lost = false;
  readonly still: boolean;
  shadowAlpha = 0.07;
  // Draw each sheet over the ones before it, as layers, instead of by depth. For sheets close
  // enough that their billows would cut through each other.
  stacked = false;

  constructor(canvas: HTMLCanvasElement, still: boolean) {
    this.canvas = canvas;
    this.still = still;
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
    });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.program = createProgram(gl, VERTEX, FRAGMENT);
    gl.useProgram(this.program);
    this.u = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(this.program, name)]),
    ) as Record<Uniform, WebGLUniformLocation | null>;
    gl.uniform3fv(this.u.uBack, hexToRgb(BRAND.stone100));
    gl.uniform3fv(this.u.uShadowInk, hexToRgb(BRAND.ink));
    const shadow = [0.18, -0.28, -1];
    const length = Math.hypot(...shadow);
    gl.uniform3f(this.u.uShadowDir, shadow[0] / length, shadow[1] / length, shadow[2] / length);
    gl.uniform1i(this.u.uTex, 0);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    this.stop();
  };

  get view(): View {
    const { width, height } = this;
    const origin = this.canvas.getBoundingClientRect();
    return {
      width,
      height,
      still: this.still,
      eye: this.eye,
      toWorld: (x, y) => [x - origin.left - width / 2, height / 2 - (y - origin.top)],
    };
  }

  /** Whether a point in the window, in CSS pixels, is over a sheet on screen. */
  hitTest(x: number, y: number): boolean {
    const origin = this.canvas.getBoundingClientRect();
    const project = (p: Float32Array, k: number): [number, number] => {
      const depth = this.eye - p[k + 2];
      return [
        origin.left + this.width / 2 + (p[k] * FOCAL * (this.height / 2)) / depth,
        origin.top + this.height / 2 - (p[k + 1] * FOCAL * (this.height / 2)) / depth,
      ];
    };
    for (const d of this.drawn) {
      if (!d.visible) continue;
      const { nx, ny, pos } = d.sheet;
      // The sheet's outline: corners and edge midpoints, in order around it.
      const ring = [
        0,
        (nx - 1) >> 1,
        nx - 1,
        ((ny - 1) >> 1) * nx + nx - 1,
        ny * nx - 1,
        (ny - 1) * nx + ((nx - 1) >> 1),
        (ny - 1) * nx,
        ((ny - 1) >> 1) * nx,
      ].map((i) => project(pos, i * 3));
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  }

  private get sheets(): readonly Sheet[] {
    return this.drawn.map((d) => d.sheet);
  }

  setChoreography(choreography: Choreography) {
    this.choreography = choreography;
    if (this.still) this.renderOnce();
  }

  private texture(source: SheetSource): WebGLTexture {
    const cached = this.textures.get(source.key);
    if (cached) return cached;
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source.image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    this.textures.set(source.key, texture);
    return texture;
  }

  /** Replace the sheets. Sheets keep their simulation when their key and size match. */
  setSheets(sources: SheetSource[]) {
    const { gl } = this;
    const next: Drawn[] = [];
    for (const source of sources) {
      const existing = this.drawn.find(
        (d) =>
          d.key === source.key &&
          d.sheet.w === source.width &&
          d.sheet.h === source.height &&
          !next.includes(d),
      );
      if (existing) {
        next.push(existing);
        continue;
      }
      const portrait = source.height >= source.width;
      const nx = portrait ? 16 : 20;
      const ny = portrait ? 20 : Math.max(10, Math.round((20 * source.height) / source.width));
      const sheet = new Sheet(source.width, source.height, nx, ny);
      if (source.loose) {
        sheet.starch = STARCH * 0.3;
        sheet.breeze = BREEZE * 3;
      }
      const rx = nx * 2 - 1;
      const ry = ny * 2 - 1;
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      const attribute = (data: Float32Array, name: string, size: number, usage: number) => {
        const buffer = gl.createBuffer()!;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, usage);
        const location = gl.getAttribLocation(this.program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
        return buffer;
      };
      const refined = new Float32Array(rx * ry * 3);
      const normals = new Float32Array(rx * ry * 3);
      const uvs = new Float32Array(rx * ry * 2);
      for (let j = 0; j < ry; j++) {
        for (let i = 0; i < rx; i++) {
          uvs[(j * rx + i) * 2] = i / (rx - 1);
          uvs[(j * rx + i) * 2 + 1] = j / (ry - 1);
        }
      }
      const posBuffer = attribute(refined, 'aPos', 3, gl.DYNAMIC_DRAW);
      const normalBuffer = attribute(normals, 'aNormal', 3, gl.DYNAMIC_DRAW);
      const uvBuffer = attribute(uvs, 'aUv', 2, gl.STATIC_DRAW);
      const indices: number[] = [];
      for (let j = 0; j < ry - 1; j++) {
        for (let i = 0; i < rx - 1; i++) {
          const a = j * rx + i;
          indices.push(a, a + rx, a + 1, a + 1, a + rx, a + rx + 1);
        }
      }
      const indexBuffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      next.push({
        sheet,
        key: source.key,
        texture: this.texture(source),
        vao,
        posBuffer,
        normalBuffer,
        uvBuffer,
        indexBuffer,
        refined,
        rows: new Float32Array(rx * ny * 3),
        normals,
        indexCount: indices.length,
        visible: false,
      });
    }
    // Textures stay in the cache, because other sheets can use them.
    for (const d of this.drawn) if (!next.includes(d)) this.deleteDrawn(d);
    this.drawn = next;
    if (this.still) this.renderOnce();
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.eye = (this.height / 2) * FOCAL;
    const near = this.eye * 0.1;
    const far = this.eye * 4;
    const nf = 1 / (near - far);
    const m = new Float32Array(16);
    m[0] = FOCAL / (this.width / this.height);
    m[5] = FOCAL;
    m[10] = (far + near) * nf;
    m[11] = -1;
    m[14] = 2 * far * near * nf - (far + near) * nf * this.eye;
    m[15] = this.eye;
    this.viewProj = m;
    if (this.still) this.renderOnce();
  }

  /** The pointer, in CSS pixels in the window. */
  movePointer(x: number, y: number) {
    const now = performance.now();
    const [wx, wy] = this.view.toWorld(x, y);
    const last = this.pointer;
    if (last) {
      const dt = Math.max((now - last.at) / 1000, 1 / 240);
      // Smooth the pointer's velocity a little, so a twitch doesn't slap the sheet.
      last.vx = last.vx * 0.5 + ((wx - last.x) / dt) * 0.5;
      last.vy = last.vy * 0.5 + ((wy - last.y) / dt) * 0.5;
      last.x = wx;
      last.y = wy;
      last.at = now;
    } else {
      this.pointer = { x: wx, y: wy, vx: 0, vy: 0, at: now };
    }
  }

  leavePointer() {
    this.pointer = null;
  }

  start() {
    if (this.raf !== null || this.lost) return;
    if (this.still) {
      this.renderOnce();
      return;
    }
    this.last = performance.now();
    const loop = (now: number) => {
      this.tick(now);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  // The context stays with the canvas: React can mount the scene again on the same element.
  dispose() {
    this.stop();
    this.choreography = null;
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    const { gl } = this;
    for (const d of this.drawn) this.deleteDrawn(d);
    for (const texture of this.textures.values()) gl.deleteTexture(texture);
    gl.deleteProgram(this.program);
    this.drawn = [];
    this.textures.clear();
  }

  private deleteDrawn(d: Drawn) {
    const { gl } = this;
    gl.deleteVertexArray(d.vao);
    for (const buffer of [d.posBuffer, d.normalBuffer, d.uvBuffer, d.indexBuffer]) {
      gl.deleteBuffer(buffer);
    }
  }

  private brush(): Brush | null {
    const p = this.pointer;
    if (!p) return null;
    // The brush fades once the pointer rests.
    const idle = (performance.now() - p.at) / 1000;
    const fade = Math.max(0, 1 - idle * 6);
    if (fade <= 0) return null;
    return {
      x: p.x,
      y: p.y,
      vx: p.vx * fade,
      vy: p.vy * fade,
      reach: Math.min(this.width, this.height) * 0.12,
    };
  }

  private tick(now: number) {
    const dt = Math.min((now - this.last) / 1000, 1 / 20);
    this.last = now;
    this.time += dt;
    if (!this.choreography) return;
    const poses = this.choreography.pose(dt, now, this.view, this.sheets);
    const brush = this.brush();
    this.drawn.forEach((d, i) => {
      const pose = poses[i];
      const wasVisible = d.visible;
      d.visible = Boolean(pose?.visible);
      if (!pose || !pose.visible) return;
      // A sheet coming back on screen starts flat where it is now, not where it was.
      if (pose.snap || !wasVisible || !d.sheet.isPlaced) d.sheet.place(pose.frame);
      d.sheet.step(dt, pose.frame, this.time, brush);
    });
    this.draw();
  }

  /** Draw every sheet flat on its pose, without simulating. For reduced motion. */
  private renderOnce() {
    if (this.lost || !this.choreography) return;
    const poses = this.choreography.pose(0, performance.now(), this.view, this.sheets);
    this.drawn.forEach((d, i) => {
      const pose = poses[i];
      d.visible = Boolean(pose?.visible);
      if (pose?.visible) d.sheet.place(pose.frame);
    });
    this.draw();
  }

  private clear() {
    const { gl } = this;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  private draw() {
    const { gl, u } = this;
    this.clear();
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(u.uViewProj, false, this.viewProj);
    gl.uniform3f(u.uEye, 0, 0, this.eye);
    gl.uniform1f(u.uGroundZ, -Math.min(this.width, this.height) * 0.12);
    gl.uniform1f(u.uShadowAlpha, this.shadowAlpha);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    for (const d of this.drawn) {
      if (!d.visible) continue;
      refine(d.sheet, d.refined, d.rows);
      this.refinedNormals(d);
      gl.bindBuffer(gl.ARRAY_BUFFER, d.posBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.refined);
      gl.bindBuffer(gl.ARRAY_BUFFER, d.normalBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.normals);
    }

    // Shadows on the page, under every sheet.
    gl.disable(gl.DEPTH_TEST);
    gl.uniform1f(u.uShadowPass, 1);
    for (const d of this.drawn) {
      if (!d.visible) continue;
      gl.bindVertexArray(d.vao);
      gl.drawElements(gl.TRIANGLES, d.indexCount, gl.UNSIGNED_SHORT, 0);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.uniform1f(u.uShadowPass, 0);
    gl.activeTexture(gl.TEXTURE0);
    for (const d of this.drawn) {
      if (!d.visible) continue;
      if (this.stacked) gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, d.texture);
      gl.bindVertexArray(d.vao);
      gl.drawElements(gl.TRIANGLES, d.indexCount, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null);
  }

  private refinedNormals(d: Drawn) {
    gridNormals(d.refined, d.normals, d.sheet.nx * 2 - 1, d.sheet.ny * 2 - 1);
  }
}
