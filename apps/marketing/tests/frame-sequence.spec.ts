import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { focusAt, loadOrder, pickSize } from '../src/animations/frame-sequence';
import { CHAPTER_01 } from '../src/animations/chapters/chapter-01.config';
import { TOY_CITY_FIRST_FRAMING, TOY_CITY_LAST_FRAMING } from '../src/config/framing';
import { END_VIEW, coverRect, toyCityEndView } from '../src/animations/frame-geometry';
import { describePins, toyCityPins } from '../src/data/toyCityPins';

// Pure-function and asset checks; no browser needed.
const { manifest, focusTrack } = CHAPTER_01.sequence;
const SOURCE = { width: 1920, height: 1080 };

test.describe('loadOrder', () => {
  test('starts with the first and last frames, covers every frame exactly once', () => {
    const order = loadOrder(180);
    expect(order.slice(0, 2)).toEqual([0, 179]);
    expect(order).toHaveLength(180);
    expect(new Set(order).size).toBe(180);
  });

  test('is coarse-to-fine: the first pass spans the whole range', () => {
    const first = loadOrder(180).slice(0, 8);
    expect(Math.max(...first)).toBeGreaterThan(150);
    expect(first).toContain(32);
  });
});

test.describe('focusAt', () => {
  test('holds the end values and interpolates between keys', () => {
    const track = [
      [0, 20],
      [10, 80],
    ] as const;
    expect(focusAt(track, -5)).toBe(20);
    expect(focusAt(track, 0)).toBe(20);
    expect(focusAt(track, 5)).toBeCloseTo(50);
    expect(focusAt(track, 10)).toBe(80);
    expect(focusAt(track, 99)).toBe(80);
    expect(focusAt(undefined, 5)).toBe(50);
  });

  test('first poster matches the canvas at frame 0; last poster matches the end view', () => {
    const x = (pos: string) => Number.parseFloat(pos);
    expect(focusAt(focusTrack, 0)).toBe(x(TOY_CITY_FIRST_FRAMING.desktop));
    expect(focusAt(focusTrack, 0)).toBe(x(TOY_CITY_FIRST_FRAMING.mobile));
    expect(x(TOY_CITY_LAST_FRAMING.desktop)).toBe(END_VIEW.focusX);
  });
});

test.describe('pickSize', () => {
  const sizes = manifest.sizes;
  const name = (css: { width: number; height: number }, dpr: number, saveData = false) =>
    pickSize(sizes, SOURCE, css, dpr, { saveData }).name;

  test('desktop 1440 at 1x uses lg; 1024 at 1x uses md', () => {
    expect(name({ width: 1440, height: 900 }, 1)).toBe('lg');
    expect(name({ width: 1024, height: 768 }, 1)).toBe('md');
  });

  test('portrait phones are capped at md, whatever the DPR', () => {
    expect(name({ width: 390, height: 844 }, 3)).toBe('md');
    expect(name({ width: 768, height: 1024 }, 2)).toBe('md');
  });

  test('Save-Data always gets the smallest size', () => {
    expect(name({ width: 1920, height: 1080 }, 2, true)).toBe('sm');
  });
});

test.describe('frame assets', () => {
  const dir = path.resolve('public', CHAPTER_01.sequence.basePath.replace(/^\//, ''));

  test('every size folder has exactly frameCount frames', () => {
    for (const s of manifest.sizes) {
      const files = fs.readdirSync(path.join(dir, s.name)).filter((f) => f.endsWith('.webp'));
      expect(files, s.name).toHaveLength(manifest.frameCount);
    }
  });

  test('no single size is heavier than its budget', () => {
    // Budgets per visitor (only one size is ever loaded): keeps the hero lighter than a typical video.
    const budget: Record<string, number> = { sm: 4.5e6, md: 6e6, lg: 9e6 };
    for (const s of manifest.sizes) {
      const files = fs.readdirSync(path.join(dir, s.name));
      const total = files.reduce((n, f) => n + fs.statSync(path.join(dir, s.name, f)).size, 0);
      expect(total, s.name).toBeLessThan(budget[s.name]);
    }
  });
});

test.describe('end view geometry', () => {
  const frame = { w: 1920, h: 1080 };

  test('landscape: cover, centred on 46% of the frame', () => {
    const r = toyCityEndView({ w: 1440, h: 900 }, frame);
    expect(r).toEqual(coverRect({ w: 1440, h: 900 }, frame, 46, 50));
    expect(r.h).toBeCloseTo(900);
  });

  test('portrait: 1.45× the stage width with 46% of the frame at the screen centre', () => {
    const r = toyCityEndView({ w: 390, h: 844 }, frame);
    expect(r.w).toBeCloseTo(390 * 1.45);
    expect(r.h).toBeCloseTo((390 * 1.45 * 9) / 16);
    expect(r.x + 0.46 * r.w).toBeCloseTo(195);
  });

  test('every pin anchor is on screen in the end view at the acceptance sizes', () => {
    for (const stage of [{ w: 1440, h: 810 }, { w: 1280, h: 800 }, { w: 1024, h: 768 }, { w: 768, h: 1024 }, { w: 390, h: 844 }]) {
      const r = toyCityEndView(stage, frame);
      for (const p of toyCityPins) {
        const left = r.x + (p.x / 100) * r.w;
        const top = r.y + (p.y / 100) * r.h;
        expect(left, `${stage.w}x${stage.h} pin ${p.value}`).toBeGreaterThan(0);
        expect(left).toBeLessThan(stage.w);
        expect(top).toBeGreaterThan(0);
        expect(top).toBeLessThan(stage.h);
      }
    }
  });
});

test.describe('toyCityPins', () => {
  test('summary sentence is generated from the data', () => {
    expect(describePins(toyCityPins)).toBe(
      'Five contracts are profitable; Westbrook Office Center loses $900 a month and Northgate Labs runs at −6% margin.',
    );
    expect(describePins([{ x: 0, y: 0, kind: 'gain', value: '+1%' }])).toBe('One contract is profitable.');
  });
});
