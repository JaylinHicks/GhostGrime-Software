# GhostGrime Marketing Website — Technical Architecture & Implementation Specification

| Document metadata | Value |
|---|---|
| Document ID | GG-MKT-TECH-001 (proposed) |
| Version | 0.1.0 |
| Date | 2026-12-15 |
| Status | Proposed implementation baseline; subject to owner review and prototype validation |
| Audience | Coding agents, frontend engineers, and deployment engineers |
| Scope | Public GhostGrime marketing website; not the authenticated SaaS application |

## 1. Mission and scope

Build a premium, responsive, SEO-friendly B2B marketing website for GhostGrime, a profitability-first commercial cleaning and janitorial business management platform. The site combines cinematic scroll-driven storytelling with accurate, interactive product demonstrations and clear conversion opportunities.

The approved creative direction is **The Business Behind the Clean**. Follow one fictional commercial cleaning company, its owner, its crew, and its Westbrook Office Center contract through operational complexity, the GhostGrime transformation, financial visibility, and a return to operational clarity.

The marketing site must be independently deployable from the authenticated GhostGrime application. Do not implement actual customer management, payroll processing, scheduling, authentication, or other SaaS business logic in this repository. Product previews are self-contained demonstrations with fictional data. Do not represent planned features as released functionality.

Primary CTA: Request a Demo (or an explicitly approved early-access CTA if demos are not operational). Preserve access to conversion actions and product information without requiring visitors to complete the cinematic sequence.

## 2. Technology stack

| Layer | Technology | Implementation direction |
|---|---|---|
| Framework | **Astro** | Static-first HTML output; use Astro layouts and sections for public pages. |
| Interactive UI | React | Hydrate only components that need client-side interactivity. |
| Language | TypeScript | Strict type checking for components, animation controllers, configuration, and demo data. |
| Styling | Tailwind CSS | Responsive layout, design tokens, reusable styles; CSS custom properties for brand tokens. |
| Animation engine | **GSAP** | Primary animation engine for cinematic and UI timelines. |
| Scroll coordination | **GSAP ScrollTrigger** | Pinning, scrubbed progress, section transitions, lifecycle management. |
| Video playback | HTML5 video | Muted, inline, scroll-controlled media where browser seeking performs adequately. |
| Frame playback | Canvas 2D | Alternative renderer for frame sequences where precise seeking or reverse playback warrants it. |
| Graphics | SVG and CSS | Connection paths, masks, gradients, parallax, transitions, and lightweight UI graphics. |
| Charts | Recharts | Interactive financial visualization within React; use SVG directly for simple visuals if sufficient. |
| Icons | Lucide | Consistent icon system. |
| Media creation | Higgsfield via Claude | External production workflow for approved still images and video clips; not a runtime dependency. |
| Media processing | FFmpeg | Compress, transcode, extract frames and posters, and prepare responsive media variants. |
| Asset formats | WebP, AVIF, SVG; MP4/WebM as appropriate | Optimized website delivery; retain original source artwork separately. |
| Hosting | Firebase Hosting | Static Astro build, HTTPS, CDN, preview and production deployments. |
| Media storage | Google Cloud Storage | Store source media; optionally serve optimized assets via a dedicated CDN if justified. |
| Backend (conditional) | Go + Cloud Run | Minimal lead capture API when the conversion workflow requires a backend. |
| Analytics | PostHog | Consent-aware visitor and conversion analytics. |
| Search monitoring | Google Search Console | Search indexing and visibility monitoring. |
| CI/CD | GitHub Actions | Automated quality checks, builds, previews, and deployment. |
| Browser testing | Playwright | Functional, responsive, accessibility-oriented and animation regression checks. |

**Core architecture:** Astro + React + TypeScript + Tailwind CSS + GSAP ScrollTrigger.

Astro is preferred over Next.js for this static-first marketing site. Use React islands rather than hydrating the entire document. Next.js is an alternative only if the project owner explicitly decides to standardize on it. Do not mix frameworks or introduce a server-rendered application by default.

### 2.1 Dependency policy

