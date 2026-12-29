// parafree.app home: the top switch "✍️ Writing Tools" (default, the home as it was, tool first) | "💬 Talk to
// Strangers" (a full Stranger first screen, no reload). Served from THIS checkout; /api/* mocked; GA/ads blocked.
// Run: npx playwright test tests/home-switch.spec.ts --workers=1
import { test, expect, Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
test.setTimeout(120000);

async function setup(page: Page) {
  const reqs: string[] = [], errors: string[] = [];
  page.on('request', (r) => reqs.push(r.url()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { (window as any).PF_NO_CATS = true; });   // the cats have their own spec
  await page.context().route(/googletagmanager|google-analytics|googlesyndication|doubleclick|unsplash|ko-fi|fonts\.g/, (r) => r.abort());
  await page.context().route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  await page.context().route('https://parafree.app/**', (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === '/api/stranger-config') return route.fulfill({ contentType: 'application/json', body: '{"proto":1,"configured":true,"online":128,"full":false}' });
    if (u.pathname.startsWith('/api/')) return route.fulfill({ contentType: 'application/json', body: '{}' });
    const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ path: f, contentType: MIME[path.extname(f)] || 'application/octet-stream' });
  });
  return { reqs, errors };
}
const gaEvents = (page: Page) => page.evaluate(() => ((window as any).dataLayer || []).map((a: any) => a && a[0] === 'event' ? a[1] : null).filter(Boolean));
const visible = (page: Page, sel: string) => page.evaluate((s) => { const e = document.querySelector(s) as HTMLElement; return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);

test('default: Writing Tools — the home as it was, tool first, nothing of the Stranger view loaded', async ({ page }) => {
  const { reqs, errors } = await setup(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.locator('#swTools')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#swStranger')).toContainText('Talk to Strangers');
  await expect(page.locator('#swStranger .sw-new')).toHaveText('NEW');
  expect(await visible(page, '#pfStrangerView')).toBe(false);
  expect(await visible(page, '#mainHero')).toBe(true);
  expect(await visible(page, '#inputText')).toBe(true);
  // the paraphraser's H1 is the first on the page, and the Stranger view adds none (its heading is role=heading level 1)
  expect(await page.evaluate(() => document.querySelector('h1')!.closest('#mainHero') !== null)).toBe(true);
  await expect(page.locator('#pfStrangerView h1')).toHaveCount(0);
  await expect(page.locator('#swOnline')).toHaveText('● 128 online', { timeout: 8000 });   // live count after idle
  expect(reqs.some((u) => /world-dots\.svg/.test(u)), 'the map is not loaded in the Writing view').toBe(false);
  expect((await page.locator('#paraphraseModes').boundingBox())!.y).toBeLessThan(800 - 60);
  expect(errors).toEqual([]);
});

test('a visitor who chose Talk to Strangers before still opens on Writing Tools', async ({ page }) => {
  const { errors } = await setup(page);
  await page.addInitScript(() => { try { localStorage.setItem('pf_home_view', 'stranger'); } catch (e) {} });   // saved by the old version
  await page.goto('/');
  await expect(page.locator('#swTools')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#pfStrangerView')).toBeHidden();
  expect(await visible(page, '#inputText')).toBe(true);
  expect(errors).toEqual([]);
});

test('Talk to Strangers: full first screen, no reload; region → Start link; not remembered; GA events', async ({ page }) => {
  const { reqs, errors } = await setup(page);
  await page.setViewportSize({ width: 1366, height: 800 });
  await page.goto('/');
  await page.evaluate(() => { (window as any).__marker = 'same page'; });
  await page.click('#swStranger');
  await expect(page.locator('#pfStrangerView')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__marker)).toBe('same page');   // no reload
  expect(await gaEvents(page)).toContain('home_switch_stranger');
  for (const sel of ['#mainHero', '#tools', '#inputText', 'footer']) expect(await visible(page, sel), sel + ' hidden').toBe(false);
  await expect(page.locator('#pfStrangerTitle')).toHaveText('Talk to a random stranger');
  await expect(page.locator('#pfSvOnline')).toHaveText('128 people online now');
  await expect(page.locator('#pfStrangerView .sv-map img')).toHaveJSProperty('complete', true);
  expect(reqs.some((u) => /\/stranger\/assets\/world-dots\.svg$/.test(u))).toBe(true);
  await expect(page.locator('#pfSvGo')).toHaveAttribute('href', 'https://stranger.parafree.app/?from=parafree&start=1&region=world');
  await page.click('#pfStrangerView [data-region="bd"]');
  await expect(page.locator('#pfSvGo')).toHaveAttribute('href', 'https://stranger.parafree.app/?from=parafree&start=1&region=bd');
  await expect(page.locator('#pfStrangerView a:has-text("Join a group chat")')).toHaveAttribute('href', 'https://stranger.parafree.app/group-chat?from=parafree&region=world');
  await expect(page.locator('#pfStrangerView a:has-text("Add friends")')).toHaveAttribute('href', 'https://stranger.parafree.app/?start=friends&from=parafree&region=world');
  await expect(page.locator('#pfStrangerView .sv-ticks')).toHaveText('No account · Text only · 18+');
  // the whole view fits the first screen (Start chatting visible without scrolling)
  expect((await page.locator('#pfSvGo').boundingBox())!.y + 56).toBeLessThan(800);
  await page.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', 'home-switch-stranger-1366.png') });
  // not remembered: a reload opens on Writing Tools again (the default for every visit)
  await page.reload();
  await expect(page.locator('#pfStrangerView')).toBeHidden();
  await expect(page.locator('#swTools')).toHaveAttribute('aria-pressed', 'true');
  expect(await visible(page, '#inputText')).toBe(true);
  // open it again, then back to Writing Tools
  await page.click('#swStranger'); await expect(page.locator('#pfStrangerView')).toBeVisible();
  await page.click('#swTools');
  await expect(page.locator('#pfStrangerView')).toBeHidden();
  expect(await visible(page, '#inputText')).toBe(true);
  expect(await gaEvents(page)).toContain('home_switch_tools');   // (GA is blocked; the page's gtag() queues in dataLayer)
  expect(errors).toEqual([]);
});

test('deep link ?tab=stranger opens the Stranger view; ?tab=tools the writing tools', async ({ page }) => {
  await setup(page);
  await page.goto('/?tab=stranger');
  await expect(page.locator('#pfStrangerView')).toBeVisible();
  await page.goto('/?tab=tools');
  await expect(page.locator('#pfStrangerView')).toBeHidden();
  expect(await visible(page, '#inputText')).toBe(true);
});

test('mobile: two large pills, each view full-screen, no horizontal scroll', async ({ page }) => {
  await setup(page);
  for (const [w, h] of [[390, 844], [360, 780]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?tab=tools');
    const pills = await page.locator('#pfSwitch button').evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
    expect(pills.every(([pw, ph]) => pw >= w * 0.4 && ph >= 44), JSON.stringify(pills)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    await page.click('#swStranger');
    await expect(page.locator('#pfStrangerView')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    expect((await page.locator('#pfSvGo').boundingBox())!.y + 56).toBeLessThan(h);
    if (w === 390) await page.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', 'home-switch-stranger-390.png') });
    await page.click('#swTools');
  }
});

test('SEO §2: the tools row has "💬 Talk to Strangers" (NEW) after CV Builder; it opens the same Talk-to-Strangers view as the top switch', async ({ page }) => {
  await setup(page);
  await page.goto('/');
  const tabs = page.locator('#tools .tool-tab');
  const names = await tabs.allTextContents();
  const cv = names.findIndex((x) => /CV Builder/.test(x)), st = names.findIndex((x) => /Talk to Strangers/.test(x));
  expect(st).toBe(cv + 1);
  await expect(page.locator('#tab-stranger')).toContainText('NEW');
  await page.click('#tab-stranger');
  await expect(page.locator('body')).toHaveClass(/pf-view-stranger/);
  await expect(page.locator('#pfStrangerView')).toBeVisible();
});

test('the tools row has "👀 Guess Me" right after Talk to Strangers, linking to guessme.parafree.app (phone + desktop)', async ({ page }) => {
  const { errors } = await setup(page);
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    const ids = await page.locator('#tools .tool-tab').evaluateAll((els) => els.map((e) => e.id));
    expect(ids.indexOf('tab-guessme')).toBe(ids.indexOf('tab-stranger') + 1);
    const gm = page.locator('#tab-guessme');
    await expect(gm).toBeVisible();
    await expect(gm).toHaveText('👀 Guess Me');
    await expect(gm).toHaveAttribute('href', 'https://guessme.parafree.app/');
    await expect(gm).toHaveAttribute('title', 'Anonymous chat link: friends text you, you guess who');
    await expect(gm).toHaveAttribute('aria-label', /Anonymous chat link: friends text you, you guess who/);
    // same look as its neighbours: same font, height and no underline
    const look = await page.evaluate(() => { const a = getComputedStyle(document.getElementById('tab-guessme')!), b = getComputedStyle(document.getElementById('tab-cv')!), ra = document.getElementById('tab-guessme')!.getBoundingClientRect(), rb = document.getElementById('tab-cv')!.getBoundingClientRect();
      return { font: a.fontFamily === b.fontFamily && a.fontSize === b.fontSize && a.fontWeight === b.fontWeight && a.color === b.color, height: Math.abs(ra.height - rb.height) < 1, underline: a.textDecorationLine };
    });
    expect(look).toEqual({ font: true, height: true, underline: 'none' });
    // the top menu and the default tab are unchanged; the tool stays on the first screen
    await expect(page.locator('#swTools')).toHaveAttribute('aria-pressed', 'true');
    expect((await page.locator('#paraphraseModes').boundingBox())!.y).toBeLessThan(h - 60);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', `home-guessme-tab-${w}.png`) });
  }
  // very small phones (< 380 px): hidden, like Talk to Strangers on phones, so the tool stays on the first screen
  await page.setViewportSize({ width: 360, height: 780 }); await page.goto('/');
  await expect(page.locator('#tab-guessme')).toBeHidden();
  expect((await page.locator('#inputText').boundingBox())!.y).toBeLessThan(700);
  expect(errors).toEqual([]);
});
