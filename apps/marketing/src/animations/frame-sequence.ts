/**
 * Canvas frame-sequence player for scroll-scrubbed video (spec §5.3).
 *
 * Why frames and not <video>: seeking an H.264 file on every scroll tick is slow and unreliable
 * (keyframe spacing, iOS Safari), and runs backwards poorly. Pre-extracted WebP frames give
 * exact, instant scrubbing in both directions. Frames are produced by scripts/extract-frames.mjs.
 *
 * - Picks a size variant (sm/md/lg) from the drawn size × DPR; portrait screens are capped at md,
 *   Save-Data at sm.
 * - Loads coarse-to-fine (every 32nd frame, then 16th, ... then all), so the whole range is
 *   scrubbable early and fills in. A requested frame that isn't loaded yet jumps the queue.
 * - Always draws the nearest loaded frame, so the canvas is never blank once frame 0 is in.
 * - Cover-fits like CSS `object-fit: cover`, with an optional per-frame horizontal focus track
 *   (object-position x%) so narrow screens can follow the subject across the shot.
 * - An optional end view (`endView` + `setViewMix`) eases the framing to a different rectangle,
 *   e.g. pulling back on portrait screens to show the whole last frame. Uncovered areas are
 *   filled with `background` and the frame's edges fade into it.
 * - `rect()` / `onDraw` report the drawn rectangle, so overlays can pin to the picture.
 * - Exposes `data-frame` / `data-frames-loaded` on the canvas for tests and debugging.
 */
import { coverRect, lerpRect, type Rect, type Size } from './frame-geometry';

export interface FrameSize {
  name: string;
  width: number;
  height: number;
}

export interface FrameManifest {
  id: string;
  version: string;
  frameCount: number;
  width: number;
  height: number;
  sizes: readonly FrameSize[];
}

/** [frame, object-position x%] keyframes. Interpolated with smoothstep between keys. */
export type FocusTrack = readonly (readonly [number, number])[];

export interface FrameSequenceOptions {
  canvas: HTMLCanvasElement;
  manifest: FrameManifest;
  /** URL of the folder holding the size folders, e.g. /frames/toy-city/v1 */
  basePath: string;
  focusTrack?: FocusTrack;
  /** Vertical object-position %, default 50. */
  focusY?: number;
  /** Parallel requests. */
  concurrency?: number;
  /** Called once, when the first frame has been drawn (hide the poster then). */
  onReady?: () => void;
  /** Called after every draw with the frame's rectangle in CSS px (relative to the canvas). */
  onDraw?: (rect: Rect, frame: number) => void;
  /** Loading progress, for a loading bar. */
  onProgress?: (loaded: number, total: number) => void;
  /** Alternative framing that `setViewMix(t)` blends toward (t = 1 → fully this rect). */
  endView?: (stage: Size, frame: Size) => Rect;
  /** Fill for areas the frame doesn't cover (only when an end view letterboxes it). */
  background?: string;
}

const MAX_DPR = 2;
const COARSE_STRIDES = [32, 16, 8, 4, 2, 1];

/** Coarse-to-fine load order: 0, 32, 64…, then 16, 48…, down to every frame. */
export function loadOrder(count: number): number[] {
  const seen = new Set<number>();
  const order: number[] = [];
  const push = (i: number) => {
    if (i >= 0 && i < count && !seen.has(i)) {
      seen.add(i);
      order.push(i);
    }
  };
  push(0);
  push(count - 1);
  for (const stride of COARSE_STRIDES) for (let i = 0; i < count; i += stride) push(i);
  return order;
}

/** Object-position x% for a (fractional) frame, from the focus track. */
export function focusAt(track: FocusTrack | undefined, frame: number, fallback = 50): number {
  if (!track?.length) return fallback;
  if (frame <= track[0][0]) return track[0][1];
  for (let k = 1; k < track.length; k++) {
    const [f1, x1] = track[k];
    if (frame <= f1) {
      const [f0, x0] = track[k - 1];
      const t = (frame - f0) / Math.max(1e-6, f1 - f0);
      const s = t * t * (3 - 2 * t);
      return x0 + (x1 - x0) * s;
    }
  }
  return track[track.length - 1][1];
}