- Select compatible, stable versions when scaffolding; commit the package lockfile and document the Node.js version. No package versions were explicitly approved in the original stack discussion.
- Verify package setup and APIs against the official documentation for the selected versions before implementation.
- Do not introduce Three.js, WebGL, React Three Fiber, Redux, Kubernetes, a headless CMS, a dedicated marketing database, or a second general-purpose animation library without a documented need and owner approval.
- Do not integrate Higgsfield or AI model APIs into the deployed website. The media is produced externally and consumed as optimized assets.

## 3. System architecture

```mermaid
flowchart TD
    A[Visitor browser] --> B[Firebase Hosting / CDN]
    B --> C[Astro static HTML, CSS and JavaScript]
    C --> D[GSAP + ScrollTrigger]
    C --> E[React interactive islands]
    C --> F[HTML / CSS / SVG]
    D --> G[HTML5 video or Canvas frame sequence]
    E --> H[Product demos / Recharts / lead form]
    G -. optional media delivery .-> I[Cloud Storage + CDN]
    H -. if lead API enabled .-> J[Go API on Cloud Run]
    C -. consent-aware events .-> K[PostHog]
```

### 3.1 Hosting and domain boundaries

| Domain (proposed) | Responsibility | Hosting |
|---|---|---|
| `ghostgrime.com` | Public marketing website | Firebase Hosting |
| `app.ghostgrime.com` | Authenticated SaaS platform | Separate application and deployment |
| `api.ghostgrime.com` | Application backend; marketing lead route only if explicitly configured | Cloud Run |
| `media.ghostgrime.com` | Optional optimized media delivery | Cloud Storage + Cloud CDN |
| `docs.ghostgrime.com` | Future help center | Static hosting, deferred |

Start with Firebase Hosting for the public static build and optimized media where practical. Keep high-resolution production masters outside the public build. Introduce a dedicated media origin and CDN only if file sizes, traffic, caching, or delivery requirements justify it. Domain and DNS configuration are proposed, not verified as deployed.

## 4. Brand and design requirements

Use the official GhostGrime logo, mascot Grimy, and project brand design system as the source of truth. Do not redesign the identity or use generated approximations of the official logo in production.

| Token | Value |
|---|---|
| Primary teal | `#1BB699` |
| Dark teal | `#159A81` |
| Midnight navy | `#112941` |
| Dark navy | `#0B1C2E` |
| Soft mint | `#E8F8F4` |
| Mint border | `#C6EFE6` |
| Off-white canvas | `#F7FAFA` |
| White | `#FFFFFF` |
| Border | `#E2E8F0` |
| Secondary text | `#475569` |
| Muted text | `#64748B` |
| Heading font | Plus Jakarta Sans |
| Body/UI font | Inter |

Use amber for financial risk and teal for healthy states, with text or icons to reinforce meaning. Validate contrast, especially teal text and buttons. Hero headline working recommendation: **Built for the business. Not just the cleaning.** Official tagline: **Less grime. More growth.** Mascot copy: **You clean. We ghost the paperwork.** Hero copy remains subject to final approval.

Maintain recurring characters, commercial architecture, and visual continuity. Alternate full-bleed cinematic scenes with refined light editorial UI sections and midnight navy financial demonstrations. Keep product UI legible and professionally grounded; avoid futuristic holograms, generic floating-card overload, and exaggerated financial claims.

## 5. Page and animation architecture

### 5.1 Chapter map

