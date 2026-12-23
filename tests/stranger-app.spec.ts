// Stranger app (stranger.parafree.app) in a real browser against a LOCAL backend: the overflow server
// (stranger-server, same protocol as the Cloudflare worker) runs on 127.0.0.1. /api/stranger-config is mocked to point
// at it. GA is blocked; nothing goes to the internet. Run: npx playwright test tests/stranger-app.spec.ts --workers=1
import { test, expect, Page, BrowserContext } from '@playwright/test';
import { spawn, execFileSync, ChildProcess } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const ROOT = process.cwd();
const ORIGIN = 'http://localhost:7799';   // a loopback origin: Chrome only lets loopback pages open sockets to 127.0.0.1
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const PORT = 19000 + Math.floor(Math.random() * 900);
const DB = path.join(os.tmpdir(), `stranger-pw-${process.pid}.db`);
const DEV = { a: 'deviceplaywrightaaaaaaaaaaaaaaaa', b: 'deviceplaywrightbbbbbbbbbbbbbbbb', c: 'deviceplaywrightcccccccccccccccc' };
let server: ChildProcess;
test.setTimeout(120000);
// The page is served by route interception (no real address), so Chrome treats it as public and its local-network
// checks would block the socket to the local test backend. Test harness only — production pages and backends are public.
test.use({ launchOptions: { args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessPermissionPrompt'] } });

test.beforeAll(async () => {
  // devices "seen an hour ago" (no new-device 10 s wait in these tests)
  // (a child process: Playwright's loader can't load node:sqlite itself)
  const seed = `const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync(process.argv[1]);
    db.exec('CREATE TABLE IF NOT EXISTS devices (device TEXT PRIMARY KEY, first_seen INTEGER NOT NULL)');
    for (const d of process.argv.slice(2)) db.prepare('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)').run(d, Date.now() - 3600000);
    db.close();`;
  execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', '-e', seed, DB, ...Object.values(DEV)]);
  server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(ROOT, 'stranger-server', 'src', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), HMAC_SECRET: 'pw-secret', ADMIN_TOKEN: 'pw-admin', DB_FILE: DB, ALLOWED_ORIGINS: ORIGIN },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise<void>((resolve, reject) => {
    server.stdout!.on('data', (d) => { if (/listening/.test(String(d))) resolve(); });
    server.on('exit', (c) => reject(new Error('server exited ' + c)));
    setTimeout(() => reject(new Error('server did not start')), 15000);
  });
});
test.afterAll(() => { server?.kill(); });

async function setup(ctx: BrowserContext, device: string, opts: { rulesAccepted?: boolean; config?: any } = {}) {
  await ctx.route(/googletagmanager|google-analytics|doubleclick|googlesyndication/, (r) => r.abort());
  await ctx.route(ORIGIN + '/**', (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === '/api/stranger-config') {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(opts.config || { proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, friendWs: `ws://127.0.0.1:${PORT}`,
        api: `http://127.0.0.1:${PORT}`, friendApi: `http://127.0.0.1:${PORT}`, online: 3, rooms: [{ room: 'everyone', online: 2 }], roomsOpen: true, full: false, vapid: null }) });
    }
    let p = u.pathname.replace(/^\/stranger\//, '/');
    if (p === '/' || p === '' || p === '/group-chat') p = '/index.html';   // /group-chat: a route to the home page (vercel.json)
    if (!path.extname(p)) p += '.html';
    const file = path.join(ROOT, 'stranger', decodeURIComponent(p));
    if (!file.startsWith(path.join(ROOT, 'stranger')) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ path: file, contentType: MIME[path.extname(file)] || 'application/octet-stream' });
  });
  await ctx.addInitScript(([d, ok]) => { try { localStorage.setItem('stranger_device', d as string); if (ok) localStorage.setItem('stranger_rules_v1', 'yes'); } catch (e) {} }, [device, !!opts.rulesAccepted]);
}
const errorsOf = (page: Page) => { const e: string[] = []; page.on('pageerror', (x) => e.push(String(x))); return e; };

