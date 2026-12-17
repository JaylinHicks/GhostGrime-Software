import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { focusAt, loadOrder, pickSize } from '../src/animations/frame-sequence';
import { CHAPTER_01 } from '../src/animations/chapters/chapter-01.config';
import { TOY_CITY_FIRST_FRAMING, TOY_CITY_LAST_FRAMING } from '../src/config/framing';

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

  test('posters match the canvas focus at the first and last frame (no jump on swap)', () => {
    const x = (pos: string) => Number.parseFloat(pos);
    expect(focusAt(focusTrack, 0)).toBe(x(TOY_CITY_FIRST_FRAMING.desktop));
    expect(focusAt(focusTrack, 0)).toBe(x(TOY_CITY_FIRST_FRAMING.mobile));
    expect(focusAt(focusTrack, manifest.frameCount - 1)).toBe(x(TOY_CITY_LAST_FRAMING.desktop));
    expect(focusAt(focusTrack, manifest.frameCount - 1)).toBe(x(TOY_CITY_LAST_FRAMING.mobile));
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
