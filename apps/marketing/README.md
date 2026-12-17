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
│   └── chapters/
│       ├── chapter-01.config.ts  handoff contract (ids, beats, tone): safe to import anywhere
│       └── chapter-01.ts         GSAP timeline for Chapter 1
├── components/cinematic/
│   ├── ScrollScene.astro         tall section + sticky stage; static stacked fallback
│   ├── CinematicPlate.astro      full-bleed responsive AVIF/WebP plate (priority or lazy)
│   └── PlatePreload.astro        <link rel=preload> for the LCP plate
├── config/
│   ├── media.ts                  typed media manifest (build-time only)
│   ├── framing.ts                plate framing/focus data (client-safe)
│   └── site.ts                   nav links and CTA destinations
└── sections/                     one file per chapter (Hero.astro = Chapter 1)
```

- **Progressive enhancement.** Without JS, or with `prefers-reduced-motion: reduce`, each scene renders as stacked full-viewport panels with all text and CTAs. When a scene's controller mounts it sets `data-ready`, and CSS switches to the layered sticky layout. Native scrolling drives progress: no scroll-jacking, no GSAP pinning.
- **Adding a chapter:** create `sections/<Name>.astro` using `<ScrollScene>` + `<CinematicPlate>`, write `animations/chapters/chapter-NN.ts` that calls `registerScene()`, and import it from the section's `<script>`. Use `fromTo` tweens with explicit start values (see the comment in `chapter-01.ts`).

## Media

- Masters (3840×2160 PNG) live in `src/assets/cinematic/`. **Never put them in `public/`**; they'd ship as-is.
- Only plates listed in `src/config/media.ts` are processed. Add an entry when its chapter is built (an imported-but-unused image is copied to `dist` in full).
- Never import `config/media.ts` from a client `<script>`, and never read properties off an imported image (`img.width`) in build code: either makes Astro keep the master in `dist`.
- Optional `mobileSrc` per plate gives portrait viewports an art-directed crop.
- Fonts are self-hosted in `public/fonts/` (OFL; see README there).
