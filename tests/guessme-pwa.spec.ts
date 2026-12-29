// Guess Me as an installed app: guessme.parafree.app/ (the marketing landing) is skipped in standalone mode and goes
// straight to /app; in a normal browser tab the landing is unchanged. Served from THIS checkout (api/stranger-cwm.js).
import { test, expect } from '@playwright/test';
import http from 'http';
import path from 'path';

const ROOT = path.join(__dirname, '..');
let server: http.Server, BASE = '';
test.beforeAll(async () => {
  const cwm = require(path.join(ROOT, 'api', 'stranger-cwm.js'));
  server = http.createServer((req, res) => {
    const u = new URL(req.url!, 'http://x');
    if (u.pathname === '/') {
      const r: any = { setHeader: (k: string, v: string) => res.setHeader(k, v), status(c: number) { res.statusCode = c; return r; }, send(b: string) { res.end(b); }, end(b?: string) { res.end(b); } };
      return cwm({ query: {}, headers: { host: 'guessme.parafree.app' }, url: req.url, method: 'GET' }, r);
    }
    if (u.pathname === '/app') { res.setHeader('content-type', 'text/html'); return res.end('<!doctype html><title>APP</title><h1 id="app">app</h1>'); }
    res.statusCode = 404; res.end('');
  });
  await new Promise<void>((r) => server.listen(0, () => r()));
  BASE = 'http://127.0.0.1:' + (server.address() as any).port;
});
test.afterAll(() => server.close());

// an installed app: Chrome / Android / desktop report display-mode: standalone; iPhone home-screen apps set navigator.standalone
const STANDALONE = () => {
  const real = window.matchMedia.bind(window);
  (window as any).matchMedia = (q: string) => (/display-mode:\s*standalone/.test(q)
    ? { matches: true, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } }
    : real(q));
};
const IOS_HOME = () => { Object.defineProperty(navigator, 'standalone', { get: () => true }); };

test.beforeEach(async ({ context }) => { await context.route(/googletagmanager|google-analytics/, (r) => r.abort()); });

test('browser tab (desktop + phone): the landing page is unchanged', async ({ browser }) => {
  for (const vp of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const c = await browser.newContext({ viewport: vp }); const p = await c.newPage();
    await p.goto(BASE + '/');
    await expect(p.locator('h1')).toHaveText('Guess Me 👀 — আমার সাথে বেনামে চ্যাট করো');
    await p.waitForTimeout(400); expect(new URL(p.url()).pathname).toBe('/');
    await c.close();
  }
});

test('installed app on desktop (display-mode: standalone): straight to /app, the landing never shows', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } }); await c.addInitScript(STANDALONE);
  const p = await c.newPage(); const urls: string[] = [];
  p.on('framenavigated', (f) => { if (f === p.mainFrame()) urls.push(f.url()); });
  await p.goto(BASE + '/');
  await expect(p).toHaveURL(BASE + '/app?source=pwa'); await expect(p.locator('#app')).toBeVisible();
  await c.close();
});

test('installed app on iPhone (home-screen app): straight to /app', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1' });
  await c.addInitScript(IOS_HOME);
  const p = await c.newPage(); await p.goto(BASE + '/');
  await expect(p).toHaveURL(BASE + '/app?source=pwa');
  await c.close();
});

test('installed app on Android (standalone, phone size): straight to /app, also with ?home=1', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await c.addInitScript(STANDALONE);
  const p = await c.newPage();
  await p.goto(BASE + '/'); await expect(p).toHaveURL(BASE + '/app?source=pwa');
  await p.goto(BASE + '/?home=1'); await expect(p).toHaveURL(BASE + '/app?source=pwa');
  await c.close();
});

test('browser tab with a link already: still goes to /app as before (unchanged)', async ({ browser }) => {
  const c = await browser.newContext(); await c.addInitScript(() => localStorage.setItem('stranger_settings', JSON.stringify({ anonLink: true })));
  const p = await c.newPage(); await p.goto(BASE + '/');
  await expect(p).toHaveURL(BASE + '/app');
  await p.goto(BASE + '/?home=1'); await expect(p.locator('h1')).toContainText('Guess Me');   // ?home=1 still shows the landing in a browser
  await c.close();
});

// A fake install event (what Chrome sends when the app can be installed); prompt() records that the real dialog opened.
const FAKE_BIP = (delay: number) => {
  (window as any).__prompted = 0;
  const fire = () => { const e: any = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { (window as any).__prompted++; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); };
  (window as any).__fireBip = () => setTimeout(fire, delay);
};

test('Landing Install: a tap before the browser\'s install event waits for it and opens the REAL install dialog (no steps sheet)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
  await ctx.addInitScript(FAKE_BIP, 1200);
  const p = await ctx.newPage(); await p.goto(BASE + '/');
  await p.evaluate(() => (window as any).__fireBip());   // the event comes 1.2 s later…
  await p.locator('#install').click();                    // …but the tap is now
  await expect.poll(() => p.evaluate(() => (window as any).__prompted), { timeout: 6000 }).toBe(1);
  await expect(p.locator('.sheet-bg')).toHaveCount(0);
  await ctx.close();
});

test('Landing Install: when the event is already there, the real dialog opens at once; already installed → says so instead of steps', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
  await ctx.addInitScript(FAKE_BIP, 0);
  const p = await ctx.newPage(); await p.goto(BASE + '/');
  await p.evaluate(() => (window as any).__fireBip()); await p.waitForTimeout(200);
  const t0 = Date.now(); await p.locator('#install').click();
  await expect.poll(() => p.evaluate(() => (window as any).__prompted), { timeout: 3000 }).toBe(1);
  expect(Date.now() - t0).toBeLessThan(1500);
  // no event at all and the app is on the device → "already installed", not install steps
  const q = await ctx.newPage();
  await q.addInitScript(() => { (navigator as any).getInstalledRelatedApps = () => Promise.resolve([{ platform: 'webapp' }]); });
  await q.goto(BASE + '/'); await q.locator('#install').click();
  await expect(q.locator('.sheet-bg')).toContainText('ইনস্টল করা আছে', { timeout: 6000 });
  await ctx.close();
});
