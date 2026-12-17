import { test, expect, type Page } from '@playwright/test';

/** Jumps (no smooth scrolling) to a fraction (0–1) of the Chapter 1 scroll distance. */
async function scrollChapter(page: Page, progress: number) {
  await page.evaluate((p) => {
    const s = document.getElementById('chapter-01')!;
    const distance = s.offsetHeight - window.innerHeight;
    window.scrollTo({ top: s.offsetTop + distance * p, behavior: 'instant' });
  }, progress);
}

/** Scrub smoothing means values settle over a short time; poll instead of sleeping. */
const POLL = { timeout: 10000 };
const FRAMES = 180;
/** Mirrors CHAPTER_01.beats.frames: the video plays across 0–88% of the scene. */
const FRAMES_END = 0.88;
const expectedFrame = (p: number) => Math.round(Math.min(1, p / FRAMES_END) * (FRAMES - 1));

const opacity = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => Number(getComputedStyle(el).opacity));
const drawnFrame = (page: Page) => page.locator('[data-tc-canvas]').evaluate((c) => Number((c as HTMLElement).dataset.frame ?? -1));
const framesLoaded = (page: Page) => page.locator('[data-tc-canvas]').evaluate((c) => Number((c as HTMLElement).dataset.framesLoaded ?? 0));

test.describe('Chapter 1: structure and accessibility', () => {
  test('has exactly one H1 with the approved headline', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('Run a cleaner business. Build a more profitable one.');
  });

  test('landmarks and skip link', async ({ page, browserName }) => {
    await page.goto('/');
    await expect(page.locator('header')).toHaveCount(1);
    await expect(page.locator('main#main')).toHaveCount(1);
    await expect(page.locator('footer')).toHaveCount(1);
    test.skip(browserName !== 'chromium', 'Tab focus order differs in WebKit by default');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  });

  test('CTAs point at the expected targets and every in-page anchor resolves', async ({ page }) => {
    await page.goto('/');
    const hero = page.locator('#chapter-01');
    await expect(hero.locator('[data-cta="hero-request-demo"]')).toHaveAttribute('href', '#request-demo');
    await expect(hero.locator('[data-cta="hero-explore-platform"]')).toHaveAttribute('href', '#platform');
    await expect(hero.locator('[data-cta="outro-request-demo"]')).toHaveAttribute('href', '#request-demo');

    const hrefs = await page.locator('a[href^="#"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
    for (const href of new Set(hrefs)) {
      await expect(page.locator(href), `anchor target for ${href}`).toHaveCount(1);
    }
  });

  test('logo is the official raster asset, not text', async ({ page }) => {
    await page.goto('/');
    const logo = page.locator('header a[aria-label="GhostGrime home"] img');
    await expect(logo).toHaveAttribute('src', /ghostgrime-logo/);
    await expect(logo).toHaveAttribute('alt', 'GhostGrime');
  });

  test('poster is decorative; the sequence and the end frame are described', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-plate="toy-city-first"] img')).toHaveAttribute('alt', '');
    await expect(page.locator('[data-plate="toy-city-last"] img')).toHaveAttribute('alt', /GhostGrime logo/);
    await expect(page.locator('[data-tc-canvas]')).toHaveAttribute('role', 'img');
    await expect(page.locator('[data-tc-canvas]')).toHaveAttribute('aria-label', /cleaning van/);
  });

  test('no horizontal overflow and no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/');
    await page.waitForLoadState('load');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});

test.describe('Chapter 1: media loading', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the first-frame poster is preloaded and painted', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="preload"][as="image"][type="image/avif"]')).toHaveCount(1);
    await expect(page.locator('link[rel="preload"][as="image"]')).toHaveAttribute('imagesrcset', /toy-city-first/);
    const img = page.locator('[data-plate="toy-city-first"] img');
    await expect(img).toHaveAttribute('fetchpriority', 'high');
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    await expect(img).toBeInViewport();
  });

  test('no frames are requested during initial render', async ({ page }) => {
    const frames: string[] = [];
    page.on('request', (r) => r.url().includes('/frames/') && frames.push(r.url()));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(frames).toEqual([]);
  });

  test('frames load after page load, and the canvas takes over from the poster', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#chapter-01')).toHaveAttribute('data-sequence-ready', '', POLL);
    await expect.poll(() => opacity(page, '[data-tc-canvas]'), POLL).toBe(1);
    expect(await drawnFrame(page)).toBe(0);
  });

  test('the outro poster is never fetched in animated mode', async ({ page }) => {
    const requested: string[] = [];
    page.on('request', (r) => r.url().includes('toy-city-last') && requested.push(r.url()));
    await page.goto('/');
    await expect(page.locator('#chapter-01')).toHaveAttribute('data-ready', '');
    await scrollChapter(page, 1);
    await page.waitForTimeout(1500);
    expect(requested).toEqual([]);
  });

  test('portrait screens are capped at the md frame size', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-390', 'mobile only');
    const sizes = new Set<string>();
    page.on('request', (r) => {
      const m = r.url().match(/\/frames\/toy-city\/v1\/(\w+)\//);
      if (m) sizes.add(m[1]);
    });
    await page.goto('/');
    await expect.poll(() => framesLoaded(page), POLL).toBeGreaterThan(10);
    expect([...sizes]).toEqual(['md']);
  });
});

