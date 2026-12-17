/**
 * Positions HTML pins (e.g. the Toy City profit/loss bubbles) over a picture whose on-screen
 * rectangle is known. Pins carry their anchor as frame percentages in data-x / data-y.
 *
 * - left = rect.x + x% · rect.w, top = rect.y + y% · rect.h (rect relative to the layer),
 *   applied as a transform so repositioning never counts as a layout shift (CLS).
 * - Bubble font sizes scale with rect.w through the `--rw` custom property (unitless px).
 * - A bubble that would cross the layer's left/right edge (8 px margin) is nudged inward via
 *   `--nudge`; its pointer stays on the anchor. Bubbles that would overlap each other (small
 *   screens) are pushed apart horizontally the same way, then re-clamped to the edges.
 * - A pin whose anchor is outside the layer is hidden (data-offscreen).
 * - `setShown()` toggles `.is-shown` on the layer; CSS handles the animation and stagger.
 */
import type { Rect } from './frame-geometry';

const EDGE = 8;
/** Minimum horizontal gap between two bubbles that share vertical space. */
const GAP = 6;

const pos = new WeakMap<HTMLElement, { left: number; top: number }>();

interface Box {
  pin: HTMLElement;
  anchor: number;
  half: number;
  top: number;
  bottom: number;
  nudge: number;
}

export class PinLayer {
  private readonly layer: HTMLElement;
  private readonly pins: HTMLElement[];
  private readonly getRect: () => Rect | null;
  private readonly ro: ResizeObserver;
  private lastKey = '';
  private shown = false;

  constructor(layer: HTMLElement, getRect: () => Rect | null) {
    this.layer = layer;
    this.getRect = getRect;
    this.pins = Array.from(layer.querySelectorAll<HTMLElement>('[data-pin]'));
    this.ro = new ResizeObserver(() => this.layout(true));
    this.ro.observe(layer);
    this.layout(true);
    // Bubble widths change when the web font arrives; re-measure so nudges stay correct.
    document.fonts?.ready.then(() => this.layout(true));
  }

  /** Re-position pins. Cheap when the rectangle hasn't changed. */
  layout(force = false): void {
    const rect = this.getRect();
    if (!rect) return;
    const W = this.layer.clientWidth;
    const H = this.layer.clientHeight;
    const key = `${W}x${H}|${rect.x.toFixed(1)},${rect.y.toFixed(1)},${rect.w.toFixed(1)},${rect.h.toFixed(1)}`;
    if (!force && key === this.lastKey) return;
    this.lastKey = key;

    this.layer.style.setProperty('--rw', rect.w.toFixed(2));
    for (const pin of this.pins) {
      const left = rect.x + (Number(pin.dataset.x) / 100) * rect.w;
      const top = rect.y + (Number(pin.dataset.y) / 100) * rect.h;
      pos.set(pin, { left, top });
      pin.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
      const off = left < 0 || left > W || top < 0 || top > H;
      pin.toggleAttribute('data-offscreen', off);
    }
    // Nudge after the font size and positions apply. offsetWidth/offsetHeight ignore transforms,
    // so the entrance scale doesn't skew the measurement.
    const boxes: Box[] = [];
    for (const pin of this.pins) {
      const bubble = pin.querySelector<HTMLElement>('[data-bubble]');
      if (!bubble || pin.hasAttribute('data-offscreen')) continue;
      const { left: anchor, top } = pos.get(pin)!;
      const bottom = top - Number.parseFloat(getComputedStyle(bubble).bottom || '0');
      boxes.push({ pin, anchor, half: bubble.offsetWidth / 2, top: bottom - bubble.offsetHeight, bottom, nudge: 0 });
    }
    const clamp = (b: Box) => {
      const c = b.anchor + b.nudge;
      if (c - b.half < EDGE) b.nudge = EDGE + b.half - b.anchor;
      else if (c + b.half > W - EDGE) b.nudge = W - EDGE - b.half - b.anchor;
    };
    boxes.forEach(clamp);
    // A few relaxation passes are plenty for a handful of bubbles.
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const [a, b] = [boxes[i], boxes[j]].sort((p, q) => p.anchor + p.nudge - (q.anchor + q.nudge));
          if (a.bottom <= b.top || b.bottom <= a.top) continue; // no vertical overlap
          const overlap = a.anchor + a.nudge + a.half + GAP - (b.anchor + b.nudge - b.half);
          if (overlap <= 0) continue;
          a.nudge -= overlap / 2;
          b.nudge += overlap / 2;
          clamp(a);
          clamp(b);
          moved = true;
        }
      }
      if (!moved) break;
    }
    for (const b of boxes) b.pin.style.setProperty('--nudge', `${b.nudge.toFixed(1)}px`);
    this.layer.dataset.laidOut = '';
  }

  setShown(shown: boolean): void {
    if (shown === this.shown) return;
    this.shown = shown;
    if (shown) this.layout(true);
    this.layer.classList.toggle('is-shown', shown);
  }

  destroy(): void {
    this.ro.disconnect();
    this.layer.classList.remove('is-shown');
    delete this.layer.dataset.laidOut;
    this.shown = false;
  }
}
