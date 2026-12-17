#!/usr/bin/env node
/**
 * Extract a scroll-scrub frame sequence from a video (spec §5.3, §6.2).
 *
 * No FFmpeg needed: drives the locally installed Chrome (via Playwright) to seek the video
 * frame by frame, screenshots each frame at native size, and encodes WebP variants with sharp.
 *
 * Usage:
 *   node scripts/extract-frames.mjs <video> <sequence-id> [--frames 180] [--version v1]
 *
 * Output:
 *   public/frames/<id>/<version>/{sm,md,lg}/0000.webp …   (served, immutable)
 *   public/frames/<id>/<version>/manifest.json             (frame count, sizes, source info)
 *   src/assets/cinematic/<id>-first.png, <id>-last.png     (poster masters for the image pipeline)
 */
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const [videoArg, id] = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!videoArg || !id) {
  console.error('Usage: node scripts/extract-frames.mjs <video> <sequence-id> [--frames 180] [--version v1]');
  process.exit(1);
}
const FRAMES = Number(flag('frames', 180));
const VERSION = flag('version', 'v1');

/** Output sizes. Height follows the source aspect ratio. */
const SIZES = [
  { name: 'sm', width: 960, quality: 62 },
  { name: 'md', width: 1280, quality: 64 },
  { name: 'lg', width: 1920, quality: 66 },
];

const video = path.resolve(videoArg);
const outDir = path.join(root, 'public', 'frames', id, VERSION);
const posterDir = path.join(root, 'src', 'assets', 'cinematic');

const browser = await chromium.launch({ channel: 'chrome' });
const probe = await browser.newPage();
await probe.goto(pathToFileURL(video).href);
const meta = await probe.evaluate(async () => {
  const v = document.querySelector('video');
  await new Promise((r) => (v.readyState >= 1 ? r() : v.addEventListener('loadedmetadata', r, { once: true })));
  return { duration: v.duration, width: v.videoWidth, height: v.videoHeight };
});
await probe.close();
console.log(`source ${meta.width}×${meta.height}, ${meta.duration.toFixed(3)}s → ${FRAMES} frames`);

const page = await browser.newPage({ viewport: { width: meta.width, height: meta.height }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(video).href);
await page.addStyleTag({
  content: `html,body{margin:0;background:#000;overflow:hidden}
    video{position:fixed;left:0;top:0;width:${meta.width}px!important;height:${meta.height}px!important;max-width:none!important;max-height:none!important;object-fit:fill}`,
});
await page.evaluate(() => {
  const v = document.querySelector('video');
  v.muted = true;
  v.controls = false;
  v.pause();
});

for (const s of SIZES) await fs.mkdir(path.join(outDir, s.name), { recursive: true });
await fs.mkdir(posterDir, { recursive: true });

// Sample evenly across the clip, staying half a source frame inside the last frame.
const lastT = meta.duration - 1 / 48;
const bytes = Object.fromEntries(SIZES.map((s) => [s.name, 0]));

for (let i = 0; i < FRAMES; i++) {
  const t = (lastT * i) / (FRAMES - 1);
  await page.evaluate(async (t) => {
    const v = document.querySelector('video');
    await new Promise((resolve) => {
      v.addEventListener('seeked', resolve, { once: true });
      v.currentTime = t;
    });
    // Wait until the seeked frame is actually presented before screenshotting.
    await new Promise((resolve) => {
      const done = setTimeout(resolve, 250);
      v.requestVideoFrameCallback?.(() => {
        clearTimeout(done);
        resolve();
      });
    });
  }, t);
  const png = await page.screenshot({ type: 'png' });

  const name = String(i).padStart(4, '0');
  for (const s of SIZES) {
    const buf = await sharp(png).resize({ width: s.width }).webp({ quality: s.quality, effort: 5 }).toBuffer();
    bytes[s.name] += buf.length;
    await fs.writeFile(path.join(outDir, s.name, `${name}.webp`), buf);
  }
  if (i === 0) await fs.writeFile(path.join(posterDir, `${id}-first.png`), png);
  if (i === FRAMES - 1) await fs.writeFile(path.join(posterDir, `${id}-last.png`), png);
  if (i % 20 === 0) process.stdout.write(`  frame ${i}/${FRAMES}\n`);
}
await browser.close();

const manifest = {
  id,
  version: VERSION,
  frameCount: FRAMES,
  width: meta.width,
  height: meta.height,
  source: { file: path.basename(video), duration: meta.duration },
  sizes: SIZES.map((s) => ({
    name: s.name,
    width: s.width,
    height: Math.round((s.width * meta.height) / meta.width),
    totalBytes: bytes[s.name],
  })),
  generatedAt: new Date().toISOString(),
};
await fs.writeFile(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

for (const s of manifest.sizes) console.log(`${s.name}: ${(s.totalBytes / 1024 / 1024).toFixed(2)} MB total, ${(s.totalBytes / FRAMES / 1024).toFixed(0)} KB/frame`);
console.log(`wrote ${outDir}`);
