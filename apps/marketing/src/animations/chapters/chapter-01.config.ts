/**
 * Chapter 01 configuration and handoff contract: the Toy City scroll-synced video hero.
 * No runtime dependencies, so it is safe to import from Astro frontmatter (build time)
 * and from Chapter 2's controller alike.
 *
 * Story (18 s source, 180 frames):
 *   0–25    fog, a cleaning van's headlights approach   → hero copy
 *   25–95   the van arrives and opens on its racks
 *   95–160  crane up: the street is a model city on an owner's desk; a hand moves the van
 *   160–179 the laptop wakes on GhostGrime and the buildings light up
 *   hold    the camera eases to the end view; profit/loss bubbles pop over the buildings
 *           (src/data/toyCityPins.ts), then the closing line and CTAs
 */
import manifest from '../../../public/frames/toy-city/v1/manifest.json' with { type: 'json' };
import type { FocusTrack, FrameManifest } from '../frame-sequence';

const PLAY = 0.82;

/** Handoff contract for Chapter 2. Keep these stable. */
export const CHAPTER_01 = {
  sectionId: 'chapter-01',
  sceneKey: 'chapter-01',
  /** Lighting continuity: the story moves night → morning → sunrise across chapters. */
  tone: 'night',
  /** Poster masters (src/assets/cinematic), identical to the first and last frames. */
  startPoster: 'toy-city-first',
  endPoster: 'toy-city-last',
  nextSectionId: 'chapter-02',
  /** Animated section height. Scroll distance = length − 1 viewport. */
  length: '560svh',

  sequence: {
    manifest: manifest as FrameManifest,
    basePath: `/frames/${manifest.id}/${manifest.version}`,
    /**
     * Horizontal object-position (%) by frame, so narrow screens follow the subject:
     * headlights → van → open racks → model city → laptop. Frame 0 must match the poster's
     * framing (TOY_CITY_FIRST_FRAMING / TOY_CITY_LAST_FRAMING in config/framing.ts) or the swap from poster to canvas will jump.
     */
    focusTrack: [
      [0, 58],
      [30, 60],
      [45, 52],
      [60, 55],
      [75, 64],
      [90, 50],
      [100, 43],
      [112, 49],
      [160, 50],
      [169, 99],
      [179, 99],
    ] satisfies FocusTrack,
  },

  /** Share of the scroll over which the video plays; the rest holds the last frame. */
  play: PLAY,

  /** Progress ranges / thresholds (0–1) of the scrubbed timeline. */
  beats: {
    /** Hero copy holds, then lifts away as the van emerges from the fog. */
    introOut: [0.03, 0.11],
    /** The video plays across this range. */
    frames: [0, PLAY],
    /** On the last frame, the framing eases to the end view (frame-geometry.ts toyCityEndView). */
    pullback: [PLAY, PLAY + 0.03],
    /** Bubbles appear once the last frame is showing and progress reaches this. */
    pins: PLAY + 0.03,
    /** The closing line and CTAs fade in past this. */
    closing: PLAY + 0.1,
  },

  /** Scrub smoothing in seconds (spec: "short scrub smoothing"). */
  scrub: 0.5,
} as const;
