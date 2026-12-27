// LIVE check of a deployed Stranger: two separate browser contexts (= two device IDs) against a real preview or
// production URL and the real Cloudflare worker. Skipped unless STRANGER_LIVE_URL is set. Run only on request:
//   STRANGER_LIVE_URL=https://<preview>.vercel.app/stranger/ npx playwright test tests/stranger-live.spec.ts --workers=1
// A protected Vercel preview needs the project's "Protection Bypass for Automation" secret, taken from the environment
// (VERCEL_AUTOMATION_BYPASS_SECRET) or from .env.local. It is sent only to the preview's own host, never printed.
// It makes a real report (reason "Spam") against a test device; dismiss it in /admin → Stranger afterwards.
import { test, expect, BrowserContext, Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const LIVE = process.env.STRANGER_LIVE_URL || '';
test.skip(!LIVE, 'set STRANGER_LIVE_URL to run against a deployed Stranger');
test.setTimeout(180000);

function bypassSecret(): string {
  if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET) return process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  try {
    const m = fs.readFileSync(path.join(process.cwd(), '.env.local'), 'utf8').match(/^VERCEL_AUTOMATION_BYPASS_SECRET=["']?([^"'\r\n]+)/m);
    return m ? m[1] : '';
  } catch { return ''; }
}

/** Part E: when Turnstile is on, our own headless tests need the owner's test key (STRANGER_TEST_KEY, same value as the
 *  worker secret TEST_TICKET_SECRET, both set by the owner). Read from the environment or .env.local; never printed. */
function testKey(): string {
  if (process.env.STRANGER_TEST_KEY) return process.env.STRANGER_TEST_KEY;
  try {
    const line = fs.readFileSync(path.join(process.cwd(), '.env.local'), 'utf8').split(String.fromCharCode(10)).find((l) => l.startsWith('STRANGER_TEST_KEY='));
    return line ? line.slice(18).trim().replace(/^["']|["']$/g, '') : '';
  } catch { return ''; }
}

// real people are on production now: our test browsers share a private interest tag, so they match each other first
const TAG = 'pflive' + Math.random().toString(36).slice(2, 8);
async function liveContext(browser: any, opts: any = {}): Promise<BrowserContext> {
  const ctx: BrowserContext = await browser.newContext(opts);
  await ctx.addInitScript((tg) => { try { const s = JSON.parse(localStorage.getItem('stranger_settings') || '{}'); s.interests = [tg]; localStorage.setItem('stranger_settings', JSON.stringify(s)); } catch (e) {} }, TAG);
  const key = testKey();
  if (key) await ctx.addInitScript((k) => { try { localStorage.setItem('stranger_test_key', JSON.stringify(k)); } catch (e) {} }, key);
  const origin = new URL(LIVE).origin, secret = bypassSecret();
  await ctx.route(/googletagmanager|google-analytics|doubleclick|googlesyndication/, (r) => r.abort());
  // the bypass header goes to the preview host only (not to the worker or anything else)
  if (secret) await ctx.route((u) => u.origin === origin, (r) => r.continue({ headers: { ...r.request().headers(), 'x-vercel-protection-bypass': secret } }));
  if (process.env.STRANGER_LIVE_DEBUG) ctx.on('page', (pg) => pg.on('requestfailed', (r) => { if (/api/.test(r.url())) console.log('FAILED', new URL(r.url()).pathname, r.failure()?.errorText); }));
  if (process.env.STRANGER_LIVE_DEBUG) ctx.on('page', (pg) => pg.on('response', (r) => { if (/\/api\//.test(r.url())) console.log('API', r.status(), new URL(r.url()).pathname); }));
  if (process.env.STRANGER_LIVE_DEBUG) ctx.on('page', (pg) => pg.on('console', (m) => { if (/error|warn/i.test(m.type())) console.log('console', m.type(), m.text().slice(0, 160)); }));
  if (process.env.STRANGER_LIVE_DEBUG) {   // print every chat frame (no secrets in frames)
    const tag = opts.isMobile ? 'B' : 'A';
    ctx.on('page', (pg) => pg.on('websocket', (ws) => { const path = new URL(ws.url()).pathname.split('/').slice(0, 3).join('/'); if (!path.includes('/ws/chat') && !path.includes('/ws/group')) return;
      console.log(tag, 'open', path); ws.on('framereceived', (f) => { const d = String(f.payload); if (!/pong|typing/.test(d)) console.log(tag, '<-', d.slice(0, 100)); });
      ws.on('framesent', (f) => { const d = String(f.payload); if (!/ping|typing/.test(d)) console.log(tag, '->', d.slice(0, 100)); }); ws.on('close', () => console.log(tag, 'close', path)); }));
  }
  return ctx;
}
const errorsOf = (page: Page) => { const e: string[] = []; page.on('pageerror', (x) => e.push(String(x))); return e; };

test('live: two devices match → message → link & phone blocked → friends both sides → report', async ({ browser }) => {
  const cA = await liveContext(browser), cB = await liveContext(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const A = await cA.newPage(), B = await cB.newPage();
  const errors = [...errorsOf(A), ...errorsOf(B)];
  const start = new URL('?start=1', LIVE).toString();
  for (const p of [A, B]) {
    const res = await p.goto(start);
    expect(res!.status(), 'preview reachable (bypass secret needed?)').toBe(200);
    await expect(p.locator('#rules')).toBeVisible();
    await p.check('#agree');
    await p.click('#agreeBtn');
  }
  // matched with each other (assumes no real visitor is waiting in the queue at that moment)
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 30000 });
  await expect(B.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 30000 });

  // brand-new devices wait ~10 s before their first message
  await A.waitForTimeout(11000);
  await A.fill('.composer textarea', 'hello from the live test');
  await A.keyboard.press('Enter');
  await expect(B.locator('.msg:not(.mine) .bubble').last()).toHaveText('hello from the live test', { timeout: 15000 });

  await A.fill('.composer textarea', 'visit www.example.com');
  await A.keyboard.press('Enter');
  await expect(A.locator('.contact-note')).toContainText('This message seems to have a contact/link', { timeout: 10000 });   // stopped on the device (Part C)
  await A.fill('.composer textarea', '');
  await A.fill('.composer textarea', 'call me 01712 345678');
  await A.keyboard.press('Enter');
  await expect(A.locator('.contact-note')).toContainText('This message seems to have a contact/link', { timeout: 10000 });
  expect(await A.locator('.msg.mine .bubble', { hasText: /\d{8}/ }).count()).toBe(0);   // never sent
  await A.fill('.composer textarea', '');
  await A.waitForTimeout(1500);
  expect(await B.locator('.msg:not(.mine):not(.typing-row) .bubble').allTextContents()).toEqual(['hello from the live test']);   // nothing blocked reached B

  // a dropped connection (phone locked / app switched) resumes the same chat — never "Stranger left"
  expect(await B.evaluate(() => (window as any).__strangerTest.dropChat())).toBe(true);
  await expect(B.locator('.chat-bar .status')).toHaveText('Chatting with a stranger', { timeout: 15000 });
  await expect(A.locator('.chat-bar .status')).toHaveText('Chatting with a stranger', { timeout: 15000 });
  await A.waitForTimeout(4000);   // brand-new devices get the strict anti-spam bucket (3 messages, then one per 2 s): pace like a person
  for (let i = 0; i < 10; i++) {   // and 10 more messages, both ways
    const [from, to] = i % 2 ? [B, A] : [A, B];
    await from.fill('.composer textarea', `live message ${i}`); await from.keyboard.press('Enter');
    await expect(to.locator('.msg:not(.mine) .bubble').last()).toHaveText(`live message ${i}`, { timeout: 15000 });
    await from.waitForTimeout(2200);
  }
  expect(await A.locator('.sys').allTextContents()).not.toContain('Stranger left the chat.');

  await A.click('.chat-bar button[aria-label="More"]');
  await A.click('.pop button:has-text("Add friend")');
  await expect(B.locator('.sys').last()).toContainText('wants to be friends', { timeout: 15000 });
  await B.click('.banner button:has-text("Add friend")');
  await expect(A.locator('.sys').last()).toContainText('now friends', { timeout: 15000 });
  await expect(B.locator('.sys').last()).toContainText('now friends', { timeout: 15000 });

  // QA 2: a reaction — the picker closes on choose, the chip shows on both sides
  const last = B.locator('.msg:not(.mine) .bubble').last();
  await last.dispatchEvent('contextmenu');
  await B.locator('.react-bar button[aria-label="React 😂"]').tap();
  await expect(B.locator('.react-layer')).toHaveCount(0);
  await expect(A.locator('.msg.mine .reacts .chip').last()).toHaveText('😂', { timeout: 15000 });

  // B reports (the random chat ends for both: strangers stay strangers — it leaves the Chat list)
  await B.click('.chat-bar button[aria-label="More"]');
  await B.click('.pop button:has-text("Report")');
  await B.getByRole('dialog').locator('.list .item').first().click();
  // the chat is end-to-end encrypted: the reporter decides whether recent messages go with the report (here: no)
  await B.getByRole('dialog').getByRole('button', { name: 'Report without messages' }).click();
  await expect(B.locator('.toast').filter({ hasText: 'The report was sent.' })).toBeVisible({ timeout: 15000 });

  // QA 10 / 11 / 8 / 6: A makes a group and adds B from the friends list (no link); B joins from the bell; mask card; tabs
  await A.click('.chat-bar .back-btn');
  const endA = A.getByRole('dialog').getByRole('button', { name: 'End chat' });
  if (await endA.isVisible({ timeout: 1500 }).catch(() => false)) await endA.click();   // (asks only while the chat is live)
  await A.click('.tabs button[data-tab="rooms"]');
  await A.click('.fab');   // Groups 2.0: 2 steps, a private group (never listed), then ⋮ → Add member
  await A.fill('.g-name-in', 'Live test group');
  await A.getByRole('dialog').getByRole('button', { name: /Next/ }).click();
  await A.click('.g-vis:has-text("Private group")');
  await A.getByRole('dialog').getByRole('button', { name: /Done/ }).click();
  await expect(A.locator('.chat-bar b')).toHaveText('Live test group', { timeout: 15000 });
  await expect(A.locator('.chat-bar .status')).toContainText('online', { timeout: 15000 });   // joined (owner tools known)
  await A.click('.chat-bar button[aria-label="More"]'); await A.click('.pop button:has-text("Add member")');
  await A.getByRole('dialog').locator('.pick-row input[type=checkbox]').first().check();
  await A.getByRole('dialog').getByRole('button', { name: /Send invites/ }).click();
  await B.click('.chat-bar .back-btn');
  await expect(B.locator('.bell .badge')).toHaveText(/\d/, { timeout: 15000 });
  await expect(async () => {   // the invite can land a moment after another notice: reopen the bell until it is there
    if (await B.getByRole('dialog').count()) await B.getByRole('dialog').getByRole('button', { name: 'Back' }).click();
    await B.click('.bell');
    await expect(B.locator('.notice-list .notice button:has-text("Join")')).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20000 });
  await B.click('.notice-list .notice button:has-text("Join")');
  await expect(B.locator('.chat-bar b')).toHaveText('Live test group', { timeout: 15000 });
  await B.fill('.composer textarea', 'joined without a link'); await B.keyboard.press('Enter');
  const line = A.locator('.msg:not(.mine)', { hasText: 'joined without a link' }).last();
  await expect(line).toBeVisible({ timeout: 15000 });
  await line.locator('.avatar').click();
  await expect(A.getByRole('dialog').locator('.mask-num')).toHaveText(/^#\d{4}$/);
  await A.getByRole('dialog').getByRole('button', { name: /Back/ }).click();
  await A.click('.chat-bar .back-btn'); await expect(A.getByRole('dialog')).toHaveCount(0);   // no "Leave this chat?"
  await A.click('.tabs button[data-tab="rooms"]'); await A.locator('.g-mine .gcard', { hasText: 'Live test group' }).first().click();
  await expect(A.locator('.msg .bubble', { hasText: 'joined without a link' })).toHaveCount(1, { timeout: 15000 });   // still a member, history kept

  expect(errors).toEqual([]);
  await cA.close(); await cB.close();
});

// The long one (Step 1): 32 messages over 10 minutes, one side phone-sized, two forced drops — the chat must never end.
//   STRANGER_LIVE_LONG=1 STRANGER_LIVE_URL=… npx playwright test tests/stranger-live.spec.ts -g "10 minutes" --workers=1
test('live, 10 minutes: 32 messages, phone viewport, two dropped connections — never "Stranger left"', async ({ browser }) => {
  test.skip(!process.env.STRANGER_LIVE_LONG, 'set STRANGER_LIVE_LONG=1');
  test.setTimeout(15 * 60000);
  const cA = await liveContext(browser), cB = await liveContext(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const A = await cA.newPage(), B = await cB.newPage();
  const errors = [...errorsOf(A), ...errorsOf(B)];
  for (const p of [A, B]) { await p.goto(new URL('?start=1', LIVE).toString()); await p.check('#agree'); await p.click('#agreeBtn'); }
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 30000 });
  await A.waitForTimeout(11000);
  const t0 = Date.now();
  for (let i = 0; i < 32; i++) {
    const [from, to] = i % 2 ? [B, A] : [A, B];
    if (i === 10) expect(await B.evaluate(() => (window as any).__strangerTest.dropChat())).toBe(true);
    if (i === 22) expect(await A.evaluate(() => (window as any).__strangerTest.dropChat())).toBe(true);
    await from.fill('.composer textarea', `long test ${i}`); await from.keyboard.press('Enter');
    await expect(to.locator('.msg:not(.mine) .bubble').last()).toHaveText(`long test ${i}`, { timeout: 20000 });
    const wait = (t0 + ((i + 1) * 600000) / 32) - Date.now();   // spread over 10 minutes
    if (wait > 0) await from.waitForTimeout(wait);
  }
  for (const p of [A, B]) { await expect(p.locator('.ended:not([hidden])')).toHaveCount(0); expect(await p.locator('.sys').allTextContents()).not.toContain('Stranger left the chat.'); }
  expect(Date.now() - t0).toBeGreaterThan(9 * 60000);
  expect(errors).toEqual([]);
  await cA.close(); await cB.close();
});

// Step 2: waiting in the queue survives 10+ minutes (sockets dropped on purpose on the way), then a stranger arrives.
test('live, 10-minute wait: the queue never times out and keeps its region', async ({ browser }) => {
  test.skip(!process.env.STRANGER_LIVE_LONG, 'set STRANGER_LIVE_LONG=1');
  test.setTimeout(15 * 60000);
  const cA = await liveContext(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const A = await cA.newPage();
  const errors = errorsOf(A), urls: string[] = [];
  A.on('websocket', (ws) => urls.push(ws.url()));
  await A.goto(new URL('?start=1&region=bd', LIVE).toString()); await A.check('#agree'); await A.click('#agreeBtn');
  await expect(A.locator('.waiting')).toBeVisible({ timeout: 15000 });
  const t0 = Date.now();
  while (Date.now() - t0 < 10 * 60000) {
    await A.waitForTimeout(60000);
    if (await A.locator('.sys').count()) break;   // a real visitor matched us first — the queue still didn't time out
    await expect(A.locator('.waiting')).toBeVisible();
    if ((Date.now() - t0) % 180000 < 60000) await A.evaluate(() => (window as any).__strangerTest.dropAll());
  }
  expect(urls.filter((u) => u.includes('/ws/match')).every((u) => u.includes('region=bd'))).toBe(true);
  const cB = await liveContext(browser);
  const B = await cB.newPage();
  await B.goto(new URL('?start=1&region=bd', LIVE).toString()); await B.check('#agree'); await B.click('#agreeBtn');
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 30000 });
  expect(errors).toEqual([]);
  await cA.close(); await cB.close();
});

test('live: one side closes the app mid-chat → the other sees "Stranger is reconnecting…" then "Stranger left the chat" (~30 s)', async ({ browser }) => {
  const cA = await liveContext(browser), cB = await liveContext(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const A = await cA.newPage(), B = await cB.newPage();
  for (const p of [A, B]) { await p.goto(new URL('?start=1', LIVE).toString()); await p.check('#agree'); await p.click('#agreeBtn'); }
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 30000 });
  await expect(B.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 30000 });
  await cB.close();
  await expect(A.locator('.chat-bar .status')).toHaveText('Stranger is reconnecting…', { timeout: 15000 });
  await expect(A.locator('.sys').last()).toHaveText('Stranger left the chat.', { timeout: 45000 });
  await expect(A.locator('button:has-text("Find new stranger")')).toBeVisible();
  await cA.close();
});

// Groups 2.0 on a deployed Stranger: 3 phones (360 px) + 1 desktop. A PRIVATE test group (never listed, deleted at the end)
// so no test group ever shows in the public list. Measures: Group tab list load, link → inside the chat, message delivery.
test('live groups: 3 phones at 360 px + 1 desktop — Group tab loads, private link joins, messages < 500 ms, owner deletes', async ({ browser }) => {
  const phone = { viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true };
  const ctxs = [await liveContext(browser, phone), await liveContext(browser, phone), await liveContext(browser, phone), await liveContext(browser, { viewport: { width: 1280, height: 800 } })];
  const [A, B, C, D] = await Promise.all(ctxs.map((c) => c.newPage()));
  const errors = [A, B, C, D].flatMap((p) => errorsOf(p));
  const appUrl = new URL('app', LIVE).toString();
  for (const p of [A, B, C, D]) { await p.addInitScript(() => { try { localStorage.setItem('stranger_rules_v1', 'yes'); } catch (e) {} }); }
  await A.goto(appUrl);
  await A.click('.tabs button[data-tab="rooms"]');
  await expect(A.locator('.g-search')).toBeVisible({ timeout: 15000 });
  await expect.poll(() => A.evaluate(() => (window as any).__strangerGroupsMs), { timeout: 15000 }).toBeGreaterThan(0);
  const listMs = await A.evaluate(() => (window as any).__strangerGroupsMs);
  console.log('group list load (ms):', listMs);
  // create a private group
  A.on('requestfailed', (r) => { if (/api\/group/.test(r.url())) console.log('request failed', r.failure()?.errorText); });
  const name = 'QA test ' + Math.random().toString(36).slice(2, 6);
  await A.click('.fab'); await A.fill('.g-name-in', name); await A.click('.g-create button:has-text("Next")');
  await A.click('.g-vis:has-text("Private group")'); await A.click('.g-create button:has-text("Done")');
  await expect(A.locator('.chat-bar b')).toHaveText(name, { timeout: 20000 });
  const g = await A.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('stranger_group_') && JSON.parse(localStorage.getItem(x) || '{}').owner); const v = JSON.parse(localStorage.getItem(k!) || '{}'); return { id: k!.slice(15), code: v.code }; });
  const link = new URL('app?ref=invite#group=' + g.id + '.' + g.code, LIVE).toString();
  for (const p of [B, C, D]) {
    const t0 = Date.now();
    await p.goto(link);
    await expect(p.locator('.chat-bar b')).toHaveText(name, { timeout: 20000 });
    console.log('link → inside the chat (ms):', Date.now() - t0);
  }
  await A.waitForTimeout(10500);   // slow mode + a brand-new device waits 10 s before its first message
  const marker = 'hello ' + Date.now().toString(36);
  // each receiver notes (in the page) the moment the message appears; the sender notes the moment Enter is pressed
  for (const p of [B, C, D]) await p.evaluate((mk) => { new MutationObserver((_, o) => { if (document.body.innerText.includes(mk)) { (window as any).__gotAt = Date.now(); o.disconnect(); } }).observe(document.body, { childList: true, subtree: true, characterData: true }); }, marker);
  await A.fill('.composer textarea', marker);
  const sent = await A.evaluate(() => { const ta = document.querySelector('.composer textarea') as HTMLTextAreaElement; const at = Date.now(); ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return at; });
  const times = await Promise.all([B, C, D].map(async (p) => { await expect(p.locator('.msg', { hasText: marker })).toBeVisible({ timeout: 10000 }); return (await p.evaluate(() => (window as any).__gotAt)) - sent; }));
  console.log('delivery to B, C, D (ms, measured in the pages):', times.join(', '));
  for (const ms of times) expect(ms, 'a message reaches the others in < 500 ms').toBeLessThan(500);
  for (const p of [B, C, D]) expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  // the owner deletes the test group (nothing left behind)
  await A.click('.chat-bar button[aria-label="More"]'); await A.click('.pop button:has-text("Delete group"), .pop button:has-text("Close group")');
  await A.getByRole('dialog').getByRole('button').filter({ hasText: /Delete group|Close group/ }).last().click();
  await expect(B.locator('.toast')).toBeVisible({ timeout: 10000 });
  expect(errors).toEqual([]);
  for (const c of ctxs) await c.close();
});