test('home: H1, start button, live online count, Bangla toggle, no chat code before Start', async ({ browser }) => {
  const ctx = await browser.newContext();
  await setup(ctx, DEV.c);
  const page = await ctx.newPage();
  const errors = errorsOf(page), scripts: string[] = [];
  page.on('request', (r) => scripts.push(r.url()));
  await page.goto(ORIGIN + '/');
  await expect(page.locator('h1')).toHaveText('Talk to Strangers — Free Random Chat');
  await expect(page).toHaveTitle('Stranger — Talk to Strangers Free | Random Chat & Group Chats');
  await expect(page.locator('#onlineText')).toHaveText('3 people online now', { timeout: 8000 });
  expect(scripts.some((u) => /\/js\/app\.js/.test(u)), 'app.js is not loaded on the home page').toBe(false);
  await page.click('#langBtn');
  await expect(page.locator('h1')).toHaveText('অচেনা মানুষের সাথে কথা বলুন — ফ্রি র‍্যান্ডম চ্যাট');
  await expect(page.locator('#onlineText')).toHaveText('এখন 3 জন অনলাইনে');
  await page.click('#langBtn');
  await page.click('#startBtn');
  await expect(page.locator('#rules')).toBeVisible();
  await expect(page.locator('#agreeBtn')).toBeDisabled();   // the 18+ checkbox comes first
  expect(errors).toEqual([]);
  await ctx.close();
});

async function matchPair(browser: any, opts: { rulesAccepted?: boolean } = { rulesAccepted: true }) {
  const ca = await browser.newContext(), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, DEV.a, opts); await setup(cb, DEV.b, opts);
  const A = await ca.newPage(), B = await cb.newPage();
  return { ca, cb, A, B };
}
const hoverAct = async (p: Page, row: string, label: string) => { await p.hover(row); await p.click(row + ' .acts button[aria-label="' + label + '"]'); };

test('two browsers: rules gate → matched → text, link blocked, sticker, reaction, reply, Seen, typing dots → Next', async ({ browser }) => {
  const { ca, cb, A, B } = await matchPair(browser, {});
  const errors = [...errorsOf(A), ...errorsOf(B)];
  for (const p of [A, B]) {
    await p.goto(ORIGIN + '/');
    await p.click('#startBtn');
    await p.check('#agree');
    await p.click('#agreeBtn');
  }
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 15000 });
  await expect(B.locator('.sys').first()).toContainText('You are chatting with a stranger');
  // the messenger header: name, status line, ⋮ menu; dark theme by default
  await expect(A.locator('.chat-bar b')).toHaveText('Stranger');
  await expect(A.locator('.chat-bar .status')).toHaveText('Connected');
  expect(await A.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark');
  // text; B reads it → "Seen" under A's message
  await A.fill('.composer textarea', 'Hello from browser A');
  await A.keyboard.press('Enter');
  await expect(B.locator('.msg:not(.mine) .bubble')).toHaveText('Hello from browser A');
  await expect(A.locator('.msg.mine .seen')).toHaveText('Seen', { timeout: 8000 });
  // tap a bubble → its time
  await B.click('.msg:not(.mine) .bubble');
  await expect(B.locator('.msg:not(.mine).show-time .time')).toBeVisible();
  // a link is blocked on the server and never reaches B
  await A.fill('.composer textarea', 'visit www.example.com');
  await A.keyboard.press('Enter');
  await expect(A.locator('.msg.blocked')).toHaveCount(1);
  await expect(A.locator('.msg.blocked .meta')).toContainText("Links aren't allowed.");
  // sticker
  await B.click('.composer button[aria-label="Stickers"]');
  await B.click('.stickers button[aria-label="Dancing cat"]');
  await expect(A.locator('.msg:not(.mine) .sticker[aria-label="Dancing cat"] svg')).toBeVisible();
  // reaction (hover → React → ❤️), counted under A's bubble
  await hoverAct(B, '.msg:not(.mine)', 'React');
  await B.click('.react-bar button[aria-label="React ❤️"]');
  await expect(A.locator('.msg.mine').first().locator('.reacts span')).toHaveText('❤️');
  // reply (hover → Reply): a quoted preview above the box, then the sent message shows the quote on both sides
  await hoverAct(A, '.msg:not(.mine)', 'Reply');
  await expect(A.locator('.reply-bar')).toBeVisible();
  await expect(A.locator('.reply-bar .rq-n')).toHaveText('Replying to Stranger');
  await A.fill('.composer textarea', 'nice sticker');
  await A.keyboard.press('Enter');
  await expect(A.locator('.reply-bar')).toBeHidden();
  await expect(B.locator('.msg:not(.mine) .quote').last()).toContainText('Replying to You');
  await expect(B.locator('.msg:not(.mine) .bubble').last()).toHaveText('nice sticker');
  // icebreaker fills the box
  await A.click('.composer button[aria-label="Icebreaker"]');
  expect((await A.inputValue('.composer textarea')).length).toBeGreaterThan(10);
  await A.fill('.composer textarea', '');
  // typing: dots in the list + "Typing…" in the header
  await B.type('.composer textarea', 'typing');
  await expect(A.locator('.typing-row .dots')).toBeVisible();
  await expect(A.locator('.chat-bar .status')).toHaveText('Typing…');
  // Next pill: asks the first time only, then the other side hears "Stranger left" (no "Talk again" after a skip)
  await A.click('.composer .next');
  await A.getByRole('dialog').getByRole('button', { name: 'Next' }).click();
  await expect(B.locator('.sys').last()).toContainText('Stranger left the chat.');
  await expect(B.locator('.chat-bar .status')).toHaveText('Stranger left');
  await expect(B.locator('.ended button:has-text("Find new stranger")')).toBeVisible();
  await expect(B.locator('.ended button:has-text("Talk again")')).toHaveCount(0);
  expect(await B.locator('.ended').innerText()).not.toContain('null');
  expect(await A.evaluate(() => JSON.parse(localStorage.getItem('stranger_next_ok') || 'false'))).toBe(true);
  // no horizontal scroll on the phone-sized browser
  expect(await B.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await B.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', 'stranger-chat-mobile.png') });
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});

