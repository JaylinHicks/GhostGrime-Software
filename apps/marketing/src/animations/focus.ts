/**
 * Maps a focal point in an image (percent of the image) to pixel coordinates inside an
 * `object-fit: cover` container, given the container's `object-position`.
 * Used so the camera push always aims at the same spot in the photo at any viewport shape.
 */
export interface Size {
  w: number;
  h: number;
}
export interface Point {
  x: number;
  y: number;
}

export function coverFocusPoint(container: Size, image: Size, objectPosition: Point, focus: Point): Point {
  const scale = Math.max(container.w / image.w, container.h / image.h);
  const rw = image.w * scale;
  const rh = image.h * scale;
  const offsetX = (container.w - rw) * (objectPosition.x / 100);
  const offsetY = (container.h - rh) * (objectPosition.y / 100);
  return {
    x: offsetX + (focus.x / 100) * rw,
    y: offsetY + (focus.y / 100) * rh,
  };
}

/**
 * Translation that moves `point` toward the container center while scaled by `scale` about
 * that same point, clamped so the scaled container still covers the viewport (no edges show).
 * `amount` (0–1) is how far toward center to go before clamping.
 */
export function clampedPanToCenter(container: Size, point: Point, scale: number, amount = 1): Point {
  const axis = (size: number, p: number) => {
    const desired = (size / 2 - p) * amount;
    // Scaled about p: left edge at p - p*s + d ≤ 0, right edge at p + (size - p)*s + d ≥ size.
    const min = (size - p) * (1 - scale);
    const max = p * (scale - 1);
    return Math.min(max, Math.max(min, desired));
  };
  return { x: axis(container.w, point.x), y: axis(container.h, point.y) };
}

/** Parses a computed `object-position` like "72% 50%" into percentages. Non-% values fall back to 50. */
export function parseObjectPosition(value: string): Point {
  const [x = '50%', y = '50%'] = value.trim().split(/\s+/);
  const pct = (v: string) => (v.endsWith('%') ? parseFloat(v) : 50);
  return { x: pct(x), y: pct(y) };
}
