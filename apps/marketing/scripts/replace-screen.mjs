#!/usr/bin/env node
/**
 * Replace a tracked screen with the OFFICIAL GhostGrime logo (spec §4: never ship generated
 * approximations of the logo). Run after extract-frames.mjs and track-screen.mjs.
 *
 * For each frame in screen.json: fills the tracked quad with the screen's own white, then draws
 * public/ghostgrime-logo.png with an affine transform matching the screen's perspective.
 * Applies to every size variant and to the <id>-last.png poster master.
 *
 * Usage: node scripts/replace-screen.mjs <id> <version> [--logo public/ghostgrime-logo.png] [--width 0.72]
 *
 * Re-running is safe: the overlay fully covers the screen, so the result is the same.
 * To change the logo (e.g. when an official SVG arrives), re-run extract-frames first for clean frames.
 */
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Windows: sharp's cache keeps input files open, which blocks writing back to the same path.
sharp.cache(false);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const [id, version] = args;
if (!id || !version) {
  console.error('Usage: node scripts/replace-screen.mjs <id> <version> [--logo path] [--width 0.72]');
  process.exit(1);
}
const logoPath = path.resolve(root, flag('logo', 'public/ghostgrime-logo.png'));
const LOGO_WIDTH = Number(flag('width', 0.72)); // fraction of the screen's width

const dir = path.join(root, 'public', 'frames', id, version);
const manifest = JSON.parse(await fs.readFile(path.join(dir, 'manifest.json'), 'utf8'));
const screen = JSON.parse(await fs.readFile(path.join(dir, 'screen.json'), 'utf8'));
const logoMeta = await sharp(logoPath).metadata();
const logoData = `data:image/png;base64,${(await fs.readFile(logoPath)).toString('base64')}`;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (v) => Math.hypot(v[0], v[1]);

/** SVG overlay (in a canvas of w×h) for one tracked quad given in source pixels. */
function overlaySvg(quad, w, h) {
  const k = w / screen.sourceWidth;
  const [TL, TR, BR, BL] = quad.map(([x, y]) => [x * k, y * k]);
  const ex = sub(TR, TL); // screen "x" axis
  const ey = sub(BL, TL); // screen "y" axis

  // Logo box in unit screen coords, centred, keeping the logo's real aspect ratio.
  const uw = LOGO_WIDTH;
  const vh = (uw * len(ex) * (logoMeta.height / logoMeta.width)) / len(ey);
  const u0 = (1 - uw) / 2;
  const v0 = (1 - vh) / 2;
  // Map logo pixels → unit square → screen.
  const sx = uw / logoMeta.width;
  const sy = vh / logoMeta.height;
  const m = [
    ex[0] * sx,
    ex[1] * sx,
    ey[0] * sy,
    ey[1] * sy,
    TL[0] + ex[0] * u0 + ey[0] * v0,
    TL[1] + ex[1] * u0 + ey[1] * v0,
  ].map((n) => n.toFixed(4));

  const pts = [TL, TR, BR, BL].map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const blur = Math.max(0.25, 0.4 * k);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}">
  <defs><filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${blur.toFixed(2)}"/></filter></defs>
  <polygon points="${pts}" fill="${screen.fill}" stroke="${screen.fill}" stroke-width="${(1.5 * k).toFixed(2)}" stroke-linejoin="round"/>
  <image filter="url(#soft)" width="${logoMeta.width}" height="${logoMeta.height}" xlink:href="${logoData}" transform="matrix(${m.join(' ')})"/>
</svg>`);
}

let count = 0;
for (const [frame, quad] of Object.entries(screen.frames)) {
  const name = `${String(frame).padStart(4, '0')}.webp`;
  for (const s of manifest.sizes) {
    const file = path.join(dir, s.name, name);
    const quality = { sm: 62, md: 64, lg: 66 }[s.name] ?? 65;
    const out = await sharp(await fs.readFile(file)).composite([{ input: overlaySvg(quad, s.width, s.height) }]).webp({ quality, effort: 5 }).toBuffer();
    await fs.writeFile(file, out);
    count++;
  }
}

// Poster master for the last frame (full source size).
const lastFrame = String(manifest.frameCount - 1);
if (screen.frames[lastFrame]) {
  const poster = path.join(root, 'src', 'assets', 'cinematic', `${id}-last.png`);
  const out = await sharp(await fs.readFile(poster)).composite([{ input: overlaySvg(screen.frames[lastFrame], screen.sourceWidth, screen.sourceHeight) }]).png().toBuffer();
  await fs.writeFile(poster, out);
  count++;
}
// Keep the manifest's byte totals accurate after re-encoding.
for (const s of manifest.sizes) {
  const files = await fs.readdir(path.join(dir, s.name));
  let total = 0;
  for (const f of files) total += (await fs.stat(path.join(dir, s.name, f))).size;
  s.totalBytes = total;
}
await fs.writeFile(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));

console.log(`replaced screen in ${count} images`);
