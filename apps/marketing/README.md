# GhostGrime marketing site

Static Astro site for the public GhostGrime marketing pages. Source of truth for stack, structure, motion and acceptance criteria: [`docs/GhostGrime_Marketing_Website_Technical_Specification.md`](docs/GhostGrime_Marketing_Website_Technical_Specification.md).

**Stack:** Astro 5 · TypeScript (strict) · Tailwind CSS 4 · GSAP 3 + ScrollTrigger · Playwright. React is not installed yet; add `@astrojs/react` when the first interactive island (product demos) lands.

**Node:** 22.12+ (see `.nvmrc`, developed on 24).

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install dependencies (also links `packages/design-tokens`) |
| `npm run dev` | Dev server at http://localhost:4321 |
| `npm run check` | Type check (`astro check`) |
| `npm run build` | Production build to `dist/` (generates AVIF/WebP image variants) |
| `npm run preview` | Serve `dist/` |
| `npm test` | Build, serve and run Playwright tests at 1440 and 390 |
| `npm run verify` | check + build + test |

Playwright uses your installed Chrome locally (`channel: 'chrome'`). In CI, run `npx playwright install chromium`.

## How the cinematic chapters work

```
src/
├── animations/
│   ├── scroll-controller.ts      registerScene / mountScenes; reduced-motion handling
│   ├── focus.ts                  object-fit:cover focal-point and pan-clamping math
│   ├── frame-sequence.ts         canvas player for scroll-scrubbed video frames
│   ├── chapters/
│   │   ├── chapter-01.config.ts  handoff contract (ids, beats, tone, frames): safe to import anywhere
│   │   └── chapter-01.ts         Chapter 1 timeline: Toy City video hero
│   └── prototypes/westbrook*.ts  the earlier stills version of Chapter 1 (/prototypes/westbrook)
├── components/cinematic/
│   ├── ScrollScene.astro         tall section + sticky stage; static stacked fallback
│   ├── CinematicPlate.astro      full-bleed responsive AVIF/WebP plate (priority or lazy)
│   └── PlatePreload.astro        <link rel=preload> for the LCP plate
├── config/
│   ├── media.ts                  typed media manifest (build-time only)
│   ├── framing.ts                plate framing/focus data (client-safe)
│   └── site.ts                   nav links and CTA destinations
├── sections/                     one file per chapter (Hero.astro = Chapter 1)
└── pages/prototypes/             noindex reference pages (not linked from the site)
```

- **Progressive enhancement.** Without JS, or with `prefers-reduced-motion: reduce`, each scene renders as stacked full-viewport panels with all text and CTAs. When a scene's controller mounts it sets `data-ready`, and CSS switches to the layered sticky layout. Native scrolling drives progress: no scroll-jacking, no GSAP pinning.
- **Video chapters** play a pre-extracted frame sequence on a `<canvas>`, scrubbed by the same scroll timeline as the copy. The first-frame poster is the LCP image and stays visible until the canvas draws; frames load only after the page has loaded (or on first scroll), coarse-to-fine, from the size that fits the screen. Reduced motion and no-JS get static first/last-frame posters and never download frames.
- **Profit/loss bubbles** on the Chapter 1 hold are HTML over the canvas, never baked into frames. Edit their values, labels and roof positions (percent of the frame) in `src/data/toyCityPins.ts`; the screen-reader summary is generated from the same data. `animations/pin-layer.ts` pins them to the drawn frame rectangle (`frame-geometry.ts`), keeps them inside the screen and apart from each other.
- **Adding a chapter:** create `sections/<Name>.astro` using `<ScrollScene>` + `<CinematicPlate>`, write `animations/chapters/chapter-NN.ts` that calls `registerScene()`, and import it from the section's `<script>`. Use `fromTo` tweens with explicit start values (see the comment in `chapter-01.ts`).

## Media

- Masters (3840×2160 PNG) live in `src/assets/cinematic/`. **Never put them in `public/`**; they'd ship as-is.
- Only plates listed in `src/config/media.ts` are processed. Add an entry when its chapter is built (an imported-but-unused image is copied to `dist` in full).
- Never import `config/media.ts` from a client `<script>`, and never read properties off an imported image (`img.width`) in build code: either makes Astro keep the master in `dist`.
- Optional `mobileSrc` per plate gives portrait viewports an art-directed crop.
- Fonts are self-hosted in `public/fonts/` (OFL; see README there).

### Video → scroll frames

Source videos live in `media/source/videos/` (not `public/`, so they never ship). Three scripts turn one into a frame set; they need only the installed Chrome and `sharp` (no FFmpeg):

```bash
# 1. Extract N evenly spaced frames → public/frames/<id>/<version>/{sm,md,lg}/NNNN.webp + manifest.json,
#    plus first/last-frame poster masters in src/assets/cinematic/<id>-{first,last}.png
node scripts/extract-frames.mjs media/source/videos/TOY_CITY_ai_v4_joined_1080p_1.mp4 toy-city --frames 180 --version v1

# 2. Track a bright screen in the shot → screen.json (corner quad per frame)
node scripts/track-screen.mjs toy-city v1 --box 1380,180,420,380 --from 155

# 3. Replace whatever is on that screen with the OFFICIAL logo (public/ghostgrime-logo.png)
node scripts/replace-screen.mjs toy-city v1
```

Run step 3 on freshly extracted frames only, since it draws over them. To change a sequence, bump `--version` (v2…) so caches can't serve stale frames, then update the import in `chapter-01.config.ts`. The focus track there must start and end at the posters' object-position in `config/framing.ts`; a test checks this. Per-size budgets live in `tests/frame-sequence.spec.ts`.
