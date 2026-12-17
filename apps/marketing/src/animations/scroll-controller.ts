/**
 * Central scroll-scene controller (spec §5.3, §8).
 *
 * Each chapter registers a builder keyed by its `data-scene` value. On page load we
 * mount every scene found in the DOM. Builders only run when motion is allowed;
 * gsap.matchMedia reverts them automatically if the visitor turns on reduced motion.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const MOTION_OK = '(prefers-reduced-motion: no-preference)';
export const MOTION_REDUCED = '(prefers-reduced-motion: reduce)';

export interface SceneContext {
  section: HTMLElement;
  /** Shorthand for section.querySelector, throws if the element is missing. */
  q: <T extends Element = HTMLElement>(selector: string) => T;
}

export interface SceneHandle {
  timeline: gsap.core.Timeline;
  /** Releases anything GSAP doesn't own (players, listeners). Runs when the scene is reverted. */
  cleanup?: () => void;
}

/** Builds a chapter's scrubbed timeline. Runs inside gsap.matchMedia, so it is auto-reverted. */
export type SceneBuilder = (ctx: SceneContext) => SceneHandle;

const registry = new Map<string, SceneBuilder>();
const handles = new Map<string, SceneHandle>();

export function registerScene(key: string, builder: SceneBuilder): void {
  registry.set(key, builder);
}

/** Latest mounted handle for a scene, so later chapters can read or chain from it. */
export function getSceneHandle(key: string): SceneHandle | undefined {
  return handles.get(key);
}

function makeContext(section: HTMLElement): SceneContext {
  return {
    section,
    q: <T extends Element = HTMLElement>(selector: string) => {
      const el = section.querySelector<T>(selector);
      if (!el) throw new Error(`[scroll-scene] Missing ${selector} in #${section.id}`);
      return el;
    },
  };
}

/**
 * Plates marked `data-defer` stay unfetched until the page has loaded and gone idle
 * (inline script in Base.astro). Release them earlier if the visitor starts scrolling a scene.
 */
function releaseDeferredPlatesOnScroll(section: HTMLElement): void {
  ScrollTrigger.create({
    trigger: section,
    start: 'top top-=1',
    once: true,
    onEnter: () => document.documentElement.classList.add('defer-released'),
  });
}

/** Reduced motion: a simple opacity fade as panels enter the viewport, no transforms. */
function mountReducedFades(section: HTMLElement): () => void {
  const targets = section.querySelectorAll<HTMLElement>('[data-fade]');
  if (!targets.length || !('IntersectionObserver' in window)) return () => {};
  section.dataset.fadeReady = '';
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          io.unobserve(e.target);
        }
      }
    },
    { threshold: 0.2 },
  );
  targets.forEach((t) => io.observe(t));
  return () => {
    io.disconnect();
    delete section.dataset.fadeReady;
  };
}

/** Mounts all registered scenes present in the document. Returns a cleanup function. */
export function mountScenes(root: ParentNode = document): () => void {
  const mm = gsap.matchMedia();
  const sections = Array.from(root.querySelectorAll<HTMLElement>('[data-scene]'));

  for (const section of sections) {
    mm.add(MOTION_REDUCED, () => mountReducedFades(section));
    const key = section.dataset.scene ?? '';
    const builder = registry.get(key);
    if (!builder) continue;

    mm.add(MOTION_OK, () => {
      let handle: SceneHandle | undefined;
      try {
        // data-ready switches the CSS to the layered, sticky layout. Set it before building
        // so ScrollTrigger measures the final section height.
        section.dataset.ready = '';
        releaseDeferredPlatesOnScroll(section);
        handle = builder(makeContext(section));
        handles.set(key, handle);
      } catch (error) {
        // Fail safe: fall back to the static stacked layout rather than a broken scene.
        delete section.dataset.ready;
        console.error(error);
      }
      return () => {
        handle?.cleanup?.();
        delete section.dataset.ready;
        handles.delete(key);
      };
    });
  }

  ScrollTrigger.refresh();
  return () => mm.revert();
}

export { gsap, ScrollTrigger };
