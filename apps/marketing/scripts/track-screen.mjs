#!/usr/bin/env node
/**
 * Track a bright screen quad through an extracted frame sequence, for screen replacement
 * (spec §5.2 "replace conceptual screen with real UI"; §4 "no generated logo approximations").
 *
 * Finds near-white pixels inside a search box and takes the extreme points along the two
 * diagonals as the four corners. Works for a white, roughly rectangular screen seen at an angle.
 *
 * Usage:
 *   node scripts/track-screen.mjs <id> <version> --box x,y,w,h [--from N] [--min-area 0.25]
 *   (box in source pixels, e.g. 1380,180,420,380 for the Toy City laptop)
 *
 * Writes public/frames/<id>/<version>/screen.json:
 *   { sourceWidth, sourceHeight, fill: "#rrggbb", frames: { "172": [[x,y] TL, TR, BR, BL], … } }
 */
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const [id, version] = args;
const [bx, by, bw, bh] = flag('box', '').split(',').map(Number);
if (!id || !version || !bw) {
  console.error('Usage: node scripts/track-screen.mjs <id> <version> --box x,y,w,h [--from N]');
  process.exit(1);
}
const FROM = Number(flag('from', 0));
const MIN_AREA = Number(flag('min-area', 0.25)); // fraction of the largest detected area to count as "screen fully on"
const WHITE = 232;

const dir = path.join(root, 'public', 'frames', id, version);
const manifest = JSON.parse(await fs.readFile(path.join(dir, 'manifest.json'), 'utf8'));
const lg = manifest.sizes.find((s) => s.name === 'lg');
const scale = manifest.width / lg.width; // lg frames are full-size, but stay generic

const results = [];
for (let i = FROM; i < manifest.frameCount; i++) {
  const file = path.join(dir, 'lg', `${String(i).padStart(4, '0')}.webp`);
  const { data, info } = await sharp(file)
    .extract({ left: Math.round(bx / scale), top: Math.round(by / scale), width: Math.round(bw / scale), height: Math.round(bh / scale) })
    .raw()
    .toBuffer({ resolveWithObject: true });

  let area = 0;
  let sum = [0, 0, 0];
  const ext = { tl: [Infinity, 0, 0], br: [-Infinity, 0, 0], tr: [-Infinity, 0, 0], bl: [Infinity, 0, 0] };
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const k = (y * info.width + x) * info.channels;
      const r = data[k], g = data[k + 1], b = data[k + 2];
      if (r < WHITE || g < WHITE || b < WHITE) continue;
      area++;
      sum[0] += r; sum[1] += g; sum[2] += b;
      const X = x * scale + bx, Y = y * scale + by;
      if (X + Y < ext.tl[0]) ext.tl = [X + Y, X, Y];
      if (X + Y > ext.br[0]) ext.br = [X + Y, X, Y];
      if (X - Y > ext.tr[0]) ext.tr = [X - Y, X, Y];
      if (X - Y < ext.bl[0]) ext.bl = [X - Y, X, Y];
    }
  }
  results.push({
    i,
    area,
    quad: [ext.tl, ext.tr, ext.br, ext.bl].map(([, x, y]) => [Math.round(x), Math.round(y)]),
    fill: area ? sum.map((s) => Math.round(s / area)) : null,
  });
}

const maxArea = Math.max(...results.map((r) => r.area));
const on = results.filter((r) => r.area >= maxArea * MIN_AREA);
for (const r of results) console.log(String(r.i).padStart(4), String(r.area).padStart(7), r.area >= maxArea * MIN_AREA ? 'ON ' : 'off', JSON.stringify(r.quad));

const fillAvg = on.reduce((a, r) => a.map((v, j) => v + r.fill[j]), [0, 0, 0]).map((v) => Math.round(v / on.length));
const hex = '#' + fillAvg.map((v) => v.toString(16).padStart(2, '0')).join('');
const out = {
  sourceWidth: manifest.width,
  sourceHeight: manifest.height,
  fill: hex,
  frames: Object.fromEntries(on.map((r) => [r.i, r.quad])),
};
await fs.writeFile(path.join(dir, 'screen.json'), JSON.stringify(out, null, 1));
console.log(`screen ON in ${on.length} frames (${on[0]?.i}–${on.at(-1)?.i}); fill ${hex}; wrote screen.json`);
