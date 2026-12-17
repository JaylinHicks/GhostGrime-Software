/**
 * Plate framing data. No image imports here: this module is safe to load in client scripts
 * (importing media.ts on the client would ship image metadata and keep the PNG masters in the build).
 */

/** Where the subject sits in a plate, as CSS object-position / transform-origin percentages. */
export interface Framing {
  /** object-position on wide (landscape) viewports. */
  desktop: string;
  /** object-position on narrow (portrait) viewports, when no dedicated mobile crop exists. */
  mobile: string;
  /** Focal point the camera pushes toward (percent of the image), e.g. a building entrance. */
  focus?: { x: number; y: number };
  /** Size of the opening at the focal point (percent of image width/height), used for door masks. */
  aperture?: { w: number; h: number };
}

/**
 * GG-001 (dusk) and GG-008 (sunrise) are the same exterior, framed identically.
 * Both use this framing so Chapter 9 can match-cut back to Chapter 1's composition.
 */
export const WESTBROOK_EXTERIOR_FRAMING: Framing = {
  desktop: '50% 50%',
  // Portrait crops show ~26% of the image width; 82% keeps the entrance (80.5%) on screen,
  // about three-quarters of the way across. See tests/focus.spec.ts.
  mobile: '82% 50%',
  // Centre of the lit double doors, and their size, measured on the 3840×2160 master.
  focus: { x: 81, y: 81 },
  aperture: { w: 8, h: 17 },
};

export const CENTERED_FRAMING: Framing = { desktop: '50% 50%', mobile: '50% 50%' };

/**
 * Toy City posters (Chapter 1). The first must equal the canvas focus track at frame 0, so the
 * poster → canvas swap never jumps. The last shows the end view (animations/frame-geometry.ts
 * END_VIEW.focusX), where the profit/loss bubbles sit; portrait placement is done in Hero.astro.
 */
export const TOY_CITY_FIRST_FRAMING: Framing = { desktop: '58% 50%', mobile: '58% 50%' };
export const TOY_CITY_LAST_FRAMING: Framing = { desktop: '46% 50%', mobile: '46% 50%' };