// Groups 2.0 Part 2 on a deployed Stranger: a PRIVATE test group (never listed; deleted at the end) → its /j/ page (noindex),
// its 1200×630 share picture, a new phone joins from the page in one tap; a missing /g/ slug says "no longer available".
test('live group links: /j/ page + share picture + one-tap join at 360 px; /g/ missing → 404; sitemap-groups.xml', async ({ browser }) => {
  const phone = { viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true };
  const cO = await liveContext(browser, phone), cN = await liveContext(browser, phone);
  const O = await cO.newPage(), N = await cN.newPage();
  const errors = [...errorsOf(O), ...errorsOf(N)];
  await O.addInitScript(() => { try { localStorage.setItem('stranger_rules_v1', 'yes'); } catch (e) {} });
  await O.goto(new URL('app', LIVE).toString()); await O.click('.tabs button[data-tab="rooms"]');
  const name = 'QA link ' + Math.random().toString(36).slice(2, 6);
  await O.click('.fab'); await O.fill('.g-name-in', name); await O.click('.icon-row button:has-text("🎓")'); await O.click('.g-create button:has-text("Next")');
  await O.click('.g-vis:has-text("Private group")'); await O.click('.g-create button:has-text("Done")');
  await expect(O.locator('.chat-bar .status')).toContainText('online', { timeout: 20000 });
  const code = await O.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('stranger_group_') && JSON.parse(localStorage.getItem(x) || '{}').owner); return JSON.parse(localStorage.getItem(k!) || '{}').code; });
  const page = new URL('j/' + code, LIVE).toString();
  const t0 = Date.now();
  const r = await N.goto(page);
  expect(r!.status()).toBe(200);
  expect(r!.headers()['x-robots-tag'] || '').toContain('noindex');
  await expect(N.locator('h1')).toHaveText(name);
  const pageMs = Date.now() - t0;
  const og = await N.locator('meta[property="og:image"]').getAttribute('content');
  const imgUrl = new URL(new URL(og!).pathname.replace(/^\//, ''), LIVE).toString();
  const img = await N.evaluate(async (u) => { const r = await fetch(u); const b = new Uint8Array(await r.arrayBuffer()); return { status: r.status, type: r.headers.get('content-type'), bytes: b.length, w: (b[16] << 24 | b[17] << 16 | b[18] << 8 | b[19]) >>> 0, h: (b[20] << 24 | b[21] << 16 | b[22] << 8 | b[23]) >>> 0 }; }, imgUrl);
  console.log('share picture:', JSON.stringify(img));
  expect(img).toMatchObject({ status: 200, type: 'image/png', w: 1200, h: 630 });
  await N.check('#age');
  const tj = Date.now();
  await N.click('#join');
  await expect(N.locator('.chat-bar b')).toHaveText(name, { timeout: 20000 });
  await expect(N.locator('.chat-bar .status')).toContainText('online', { timeout: 20000 });
  const joinMs = Date.now() - tj;
  console.log('link page loaded (ms):', pageMs, '· Join tap → inside the chat, joined (ms):', joinMs, '· total (ms):', pageMs + joinMs);
  expect(await N.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  // a returning visitor (rules accepted, human check + Mask already done on this device) opening the link again
  await N.click('.chat-bar .back-btn');
  const t2 = Date.now();
  await N.goto(page);
  await expect(N.locator('#ageRow')).toBeHidden();
  await N.click('#join');
  await expect(N.locator('.chat-bar .status')).toContainText('online', { timeout: 20000 });
  console.log('returning visitor: link → inside the chat (ms):', Date.now() - t2);
  const miss = await N.goto(new URL('g/no-such-group-qa-zz', LIVE).toString());
  expect(miss!.status()).toBe(404);
  await expect(N.locator('h1')).toHaveText('This group is no longer available');
  await O.click('.chat-bar button[aria-label="More"]'); await O.click('.pop button:has-text("Close group")');
  await O.getByRole('dialog').getByRole('button', { name: 'Close group' }).click();
  expect(errors).toEqual([]);
  await cO.close(); await cN.close();
});

// Urgent fix (Dec 2026) on a deployed Stranger: a 5 s network drop mid-chat resumes the SAME chat; a third phone that is in
// a group the whole time while the other two search and chat is never pulled into a chat.
test('live resume + never pulled away: 5 s offline mid-chat, a group member stays put (3 phones)', async ({ browser }) => {
  const phone = { viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true };
  const [cA, cB, cG] = [await liveContext(browser, phone), await liveContext(browser, phone), await liveContext(browser, phone)];
  const [A, B, G] = [await cA.newPage(), await cB.newPage(), await cG.newPage()];
  const errors = [A, B, G].flatMap((p) => errorsOf(p));
  await G.addInitScript(() => { try { localStorage.setItem('stranger_rules_v1', 'yes'); } catch (e) {} });
  await G.goto(new URL('app', LIVE).toString()); await G.click('.tabs button[data-tab="rooms"]'); await G.click('.list .item:has-text("Late Night")');
  await expect(G.locator('.chat-bar .status')).toContainText(/here|online|member/i, { timeout: 20000 });
  for (const p of [A, B]) { await p.goto(new URL('?start=1', LIVE).toString()); await p.check('#agree'); await p.click('#agreeBtn'); }
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 30000 });
  await expect(B.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 30000 });
  await A.waitForTimeout(10500);   // brand-new devices wait 10 s before their first message
  await A.fill('.composer textarea', 'before the drop'); await A.press('.composer textarea', 'Enter');
  await expect(B.locator('.msg:not(.mine) .bubble').last()).toHaveText('before the drop', { timeout: 10000 });
  await cA.setOffline(true); await A.evaluate(() => window.dispatchEvent(new Event('offline')));
  await A.waitForTimeout(2000);
  await A.fill('.composer textarea', 'sent while offline'); await A.press('.composer textarea', 'Enter');
  await A.waitForTimeout(3000);
  await cA.setOffline(false); await A.evaluate(() => window.dispatchEvent(new Event('online')));
  const t0 = Date.now();
  await expect(B.locator('.msg:not(.mine) .bubble', { hasText: 'sent while offline' })).toHaveCount(1, { timeout: 20000 });
  console.log('back online → the message sent while offline arrived (ms):', Date.now() - t0);
  await B.fill('.composer textarea', 'same chat still'); await B.press('.composer textarea', 'Enter');
  await expect(A.locator('.msg:not(.mine) .bubble').last()).toHaveText('same chat still', { timeout: 10000 });
  for (const p of [A, B]) expect(await p.locator('.sys').allTextContents()).not.toContain('Stranger left the chat.');
  await expect(G.locator('.chat-bar b')).toContainText('Late Night');
  await expect(G.locator('.sys', { hasText: 'You are chatting with a stranger' })).toHaveCount(0);
  expect(errors).toEqual([]);
  for (const c of [cA, cB, cG]) await c.close();
});

