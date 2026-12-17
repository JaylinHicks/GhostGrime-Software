/**
 * PROTOTYPE: Westbrook stills scene (see westbrook.config.ts).
 *
 * Still-image treatment of spec §5.4 "V01 Entrance": a camera push on GG-001 toward the
 * lit entrance, then a mask shaped and placed like the real doorway opens into GG-002.
 */
import { gsap, registerScene, type SceneBuilder } from '../scroll-controller';
import { clampedPanToCenter, coverFocusPoint, parseObjectPosition } from '../focus';
import { WESTBROOK_EXTERIOR_FRAMING } from '../../config/framing';
import { WESTBROOK_SCENE } from './westbrook.config';

export { WESTBROOK_SCENE };

type Range = readonly [number, number];
const dur = ([a, b]: Range) => b - a;

/** Small extra push while the doorway opens, so the exterior never sits still. */
const DOORWAY_DRIFT = 1.12;
const RECEDE_PUSH = 1.12;

const buildWestbrook: SceneBuilder = ({ section, q }) => {
  const { beats, maxPush, scrub } = WESTBROOK_SCENE;
  const exterior = q('[data-wb-exterior]');
  const exteriorImg = q<HTMLImageElement>('[data-wb-exterior] img');
  const scrim = q('[data-wb-scrim]');
  const copy = q('[data-wb-copy]');
  const body = q('[data-wb-body]');
  const cue = q('[data-wb-cue]');
  const lobby = q('[data-wb-lobby]');
  const lobbyPlate = q('[data-wb-lobby-plate]');
  const caption = q('[data-wb-caption]');

  const framing = WESTBROOK_EXTERIOR_FRAMING;
  const viewport = () => ({ w: exterior.clientWidth, h: exterior.clientHeight });
  const imageSize = () => ({ w: exteriorImg.naturalWidth || 3840, h: exteriorImg.naturalHeight || 2160 });

  // Where the entrance is on screen at scale 1 (depends on viewport shape and object-position).
  const focus = () =>
    coverFocusPoint(viewport(), imageSize(), parseObjectPosition(getComputedStyle(exteriorImg).objectPosition), framing.focus ?? { x: 50, y: 50 });

  // Pan toward center at a given scale, never revealing the plate's edges.
  const pan = (scale: number, amount = 1) => clampedPanToCenter(viewport(), focus(), scale, amount);

  // The doorway's on-screen rectangle at the end of the approach, as a clip-path inset.
  const doorInset = () => {
    const v = viewport();
    const img = imageSize();
    const cover = Math.max(v.w / img.w, v.h / img.h);
    const p = focus();
    const d = pan(maxPush);
    const ap = framing.aperture ?? { w: 8, h: 16 };
    const hw = ((ap.w / 100) * img.w * cover * maxPush) / 2;
    const hh = ((ap.h / 100) * img.h * cover * maxPush) / 2;
    const cx = p.x + d.x;
    const cy = p.y + d.y;
    const px = (n: number) => `${Math.max(0, n).toFixed(1)}px`;
    return `inset(${px(cy - hh)} ${px(v.w - (cx + hw))} ${px(v.h - (cy + hh))} ${px(cx - hw)} round 4px)`;
  };

  // Every tween is fromTo with explicit start values. invalidateOnRefresh (needed so the
  // geometry is recomputed on resize) re-records start values, and a plain .to() refreshed
  // mid-scroll would capture a half-animated state and never return to it.
  const tl: gsap.core.Timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      scrub,
      invalidateOnRefresh: true,
      // After a refresh, fromTo tweens re-apply their start state; re-render the current
      // frame so a refresh mid-scene (e.g. the window load event) can't leave it stale.
      onRefresh: (self) => {
        tl.progress(0, true).progress(self.progress, true);
      },
    },
  });

  tl.set(exterior, { transformOrigin: () => `${focus().x}px ${focus().y}px` }, 0)
    // Keep the timeline's total length at exactly 1 so positions read as progress.
    .set({}, {}, 1)

    // 0–15% hold. The scroll cue fades early so it doesn't linger.
    .fromTo(cue, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.06 }, 0.02)

    // 15–35% text recedes with light parallax; the camera starts to move.
    .fromTo(copy, { y: 0, autoAlpha: 1 }, { y: -70, autoAlpha: 0, duration: dur(beats.recede) }, beats.recede[0])
    .fromTo(body, { y: 0 }, { y: -24, duration: dur(beats.recede) }, beats.recede[0])
    .fromTo(scrim, { autoAlpha: 1 }, { autoAlpha: 0, duration: dur(beats.recede) }, beats.recede[0])
    .fromTo(
      exterior,
      { scale: 1, x: 0, y: 0 },
      {
        scale: RECEDE_PUSH,
        x: () => pan(RECEDE_PUSH, 0.25).x,
        y: () => pan(RECEDE_PUSH, 0.25).y,
        duration: dur(beats.recede),
      },
      beats.recede[0],
    )

    // 35–60% approach the doorway, accelerating into it.
    .fromTo(
      exterior,
      { scale: RECEDE_PUSH, x: () => pan(RECEDE_PUSH, 0.25).x, y: () => pan(RECEDE_PUSH, 0.25).y },
      {
        scale: maxPush,
        x: () => pan(maxPush).x,
        y: () => pan(maxPush).y,
        duration: dur(beats.approach),
        ease: 'power1.in',
        immediateRender: false,
      },
      beats.approach[0],
    )

    // 60–75% doorway: the exterior drifts in a little more (scaling about the door keeps it
    // in place) while the lobby opens from the door's exact on-screen rectangle.
    .fromTo(
      exterior,
      { scale: maxPush },
      { scale: maxPush * DOORWAY_DRIFT, duration: 1 - beats.doorway[0], ease: 'power1.out', immediateRender: false },
      beats.doorway[0],
    )
    .fromTo(lobby, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.012 }, beats.doorway[0] - 0.006)
    .fromTo(
      lobby,
      { clipPath: () => doorInset() },
      { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: dur(beats.doorway) + 0.05, ease: 'power2.inOut' },
      beats.doorway[0],
    )
    .fromTo(lobbyPlate, { scale: 1.35 }, { scale: 1, duration: 1 - beats.doorway[0], ease: 'power2.out' }, beats.doorway[0])

    // 75–100% interior reveal: caption settles in, then the frame holds for the handoff.
    .fromTo(caption, { autoAlpha: 0, y: 32 }, { autoAlpha: 1, y: 0, duration: 0.13, ease: 'power2.out' }, beats.reveal[0] + 0.03);

  return { timeline: tl };
};

registerScene(WESTBROOK_SCENE.sceneKey, buildWestbrook);