/** Choose a size variant for a canvas of cssW×cssH (sizes sorted small → large). */
export function pickSize(
  sizes: readonly FrameSize[],
  source: { width: number; height: number },
  css: { width: number; height: number },
  dpr: number,
  opts: { saveData?: boolean } = {},
): FrameSize {
  const sorted = [...sizes].sort((a, b) => a.width - b.width);
  if (opts.saveData) return sorted[0];
  const cover = Math.max(css.width / source.width, css.height / source.height);
  const needed = source.width * cover * Math.min(dpr, MAX_DPR);
  const portrait = css.height > css.width;
  const allowed = portrait ? sorted.filter((s) => s.width <= 1280) : sorted;
  const pool = allowed.length ? allowed : sorted.slice(0, 1);
  return pool.find((s) => s.width >= needed * 0.85) ?? pool[pool.length - 1];
}

export class FrameSequence {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly opts: FrameSequenceOptions;
  private readonly count: number;
  private size: FrameSize | null = null;
  private images: (HTMLImageElement | null)[] = [];
  private loaded: boolean[] = [];
  private queue: number[] = [];
  private inFlight = new Set<HTMLImageElement>();
  private started = false;
  private destroyed = false;
  private current = 0;
  private drawn = { frame: -1, key: '' };
  private viewMix = 0;
  private lastRect: Rect | null = null;
  private cssSize: Size = { w: 1, h: 1 };
  private loadedCount = 0;
  private ready = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(opts: FrameSequenceOptions) {
    this.opts = opts;
    this.canvas = opts.canvas;
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('[frame-sequence] 2D canvas not supported');
    this.ctx = ctx;
    this.count = opts.manifest.frameCount;
    this.resetStore();
    this.fitCanvas();
    this.resizeObserver = new ResizeObserver(() => {
      if (this.fitCanvas()) this.draw(true);
    });
    this.resizeObserver.observe(this.canvas);
  }

  /** Start fetching frames. Safe to call more than once. */
  start(): void {
    if (this.started || this.destroyed) return;
    this.started = true;
    this.size = this.chooseSize();
    this.queue = loadOrder(this.count);
    this.pump();
  }

  /** Blend between the default framing (0) and `endView` (1). */
  setViewMix(t: number): void {
    const v = Math.min(1, Math.max(0, t));
    if (v === this.viewMix) return;
    this.viewMix = v;
    this.draw(false);
  }

  /** The last drawn frame rectangle in CSS px relative to the canvas, or null before the first draw. */
  rect(): Rect | null {
    return this.lastRect;
  }

  /** Index of the frame currently on screen (-1 before the first draw). */
  get drawnFrame(): number {
    return this.drawn.frame;
  }

  /** Show the frame for a (fractional) index. Cheap when nothing changed. */
  render(frame: number): void {
    this.current = Math.min(this.count - 1, Math.max(0, frame));
    const i = Math.round(this.current);
    if (this.started && !this.loaded[i]) this.prioritize(i);
    this.draw(false);
  }

  destroy(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    for (const img of this.inFlight) img.src = '';
    this.inFlight.clear();
    this.queue = [];
    this.resetStore();
  }

  private resetStore(): void {
    this.images = new Array(this.count).fill(null);
    this.loaded = new Array(this.count).fill(false);
  }

  private chooseSize(): FrameSize {
    const rect = this.canvas.getBoundingClientRect();
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    return pickSize(
      this.opts.manifest.sizes,
      this.opts.manifest,
      { width: rect.width || window.innerWidth, height: rect.height || window.innerHeight },
      window.devicePixelRatio || 1,
      { saveData: conn?.saveData },
    );
  }

  private url(i: number): string {
    return `${this.opts.basePath}/${this.size!.name}/${String(i).padStart(4, '0')}.webp`;
  }

  private prioritize(i: number): void {
    // The frame itself, then its close neighbours, go to the front of the queue.
    const near = [i, i + 1, i - 1, i + 2, i - 2].filter((n) => n >= 0 && n < this.count && !this.loaded[n]);
    const set = new Set(near);
    this.queue = [...near, ...this.queue.filter((n) => !set.has(n))];
    this.pump();
  }