| Chapter | Content and placement | Rendering method | Handoff into next chapter |
|---|---|---|---|
| 01 — Enter the business | Full-screen Westbrook exterior; HTML hero text and CTA over negative space; reveal cleaning crew in lobby | Poster still + scroll-scrubbed V01 | Doorframe/reflection mask into lobby; light match cut to office |
| 02 — Hidden problems | Full-bleed owner at night; left-side editorial problem text; over-shoulder view and overhead desk | Still images, subtle parallax, scale, masks | Match cut to fixed overhead desk |
| 03 — Ghost the chaos | Pinned overhead desk; Grimy emerges, removes paperwork, reveals digital surface | V02/V03 or Canvas sequences; independent HTML text and live UI handoff | Match final video frame to real UI; expand interface into digital environment |
| 04 — Bids and contracts | Light editorial section, facility walkthrough image on ~45% of width; overlapping bid/contract UI | Static photography + React/HTML/SVG/GSAP | Preserve labor budget and service requirements as estimate becomes contract and schedule |
| 05 — Workforce | Panoramic commercial environment; crew, schedule and mobile clock-in | V04 + independently rendered scheduling/mobile UI | Expand phone screen into assigned tasks |
| 06 — Quality assurance | Three vertical editorial panels: perform, verify, resolve | Still photography + sequential masks/reveals + product UI | Labor, inspection and expense records consolidate along teal thread |
| 07 — Financial truth | Full-width navy financial environment; interactive contract contribution demo | React, Recharts or SVG, GSAP; no generated video | Margin warning becomes focus of intelligence section |
| 08 — Intelligence | Dark digital visualization connecting operational records to potential actions | SVG connection paths + React/HTML + GSAP | Interface scales into computer monitor; screen-replacement match cut |
| 09 — Resolution | Full-screen organized owner and sunrise callback; calm branded CTA and footer | Stills + subtle scale/masks and CSS transitions | Transition to final navy CTA and conventional footer |

The teal thread is a recurring SVG/CSS visual motif connecting bid, contract, schedule, timekeeping, service execution, inspection, and financial performance. Render it as a separate controllable layer rather than baking it into photographs.

### 5.2 Planned video sequences

| ID | Start frame | End frame | Source footage estimate | Notes |
|---|---|---|---|---|
| V01 | GG-001 exterior at dusk | GG-002 lobby/cleaning crew | 6–10 s | May use two shots linked by entrance mask; GG-001A entrance close-up needed. |
| V02 | GG-004 overhead clutter | GG-005 Grimy emerging | 3–5 s | Locked camera, preserve fixed desk objects. |
| V03 | GG-005 Grimy emerging | GG-006B completed transformation | 5–8 s | GG-006 partial reveal and GG-006A bridge; replace conceptual screen with real UI. |
| V04 | GG-012 crew briefing | GG-014 smartphone close-up | 5–8 s | GG-013 employee assignment as bridge; keep phone screen replaceable. |

Estimated source footage total: 19–31 seconds. Scroll duration is separate from source duration and is controlled by the visitor. All media timing and shot feasibility remain subject to testing.

### 5.3 Scroll behavior

- Load GG-001 as a stationary hero poster immediately. Do not autoplay the narrative on page load.
- Use GSAP ScrollTrigger to map local section progress (0–1) to media position or timeline position. Use pinning only where necessary for storytelling.
- Downward scrolling advances a sequence; upward scrolling reverses it; stopping scroll holds the current visual state after any short scrub smoothing settles.
- Hold the final frame and match its geometry, crop, color, and object position to the next scene before handoff.
- Keep native document scrolling, anchor navigation, keyboard navigation, and browser history behavior intact. No forced scroll hijacking or mandatory narrative completion.
- Use responsive animation setup and cleanup (for example GSAP contexts and media-query-aware timelines). Recalculate layout on relevant resize/media changes; release listeners, animation instances and resources when sections are removed.
- If a clip cannot be scrubbed smoothly, replace it with a bounded Canvas frame sequence or static match-cut treatment. Do not block the release on a visually expensive effect.

Illustrative mapping:

```ts
const clampedProgress = Math.min(1, Math.max(0, progress));
const timestamp = clampedProgress * durationSeconds;
const frameIndex = Math.round(clampedProgress * (frameCount - 1));
```

These are conceptual calculations, not a complete production playback implementation. Seeking requires loaded metadata, a valid duration and browser-aware scheduling; frame rendering requires availability checks, memory management and fallback behavior.

### 5.4 Signature animation beats

**V01 — Entrance:** 0–15% stationary hero; 15–35% text recedes and forward camera motion begins; 35–60% approach doorway; 60–75% doorframe/reflection mask; 75–100% interior reveal. Use a deliberate cut if architecture is not consistent enough for continuous camera motion.

**V02/V03 — Grimy transformation:** 0–15% hold cluttered desk; 15–30% Grimy emerges; 30–50% documents peel away; 50–70% papers disappear into restrained teal particles; 70–85% digital surface revealed; 85–100% expand surface and replace with live UI. These percentages apply to the combined transformation chapter, not necessarily each individual clip.

