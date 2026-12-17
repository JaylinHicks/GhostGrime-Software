/**
 * Chapter 01 configuration and handoff contract. No runtime dependencies, so it is safe to
 * import from Astro frontmatter (build time) and from Chapter 2's controller alike.
 */
/** Handoff contract for Chapter 2. Keep these stable. */
export const CHAPTER_01 = {
  sectionId: 'chapter-01',
  sceneKey: 'chapter-01',
  /** Lighting continuity: the story moves dusk → night → morning → sunrise. */
  tone: 'dusk',
  startPlate: 'GG-001',
  endPlate: 'GG-002',
  /** Chapter 2 picks up from the lobby frame and match-cuts to the owner's office (GG-003). */
  nextSectionId: 'chapter-02',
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
