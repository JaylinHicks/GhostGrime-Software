/**
 * Typed media manifest (spec §6.2). BUILD-TIME ONLY: never import this from a client <script>.
 *
 * Masters live in src/assets/cinematic and are not shipped. Astro's image pipeline emits
 * hashed AVIF/WebP variants at RESPONSIVE_WIDTHS and drops the originals from dist,
 * as long as nothing reads properties off the imported image objects directly.
 *
 * Only plates rendered on the page are imported. An imported-but-unused image is copied
 * to dist as a full PNG, so add GG-008 etc. here when their chapter is built.
 */
import type { ImageMetadata } from 'astro';
import { CENTERED_FRAMING, WESTBROOK_EXTERIOR_FRAMING, type Framing } from './framing';

import gg001 from '../assets/cinematic/GG-001_westbrook_exterior_dusk.png';
import gg002 from '../assets/cinematic/GG-002_westbrook_lobby_crew.png';

export type { Framing };

export interface CinematicAsset {
  id: string;
  src: ImageMetadata;
  /** Empty string when the plate is decorative (text over it carries the meaning). */
  alt: string;
  framing: Framing;
  /** Optional dedicated portrait crop (9:16), served to portrait viewports. */
  mobileSrc?: ImageMetadata;
  /** Dominant tone of the plate, shown before it loads. */
  placeholder: string;
}

/** Widths of the generated variants. All masters are 3840 px wide. */
export const RESPONSIVE_WIDTHS = [640, 960, 1280, 1600, 1920, 2560] as const;

export const media = {
  'GG-001': {
    id: 'GG-001',
    src: gg001,
    alt: '',
    framing: WESTBROOK_EXTERIOR_FRAMING,
    placeholder: '#173049',
  },
  'GG-002': {
    id: 'GG-002',
    src: gg002,
    alt: 'An evening cleaning crew at work in the Westbrook Office Center lobby: one crew member runs a floor scrubber, one wipes down a glass conference room, and one pushes a janitorial cart.',
    framing: CENTERED_FRAMING,
    placeholder: '#3a3226',
  },
  // 'GG-008': { src: gg008, alt: '', framing: WESTBROOK_EXTERIOR_FRAMING, ... }  ← Chapter 9
} satisfies Record<string, CinematicAsset>;

export type MediaId = keyof typeof media;