**V04 — Workforce:** 0–25% schedule reveal; 25–50% teal connection moves toward employee; 50–75% camera focuses on employee/device; 75–100% real mobile UI demonstrates clock-in. End on a clean screen match point for the next section.

## 6. Media asset contract

### 6.1 Asset inventory

The following IDs are the working inventory from the approved creative direction and subsequent production plan. The first six images have been supplied in the conversation; repository file locations and final production quality have not been verified. All other assets should be treated as pending unless actually available.

| ID | Description | Status |
|---|---|---|
| GG-001 | Westbrook exterior at dusk | Supplied |
| GG-002 | Interior cleaning crew | Supplied |
| GG-003 | Overwhelmed owner at night | Supplied |
| GG-004 | Overhead cluttered desk | Supplied |
| GG-005 | Grimy emerging | Supplied |
| GG-006 | Partial paperwork transformation | Supplied |
| GG-007 | Organized owner in morning daylight | Priority 1 — pending |
| GG-008 | Westbrook exterior at sunrise | Priority 1 — pending |
| GG-006A | Grimy continues removing paperwork | Priority 1 — pending |
| GG-006B | Completed paperwork transformation | Priority 1 — pending |
| GG-006C | Clean overhead desk background | Priority 1 — pending |
| GG-001A | Close-up of Westbrook entrance | Priority 1 — pending |
| GG-003A | Over-shoulder view of paperwork | Priority 1 — pending |
| GG-009 | Owner conducting facility walkthrough | Priority 2 — pending |
| GG-010 | Owner holding estimation tablet | Priority 2 — pending |
| GG-011 | Westbrook architectural floor plan | Priority 2 — pending |
| GG-012 | Supervisor briefing cleaning crew | Priority 2 — pending |
| GG-013 | Employee reviewing mobile assignment | Priority 2 — pending |
| GG-014 | Employee smartphone close-up | Priority 2 — pending |
| GG-015 | Employee performing cleaning task | Priority 2 — pending |
| GG-016 | Supervisor performing inspection | Priority 2 — pending |
| GG-017 | Corrected/cleaned facility area | Priority 2 — pending |
| GG-018 | Owner's monitor in morning office | Priority 2 — pending |

Core inventory: 23 still images including six supplied. Additional transparent mascot poses, paperwork layers and device-specific crops are optional based on prototype needs. Do not silently regenerate or substitute approved assets.

### 6.2 Media preparation

- Preserve clean background plates, isolated foreground assets, reference composites, and source masters separately.
- Full-width environmental imagery: 16:9 or wider when appropriate; editorial imagery: 4:5 or 3:4; dedicated mobile crops: 9:16 where required.
- Use WebP/AVIF with suitable fallback and responsive dimensions; keep official vector artwork as SVG. Maintain explicit dimensions or aspect ratio to avoid layout shifts.
- Prepare muted inline video encodes and still posters. Use FFmpeg to evaluate seek-friendly encoding/keyframe intervals; test actual scrubbing quality rather than assuming one encode works everywhere.
- For Canvas alternatives, extract optimized numbered frames, load only necessary ranges, limit decoded frame memory, cancel stale requests and handle missing frames without blank screens.
- Do not download all videos or all image frames on initial load. Prioritize hero media; lazy-load below-fold assets and selectively prepare nearby scenes.
- Use versioned filenames and immutable caching for fingerprinted production assets. Retain high-resolution masters outside the deployable site.
- Maintain consistent crop alignment across poster, first frame, last frame and adjacent scene. Avoid embedding marketing copy, charts, navigation or controls into cinematic assets.

A typed media manifest should record asset ID, file URL, media type, dimensions, poster, mobile alternative, fallback, clip duration/frame count if relevant, and required scene references. This manifest is a proposed implementation convention, not an existing file.

## 7. Product demonstration implementation

Use locally defined, fictional data. These components must not query actual SaaS customer records or simulate production operations against the live backend.

### 7.1 Product components