test('end chat → both see "How was this chat?" + "Talk again"; both tap → a new chat with the same person', async ({ browser }) => {
  const { ca, cb, A, B } = await matchPair(browser);
  const errors = [...errorsOf(A), ...errorsOf(B)];
  for (const p of [A, B]) { await p.goto(ORIGIN + '/'); await p.click('#startBtn'); }
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 15000 });
  await expect(B.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 15000 });
  // ⋮ → Save chat
  await A.click('.chat-bar button[aria-label="More"]');
  await expect(A.locator('.pop button')).toHaveText(['🤝Add friend', '⚑Report', '⛔Block', '💾Save chat (72 h, this device)']);
  await A.click('.pop button:has-text("Save chat")');
  await expect(A.locator('.toast').last()).toHaveText('Saved on this device for 72 hours.');
  await A.fill('.composer textarea', 'bye for now'); await A.keyboard.press('Enter');
  await expect(B.locator('.msg:not(.mine) .bubble')).toHaveText('bye for now');
  // ← ends the chat (confirm) but stays on it
  await A.click('.chat-bar button[aria-label="Leave"]');
  await A.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();
  await expect(A.locator('.ended .rate')).toContainText('How was this chat?');
  await expect(B.locator('.ended .rate')).toContainText('How was this chat?', { timeout: 8000 });
  // rating
  const rated = A.waitForRequest((r) => r.url().includes('/api/rate'));
  await A.click('.ended .rate button[aria-label="👍"]');
  expect(JSON.parse((await rated).postData() || '{}')).toMatchObject({ up: true, age: 18 });
  await expect(A.locator('.ended .rate')).toContainText('Thanks');
  // Talk again: both tap within 60 s → matched again
  await A.click('.ended button:has-text("Talk again")');
  await expect(A.locator('.ended button:has-text("Waiting for the stranger")')).toBeVisible();
  await B.bringToFront();
  await B.click('.ended button:has-text("Talk again")');
  await expect(B.locator('.sys').first()).toHaveText('You are talking again. Say hi!', { timeout: 10000 });
  await A.bringToFront();
  await expect(A.locator('.sys').first()).toHaveText('You are talking again. Say hi!', { timeout: 10000 });
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});

