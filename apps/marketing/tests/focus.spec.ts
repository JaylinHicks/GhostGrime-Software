import { test, expect } from '@playwright/test';
import { clampedPanToCenter, coverFocusPoint, parseObjectPosition } from '../src/animations/focus';
import { WESTBROOK_EXTERIOR_FRAMING } from '../src/config/framing';

// Pure-function tests; no browser needed.
test.describe('coverFocusPoint', () => {
  const image = { w: 3840, h: 2160 };

  test('same aspect ratio maps percentages directly', () => {
    const p = coverFocusPoint({ w: 1920, h: 1080 }, image, { x: 50, y: 50 }, { x: 80, y: 80 });
    expect(p.x).toBeCloseTo(1536);
    expect(p.y).toBeCloseTo(864);
  });

  test('portrait viewport crops horizontally according to object-position', () => {
    // 390×844: image scales to 844 tall → 1500.4 wide; 82% object-position offsets by (390-1500.4)*0.82
    const { x: posX, y: posY } = parseObjectPosition(WESTBROOK_EXTERIOR_FRAMING.mobile);
    const focus = WESTBROOK_EXTERIOR_FRAMING.focus!;
    const p = coverFocusPoint({ w: 390, h: 844 }, image, { x: posX, y: posY }, focus);
    const rw = 3840 * (844 / 2160);
    expect(p.x).toBeCloseTo((390 - rw) * (posX / 100) + (focus.x / 100) * rw);
    expect(p.y).toBeCloseTo((focus.y / 100) * 844);
    // The entrance must land inside the visible viewport.
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(390);
  });

  test('clampedPanToCenter never lets the scaled plate expose an edge', () => {
    for (const c of [
      { w: 1440, h: 900 },
      { w: 1280, h: 800 },
      { w: 1024, h: 768 },
      { w: 768, h: 1024 },
      { w: 390, h: 844 },
    ]) {
      const p = { x: c.w * 0.8, y: c.h * 0.8 };
      for (const s of [1, 1.12, 1.5, 1.85, 2.1]) {
        const d = clampedPanToCenter(c, p, s);
        const left = p.x - p.x * s + d.x;
        const right = p.x + (c.w - p.x) * s + d.x;
        const top = p.y - p.y * s + d.y;
        const bottom = p.y + (c.h - p.y) * s + d.y;
        expect(left).toBeLessThanOrEqual(0.001);
        expect(right).toBeGreaterThanOrEqual(c.w - 0.001);
        expect(top).toBeLessThanOrEqual(0.001);
        expect(bottom).toBeGreaterThanOrEqual(c.h - 0.001);
      }
    }
  });

  test('parses computed object-position', () => {
    expect(parseObjectPosition('72% 50%')).toEqual({ x: 72, y: 50 });
    expect(parseObjectPosition('center')).toEqual({ x: 50, y: 50 });
  });
});
