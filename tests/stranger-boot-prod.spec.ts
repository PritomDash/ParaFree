// Production boot check (opt-in): a fresh profile AND a profile with old localStorage + IndexedDB v1 held open by
// another tab both reach the chat list within 5 s.
//   STRANGER_BOOT_URL=https://stranger.parafree.app npx playwright test tests/stranger-boot-prod.spec.ts --workers=1
import { test, expect, type Browser } from '@playwright/test';

const BASE = process.env.STRANGER_BOOT_URL || '';
test.skip(!BASE, 'set STRANGER_BOOT_URL to run against a deployment');

async function ctxFor(browser: Browser) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await c.route(/googletagmanager|google-analytics|doubleclick|googlesyndication/, (r) => r.abort());
  await c.addInitScript(() => { try { localStorage.setItem('stranger_rules_v1', 'yes'); } catch (e) {} });
  return c;
}

test('fresh profile: /app reaches the chat list within 5 s', async ({ browser }) => {
  const c = await ctxFor(browser), p = await c.newPage();
  const t0 = Date.now(); await p.goto(BASE + '/app');
  await expect(p.locator('.tabs')).toBeVisible({ timeout: 5000 });
  await expect(p.locator('.waiting .spinner')).toHaveCount(0, { timeout: 5000 });
  expect(Date.now() - t0).toBeLessThan(5000);
  await c.close();
});

test('old profile (localStorage + IndexedDB v1 open in another tab): /app reaches the chat list within 5 s', async ({ browser }) => {
  const c = await ctxFor(browser);
  const old = await c.newPage();
  await old.goto(BASE + '/privacy');
  await old.evaluate(() => new Promise((res) => { const r = indexedDB.open('stranger', 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('friendmsgs', { keyPath: 'key' }).createIndex('friend', 'friend'); d.createObjectStore('saved', { keyPath: 'id' }).createIndex('expires', 'expires'); };
    r.onsuccess = () => { (window as any).__held = r.result; res(1); }; r.onerror = () => res(0); }));
  await old.evaluate(() => { localStorage.setItem('stranger_device', 'deviceprodbootcheckoldprofile001'); localStorage.setItem('stranger_notices', '[]'); });
  const p = await c.newPage();
  const t0 = Date.now(); await p.goto(BASE + '/app');
  await expect(p.locator('.tabs')).toBeVisible({ timeout: 5000 });
  await expect(p.locator('.waiting .spinner')).toHaveCount(0, { timeout: 5000 });
  expect(Date.now() - t0).toBeLessThan(5000);
  await c.close();
});