| Component | Purpose |
|---|---|
| `EstimationDemo` | Show facility details, service assumptions, estimated labor and bid economics. |
| `SchedulingDemo` | Carry contract requirements into workforce assignments. |
| `MobileTimekeeping` | Illustrate simple employee shift/clock-in experience. |
| `QualityAssuranceDemo` | Show task completion, inspections, deficiencies and correction. |
| `ProfitabilityDemo` | Show modeled contract contribution as projected labor changes. |
| `FinancialWorkflowDemo` | Support payroll preparation, time reconciliation, invoicing, expenses and reporting using only confirmed scope. |
| `IntelligenceDemo` | Illustrate connected information and potential owner-reviewed actions; clearly mark planned functionality. |

### 7.2 Canonical financial demonstration

Fictional contract: **Westbrook Office Center**.

| Metric | Budget scenario | Overrun scenario |
|---|---:|---:|
| Monthly revenue | $6,000 | $6,000 |
| Monthly labor hours | 180 | 225 |
| Modeled loaded labor rate | $20/hour | $20/hour |
| Labor cost | $3,600 | $4,500 |
| Other modeled direct expenses | $900 | $900 |
| Contribution | $1,500 | $600 |
| Contribution margin | 25% | 10% |

```ts
const revenue = 6000;
const loadedLaborRate = 20;
const otherDirectCosts = 900;
const budgetHours = 180;
const laborCost = projectedHours * loadedLaborRate;
const contribution = revenue - laborCost - otherDirectCosts;
const contributionMargin = (contribution / revenue) * 100;
```

A 25% labor-hours/cost overrun in this model reduces contribution by 60%, from $1,500 to $600, and margin by 15 percentage points. Contribution excludes unmodeled overhead and taxes; do not call it net profit. Label all figures illustrative. Use real rendered text and charts, not generated dashboard text. Provide an accessible slider/control, reset option and keyboard operation. After the scroll introduction, user-controlled values should not be overwritten unexpectedly by animation. Use one shared calculation source for all display values.

## 8. Proposed repository structure

```text
ghostgrime-marketing/
├── public/
│   ├── images/
│   │   ├── cinematic/
│   │   ├── mascot/
│   │   └── brand/
│   ├── videos/
│   ├── frames/
│   └── fonts/
├── src/
│   ├── components/
│   │   ├── cinematic/
│   │   │   ├── ScrollVideo.tsx
│   │   │   ├── FrameSequence.tsx
│   │   │   ├── ParallaxImage.tsx
│   │   │   └── SceneTransition.tsx
│   │   ├── product/
│   │   │   ├── EstimationDemo.tsx
│   │   │   ├── SchedulingDemo.tsx
│   │   │   ├── MobileTimekeeping.tsx
│   │   │   ├── QualityAssuranceDemo.tsx
│   │   │   ├── ProfitabilityDemo.tsx
│   │   │   ├── FinancialWorkflowDemo.tsx
│   │   │   └── IntelligenceDemo.tsx
│   │   └── ui/
│   ├── sections/
│   │   ├── Hero.astro
│   │   ├── HiddenProblems.astro
│   │   ├── GrimyTransformation.astro
│   │   ├── Estimation.astro
│   │   ├── Workforce.astro
│   │   ├── QualityAssurance.astro
│   │   ├── Profitability.astro
│   │   ├── Intelligence.astro
│   │   └── Resolution.astro
│   ├── animations/
│   │   ├── timelines.ts
│   │   ├── transitions.ts
│   │   └── scroll-controller.ts
│   ├── config/
│   │   └── media.ts
│   ├── data/
│   │   └── westbrook-demo.ts
│   ├── layouts/
│   ├── pages/
│   │   └── index.astro
│   ├── styles/
│   └── utils/
├── scripts/
│   ├── optimize-media.sh
│   └── extract-frames.sh
├── tests/
├── .github/workflows/
├── astro.config.mjs
├── firebase.json
├── package.json
└── README.md
```

This is a proposed structure, not a claim that a repository has already been scaffolded. Use Astro components for noninteractive presentation and React only where it provides value; cinematic controllers may use plain TypeScript instead of React when practical. Co-locate small section-specific timelines while keeping reusable playback and transition behavior centralized.

