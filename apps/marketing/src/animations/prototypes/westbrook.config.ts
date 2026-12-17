/**
 * PROTOTYPE: Westbrook stills scene (GG-001 exterior → GG-002 lobby), the first Chapter 1 build.
 * Replaced on the home page by the Toy City video hero; kept at /prototypes/westbrook as a
 * reference for still-plate chapters. No runtime dependencies: safe to import from frontmatter.
 */
export const WESTBROOK_SCENE = {
  sectionId: 'westbrook',
  sceneKey: 'westbrook',
  /** Lighting continuity: the story moves dusk → night → morning → sunrise. */
  tone: 'dusk',
  startPlate: 'GG-001',
  endPlate: 'GG-002',
  /** Animated section height. Scroll distance = length - 1 viewport. */
  length: '320svh',
  /** Progress ranges (0–1) from spec §5.4. */
  beats: {
    hold: [0, 0.15],
    recede: [0.15, 0.35],
    approach: [0.35, 0.6],
    doorway: [0.6, 0.75],
    reveal: [0.75, 1],
  },
  /** Maximum camera push on the exterior plate. Higher values soften the image. */
  maxPush: 1.85,
  /** Scrub smoothing in seconds (spec: "short scrub smoothing"). */
  scrub: 0.6,
} as const;