// Groups 2.0 Part 3 on a deployed Stranger (private test group, deleted after): the invite sheet's link carries ?ref=r…,
// the invited phone joins and after its 3rd message sees the invite banner; "Share as image" makes a 1080-px PNG.
// (All test browsers share this machine's network, so the invite is — correctly — not counted: same-network rule.)
test('live invites: ?ref= link, banner after the 3rd message, Share as image (360 px)', async ({ browser }) => {
  test.setTimeout(150000);   // two new-device waits + 3 paced messages
  const phone = { viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true };
  const cO = await liveContext(browser, { viewport: { width: 360, height: 760 } }), cI = await liveContext(browser, phone);   // the owner without touch: hover opens the message actions
  for (const c of [cO, cI]) await c.addInitScript(() => { (navigator as any).canShare = () => false; (navigator as any).share = undefined; try { (navigator as any).clipboard.writeText = async (t: string) => { (window as any).__copied = t; }; } catch (e) {} });
  const O = await cO.newPage(), I = await cI.newPage();
  const errors = [...errorsOf(O), ...errorsOf(I)];
  await O.addInitScript(() => { try { localStorage.setItem('stranger_rules_v1', 'yes'); } catch (e) {} });
  await O.goto(new URL('app', LIVE).toString()); await O.click('.tabs button[data-tab="rooms"]');
  const name = 'QA invite ' + Math.random().toString(36).slice(2, 6);
  await O.click('.fab'); await O.fill('.g-name-in', name); await O.click('.g-create button:has-text("Next")');
  await O.click('.g-vis:has-text("Private group")'); await O.click('.g-create button:has-text("Done")');
  await expect(O.locator('.chat-bar .status')).toContainText('online', { timeout: 20000 });
  await expect(O.locator('.goal-bar')).toContainText('0/10');
  await O.click('.chat-bar .invite-btn');
  await expect(O.getByRole('dialog')).toContainText(/👉 https:\/\/stranger\.parafree\.app\/j\/[a-z0-9]+\?ref=r[0-9a-f]{12}/);
  await O.getByRole('dialog').getByRole('button', { name: /Copy link/ }).click();
  const link = await O.evaluate(() => (window as any).__copied as string);
  await I.goto(new URL('j/' + new URL(link).pathname.split('/')[2] + new URL(link).search, LIVE).toString());
  await I.check('#age'); await I.click('#join');
  await expect(I.locator('.chat-bar .status')).toContainText('online', { timeout: 20000 });
  await I.waitForTimeout(10500);   // a brand-new device waits 10 s before its first message (anti-bot rule)
  for (let i = 1; i <= 3; i++) { if (i > 1) await I.waitForTimeout(3200); await I.fill('.composer textarea', 'live invite test ' + i); await I.press('.composer textarea', 'Enter'); }
  await expect(I.locator('.invite-banner')).toBeVisible({ timeout: 10000 });
  await expect(O.locator('.msg', { hasText: 'live invite test 3' })).toBeVisible({ timeout: 10000 });
  await O.locator('.msg', { hasText: 'live invite test 3' }).hover(); await O.click('.msg:has-text("live invite test 3") .acts button[aria-label="React"]');
  const dl = O.waitForEvent('download');
  await O.click('.react-bar button[aria-label="Share as image"]');
  const d = await dl; const buf = fs.readFileSync(await d.path());
  expect(buf.slice(1, 4).toString()).toBe('PNG'); expect(buf.readUInt32BE(16)).toBe(1080);
  await O.click('.chat-bar button[aria-label="More"]'); await O.click('.pop button:has-text("Close group")');
  await O.getByRole('dialog').getByRole('button', { name: 'Close group' }).click();
  expect(errors).toEqual([]);
  await cO.close(); await cI.close();
});