## 9. Conversion, SEO, analytics and security

### 9.1 Lead capture

- Keep Request a Demo accessible in navigation, the hero, and final CTA.
- Use an approved contact form or scheduling destination. If a backend is needed, implement the minimal Go/Cloud Run lead endpoint with server-side validation, abuse protection, rate limiting, appropriate CORS, and verified submission results.
- Lead destination, required fields, retention policy and CRM integration are not yet specified. Do not invent a live endpoint, pretend submissions succeed, or collect unnecessary personal information. A prototype may clearly identify its form as non-submitting.
- Never embed private API keys or service credentials in client code. Use deployment secrets for server credentials. Keep marketing analytics separate from authenticated product data.

### 9.2 SEO and accessibility

- Use semantic HTML with a clear H1, descriptive title and metadata, canonical URLs, sitemap, robots configuration and social preview metadata. Add accurate structured data where appropriate.
- Product explanations and CTA links must remain available with animations disabled. Avoid text that exists solely in Canvas or video.
- Use visible focus indicators, keyboard-accessible controls, adequate contrast, appropriate alt text, and decorative media hidden from assistive technologies when equivalent content is provided.
- Honor `prefers-reduced-motion`; serve stills and non-pinned layouts where needed. Provide a meaningful mobile/static fallback and avoid flashing effects or autoplay audio.

### 9.3 Analytics

Use PostHog for consent-aware analytics and Google Search Console for search monitoring. Proposed event names include `hero_cta_clicked`, `product_section_viewed`, `profitability_demo_interacted`, `demo_form_started`, and `demo_form_submitted` (only after confirmed success). Avoid excessive scroll events and exclude contact-form values from analytics/session recordings. Configure consent and privacy controls before production collection.

## 10. Performance budgets

These are engineering targets, not guaranteed results. Measure against representative desktop and mobile devices and network conditions.

| Metric | Target |
|---|---|
| Largest Contentful Paint (LCP) | ≤ 2.5 s |
| Interaction to Next Paint (INP) | ≤ 200 ms |
| Cumulative Layout Shift (CLS) | ≤ 0.1 |
| Initial compressed JavaScript | < 150 KB target |
| Hero still image | < 350 KB where practical |
| Desktop animation | Target 60 FPS |
| Mobile animation | Target 30–60 FPS; prefer static fallback to jank |
| Lighthouse performance | 90+ target under documented test conditions |

Use lazy hydration for offscreen React islands. Keep the hero fast and avoid preloading competing large assets. Reserve layout space for media. Limit GPU-heavy effects, minimize layout reads/writes in scroll handlers, and test memory/decoder pressure. Use transform/opacity animation where appropriate. Validate Core Web Vitals in the field after deployment when sufficient data exists; lab scores are not field guarantees.

## 11. CI/CD and testing

Use GitHub Actions to install locked dependencies, check formatting/types, run unit tests, build Astro, run Playwright tests and deploy approved builds. Deploy the static build output to Firebase Hosting (normally `dist/` for Astro; verify configuration). Keep production deployment credentials out of the repo and restrict production deployments to approved branches/workflows.

Minimum tests:

- Navigation, CTA links, anchor jumps, and responsive layouts.
- First frame/poster visibility before video loads; no blank media states or broken assets.
- Forward/reverse scroll sequence behavior, pin release and section handoff; fast scrolling and resizing mid-scene.
- Mobile Safari/iOS, Chromium and Firefox behavior, including reduced motion and slow/unavailable media.
- Keyboard/focus, semantic headings, contrast, accessibility of interactive financial controls.
- Financial math: 180 hours → $1,500 / 25%; 225 hours → $600 / 10%; reset and manual input behavior.
- Lead capture success and failure paths if a real endpoint exists; no fabricated success states.
- Build and deployment smoke checks, console errors, layout stability and performance regression checks.

## 12. Implementation phases and coding-agent instructions

### Phase 0 — Inspect and scaffold

Inspect the existing repository, brand files, and available media before modifying anything. Preserve existing working code and approved assets. If the repo is empty, scaffold Astro with TypeScript, React integration, Tailwind, GSAP/ScrollTrigger and only necessary dependencies. Document run/build/test commands. Build the global layout, tokens, nav and footer, static page skeleton, and media manifest.