test('both tap "Add friend" (⋮ menu) → friends; friend chat relayed and kept on the device', async ({ browser }) => {
  const ca = await browser.newContext(), cb = await browser.newContext();
  await setup(ca, DEV.a, { rulesAccepted: true }); await setup(cb, DEV.b, { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  for (const p of [A, B]) { await p.goto(ORIGIN + '/'); await p.click('#startBtn'); }
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 15000 });
  await expect(B.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 15000 });
  await A.click('.chat-bar button[aria-label="More"]');
  await A.click('.pop button:has-text("Add friend")');
  await expect(B.locator('.sys').last()).toContainText('wants to be friends');
  await B.click('.banner button:has-text("Add friend")');
  await expect(A.locator('.sys').last()).toHaveText('You are now friends');
  await expect(B.locator('.sys').last()).toHaveText('You are now friends');
  // to Friends (confirm leaving the live chat)
  // (each page is brought to the front before it is used: a page in the background doesn't paint)
  await A.bringToFront();
  await A.click('.tabs button:has-text("Friends")');
  await A.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
  await B.bringToFront();
  await expect(B.locator('.sys').last()).toContainText('Stranger left the chat.');   // A left, so B's chat has ended…
  await B.click('.tabs button:has-text("Friends")');                                  // …and B leaves without a confirm
  await expect(B.locator('.modal:visible')).toHaveCount(0);
  await A.bringToFront();
  await A.locator('.list .item').first().click();
  await A.fill('.composer textarea', 'hi friend');
  await A.keyboard.press('Enter');
  await B.bringToFront();
  await B.locator('.list .item').first().click();
  await expect(B.locator('.msg:not(.mine) .bubble')).toHaveText('hi friend', { timeout: 10000 });
  // reply in a friend chat
  await hoverAct(B, '.msg:not(.mine)', 'Reply');
  await B.fill('.composer textarea', 'hello back'); await B.keyboard.press('Enter');
  await A.bringToFront();
  await expect(A.locator('.msg:not(.mine) .quote')).toContainText('Replying to You', { timeout: 10000 });
  const stored = await B.evaluate(() => new Promise((res) => { const r = indexedDB.open('stranger'); r.onsuccess = () => { const g = r.result.transaction('friendmsgs').objectStore('friendmsgs').getAll(); g.onsuccess = () => res(g.result.map((m: any) => m.text)); }; }));
  expect(stored).toContain('hi friend');
  await ca.close(); await cb.close();
});

test('rooms: join a topic room and see messages with nicknames; "full" is shown honestly', async ({ browser }) => {
  const ctx = await browser.newContext();
  await setup(ctx, DEV.c, { rulesAccepted: true });
  const page = await ctx.newPage();
  await page.goto(ORIGIN + '/');
  await page.click('.cta button:has-text("Join a group chat")');
  await page.click('.list .item:has-text("Study")');
  await expect(page.locator('.chat-bar b')).toHaveText('Study group');
  await page.fill('.composer textarea', 'anyone revising?');
  await page.keyboard.press('Enter');
  await expect(page.locator('.msg.mine .bubble')).toHaveText('anyone revising?');
  await ctx.close();
  const full = await browser.newContext();
  await setup(full, DEV.c, { rulesAccepted: true, config: { proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, online: 0, rooms: [], roomsOpen: false, full: true } });
  const p2 = await full.newPage();
  await p2.goto(ORIGIN + '/');
  await expect(p2.locator('#onlineText')).toHaveText('Stranger is full right now — try again in a few minutes.', { timeout: 8000 });
  await full.close();
});

