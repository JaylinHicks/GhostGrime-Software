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
 * - Exposes `data-frame` / `data-frames-loaded` on the canvas for tests and debugging.
 */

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
  private drawn = { frame: -1, w: 0, h: 0 };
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
          this.canvas.dataset.framesLoaded = String(this.loaded.filter(Boolean).length);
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
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (w === this.canvas.width && h === this.canvas.height) return false;
    this.canvas.width = w;
    this.canvas.height = h;
    return true;
  }

  private draw(force: boolean): void {
    const frame = this.nearestLoaded(Math.round(this.current));
    if (frame < 0) return;
    const { width: cw, height: ch } = this.canvas;
    // Focus can change between whole frames (fractional index), so compare it too.
    const fx = focusAt(this.opts.focusTrack, this.current);
    if (!force && frame === this.drawn.frame && cw === this.drawn.w && ch === this.drawn.h && fx === this.lastFx) return;

    const img = this.images[frame]!;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    // object-position semantics: x% of the overflow goes to the left.
    const dx = (cw - dw) * (fx / 100);
    const dy = (ch - dh) * ((this.opts.focusY ?? 50) / 100);
    this.ctx.imageSmoothingQuality = 'high';
    this.ctx.drawImage(img, dx, dy, dw, dh);

    this.drawn = { frame, w: cw, h: ch };
    this.lastFx = fx;
    this.canvas.dataset.frame = String(frame);
    if (!this.ready) {
      this.ready = true;
      this.opts.onReady?.();
    }
  }

  private lastFx = Number.NaN;
}