test.describe('Chapter 1: scroll-synced playback', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('frames follow scroll forward and backward, with copy in step', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#chapter-01')).toHaveAttribute('data-ready', '');
    await expect.poll(() => framesLoaded(page), { timeout: 30000 }).toBe(FRAMES);

    // Top: frame 0, hero copy visible, outro hidden.
    expect(await drawnFrame(page)).toBe(0);
    expect(await opacity(page, '[data-tc-copy]')).toBeGreaterThan(0.95);
    expect(await opacity(page, '[data-tc-outro]')).toBeLessThan(0.05);

    // Midway: the frame tracks progress and the hero copy has gone.
    await scrollChapter(page, 0.5);
    await expect.poll(() => drawnFrame(page), POLL).toBe(expectedFrame(0.5));
    expect(await opacity(page, '[data-tc-copy]')).toBeLessThan(0.05);
    await expect(page.locator('[data-cta="hero-request-demo"]')).toBeHidden();

    // End: last frame held, tagline and CTA in.
    await scrollChapter(page, 1);
    await expect.poll(() => drawnFrame(page), POLL).toBe(FRAMES - 1);
    await expect.poll(() => opacity(page, '[data-tc-outro-copy]'), POLL).toBeGreaterThan(0.95);
    await expect(page.getByRole('heading', { level: 2, name: /Less grime\. More growth\./ })).toBeVisible();
    await expect(page.locator('[data-cta="outro-request-demo"]')).toBeVisible();

    // Reverse: back through the middle to the start.
    await scrollChapter(page, 0.25);
    await expect.poll(() => drawnFrame(page), POLL).toBe(expectedFrame(0.25));
    await expect.poll(() => opacity(page, '[data-tc-outro]'), POLL).toBeLessThan(0.05);
    await scrollChapter(page, 0);
    await expect.poll(() => drawnFrame(page), POLL).toBe(0);
    await expect.poll(() => opacity(page, '[data-tc-copy]'), POLL).toBeGreaterThan(0.95);
  });

  test('outro CTA is clickable over the canvas', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#chapter-01')).toHaveAttribute('data-ready', '');
    await scrollChapter(page, 1);
    await expect.poll(() => opacity(page, '[data-tc-outro-copy]'), POLL).toBeGreaterThan(0.95);
    await page.locator('[data-cta="outro-request-demo"]').click();
    await expect(page).toHaveURL(/#request-demo$/);
    await expect(page.locator('#request-demo')).toBeInViewport();
  });

  test('hero CTAs are clickable at the top (outro panel does not block them)', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#chapter-01')).toHaveAttribute('data-ready', '');
    await page.locator('[data-cta="hero-explore-platform"]').click();
    await expect(page).toHaveURL(/#platform$/);
  });
});

test.describe('Chapter 1: reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('renders static stacked posters with all content reachable, and loads no frames', async ({ page }) => {
    const frames: string[] = [];
    page.on('request', (r) => r.url().includes('/frames/') && frames.push(r.url()));
    await page.goto('/');
    await page.waitForLoadState('load');
    const section = page.locator('#chapter-01');
    await expect(section).not.toHaveAttribute('data-ready', /.*/);
    await expect(page.locator('[data-tc-canvas]')).toBeHidden();
    expect(await opacity(page, '[data-tc-copy]')).toBe(1);

    // The outro is a normal block below the intro, faded in on arrival.
    const vh = page.viewportSize()!.height;
    const outroTop = await page.locator('[data-tc-outro]').evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    expect(outroTop).toBeGreaterThanOrEqual(vh - 1);
    await page.locator('[data-tc-outro-copy]').scrollIntoViewIfNeeded();
    await expect.poll(() => opacity(page, '[data-tc-outro]')).toBe(1);
    await expect(page.locator('[data-plate="toy-city-last"] img')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: /Less grime/ })).toBeVisible();

    await page.waitForTimeout(500);
    expect(frames).toEqual([]);
  });
});

test.describe('Navigation', () => {
  test('mobile menu toggles and closes on Escape', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-390', 'mobile only');
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Menu' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#site-nav-menu').getByRole('link', { name: 'Platform' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
  });

  test('desktop shows all primary links and the demo CTA', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-1440', 'desktop only');
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Primary' });
    for (const label of ['Platform', 'Solutions', 'How It Works', 'About']) {
      await expect(nav.getByRole('link', { name: label })).toBeVisible();
    }
    await expect(page.locator('header').getByRole('link', { name: 'Request a Demo' })).toBeVisible();
  });
});
