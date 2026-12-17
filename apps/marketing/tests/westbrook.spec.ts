import { test, expect, type Page } from '@playwright/test';

/** The Westbrook stills scene, kept as a prototype page after the video hero replaced it. */
const URL = '/prototypes/westbrook';

test('prototype page is kept out of search results', async ({ page }) => {
  await page.goto(URL);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('h1')).toHaveCount(1);
});


/** Jumps (no smooth scrolling) to a fraction (0–1) of the Westbrook scene's scroll distance. */
async function scrollChapter(page: Page, progress: number) {
  await page.evaluate((p) => {
    const s = document.getElementById('westbrook')!;
    const distance = s.offsetHeight - window.innerHeight;
    window.scrollTo({ top: s.offsetTop + distance * p, behavior: 'instant' });
  }, progress);
}

/** Scrub smoothing means values settle over a short time; poll instead of sleeping. */
const POLL = { timeout: 8000 };

const opacity = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => Number(getComputedStyle(el).opacity));

test.describe('Westbrook prototype: media', () => {
  test('GG-001 is preloaded and painted before any scroll', async ({ page }) => {
    await page.goto(URL);
    await expect(page.locator('link[rel="preload"][as="image"][type="image/avif"]')).toHaveCount(1);
    const img = page.locator('[data-plate="GG-001"] img');
    await expect(img).toHaveAttribute('fetchpriority', 'high');
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    await expect(img).toBeInViewport();
  });

  test('GG-002 is not requested during initial render', async ({ page }) => {
    const requested: string[] = [];
    page.on('request', (r) => r.url().includes('GG-002') && requested.push(r.url()));
    await page.goto(URL, { waitUntil: 'domcontentloaded' });
    expect(requested).toEqual([]);
  });
});

test.describe('Westbrook prototype: scroll transition', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('advances forward, holds, and reverses', async ({ page }) => {
    await page.goto(URL);
    await expect(page.locator('#westbrook')).toHaveAttribute('data-ready', '');

    // 0%: hero copy visible, lobby hidden.
    expect(await opacity(page, '[data-wb-copy]')).toBeGreaterThan(0.95);
    expect(await opacity(page, '[data-wb-lobby]')).toBeLessThan(0.05);

    // ~50%: copy gone, camera pushing, lobby still hidden.
    await scrollChapter(page, 0.5);
    await expect.poll(() => opacity(page, '[data-wb-copy]'), POLL).toBeLessThan(0.05);
    const scale = () => page.locator('[data-wb-exterior]').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
    await expect.poll(scale, POLL).toBeGreaterThan(1.2);
    expect(await opacity(page, '[data-wb-lobby]')).toBeLessThan(0.05);

    // 100%: lobby fully revealed with caption.
    await scrollChapter(page, 1);
    await expect.poll(() => opacity(page, '[data-wb-lobby]'), POLL).toBeGreaterThan(0.95);
    await expect.poll(() => opacity(page, '[data-wb-caption]'), POLL).toBeGreaterThan(0.95);
    await expect(page.locator('[data-plate="GG-002"] img')).toBeInViewport();

    // Back to the top: original hero state is restored.
    await scrollChapter(page, 0);
    await expect.poll(() => opacity(page, '[data-wb-copy]'), POLL).toBeGreaterThan(0.95);
    await expect.poll(() => opacity(page, '[data-wb-lobby]'), POLL).toBeLessThan(0.05);
  });

  test('anchor navigation still works from inside the scene', async ({ page }) => {
    await page.goto(URL);
    await scrollChapter(page, 0.4);
    await page.goto(URL + '#request-demo');
    await expect(page.locator('#request-demo')).toBeInViewport();
  });
});

test.describe('Westbrook prototype: reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('renders a static stacked layout with all content reachable', async ({ page }) => {
    await page.goto(URL);
    const section = page.locator('#westbrook');
    await expect(section).not.toHaveAttribute('data-ready', /.*/);

    // Hero copy is fully visible and untransformed.
    expect(await opacity(page, '[data-wb-copy]')).toBe(1);

    // The lobby is a normal block below the hero, not layered on top of it.
    const vh = page.viewportSize()!.height;
    const lobbyTop = await page.locator('[data-wb-lobby]').evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    expect(lobbyTop).toBeGreaterThanOrEqual(vh - 1);

    // Scrolling to it fades it in (opacity only) and the caption is readable.
    await page.locator('[data-wb-caption]').scrollIntoViewIfNeeded();
    await expect.poll(() => opacity(page, '[data-wb-lobby]')).toBe(1);
    await expect(page.getByRole('heading', { level: 2, name: /Behind every clean building/ })).toBeVisible();
  });
});