### Phase 1 — Rendering proof of concept

Complete priority-one stills and obtain approved V01/V02/V03 footage externally. Implement a small isolated prototype of the entrance and Grimy transformation. Compare scroll-scrubbed video against Canvas frame sequences with the same source clip and representative devices. Measure responsiveness, memory, loading, reverse playback and handoff quality. Select the simpler reliable method per sequence. Record results and owner-review decisions before expanding cinematic implementation.

### Phase 2 — Full storytelling layout and product previews

Build the nine chapters using approved imagery and product UI, including the Westbrook financial demonstration. Add static fallback layouts, responsive crops and V04 only if approved and available. Maintain readable product content without requiring scroll animation. Do not fabricate missing asset files; use clearly labeled development placeholders and report them.

### Phase 3 — Integration, optimization and release

Complete approved conversion flow, consent-aware analytics, SEO, browser testing, performance optimization and deployment configuration. Resolve accessibility and media failures. Obtain approval of copy, feature availability, cinematic transitions, and lead handling before production publication.

### Definition of done

- [ ] Marketing website is independently buildable and deployable.
- [ ] Official visual identity and approved cinematic assets are preserved.
- [ ] Nine chapters form a coherent narrative and provide clear product value.
- [ ] Scroll-controlled scenes advance, reverse and hand off without disruptive jumps or trapped scrolling.
- [ ] All content and CTA paths work with reduced motion and media failures.
- [ ] Product demos use accurate fictional data and distinguish planned functionality.
- [ ] Financial calculations pass tests and match canonical Westbrook scenarios.
- [ ] Mobile and desktop behavior tested; performance budgets measured and exceptions documented.
- [ ] Lead handling is real, secure and approved, or clearly identified as prototype-only.
- [ ] CI checks, deployment instructions and asset documentation are complete.

## 13. Open decisions and known limitations

| Item | Status / required resolution |
|---|---|
| Media renderer | Video seeking vs Canvas frame sequences must be benchmarked on target devices. Hybrid use is allowed. |
| Higgsfield video continuity | Exact first/last-frame control and camera continuity have not been validated. Use masks/match cuts if clips are inconsistent. |
| Missing media | Only six of 23 core stills have been supplied in the conversation; actual repo inventory and video availability must be checked. |
| Final hero copy | Working recommendation exists; not a final conversion-tested selection. |
| Version selection | No framework/package versions were pinned in the original recommendation. Select and lock compatible versions during setup. |
| Lead capture | Go/Cloud Run is conditional; endpoint, CRM, fields, privacy and operational readiness need approval. |
| Hosting/media topology | Firebase Hosting is the recommended baseline; dedicated media CDN and domain mappings are not yet configured or verified. |
| Feature claims | Confirm launch availability against current approved GhostGrime product specifications. Planned intelligence must be clearly identified. |
| Performance | Budgets and source durations are targets; measure after real assets are available. |

## 14. Reference documentation

Use official documentation for the versions installed in the project. The links below are starting points, not a claim of current-version verification:

- Astro: https://docs.astro.build/
- React: https://react.dev/
- TypeScript: https://www.typescriptlang.org/docs/
- Tailwind CSS: https://tailwindcss.com/docs
- GSAP ScrollTrigger: https://gsap.com/docs/v3/Plugins/ScrollTrigger/
- Recharts: https://recharts.org/
- FFmpeg: https://ffmpeg.org/documentation.html
- Firebase Hosting: https://firebase.google.com/docs/hosting
- Cloud Run: https://cloud.google.com/run/docs
- Cloud Storage: https://cloud.google.com/storage/docs
- PostHog: https://posthog.com/docs
- Playwright: https://playwright.dev/docs/intro
- GitHub Actions: https://docs.github.com/actions

## 15. Final directive

Implement a fast, accessible, conversion-oriented marketing website whose cinematic experience supports rather than obscures the product. Prefer a reliable static image or clean UI transition to a fragile visual effect. Do not overengineer the marketing site, alter the actual SaaS architecture, or expand scope without documenting the decision and obtaining approval where appropriate.