  private pump(): void {
    const limit = this.opts.concurrency ?? 6;
    while (!this.destroyed && this.inFlight.size < limit && this.queue.length) {
      const i = this.queue.shift()!;
      if (this.loaded[i] || this.images[i]) continue;
      const img = new Image();
      img.decoding = 'async';
      this.images[i] = img;
      this.inFlight.add(img);
      const done = (ok: boolean) => {
        this.inFlight.delete(img);
        if (this.destroyed) return;
        if (ok) {
          this.loaded[i] = true;
          this.loadedCount++;
          this.canvas.dataset.framesLoaded = String(this.loadedCount);
          this.opts.onProgress?.(this.loadedCount, this.count);
          // Redraw if this frame is closer to the wanted one than what's on screen.
          const want = Math.round(this.current);
          if (Math.abs(i - want) < Math.abs(this.drawn.frame - want) || this.drawn.frame < 0) this.draw(true);
        } else {
          this.images[i] = null; // allow a later retry via prioritize()
        }
        this.pump();
      };
      img.onload = () => {
        // Decode off the main thread before the first draw, so scrubbing doesn't stall.
        img.decode().then(
          () => done(true),
          () => done(true),
        );
      };
      img.onerror = () => done(false);
      img.src = this.url(i);
    }
  }

  private nearestLoaded(i: number): number {
    if (this.loaded[i]) return i;
    for (let d = 1; d < this.count; d++) {
      if (i - d >= 0 && this.loaded[i - d]) return i - d;
      if (i + d < this.count && this.loaded[i + d]) return i + d;
    }
    return -1;
  }

  /** Size the backing store to the element × DPR. Returns true if it changed. */
  private fitCanvas(): boolean {
    const rect = this.canvas.getBoundingClientRect();
    this.cssSize = { w: Math.max(1, rect.width), h: Math.max(1, rect.height) };
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (w === this.canvas.width && h === this.canvas.height) return false;
    this.canvas.width = w;
    this.canvas.height = h;
    return true;
  }

  /** Frame rectangle in CSS px for the current frame position and view mix. */
  private computeRect(): Rect {
    const stage = this.cssSize;
    const frame = { w: this.opts.manifest.width, h: this.opts.manifest.height };
    const base = coverRect(stage, frame, focusAt(this.opts.focusTrack, this.current), this.opts.focusY ?? 50);
    if (!this.opts.endView || this.viewMix <= 0) return base;
    return lerpRect(base, this.opts.endView(stage, frame), this.viewMix);
  }

  private draw(force: boolean): void {
    const frame = this.nearestLoaded(Math.round(this.current));
    if (frame < 0) return;
    const { width: cw, height: ch } = this.canvas;
    const r = this.computeRect();
    const key = `${cw}x${ch}|${r.x.toFixed(2)},${r.y.toFixed(2)},${r.w.toFixed(2)}`;
    if (!force && frame === this.drawn.frame && key === this.drawn.key) return;

    // CSS px → backing-store px.
    const k = cw / this.cssSize.w;
    const dx = r.x * k;
    const dy = r.y * k;
    const dw = r.w * k;
    const dh = r.h * k;
    const ctx = this.ctx;
    const covers = dx <= 0.5 && dy <= 0.5 && dx + dw >= cw - 0.5 && dy + dh >= ch - 0.5;
    const bg = this.opts.background ?? '#000';
    if (!covers) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.images[frame]!, dx, dy, dw, dh);
    if (!covers) this.fadeEdges(dx, dy, dw, dh, bg);

    this.drawn = { frame, key };
    this.lastRect = r;
    this.canvas.dataset.frame = String(frame);
    this.opts.onDraw?.(r, frame);
    if (!this.ready) {
      this.ready = true;
      this.opts.onReady?.();
    }
  }

  /** Soften letterboxed edges so the frame melts into the background instead of a hard line. */
  private fadeEdges(x: number, y: number, w: number, h: number, bg: string): void {
    const ctx = this.ctx;
    const band = h * 0.14;
    const { width: cw, height: ch } = this.canvas;
    const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, bg);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(rx, ry, rw, rh);
    };
    if (y > 0.5) edge(0, y, 0, y + band, 0, y, cw, band);
    if (y + h < ch - 0.5) edge(0, y + h, 0, y + h - band, 0, y + h - band, cw, band);
    if (x > 0.5) edge(x, 0, x + band, 0, x, 0, band, ch);
    if (x + w < cw - 0.5) edge(x + w, 0, x + w - band, 0, x + w - band, 0, band, ch);
  }
}
