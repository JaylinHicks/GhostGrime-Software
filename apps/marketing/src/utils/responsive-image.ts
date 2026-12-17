import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import { RESPONSIVE_WIDTHS } from '../config/media';

/** Encoder quality per format. AVIF holds up well at lower numbers than WebP. */
const QUALITY = { avif: 50, webp: 70 } as const;

export interface ResponsiveSet {
  avif: string;
  webp: string;
  /** Fallback src for <img>: a mid-size WebP. */
  fallback: string;
  /** Intrinsic size of the fallback; used for width/height attributes (aspect ratio). */
  width: number;
  height: number;
}

/**
 * Builds AVIF + WebP srcsets for a full-bleed plate. Runs at build time only.
 * Don't read properties off `src` here (e.g. src.width): Astro treats any property access
 * as "original is used" and then ships the multi-megabyte master in dist.
 */
export async function buildResponsiveSet(src: ImageMetadata): Promise<ResponsiveSet> {
  const widths = [...RESPONSIVE_WIDTHS];

  const [avif, webp, fallback] = await Promise.all([
    getImage({ src, widths, format: 'avif', quality: QUALITY.avif }),
    getImage({ src, widths, format: 'webp', quality: QUALITY.webp }),
    getImage({ src, width: 1920, format: 'webp', quality: QUALITY.webp }),
  ]);

  return {
    avif: avif.srcSet.attribute,
    webp: webp.srcSet.attribute,
    fallback: fallback.src,
    width: Number(fallback.attributes.width),
    height: Number(fallback.attributes.height),
  };
}
