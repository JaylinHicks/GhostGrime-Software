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
const POLL = { timeout: 8000 };

const opacity = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => Number(getComputedStyle(el).opacity));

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
    await expect(hero.getByRole('link', { name: 'Request a Demo' })).toHaveAttribute('href', '#request-demo');
    await expect(hero.getByRole('link', { name: 'Explore the Platform' })).toHaveAttribute('href', '#platform');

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

  test('decorative hero plate has empty alt; lobby plate is described', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-plate="GG-001"] img')).toHaveAttribute('alt', '');
    await expect(page.locator('[data-plate="GG-002"] img')).toHaveAttribute('alt', /cleaning crew/i);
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

test.describe('Chapter 1: hero media', () => {
  test('GG-001 is preloaded and painted before any scroll', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="preload"][as="image"][type="image/avif"]')).toHaveCount(1);
    const img = page.locator('[data-plate="GG-001"] img');
    await expect(img).toHaveAttribute('fetchpriority', 'high');
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    await expect(img).toBeInViewport();
  });

  test('GG-002 is not requested during initial render', async ({ page }) => {
    const requested: string[] = [];
    page.on('request', (r) => r.url().includes('GG-002') && requested.push(r.url()));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(requested).toEqual([]);
  });
});

test.describe('Chapter 1: scroll transition', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('advances forward, holds, and reverses', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#chapter-01')).toHaveAttribute('data-ready', '');

    // 0%: hero copy visible, lobby hidden.
    expect(await opacity(page, '[data-ch1-copy]')).toBeGreaterThan(0.95);
    expect(await opacity(page, '[data-ch1-lobby]')).toBeLessThan(0.05);

    // ~50%: copy gone, camera pushing, lobby still hidden.
    await scrollChapter(page, 0.5);
    await expect.poll(() => opacity(page, '[data-ch1-copy]'), POLL).toBeLessThan(0.05);
    const scale = () => page.locator('[data-ch1-exterior]').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
    await expect.poll(scale, POLL).toBeGreaterThan(1.2);
    expect(await opacity(page, '[data-ch1-lobby]')).toBeLessThan(0.05);

    // 100%: lobby fully revealed with caption.
    await scrollChapter(page, 1);
    await expect.poll(() => opacity(page, '[data-ch1-lobby]'), POLL).toBeGreaterThan(0.95);
    await expect.poll(() => opacity(page, '[data-ch1-caption]'), POLL).toBeGreaterThan(0.95);
    await expect(page.locator('[data-plate="GG-002"] img')).toBeInViewport();

    // Back to the top: original hero state is restored.
    await scrollChapter(page, 0);
    await expect.poll(() => opacity(page, '[data-ch1-copy]'), POLL).toBeGreaterThan(0.95);
    await expect.poll(() => opacity(page, '[data-ch1-lobby]'), POLL).toBeLessThan(0.05);
  });

  test('anchor navigation still works from inside the scene', async ({ page }) => {
    await page.goto('/');
    await scrollChapter(page, 0.4);
    await page.goto('/#request-demo');
    await expect(page.locator('#request-demo')).toBeInViewport();
  });
});

test.describe('Chapter 1: reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('renders a static stacked layout with all content reachable', async ({ page }) => {
    await page.goto('/');
    const section = page.locator('#chapter-01');
    await expect(section).not.toHaveAttribute('data-ready', /.*/);

    // Hero copy is fully visible and untransformed.
    expect(await opacity(page, '[data-ch1-copy]')).toBe(1);

    // The lobby is a normal block below the hero, not layered on top of it.
    const vh = page.viewportSize()!.height;
    const lobbyTop = await page.locator('[data-ch1-lobby]').evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    expect(lobbyTop).toBeGreaterThanOrEqual(vh - 1);

    // Scrolling to it fades it in (opacity only) and the caption is readable.
    await page.locator('[data-ch1-caption]').scrollIntoViewIfNeeded();
    await expect.poll(() => opacity(page, '[data-ch1-lobby]')).toBe(1);
    await expect(page.getByRole('heading', { level: 2, name: /Behind every clean building/ })).toBeVisible();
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
