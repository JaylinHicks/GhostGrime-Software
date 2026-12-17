/**
 * Chapter 01: the Toy City video hero, scrubbed by native scroll.
 *
 * One scrubbed timeline drives the frame index, the end-view pullback and the HTML overlays,
 * so copy and picture can't drift apart. The poster <img> (LCP) stays visible until the canvas
 * has drawn its first frame; frames start loading only after the page has loaded.
 *
 * On the hold, the profit/loss bubbles are pinned to the drawn frame (PinLayer) and shown
 * once the last frame is on screen; the closing line follows. Both are class toggles, so
 * their CSS entrance animations replay every time they reappear.
 */
import { gsap, registerScene, type SceneBuilder } from '../scroll-controller';
import { FrameSequence } from '../frame-sequence';
import { toyCityEndView } from '../frame-geometry';
import { PinLayer } from '../pin-layer';
import { CHAPTER_01 } from './chapter-01.config';

export { CHAPTER_01 };

type Range = readonly [number, number];
const dur = ([a, b]: Range) => b - a;

/** Run once the page has loaded and gone idle, so frames never compete with the LCP poster. */
function afterLoadIdle(fn: () => void): () => void {
  let cancelled = false;
  let idleId = 0;
  const go = () => {
    if (cancelled) return;
    if ('requestIdleCallback' in window) idleId = window.requestIdleCallback(() => !cancelled && fn(), { timeout: 1500 });
    else setTimeout(() => !cancelled && fn(), 200);
  };
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener('load', go);
    if (idleId && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId);
  };
}

const buildChapter01: SceneBuilder = ({ section, q }) => {
  const { beats, scrub, sequence } = CHAPTER_01;
  const last = sequence.manifest.frameCount - 1;

  const canvas = q<HTMLCanvasElement>('[data-tc-canvas]');
  const scrim = q('[data-tc-scrim]');
  const copy = q('[data-tc-copy]');
  const body = q('[data-tc-body]');
  const cue = q('[data-tc-cue]');
  const loader = q('[data-tc-loader]');
  const pinsEl = q('[data-tc-pins]');
  const stageBg = getComputedStyle(section).getPropertyValue('--color-brand-navy-hover').trim() || '#0b1c2e';

  let pins: PinLayer | null = null;
  // Defined below; called from player callbacks, so declare first.
  let syncOverlays = () => {};

  const player = new FrameSequence({
    canvas,
    manifest: sequence.manifest,
    basePath: sequence.basePath,
    focusTrack: sequence.focusTrack,
    endView: toyCityEndView,
    background: stageBg,
    onReady: () => {
      section.dataset.sequenceReady = '';
    },
    onDraw: () => {
      // Pins only matter on the hold; skip the work (and any style churn) while the video plays.
      if (state.view > 0) pins?.layout();
      syncOverlays();
    },
    onProgress: (loaded, total) => {
      loader.style.setProperty('--progress', String(loaded / total));
      if (loaded === total) loader.dataset.done = '';
    },
  });
  const state = { frame: 0, view: 0 };
  pins = new PinLayer(pinsEl, () => player.rect());

  const render = () => player.render(state.frame);
  const setView = () => player.setViewMix(state.view);
  render();

  // Start loading after load + idle, or as soon as the visitor starts scrolling.
  const cancelIdle = afterLoadIdle(() => player.start());
  const onScroll = () => player.start();
  window.addEventListener('scroll', onScroll, { once: true, passive: true });

  // Every tween is fromTo with explicit start values, so a refresh mid-scroll can't capture
  // a half-animated state (see the same note in prototypes/westbrook.ts).
  const tl: gsap.core.Timeline = gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: () => syncOverlays(),
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      scrub,
      invalidateOnRefresh: true,
      onRefresh: (self) => {
        tl.progress(0, true).progress(self.progress, true);
        // progress() above suppresses onUpdate, so push the restored frame and view into the
        // player ourselves (otherwise a resize on the hold leaves the end view un-applied).
        render();
        setView();
        syncOverlays();
      },
    },
  });

  tl.set({}, {}, 1) // total length exactly 1, so positions read as progress

    // The picture: frame index follows scroll linearly across the frames beat.
    .fromTo(state, { frame: 0 }, { frame: last, duration: dur(beats.frames), onUpdate: render }, beats.frames[0])

    // Intro: scroll cue goes first, then the copy lifts away with light parallax.
    .fromTo(cue, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.03 }, 0.005)
    .fromTo(copy, { y: 0, autoAlpha: 1 }, { y: -60, autoAlpha: 0, duration: dur(beats.introOut) }, beats.introOut[0])
    .fromTo(body, { y: 0 }, { y: -20, duration: dur(beats.introOut) }, beats.introOut[0])
    .fromTo(scrim, { autoAlpha: 1 }, { autoAlpha: 0, duration: dur(beats.introOut) + 0.03 }, beats.introOut[0])

    // Hold: ease from the laptop close-up to the end view that shows every building.
    .fromTo(state, { view: 0 }, { view: 1, duration: dur(beats.pullback), ease: 'power2.inOut', onUpdate: setView }, beats.pullback[0]);

  // Bubbles need the real last frame on screen (not a nearby stand-in while loading).
  syncOverlays = () => {
    const p = tl.progress();
    pins?.setShown(player.drawnFrame === last && p >= beats.pins);
    section.toggleAttribute('data-closing', p > beats.closing);
  };
  syncOverlays();
  // Enable overlay transitions after the hidden state has been painted (see Hero.astro).
  const armId = requestAnimationFrame(() => requestAnimationFrame(() => (section.dataset.armed = '')));

  return {
    timeline: tl,
    // Called when gsap.matchMedia reverts the scene (e.g. reduced motion switched on).
    cleanup: () => {
      cancelIdle();
      cancelAnimationFrame(armId);
      delete section.dataset.armed;
      window.removeEventListener('scroll', onScroll);
      pins?.destroy();
      pins = null;
      player.destroy();
      delete section.dataset.sequenceReady;
      section.removeAttribute('data-closing');
    },
  };
};

registerScene(CHAPTER_01.sceneKey, buildChapter01);
