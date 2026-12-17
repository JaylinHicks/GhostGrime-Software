/**
 * Where a video frame is drawn inside its stage, in CSS pixels relative to the stage.
 * One source of truth for the canvas (drawImage), the static poster (CSS mirrors it) and
 * anything pinned to the picture (e.g. the profit/loss bubbles).
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Size {
  w: number;
  h: number;
}

/** CSS `object-fit: cover` with `object-position: posX% posY%`. */
export function coverRect(stage: Size, frame: Size, posX = 50, posY = 50): Rect {
  const scale = Math.max(stage.w / frame.w, stage.h / frame.h);
  const w = frame.w * scale;
  const h = frame.h * scale;
  return { x: (stage.w - w) * (posX / 100), y: (stage.h - h) * (posY / 100), w, h };
}

export function lerpRect(a: Rect, b: Rect, t: number): Rect {
  const m = (p: number, q: number) => p + (q - p) * t;
  return { x: m(a.x, b.x), y: m(a.y, b.y), w: m(a.w, b.w), h: m(a.h, b.h) };
}

export const isPortrait = (stage: Size) => stage.h > stage.w;

/**
 * Toy City end view (the hold on the last frame, where the bubbles appear).
 * Landscape: cover, centred on 46% of the frame's width so every glowing building is in view.
 * Portrait: the frame drawn at 1.45× the stage width, with 46% of its width at the screen's
 * centre and its middle at 40% of the stage height (room for the closing line below).
 * The static (reduced-motion) poster uses the same rectangle: see the script in sections/Hero.astro.
 */
export const END_VIEW = { portraitScale: 1.45, focusX: 46, portraitCenterY: 40 } as const;

export function toyCityEndView(stage: Size, frame: Size): Rect {
  if (!isPortrait(stage)) return coverRect(stage, frame, END_VIEW.focusX, 50);
  const w = stage.w * END_VIEW.portraitScale;
  const h = (w * frame.h) / frame.w;
  return { x: stage.w / 2 - (END_VIEW.focusX / 100) * w, y: (END_VIEW.portraitCenterY / 100) * stage.h - h / 2, w, h };
}
