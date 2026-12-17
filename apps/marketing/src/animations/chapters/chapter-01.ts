/**
 * Chapter 01: the Toy City video hero, scrubbed by native scroll.
 *
 * One scrubbed timeline drives both the frame index and the HTML overlays, so copy and
 * picture can't drift apart. The poster <img> (LCP) stays visible until the canvas has
 * drawn its first frame; frames start loading only after the page has loaded.
 */
import { gsap, registerScene, type SceneBuilder } from '../scroll-controller';
import { FrameSequence } from '../frame-sequence';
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
  const outro = q('[data-tc-outro]');
  const outroCopy = q('[data-tc-outro-copy]');

  const player = new FrameSequence({
    canvas,
    manifest: sequence.manifest,
    basePath: sequence.basePath,
    focusTrack: sequence.focusTrack,
    onReady: () => {
      section.dataset.sequenceReady = '';
    },
  });
  const state = { frame: 0 };
  const render = () => player.render(state.frame);
  render();

  // Start loading after load + idle, or as soon as the visitor starts scrolling.
  const cancelIdle = afterLoadIdle(() => player.start());
  const onScroll = () => player.start();
  window.addEventListener('scroll', onScroll, { once: true, passive: true });

  // Every tween is fromTo with explicit start values, so a refresh mid-scroll can't capture
  // a half-animated state (see the same note in prototypes/westbrook.ts).
  const tl: gsap.core.Timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      scrub,
      invalidateOnRefresh: true,
      onRefresh: (self) => {
        tl.progress(0, true).progress(self.progress, true);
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

    // Outro: the tagline settles in as the city lights up, then holds.
    .fromTo(outro, { autoAlpha: 0 }, { autoAlpha: 1, duration: dur(beats.outroIn) * 0.6 }, beats.outroIn[0])
    .fromTo(
      outroCopy,
      { y: 28, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: dur(beats.outroIn), ease: 'power2.out' },
      beats.outroIn[0],
    );

  return {
    timeline: tl,
    // Called when gsap.matchMedia reverts the scene (e.g. reduced motion switched on).
    cleanup: () => {
      cancelIdle();
      window.removeEventListener('scroll', onScroll);
      player.destroy();
      delete section.dataset.sequenceReady;
    },
  };
};

registerScene(CHAPTER_01.sceneKey, buildChapter01);