test('?start=1 from parafree.app: landing skipped, 18+ start screen at once, app preloaded, region carried', async ({ browser }) => {
  const ctx = await browser.newContext();
  await setup(ctx, DEV.c);
  const page = await ctx.newPage();
  await page.goto(ORIGIN + '/?start=1&region=bd');
  await expect(page.locator('#rules')).toBeVisible();                          // the start screen, straight away
  expect(await page.locator('main').isVisible()).toBe(false);                  // no landing content behind it
  await expect(page.locator('a.back-pf')).toHaveAttribute('href', 'https://parafree.app/');
  expect(await page.locator('link[rel=modulepreload][href="js/app.js"]').count()).toBe(1);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('stranger_settings') || '{}').region)).toBe('bd');
  expect(page.url()).toBe(ORIGIN + '/');                                       // the query is cleaned up
  await page.check('#agree');
  await page.click('#agreeBtn');
  await expect(page.locator('.waiting')).toBeVisible({ timeout: 8000 });        // searching for a stranger
  await ctx.close();
  // ?start=rooms → the rooms list; dismissing the rules shows the normal landing page again
  const c2 = await browser.newContext();
  await setup(c2, DEV.c);
  const p2 = await c2.newPage();
  await p2.goto(ORIGIN + '/?start=rooms');
  await expect(p2.locator('#rules')).toBeVisible();
  await p2.keyboard.press('Escape');
  await expect(p2.locator('main')).toBeVisible();
  await c2.close();
});

test('room via ?start=rooms: box focused and typing anywhere goes into it; another tab writing storage keeps the room; leaving shows the landing page', async ({ browser }) => {
  const ctx = await browser.newContext();
  await setup(ctx, DEV.a, { rulesAccepted: true });
  const A = await ctx.newPage();
  const errors = errorsOf(A);
  await A.goto(ORIGIN + '/?start=rooms');
  await A.click('.list .item:has-text("Tech")');
  await expect(A.locator('.chat-bar b')).toHaveText('Tech group');
  const box = A.locator('.composer textarea');
  await expect(box).toBeEnabled();
  await expect(box).toBeFocused();
  // focus elsewhere (a message list click), then just type: the keys land in the box, nothing navigates
  await A.locator('.msgs').click();
  await A.keyboard.type('hello room');
  await expect(box).toHaveValue('hello room');
  await A.keyboard.press('Enter');
  await expect(A.locator('.msg.mine .bubble').last()).toHaveText('hello room');
  // another tab of the same browser changes language, settings and even clears storage
  const B = await ctx.newPage();
  await B.goto(ORIGIN + '/');
  await B.click('#langBtn');
  await B.evaluate(() => { localStorage.setItem('stranger_settings', JSON.stringify({ theme: 'dark' })); localStorage.clear(); });
  await A.bringToFront();
  await A.waitForTimeout(500);
  await expect(A.locator('#app')).toBeVisible();
  await expect(A.locator('.chat-bar b')).toHaveText('Tech group');
  await expect(box).toBeEnabled();
  await box.fill('still here');
  await A.keyboard.press('Enter');
  await expect(A.locator('.msg.mine .bubble').last()).toHaveText('still here');
  await expect(A).toHaveURL(ORIGIN + '/');
  // leave the room, then the app: the landing page is back (not an empty page)
  await A.locator('.app-bar .icon-btn').first().click();
  await A.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
  await A.locator('.app-bar a.icon-btn').first().click();
  await expect(A.locator('#app')).toBeHidden();
  await expect(A.locator('h1')).toBeVisible();
  await expect(A.locator('main')).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});

test('Group Chat: /group-chat opens it straight away; tab, title and topics say "Group Chat" (English + Bangla)', async ({ browser }) => {
  const ctx = await browser.newContext();
  await setup(ctx, DEV.c, { rulesAccepted: true });
  const page = await ctx.newPage();
  const errors = errorsOf(page);
  await page.goto(ORIGIN + '/group-chat');
  await expect(page.locator('.app-bar b').first()).toHaveText('Group Chats', { timeout: 8000 });
  await expect(page.locator('.tabs button[aria-current="page"]')).toContainText('Group Chat');
  await expect(page.locator('.list .item').first()).toContainText('Everyone group');
  await expect(page.locator('.list .item:has-text("Study group")')).toHaveCount(1);
  expect(await page.locator('#app').innerText()).not.toMatch(/Rooms?/);
  await page.evaluate(() => localStorage.setItem('stranger_lang', 'bn'));
  await page.goto(ORIGIN + '/group-chat');
  await expect(page.locator('.tabs button[aria-current="page"]')).toContainText('গ্রুপ চ্যাট', { timeout: 8000 });
  await expect(page.locator('.list .item').first()).toContainText('সবার গ্রুপ');
  expect(await page.locator('#app').innerText()).not.toContain('রুম');
  expect(errors).toEqual([]);
  await ctx.close();
});
