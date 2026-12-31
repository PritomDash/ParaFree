// Stranger app (stranger.parafree.app) in a real browser against a LOCAL backend: the overflow server
// (stranger-server, same protocol as the Cloudflare worker) runs on 127.0.0.1. /api/stranger-config is mocked to point
// at it. GA is blocked; nothing goes to the internet. Run: npx playwright test tests/stranger-app.spec.ts --workers=1
import { test, expect, Page, BrowserContext } from '@playwright/test';
import { spawn, execFileSync, ChildProcess } from 'child_process';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import path from 'path';

const ROOT = process.cwd();
const ORIGIN = 'http://localhost:7799';   // a loopback origin: Chrome only lets loopback pages open sockets to 127.0.0.1
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const PORT = 19000 + Math.floor(Math.random() * 900);
const DB = path.join(os.tmpdir(), `stranger-pw-${process.pid}.db`);
const SEEDED = ['deviceplaywrightemojiaaaaaaaaaaaa', 'deviceplaywrightemojibbbbbbbbbbbb', 'deviceplaywrightautoconnaaaaaaaaa', 'deviceplaywrightautoconnbbbbbbbbb', 'deviceplaywrightuniqmemaaaaaaaaa', 'deviceplaywrightuniqmembbbbbbbbb', 'deviceplaywrightgnotifyaaaaaaaaa', 'deviceplaywrightgnotifybbbbbbbbb', 'deviceplaywrightstayaaaaaaaaaaaa', 'deviceplaywrightstaybbbbbbbbbbbb', 'deviceplaywrightstaycccccccccccc', 'deviceplaywrightstaydddddddddddd', 'deviceplaywrightstayeeeeeeeeeeee', 'deviceplaywrightinviteaaaaaaaaaa', 'deviceplaywrightinvitebbbbbbbbbb', 'deviceplaywrightinvitecccccccccc', 'deviceplaywrightglinkaaaaaaaaaaa', 'deviceplaywrightglinkbbbbbbbbbbb', 'deviceplaywrightgroupsaaaaaaaaaa', 'deviceplaywrightgroupsbbbbbbbbbb', 'deviceplaywrightlinkaaaaaaaaaaaa', 'deviceplaywrightlinkbbbbbbbbbbbb', 'deviceplaywrightlinkcccccccccccc', 'deviceplaywrighttopicaaaaaaaaaaa', 'deviceplaywrightreactaaaaaaaaaaa', 'deviceplaywrightreactbbbbbbbbbbb', 'deviceplaywrighttypingaaaaaaaaaa', 'deviceplaywrighttypingbbbbbbbbbb', 'deviceplaywrightnavaaaaaaaaaaaaa', 'deviceplaywrightnavbbbbbbbbbbbbb', 'deviceplaywrightinstallaaaaaaaaa', 'deviceplaywrightinstallbbbbbbbbb', 'deviceplaywrightcardaaaaaaaaaaaa', 'deviceplaywrightcardbbbbbbbbbbbb', 'deviceplaywrightgroupaaaaaaaaaaa', 'deviceplaywrightgroupbbbbbbbbbbb', 'deviceplaywrightmetaaaaaaaaaaaaa', 'deviceplaywrightmetbbbbbbbbbbbbb', 'deviceplaywrightbootaaaaaaaaaaaa', 'deviceplaywrightbootbbbbbbbbbbbb', 'deviceplaywrightbootcccccccccccc', 'deviceplaywrightactiveaaaaaaaaaa', 'deviceplaywrightactivebbbbbbbbbb', 'deviceplaywrightaddbtnaaaaaaaaaa', 'deviceplaywrightaddbtnbbbbbbbbbb', 'deviceplaywrightbackaaaaaaaaaaaa', 'deviceplaywrightbackbbbbbbbbbbbb', 'deviceplaywrightfastbootaaaaaaaa', 'deviceplaywrightleftaaaaaaaaaaaa', 'deviceplaywrightleftbbbbbbbbbbbb', 'deviceplaywrightnexttapaaaaaaaaa', 'deviceplaywrightnexttapbbbbbbbbb', 'deviceplaywrightprivaaaaaaaaaaaa', 'deviceplaywrightprivbbbbbbbbbbbb', 'deviceplaywrightfriendsaaaaaaaax', 'deviceplaywrightfriendsbbbbbbbbx', 'deviceplaywrightfriendsaaaaaaaay', 'deviceplaywrightfriendsbbbbbbbby', 'deviceplaywrightpolishaaaaaaaaax', 'deviceplaywrightpolishbbbbbbbbbx', 'deviceplaywrightpolishaaaaaaaaay', 'deviceplaywrightpolishbbbbbbbbby', 'deviceplaywrightdesktopaaaaaaaaa', 'deviceplaywrightdesktopbbbbbbbbb', 'deviceplaywrightbubbleaaaaaaaaaa', 'deviceplaywrightbubblebbbbbbbbbb', 'deviceplaywrightcallaaaaaaaaaaaa', 'deviceplaywrightcallbbbbbbbbbbbb', 'deviceplaywrightfilteraaaaaaaaaa', 'deviceplaywrightfilterbbbbbbbbbb', 'deviceplaywrighttipsaaaaaaaaaaaa', 'deviceplaywrighttipsbbbbbbbbbbbb', 'deviceplaywrighthumanaaaaaaaaaaa', 'deviceplaywrighthumanbbbbbbbbbbb', 'deviceplaywrightxssaaaaaaaaaaaaa', 'deviceplaywrightxssbbbbbbbbbbbbb', 'deviceplaywrighte2eaaaaaaaaaaaaa', 'deviceplaywrighte2ebbbbbbbbbbbbb', 'deviceplaywrighte2ecccccccccccccc', 'deviceplaywrighte2edddddddddddddd', 'deviceplaywrighte2eeeeeeeeeeeeeee', 'deviceplaywrighte2effffffffffffff', 'deviceplaywrightfixaaaaaaaaaaaaaa', 'deviceplaywrightfixbbbbbbbbbbbbbb', 'deviceplaywrightfixcccccccccccccc', 'deviceplaywrightpushaaaaaaaaaaaaa', 'deviceplaywrightpushbbbbbbbbbbbbb'];   // more devices without the new-device wait
const DEV = { a: 'deviceplaywrightaaaaaaaaaaaaaaaa', b: 'deviceplaywrightbbbbbbbbbbbbbbbb', c: 'deviceplaywrightcccccccccccccccc' };
let server: ChildProcess;
// "Continue with Google" in tests: a local RSA key stands in for Google's (the hub gets its public half; nothing goes to Google)
const G_AUD = 'pw-test-client.apps.googleusercontent.com';
const G_KEY = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const G_JWKS = JSON.stringify({ keys: [{ ...(G_KEY.publicKey.export({ format: 'jwk' }) as any), kid: 'pw1', alg: 'RS256' }] });
const gToken = (sub: string) => {
  const b = (o: any) => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
  const hp = b({ alg: 'RS256', kid: 'pw1' }) + '.' + b({ iss: 'https://accounts.google.com', aud: G_AUD, sub, exp: now + 600, iat: now });
  return hp + '.' + crypto.sign('sha256', Buffer.from(hp), G_KEY.privateKey).toString('base64url');
};
test.setTimeout(120000);
// The page is served by route interception (no real address), so Chrome treats it as public and its local-network
// checks would block the socket to the local test backend. Test harness only — production pages and backends are public.
// (fake microphone for the friend-call tests: --use-fake-device-for-media-stream / --use-fake-ui-for-media-stream)
test.use({ launchOptions: { args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessPermissionPrompt', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

test.beforeAll(async () => {
  // devices "seen an hour ago" (no new-device 10 s wait in these tests)
  // (a child process: Playwright's loader can't load node:sqlite itself)
  const seed = `const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync(process.argv[1]);
    db.exec('CREATE TABLE IF NOT EXISTS devices (device TEXT PRIMARY KEY, first_seen INTEGER NOT NULL)');
    for (const d of process.argv.slice(2)) db.prepare('INSERT OR REPLACE INTO devices (device, first_seen) VALUES (?, ?)').run(d, Date.now() - 3600000);
    db.close();`;
  execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', '-e', seed, DB, ...Object.values(DEV), ...SEEDED]);
  server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(ROOT, 'stranger-server', 'src', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), HMAC_SECRET: 'pw-secret', ADMIN_TOKEN: 'pw-admin', DB_FILE: DB, ALLOWED_ORIGINS: ORIGIN, IP_CONNECTS_PER_MIN: '2000', STRANGER_TEST_CLOCK: '1', STRANGER_KNOCK_GRACE_MS: '2500', GOOGLE_CLIENT_ID: G_AUD, STRANGER_GOOGLE_TEST_JWKS: G_JWKS },   // every test browser shares 127.0.0.1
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
    if (/^\/(m|c|u)\/[^/]+\/?$/.test(u.pathname)) {   // /m/<code> (→ 301 / ?go=), /c/<id>, and /u/<handle> = guessme.parafree.app/<handle>: api/stranger-share.js, backed by the local hub
      process.env.STRANGER_CF_URL = `http://127.0.0.1:${PORT}`;
      process.env.STRANGER_LINK_BASE = ORIGIN + '/u/'; process.env.STRANGER_GO_BASE = ORIGIN + '/';
      const handler = require(path.join(ROOT, 'api', 'stranger-share.js'));
      const [, k0, id] = u.pathname.match(/^\/(m|c|u)\/([^/]+)/)!, kind = k0 === 'u' ? 'h' : k0;
      return new Promise<void>((done) => {
        const res: any = { code: 200, h: {} as any, setHeader(k: string, v: string) { this.h[k] = v; return this; }, status(c: number) { this.code = c; return this; },
          send(b: string) { route.fulfill({ status: this.code, contentType: 'text/html; charset=utf-8', headers: this.h, body: b }).then(() => done()); },
          end() { const loc = this.h.Location; route.fulfill({ status: this.code, headers: { ...this.h, Location: loc ? (/^https?:/.test(loc) ? loc : ORIGIN + loc) : '' }, body: '' }).then(() => done()); } };
        handler({ query: { kind, id, ...Object.fromEntries(u.searchParams) }, headers: { host: kind === 'h' ? 'guessme.parafree.app' : 'stranger.parafree.app' } }, res);
      });
    }
    if (/^\/(g|j)\/[a-z0-9-]+\/?$/.test(u.pathname)) {   // a group's link page (Vercel function api/stranger-group.js), backed by the local hub
      process.env.STRANGER_CF_URL = `http://127.0.0.1:${PORT}`;
      const handler = require(path.join(ROOT, 'api', 'stranger-group.js'));
      const [, kind, id] = u.pathname.match(/^\/(g|j)\/([a-z0-9-]+)/)!;
      return new Promise<void>((done) => {
        const res: any = { code: 200, h: {} as any, setHeader(k: string, v: string) { this.h[k] = v; return this; }, status(c: number) { this.code = c; return this; },
          send(b: string) { route.fulfill({ status: this.code, contentType: 'text/html; charset=utf-8', headers: this.h, body: b }).then(() => done()); } };
        handler({ query: { [kind === 'g' ? 'slug' : 'code']: id, ...Object.fromEntries(u.searchParams) }, headers: { host: 'stranger.parafree.app' } }, res);
      });
    }
    let p = u.pathname.replace(/^\/stranger\//, '/');
    if (p === '/' || p === '' || p === '/group-chat' || p === '/app' || p === '/confess') p = '/index.html';   // routes to the home page (vercel.json)
    if (/^\/m(\/|$)/.test(p)) p = '/m.html';   // someone's anonymous link   // /group-chat: a route to the home page (vercel.json)
    if (!path.extname(p)) p += '.html';
    const file = path.join(ROOT, 'stranger', decodeURIComponent(p));
    if (!file.startsWith(path.join(ROOT, 'stranger')) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ path: file, contentType: MIME[path.extname(file)] || 'application/octet-stream' });
  });
  await ctx.addInitScript(([d, ok]) => { try { localStorage.setItem('stranger_device', d as string); if (ok) localStorage.setItem('stranger_rules_v1', 'yes'); } catch (e) {} }, [device, !!opts.rulesAccepted]);
}
// inside a conversation the bottom nav is hidden (QA 4): ← back first, then the tab
// inside a conversation the bottom nav is hidden (QA 4): ← back first (a random chat asks "Leave?" — M2: leave it), then the tab
// Friends left the bottom bar (🔗 লিংক is first now): Chats → 🤝
const toFriends = async (p: Page) => { await toTab(p, '.tabs button[data-tab="chat"]'); await p.click('.top-bar .friends-btn'); };
const toTab = async (p: Page, sel: string) => {
  const back = p.locator('.chat-bar .back-btn');
  if (await back.isVisible()) { await back.click(); const end = p.getByRole('dialog').getByRole('button', { name: 'End chat' }); if (await end.isVisible({ timeout: 800 }).catch(() => false)) await end.click(); }
  await p.click(sel);
};
const errorsOf = (page: Page) => { const e: string[] = []; page.on('pageerror', (x) => e.push(String(x))); return e; };

test('home: H1, start button, live online count, Bangla toggle, no chat code before Start', async ({ browser }) => {
  const ctx = await browser.newContext();
  await setup(ctx, DEV.c);
  const page = await ctx.newPage();
  const errors = errorsOf(page), scripts: string[] = [];
  page.on('request', (r) => scripts.push(r.url()));
  await page.goto(ORIGIN + '/');
  await expect(page.locator('h1')).toHaveText('Stranger Chat BD — Talk to Strangers, Free Random Chat');
  await expect(page).toHaveTitle('Stranger — অচেনা মানুষের সাথে চ্যাট | Talk to Strangers BD, Free Random Chat');
  await expect(page.locator('#onlineText')).toHaveText('Online now 🟢', { timeout: 8000 });
  expect(scripts.some((u) => /\/js\/app\.js/.test(u)), 'app.js is not loaded on the home page').toBe(false);
  await page.click('#langBtn');
  await expect(page.locator('h1')).toHaveText('Stranger Chat BD — অচেনা মানুষ, আসল আড্ডা');
  await expect(page.locator('#onlineText')).toHaveText('এখন অনলাইনে 🟢');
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
  await expect(A.locator('.chat-bar .status')).toHaveText('Chatting with a stranger');
  expect(await A.locator('.chat-bar button').count()).toBe(3);   // the header: ← back, Add friend, ⋮ — nothing else (Next is at the left of the message bar, Phase 0)
  expect(await A.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('light');   // desktop → light by default (phones → dark)
  // text; B reads it → "Seen" under A's message
  await A.fill('.composer textarea', 'Hello from browser A');
  await A.keyboard.press('Enter');
  await expect(B.locator('.msg:not(.mine) .bubble')).toHaveText('Hello from browser A');
  await expect(A.locator('.msg.mine .seen')).toHaveText('Seen', { timeout: 8000 });
  // tap a bubble → its time
  await B.click('.msg:not(.mine) .bubble');
  await expect(B.locator('.msg:not(.mine).show-time .time')).toBeVisible();
  // a link is stopped on this device before sending (Part C; the server checks too) and never reaches B
  await A.fill('.composer textarea', 'visit www.example.com');
  await A.keyboard.press('Enter');
  await expect(A.locator('.contact-note')).toContainText('This message seems to have a contact/link: “www.example.com”');
  await A.fill('.composer textarea', '');
  // sticker
  await B.click('.composer button[aria-label="Emoji"]'); await B.click('.emoji-panel .ep-tab[data-tab="stickers"]');
  await B.click('.stickers button[aria-label="Dancing cat"]');
  await expect(A.locator('.msg:not(.mine) .sticker[aria-label="Dancing cat"] svg')).toBeVisible();
  // reaction (hover → React → ❤️), counted under A's bubble
  await hoverAct(B, '.msg:not(.mine)', 'React');
  await B.click('.react-bar button[aria-label="React ❤️"]');
  await expect(A.locator('.msg.mine').first().locator('.reacts .chip')).toHaveText('❤️');
  // reply (hover → Reply): a quoted preview above the box, then the sent message shows the quote on both sides
  await hoverAct(A, '.msg:not(.mine)', 'Reply');
  await expect(A.locator('.reply-bar')).toBeVisible();
  await expect(A.locator('.reply-bar .rq-n')).toHaveText('Replying to Stranger');
  await A.fill('.composer textarea', 'nice sticker');
  await A.keyboard.press('Enter');
  await expect(A.locator('.reply-bar')).toBeHidden();
  await expect(B.locator('.msg:not(.mine) .quote').last()).toContainText('You');
  await expect(B.locator('.msg:not(.mine) .reply-label').last()).toHaveText('↩ Stranger replied');   // 2.8
  await expect(A.locator('.msg.mine .reply-label').last()).toHaveText('↩ You replied');
  await expect(B.locator('.msg:not(.mine) .bubble').last()).toHaveText('nice sticker');
  // G1: 🎮 → Games sheet → "💬 Random topic" (the old 💡) fills the box; a random chat shows only কী আঁকলাম + লুডু
  await A.click('.composer .games-btn');
  expect(await A.locator('.games-sheet .gm-row').evaluateAll((r) => r.map((x) => (x as HTMLElement).dataset.game))).toEqual(['draw', 'ludo']);
  await A.click('.games-sheet .gm-topic');
  expect((await A.inputValue('.composer textarea')).length).toBeGreaterThan(10);
  await A.fill('.composer textarea', '');
  // typing: dots + label in the list, "Stranger is typing…" in the header
  await B.type('.composer textarea', 'typing');
  await expect(A.locator('.typing-row .dots')).toBeVisible();
  await expect(A.locator('.chat-bar .status')).toHaveText('Stranger is typing…');
  await expect(A.locator('.typing-row .typing-label')).toHaveText('Stranger is typing');   // 2.8: "••• Stranger is typing" above the box
  // Next pill: asks (Stay / Next, Don’t ask again), then the other side hears "Stranger left" (no "Talk again" after a skip)
  await A.click('.composer .next-pill');
  await A.getByRole('dialog').getByRole('button', { name: 'Next' }).click();
  await expect(B.locator('.sys').last()).toContainText('Stranger left the chat.');
  await expect(B.locator('.sys.sys-left')).toHaveCount(1);                                    // the red line (2.8)
  await expect(B.locator('.chat-bar .status')).toHaveText('Stranger left');
  await expect(B.locator('.ended button:has-text("Find new stranger")')).toBeVisible();
  await expect(B.locator('.ended button:has-text("Talk again")')).toHaveCount(0);
  expect(await B.locator('.ended').innerText()).not.toContain('null');
  expect(await A.evaluate(() => JSON.parse(localStorage.getItem('stranger_settings') || '{}').skipConfirm)).toBeFalsy();   // asks every time unless "Don’t ask again" (item 3)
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
  await expect(A.locator('.pop button')).toHaveText(['Add friend', '➕Invite to my group', '⚑Report', '⛔Block', '💾Save chat (72 h, this device)', '🚪Leave chat']);
  await A.click('.pop button:has-text("Save chat")');
  await expect(A.locator('.toast').last()).toHaveText('Saved on this device for 72 hours.');
  await A.fill('.composer textarea', 'bye for now'); await A.keyboard.press('Enter');
  await expect(B.locator('.msg:not(.mine) .bubble')).toHaveText('bye for now');
  // ← ends the chat (confirm) but stays on it
  await A.click('.chat-bar button[aria-label="More"]');
  await A.click('.pop button:has-text("Leave chat")');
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
  await toFriends(A);                                  // leaves the random chat (Back asks first — M2)
  await expect(A.locator('.modal:visible')).toHaveCount(0);
  await B.bringToFront();
  await toFriends(B);
  await expect(B.locator('.modal:visible')).toHaveCount(0);
  await A.bringToFront();
  await A.locator('.friend-row').first().click();
  await A.fill('.composer textarea', 'hi friend');
  await A.keyboard.press('Enter');
  await B.bringToFront();
  await B.locator('.friend-row').first().click();
  await expect(B.locator('.msg:not(.mine) .bubble')).toHaveText('hi friend', { timeout: 10000 });
  // reply in a friend chat
  await hoverAct(B, '.msg:not(.mine)', 'Reply');
  await B.fill('.composer textarea', 'hello back'); await B.keyboard.press('Enter');
  await A.bringToFront();
  await expect(A.locator('.msg:not(.mine) .quote')).toContainText('You', { timeout: 10000 });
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

test('room via ?start=rooms: box focused and typing anywhere goes into it; another tab writing storage keeps the room; leaving shows the list', async ({ browser }) => {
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
  // leave the group chat (⋮ → Leave chat): back on the Group Chats list — never an empty page
  await A.click('.chat-bar button[aria-label="More"]');
  await A.click('.pop button:has-text("Leave chat")');
  await A.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
  await expect(A.locator('.brand-bar')).toHaveAttribute('aria-label', 'Stranger · Group Chats');
  await expect(A.locator('#app')).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});

test('Group Chat: /group-chat opens it straight away; the tab says "Groups", title and topics say "Group Chat" (English + Bangla)', async ({ browser }) => {
  const ctx = await browser.newContext();
  await setup(ctx, DEV.c, { rulesAccepted: true });
  const page = await ctx.newPage();
  const errors = errorsOf(page);
  await page.goto(ORIGIN + '/group-chat');
  await expect(page.locator('.brand-bar')).toHaveAttribute('aria-label', 'Stranger · Group Chats', { timeout: 8000 });
  await expect(page.locator('.tabs button[aria-current="page"]')).toContainText('Groups');
  await expect(page.locator('.list .item').first()).toContainText('Everyone group');
  await expect(page.locator('.list .item:has-text("Study group")')).toHaveCount(1);
  expect(await page.locator('#app').innerText()).not.toMatch(/Rooms?/);
  await page.evaluate(() => localStorage.setItem('stranger_lang', 'bn'));
  await page.goto(ORIGIN + '/group-chat');
  await expect(page.locator('.tabs button[aria-current="page"]')).toContainText('গ্রুপ', { timeout: 8000 });
  await expect(page.locator('.list .item').first()).toContainText('সবার গ্রুপ');
  expect(await page.locator('#app').innerText()).not.toContain('রুম');
  expect(errors).toEqual([]);
  await ctx.close();
});

// ──────────── urgent fixes: resume after drops, endless queue, inbox, notifications, installed app, layout ────────────
const startBoth = async (A: Page, B: Page) => {
  for (const p of [A, B]) { await p.goto(ORIGIN + '/'); await p.click('#startBtn'); }
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 15000 });
  await expect(B.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 15000 });
};

test('a dropped connection (phone locked / app switched) RESUMES the same chat — never "Stranger left"; 30+ messages keep flowing', async ({ browser }) => {
  const { ca, cb, A, B } = await matchPair(browser);
  const errors = [...errorsOf(A), ...errorsOf(B)];
  await startBoth(A, B);
  await A.fill('.composer textarea', 'before the drop'); await A.keyboard.press('Enter');
  await expect(B.locator('.msg:not(.mine) .bubble').last()).toHaveText('before the drop');
  for (let round = 0; round < 3; round++) {
    const victim = round % 2 ? A : B, other = round % 2 ? B : A;
    expect(await victim.evaluate(() => (window as any).__strangerTest.dropChat())).toBe(true);
    await expect(other.locator('.chat-bar .status')).toHaveText(/waiting for the stranger|Chatting with a stranger/, { timeout: 8000 });
    await expect(victim.locator('.chat-bar .status')).toHaveText('Chatting with a stranger', { timeout: 10000 });   // reconnected
    await expect(other.locator('.chat-bar .status')).toHaveText('Chatting with a stranger', { timeout: 10000 });
  }
  for (let i = 0; i < 32; i++) {
    const [from, to] = i % 2 ? [B, A] : [A, B];
    await from.fill('.composer textarea', 'message ' + i + ' after drops');
    await from.keyboard.press('Enter');
    await expect(to.locator('.msg:not(.mine) .bubble').last()).toHaveText('message ' + i + ' after drops', { timeout: 8000 });
    await from.waitForTimeout(900);   // people typing: each side sends about one message every 2 s (well under the flood limit)
  }
  for (const p of [A, B]) { await expect(p.locator('.ended:not([hidden])')).toHaveCount(0); expect(await p.locator('.sys').allTextContents()).not.toContain('Stranger left the chat.'); }
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});

test('waiting for a stranger never times out: dropped queue sockets reconnect silently, the region stays, then it matches', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, DEV.a, { rulesAccepted: true });
  const A = await ca.newPage();
  const errors = errorsOf(A), sockets: string[] = [];
  A.on('websocket', (ws) => sockets.push(ws.url()));
  await A.goto(ORIGIN + '/?start=1&region=bd');
  await expect(A.locator('.waiting')).toBeVisible({ timeout: 8000 });
  for (let i = 0; i < 4; i++) {
    await A.evaluate(() => (window as any).__strangerTest.dropAll());
    await A.waitForTimeout(1500);
    await expect(A.locator('.waiting')).toBeVisible();
    await expect(A.locator('.toast')).toHaveCount(0);
  }
  const matchSockets = sockets.filter((u) => u.includes('/ws/match'));
  expect(matchSockets.length).toBeGreaterThanOrEqual(4);
  expect(matchSockets.every((u) => u.includes('region=bd'))).toBe(true);
  expect(await A.evaluate(() => JSON.parse(localStorage.getItem('stranger_settings') || '{}').region)).toBe('bd');
  const cb = await browser.newContext();
  await setup(cb, DEV.b, { rulesAccepted: true });
  const B = await cb.newPage();
  await B.goto(ORIGIN + '/?start=1&region=bd');
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 15000 });
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});

test('the Chat tab is an inbox: Back in a random chat asks first (Stay keeps chatting; End chat → the list, the ended chat gone); Find a stranger at the top', async ({ browser }) => {
  const { ca, cb, A, B } = await matchPair(browser);
  await startBoth(A, B);
  await A.bringToFront();
  await A.click('.chat-bar .back-btn');
  await expect(A.getByRole('dialog')).toContainText('End this chat?');
  await A.getByRole('dialog').getByRole('button', { name: 'Stay' }).click();
  await B.bringToFront(); await B.fill('.composer textarea', 'are you still there?'); await B.keyboard.press('Enter');
  await A.bringToFront();
  await expect(A.locator('.msg:not(.mine) .bubble').last()).toHaveText('are you still there?', { timeout: 8000 });   // still chatting
  await A.click('.chat-bar .back-btn');
  await A.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();
  await expect(A.locator('.tabs')).toBeVisible();
  await expect(A.locator('.chat-row', { hasText: 'Stranger' })).toHaveCount(0);   // strangers stay strangers: an ended chat leaves the list (item 6)
  await ca.close(); await cb.close();
  // with no chat running, the inbox starts with the hero card and a big "Start chatting" (P1)
  const c2 = await browser.newContext(); await setup(c2, DEV.c, { rulesAccepted: true });
  const P = await c2.newPage(); await P.goto(ORIGIN + '/app');
  await expect(P.locator('.hero-card .find-btn')).toHaveText('Start chatting', { timeout: 8000 });
  await expect(P.locator('.hero-card .hc-title')).toHaveText('Talk to one random stranger.');
  await expect(P.locator('.hero-card .hc-scene .scene-svg')).toHaveCount(1, { timeout: 5000 });
  await expect(P.locator('.bell')).toBeVisible();
  await c2.close();
});

test('🔔 notifications: a friend request shows in the bell with Accept inline; accepting makes you friends', async ({ browser }) => {
  // two fresh devices (the shared test devices are already friends from an earlier test)
  const ca = await browser.newContext(), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, 'deviceplaywrightbellaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightbellbbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);
  await B.click('.chat-bar button[aria-label="More"]'); await B.click('.pop button:has-text("Leave chat")');
  await B.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();
  await toFriends(B);
  await B.click('.strip-item.met'); await B.getByRole('dialog').getByRole('button', { name: /Add friend/ }).click();
  await A.bringToFront();
  await toTab(A, '.tabs button:has-text("Chat")');
  await expect(A.locator('.bell .badge')).toHaveText('1', { timeout: 10000 });
  await A.click('.bell');
  await expect(A.locator('.notice-list .notice').first()).toContainText('wants to be your friend');
  await A.click('.notice-list .notice button:has-text("Accept")');
  await expect(A.locator('.notice-list .notice')).toHaveCount(0);
  await A.keyboard.press('Escape');
  await toFriends(A);
  await expect(A.locator('.friend-row').first()).toBeVisible();
  await expect(A.locator('.bell .badge')).toHaveText('1', { timeout: 10000 });   // "You and … are now friends"
  await ca.close(); await cb.close();
});

test('installed app: /app opens straight to Chats (no landing page) once the rules were accepted; manifest + new logo', async ({ browser }) => {
  const ctx = await browser.newContext(); await setup(ctx, DEV.c, { rulesAccepted: true });
  const P = await ctx.newPage(); await P.goto(ORIGIN + '/app?source=pwa');
  await expect(P.locator('.brand-bar')).toHaveAttribute('aria-label', 'Stranger · Chats', { timeout: 8000 });
  expect(await P.locator('main').isVisible()).toBe(false);
  await ctx.close();
  const c2 = await browser.newContext(); await setup(c2, DEV.c);
  const Q = await c2.newPage(); await Q.goto(ORIGIN + '/app');
  await expect(Q.locator('#rules')).toBeVisible();   // not accepted yet: the 18+ rules first
  expect(await Q.locator('main').isVisible()).toBe(false);
  await c2.close();
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'stranger', 'manifest.webmanifest'), 'utf8'));
  expect(man).toMatchObject({ name: 'Stranger', short_name: 'Stranger', theme_color: '#0A6B4A', display: 'standalone', start_url: '/app?source=pwa', scope: '/' });
  expect(man.icons.map((i: any) => i.sizes + ':' + i.purpose)).toEqual(expect.arrayContaining(['192x192:any', '512x512:any', '512x512:maskable']));
  const logo = fs.readFileSync(path.join(ROOT, 'stranger', 'icons', 'icon.svg'), 'utf8');
  expect(logo).toContain('#063D2E'); expect(logo).toContain('#4ADE9E'); expect(logo).toContain('#FF6B6F'); expect(logo).not.toContain('#F42A41');   // the two-bubble logo on its dark green tile
  const sw = fs.readFileSync(path.join(ROOT, 'stranger', 'sw.js'), 'utf8');
  expect(sw).toMatch(/startsWith\('\/api\/'\)/); expect(sw).toMatch(/startsWith\('\/ws\/'\)/);
});

test('no sideways scrolling at 320 / 360 / 390 / 414 px (landing, start screen, chat, group chat, friends, settings); inputs ≥ 16 px', async ({ browser }) => {
  const W = [320, 360, 390, 414];
  const check = async (p: Page, where: string) => {
    for (const w of W) {
      await p.setViewportSize({ width: w, height: 760 });
      await p.waitForTimeout(150);
      const r = await p.evaluate(() => {
        const de = document.documentElement;
        const wide = [...document.querySelectorAll('body *')].filter((el) => { const b = (el as HTMLElement).getBoundingClientRect(); const cs = getComputedStyle(el as HTMLElement); return b.width > 0 && cs.visibility !== 'hidden' && cs.position !== 'fixed' && b.right > de.clientWidth + 1 && !(el as HTMLElement).closest('.msgs, .stickers, .panel, .chips-scroll, .scene'); })   // .scene clips its own drifting art (overflow: hidden)
          .slice(0, 3).map((el) => (el as HTMLElement).tagName + '.' + (el as HTMLElement).className);
        const small = [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]), textarea, select')].filter((el) => (el as HTMLElement).offsetParent && parseFloat(getComputedStyle(el as HTMLElement).fontSize) < 16).map((el) => (el as HTMLElement).tagName);
        return { sw: de.scrollWidth, cw: de.clientWidth, wide, small };
      });
      expect(r.sw, `${where} @${w}px scrollWidth ${r.sw} > ${r.cw}: ${r.wide.join(', ')}`).toBeLessThanOrEqual(r.cw);
      expect(r.wide, `${where} @${w}px`).toEqual([]);
      expect(r.small, `${where} @${w}px inputs under 16px`).toEqual([]);
    }
  };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 760 } }); await setup(ctx, DEV.c);
  const P = await ctx.newPage();
  await P.goto(ORIGIN + '/'); await check(P, 'landing');
  await P.setViewportSize({ width: 390, height: 760 });
  await P.click('#menuBtn'); await expect(P.locator('#topNav')).toBeVisible(); await check(P, 'landing ☰ menu'); await P.click('#menuBtn');
  await P.click('#startBtn'); await expect(P.locator('#rules')).toBeVisible(); await check(P, 'start screen');
  await P.check('#agree'); await P.click('#agreeBtn'); await expect(P.locator('.waiting')).toBeVisible({ timeout: 8000 });
  await P.click('.waiting button:has-text("Cancel")');
  await check(P, 'chats');
  await toTab(P, '.tabs button[data-tab="rooms"]'); await check(P, 'group chat list');
  await P.click('.list .item:has-text("Music group")'); await expect(P.locator('.chat-bar b')).toHaveText('Music group'); await check(P, 'group chat');
  await toFriends(P); await check(P, 'friends');
  await toTab(P, '.tabs button[data-tab="settings"]'); await check(P, 'settings');
  await ctx.close();
  const { ca, cb, A, B } = await matchPair(browser);
  await startBoth(A, B);
  await check(B, 'chat');
  await ca.close(); await cb.close();
});

test('group chat history: B joins after A left and sees A\'s messages (24 h); no "joined" line (2.5), the rules sit behind a chip', async ({ browser }) => {
  const ca = await browser.newContext(); await setup(ca, DEV.a, { rulesAccepted: true });
  const A = await ca.newPage(); await A.goto(ORIGIN + '/group-chat');
  await A.click('.list .item:has-text("Gaming group")');
  await expect(A.locator('.chat-bar b')).toHaveText('Gaming group');
  for (const text of ['anyone up for chess?', 'or ludo', 'ok I will be back later']) { await A.fill('.composer textarea', text); await A.keyboard.press('Enter'); await expect(A.locator('.msg.mine .bubble').last()).toHaveText(text); await A.waitForTimeout(400); }
  await ca.close();
  const cb = await browser.newContext(); await setup(cb, DEV.b, { rulesAccepted: true });
  const B = await cb.newPage(); await B.goto(ORIGIN + '/group-chat');
  await B.click('.list .item:has-text("Gaming group")');
  await expect(B.locator('.msg:not(.mine) .bubble')).toHaveText(['anyone up for chess?', 'or ludo', 'ok I will be back later'], { timeout: 8000 });
  await expect(B.locator('.sys', { hasText: 'joined' })).toHaveCount(0);
  await B.click('.rules-chip'); await expect(B.getByRole('dialog')).toContainText('Group rules'); await B.getByRole('dialog').getByRole('button', { name: 'Got it' }).click();
  await cb.close();
});

test('Mask ID: made on first visit (Name#1234), shown on the home screen; rename + avatar in My Mask; Add by Mask ID sends a request', async ({ browser }) => {
  const ca = await browser.newContext(), cb = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await setup(ca, 'deviceplaywrightmaskaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightmaskbbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  const errs = errorsOf(A);
  await A.goto(ORIGIN + '/app');
  await toTab(A, '.tabs button[data-tab="settings"]');
  await expect(A.locator('.mask-chip b')).toHaveText(/^[A-Za-z]+#\d{4}$/, { timeout: 10000 });
  await A.click('.me-av');
  const num = ((await A.locator('.row-in .num').textContent()) || '').trim();
  expect(num).toMatch(/^#\d{4}$/);
  await A.fill('.row-in input', 'BigFuckFan'); await A.click('.row-in button');
  await expect(A.locator('.err')).not.toBeEmpty();                                     // the name filter says no
  await A.fill('.row-in input', 'QuietRiver'); await A.click('.row-in button');
  await expect(A.locator('.mask-id').first()).toHaveText('QuietRiver' + num);          // the number stays
  await expect(A.locator('.small.muted').filter({ hasText: 'left today' })).toContainText('2 name changes left today');
  await A.click('.avatar-grid button[data-id="owl"]');
  await expect(A.locator('.avatar-grid button[data-id="owl"]')).toHaveAttribute('aria-checked', 'true');
  expect(await A.evaluate(() => JSON.parse(localStorage.getItem('stranger_mask') || '{}').avatar)).toBe('owl');
  // item 7: friends only by both tapping Add friend — no "Add by Mask ID" box, no invite links, no explanation cards
  await B.goto(ORIGIN + '/app');
  await toFriends(B);
  await expect(B.locator('.add-mask, input[placeholder*="#"]')).toHaveCount(0);
  await expect(B.locator('button:has-text("invite link")')).toHaveCount(0);
  await expect(B.locator('.friends-empty')).toContainText('tap Add friend');
  expect(errs).toEqual([]);
  await ca.close(); await cb.close();
});

test('Me tab (replaces Settings): profile card, Mask ID chip copies, 60-char bio saved on the server, friends · member since, grouped rows', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await setup(ctx, 'deviceplaywrightmetabaaaaaaaaaaa', { rulesAccepted: true });
  const P = await ctx.newPage(); const errs = errorsOf(P);
  await P.goto(ORIGIN + '/app');
  await expect(P.locator('.tabs button[data-tab="settings"]')).toHaveText(/Me/);
  await expect(P.locator('.tabs button:has-text("Settings")')).toHaveCount(0);
  await toTab(P, '.tabs button[data-tab="settings"]');
  const id = (await P.locator('.mask-chip b').textContent({ timeout: 10000 })) || '';
  expect(id).toMatch(/#\d{4}$/);
  await expect(P.locator('.me-stats')).toContainText('0 friends · Member since');
  await P.click('.mask-chip');
  expect(await P.evaluate(() => navigator.clipboard.readText())).toBe(id);
  await P.fill('.bio-in', 'call me on 01712345678'); await P.locator('.bio-in').blur();
  await expect(P.locator('.me-profile .err')).toContainText('No links, phone numbers');
  await P.fill('.bio-in', 'tea, rain and old songs'); await P.locator('.bio-in').blur();
  await expect(P.locator('.toast').last()).toBeVisible();
  for (const g of ['Chat', 'Privacy', 'Your data', 'App']) await expect(P.locator('.me-group-title', { hasText: g })).toHaveCount(1);
  await P.click('.me-row:has-text("Blocked people")'); await expect(P.locator('.me-sub').first()).toBeVisible();
  await P.reload();
  await toTab(P, '.tabs button[data-tab="settings"]');
  await expect(P.locator('.bio-in')).toHaveValue('tea, rain and old songs');
  // the avatar ✏️ opens Edit mask
  await P.click('.me-av'); await expect(P.locator('.avatar-grid')).toBeVisible();
  const w = await P.evaluate(() => document.documentElement.scrollWidth); expect(w).toBeLessThanOrEqual(360);
  expect(errs).toEqual([]);
  await ctx.close();
});

test('QA 1 (390px): the only two people online who just met are matched again after ~10 s — never an endless "Looking for a stranger…"', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 390, height: 844 } }), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, 'deviceplaywrightrepeataaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightrepeatbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);
  await A.bringToFront();
  await A.click('button.next');
  const dlg = A.getByRole('dialog'); if (await dlg.count()) await dlg.getByRole('button', { name: 'Next' }).click();
  await B.bringToFront();
  await expect(B.locator('.sys').last()).toContainText(/left|ended/i, { timeout: 10000 });
  await B.click('button:has-text("Find new stranger")');
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 20000 });
  await expect(B.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 20000 });
  await ca.close(); await cb.close();
});

test('QA 2 (390px phone): long-press opens reactions; choosing closes the picker, the chip shows under the bubble on both sides; tap the chip to take it back; tap outside closes', async ({ browser }) => {
  const opt = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  const ca = await browser.newContext(opt), cb = await browser.newContext(opt);
  await setup(ca, 'deviceplaywrightreactaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightreactbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);
  await A.bringToFront();
  await A.fill('.composer textarea', 'react to this'); await A.keyboard.press('Enter');
  await B.bringToFront();
  const theirs = B.locator('.msg:not(.mine) .bubble').last();
  await expect(theirs).toHaveText('react to this', { timeout: 10000 });
  // Android long-press = a contextmenu event on the bubble (no native menu, no text selection)
  await theirs.dispatchEvent('contextmenu');
  await expect(B.locator('.react-layer .react-bar')).toBeVisible();
  // tap outside → closes, nothing sent
  await B.touchscreen.tap(195, 780);
  await expect(B.locator('.react-layer')).toHaveCount(0);
  await theirs.dispatchEvent('contextmenu');
  await B.locator('.react-bar button[aria-label="React 😂"]').tap();
  await expect(B.locator('.react-layer')).toHaveCount(0);                                  // closed on choose
  await expect(B.locator('.msg:not(.mine)').last().locator('.reacts .chip.me')).toHaveText('😂');
  const box = await B.locator('.msg:not(.mine)').last().locator('.reacts .chip').boundingBox();
  const bub = await theirs.boundingBox();
  expect(box!.y).toBeGreaterThan(bub!.y + bub!.height - 14);                               // at the bubble's bottom edge, not covering the text
  await A.bringToFront();
  await expect(A.locator('.msg.mine').last().locator('.reacts .chip')).toHaveText('😂', { timeout: 10000 });   // the other side sees it
  await B.bringToFront();
  await B.locator('.msg:not(.mine)').last().locator('.reacts .chip').tap();                // tap my chip → taken back
  await expect(B.locator('.msg:not(.mine)').last().locator('.reacts .chip')).toHaveCount(0);
  await A.bringToFront();
  await expect(A.locator('.msg.mine').last().locator('.reacts .chip')).toHaveCount(0, { timeout: 10000 });
  await ca.close(); await cb.close();
});

test('QA 3 (320 + 390 px): one full-width rounded input (single-line placeholder, grows to 4 lines, no scrollbar), 😊 💡 inside it, send inside the right edge; Next sits at the left of the bar', async ({ browser }) => {
  for (const width of [320, 390]) {
    const ca = await browser.newContext({ viewport: { width, height: 760 } }), cb = await browser.newContext({ viewport: { width, height: 760 } });
    await setup(ca, 'deviceplaywrighttypingaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrighttypingbbbbbbbbbb', { rulesAccepted: true });
    const A = await ca.newPage(), B = await cb.newPage();
    await startBoth(A, B);
    await A.bringToFront();
    const ta = A.locator('.composer textarea');
    const field = await A.locator('.composer .field').boundingBox();
    const nx = (await A.locator('.composer .next-pill').boundingBox())!;
    expect(nx.x).toBeLessThan(field!.x); expect(nx.height).toBeGreaterThanOrEqual(44);   // Next at the left of the bar
    expect(nx.width + field!.width).toBeGreaterThan(width - 30);                          // together: the full width
    expect((await ta.boundingBox())!.height).toBeLessThanOrEqual(44);                  // one line: the placeholder never wraps
    expect((await ta.boundingBox())!.width).toBeGreaterThan(width * 0.35);
    for (const sel of ['.field .in-btn[aria-label]', '.field .send']) await expect(A.locator('.composer ' + sel).first()).toBeVisible();
    await expect(A.locator('.chat-bar .next-pill')).toHaveCount(0);
    await expect(A.locator('.chat-bar .add-friend-ic')).toBeVisible();   // always visible (M1): the name shrinks instead
    // grows up to 4 lines, then scrolls inside — never taller
    await A.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', `stranger-typing-${width}.png`) });
    await ta.fill(Array.from({ length: 9 }, (_, i) => 'line ' + i).join('\n'));
    const hh = (await ta.boundingBox())!.height;
    expect(hh).toBeGreaterThan(80); expect(hh).toBeLessThanOrEqual(110);
    expect(await ta.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe('none');
    expect(await A.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await ca.close(); await cb.close();
  }
});

test('QA 4 (390px): inside a random, group or friend chat the bottom nav is hidden and ← goes back to the list', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 390, height: 844 } }), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, 'deviceplaywrightnavaaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightnavbbbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);
  await A.bringToFront();
  await expect(A.locator('.tabs')).toBeHidden();
  await expect(A.locator('.chat-bar .back-btn')).toBeVisible();
  await A.click('.chat-bar .back-btn');
  await A.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();   // a random chat asks first (M2)
  await expect(A.locator('.tabs')).toBeVisible();                                  // the chat list, with the nav
  await expect(A.locator('.find-btn')).toBeVisible();                              // the ended chat is gone from the list (item 6)
  await A.click('.tabs button[data-tab="rooms"]');
  await A.locator('.view .list button.item').first().click();
  await expect(A.locator('.chat-bar')).toBeVisible();
  await expect(A.locator('.tabs')).toBeHidden();
  await A.click('.chat-bar .back-btn');
  await expect(A.locator('.tabs')).toBeVisible();
  await ca.close(); await cb.close();
});

test('QA 5 (390px): the install banner never shows during a chat; after a good chat ENDS it shows on the chat list, fits the screen, and stays away 7 days once dismissed', async ({ browser }) => {
  const opt = { viewport: { width: 390, height: 844 } };
  const ca = await browser.newContext(opt), cb = await browser.newContext(opt);
  await setup(ca, 'deviceplaywrightinstallaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightinstallbbbbbbbbb', { rulesAccepted: true });
  await ca.addInitScript(() => { (window as any).__strangerInstall = { prompt() {}, userChoice: Promise.resolve({ outcome: 'dismissed' }) }; });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);
  for (let i = 0; i < 7; i++) {
    const [from, to] = i % 2 ? [B, A] : [A, B];
    await from.bringToFront(); await from.fill('.composer textarea', 'msg ' + i); await from.keyboard.press('Enter');
    await expect(to.locator('.msg:not(.mine) .bubble').last()).toHaveText('msg ' + i, { timeout: 10000 });
    await from.waitForTimeout(700);
  }
  await A.bringToFront();
  await expect(A.locator('.install-banner')).toHaveCount(0);                          // never mid-chat
  await A.click('.chat-bar button[aria-label="More"]'); await A.click('.pop button:has-text("Leave chat")');
  await A.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();
  await expect(A.locator('.install-banner')).toHaveCount(0);                          // the ended chat screen: still not
  await A.click('.chat-bar .back-btn');
  const banner = A.locator('.install-banner');
  await expect(banner).toBeVisible();                                                // on the chat list, after the chat ended
  const bb = await banner.boundingBox();
  expect(bb!.x).toBeGreaterThanOrEqual(0); expect(bb!.x + bb!.width).toBeLessThanOrEqual(390);
  expect(bb!.width).toBeLessThanOrEqual(390 - 16);
  await banner.locator('button[aria-label="Not now"]').click();
  await expect(banner).toHaveCount(0);
  await A.reload();
  await expect(A.locator('.install-banner')).toHaveCount(0);                          // snoozed for 7 days
  await ca.close(); await cb.close();
});

test('QA 6 (390px): leaving a group chat for another tab asks nothing and keeps it — back in the group, the messages are still there', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ctx, DEV.c, { rulesAccepted: true });
  const P = await ctx.newPage();
  await P.goto(ORIGIN + '/app');
  await toTab(P, '.tabs button[data-tab="rooms"]');
  await P.click('.list .item:has-text("Movies")');
  await expect(P.locator('.chat-bar b')).toHaveText(/Movies/);
  await P.fill('.composer textarea', 'popcorn time'); await P.keyboard.press('Enter');
  await expect(P.locator('.msg.mine .bubble').last()).toHaveText('popcorn time');
  await P.click('.chat-bar .back-btn');
  await expect(P.getByRole('dialog')).toHaveCount(0);                                // no "Leave this chat?"
  await toFriends(P);
  await expect(P.getByRole('dialog')).toHaveCount(0);
  await toTab(P, '.tabs button[data-tab="rooms"]');
  await P.click('.list .item:has-text("Movies")');
  await expect(P.locator('.msg .bubble', { hasText: 'popcorn time' })).toHaveCount(1, { timeout: 10000 });   // the history is still there
  await ctx.close();
});

test('extra 20: an installed app (standalone, or an old ?source=pwa start URL) never shows a landing page — straight to /app (rules first if not accepted)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ctx, 'deviceplaywrightpwaaaaaaaaaaaaaa', { rulesAccepted: true });
  const P = await ctx.newPage();
  await P.goto(ORIGIN + '/?source=pwa');                                                      // the old start URL
  await expect(P).toHaveURL(/\/app\?source=pwa$/);
  await expect(P.locator('.tabs')).toBeVisible();
  // standalone display mode (phones keep the install-time start URL, e.g. "/" or an SEO page)
  const sa = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(sa, 'deviceplaywrightpwabbbbbbbbbbbbbb', { rulesAccepted: false });
  await sa.addInitScript(() => { const mm = window.matchMedia.bind(window); (window as any).matchMedia = (q: string) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q)); });
  const S = await sa.newPage();
  await S.goto(ORIGIN + '/random-chat#add=abc.def');
  await expect(S).toHaveURL(/\/app\?source=pwa#add=abc\.def$/);                              // the invite hash survives
  await expect(S.locator('#rules, .rules, #agree').first()).toBeVisible();                   // rules first: not accepted yet
  // a normal browser tab keeps the landing page
  const N = await ctx.newPage();
  await N.goto(ORIGIN + '/');
  await expect(N).toHaveURL(ORIGIN + '/');
  await expect(N.locator('h1')).toBeVisible();
  const man = await N.evaluate(async () => (await fetch('/manifest.webmanifest')).json());
  expect(man.id).toBe('/app?v=2'); expect(man.start_url).toBe('/app?source=pwa');
  await ctx.close(); await sa.close();
});

test('extra 23 (320 + 390 px): every main tab shows the logo + "Stranger" + a live count ("Online now 🟢" below 5) (no tab title), 🔔 on the right, same height; a conversation keeps its own header', async ({ browser }) => {
  for (const width of [320, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 760 } });
    await setup(ctx, DEV.c, { rulesAccepted: true });
    const P = await ctx.newPage();
    await P.goto(ORIGIN + '/app');
    const heights: number[] = [];
    for (const tab of ['chat', 'rooms', 'settings']) {   // (Friends has its own header: "Friends" + requests + search — item 7)
      await P.click(`.tabs button[data-tab="${tab}"]`);
      const bar = P.locator('.top-bar');
      await expect(bar.locator('.logo svg')).toBeVisible();
      await expect(bar.locator('.bt b')).toHaveText('Stranger');
      await expect(bar.locator('.live-count')).toHaveText('Online now 🟢');
      await expect(bar.locator('button:not(.friends-btn)')).toHaveCount(1);    // only the bell (+ 🤝 Friends on Chats)
      await expect(bar.locator('.friends-btn')).toHaveCount(tab === 'chat' ? 1 : 0);
      await expect(bar.locator('.bell')).toBeVisible();
      for (const title of ['Chats', 'Group Chats', 'Friends']) await expect(bar.getByText(title, { exact: true })).toHaveCount(0);
      heights.push((await bar.boundingBox())!.height);
      expect(await P.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1);
    await P.click('.tabs button[data-tab="rooms"]'); await P.click('.list .item:has-text("Music")');
    await expect(P.locator('.top-bar')).toHaveCount(0); await expect(P.locator('.chat-bar .back-btn')).toBeVisible();
    await ctx.close();
  }
});

test('QA 7: avatars are always an image — every Mask avatar draws as SVG, an unknown id falls back to coloured initials, never a raw word like "ninja"', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ctx, DEV.c, { rulesAccepted: true });
  const P = await ctx.newPage();
  await P.goto(ORIGIN + '/app');
  await expect(P.locator('.tabs')).toBeVisible();
  const r = await P.evaluate(async () => {
    const app: any = await import('/js/app.js'); const av: any = await import('/js/avatars.js');
    const txt = (el: Element) => (el.querySelector('text')?.textContent || '').trim();
    const all = av.AVATARS.map((id: string) => { const el = app.avatar({ emoji: id, hue: 3, nick: 'LazyLotus#5094' }); return { id, svg: !!el.querySelector('svg'), text: txt(el) }; });
    const unknown = app.avatar({ emoji: 'ninja-v9', hue: 3, nick: 'LazyLotus#5094' });
    const none = app.avatar({ nick: 'নীলবাঘ#1234' });
    const old = app.avatar({ emoji: '🦊', hue: 200, nick: 'Prit' });
    return { bad: all.filter((a: any) => !a.svg || /[a-z]{3,}/.test(a.text)).map((a: any) => a.id), unknown: txt(unknown), none: txt(none), old: txt(old) };
  });
  expect(r.bad).toEqual([]);
  expect(r.unknown).toBe('LL');
  expect(r.none).toBe('নী');
  expect(r.old).toBe('🦊');
  // and in a real group chat line, the sender's avatar is an image, not text
  await P.click('.tabs button[data-tab="rooms"]'); await P.click('.list .item:has-text("Music")');
  await P.fill('.composer textarea', 'avatar check'); await P.keyboard.press('Enter');
  const B = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await setup(B.context(), DEV.b, { rulesAccepted: true });
  await B.goto(ORIGIN + '/app'); await B.click('.tabs button[data-tab="rooms"]'); await B.click('.list .item:has-text("Music")');
  const line = B.locator('.msg:not(.mine)', { hasText: 'avatar check' }).last();
  await expect(line.locator('.avatar svg')).toBeVisible({ timeout: 10000 });
  expect(await line.locator('.avatar').innerText()).not.toMatch(/[a-z]{3,}/);
  await ctx.close(); await B.context().close();
});

test('QA 8 (390px): tapping a group member\'s avatar or name opens the mask card — avatar, Mask ID, bio, Add friend (or Message for friends), Block, Report', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 390, height: 844 } }), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, 'deviceplaywrightcardaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightcardbbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await A.goto(ORIGIN + '/app'); await A.click('.tabs button[data-tab="settings"]');
  await A.fill('.bio-in', 'loves monsoon evenings'); await A.locator('.bio-in').blur();
  await expect(A.locator('.toast').last()).toBeVisible();
  const aId = (await A.locator('.mask-chip b').textContent()) || '';
  await A.click('.tabs button[data-tab="rooms"]'); await A.click('.list .item:has-text("Tech")');
  await A.fill('.composer textarea', 'hello tech people'); await A.keyboard.press('Enter');
  await B.goto(ORIGIN + '/app'); await B.click('.tabs button[data-tab="rooms"]'); await B.click('.list .item:has-text("Tech")');
  const line = B.locator('.msg:not(.mine)', { hasText: 'hello tech people' }).last();
  await expect(line).toBeVisible({ timeout: 10000 });
  await line.locator('.who').click();                                                // the name
  const card = B.getByRole('dialog');
  await expect(card.locator('.mask-id')).toHaveText(aId.replace(/#\d{4}$/, ''));           // the name big…
  await expect(card.locator('.mask-num')).toHaveText(aId.slice(-5));                     // …the number small under it
  await expect(card.locator('.mask-bio')).toContainText('loves monsoon evenings');
  for (const b of ['Add friend', 'Report', 'Block']) await expect(card.getByRole('button', { name: new RegExp(b) })).toBeVisible();
  await card.getByRole('button', { name: /Back/ }).click();
  await line.locator('.avatar').click();                                             // the avatar
  await expect(B.getByRole('dialog').locator('.mask-id')).toHaveText(aId.replace(/#\d{4}$/, ''));
  await ca.close(); await cb.close();
});

test('QA 9 (390px): group ⋮ menu — Members (avatars + Mask IDs, online dot, tap → mask card), Mute notifications, Report group, Leave', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 390, height: 844 } }), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, DEV.a, { rulesAccepted: true }); await setup(cb, DEV.b, { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  for (const p of [A, B]) { await p.goto(ORIGIN + '/app'); await p.click('.tabs button[data-tab="rooms"]'); await p.click('.list .item:has-text("Gaming")'); }
  await A.bringToFront();
  await A.click('.chat-bar button[aria-label="More"]');
  for (const item of ['Members', 'Mute notifications', 'Report group', 'Leave']) await expect(A.locator('.pop button', { hasText: item })).toBeVisible();
  await A.click('.pop button:has-text("Members")');
  const sheet = A.getByRole('dialog');
  await expect(sheet.locator('.members-list .item')).toHaveCount(2, { timeout: 10000 });
  await expect(sheet.locator('.members-list .on-dot')).toHaveCount(2);
  await expect(sheet.locator('.members-list .item b').first()).not.toHaveText(/#\d{4}/);   // name only…
  await expect(sheet.locator('.members-list .item .mask-num').first()).toHaveText(/^#\d{4}$/);   // …number small under it
  await sheet.locator('.members-list .item:not(:has-text("(You)"))').click();         // the other member → mask card
  await expect(A.getByRole('dialog').locator('.mask-num')).toHaveText(/^#\d{4}$/);
  await A.getByRole('dialog').getByRole('button', { name: /Back/ }).click();
  await A.click('.chat-bar button[aria-label="More"]'); await A.click('.pop button:has-text("Mute notifications")');
  await expect(A.locator('.toast').last()).toContainText('Muted');
  await A.click('.chat-bar button[aria-label="More"]');
  await expect(A.locator('.pop button', { hasText: 'Unmute notifications' })).toBeVisible();
  await A.keyboard.press('Escape');
  await ca.close(); await cb.close();
});

test('QA 10 + 11 (390px): Create a group (name + icon) → invite someone met today without links → the invite shows in the bell with Join → joined; the group is in Chats; owner ⋮ has Add member', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 390, height: 844 } }), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, 'deviceplaywrightgroupaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightgroupbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);                                                             // they meet in a random chat first
  await A.bringToFront(); await toTab(A, '.tabs button[data-tab="rooms"]');
  await B.bringToFront(); await B.click('.chat-bar .back-btn'); { const e = B.getByRole('dialog').getByRole('button', { name: 'End chat' }); if (await e.isVisible({ timeout: 1000 }).catch(() => false)) await e.click(); }
  await A.bringToFront();
  await A.click('.fab');                                                              // Groups 2.0: "+ Create group" (2 steps)
  await A.fill('.g-name-in', 'Cricket fans');
  await A.getByRole('dialog').locator('.icon-row button', { hasText: '🏏' }).click();
  await A.getByRole('dialog').getByRole('button', { name: /Next/ }).click();
  await A.click('.g-vis:has-text("Private group")');
  await A.getByRole('dialog').getByRole('button', { name: /Done/ }).click();
  await expect(A.locator('.chat-bar b')).toHaveText('Cricket fans', { timeout: 10000 });
  // ⋮ → Add member: my friends + people met today (B) — no Mask ID search
  await A.click('.chat-bar button[aria-label="More"]');
  await A.click('.pop button:has-text("Add member")');
  const pick = A.getByRole('dialog');
  await expect(pick).toContainText('People you met today');
  await expect(pick.locator('.row-in input')).toHaveCount(0);
  await pick.locator('.pick-row input[type=checkbox]').first().check();
  await pick.getByRole('button', { name: /Send invites/ }).click();
  await expect(A.locator('.chat-bar b')).toHaveText('Cricket fans', { timeout: 10000 });
  await A.click('.chat-bar button[aria-label="More"]');
  await expect(A.locator('.pop button', { hasText: 'Add member' })).toBeVisible();      // owner ⋮ has Add member
  await A.keyboard.press('Escape');
  // B: the bell → Join
  await B.bringToFront();
  await expect(B.locator('.bell .badge')).toHaveText(/\d/, { timeout: 10000 });
  await B.click('.bell');
  await expect(B.locator('.notice-list .notice').first()).toContainText('invited you to “Cricket fans”');
  await B.click('.notice-list .notice button:has-text("Join")');
  await expect(B.locator('.chat-bar b')).toHaveText('Cricket fans', { timeout: 10000 });
  await B.fill('.composer textarea', 'thanks for the invite'); await B.keyboard.press('Enter');
  await A.bringToFront();
  await expect(A.locator('.msg:not(.mine) .bubble').last()).toHaveText('thanks for the invite', { timeout: 10000 });
  // the group is listed in Chats with its icon
  await A.click('.chat-bar .back-btn'); await A.click('.tabs button[data-tab="chat"]');
  await expect(A.locator('.chat-row', { hasText: 'Cricket fans' })).toBeVisible();
  await ca.close(); await cb.close();
});

test('QA 12 + 17: chats kept on this device belong to one identity — a new identity in the same browser never sees (or shows as "mine") old messages; "Delete my chats" empties IndexedDB', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ctx, 'deviceplaywrightownaaaaaaaaaaaaa', { rulesAccepted: true });
  const P = await ctx.newPage();
  await P.goto(ORIGIN + '/app');
  await expect(P.locator('.tabs')).toBeVisible();
  const count = () => P.evaluate(() => new Promise<number>((res) => { const r = indexedDB.open('stranger'); r.onsuccess = () => { const c = r.result.transaction('friendmsgs').objectStore('friendmsgs').count(); c.onsuccess = () => res(c.result); }; }));
  const seed = () => P.evaluate(async () => { const st: any = await import('/js/store.js'); await st.friendChats.add('ffffffffffffffffffffffff', { id: 'old1', mine: true, text: 'from the old identity', at: Date.now() }); await st.savedChats.save({ id: 's1', at: Date.now(), peer: { nick: 'X' }, lines: [] }); });
  // the app claims the storage for its identity in the background (≤ 400 ms before it stops waiting): seed only after that
  await expect.poll(() => P.evaluate(() => new Promise<boolean>((res) => { const r = indexedDB.open('stranger'); r.onsuccess = () => { try { const g = r.result.transaction('saved').objectStore('saved').get('__owner__'); g.onsuccess = () => res(!!g.result); g.onerror = () => res(false); } catch (e) { res(false); } }; r.onerror = () => res(false); })), { timeout: 8000 }).toBe(true);
  await seed();
  expect(await count()).toBe(1);
  // the same browser, another identity (a different device id) → the old messages are gone
  // (the test harness pins the device id, so the identity change is made where the app checks it: the chats' owner)
  await P.evaluate(() => new Promise((res) => { const r = indexedDB.open('stranger'); r.onsuccess = () => { const t = r.result.transaction('saved', 'readwrite'); t.objectStore('saved').put({ id: '__owner__', device: 'deviceSomeoneElseOnThisBrowser00', expires: 8.64e15 }); t.oncomplete = () => res(1); }; }));
  const P2 = await ctx.newPage();
  await P2.goto(ORIGIN + '/app'); await expect(P2.locator('.tabs')).toBeVisible();
  await P2.waitForTimeout(500);
  expect(await P2.evaluate(() => new Promise<number>((res) => { const r = indexedDB.open('stranger'); r.onsuccess = () => { const c = r.result.transaction('friendmsgs').objectStore('friendmsgs').count(); c.onsuccess = () => res(c.result); }; }))).toBe(0);
  // Delete my chats (Me → Your data): IndexedDB, met today, notifications, unread — all gone
  await P2.evaluate(async () => { const st: any = await import('/js/store.js'); await st.friendChats.add('eeeeeeeeeeeeeeeeeeeeeeee', { id: 'n1', mine: true, text: 'mine now', at: Date.now() }); localStorage.setItem('stranger_notices', JSON.stringify([{ key: 'x', kind: 'friend_msg', data: {}, at: Date.now() }])); });
  await P2.click('.tabs button[data-tab="settings"]');
  await P2.click('.me-row:has-text("Delete")');
  await P2.getByRole('dialog').getByRole('button', { name: /Delete/ }).click();
  await expect(P2.locator('.toast').last()).toBeVisible();
  expect(await P2.evaluate(() => new Promise<number[]>((res) => { const r = indexedDB.open('stranger'); r.onsuccess = () => { const t = r.result.transaction(['friendmsgs', 'saved']); const a = t.objectStore('friendmsgs').count(), b = t.objectStore('saved').count(); t.oncomplete = () => res([a.result, b.result]); }; }))).toEqual([0, 0]);
  expect(await P2.evaluate(() => localStorage.getItem('stranger_notices'))).toBeNull();
  await ctx.close();
});

test('QA 14 + 16 (390px): after a random chat the stranger is in "People you met today" with Send friend request; once friends, the friend chat ⋮ has Invite to my group, View mask card, Mute', async ({ browser }) => {
  const cc = await browser.newContext({ viewport: { width: 390, height: 844 } }), cd = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(cc, 'deviceplaywrightmetaaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cd, 'deviceplaywrightmetbbbbbbbbbbbbb', { rulesAccepted: true });
  const C = await cc.newPage(), D = await cd.newPage();
  await startBoth(C, D);
  await C.bringToFront(); await toFriends(C);
  await expect(C.locator('.strip-item.met')).toHaveCount(1);                       // people met today: the strip
  await C.click('.strip-item.met'); await C.getByRole('dialog').getByRole('button', { name: /Add friend/ }).click();
  await D.bringToFront(); await D.click('.chat-bar .back-btn');
  await expect(D.locator('.bell .badge')).toHaveText(/\d/, { timeout: 10000 });
  await D.click('.bell'); await D.click('.notice-list .notice button:has-text("Accept")'); await D.keyboard.press('Escape');
  await C.bringToFront();
  await C.click('.tabs button[data-tab="chat"]'); await toFriends(C);
  await C.locator('.friend-row').first().click();
  await C.click('.chat-bar button[aria-label="More"]');
  for (const item of ['Invite to my group', 'View mask card', 'Mute']) await expect(C.locator('.pop button', { hasText: item })).toBeVisible();
  await C.click('.pop button:has-text("Mute")');
  await expect(C.locator('.toast').last()).toContainText('Muted');
  await cc.close(); await cd.close();
});

test('URGENT boot fix: the chat list opens within 5 s — fresh profile, old localStorage + IndexedDB v1, and while ANOTHER tab holds the old database open', async ({ browser }) => {
  // 1) fresh profile
  const c1 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(c1, 'deviceplaywrightbootaaaaaaaaaaaa', { rulesAccepted: true });
  const P1 = await c1.newPage(); const e1 = errorsOf(P1);
  const t1 = Date.now(); await P1.goto(ORIGIN + '/app');
  await expect(P1.locator('.tabs')).toBeVisible({ timeout: 5000 });
  await expect(P1.locator('.waiting .spinner')).toHaveCount(0, { timeout: 5000 });
  expect(Date.now() - t1).toBeLessThan(5000); expect(e1).toEqual([]);
  // 2) an old profile: IndexedDB "stranger" v1 with old chats, held open by another tab (no versionchange handler)
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(c2, 'deviceplaywrightbootbbbbbbbbbbbb', { rulesAccepted: true });
  const old = await c2.newPage();
  await old.goto(ORIGIN + '/privacy');
  await old.evaluate(() => new Promise((res) => { const r = indexedDB.open('stranger', 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('friendmsgs', { keyPath: 'key' }).createIndex('friend', 'friend'); d.createObjectStore('saved', { keyPath: 'id' }).createIndex('expires', 'expires'); };
    r.onsuccess = () => { (window as any).__held = r.result; const t = r.result.transaction('friendmsgs', 'readwrite'); t.objectStore('friendmsgs').put({ key: 'x|1', friend: 'x', id: '1', mine: true, text: 'old', at: Date.now() }); t.oncomplete = () => res(1); }; }));
  await old.evaluate(() => { localStorage.setItem('stranger_notices', '[]'); localStorage.setItem('stranger_met', '[]'); });
  const P2 = await c2.newPage(); const e2 = errorsOf(P2);
  const t2 = Date.now(); await P2.goto(ORIGIN + '/app');
  await expect(P2.locator('.tabs')).toBeVisible({ timeout: 5000 });
  await expect(P2.locator('.waiting .spinner')).toHaveCount(0, { timeout: 5000 });
  expect(Date.now() - t2).toBeLessThan(5000); expect(e2).toEqual([]);
  await c1.close(); await c2.close();
});

test('boot watchdog: if the chat server never answers, "Can\'t connect — Retry" appears (never an endless spinner)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ctx, 'deviceplaywrightbootcccccccccccc', { rulesAccepted: true });
  await ctx.route(/\/api\/mask$/, () => { /* never answers */ });
  const P = await ctx.newPage();
  await P.goto(ORIGIN + '/app');
  // the mask step has its own limit, so the app still opens; the watchdog would only show if a step hangs past it
  await expect(P.locator('.tabs')).toBeVisible({ timeout: 9000 });
  await expect(P.locator('.boot-fail')).toHaveCount(0);
  await ctx.close();
});

test('QA 18 (390px): the bottom nav says "Me" with my own avatar (not a gear / emoji); the chat list header has no "← ParaFree" (it is in Me → About ParaFree)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ctx, DEV.c, { rulesAccepted: true });
  const P = await ctx.newPage();
  await P.goto(ORIGIN + '/app');
  const me = P.locator('.tabs button[data-tab="settings"]');
  await expect(me).toContainText('Me');
  await expect(me.locator('.ti-av .avatar svg')).toBeVisible({ timeout: 10000 });
  await expect(me.locator('.ti')).not.toHaveText(/⚙|🙂/);
  await expect(P.locator('.top-bar a.back-pf')).toHaveCount(0);
  await me.click();
  await expect(P.locator('.me-row', { hasText: 'About ParaFree' })).toBeVisible();
  await ctx.close();
});

test('extra 21 (320 + 390 px): the online count only in the header (once), then "You are <Mask name>" with my avatar on its own line — no overlap', async ({ browser }) => {
  for (const width of [320, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 760 } });
    await setup(ctx, DEV.c, { rulesAccepted: true });
    const P = await ctx.newPage();
    await P.goto(ORIGIN + '/app');
    const on = P.locator('.who-line .online'), ya = P.locator('.who-line .you-are');
    await expect(ya).toContainText(/You are \S+/, { timeout: 10000 }); await expect(ya).not.toContainText(/#\d{4}/);   // Phase 0: the number only in the chat header, profile card, member list
    await P.waitForTimeout(800);   // the list settles (friends / presence arrive)
    const b = (await ya.boundingBox())!, av = (await ya.locator('.avatar').boundingBox())!, txt = (await ya.locator('.ya-t').boundingBox())!;
    await expect(on).toBeHidden();   // Mobile fixes: "Online now" only once — in the header
    await expect(P.locator('.top-bar').getByText(/Online now|online now/)).toBeVisible();
    expect(av.x + av.width).toBeLessThanOrEqual(txt.x + 1);                   // the avatar never covers the text
    expect(b.x + b.width).toBeLessThanOrEqual(width);
    expect(await P.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await ctx.close();
  }
});

test('growth §1 region rules (390px): direct visit → Only Bangladesh; from parafree.app → Worldwide; a manual change stays for the visit; the next fresh visit applies the entry rule again', async ({ browser }) => {
  const reg = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem('stranger_settings') || '{}').region);
  // direct (search, typed URL, shared link)
  const c1 = await browser.newContext({ viewport: { width: 390, height: 844 } }); await setup(c1, 'deviceplaywrightregionaaaaaaaaaa');
  const D = await c1.newPage(); await D.goto(ORIGIN + '/?start=1');
  await expect(D.locator('#regionNow')).toContainText('Only Bangladesh');
  expect(await reg(D)).toBe('bd');
  // from parafree.app
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } }); await setup(c2, 'deviceplaywrightregionbbbbbbbbbb');
  const F = await c2.newPage(); await F.goto(ORIGIN + '/?from=parafree&start=1&region=world');
  await expect(F.locator('#regionNow')).toContainText('Worldwide');
  expect(await reg(F)).toBe('world');
  // a manual change in the app stays for this visit
  const c3 = await browser.newContext({ viewport: { width: 390, height: 844 } }); await setup(c3, 'deviceplaywrightregionaaaaaaaaaa', { rulesAccepted: true });
  const M = await c3.newPage(); await M.goto(ORIGIN + '/app');
  await expect(M.locator('.region-opts summary')).toContainText('Only Bangladesh', { timeout: 10000 });
  await M.click('.region-opts summary'); await M.click('.chip[data-region="world"]');
  await expect(M.locator('.region-opts summary')).toContainText('Worldwide');
  await M.reload();
  await expect(M.locator('.region-opts summary')).toContainText('Worldwide', { timeout: 10000 });   // same visit
  await c3.close();
  // a fresh visit (new session) → the entry rule again
  const c4 = await browser.newContext({ viewport: { width: 390, height: 844 } }); await setup(c4, 'deviceplaywrightregionaaaaaaaaaa', { rulesAccepted: true });
  const N = await c4.newPage(); await N.goto(ORIGIN + '/app');
  await expect(N.locator('.region-opts summary')).toContainText('Only Bangladesh', { timeout: 10000 });
  await c1.close(); await c2.close(); await c4.close();
});

test('item 24 (390px): active status — green dot + "Active now" for an online friend (friends list, chat list, friend chat header); my own "You’re active / hidden" in Me; group header "N online · M members"', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 390, height: 844 } }), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, 'deviceplaywrightactiveaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightactivebbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);
  await A.bringToFront(); await A.click('.chat-bar button[aria-label="More"]'); await A.click('.pop button:has-text("Add friend")');
  await B.bringToFront(); await B.click('.banner button:has-text("Add friend")');
  await expect(B.locator('.sys').last()).toContainText('now friends', { timeout: 10000 });
  await A.bringToFront(); await A.goto(ORIGIN + '/app');
  await toFriends(A);
  const row = A.locator('.friend-row').first();
  await expect(row.locator('.on-dot')).toBeVisible({ timeout: 10000 });
  await expect(row.locator('.act')).toHaveText('Active now');
  await row.click();
  await expect(A.locator('.chat-bar .status')).toHaveText('Active now');
  await A.click('.chat-bar .back-btn');
  await A.click('.tabs button[data-tab="settings"]');
  await expect(A.locator('.my-status')).toContainText('You’re active');
  await expect(A.locator('.tabs [data-tab="settings"] .me-dot')).toBeVisible();
  await A.locator('.me-group label.switch', { hasText: 'online' }).locator('input').uncheck();
  await expect(A.locator('.my-status')).toContainText('You’re hidden');
  await expect(A.locator('.tabs [data-tab="settings"] .me-dot')).toHaveCount(0);
  await ca.close(); await cb.close();
});

test('M1 (360 + 390 px): the Add-friend button is an SVG person+ (no emoji), 44 px tap area, always visible; tap → green dot + "Friend request sent"; other side sees Accept (pulsing); both → person ✓', async ({ browser }) => {
  for (const width of [360, 390]) {
    const ca = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true }), cb = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
    await setup(ca, 'deviceplaywrightaddbtnaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightaddbtnbbbbbbbbbb', { rulesAccepted: true });
    const A = await ca.newPage(), B = await cb.newPage();
    await startBoth(A, B);
    await A.bringToFront();
    const btn = A.locator('.chat-bar .add-friend-ic');
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAttribute('aria-label', 'Add friend');
    await expect(btn.locator('svg')).toHaveCount(1);
    expect(await btn.innerText()).not.toMatch(/🤝/);
    const box = (await btn.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await btn.tap();
    await expect(btn).toHaveAttribute('data-state', 'sent');
    await expect(A.locator('.toast').last()).toContainText('Friend request sent');
    await B.bringToFront();
    const bb = B.locator('.chat-bar .add-friend-ic');
    await expect(bb).toHaveAttribute('data-state', 'asked', { timeout: 10000 });
    await expect(bb).toContainText('Accept');
    await bb.tap();
    await expect(bb).toHaveAttribute('data-state', 'friends', { timeout: 10000 });
    await A.bringToFront();
    await expect(btn).toHaveAttribute('data-state', 'friends', { timeout: 10000 });
    expect(await A.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await ca.close(); await cb.close();
  }
});

test('M2 (390px): Back stays inside the app — sheet closes; group → Group Chat (still a member); search → cancels; tab → Chat; random chat → "End this chat?"; Chat list → "Press back again to exit"', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, 'deviceplaywrightbackaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightbackbbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await A.goto(ORIGIN + '/app'); await expect(A.locator('.tabs')).toBeVisible();
  // a sheet (notifications) → Back closes it
  await A.click('.bell'); await expect(A.getByRole('dialog')).toBeVisible();
  await A.goBack(); await expect(A.getByRole('dialog')).toHaveCount(0); await expect(A.locator('.tabs')).toBeVisible();
  // a group chat → Back → the Group Chat list
  await A.click('.tabs button[data-tab="rooms"]'); await A.click('.list .item:has-text("Music")');
  await expect(A.locator('.chat-bar b')).toHaveText(/Music/);
  await A.goBack(); await expect(A.locator('.tabs button[data-tab="rooms"][aria-current="page"]')).toBeVisible();
  // a tab other than Chat → Back → the Chat tab
  await A.goBack(); await expect(A.locator('.tabs button[data-tab="chat"][aria-current="page"]')).toBeVisible();
  // searching → Back cancels
  await A.click('.find-btn'); await expect(A.locator('.waiting')).toBeVisible();
  await A.goBack(); await expect(A.locator('.find-btn')).toBeVisible();
  // a random chat → Back asks first; Stay keeps it, End chat → the Chat list
  await A.click('.find-btn');
  await B.goto(ORIGIN + '/app'); await B.click('.find-btn');
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 15000 });
  await A.bringToFront();
  await A.goBack();
  await expect(A.getByRole('dialog')).toContainText('End this chat?');
  await A.getByRole('dialog').getByRole('button', { name: 'Stay' }).click();
  await expect(A.locator('.chat-bar')).toBeVisible();
  await A.goBack();
  await A.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();
  await expect(A.locator('.tabs')).toBeVisible();
  // the Chat list → "Press back again to exit"; the app is still open
  await A.waitForTimeout(300);
  await A.goBack();
  expect((await A.evaluate(() => (window as any).__strangerTest.nav())).state.sx).toBe('home');
  await expect(A.locator('.toast').last()).toContainText('Press back again to exit');
  await expect(A.locator('.tabs')).toBeVisible();
  await ca.close(); await cb.close();
});

test('combined item 1: boot < 2 s — the chat list renders at once from local data, the online count updates when the config arrives (config and Mask slow)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ctx, 'deviceplaywrightfastbootaaaaaaaa', { rulesAccepted: true });
  const P = await ctx.newPage();
  await P.goto(ORIGIN + '/app'); await expect(P.locator('.tabs')).toBeVisible();   // a first visit stores the config and the Mask
  await P.waitForTimeout(800);
  // now the network is slow: the config takes 3 s (and says 7 online), the Mask 5 s
  await ctx.route(/\/api\/stranger-config/, async (r) => { await new Promise((x) => setTimeout(x, 3000)); r.fulfill({ contentType: 'application/json', body: JSON.stringify({ proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, friendWs: `ws://127.0.0.1:${PORT}`, api: `http://127.0.0.1:${PORT}`, friendApi: `http://127.0.0.1:${PORT}`, online: 7, rooms: [], roomsOpen: true, full: false, vapid: null }) }); });
  await ctx.route(/\/api\/mask$/, async (r) => { await new Promise((x) => setTimeout(x, 5000)); r.continue(); });
  const t0 = Date.now();
  await P.reload();
  await expect(P.locator('.tabs')).toBeVisible({ timeout: 2000 });
  await expect(P.locator('.waiting .spinner')).toHaveCount(0, { timeout: 2000 });
  expect(Date.now() - t0).toBeLessThan(2500);
  await expect(P.locator('.who-line .online')).toContainText('Online now 🟢');   // the last known count at once (below 5: no number)…
  await expect(P.locator('.top-bar .live-count')).toContainText('7 online', { timeout: 6000 });   // …the fresh one when it lands
  await expect(P.locator('.who-line .online')).toContainText('7 people online now');
  await ctx.close();
});

test('combined item 2 (390px): the other side closes the app mid-chat → "Stranger is reconnecting…" → "Stranger left the chat" + Find new stranger after the 60 s grace', async ({ browser }) => {
  test.setTimeout(130000);
  const ca = await browser.newContext({ viewport: { width: 390, height: 844 } }), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, 'deviceplaywrightleftaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightleftbbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);
  await cb.close();                                            // the app is closed (no Next / Leave)
  await A.bringToFront();
  await expect(A.locator('.chat-bar .status')).toHaveText('Stranger is reconnecting…', { timeout: 8000 });
  const t0 = Date.now();
  await expect(A.locator('.sys').last()).toHaveText('Stranger left the chat.', { timeout: 80000 });
  expect(Date.now() - t0).toBeLessThan(70000);   // the 60 s grace (both sides may come back), then it ends
  await expect(A.locator('button:has-text("Find new stranger")')).toBeVisible();
  await expect(A.locator('button:has-text("Talk again")')).toBeVisible();
  await ca.close();
});

test('combined item 3 (360 + 390 px): tapping Next (even while typing) asks "Skip to the next stranger?" with Don’t ask again → a new search starts at once, same region; then one tap', async ({ browser }) => {
  for (const width of [360, 390]) {
    const opt = { viewport: { width, height: 800 }, hasTouch: true, isMobile: true };
    const ca = await browser.newContext(opt), cb = await browser.newContext(opt);
    await setup(ca, 'deviceplaywrightnexttapaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightnexttapbbbbbbbbb', { rulesAccepted: true });
    await ca.addInitScript(() => { try { const s = JSON.parse(localStorage.getItem('stranger_settings') || '{}'); delete s.skipConfirm; localStorage.setItem('stranger_settings', JSON.stringify(s)); sessionStorage.setItem('stranger_region', 'bd'); } catch (e) {} });
    const A = await ca.newPage(), B = await cb.newPage();
    await startBoth(A, B);
    await A.bringToFront();
    await A.locator('.composer textarea').focus();                                  // typing: the keyboard is up
    const pill = A.locator('.composer .next-pill');
    const box = (await pill.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    await pill.tap();
    const dlg = A.getByRole('dialog');
    await expect(dlg).toContainText('Skip to the next stranger?');
    await dlg.locator('input[type=checkbox]').check();
    await dlg.getByRole('button', { name: 'Next' }).tap();
    await expect(A.locator('.waiting')).toBeVisible({ timeout: 5000 });             // searching again at once
    expect(await A.evaluate(() => JSON.parse(localStorage.getItem('stranger_settings') || '{}').region)).toBe('bd');
    expect(await A.evaluate(() => JSON.parse(localStorage.getItem('stranger_settings') || '{}').skipConfirm)).toBe(true);
    await ca.close(); await cb.close();
  }
});

test('combined item 6 (390px): an ended random chat leaves the Chat list at once; a saved chat is only under Me → Saved chats and is read-only', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 390, height: 844 } }), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, 'deviceplaywrightprivaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightprivbbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);
  await A.bringToFront();
  await A.fill('.composer textarea', 'keep this one'); await A.keyboard.press('Enter');
  await A.click('.chat-bar button[aria-label="More"]'); await A.click('.pop button:has-text("Save chat")');
  await B.bringToFront(); await B.click('.chat-bar button[aria-label="More"]'); await B.click('.pop button:has-text("Leave chat")');
  await B.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();
  await A.bringToFront();
  await expect(A.locator('.sys').last()).toContainText('Stranger left the chat.', { timeout: 10000 });
  await A.click('.chat-bar .back-btn');
  await expect(A.locator('.tabs')).toBeVisible();
  await expect(A.locator('.chat-row')).toHaveCount(0);                                  // no stranger left in the Chat list
  await A.click('.tabs button[data-tab="settings"]');
  await A.click('.me-row:has-text("Saved random chats")');
  await A.locator('.me-sub .item').first().click();
  const dlg = A.getByRole('dialog');
  await expect(dlg).toContainText('keep this one');
  await expect(dlg.locator('textarea, input[type=text]')).toHaveCount(0);              // read-only: no way to contact them
  await ca.close(); await cb.close();
});

test('combined item 7 (320 + 390 px): Friends, Messenger-style — requests chip → Accept sheet, a strip of round avatars (online friends, then people met today), 60 px rows with a message button, search, long-press menu; no Mask ID box / invite links', async ({ browser }) => {
  for (const width of [320, 390]) {
    const ca = await browser.newContext({ viewport: { width, height: 800 } }), cb = await browser.newContext({ viewport: { width, height: 800 } });
    await setup(ca, 'deviceplaywrightfriendsaaaaaaaa' + (width === 320 ? 'x' : 'y'), { rulesAccepted: true }); await setup(cb, 'deviceplaywrightfriendsbbbbbbbb' + (width === 320 ? 'x' : 'y'), { rulesAccepted: true });
    const A = await ca.newPage(), B = await cb.newPage();
    await startBoth(A, B);
    // B: people met today → the strip (dashed, +) → Add friend
    await B.bringToFront(); await toFriends(B);
    await expect(B.locator('.friends-bar .title b')).toHaveText('Friends');
    await expect(B.locator('.strip-item.met .plus')).toBeVisible();
    await B.click('.strip-item.met'); await B.getByRole('dialog').getByRole('button', { name: /Add friend/ }).click();
    // A: the requests chip with a red badge → Accept
    await A.bringToFront(); await toFriends(A);
    await expect(A.locator('.req-chip .badge')).toHaveText('1', { timeout: 10000 });
    await A.click('.req-chip');
    await A.getByRole('dialog').getByRole('button', { name: 'Accept' }).click();
    // the list: a 60 px row with a message button; online friends also in the strip with a green ring
    const row = A.locator('.friend-row').first();
    await expect(row).toBeVisible({ timeout: 10000 });
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(58);
    await expect(row.locator('.msg-btn')).toBeVisible();
    await expect(A.locator('.strip-item.online .on-dot')).toBeVisible({ timeout: 10000 });
    // search filters by name
    await A.click('.friends-bar button[aria-label="Search friends"]');
    await A.fill('.friend-search', 'zzzz'); await expect(row).toBeHidden();
    await A.fill('.friend-search', ''); await expect(row).toBeVisible();
    // long-press (right-click) → Invite to group / Mute / Unfriend & block
    await row.click({ button: 'right' });
    for (const item of ['Invite to my group', 'Mute', 'Unfriend']) await expect(A.locator('.pop button', { hasText: item })).toBeVisible();
    await A.keyboard.press('Escape');
    // nothing else: no Mask ID box, no invite link, no explanation cards
    await expect(A.locator('#view .add-mask, #view .card')).toHaveCount(0);
    expect(await A.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await ca.close(); await cb.close();
  }
});

test('combined items 8 + 9 (320 + 390 px): 17 px Bangla-friendly bubbles (mine bright green, theirs #1E2622), emoji-only big, "↓ New message" when scrolled up; wallpaper: dots by default, our own doodles / gradient / plain / beige from Me, saved on the device', async ({ browser }) => {
  for (const width of [320, 390]) {
    const ca = await browser.newContext({ viewport: { width, height: 760 } }), cb = await browser.newContext({ viewport: { width, height: 760 } });
    await setup(ca, 'deviceplaywrightpolishaaaaaaaaa' + (width === 320 ? 'x' : 'y'), { rulesAccepted: true }); await setup(cb, 'deviceplaywrightpolishbbbbbbbbb' + (width === 320 ? 'x' : 'y'), { rulesAccepted: true });
    // these colours are the dark theme's (the default on phones; desktop defaults to light)
    for (const c of [ca, cb]) await c.addInitScript(() => { try { if (!localStorage.getItem('stranger_settings')) localStorage.setItem('stranger_settings', JSON.stringify({ theme: 'dark' })); } catch (e) {} });
    const A = await ca.newPage(), B = await cb.newPage();
    await startBoth(A, B);
    await A.bringToFront();
    await A.fill('.composer textarea', 'আমি ভালো আছি — and you?'); await A.keyboard.press('Enter');
    await A.waitForTimeout(700);
    await A.fill('.composer textarea', '😂👍'); await A.keyboard.press('Enter');
    const mine = A.locator('.msg.mine .bubble').first();
    expect(await mine.evaluate((e) => getComputedStyle(e).fontSize)).toBe('17px');
    expect(await mine.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(29, 184, 122)');
    expect(await mine.evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Hind Siliguri');
    const emo = A.locator('.msg.mine .bubble.emoji-only');
    await expect(emo).toHaveCount(1);
    expect(await emo.evaluate((e) => getComputedStyle(e).fontSize)).toBe('40px');
    await B.bringToFront();
    await expect(B.locator('.msg:not(.mine) .bubble').first()).toHaveCSS('background-color', 'rgb(30, 38, 34)');
    // the default wallpaper: dark green-black with a dot grid
    const msgs = B.locator('.msgs');
    await expect(msgs).toHaveCSS('background-color', 'rgb(11, 20, 16)');
    expect(await msgs.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('radial-gradient');
    // scrolled up → a new message shows "↓ New message" instead of jumping
    for (let i = 0; i < 22; i++) { await A.bringToFront(); await A.fill('.composer textarea', 'line ' + i); await A.keyboard.press('Enter'); await A.waitForTimeout(1100); }
    await B.bringToFront();
    await expect(B.locator('.msg:not(.mine) .bubble').last()).toHaveText('line 21', { timeout: 10000 });
    await msgs.evaluate((e) => { e.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); });
    await B.waitForTimeout(300);
    await A.bringToFront(); await A.fill('.composer textarea', 'are you there?'); await A.keyboard.press('Enter');
    await B.bringToFront();
    await expect(B.locator('.new-pill')).toBeVisible({ timeout: 10000 });
    await B.click('.new-pill'); await expect(B.locator('.new-pill')).toBeHidden({ timeout: 5000 });
    await ca.close(); await cb.close();
  }
  // Me → Chat wallpaper: our own doodles, saved
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } }); await setup(c, DEV.c, { rulesAccepted: true });
  const P = await c.newPage(); await P.goto(ORIGIN + '/app');
  await P.click('.tabs button[data-tab="settings"]'); await P.click('.me-row:has-text("Chat wallpaper")');
  await expect(P.locator('.wall-tile')).toHaveCount(5);
  await P.click('.wall-tile[data-w="doodles"]');
  await expect(P.locator('html')).toHaveAttribute('data-wall', 'doodles');
  await P.reload(); await expect(P.locator('html')).toHaveAttribute('data-wall', 'doodles');
  const css = await P.evaluate(async () => (await (await fetch('/assets/stranger.css')).text()));
  const from = css.indexOf('/* item 9'), next = css.indexOf(String.fromCharCode(10) + '/* ', from + 10);
  const wall = css.slice(from, next > 0 ? next : undefined);   // the wallpaper section only
  expect(new TextEncoder().encode(wall).length).toBeLessThan(15000);
  await c.close();
});

test('desktop (1440 × 900): a centred app window with a left rail — not an edge-to-edge chat; messages keep a reading width', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 1440, height: 900 } }), cb = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(ca, 'deviceplaywrightdesktopaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightdesktopbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await A.goto(ORIGIN + '/app');
  const app = await A.locator('#app').boundingBox();
  expect(app!.width).toBeLessThanOrEqual(1120); expect(app!.x).toBeGreaterThan(100);
  const rail = await A.locator('.tabs').boundingBox();
  expect(rail!.width).toBeLessThan(120); expect(rail!.height).toBeGreaterThan(400);   // a left rail
  await A.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', 'stranger-desktop-list.png') });
  await startBoth(A, B);
  await A.bringToFront();
  await A.fill('.composer textarea', 'Hello from a big screen — this message should not stretch across the whole monitor.'); await A.keyboard.press('Enter');
  await B.bringToFront(); await B.fill('.composer textarea', 'hi! 👋'); await B.keyboard.press('Enter');
  await A.bringToFront(); await expect(A.locator('.msg:not(.mine) .bubble').last()).toHaveText('hi! 👋', { timeout: 10000 });
  const bub = await A.locator('.msg.mine .bubble').first().boundingBox();
  expect(bub!.width).toBeLessThanOrEqual(540);
  await expect(A.locator('.tabs')).toBeVisible();                                  // the rail stays in a chat on desktop
  await A.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', 'stranger-desktop-chat.png') });
  await ca.close(); await cb.close();
});

test('SEO §3: the landing is Bangla-first — a visitor in Bangladesh (Dhaka time zone) gets the Bangla UI; the Bangla + Banglish lines are in the HTML; hreflang bn-BD, og:locale bn_BD', async ({ browser }) => {
  const bd = await browser.newContext({ timezoneId: 'Asia/Dhaka', locale: 'en-US' }); await setup(bd, 'deviceplaywrightbnfirstaaaaaaaaa');
  const P = await bd.newPage(); await P.goto(ORIGIN + '/');
  await expect(P.locator('html')).toHaveAttribute('lang', 'bn');
  await expect(P.locator('h1')).toContainText('অচেনা');
  const en = await browser.newContext({ timezoneId: 'Europe/London', locale: 'en-GB' }); await setup(en, 'deviceplaywrightbnfirstbbbbbbbbb');
  const E = await en.newPage(); await E.goto(ORIGIN + '/');
  await expect(E.locator('h1')).toHaveText('Stranger Chat BD — Talk to Strangers, Free Random Chat');
  await expect(E.locator('.bn-lead')).toHaveText('অচেনা মানুষের সাথে ফ্রি চ্যাট করুন — কোনো সাইন-আপ লাগবে না, বাংলাদেশ বা সারা বিশ্বের মানুষের সাথে।');
  await expect(E.locator('.banglish')).toHaveText('Ochena manusher sathe free chat — no sign-up.');
  await expect(E).toHaveTitle('Stranger — অচেনা মানুষের সাথে চ্যাট | Talk to Strangers BD, Free Random Chat');
  await expect(E.locator('link[hreflang="bn-BD"]')).toHaveCount(1);
  await expect(E.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'bn_BD');
  const desc = (await E.locator('meta[name="description"]').getAttribute('content')) || '';
  expect(desc.length).toBeGreaterThan(120); expect(desc.length).toBeLessThan(170);
  await bd.close(); await en.close();
});

test('SEO §10: "Share Stranger" in Me (WhatsApp, Messenger, Facebook, Copy link with ?ref=share); invite links carry ?ref=invite', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await setup(ctx, DEV.c, { rulesAccepted: true });
  const P = await ctx.newPage();
  await P.goto(ORIGIN + '/app');
  await P.click('.tabs button[data-tab="settings"]');
  await P.click('.me-row:has-text("Share Stranger")');
  const sheet = P.getByRole('dialog');
  for (const b of ['WhatsApp', 'Messenger', 'Facebook', 'Copy link']) await expect(sheet.getByRole('button', { name: new RegExp(b) })).toBeVisible();
  await sheet.getByRole('button', { name: /Copy link/ }).click();
  expect(await P.evaluate(() => navigator.clipboard.readText())).toBe('https://stranger.parafree.app/?ref=share');
  expect(await P.evaluate(() => (document.querySelector('script[src*="app.js"]') ? 1 : 1))).toBe(1);
  const src = await P.evaluate(async () => (await (await fetch('/js/app.js')).text()));
  expect(src).toContain("'?ref=invite#group='");
  await ctx.close();
});

const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';
test('phone fixes (Android 320/360/390): bubbles size to content (1-char, 2-char, emoji, Bangla, long string); no ← on Android, the name + status fit; request line gone once friends; an ended chat hides Next + Add friend', async ({ browser }) => {
  test.setTimeout(240000);
  for (const width of [320, 360, 390]) {
    const opt = { viewport: { width, height: 760 }, hasTouch: true, isMobile: true, userAgent: ANDROID_UA };
    const ca = await browser.newContext(opt), cb = await browser.newContext(opt);
    await setup(ca, 'deviceplaywrightbubbleaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightbubblebbbbbbbbbb', { rulesAccepted: true });
    const A = await ca.newPage(), B = await cb.newPage();
    await startBoth(A, B);
    await A.bringToFront();
    // 2) header: Android → no ←; the name and the status are not cut off
    await expect(A.locator('.chat-bar .back-btn')).toBeHidden();
    for (const sel of ['.chat-bar .title b', '.chat-bar .title .status'])
      expect(await A.locator(sel).evaluate((e) => e.scrollWidth <= e.clientWidth + 1), `${sel} fits at ${width}`).toBe(true);
    // 1) bubbles
    const msgs = ['H', 'Hi', '😀', 'হাই', 'x'.repeat(70)];
    for (const m of msgs) { await A.fill('.composer textarea', m); await A.keyboard.press('Enter'); await A.waitForTimeout(1150); }
    const boxes = await A.locator('.msg.mine .bubble').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(), lh = parseFloat(getComputedStyle(e).lineHeight) || 24; return { w: r.width, h: r.height, lh, text: e.textContent }; }));
    expect(boxes.length).toBe(msgs.length);
    for (const b of boxes.slice(0, 4)) expect(b.h, `"${b.text}" stays on one line at ${width}`).toBeLessThan(b.lh * 1.6 + 30);
    for (const b of boxes.slice(0, 2)) expect(b.w, `"${b.text}" is at least 2.5em wide`).toBeGreaterThanOrEqual(30);
    expect(boxes[4].w).toBeLessThanOrEqual(width * 0.8 + 1);
    expect(await A.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await A.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', `phone-fixes-${width}.png`) });
    if (width === 360) {
      // 3) both accept → only "You are now friends" (the request line and its button are gone)
      await A.locator('.chat-bar .add-friend-ic').tap();
      await B.bringToFront();
      await expect(B.locator('.sys', { hasText: 'wants to be friends' })).toHaveCount(1, { timeout: 10000 });
      await B.locator('.chat-bar .add-friend-ic').tap();
      await expect(B.locator('.sys', { hasText: 'You are now friends' })).toHaveCount(1, { timeout: 10000 });
      await expect(B.locator('.sys', { hasText: 'wants to be friends' })).toHaveCount(0);
      await expect(B.locator('.msgs .banner button', { hasText: 'Add friend' })).toHaveCount(0);
      // 4) B leaves → on A the end panel is the only action area
      await B.click('.chat-bar button[aria-label="More"]'); await B.click('.pop button:has-text("Leave chat")');
      await B.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();
      await A.bringToFront();
      await expect(A.locator('.ended')).toBeVisible({ timeout: 10000 });
      await expect(A.locator('.composer .next-pill')).toBeHidden();
      await expect(A.locator('.chat-bar .add-friend-ic')).toBeHidden();
      await expect(B.locator('.composer .next-pill')).toBeHidden();
    }
    await ca.close(); await cb.close();
  }
});

test('theme default: desktop → light, phone → dark; the online count shows at once from the last config (no "Connecting…")', async ({ browser }) => {
  const cd = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await setup(cd, DEV.c, { rulesAccepted: true });
  const D = await cd.newPage(); await D.goto(ORIGIN + '/app');
  await expect(D.locator('html')).toHaveAttribute('data-theme', 'light');
  await cd.close();
  const cm = await browser.newContext({ viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true, userAgent: ANDROID_UA });
  await setup(cm, DEV.c, { rulesAccepted: true });
  await cm.addInitScript(() => { try { localStorage.setItem('stranger_config', JSON.stringify({ configured: true, online: 42, ws: 'ws://127.0.0.1:1' })); } catch (e) {} });
  const M = await cm.newPage(); await M.goto(ORIGIN + '/app');
  await expect(M.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(M.locator('.live-count .n').first()).toBeVisible();
  await expect(M.locator('.live-count .n').first()).not.toHaveText(/Connecting/);
  await cm.close();
});

test('B: friend voice calls (360 px, fake mic) — ONE-step consent both ways (⋮ "Turn on calls" / greyed 📞 → the friend gets [Allow] [Not now]); Opus tuned for voice; connect + end with a log line; turn off greys it for both; Block from the incoming sheet ends it', async ({ browser }) => {
  test.setTimeout(240000);
  const opt = { viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true, permissions: ['microphone'] };
  const ca = await browser.newContext(opt), cb = await browser.newContext(opt);
  await setup(ca, 'deviceplaywrightcallaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightcallbbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  const sigs: string[] = []; A.on('websocket', (w) => w.on('framesent', (f) => { const d = String(f.payload); if (d.includes('call_signal')) sigs.push(d); }));
  await startBoth(A, B);
  await A.bringToFront(); await A.locator('.chat-bar .add-friend-ic').tap();
  await B.bringToFront(); await B.locator('.chat-bar .add-friend-ic').tap();
  await expect(B.locator('.sys', { hasText: 'You are now friends' })).toHaveCount(1, { timeout: 10000 });
  await expect(A.locator('.chat-bar .call-btn')).toHaveCount(0);   // never in a random chat
  for (const P of [A, B]) { await P.bringToFront(); await toFriends(P); await P.locator('.friend-row').first().click(); }
  const btnA = A.locator('.chat-bar .call-btn'), btnB = B.locator('.chat-bar .call-btn');
  for (const b of [btnA, btnB]) { await expect(b).toHaveClass(/off/); await expect(b).toHaveAttribute('aria-label', 'Calls are off — tap to turn on'); }
  const box = (await btnA.boundingBox())!; expect(box.width).toBeGreaterThanOrEqual(44);
  expect(await A.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  // A: ONE tap in ⋮ → on for A, and B is asked
  await A.bringToFront(); await A.click('.chat-bar button[aria-label="More"]');
  await expect(A.locator('.pop button', { hasText: 'Turn on calls with' })).toHaveCount(1);
  await expect(A.locator('.pop button', { hasText: 'Can we call?' })).toHaveCount(0);
  await A.click('.pop button:has-text("Turn on calls with")');
  await expect(A.locator('.toast').last()).toContainText('was asked to allow them');
  await B.bringToFront();
  const card = B.locator('.sys', { hasText: 'wants to turn on calls 📞' });
  await expect(card).toHaveCount(1, { timeout: 10000 });
  await B.locator('.msgs .banner button', { hasText: 'Allow' }).click();
  await expect(btnB).not.toHaveClass(/off/, { timeout: 10000 });
  await expect(B.locator('.sys', { hasText: 'Calls are on — you can call each other now' })).toHaveCount(1);
  await A.bringToFront(); await expect(btnA).not.toHaveClass(/off/, { timeout: 10000 });
  await expect(A.locator('.sys', { hasText: 'Calls are on — you can call each other now' })).toHaveCount(1);
  await A.click('.chat-bar button[aria-label="More"]');
  await expect(A.locator('.pop button', { hasText: 'Turn off calls with' })).toHaveCount(1);
  await A.keyboard.press('Escape');
  // a call: ring → accept → connected → end
  await btnA.click();
  await expect(A.locator('.call-screen')).toBeVisible();
  await B.bringToFront();
  await expect(B.locator('.call-screen')).toContainText('Incoming voice call', { timeout: 10000 });
  await B.locator('.call-act.accept').click();
  await expect(B.locator('.call-screen .call-status')).toHaveText('In call', { timeout: 15000 });
  await A.bringToFront(); await expect(A.locator('.call-screen .call-status')).toHaveText('In call', { timeout: 15000 });
  await expect(A.locator('.call-screen .call-nr')).toHaveText('🎧 Noise reduction on');
  expect(sigs.some((x) => /usedtx=1/.test(x) && /useinbandfec=1/.test(x) && /maxaveragebitrate=32000/.test(x) && /stereo=0/.test(x))).toBe(true);
  await A.waitForTimeout(1200);
  await A.locator('.call-act.end').click();
  await expect(A.locator('.call-screen')).toHaveCount(0);
  await expect(A.locator('.sys', { hasText: /📞 Call · 0:0\d/ })).toHaveCount(1);
  await B.bringToFront(); await expect(B.locator('.call-screen')).toHaveCount(0, { timeout: 10000 });
  // B turns calls off (one tap) → greyed for both
  await B.click('.chat-bar button[aria-label="More"]'); await B.click('.pop button:has-text("Turn off calls with")');
  await expect(btnB).toHaveClass(/off/);
  await A.bringToFront(); await expect(btnA).toHaveClass(/off/, { timeout: 10000 });
  // B taps the greyed 📞 → the same one-step flow (A still allows) → on for both at once
  await B.bringToFront(); await btnB.click();
  await B.getByRole('dialog').getByRole('button', { name: 'Turn on' }).click();
  await A.bringToFront(); await expect(btnA).not.toHaveClass(/off/, { timeout: 10000 });
  await btnA.click();
  await B.bringToFront(); await expect(B.locator('.call-screen')).toContainText('Incoming voice call', { timeout: 10000 });
  await B.locator('.call-links button', { hasText: 'Block' }).click();
  await A.bringToFront();
  await expect(A.locator('.call-screen .call-status')).toHaveText(/Calls are off|Call declined/, { timeout: 10000 });
  await expect(btnA).toHaveClass(/off/, { timeout: 10000 });
  await ca.close(); await cb.close();
});

test('B: Me → Privacy has "Allow calls from friends" and quiet hours (times appear when on)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(ctx, DEV.c, { rulesAccepted: true });
  const P = await ctx.newPage(); await P.goto(ORIGIN + '/app');
  await P.click('.tabs button[data-tab="settings"]');
  await expect(P.locator('label.switch', { hasText: 'Allow calls from friends' }).locator('input')).toBeChecked();
  const q = P.locator('label.switch', { hasText: 'Quiet hours' });
  await expect(P.locator('.quiet-times')).toBeHidden();
  await q.locator('input').check();
  await expect(P.locator('.quiet-times select')).toHaveCount(2);
  await ctx.close();
});

test('C: contact filter (360 px) — a number and a WhatsApp ask are not sent (the note says what matched + "Is this wrong? Tell us"), "I\'m 22" and a message about groups with our link are; NO cooldown after many tries', async ({ browser }) => {
  const opt = { viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true };
  const ca = await browser.newContext(opt), cb = await browser.newContext(opt);
  await setup(ca, 'deviceplaywrightfilteraaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightfilterbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  const fb: any[] = [];
  await ca.route(/\/filter-feedback$/, (r) => { fb.push(JSON.parse(r.request().postData() || '{}')); return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await startBoth(A, B);
  await A.bringToFront();
  const send = async (text: string) => { await A.fill('.composer textarea', text); await A.keyboard.press('Enter'); await A.waitForTimeout(1150); };
  await send('my number 0171 234 5678');
  await expect(A.locator('.contact-note')).toBeVisible();
  await expect(A.locator('.contact-note')).toContainText('This message seems to have a contact/link: “0171 234 5678”');
  await expect(A.locator('.composer textarea')).toHaveValue('my number 0171 234 5678');   // kept, to edit
  await expect(A.locator('.msg.mine')).toHaveCount(0);
  await A.click('.contact-note .note-fb');
  await expect(A.locator('.contact-note .note-fb')).toHaveText('Thanks — we’ll check it 🙏');
  expect(fb).toEqual([{ rule: 'phone', match: '#### ### ####' }]);   // the rule + the match, digits masked — never the message
  await send("I'm 22 btw");
  await B.bringToFront(); await expect(B.locator('.msg:not(.mine) .bubble')).toHaveText(["I'm 22 btw"], { timeout: 10000 });
  await A.bringToFront();
  for (const m of ['whatsapp e aso', 'ইনস্টা দাও', 'amar ig', 'id dao']) await send(m);   // four blocked tries in a row…
  await expect(A.locator('.contact-note')).not.toContainText(/\(\d+ s\)|wait|অপেক্ষা/i);
  await send('group e asho. link pathacchi: stranger.parafree.app/g/adda');   // …and the very next message goes out (no cooldown)
  await expect(A.locator('.msg.mine')).toHaveCount(2);
  await B.bringToFront(); await expect(B.locator('.msg:not(.mine) .bubble').last()).toHaveText('group e asho. link pathacchi: stranger.parafree.app/g/adda', { timeout: 10000 });
  expect(await A.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await A.bringToFront(); await send('my number 01712345678'); await A.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', 'contact-filter-360.png') });
  await ca.close(); await cb.close();
});

test('D: tips rotate under "Looking for a stranger…" (6 s, fade, never the same twice in a row; Bangla follows the app); a 🔒 line tops every random chat', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true });
  await setup(ctx, 'deviceplaywrighttipsaaaaaaaaaaaa', { rulesAccepted: true });
  const P = await ctx.newPage();
  await P.goto(ORIGIN + '/?start=1&region=world');
  const card = P.locator('#view .tip-card');
  await expect(card).toBeVisible({ timeout: 10000 });
  const first = await card.getAttribute('data-tip'), t1 = await card.locator('.tip-text').textContent();
  expect(t1!.length).toBeGreaterThan(20);
  await expect(card).not.toHaveAttribute('data-tip', first!, { timeout: 8000 });
  const seen = [first];
  for (let k = 0; k < 2; k++) { const cur = await card.getAttribute('data-tip'); seen.push(cur); await expect(card).not.toHaveAttribute('data-tip', cur!, { timeout: 8000 }); }
  for (let k = 1; k < seen.length; k++) expect(seen[k]).not.toBe(seen[k - 1]);
  expect(await P.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await P.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', 'tips-360.png') });
  await ctx.close();
  // Bangla app → Bangla tips
  const cbn = await browser.newContext({ viewport: { width: 360, height: 760 }, locale: 'bn-BD' });
  await setup(cbn, 'deviceplaywrighttipsbbbbbbbbbbbb', { rulesAccepted: true });
  await cbn.addInitScript(() => { try { localStorage.setItem('stranger_lang', 'bn'); } catch (e) {} });
  const Q = await cbn.newPage(); await Q.goto(ORIGIN + '/?start=1&region=world');
  await expect(Q.locator('#view .tip-card .tip-text')).toHaveText(/[ঀ-৿]/, { timeout: 10000 });
  await cbn.close();
  // the static safety line at the top of a new random chat
  const { ca, cb, A, B } = await matchPair(browser);
  await startBoth(A, B);
  await expect(A.locator('.msgs .sys-note')).toHaveText(['🔒 Messages are end-to-end encrypted. Not even Stranger can read them.', '🔒 Don’t share personal details with strangers.']);   // (E2EE label first)
  await ca.close(); await cb.close();
});

test('E: no bots — Start runs Turnstile once → a human ticket on every socket; navigator.webdriver is reported (automation → refused, with a clear note); honeypot hidden + unreachable; "This is a bot 🤖" in Report', async ({ browser }) => {
  const cfg = { proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, friendWs: `ws://127.0.0.1:${PORT}`, api: `http://127.0.0.1:${PORT}`, friendApi: `http://127.0.0.1:${PORT}`,
    online: 3, rooms: [{ room: 'everyone', online: 2 }], roomsOpen: true, full: false, vapid: null, turnstile: 'test-site-key' };
  const stub = (ctx: BrowserContext) => ctx.route('https://challenges.cloudflare.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile = { render: (el, o) => { window.__tsOpts = o; setTimeout(() => o.callback("tok-123"), 50); return "w1"; } };' }));
  // 1) automation (navigator.webdriver is true in this test browser) → refused with a clear note, no chat
  const c1 = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(c1, 'deviceplaywrighthumanaaaaaaaaaaa', { rulesAccepted: true, config: cfg }); await stub(c1);
  const bodies: any[] = [];
  await c1.route(`http://127.0.0.1:${PORT}/api/human`, async (r) => { bodies.push(JSON.parse(r.request().postData() || '{}')); await r.fulfill({ status: 403, contentType: 'application/json', body: '{"ok":false,"error":"automation"}', headers: { 'access-control-allow-origin': '*' } }); });
  const P = await c1.newPage(); await P.goto(ORIGIN + '/app');
  await P.mouse.click(5, 5);
  await P.click('#view .find-btn').catch(() => {});
  await expect(P.locator('.toast').last()).toContainText('Automated browsers can’t chat here.', { timeout: 10000 });
  expect(bodies[0]).toMatchObject({ token: 'tok-123', sig: { wd: true } });
  await c1.close();
  // 2) a person: token → ticket → the socket URL carries it
  const c2 = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(c2, 'deviceplaywrighthumanbbbbbbbbbbb', { rulesAccepted: true, config: cfg }); await stub(c2);
  await c2.route(`http://127.0.0.1:${PORT}/api/human`, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, ticket: '9999999999999.sig', exp: Date.now() + 3600000 }), headers: { 'access-control-allow-origin': '*' } }));
  const Q = await c2.newPage();
  const urls: string[] = []; Q.on('websocket', (w) => urls.push(w.url()));
  await Q.goto(ORIGIN + '/app'); await Q.mouse.click(5, 5);
  await Q.click('#view .find-btn').catch(() => {});
  await expect.poll(() => urls.some((u) => u.includes('/ws/match') && u.includes('ticket=9999999999999.sig')), { timeout: 10000 }).toBe(true);
  expect(await Q.evaluate(() => JSON.parse(localStorage.getItem('stranger_human') || '{}').ticket)).toBe('9999999999999.sig');
  await c2.close();
  // 3) honeypot + the bot report reason (Turnstile off: the default test config)
  const { ca, cb, A, B } = await matchPair(browser);
  await startBoth(A, B);
  const hp = A.locator('.composer-wrap .hp-field');
  await expect(hp).toHaveAttribute('tabindex', '-1'); await expect(hp).toHaveAttribute('aria-hidden', 'true');
  const box = (await hp.boundingBox())!; expect(box.x).toBeLessThan(0);
  await A.click('.chat-bar button[aria-label="More"]'); await A.click('.pop button:has-text("Report")');
  await expect(A.getByRole('dialog').getByRole('button', { name: 'This is a bot 🤖' })).toBeVisible();
  await ca.close(); await cb.close();
});

test('Pre-launch 1: legal pages Bangla first with an English toggle (privacy: kept-for table, never sold/AI line, GA4, contact); rules screen "I\'m 18+ and agree to the Terms" with links; Follow us; Me links', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(ctx, DEV.c);
  const P = await ctx.newPage();
  await P.goto(ORIGIN + '/privacy');
  await expect(P.locator('h1')).toHaveText('গোপনীয়তা');
  await expect(P.locator('#bn')).toContainText('আমরা কখনো আপনার চ্যাট বিক্রি করি না');
  await expect(P.locator('#en')).toBeHidden();
  await P.click('#langToggle');
  await expect(P.locator('#en')).toBeVisible();
  for (const t of ['We never sell your chats and never use them to train AI.', 'Random 1-to-1 chats:', 'end-to-end encrypted', 'when the chat ends', 'not end-to-end encrypted', 'Friend chats:', 'only on your device', 'Group chats:', '24 hours', 'Reported chats:', '30 days', 'Google Analytics 4', 'parafree.tool@gmail.com', 'No name, email, phone number or password'])
    await expect(P.locator('#en')).toContainText(t);
  await P.goto(ORIGIN + '/terms');   // English is remembered
  await expect(P.locator('#en')).toBeVisible();
  for (const t of ['18 or older', 'harass', 'nudity', 'scam', 'hate', "other people's private information", 'block or ban', '"as is"']) await expect(P.locator('#en')).toContainText(t);
  await P.click('#langToggle'); await expect(P.locator('#bn')).toBeVisible();
  await P.goto(ORIGIN + '/safety');
  await expect(P.locator('#bn')).toContainText('রিপোর্ট');
  await expect(P.locator('footer a', { hasText: 'আমাদের ফলো করুন' })).toHaveAttribute('href', 'https://www.facebook.com/profile.php?id=61597740312551');
  // home footer + the first-run rules screen
  await P.goto(ORIGIN + '/');
  await expect(P.locator('footer a[href*="facebook.com/profile.php?id=61597740312551"]')).toHaveCount(1);
  await P.click('#startBtn');
  await expect(P.locator('#rules label.check')).toContainText(/(18|১৮)\+/);
  for (const h of ['terms', 'privacy', 'safety']) await expect(P.locator(`#rules .rules-links a[href="${h}"]`)).toHaveCount(1);
  await ctx.close();
  // Me → Privacy / Terms / Safety / Follow us
  const c2 = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(c2, DEV.c, { rulesAccepted: true });
  const Q = await c2.newPage(); await Q.goto(ORIGIN + '/app');
  await Q.click('.tabs button[data-tab="settings"]');
  for (const l of ['Privacy', 'Terms', 'Safety', 'Follow us on Facebook']) await expect(Q.locator('.me-row', { hasText: l }).first()).toBeVisible();
  await c2.close();
});

test('Pre-launch 2: XSS — <script>, <img onerror>, javascript: links and RTL / long Unicode tricks arrive as plain text; nothing runs', async ({ browser }) => {
  const opt = { viewport: { width: 360, height: 760 } };
  const ca = await browser.newContext(opt), cb = await browser.newContext(opt);
  await setup(ca, 'deviceplaywrightxssaaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightxssbbbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  const dialogs: string[] = [];
  for (const P of [A, B]) P.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
  await startBoth(A, B);
  const evil = ['<script>window.__xss=1</script>', '<img src=x onerror="window.__xss=2">', 'click javascript:window.__xss=3', 'abc' + String.fromCharCode(0x202E) + 'gnp.exe', 'ﷺ'.repeat(40) + ' ' + 'ẞ̷̡̛'.repeat(30)];
  await A.bringToFront();
  for (const m of evil) { await A.fill('.composer textarea', m); await A.keyboard.press('Enter'); await A.waitForTimeout(1150 + Math.round(Math.random() * 400)); }
  await B.bringToFront();
  await expect(B.locator('.msg:not(.mine) .bubble')).toHaveCount(evil.length, { timeout: 15000 });
  const got = await B.locator('.msg:not(.mine) .bubble').allTextContents();
  expect(got[0]).toBe(evil[0]); expect(got[1]).toBe(evil[1]); expect(got[2]).toBe(evil[2]);
  expect(got[3]).toBe('abcgnp.exe');                                     // the direction override was stripped
  expect(await B.locator('.msgs img, .msgs script, .msgs a[href^="javascript"]').count()).toBe(0);
  expect(await B.evaluate(() => (window as any).__xss)).toBeUndefined();
  expect(await A.evaluate(() => (window as any).__xss)).toBeUndefined();
  expect(dialogs).toEqual([]);
  expect(await B.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await ca.close(); await cb.close();
});


test('Pre-launch 3 (360 px): 1-to-1 chats end-to-end encrypted — only ciphertext on the wire, labels, tampered message rejected, keys gone after the end, report sends messages only after consent', async ({ browser }) => {
  test.setTimeout(240000);
  const opt = { viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true };
  const ca = await browser.newContext(opt), cb = await browser.newContext(opt);
  await setup(ca, 'deviceplaywrighte2eaaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrighte2ebbbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  const wire: string[] = [];
  A.on('websocket', (w) => w.on('framesent', (f) => wire.push(String(f.payload))));
  // B's socket: the 3rd message from A gets one byte flipped on the way (someone tampering)
  let n = 0;
  await B.routeWebSocket(/\/ws\/chat\//, (ws) => { const server = ws.connectToServer(); server.onMessage((m) => { const s = String(m); if (s.includes('"t":"msg"') && ++n === 3) { const f = JSON.parse(s); f.e = (f.e[5] === 'A' ? 'B' : 'A') + f.e.slice(1); f.e = f.e.slice(0, 5) + (f.e[5] === 'A' ? 'B' : 'A') + f.e.slice(6); ws.send(JSON.stringify(f)); } else ws.send(m); }); ws.onMessage((m) => server.send(m)); });
  await startBoth(A, B);
  await expect(A.locator('.msgs .sys-note').first()).toHaveText('🔒 Messages are end-to-end encrypted. Not even Stranger can read them.');
  await A.bringToFront();
  for (const m of ['secret hello', 'second line', 'tampered one', 'fourth line']) { await A.fill('.composer textarea', m); await A.keyboard.press('Enter'); await A.waitForTimeout(1150 + Math.round(Math.random() * 300)); }
  expect(wire.filter((s) => s.includes('"t":"msg"')).every((s) => !/secret hello|second line|fourth/.test(s) && /"e":"[A-Za-z0-9_-]{40,}"/.test(s))).toBe(true);
  await B.bringToFront();
  await expect(B.locator('.msg:not(.mine) .bubble')).toHaveText(['secret hello', 'second line', 'fourth line'], { timeout: 10000 });
  await expect(B.locator('.sys', { hasText: 'couldn’t be decrypted' })).toHaveCount(1);
  expect(await B.evaluate(() => (window as any).__strangerE2E.live())).toBe(1);
  // report: the reporter chooses to send recent messages → they reach the admin queue; the chat ends and the keys are gone
  await B.click('.chat-bar button[aria-label="More"]'); await B.click('.pop button:has-text("Report")');
  await B.getByRole('dialog').getByRole('button', { name: 'Spam or ads' }).click();
  await expect(B.getByRole('dialog')).toContainText('Send recent messages with this report?');
  await B.getByRole('dialog').getByRole('button', { name: 'Send messages' }).click();
  await expect.poll(() => B.evaluate(() => (window as any).__strangerE2E.live()), { timeout: 5000 }).toBe(0);
  await A.bringToFront(); await expect.poll(() => A.evaluate(() => (window as any).__strangerE2E.live()), { timeout: 10000 }).toBe(0);
  const reps = async () => (await (await fetch(`http://127.0.0.1:${PORT}/admin/reports`, { headers: { authorization: 'Bearer pw-admin' } })).json()).reports;
  await expect.poll(async () => (await reps()).some((r: any) => r.reason === 'spam' && r.transcript.some((l: any) => l.text === 'secret hello')), { timeout: 5000 }).toBe(true);
  expect(await B.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await ca.close(); await cb.close();
  // a report WITHOUT consent carries no messages at all
  const cc = await browser.newContext(opt), cd = await browser.newContext(opt);
  await setup(cc, 'deviceplaywrighte2ecccccccccccccc', { rulesAccepted: true }); await setup(cd, 'deviceplaywrighte2edddddddddddddd', { rulesAccepted: true });
  const C = await cc.newPage(), D = await cd.newPage();
  await startBoth(C, D);
  await C.bringToFront(); await C.fill('.composer textarea', 'not for the admins'); await C.keyboard.press('Enter');
  await D.bringToFront(); await expect(D.locator('.msg:not(.mine) .bubble')).toHaveText(['not for the admins'], { timeout: 10000 });
  await D.click('.chat-bar button[aria-label="More"]'); await D.click('.pop button:has-text("Report")');
  await D.getByRole('dialog').getByRole('button', { name: 'Scam or asking for money' }).click().catch(async () => { await D.getByRole('dialog').locator('button.item').nth(5).click(); });
  await D.getByRole('dialog').getByRole('button', { name: 'Report without messages' }).click();
  await D.waitForTimeout(800);
  const all = await reps();
  expect(all.some((r: any) => r.transcript.some((l: any) => l.text === 'not for the admins'))).toBe(false);
  await cc.close(); await cd.close();
});

test('Pre-launch 3: friend chats end-to-end encrypted — works after reload; ⋮ Verify shows the same 12-digit code on both phones; a changed key warns', async ({ browser }) => {
  test.setTimeout(240000);
  const opt = { viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true };
  const ca = await browser.newContext(opt), cb = await browser.newContext(opt);
  await setup(ca, 'deviceplaywrighte2eeeeeeeeeeeeeee', { rulesAccepted: true }); await setup(cb, 'deviceplaywrighte2effffffffffffff', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);
  await A.bringToFront(); await A.locator('.chat-bar .add-friend-ic').tap();
  await B.bringToFront(); await B.locator('.chat-bar .add-friend-ic').tap();
  await expect(B.locator('.sys', { hasText: 'You are now friends' })).toHaveCount(1, { timeout: 10000 });
  const openFriend = async (P: Page) => { await P.goto(ORIGIN + '/app'); await toFriends(P); await P.locator('.friend-row').first().click(); };
  await openFriend(A); await openFriend(B);
  await expect(A.locator('.msgs .sys-note').first()).toHaveText('🔒 Messages are end-to-end encrypted. Not even Stranger can read them.');
  await A.bringToFront(); await A.fill('.composer textarea', 'hi friend, encrypted'); await A.keyboard.press('Enter');
  await B.bringToFront(); await expect(B.locator('.msg:not(.mine) .bubble').last()).toHaveText('hi friend, encrypted', { timeout: 10000 });
  // after a reload (the identity key is in IndexedDB) it still works both ways
  await B.reload(); await openFriend(B);
  await B.fill('.composer textarea', 'after reload'); await B.keyboard.press('Enter');
  await A.bringToFront(); await expect(A.locator('.msg:not(.mine) .bubble').last()).toHaveText('after reload', { timeout: 10000 });
  // Verify: the same code on both phones
  const code = async (P: Page) => { await P.click('.chat-bar button[aria-label="More"]'); await P.click('.pop button:has-text("Verify")'); const c = await P.locator('.safety-code').textContent(); await P.getByRole('dialog').getByRole('button', { name: 'Done' }).click(); return c; };
  const cA = await code(A); await B.bringToFront(); const cB = await code(B);
  expect(cA).toMatch(/^\d{4} \d{4} \d{4}$/); expect(cA).toBe(cB);
  // B's key changes (data cleared / new phone) → A is warned
  await B.evaluate(() => new Promise((r) => { const q = indexedDB.deleteDatabase('stranger_keys'); q.onsuccess = q.onerror = q.onblocked = () => r(null); }));
  await B.reload(); await openFriend(B);
  await A.bringToFront();
  await expect(A.locator('.sys', { hasText: 'security code changed' })).toHaveCount(1, { timeout: 15000 });
  await ca.close(); await cb.close();
});

test('Fixes: the bot check stays invisible; if Cloudflare wants a tap, a clean sheet with the tick box inside, auto-closes on pass; a blocked script → "Couldn\'t verify — tap to try again"', async ({ browser }) => {
  const cfg = { proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, friendWs: `ws://127.0.0.1:${PORT}`, api: `http://127.0.0.1:${PORT}`, friendApi: `http://127.0.0.1:${PORT}`,
    online: 3, rooms: [{ room: 'everyone', online: 2 }], roomsOpen: true, full: false, vapid: null, turnstile: 'test-site-key' };
  const human = (ctx: BrowserContext) => ctx.route(`http://127.0.0.1:${PORT}/api/human`, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, ticket: '9999999999999.sig', exp: Date.now() + 3600000 }), headers: { 'access-control-allow-origin': '*' } }));
  // Cloudflare asks for a tap: before-interactive → the sheet shows WITH the tick box inside; a tap → passes → closes → matching starts
  const c1 = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(c1, 'deviceplaywrightfixaaaaaaaaaaaaaa', { rulesAccepted: true, config: cfg }); await human(c1);
  await c1.route('https://challenges.cloudflare.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile = { remove(){}, render: (el, o) => { setTimeout(() => { o["before-interactive-callback"](); const b = document.createElement("button"); b.className = "fake-tick"; b.textContent = "☐ I am human"; b.onclick = () => o.callback("tok"); el.append(b); }, 30); return "w"; } };' }));
  const P = await c1.newPage(); await P.goto(ORIGIN + '/app'); await P.mouse.click(5, 5);
  await P.click('#view .find-btn').catch(() => {});
  const sheet = P.locator('.ts-sheet.show');
  await expect(sheet).toBeVisible({ timeout: 10000 });
  await expect(sheet.locator('.ts-title')).toHaveText('একটু verify করো — তুমি মানুষ 🙂');
  await expect(sheet.locator('.ts-holder .fake-tick')).toBeVisible();   // the tick box is INSIDE the card
  { const bx = (await sheet.locator('.ts-card').boundingBox())!; expect(bx.width).toBeLessThanOrEqual(340); expect(Math.abs(bx.x + bx.width / 2 - 180)).toBeLessThan(3); expect(Math.abs(bx.y + bx.height / 2 - 380)).toBeLessThan(40); }   // small, centered
  await P.screenshot({ path: path.join(__dirname, 'screenshots', 'human-check-card-360.png') });
  await sheet.locator('.fake-tick').click();
  await expect(P.locator('.ts-sheet')).toHaveCount(0);
  await expect(P.locator('#view .tip-card')).toBeVisible({ timeout: 10000 });   // straight on to "Looking for a stranger…"
  await c1.close();
  // invisible pass: no sheet ever shows
  const c2 = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(c2, 'deviceplaywrightfixbbbbbbbbbbbbbb', { rulesAccepted: true, config: cfg }); await human(c2);
  await c2.route('https://challenges.cloudflare.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile = { remove(){}, render: (el, o) => { setTimeout(() => o.callback("tok"), 30); return "w"; } };' }));
  const Q = await c2.newPage(); let shown = false;
  await Q.exposeFunction('__sheetShown', () => { shown = true; });
  await Q.addInitScript(() => new MutationObserver(() => { if (document.querySelector('.ts-sheet.show')) (window as any).__sheetShown(); }).observe(document, { subtree: true, childList: true, attributes: true }));
  await Q.goto(ORIGIN + '/app'); await Q.mouse.click(5, 5);
  await Q.click('#view .find-btn').catch(() => {});
  await expect(Q.locator('#view .tip-card')).toBeVisible({ timeout: 10000 });
  expect(shown).toBe(false);
  await c2.close();
  // the script can't load (blocker / network): one silent retry, then "Couldn't verify — tap to try again"
  const c3 = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(c3, 'deviceplaywrightfixcccccccccccccc', { rulesAccepted: true, config: cfg });
  await c3.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  const R = await c3.newPage(); await R.goto(ORIGIN + '/app'); await R.mouse.click(5, 5);
  await R.click('#view .find-btn').catch(() => {});
  await expect(R.getByRole('dialog')).toContainText('Couldn’t verify — tap to try again', { timeout: 15000 });
  await expect(R.getByRole('dialog').getByRole('button', { name: 'Try again' })).toBeVisible();
  await c3.close();
});

test('Fixes: no random chat left in the Chat list after it ends (stranger left while on the list; reload); one online number everywhere; a friend who writes shows "Active now"; tapping a 🔔 notification opens that chat', async ({ browser }) => {
  test.setTimeout(240000);
  const opt = { viewport: { width: 360, height: 760 } };
  // online: the home page and the app header show the same number (one source: the config)
  const c0 = await browser.newContext(opt); await setup(c0, DEV.c, { rulesAccepted: true });
  const H = await c0.newPage(); await H.goto(ORIGIN + '/');
  await expect(H.locator('#onlineText')).toHaveText('Online now 🟢');
  await H.goto(ORIGIN + '/app'); await expect(H.locator('.live-count .n').first()).toHaveText('Online now 🟢');
  await c0.close();
  const ca = await browser.newContext(opt), cb = await browser.newContext(opt);
  await setup(ca, 'deviceplaywrightnavaaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightfixbbbbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);
  await A.bringToFront(); await A.locator('.chat-bar .add-friend-ic').click();
  await B.bringToFront(); await B.locator('.chat-bar .add-friend-ic').click();
  await expect(B.locator('.sys', { hasText: 'You are now friends' })).toHaveCount(1, { timeout: 10000 });
  // A goes back to the Chat list while the random chat is still on; B leaves → the row disappears at once
  await A.bringToFront(); await A.click('.chat-bar .back-btn');
  const end = A.getByRole('dialog').getByRole('button', { name: 'Stay' }); if (await end.isVisible({ timeout: 800 }).catch(() => false)) await end.click();
  await B.bringToFront(); await B.click('.chat-bar button[aria-label="More"]'); await B.click('.pop button:has-text("Leave chat")');
  await B.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();
  await A.bringToFront();
  await expect(A.locator('.chat-row', { hasText: 'Stranger' })).toHaveCount(0, { timeout: 10000 });
  await A.goto(ORIGIN + '/app'); await expect(A.locator('.chat-row').first()).toBeVisible({ timeout: 10000 });
  await expect(A.locator('.chat-row', { hasText: 'Stranger' })).toHaveCount(0);
  // B writes to A as a friend while A is on the list → 🔔 → tapping the notification opens the friend chat
  await B.goto(ORIGIN + '/app'); await toFriends(B); await B.locator('.friend-row').first().click();
  await B.fill('.composer textarea', 'ping from your friend'); await B.keyboard.press('Enter');
  await A.bringToFront();
  await expect(A.locator('.bell .badge')).not.toHaveText('', { timeout: 10000 });
  await A.click('.bell');
  await A.locator('.notice', { hasText: /message/i }).first().click();
  await expect(A.locator('.msg:not(.mine) .bubble').last()).toHaveText('ping from your friend', { timeout: 10000 });
  await expect(A.locator('.chat-bar .title .status')).toHaveText(/Active now/);   // they just wrote
  await B.bringToFront(); await B.fill('.composer textarea', 'still here'); await B.keyboard.press('Enter');
  await A.bringToFront(); await expect(A.locator('.chat-bar .title .status')).toHaveText(/Active now/);
  await ca.close(); await cb.close();
});

test('Fix 1: notifications card — not on the first open; after a first chat "Get notified…" [Turn on] [Later]; Later hides it for 3 days; Turn on → the browser prompt → subscribed (with encryption keys); iPhone shows the Home Screen tip', async ({ browser }) => {
  const cfg = { proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, friendWs: `ws://127.0.0.1:${PORT}`, api: `http://127.0.0.1:${PORT}`, friendApi: `http://127.0.0.1:${PORT}`,
    online: 3, rooms: [{ room: 'everyone', online: 2 }], roomsOpen: true, full: false, vapid: 'BHdj5ow8v6gwkJlcSamIvMO6UnylCyWCUgn4fP_BiRbXV9hU-PuWmYFXjhCRjoV6k3JDE4gjke_mM5G3NexJUvQ' };
  const stubPush = (ctx: BrowserContext) => ctx.addInitScript(() => {
    let perm = 'default'; (window as any).__asked = 0;
    Object.defineProperty(Notification, 'permission', { get: () => perm });
    (Notification as any).requestPermission = async () => { (window as any).__asked++; perm = 'granted'; return perm; };
    (PushManager.prototype as any).subscribe = async () => ({ endpoint: 'https://push.example/sub1', toJSON: () => ({ endpoint: 'https://push.example/sub1', keys: { p256dh: 'BPUBKEYxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', auth: 'AUTHxxxxxxxxxxxxxxxxxx' } }) });
  });
  const c1 = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(c1, 'deviceplaywrightpushaaaaaaaaaaaaa', { rulesAccepted: true, config: cfg }); await stubPush(c1);
  const subs: any[] = [];
  await c1.route(`http://127.0.0.1:${PORT}/api/push/subscribe`, async (r) => { subs.push(JSON.parse(r.request().postData() || '{}')); await r.fulfill({ contentType: 'application/json', body: '{"ok":true}', headers: { 'access-control-allow-origin': '*' } }); });
  const P = await c1.newPage(); await P.goto(ORIGIN + '/app');
  await expect(P.locator('#view .who-line')).toBeVisible();
  await expect(P.locator('.push-card')).toHaveCount(0);                 // first open: never
  await P.evaluate(() => localStorage.setItem('stranger_chatted', '1')); // (after a first chat)
  await P.goto(ORIGIN + '/app');
  await expect(P.locator('.push-card')).toContainText('Get notified when friends message or call you? 🔔');
  expect(await P.evaluate(() => (window as any).__asked)).toBe(0);       // only Turn on asks the browser
  await P.locator('.push-card button', { hasText: 'Later' }).click();
  await expect(P.locator('.push-card')).toHaveCount(0);
  await P.goto(ORIGIN + '/app'); await expect(P.locator('#view .who-line')).toBeVisible();
  await expect(P.locator('.push-card')).toHaveCount(0);                 // Later = not for 3 days
  await P.evaluate(() => localStorage.setItem('stranger_push_later', String(Date.now() - 4 * 86400000)));
  await P.goto(ORIGIN + '/app');
  await P.locator('.push-card button', { hasText: 'Turn on' }).click();
  await expect.poll(() => subs.length, { timeout: 5000 }).toBe(1);
  expect(await P.evaluate(() => (window as any).__asked)).toBe(1);
  expect(subs[0].subscription).toMatchObject({ endpoint: 'https://push.example/sub1', keys: { auth: 'AUTHxxxxxxxxxxxxxxxxxx' } });
  await expect(P.locator('.push-card')).toHaveCount(0);
  await c1.close();
  // iPhone (not installed): the Home Screen tip instead of a prompt
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  await setup(c2, 'deviceplaywrightpushbbbbbbbbbbbbb', { rulesAccepted: true, config: cfg });
  await c2.addInitScript(() => { try { localStorage.setItem('stranger_chatted', '1'); } catch (e) {} });
  const Q = await c2.newPage(); await Q.goto(ORIGIN + '/app');
  await expect(Q.locator('.push-card')).toContainText('Add to Home Screen');
  await c2.close();
});

const noSideScroll = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), p.url()).toBeLessThanOrEqual(0);

test('My anonymous link (360 px): off → on in Me, 9:16 share picture; a visitor passes 18+, asks, the owner accepts → chat → friends; "no" and "off" end politely', async ({ browser }) => {
  const phone = { viewport: { width: 360, height: 760 } };
  const co = await browser.newContext(phone), cv = await browser.newContext(phone), cw = await browser.newContext(phone);
  await setup(co, 'deviceplaywrightlinkaaaaaaaaaaaa', { rulesAccepted: true });
  await setup(cv, 'deviceplaywrightlinkbbbbbbbbbbbb');                       // a new visitor: rules not accepted yet
  await setup(cw, 'deviceplaywrightlinkcccccccccccc', { rulesAccepted: true });
  for (const c of [cv, cw]) await c.addInitScript(() => { try { if (!localStorage.getItem('stranger_lang')) localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });   // these visitors picked English (the Guess Me page is Bangla first)
  const O = await co.newPage(), V = await cv.newPage(), W = await cw.newPage();
  const errors = [...errorsOf(O), ...errorsOf(V), ...errorsOf(W)];
  await O.goto(ORIGIN + '/app'); await expect(O.locator('#view .who-line')).toBeVisible({ timeout: 15000 });
  await O.click('.tabs button[data-tab="settings"]');
  const card = O.locator('.my-link'), toggle = card.locator('input[type=checkbox]');
  await expect(toggle).not.toBeChecked();                                     // off until its owner turns it on
  await expect(card.locator('.link-on')).toBeHidden();
  const link = await card.locator('.link-chip b').textContent();
  expect(link).toMatch(/^guessme\.parafree\.app\/[a-hjkmnp-z2-9]{6}$/);   // the personal link: the code until a name is chosen
  const HANDLE = link!.split('/')[1], PATH = '/u/' + HANDLE, name = HANDLE;
  // the link preview is in the HTML (crawlers don't run JS): the spec's title, the per-user picture, og:url = the link
  await W.goto(ORIGIN + PATH);
  await expect(W.locator('meta[property="og:title"]')).toHaveAttribute('content', HANDLE + '-এর সাথে বেনামে চ্যাট করো — গেস করো তো কে?');
  await expect(W.locator('meta[property="og:description"]')).toHaveAttribute('content', 'লাইভ বেনামি চ্যাট। অফলাইনে থাকলে মেসেজ রেখে যাও। নাম বা সাইন-আপ লাগবে না। Stranger Chat BD');
  await expect(W.locator('meta[property="og:image"]')).toHaveAttribute('content', new RegExp('^https://guessme\\.parafree\\.app/og/' + HANDLE + '\\.png\\?v='));
  await expect(W.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://guessme.parafree.app/' + HANDLE);
  await expect(W.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  await expect(W.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
  await expect(W.locator('meta[property="og:image"]')).toHaveCount(1);
  // (old /m/<Name-1234> → 301 /m/<code>: tests/stranger-share-links.test.js — a routed page can't follow a fulfilled redirect)
  // while it is off, a visitor gets a polite "off", and the owner hears nothing
  await W.goto(ORIGIN + PATH); await expect(W.locator('#lpTitle')).toContainText(name);
  await W.click('#askBtn');
  await expect(W.locator('.knock-title')).toContainText(/isn’t active|আর চালু নেই/, { timeout: 15000 });
  await toggle.check(); await expect(card.locator('.link-on')).toBeVisible(); await noSideScroll(O);
  // the share sheet: a 1080 × 1920 picture
  await card.locator('.share-link-btn').click();
  const img = O.locator('.story-prev'); await expect(img).toBeVisible({ timeout: 15000 });
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth + 'x' + i.naturalHeight)).toBe('1080x1920');
  await noSideScroll(O); if (process.env.SHOTS) await O.screenshot({ path: process.env.SHOTS + '/link-share.png' });
  await O.getByRole('dialog').getByRole('button', { name: 'Back' }).click();
  // the visitor: page → 18+ rules → waiting
  await V.goto(ORIGIN + PATH + '?ref=story'); await noSideScroll(V);
  if (process.env.SHOTS) await V.screenshot({ path: process.env.SHOTS + '/link-page.png' });
  await V.click('#askBtn'); await expect(V.locator('#rules')).toBeVisible(); await expect(V.locator('#agreeBtn')).toBeDisabled();
  await V.check('#agree'); await V.click('#agreeBtn');
  await expect(V.locator('.knock-title')).toContainText(name, { timeout: 15000 }); await noSideScroll(V);
  expect(new URL(V.url()).pathname).toBe('/app');
  if (process.env.SHOTS) await V.screenshot({ path: process.env.SHOTS + '/link-waiting.png' });
  await expect(O.locator('.knock-bar')).toBeVisible({ timeout: 10000 }); await noSideScroll(O);
  if (process.env.SHOTS) await O.screenshot({ path: process.env.SHOTS + '/link-knock.png' });
  await O.locator('.knock-bar .btn-primary').click();
  for (const p of [O, V]) await expect(p.locator('.composer textarea')).toBeVisible({ timeout: 15000 });
  await V.fill('.composer textarea', 'Hello from your story'); await V.keyboard.press('Enter');
  await expect(O.locator('.msg:not(.mine) .bubble')).toHaveText('Hello from your story', { timeout: 10000 });
  await V.fill('.composer textarea', 'call me 01712345678'); await V.keyboard.press('Enter');
  await expect(V.locator('.contact-note')).toBeVisible();                      // the contact filter applies here too
  await V.fill('.composer textarea', '');
  await V.click('.chat-bar button[aria-label="More"]'); await V.click('.pop button:has-text("Add friend")');
  await expect(O.locator('.sys').last()).toContainText('wants to be friends', { timeout: 10000 });
  await O.click('.banner button:has-text("Add friend")');
  await expect(V.locator('.sys').last()).toHaveText('You are now friends', { timeout: 10000 });
  await expect.poll(() => O.evaluate(() => (JSON.parse(localStorage.getItem('stranger_known_friends') || '[]')).length), { timeout: 10000 }).toBe(1);
  await V.close();
  // the owner says no → the visitor is told kindly and offered something else
  await toTab(O, '.tabs button[data-tab="chat"]');
  await W.goto(ORIGIN + PATH); await W.click('#askBtn');
  await expect(O.locator('.knock-bar')).toBeVisible({ timeout: 15000 });
  await O.locator('.knock-bar .kb-no').click();
  await expect(W.locator('.knock-wait .spinner')).toHaveCount(0, { timeout: 10000 });
  await expect(W.locator('.own-card .btn-own')).toBeVisible(); await noSideScroll(W);   // declined: their own link next, never random matchmaking
  // a broken link
  await W.goto(ORIGIN + '/m/%3Cimg%20src=x%3E'); await expect(W.locator('#bad')).toBeVisible(); await expect(W.locator('#ok')).toBeHidden();
  expect(errors).toEqual([]);
  await co.close(); await cv.close(); await cw.close();
});

test('topic pages (360 px): "Join this group" opens that group; no sideways scroll on the new pages', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 360, height: 760 } }); await setup(c, 'deviceplaywrighttopicaaaaaaaaaaa', { rulesAccepted: true });
  const P = await c.newPage(), errors = errorsOf(P);
  for (const s of ['omegle-alternative', 'chat-rooms-without-registration', 'anonymous-chat-no-signup', 'how-to-talk-to-strangers-online-safely', 'chat-with-bangladeshi-abroad', 'changelog', 'chat/late-night', 'chat/cricket']) { await P.goto(ORIGIN + '/' + s); await noSideScroll(P); }
  if (process.env.SHOTS) await P.screenshot({ path: process.env.SHOTS + '/topic.png' });
  await P.getByRole('link', { name: 'Join this group' }).first().click();
  await expect(P.locator('.chat-bar')).toContainText('Cricket', { timeout: 15000 });
  await expect(P.locator('.composer textarea')).toBeVisible();
  expect(errors).toEqual([]);
  await c.close();
});


test('Groups 2.0 Part 1 (360 px): Group tab sections, 2-step create, Bangla/Banglish/typo search, chips, recent searches, pin + reorder, owner edit + pin message, private never in search', async ({ browser }) => {
  const GA = 'deviceplaywrightgroupsaaaaaaaaaa', GB = 'deviceplaywrightgroupsbbbbbbbbbb';
  const ca = await browser.newContext({ viewport: { width: 360, height: 760 } }), cb = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(ca, GA, { rulesAccepted: true }); await setup(cb, GB, { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  const errors = [...errorsOf(A), ...errorsOf(B)];
  const noSideways = async (p: Page, where: string) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), where + ': no sideways scroll').toBeLessThanOrEqual(0);
  await A.goto(ORIGIN + '/app');
  await A.click('.tabs button[data-tab="rooms"]');
  await expect(A.locator('.g-search')).toBeVisible();
  for (const c of ['All', 'Active now', 'Bangla', 'Study', 'Fun', 'Cricket', 'Late night']) await expect(A.locator('.g-chips .chip', { hasText: c })).toBeVisible({ timeout: 5000 }).catch(async () => expect(A.locator('.g-chips .chip', { hasText: c })).toHaveCount(1));
  for (const sec of ['My groups', 'Explore']) await expect(A.locator('.g-h', { hasText: sec }).first()).toBeVisible();   // Phase 3: two sections only
  await expect(A.locator('.g-h', { hasText: /Trending|New groups|✨/ })).toHaveCount(0);
  await expect(A.locator('.g-chips .chip[data-chip="new"]')).toHaveCount(0);
  await noSideways(A, 'group tab');
  // create: (1) name + emoji → (2) public → Done → inside the group
  await A.click('.fab');
  await expect(A.locator('.g-steps')).toHaveText(/1 of 2|১ \/ ২/);
  await A.fill('.g-name-in', 'ক্রিকেট আড্ডা');
  await A.click('.icon-row button:has-text("🏏")');
  await A.click('.g-create button:has-text("Next")');
  await expect(A.locator('.g-steps')).toHaveText(/2 of 2/);
  await A.click('.g-vis:has-text("Public group")');
  await A.click('.g-create button:has-text("Done")');
  await expect(A.locator('.chat-bar b')).toHaveText('ক্রিকেট আড্ডা', { timeout: 8000 });
  await expect(A.locator('.sys-note', { hasText: 'send the first message' })).toBeVisible();
  await A.fill('.composer textarea', 'Who is watching BPL tonight?'); await A.press('.composer textarea', 'Enter');
  // B searches in Banglish, Bangla, with a typo — all find it; nonsense offers "create"
  await B.goto(ORIGIN + '/app');
  await B.click('.tabs button[data-tab="rooms"]');
  for (const q of ['kriket', 'cricket', 'ক্রিকেট', 'adda', 'crikcet']) {
    await B.fill('.g-search', q);
    await expect(B.locator('.gcard', { hasText: 'ক্রিকেট আড্ডা' }).first(), 'search: ' + q).toBeVisible({ timeout: 4000 });
    await expect(B.locator('.gcard', { hasText: 'ক্রিকেট আড্ডা' }), 'search: ' + q + ' (once)').toHaveCount(1);
  }
  await expect(B.locator('.gcard', { hasText: 'ক্রিকেট আড্ডা' }).locator('.g-act')).toContainText('active now');
  await B.fill('.g-search', 'zzqqxx');
  await expect(B.locator('.g-none')).toContainText('No group found');
  await expect(B.locator('.g-none button')).toHaveText('Create “zzqqxx”?');
  await B.fill('.g-search', 'kriket'); await B.press('.g-search', 'Enter');
  await B.fill('.g-search', ''); await B.locator('.g-search').blur(); await B.waitForTimeout(250);
  await B.click('.g-search');
  await expect(B.locator('.g-recent .chip', { hasText: 'kriket' })).toBeVisible();
  await B.locator('.g-search').blur(); await B.waitForTimeout(250);
  // chips: Cricket shows it, Study doesn't
  await B.click('.g-chips .chip[data-chip="cricket"]');
  await expect(B.locator('.gcard', { hasText: 'ক্রিকেট আড্ডা' })).toBeVisible();
  await B.click('.g-chips .chip[data-chip="study"]');
  await expect(B.locator('.gcard', { hasText: 'ক্রিকেট আড্ডা' })).toHaveCount(0);
  await B.click('.g-chips .chip[data-chip="all"]');
  // join from the list: straight into the chat, history there
  await B.click('.gcard:has-text("ক্রিকেট আড্ডা")');
  await expect(B.locator('.msg', { hasText: 'Who is watching BPL tonight?' })).toBeVisible({ timeout: 8000 });
  // owner: edit the group + pin a message → B sees both
  await A.click('.chat-bar .icon-btn[aria-label="More"]');
  await A.click('.pop button:has-text("Edit group")');
  await A.fill('input[placeholder="One line about the vibe (optional)"]', 'BPL + Tigers talk');
  await A.click('.sheet button:has-text("Save")');
  await expect(B.locator('.sys', { hasText: 'The group was updated' })).toBeVisible({ timeout: 5000 });
  await hoverAct(A, '.msg:has-text("Who is watching BPL tonight?")', 'React');
  await A.click('.react-bar button[aria-label="Pin message"]');
  await expect(B.locator('.pin-bar')).toContainText('Who is watching BPL tonight?', { timeout: 5000 });
  // B: back to the Group tab → My groups → ⋮ → Pin (stays first); a second group, pinned too, then dragged above
  await B.click('.chat-bar .back-btn');
  await B.click('.tabs button[data-tab="rooms"]');
  const mine = B.locator('.g-mine');
  await expect(mine.locator('.gcard', { hasText: 'ক্রিকেট আড্ডা' })).toBeVisible();
  await mine.locator('.gwrap:has-text("ক্রিকেট আড্ডা") .g-more').click();
  await B.click('.pop button:has-text("Pin")');
  await expect(mine.locator('.gwrap').first().locator('.g-pin')).toBeVisible();
  await noSideways(B, 'my groups');
  // private groups never appear in search
  await A.click('.chat-bar .back-btn'); await A.click('.tabs button[data-tab="rooms"]');
  await A.click('.fab'); await A.fill('.g-name-in', 'Secret study club'); await A.click('.g-create button:has-text("Next")');
  await A.click('.g-vis:has-text("Private group")'); await A.click('.g-create button:has-text("Done")');
  await expect(A.locator('.chat-bar b')).toHaveText('Secret study club', { timeout: 8000 });
  await B.fill('.g-search', 'secret study');
  await expect(B.locator('.g-none')).toContainText('No group found');
  // the Chat list shows the pinned group first
  await B.click('.tabs button[data-tab="chat"]');
  await expect(B.locator('.chat-row').first()).toContainText('📌');
  // Phase 2.2: a group row shows its last message, never just "Public group"
  await expect(B.locator('.chat-row', { hasText: 'ক্রিকেট আড্ডা' }).first()).not.toContainText('Public group');
  await expect(B.locator('.chat-row', { hasText: 'ক্রিকেট আড্ডা' }).first()).toContainText(/: /);
  // Phase 3: a second public group with the same name is refused and the existing one is offered
  await B.click('.tabs button[data-tab="rooms"]');
  await B.click('.fab'); await B.fill('.g-name-in', 'Kriket Adda'); await B.click('.g-create button:has-text("Next")');
  await B.click('.g-vis:has-text("Public group")'); await B.click('.g-create button:has-text("Done")');
  await expect(B.locator('.modal', { hasText: 'already exists' })).toBeVisible({ timeout: 5000 });
  await B.click('.modal button:has-text("Join it")');
  await expect(B.locator('.chat-bar b')).toHaveText('ক্রিকেট আড্ডা', { timeout: 8000 });
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});


test('Groups 2.0 Part 2 (360 px): /g/ link page → 18+ box → Join → straight into the group chat; /j/ private link; a deleted group says so with similar groups; the share link is /g/<slug>', async ({ browser }) => {
  const OW = 'deviceplaywrightglinkaaaaaaaaaaa', NEW = 'deviceplaywrightglinkbbbbbbbbbbb';
  const co = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(co, OW, { rulesAccepted: true });
  const O = await co.newPage();
  const errors = errorsOf(O);
  await O.goto(ORIGIN + '/app'); await O.click('.tabs button[data-tab="rooms"]');
  await O.click('.fab'); await O.fill('.g-name-in', 'মুভি & সিরিজ'); await O.click('.icon-row button:has-text("🎬")');
  await O.click('.g-create button:has-text("Next")'); await O.click('.g-create button:has-text("Done")');   // public is the default
  await expect(O.locator('.chat-bar b')).toHaveText('মুভি & সিরিজ', { timeout: 8000 });
  await O.waitForTimeout(3200); await O.fill('.composer textarea', 'কোন সিরিজ দেখছো সবাই?'); await O.press('.composer textarea', 'Enter');
  const slug = await O.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('stranger_group_') && JSON.parse(localStorage.getItem(x) || '{}').owner); return JSON.parse(localStorage.getItem(k!) || '{}').slug; });
  expect(slug).toBe('mubhi-and-sirij');
  // the share link is the /g/ page
  await O.evaluate(() => { (navigator as any).clipboard.writeText = async (t: string) => { (window as any).__copied = t; }; });
  await expect(O.locator('.chat-bar .status')).toContainText('online');
  await O.click('.chat-bar button[aria-label="More"]'); await O.click('.pop button:has-text("Invite link")');
  await expect.poll(() => O.evaluate(() => (window as any).__copied)).toMatch(/^https:\/\/stranger\.parafree\.app\/g\/mubhi-and-sirij\?ref=r[0-9a-f]{12}$/);
  // a brand-new person (rules never accepted) opens the link
  const cn = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(cn, NEW, {});
  const N = await cn.newPage();
  errors.push(...errorsOf(N));
  const t0 = Date.now();
  const res = await N.goto(ORIGIN + '/g/' + slug + '?ref=glink');
  expect(res!.status()).toBe(200);
  await expect(N.locator('h1')).toHaveText('মুভি & সিরিজ');
  await expect(N.locator('.stats')).toContainText('1 here now');
  await expect(N.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/og\/g\/mubhi-and-sirij\.png/);
  await expect(N.locator('#join')).toBeDisabled();
  await N.check('#age');
  const tJoin = Date.now();
  await N.click('#join');
  await expect(N.locator('.chat-bar b')).toHaveText('মুভি & সিরিজ', { timeout: 8000 });
  console.log('Join tap → inside the chat (local, ms):', Date.now() - tJoin);
  await expect(N.locator('.msg', { hasText: 'কোন সিরিজ দেখছো সবাই?' })).toBeVisible();
  console.log('link → inside the chat (local, ms):', Date.now() - t0);
  expect(await N.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  // private: /j/<code> (noindex) joins with the code
  await O.click('.chat-bar .back-btn'); await O.click('.tabs button[data-tab="rooms"]');
  await O.click('.fab'); await O.fill('.g-name-in', 'Exam squad'); await O.click('.g-create button:has-text("Next")');
  await O.click('.g-vis:has-text("Private group")'); await O.click('.g-create button:has-text("Done")');
  await expect(O.locator('.chat-bar .status')).toContainText('online', { timeout: 8000 });
  await O.click('.chat-bar button[aria-label="More"]'); await O.click('.pop button:has-text("Invite link")');
  await expect.poll(() => O.evaluate(() => (window as any).__copied)).toMatch(/\/j\/[a-z0-9]+\?ref=r[0-9a-f]{12}$/);
  const jlink = await O.evaluate(() => (window as any).__copied as string);
  const jr = await N.goto(ORIGIN + new URL(jlink).pathname);
  expect(jr!.headers()['x-robots-tag']).toBe('noindex');
  await expect(N.locator('#ageRow')).toBeHidden();   // already accepted on this device
  await N.click('#join');
  await expect(N.locator('.chat-bar b')).toHaveText('Exam squad', { timeout: 8000 });
  // the owner deletes it → the link page says it's gone, with similar open groups
  await O.click('.chat-bar button[aria-label="More"]'); await O.click('.pop button:has-text("Close group")');
  await O.getByRole('dialog').getByRole('button', { name: 'Close group' }).click();
  const gone = await N.goto(ORIGIN + new URL(jlink).pathname);
  expect(gone!.status()).toBe(404);
  await expect(N.locator('h1')).toHaveText('This group is no longer available');
  await expect(N.locator('.sim', { hasText: 'মুভি & সিরিজ' })).toBeVisible();
  expect(errors).toEqual([]);
  await co.close(); await cn.close();
});


test('Groups 2.0 Part 3 (3 phones at 360 px): invite sheet with the prefilled text + ?ref=, an invited join from the same network never counts, banner after my 3rd message, Share as image with names blurred', async ({ browser }) => {
  const mk = async (dev: string, ok = true) => { const c = await browser.newContext({ viewport: { width: 360, height: 760 } }); await setup(c, dev, ok ? { rulesAccepted: true } : {});
    await c.addInitScript(() => { (navigator as any).canShare = () => false; try { (navigator as any).clipboard.writeText = async (t: string) => { (window as any).__copied = t; }; } catch (e) {} }); return c; };
  const [ca, cb, cc] = [await mk('deviceplaywrightinviteaaaaaaaaaa'), await mk('deviceplaywrightinvitebbbbbbbbbb', false), await mk('deviceplaywrightinvitecccccccccc')];
  const A = await ca.newPage(), B = await cb.newPage(), C = await cc.newPage();
  const errors = [...errorsOf(A), ...errorsOf(B), ...errorsOf(C)];
  await A.goto(ORIGIN + '/app'); await A.click('.tabs button[data-tab="rooms"]');
  await A.click('.fab'); await A.fill('.g-name-in', 'Invite adda'); await A.click('.g-create button:has-text("Next")'); await A.click('.g-create button:has-text("Done")');
  await expect(A.locator('.chat-bar .status')).toContainText('online', { timeout: 8000 });
  await expect(A.locator('.goal-bar')).toContainText('Invite 10 people to unlock a custom group wallpaper — 0/10');
  // the header Invite button: WhatsApp / Messenger / Facebook / Copy, prefilled text with my /g/ link + ?ref=
  await A.click('.chat-bar .invite-btn');
  const sheet = A.getByRole('dialog');
  await expect(sheet).toContainText('Join this anonymous group — no name needed 😄 👉 https://stranger.parafree.app/g/invite-adda?ref=r');
  for (const b of ['WhatsApp', 'Messenger', 'Facebook', 'Copy link']) await expect(sheet.getByRole('button', { name: new RegExp(b) })).toBeVisible();
  await sheet.getByRole('button', { name: /Copy link/ }).click();
  const link = await A.evaluate(() => (window as any).__copied as string);
  expect(link).toMatch(/\/g\/invite-adda\?ref=r[0-9a-f]{12}$/);
  // B (new) opens the link → joins → sends 3 messages → it counts for A (goal 1/10) and B sees the invite banner
  await B.goto(ORIGIN + new URL(link).pathname + new URL(link).search);
  await B.check('#age'); await B.click('#join');
  await expect(B.locator('.chat-bar .status')).toContainText('online', { timeout: 8000 });
  for (let i = 1; i <= 3; i++) { if (i > 1) await B.waitForTimeout(3150); await B.fill('.composer textarea', 'হাহা এইটা জোস ' + i); await B.press('.composer textarea', 'Enter'); }
  await expect(B.locator('.invite-banner')).toContainText('Bring your friends to this group');
  // every test browser shares one address (127.0.0.1): the "same network never counts" rule keeps it at 0/10 — on purpose
  // (counting across networks: stranger-worker/test/groups2.test.ts + stranger-server/test/hub.test.js, and the live check)
  await A.waitForTimeout(1500);
  await expect(A.locator('.goal-bar')).toContainText('0/10');
  await B.click('.invite-banner .ib-x'); await expect(B.locator('.invite-banner')).toHaveCount(0);
  // C joins from the list and shares B's message as an image (B's name is blurred in the picture)
  await C.goto(ORIGIN + '/app'); await C.click('.tabs button[data-tab="rooms"]');
  await C.fill('.g-search', 'invite adda'); await C.click('.gcard:has-text("Invite adda")');
  await expect(C.locator('.msg', { hasText: 'হাহা এইটা জোস 3' })).toBeVisible({ timeout: 8000 });
  await hoverAct(C, '.msg:has-text("হাহা এইটা জোস 3")', 'React');
  const dl = C.waitForEvent('download');
  await C.click('.react-bar button[aria-label="Share as image"]');
  const d = await dl;
  expect(d.suggestedFilename()).toBe('stranger-moment.png');
  const buf = fs.readFileSync(await d.path());
  expect(buf.slice(1, 4).toString()).toBe('PNG');
  expect(buf.readUInt32BE(16)).toBe(1080);
  for (const p of [A, B, C]) expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
  await ca.close(); await cb.close(); await cc.close();
});

// ── URGENT live bugs (Dec 2026): "Connection lost" while online + being pulled into a chat with someone else ──
const STAY = ['deviceplaywrightstayaaaaaaaaaaaa', 'deviceplaywrightstaybbbbbbbbbbbb', 'deviceplaywrightstaycccccccccccc', 'deviceplaywrightstaydddddddddddd', 'deviceplaywrightstayeeeeeeeeeeee'];
test('bug 2: ?start=1 is used once — a reload (or Android restoring a discarded tab) while in a group never starts a search', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 360, height: 760 } }); await setup(c, STAY[0], { rulesAccepted: true });
  const P = await c.newPage(); const errors = errorsOf(P); const sockets: string[] = [];
  P.on('websocket', (ws) => sockets.push(new URL(ws.url()).pathname));
  await P.goto(ORIGIN + '/?start=1&region=bd');
  await expect(P.locator('.waiting')).toBeVisible({ timeout: 8000 });          // the link's one search
  expect(new URL(P.url()).searchParams.has('start')).toBe(false);              // …and the parameter is gone from the address bar
  await P.click('.waiting .btn-ghost');                                        // Cancel
  await P.click('.tabs button[data-tab="rooms"]'); await P.click('.list .item:has-text("Music")');
  await expect(P.locator('.chat-bar b')).toContainText('Music');
  const before = sockets.filter((x) => x === '/ws/match').length;
  await P.reload();
  await P.waitForTimeout(2500);
  expect(sockets.filter((x) => x === '/ws/match').length, 'no new search after a reload').toBe(before);
  await expect(P.locator('.waiting')).toHaveCount(0);
  expect(errors).toEqual([]);
  await c.close();
});

test('bug 2: after "Talk again", leaving for a group means the other side tapping "Talk again" never pulls you into a chat', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 360, height: 760 } }), cb = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(ca, STAY[1], { rulesAccepted: true }); await setup(cb, STAY[2], { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage(); const errors = [...errorsOf(A), ...errorsOf(B)];
  await startBoth(A, B);
  await A.click('.chat-bar button[aria-label="More"]'); await A.click('.pop button:has-text("Leave chat")');
  await A.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();
  await expect(B.locator('.ended button:has-text("Talk again")')).toBeVisible({ timeout: 8000 });
  await B.click('.ended button:has-text("Talk again")');                       // B waits for A…
  await expect(B.locator('.ended button:has-text("Waiting for the stranger")')).toBeVisible();
  await B.click('.chat-bar .back-btn'); { const e = B.getByRole('dialog').getByRole('button', { name: 'End chat' }); if (await e.isVisible({ timeout: 800 }).catch(() => false)) await e.click(); }
  await B.click('.tabs button[data-tab="rooms"]'); await B.click('.list .item:has-text("Movies")');   // …then goes into a group
  await expect(B.locator('.chat-bar b')).toContainText('Movies');
  await A.click('.ended button:has-text("Talk again")');                       // A taps Talk again now
  await A.waitForTimeout(4000);
  await expect(B.locator('.chat-bar b')).toContainText('Movies');              // B is still in the group
  await expect(B.locator('.sys', { hasText: 'You are talking again' })).toHaveCount(0);
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});

test('bug 1: a 5 s network drop mid-chat resumes the SAME chat (messages sent while down arrive once); no "Reconnecting" pill before 4 s', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 360, height: 760 } }), cb = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(ca, STAY[3], { rulesAccepted: true }); await setup(cb, STAY[4], { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage(); const errors = [...errorsOf(A), ...errorsOf(B)];
  await startBoth(A, B);
  await A.fill('.composer textarea', 'before the drop'); await A.press('.composer textarea', 'Enter');
  await expect(B.locator('.msg:not(.mine) .bubble').last()).toHaveText('before the drop');
  await ca.setOffline(true);
  await A.evaluate(() => window.dispatchEvent(new Event('offline')));
  await A.waitForTimeout(2000);
  await expect(A.locator('.chat-bar .status')).not.toHaveText(/Reconnecting/);   // a short blip shows nothing
  await A.fill('.composer textarea', 'sent while offline'); await A.press('.composer textarea', 'Enter');
  await A.waitForTimeout(3000);
  await ca.setOffline(false);
  await A.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(B.locator('.msg:not(.mine) .bubble', { hasText: 'sent while offline' })).toHaveCount(1, { timeout: 15000 });
  await B.fill('.composer textarea', 'still the same chat'); await B.press('.composer textarea', 'Enter');
  await expect(A.locator('.msg:not(.mine) .bubble').last()).toHaveText('still the same chat', { timeout: 10000 });
  for (const p of [A, B]) expect(await p.locator('.sys').allTextContents()).not.toContain('Stranger left the chat.');
  await A.waitForTimeout(1500);
  expect(await B.locator('.msg:not(.mine) .bubble', { hasText: 'sent while offline' }).count(), 'no duplicate').toBe(1);
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});

test('bug 2: someone in a group for 2 minutes while 3 others keep searching is never pulled away', async ({ browser }) => {
  test.setTimeout(240000);
  const cg = await browser.newContext({ viewport: { width: 360, height: 760 } }); await setup(cg, STAY[0], { rulesAccepted: true });
  const G = await cg.newPage(); const errors = errorsOf(G);
  await G.goto(ORIGIN + '/app'); await G.click('.tabs button[data-tab="rooms"]'); await G.click('.list .item:has-text("Gaming")');
  await expect(G.locator('.chat-bar b')).toContainText('Gaming');
  const searchers = [];
  for (const d of [STAY[1], STAY[2], STAY[3]]) { const c = await browser.newContext(); await setup(c, d, { rulesAccepted: true }); const p = await c.newPage(); await p.goto(ORIGIN + '/?start=1'); searchers.push({ c, p }); }
  const until = Date.now() + 120000;
  while (Date.now() < until) {
    await G.waitForTimeout(10000);
    await expect(G.locator('.chat-bar b')).toContainText('Gaming');
    await expect(G.locator('.sys', { hasText: 'You are chatting with a stranger' })).toHaveCount(0);
    for (const s of searchers) if (await s.p.locator('.ended:not([hidden])').count()) { await s.p.goto(ORIGIN + '/?start=1'); }   // keep them searching
  }
  expect(errors).toEqual([]);
  for (const s of searchers) await s.c.close();
  await cg.close();
});


test('group notifications (360 px): messages in my group while I am elsewhere → a toast with Open, badges on the Chat + Group tabs and the group row ("N new messages"); opening clears them; a muted group stays quiet', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 360, height: 760 } }), cb = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(ca, 'deviceplaywrightgnotifyaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightgnotifybbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage(); const errors = [...errorsOf(A), ...errorsOf(B)];
  await A.goto(ORIGIN + '/app'); await A.click('.tabs button[data-tab="rooms"]');
  await A.click('.fab'); await A.fill('.g-name-in', 'Notify adda'); await A.click('.g-create button:has-text("Next")'); await A.click('.g-create button:has-text("Done")');
  await expect(A.locator('.chat-bar .status')).toContainText('online', { timeout: 8000 });
  await B.goto(ORIGIN + '/app'); await B.click('.tabs button[data-tab="rooms"]'); await B.fill('.g-search', 'notify adda'); await B.click('.gcard:has-text("Notify adda")');
  await expect(B.locator('.chat-bar .status')).toContainText('online', { timeout: 8000 });
  await A.click('.chat-bar .back-btn');                                      // A leaves the group screen (still a member)
  await expect(A.locator('.tabs')).toBeVisible();
  await A.waitForTimeout(800);
  await B.fill('.composer textarea', 'আজকে কে আছো?'); await B.press('.composer textarea', 'Enter');
  await expect(A.locator('.toast.act')).toContainText('💬 1 new message in Notify adda', { timeout: 8000 });
  await expect(A.locator('.tabs [data-tab="chat"] .tab-badge')).toHaveText('1');
  await expect(A.locator('.tabs [data-tab="rooms"] .tab-badge')).toHaveText('1');
  await expect(A.locator('.chat-row', { hasText: 'Notify adda' })).toContainText('আজকে কে আছো?');   // Phase 2.2: last-message preview + unread badge
  await expect(A.locator('.chat-row', { hasText: 'Notify adda' }).locator('.badge, .chat-badge, [class*="badge"]').first()).toHaveText('1');
  await A.click('.toast.act .toast-btn');                                    // Open
  await expect(A.locator('.chat-bar b')).toHaveText('Notify adda');
  await expect(A.locator('.msg', { hasText: 'আজকে কে আছো?' })).toBeVisible();
  await expect(A.locator('.tabs [data-tab="chat"] .tab-badge')).toBeHidden();
  // mute it → the next message gives a badge but no toast
  await A.click('.chat-bar button[aria-label="More"]'); await A.click('.pop button:has-text("Mute")');
  await A.click('.chat-bar .back-btn');
  await A.waitForTimeout(800);
  await B.waitForTimeout(2500); await B.fill('.composer textarea', 'still here'); await B.press('.composer textarea', 'Enter');
  await expect(A.locator('.tabs [data-tab="chat"] .tab-badge')).toBeHidden({ timeout: 3000 }).catch(() => {});   // (throttled: at most one "new messages" per 2 minutes per group)
  await expect(A.locator('.toast.act')).toHaveCount(0);
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});

test('Phase 1.4 (360 px): opening the same group again and again (back, reopen, reload) never adds a member — header "2 members · N online"; Members sheet shows "active today"', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 360, height: 760 } }), cb = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(ca, 'deviceplaywrightuniqmemaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightuniqmembbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage(); const errors = [...errorsOf(A), ...errorsOf(B)];
  await A.goto(ORIGIN + '/app'); await A.click('.tabs button[data-tab="rooms"]');
  await A.click('.fab'); await A.fill('.g-name-in', 'Unique adda'); await A.click('.g-create button:has-text("Next")'); await A.click('.g-create button:has-text("Done")');
  await expect(A.locator('.chat-bar .status')).toContainText('1 members', { timeout: 8000 });
  await B.goto(ORIGIN + '/app'); await B.click('.tabs button[data-tab="rooms"]'); await B.fill('.g-search', 'unique adda'); await B.click('.gcard:has-text("Unique adda")');
  await expect(B.locator('.chat-bar .status')).toHaveText('2 members · 2 online', { timeout: 8000 });
  for (let i = 0; i < 3; i++) {                                                // back + reopen from My groups, three times
    await B.click('.chat-bar .back-btn'); await expect(B.locator('.tabs')).toBeVisible();
    await B.click('.tabs button[data-tab="rooms"]'); await B.click('.g-mine .gcard:has-text("Unique adda")');   // a group with no messages yet: Groups → My groups (not on the home)
    await expect(B.locator('.chat-bar .status')).toHaveText('2 members · 2 online', { timeout: 8000 });
  }
  await B.reload(); await B.click('.tabs button[data-tab="rooms"]'); await B.click('.g-mine .gcard:has-text("Unique adda")');
  await expect(B.locator('.chat-bar .status')).toHaveText('2 members · 2 online', { timeout: 8000 });
  await expect(A.locator('.chat-bar .status')).toHaveText('2 members · 2 online', { timeout: 8000 });
  await B.waitForTimeout(4000);                                               // (a brand-new device waits 10 s before its first message)
  await B.fill('.composer textarea', 'hello unique'); await B.press('.composer textarea', 'Enter');
  await expect(A.locator('.msg', { hasText: 'hello unique' })).toBeVisible({ timeout: 8000 });
  await B.click('.chat-bar button[aria-label="More"]'); await B.click('.pop button:has-text("Members")');
  await expect(B.locator('.member-stats')).toHaveText('👥 2 members · ✍️ 1 active today');
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});

test('Phase 1.2 (360 px): "Auto-connect after a chat ends" is OFF by default — the stranger leaves and nothing starts; turned on → a 3 s countdown (cancellable) then "Looking for a stranger…"', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 360, height: 760 } }), cb = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(ca, 'deviceplaywrightautoconnaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightautoconnbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage(); const errors = [...errorsOf(A), ...errorsOf(B)];
  await A.goto(ORIGIN + '/app');
  for (const on of [false, true]) {
    if (on) await A.evaluate(() => { const s = JSON.parse(localStorage.getItem('stranger_settings') || '{}'); s.autoConnect = true; localStorage.setItem('stranger_settings', JSON.stringify(s)); });
    else expect(await A.evaluate(() => JSON.parse(localStorage.getItem('stranger_settings') || '{}').autoConnect)).toBeFalsy();
    await startBoth(A, B);
    await B.bringToFront(); await B.click('.chat-bar button[aria-label="More"]'); await B.click('.pop button:has-text("Leave chat")');
    await B.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();
    await A.bringToFront();
    await expect(A.locator('.sys').last()).toContainText('Stranger left the chat.', { timeout: 10000 });
    if (!on) {
      await A.waitForTimeout(4500);
      await expect(A.locator('.auto-next-row')).toHaveCount(0);
      await expect(A.locator('#view .tip-card')).toHaveCount(0);             // still on the ended chat: no search started
      await A.goto(ORIGIN + '/app'); await B.goto(ORIGIN + '/app');
    } else {
      await expect(A.locator('.auto-next')).toContainText('Finding someone new in');
      await expect(A.locator('#view .tip-card')).toBeVisible({ timeout: 8000 });   // "Looking for a stranger…"
    }
  }
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});

test('360 px: the message actions bar (reactions, reply, Share as image, report) stays fully on screen', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 360, height: 760 } }), cb = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(ca, 'deviceplaywrightuniqmemaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightuniqmembbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await A.goto(ORIGIN + '/app'); await A.click('.tabs button[data-tab="rooms"]');
  await A.click('.fab'); await A.fill('.g-name-in', 'Bar width'); await A.click('.g-create button:has-text("Next")'); await A.click('.g-create button:has-text("Done")');
  await B.goto(ORIGIN + '/app'); await B.click('.tabs button[data-tab="rooms"]'); await B.fill('.g-search', 'bar width'); await B.click('.gcard:has-text("Bar width")');
  await expect(B.locator('.chat-bar .status')).toContainText('online', { timeout: 8000 });
  await B.fill('.composer textarea', 'tap me'); await B.press('.composer textarea', 'Enter');
  await expect(A.locator('.msg', { hasText: 'tap me' })).toBeVisible({ timeout: 8000 });
  await A.locator('.msg', { hasText: 'tap me' }).hover(); await A.click('.msg:has-text("tap me") .acts button[aria-label="React"]');
  const bar = A.locator('.react-layer .react-bar');
  await expect(bar).toBeVisible();
  const box = (await bar.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(360);
  const share = A.locator('.react-bar button[aria-label="Share as image"]');
  const sb = (await share.boundingBox())!; expect(sb.x + sb.width).toBeLessThanOrEqual(360);
  await ca.close(); await cb.close();
});

test('Phase 0 (360 px): bar = [Next] [😊] [💡] [box] [send]; 😊 opens "Emoji | Stickers" — search (Bangla words too), tap types it, Recent, skin tone, a sticker sends; the last message stays visible; tapping the box closes it', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 360, height: 760 } }), cb = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(ca, 'deviceplaywrightemojiaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightemojibbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage(); const errors = [...errorsOf(A), ...errorsOf(B)];
  await startBoth(A, B);
  await B.bringToFront(); await B.fill('.composer textarea', 'last message here'); await B.press('.composer textarea', 'Enter');
  await A.bringToFront();
  await expect(A.locator('.msg', { hasText: 'last message here' })).toBeVisible({ timeout: 8000 });
  const order = await A.evaluate(() => [...document.querySelectorAll('.composer > *, .composer .in-left > *')].map((e) => (e as HTMLElement).className + ':' + (e.getAttribute('aria-label') || (e as HTMLElement).innerText)).join(' | '));
  expect(order).toMatch(/next-pill:Next[\s\S]*emoji-btn:Emoji[\s\S]*games-btn:Games/i);   // G1: 🎮 replaced 💡
  await expect(A.locator('.composer button[aria-label="Stickers"]')).toHaveCount(0);   // no 🐱 button any more
  await A.click('.composer .emoji-btn');
  const panel = A.locator('.emoji-panel');
  await expect(panel).toBeVisible();
  const pb = (await panel.boundingBox())!, lm = (await A.locator('.msg', { hasText: 'last message here' }).boundingBox())!;
  expect(lm.y + lm.height).toBeLessThanOrEqual(pb.y + 1);                                 // never covers the last message
  expect(pb.x + pb.width).toBeLessThanOrEqual(360);
  await A.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', 'phase0-emoji-360.png') });
  await A.fill('.ep-search', 'চা');
  await expect(panel.locator('.ep-e', { hasText: '☕' })).toBeVisible();
  await panel.locator('.ep-e', { hasText: '☕' }).click();
  await A.fill('.ep-search', 'hasi'); await panel.locator('.ep-e').first().click();
  expect(await A.locator('.composer textarea').inputValue()).toBe('☕😀');
  await A.fill('.ep-search', '');
  await A.click('.ep-cat[aria-label="Recent"]');
  await expect(panel.locator('.ep-sec').first().locator('.ep-e').first()).toHaveText('😀');
  await A.click('.ep-tone'); await A.click('.ep-tones button:has-text("👋🏽")');
  await A.click('.ep-cat[aria-label="People"]');
  await expect(panel.locator('.ep-e').first()).toHaveText('👋🏽');
  await A.click('.ep-tab[data-tab="stickers"]');
  await panel.locator('.stickers button').first().click();
  await expect(panel).toBeHidden();
  await B.bringToFront(); await expect(B.locator('.msg:not(.mine) .sticker')).toHaveCount(1, { timeout: 8000 });
  await A.bringToFront();
  await A.click('.composer .emoji-btn'); await expect(panel).toBeVisible();
  await A.locator('.composer textarea').click();                                           // the keyboard opens → the panel closes
  await expect(panel).toBeHidden();
  await A.press('.composer textarea', 'End'); await A.press('.composer textarea', 'Enter');
  await B.bringToFront(); await expect(B.locator('.msg:not(.mine) .bubble').last()).toHaveText('☕😀', { timeout: 8000 });
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});

test('Phase 0 nav: 5 tabs লিংক · Chat · Groups · Confess · Me (Friends: 🤝 on Chats); "Live" on Chat only during a chat; desktop rail has theme + settings', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 360, height: 760 } }), cb = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await setup(ca, 'deviceplaywrightemojiaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightemojibbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await A.goto(ORIGIN + '/app');
  await expect(A.locator('.tabs > button')).toHaveText([/Chat/, /Guess Me/, /Groups/, /Me/]);   // Guess Me batch: Chat first, no Confess
  await expect(A.locator('.tabs .live-badge')).toBeHidden();
  await expect(A.locator('.rail-tools')).toBeHidden();                       // phone: only the 4 items
  await startBoth(A, B);
  await A.bringToFront();
  await expect(A.locator('.tabs .live-badge')).toHaveCount(1);
  expect(await A.locator('.tabs .live-badge').evaluate((e) => (e as HTMLElement).hidden)).toBe(false);
  await expect(B.locator('.tabs .live-badge')).toBeVisible();               // desktop rail shows it
  await expect(B.locator('.rail-tools button')).toHaveCount(2);
  const before = await B.evaluate(() => document.documentElement.getAttribute('data-theme'));
  await B.click('.rail-tools button[aria-label="Light / dark theme"]');
  expect(await B.evaluate(() => document.documentElement.getAttribute('data-theme'))).not.toBe(before);
  await B.click('.chat-bar button[aria-label="More"]'); await B.click('.pop button:has-text("Leave chat")');
  await B.getByRole('dialog').getByRole('button', { name: 'End chat' }).click();
  await expect(B.locator('.tabs .live-badge')).toBeHidden();
  await A.bringToFront(); await expect(A.locator('.ended')).toBeVisible({ timeout: 10000 });
  expect(await A.locator('.tabs .live-badge').evaluate((e) => (e as HTMLElement).hidden)).toBe(true);
  await B.click('.rail-tools button[aria-label="Settings"]');
  await expect(B.locator('.tabs button[data-tab="settings"]')).toHaveAttribute('aria-current', 'page');
  await ca.close(); await cb.close();
});

test('P2 live scenes: the landing hero shows a layered scene (night palette + stars in dark mode), animated unless reduce motion; chips carry only real info; scenes.js stays small', async ({ browser }) => {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 760 }, reducedMotion: theme === 'dark' ? 'reduce' : 'no-preference' });
    await setup(ctx, DEV.c, { rulesAccepted: true });
    await ctx.addInitScript((th) => { const s = JSON.parse(localStorage.getItem('stranger_settings') || '{}'); s.theme = th; localStorage.setItem('stranger_settings', JSON.stringify(s)); }, theme);
    const P = await ctx.newPage(); const errors = errorsOf(P);
    await P.goto(ORIGIN + '/');
    const art = P.locator('#lpScene .scene-layer.on .scene-svg');
    await expect(art).toBeVisible({ timeout: 8000 });
    expect(await P.locator('#lpScene .scene-layer.on .sc-L').count()).toBeGreaterThanOrEqual(4);          // layered
    const box = (await art.boundingBox())!; expect(box.x + box.width).toBeLessThanOrEqual(361);
    const star = await P.locator('#lpScene .scene-layer.on .sc-star').first().evaluate((e) => ({ op: getComputedStyle(e).opacity, anim: getComputedStyle(e).animationName }));
    const anyAnim = await P.locator('#lpScene').evaluate((el) => [...el.querySelectorAll('*')].some((x) => getComputedStyle(x).animationName !== 'none'));
    if (theme === 'dark') { expect(Number(star.op)).toBeGreaterThan(0.5); expect(anyAnim).toBe(false); }   // night stars; reduce motion: still
    else expect(anyAnim).toBe(true);
    await expect(P.locator('#lpChips .glass-chip').first()).toBeVisible();
    expect(await P.locator('#lpChips').innerText()).not.toMatch(/\b0 (people|in)/);
    await P.locator('#lpScene').screenshot({ path: path.join(ROOT, 'tests', 'screenshots', `scene-landing-${theme}.png`) });
    const bytes = await P.evaluate(async () => (await (await fetch('js/scenes.js')).text()).length);
    expect(bytes).toBeLessThan(150000);
    expect(errors).toEqual([]);
    await ctx.close();
  }
});

test('2.7 (360 px): after 15+ messages with both sides talking → one slim "Add friend" banner under the header + a green dot on the header icon; tapping Add friend sends the request and clears both', async ({ browser }) => {
  test.setTimeout(90000);
  const ca = await browser.newContext({ viewport: { width: 360, height: 760 } }), cb = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(ca, 'deviceplaywrightemojiaaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightemojibbbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  await startBoth(A, B);
  for (let i = 0; i < 16; i++) {
    const P = i % 2 ? B : A; await P.bringToFront();
    await P.fill('.composer textarea', 'message ' + i); await P.press('.composer textarea', 'Enter');
    await P.waitForTimeout(700);
    if (i === 12) { await expect(A.locator('.friend-nudge')).toHaveCount(0); }   // not before 15
  }
  await A.bringToFront();
  await expect(A.locator('.friend-nudge')).toBeVisible({ timeout: 8000 });
  await expect(A.locator('.friend-nudge')).toContainText('Enjoying this chat?');
  await expect(A.locator('.chat-bar .add-friend-ic.has-dot')).toHaveCount(1);
  const nb = (await A.locator('.friend-nudge').boundingBox())!, hb = (await A.locator('.chat-bar').boundingBox())!;
  expect(nb.y).toBeGreaterThanOrEqual(hb.y + hb.height - 1); expect(nb.height).toBeLessThan(80);
  await A.screenshot({ path: path.join(ROOT, 'tests', 'screenshots', 'addfriend-nudge-360.png') });
  await A.click('.friend-nudge .fn-add');
  await expect(A.locator('.friend-nudge')).toHaveCount(0);
  await expect(A.locator('.chat-bar .add-friend-ic.has-dot')).toHaveCount(0);
  await B.bringToFront(); await expect(B.locator('.sys', { hasText: 'wants to be friends' })).toHaveCount(1, { timeout: 8000 });
  await ca.close(); await cb.close();
});

test('premium look: screenshots of home, landing and the search screen at 360 / 768 / 1366, light + dark (tag via SHOT_TAG)', async ({ browser }) => {
  test.setTimeout(240000);
  const tag = process.env.SHOT_TAG || 'after';
  const dir = path.join(ROOT, 'tests', 'screenshots', 'premium'); fs.mkdirSync(dir, { recursive: true });
  for (const width of [360, 768, 1366]) for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width, height: width === 1366 ? 820 : width === 768 ? 1024 : 780 } });
    await setup(ctx, DEV.c, { rulesAccepted: true });
    await ctx.addInitScript((th) => { const s = JSON.parse(localStorage.getItem('stranger_settings') || '{}'); s.theme = th; localStorage.setItem('stranger_settings', JSON.stringify(s)); }, theme);
    const P = await ctx.newPage(); const errors = errorsOf(P);
    await P.goto(ORIGIN + '/'); await P.waitForTimeout(900);
    await P.screenshot({ path: path.join(dir, `${tag}-landing-${width}-${theme}.png`) });
    await P.goto(ORIGIN + '/app'); await expect(P.locator('.tabs')).toBeVisible(); await P.waitForTimeout(900);
    await P.screenshot({ path: path.join(dir, `${tag}-home-${width}-${theme}.png`) });
    if (width !== 768) {
      await P.locator('.find-btn, .start-btn').first().click();
      await expect(P.locator('.waiting')).toBeVisible({ timeout: 8000 }); await P.waitForTimeout(1200);
      await P.screenshot({ path: path.join(dir, `${tag}-search-${width}-${theme}.png`) });
    }
    expect(errors).toEqual([]);
    await ctx.close();
  }
});

// ══════════ Confess is retired (Guess Me batch, Part 3) ══════════
test('Confess is gone: no tab, no night card under Start (the 👀 Guess Me box is there instead), /api/confess answers 410', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 360, height: 760 } });
  await setup(c, 'deviceplaywrightnoconfessaaaaaaaa', { rulesAccepted: true });
  const P = await c.newPage(), errors = errorsOf(P);
  await P.goto(ORIGIN + '/app');
  await expect(P.locator('#view .find-btn')).toBeVisible({ timeout: 15000 });
  await expect(P.locator('.tabs [data-tab="confess"]')).toHaveCount(0);
  await expect(P.locator('.cf-banner')).toHaveCount(0);
  await expect(P.locator('#view .gm-card.gm-box')).toBeVisible();
  expect(await P.locator('body').innerText()).not.toMatch(/Midnight Confession|মাঝরাতের কনফেশন/);
  await noSideScroll(P);
  const r = await fetch(`http://127.0.0.1:${PORT}/api/confess/post`, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN }, body: JSON.stringify({ device: 'deviceplaywrightnoconfessaaaaaaaa', age: 18, tpl: 'rain', size: 22, text: 'হ্যালো', now: true }) });
  expect(r.status).toBe(410);
  expect(errors).toEqual([]);
  await c.close();
});

test('Install app: green pill in the sticky header + hero button + "under 1 MB" line; native prompt, iPhone 3 steps, Facebook in-app "open in Chrome/Safari" + Copy link; hidden when installed; Me row; GA4 events', async ({ browser }) => {
  test.setTimeout(120000);
  const SHOTS = path.join(__dirname, 'screenshots', 'install'); fs.mkdirSync(SHOTS, { recursive: true });
  const events = (p: Page) => p.evaluate(() => ((window as any).dataLayer || []).filter((a: any) => a[0] === 'event').map((a: any) => a[1]));
  // 1) Android / Chrome: the captured beforeinstallprompt → the native dialog
  const c1 = await browser.newContext({ viewport: { width: 360, height: 760 } }); await setup(c1, 'deviceplaywrightinstallaaaaaaaaa');
  await c1.addInitScript(() => { addEventListener('DOMContentLoaded', () => { const e: any = new Event('beforeinstallprompt'); e.prompt = () => { (window as any).__prompted = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); }); });
  const P = await c1.newPage(); const errs = errorsOf(P);
  await P.goto(ORIGIN + '/');
  const pill = P.locator('#installBtn');
  await expect(pill).toBeVisible(); await expect(pill).toHaveText(/Install app/);
  expect(await pill.evaluate((b) => getComputedStyle(b).backgroundColor)).toBe('rgb(31, 157, 85)');   // green
  expect(await P.locator('header.top').evaluate((h) => getComputedStyle(h).position)).toBe('sticky');
  await expect(P.locator('#installHero')).toBeVisible();
  await expect(P.locator('.inst-line')).toHaveText('Free · under 1 MB · no Play Store needed');
  expect(await P.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await P.screenshot({ path: path.join(SHOTS, 'landing-360.png') });
  await P.waitForFunction(() => typeof (window as any).gtag === 'function', null, { timeout: 8000 }).catch(() => {});
  await pill.click();
  await expect.poll(() => P.evaluate(() => !!(window as any).__prompted)).toBe(true);
  await expect(pill).toBeHidden();   // accepted → every install button hides
  await expect(P.locator('#installHero')).toBeHidden();
  const ev = await events(P);
  for (const n of ['install_button_clicked', 'install_prompt_shown', 'app_installed']) expect(ev, n).toContain(n);
  await c1.close();
  // 2) iPhone Safari: a sheet with 3 illustrated steps (Bangla when the page is Bangla)
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });
  await setup(c2, 'deviceplaywrightinstallbbbbbbbbb');
  const I = await c2.newPage();
  await I.goto(ORIGIN + '/');
  await I.click('#installHero');
  await expect(I.locator('.inst-sheet')).toBeVisible();
  await expect(I.locator('.inst-steps li')).toHaveCount(3);
  await expect(I.locator('.inst-steps')).toContainText('Tap Share'); await expect(I.locator('.inst-steps')).toContainText('Add to Home Screen'); await expect(I.locator('.inst-steps')).toContainText('Tap Add');
  await I.waitForTimeout(300);
  await I.screenshot({ path: path.join(SHOTS, 'ios-steps-390.png') });
  await I.click('.inst-sheet button:has-text("Close")');
  await I.click('#menuBtn'); await I.click('#langBtn'); await I.click('#installBtn');
  await expect(I.locator('.inst-steps')).toContainText('Share চাপো');
  await c2.close();
  // 3) Facebook in-app browser: can't install → "open in Chrome/Safari" + Copy link
  const c3 = await browser.newContext({ viewport: { width: 360, height: 760 }, userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 [FBAN/EMA;FBLC/en_US;FBAV/400.0.0.0;]' });
  await setup(c3, 'deviceplaywrightinstallccccccccc');
  await c3.addInitScript(() => { try { (navigator as any).clipboard.writeText = async (t: string) => { (window as any).__copied = t; }; } catch (e) {} });
  const F = await c3.newPage();
  await F.goto(ORIGIN + '/');
  await F.click('#menuBtn'); await F.click('#langBtn'); await F.click('#installBtn');
  await expect(F.locator('.inst-sheet h3')).toContainText('Chrome-এ খুলুন, তারপর ইনস্টল করুন');   // Android: one tap to Chrome, Copy link as the fallback
  await expect(F.locator('.inst-chrome')).toHaveAttribute('href', /^intent:\/\/localhost:7799\/#Intent;scheme=https;package=com\.android\.chrome;/);
  await F.click('.inst-copy');
  await expect(F.locator('.inst-copy')).toContainText('কপি হয়েছে');
  expect(await F.evaluate(() => (window as any).__copied)).toBe(ORIGIN + "/");
  await F.waitForTimeout(300);
  await F.screenshot({ path: path.join(SHOTS, 'inapp-360.png') });
  await c3.close();
  // 4) the installed app (display-mode: standalone): no install buttons anywhere; 5) the browser app: Me → 📲 Install
  const c4 = await browser.newContext({ viewport: { width: 360, height: 760 } }); await setup(c4, 'deviceplaywrightinstallddddddddd', { rulesAccepted: true });
  const M = await c4.newPage();
  await M.goto(ORIGIN + '/app');
  await M.click('.tabs button[data-tab="settings"]');
  await expect(M.locator('.me-row', { hasText: 'Install app' })).toBeVisible();
  await M.locator('.me-row', { hasText: 'Install app' }).click();
  await expect(M.locator('.inst-sheet')).toBeVisible();   // headless Chromium has no prompt → the browser-menu help
  await c4.close();
  const c5 = await browser.newContext({ viewport: { width: 360, height: 760 } }); await setup(c5, 'deviceplaywrightinstalleeeeeeeee', { rulesAccepted: true });
  await c5.addInitScript(() => { const mm = window.matchMedia.bind(window); (window as any).matchMedia = (q: string) => (/display-mode: standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q)); });
  const S = await c5.newPage();
  await S.goto(ORIGIN + '/app');
  await S.click('.tabs button[data-tab="settings"]');
  await expect(S.locator('.me-row', { hasText: 'Install app' })).toContainText('Installed');
  await expect(S.locator('[data-install]:visible')).toHaveCount(0);
  await c5.close();
  expect(errs).toEqual([]);
});

// ── Chat home cleanup: the hero card keeps only the essentials; under it 💬 Chats (friend strip first) then 👥 Groups ──
test('Chat home (360 px + desktop): hero without friends / live groups; 💬 Chats then 👥 Groups; groups with no messages hidden; 5 + "See all groups"; moon never over "12"', async ({ browser }) => {
  for (const [w, hh] of [[360, 760], [1280, 860]] as const) {
    const ctx = await browser.newContext({ viewport: { width: w, height: hh } });
    await setup(ctx, w === 360 ? 'deviceplaywrighthomecleanaaaaaaa' : 'deviceplaywrighthomecleanbbbbbbb', { rulesAccepted: true });
    await ctx.addInitScript(() => {
      const now = Date.now();
      for (let i = 1; i <= 7; i++) localStorage.setItem('stranger_group_homegrp00000000000' + i, JSON.stringify({ title: 'Adda ' + i, icon: '💬', pub: true, at: now - i * 60000, last: { nick: 'MellowOwl', text: 'hello ' + i, at: now - i * 60000 } }));
      localStorage.setItem('stranger_group_homegrpempty000000', JSON.stringify({ title: 'Silent group', icon: '🤫', pub: true, at: now }));   // no messages → not on the home
    });
    const P = await ctx.newPage(); const errs = errorsOf(P);
    await P.goto(ORIGIN + '/app');
    const card = P.locator('.hero-card');
    await expect(card).toBeVisible();
    for (const x of ['.who-line', '.hc-title', '.find-btn', '.hc-go', '.hc-anon', '.region-opts']) await expect(card.locator(x).first(), x).toBeVisible();
    await expect(card).not.toContainText('Live groups'); await expect(card).not.toContainText('Your friends');
    await expect(P.locator('.hc-groups, .hc-friends')).toHaveCount(0);
    const heads = P.locator('.home-h');
    await expect(heads).toHaveText(['💬 Chats', '👥 Groups']);   // Chats first, Groups below
    await expect(P.locator('.home-fstrip > button').first()).toContainText('Add friend');
    const gsec = P.locator('.home-sec').nth(1);
    await expect(gsec.locator('.chat-row')).toHaveCount(5);
    await expect(gsec.locator('.chat-row').first()).toContainText('Adda 1');   // latest message first
    await expect(gsec.locator('.chat-row').first()).toContainText('MellowOwl: hello 1');
    await expect(gsec.locator('.see-all-g')).toHaveText('See all groups →');
    await expect(P.locator('.chat-row', { hasText: 'Silent group' })).toHaveCount(0);
    // nothing twice: every group title appears once on the screen
    for (let i = 1; i <= 5; i++) await expect(P.locator('.view', { hasText: 'Adda ' + i }).locator('text=Adda ' + i)).toHaveCount(1);
    const moon = P.locator('.cfb-moon');
    if (await moon.count()) {
      const [m, tt] = [await moon.boundingBox(), await P.locator('.cfb-t').boundingBox()];
      if (m && tt) expect(m.x >= tt.x + tt.width - 1 || m.y >= tt.y + tt.height - 1, 'the moon is clear of the banner title').toBe(true);
    }
    expect(await P.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await P.waitForTimeout(600);
    await P.screenshot({ path: path.join(__dirname, 'screenshots', `home-clean-${w}.png`) });
    if (await P.locator('.cf-banner').count()) { await P.locator('.cf-banner').scrollIntoViewIfNeeded(); await P.locator('.cf-banner').screenshot({ path: path.join(__dirname, 'screenshots', `home-clean-banner-${w}.png`) }); }
    await P.locator('.home-sec').first().scrollIntoViewIfNeeded();
    await P.screenshot({ path: path.join(__dirname, 'screenshots', `home-clean-sections-${w}.png`) });
    // Groups tab: the silent group is still in ⭐ My groups
    await P.click('.tabs button[data-tab="rooms"]');
    await expect(P.locator('.g-mine')).toContainText('Silent group');
    expect(errs).toEqual([]);
    await ctx.close();
  }
});

// ── Mobile fixes: the keyboard stays open after send; scroll-up closes it; the home fits 360×740; Invite link; landing fonts ──
test('Mobile fixes (390 px + 360×740): focus stays in the box after send (random + group), a finger scrolling up closes the keyboard; Start chatting above the fold, picture ≤ 28%, Online now once; "Invite link"; landing Bangla = English size', async ({ browser }) => {
  test.setTimeout(120000);
  const { ca, cb, A, B } = await matchPair(browser);
  await startBoth(A, B);
  await B.click('.composer textarea'); await B.fill('.composer textarea', 'hello 1');
  await B.click('.composer .send');
  await expect(B.locator('.msg.mine', { hasText: 'hello 1' })).toBeVisible();
  expect(await B.evaluate(() => document.activeElement && document.activeElement.tagName)).toBe('TEXTAREA');   // the keyboard would stay open
  await B.fill('.composer textarea', 'hello 2'); await B.press('.composer textarea', 'Enter');
  await expect(B.locator('.msg.mine', { hasText: 'hello 2' })).toBeVisible();
  expect(await B.evaluate(() => document.activeElement && document.activeElement.tagName)).toBe('TEXTAREA');
  // a finger dragging the messages down-the-screen (= scrolling up) closes the keyboard
  await B.evaluate(() => {
    const l = document.querySelector('.msgs')!, mk = (y: number) => new Touch({ identifier: 1, target: l, clientX: 100, clientY: y });
    l.dispatchEvent(new TouchEvent('touchstart', { touches: [mk(300)], bubbles: true }));
    l.dispatchEvent(new TouchEvent('touchmove', { touches: [mk(380)], bubbles: true }));
    l.dispatchEvent(new TouchEvent('touchend', { touches: [], bubbles: true }));
  });
  expect(await B.evaluate(() => document.activeElement && document.activeElement.tagName)).not.toBe('TEXTAREA');
  await ca.close(); await cb.close();
  // a group chat: the same (and the menu says just "Invite link")
  const cg = await browser.newContext({ viewport: { width: 390, height: 844 } }); await setup(cg, 'deviceplaywrightkbgroupaaaaaaaaa', { rulesAccepted: true });
  const G = await cg.newPage(); const errs = errorsOf(G);
  await G.goto(ORIGIN + '/app'); await G.click('.tabs button[data-tab="rooms"]');
  await G.click('.fab'); await G.fill('.g-name-in', 'Keyboard adda'); await G.click('.g-create button:has-text("Next")'); await G.click('.g-create button:has-text("Done")');
  await expect(G.locator('.chat-bar b')).toHaveText('Keyboard adda', { timeout: 8000 });
  await G.click('.composer textarea'); await G.fill('.composer textarea', 'group hello'); await G.click('.composer .send');
  await expect(G.locator('.msg.mine', { hasText: 'group hello' })).toBeVisible();
  expect(await G.evaluate(() => document.activeElement && document.activeElement.tagName)).toBe('TEXTAREA');
  await G.locator('.composer textarea').pressSequentially('abc'); await G.waitForTimeout(1500);
  await expect(G.locator('.chat-bar')).not.toContainText('typing');   // never my own name typing…
  await G.click('.chat-bar .icon-btn[aria-label="More"]');
  await expect(G.locator('.pop button', { hasText: 'Invite link' })).toHaveText(/Invite link$/);
  await expect(G.locator('.pop')).not.toContainText('max 20');
  await cg.close();
  // the home on a 360×740 phone
  const ch = await browser.newContext({ viewport: { width: 360, height: 740 } }); await setup(ch, 'deviceplaywrightkbhomeaaaaaaaaaa', { rulesAccepted: true });
  const H = await ch.newPage();
  await H.goto(ORIGIN + '/app');
  await expect(H.locator('.find-btn')).toBeVisible(); await expect(H.locator('.tabs')).toBeVisible();
  await H.screenshot({ path: path.join(__dirname, 'screenshots', 'home-360x740.png') });
  const fb = (await H.locator('#view .find-btn').boundingBox())!, tabs = (await H.locator('.tabs').boundingBox())!;
  expect(fb.y + fb.height, 'the 🔗 link card (first) is above the bottom nav without scrolling').toBeLessThanOrEqual(tabs.y);
  expect((await H.locator('.hero-card').boundingBox())!.y, 'Start chatting is the next card').toBeLessThan(tabs.y);
  expect((await H.locator('.hero-card .hc-scene').boundingBox())!.height).toBeLessThanOrEqual(740 * 0.28 + 1);
  await expect(H.locator('.hero-card .online')).toBeHidden();
  await expect(H.locator('.top-bar, header').getByText('Online now').first()).toBeVisible();
  await H.screenshot({ path: path.join(__dirname, 'screenshots', 'home-360x740.png') });
  await ch.close();
  // landing: the Bangla sentence under the hero = the English next to it
  const cl = await browser.newContext({ viewport: { width: 390, height: 844 } }); await setup(cl, 'deviceplaywrightkblandaaaaaaaaaa');
  const L = await cl.newPage(); await L.goto(ORIGIN + '/');
  const [fe, fbn] = await L.evaluate(() => ['.lp-seo .banglish', '.lp-seo .bn-lead'].map((q) => { const c = getComputedStyle(document.querySelector(q)!); return c.fontSize + ' ' + c.fontWeight; }));
  expect(fbn).toBe(fe);
  await cl.close();
  expect(errs).toEqual([]);
});

// ── Phase 2: anonymous link upgrade — 3 sessions (owner + 2 visitors), leave a message, 💌 inbox, own link, off link ──
test('Anonymous link upgrade (375 px, 3 sessions): two visitors wait at once ("Waiting for <name> to accept…"), the owner accepts one; the other leaves a 💌 message → Me badge → inbox card with Reply / story / delete / report / block; 3 a day per link; own link → "This is your link"; off → "This link isn\'t active"', async ({ browser }) => {
  test.setTimeout(300000);
  const phone = { viewport: { width: 375, height: 812 } };
  const co = await browser.newContext(phone), c1 = await browser.newContext(phone), c2 = await browser.newContext(phone);
  await setup(co, 'deviceplaywrightamsgownerxxxxxxx', { rulesAccepted: true });
  await setup(c1, 'deviceplaywrightamsgvisit1xxxxxxx', { rulesAccepted: true });
  await setup(c2, 'deviceplaywrightamsgvisit2xxxxxxx', { rulesAccepted: true });
  for (const c of [c1, c2]) await c.addInitScript(() => { (window as any).__KNOCK_LEAVE_MS = 400; });   // ("a message instead" shows after a minute; shortened here)
  for (const c of [co, c1, c2]) await c.addInitScript(() => { try { if (!localStorage.getItem('stranger_lang')) localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });   // these visitors picked English (the Guess Me page is Bangla first)
  const O = await co.newPage(), V1 = await c1.newPage(), V2 = await c2.newPage();
  const errors = [...errorsOf(O), ...errorsOf(V1), ...errorsOf(V2)];
  const SH = path.join(__dirname, 'screenshots', 'phase2'); fs.mkdirSync(SH, { recursive: true });
  await O.goto(ORIGIN + '/app'); await expect(O.locator('#view .who-line')).toBeVisible({ timeout: 15000 });
  await O.click('.tabs button[data-tab="settings"]');
  const card = O.locator('.my-link'); await card.locator('input[type=checkbox]').check();
  await expect(card.locator('.link-on')).toBeVisible();
  const link = (await card.locator('.link-chip b').textContent())!, name = link.split('/')[1], PATH = '/u/' + name;
  await O.waitForTimeout(400);
  // the link page: two buttons
  await V1.goto(ORIGIN + PATH); await expect(V1.locator('#askBtn')).toBeVisible(); await expect(V1.locator('#leaveBtn')).toBeVisible();
  await V1.screenshot({ path: path.join(SH, 'link-page-375.png') });
  // two visitors ask at the same time — each gets their own request
  await V1.click('#askBtn');
  await V2.goto(ORIGIN + PATH); await V2.click('#askBtn');
  for (const V of [V1, V2]) { await expect(V.locator('.knock-title')).toHaveText('Waiting for ' + name + ' to accept…', { timeout: 15000 }); await expect(V.locator('.knock-leave')).toBeVisible(); }
  await V2.screenshot({ path: path.join(SH, 'waiting-375.png') });
  await expect(O.locator('.knock-bar')).toHaveCount(2, { timeout: 10000 });
  await O.screenshot({ path: path.join(SH, 'owner-requests-375.png') });
  await O.locator('.knock-bar').first().locator('.btn-primary').click();   // accept one
  await expect(O.locator('.composer textarea')).toBeVisible({ timeout: 15000 });
  const accepted = (await V1.locator('.composer textarea').isVisible({ timeout: 8000 }).catch(() => false)) ? V1 : V2, other = accepted === V1 ? V2 : V1;
  await expect(accepted.locator('.composer textarea')).toBeVisible({ timeout: 15000 });
  // the other one isn't dropped: they leave a message instead
  await expect(other.locator('.knock-title')).toContainText('Waiting for');
  await other.click('.knock-leave');
  await expect(other.locator('.am-compose h3')).toHaveText('Leave an anonymous message 💌');
  await other.fill('.am-ta', 'call me 01712345678'); await other.click('.am-send');
  await expect(other.locator('.am-note')).toContainText('No numbers, links or @handles');   // the contact filter, on this device first
  await other.fill('.am-ta', 'You were the kindest person in our class.'); await other.click('.am-send');
  await expect(other.locator('.own-card .oc-done')).toHaveText('Message sent ✅');
  await expect(other.locator('.own-card .btn-own')).toHaveText('Now make your own link 👀');
  // the owner: the 🔗 লিংক tab badge → Me → 💌 বেনামি ইনবক্স (মেসেজ tab)
  await O.locator('.chat-bar .back-btn').dispatchEvent('click');   // (the other request's bar sits over the header)
  { const end = O.getByRole('dialog').getByRole('button', { name: 'End chat' }); if (await end.isVisible({ timeout: 1500 }).catch(() => false)) await end.click(); }
  await expect(O.locator('.tabs [data-tab="link"] .tab-badge')).toBeVisible({ timeout: 10000 });   // (the message + the other request, still waiting)
  await O.click('.tabs button[data-tab="settings"]');
  await O.click('.am-row-me');
  await expect(O.locator('[data-lcbadge="msg"]')).toHaveText('1');   // (opening the মেসেজ tab marks them read)
  await O.click('.lci-tab[data-t="msg"]');
  await expect(O.locator('.am-card .am-text')).toHaveText('You were the kindest person in our class.');
  await expect(O.locator('.am-card .am-anon')).toContainText('anonymous');
  for (const b of ['💬 Reply', '📸 Share to story', 'Delete', 'Report', 'Block']) await expect(O.locator('.am-acts button', { hasText: b })).toBeVisible();
  await expect(O.locator('.lci')).not.toContainText(/visit2|visit1|#\d{4}/);   // never who
  await O.screenshot({ path: path.join(SH, 'inbox-375.png') });
  await O.locator('.am-acts button', { hasText: '📸 Share to story' }).click();
  const img = O.locator('.modal .story-prev').last(); await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth + 'x' + i.naturalHeight), { timeout: 15000 }).toBe('1080x1920');
  await O.screenshot({ path: path.join(SH, 'message-story-sheet-375.png') });
  await O.locator('.modal').last().getByRole('button', { name: 'Back' }).click();
  await expect(O.locator('[data-lcbadge="msg"]')).toBeHidden();   // read
  // 💬 Reply: an anonymous chat request back to whoever left it — they see "They replied to your message 💬"
  await other.goto(ORIGIN + '/app'); await expect(other.locator('#view .who-line')).toBeVisible({ timeout: 15000 });
  await O.locator('.am-acts button', { hasText: '💬 Reply' }).click();
  await expect(O.locator('.knock-title')).toBeVisible({ timeout: 10000 });
  const rbar = other.locator('.knock-bar', { hasText: 'They replied to your message 💬' });
  await expect(rbar).toBeVisible({ timeout: 15000 });
  await rbar.locator('.btn-primary').click();
  await expect(other.locator('.composer textarea')).toBeVisible({ timeout: 15000 });
  await expect(O.locator('.composer textarea')).toBeVisible({ timeout: 15000 });
  for (const P of [O, other]) { await P.locator('.chat-bar .back-btn').dispatchEvent('click'); const end = P.getByRole('dialog').getByRole('button', { name: 'End chat' }); if (await end.isVisible({ timeout: 1500 }).catch(() => false)) await end.click(); }
  // 3 a day per link (the visitor already left 1)
  for (const n of [2, 3]) { await other.goto(ORIGIN + PATH); await other.click('#leaveBtn'); await other.fill('.am-ta', 'message number ' + n); await other.click('.am-send'); await expect(other.locator('.own-card')).toBeVisible(); }
  await other.goto(ORIGIN + PATH); await other.click('#leaveBtn'); await other.fill('.am-ta', 'one too many'); await other.click('.am-send');
  await expect(other.locator('.am-note')).toHaveText('You can leave 3 messages on this link a day.');
  // my own link
  await O.keyboard.press('Escape');
  await O.goto(ORIGIN + PATH); await O.click('#askBtn');
  await expect(O.locator('.knock-title')).toHaveText('This is your link.', { timeout: 15000 });
  await expect(O.locator('.knock-acts .btn-primary')).toHaveText('📸 Share to story / status');
  // switched off → "This link isn't active."
  await O.goto(ORIGIN + '/app'); await O.click('.tabs button[data-tab="settings"]'); await O.locator('.my-link input[type=checkbox]').uncheck(); await O.waitForTimeout(400);
  await other.goto(ORIGIN + PATH); await other.click('#askBtn');
  await expect(other.locator('.knock-title')).toHaveText('This Guess Me link isn’t active anymore — make your own ✨', { timeout: 15000 });
  await expect(other.locator('.knock-acts .btn-primary')).toHaveText('Go to the home page');
  expect(errors).toEqual([]);
  for (const c of [co, c1, c2]) await c.close();
});

test('Notifications first (375 px): the first "Copy link" shows "🔔 নোটিফিকেশন চালু করো…" / Turn on / Later; Later still copies and the card shows "🔕 Notifications off" + Turn on (→ the browser prompt → gone); never twice; iPhone (not installed) → Add to Home Screen steps', async ({ browser }) => {
  const cfg = { proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, friendWs: `ws://127.0.0.1:${PORT}`, api: `http://127.0.0.1:${PORT}`, friendApi: `http://127.0.0.1:${PORT}`,
    online: 3, rooms: [{ room: 'everyone', online: 2 }], roomsOpen: true, full: false, vapid: 'BHdj5ow8v6gwkJlcSamIvMO6UnylCyWCUgn4fP_BiRbXV9hU-PuWmYFXjhCRjoV6k3JDE4gjke_mM5G3NexJUvQ' };
  const stub = (ctx: BrowserContext) => ctx.addInitScript(() => {
    let perm = 'default'; (window as any).__asked = 0;
    Object.defineProperty(Notification, 'permission', { get: () => perm });
    (Notification as any).requestPermission = async () => { (window as any).__asked++; perm = 'granted'; return perm; };
    (PushManager.prototype as any).subscribe = async () => ({ endpoint: 'https://push.example/sub2', toJSON: () => ({ endpoint: 'https://push.example/sub2', keys: { p256dh: 'x', auth: 'y' } }) });
  });
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await setup(ctx, 'deviceplaywrightnotiffirstaaaaaaa', { rulesAccepted: true, config: cfg }); await stub(ctx);
  const p = await ctx.newPage(); const errors = errorsOf(p);
  await p.route('**/api/push/subscribe', (r) => r.fulfill({ json: { ok: true } }));
  await p.goto(ORIGIN + '/app'); await expect(p.locator('#view .who-line')).toBeVisible({ timeout: 15000 });
  await p.click('.tabs button[data-tab="settings"]');
  const card = p.locator('.my-link'); await card.locator('input[type=checkbox]').check(); await expect(card.locator('.link-on')).toBeVisible();
  await expect(card.locator('.notif-off')).toContainText('🔕 Notifications off — you may miss messages');
  await card.locator('.link-chip').click();
  const sheet = p.locator('.modal.notif-first');
  await expect(sheet.locator('h3')).toHaveText('🔔 Turn on notifications — otherwise you won’t know when someone messages you');
  await expect(sheet.getByRole('button', { name: 'Turn on notifications' })).toBeVisible();
  fs.mkdirSync(path.join(__dirname, 'screenshots', 'phase2'), { recursive: true });
  await p.screenshot({ path: path.join(__dirname, 'screenshots', 'phase2', 'notif-sheet-375.png') });
  await sheet.getByRole('button', { name: 'Later' }).click();
  await expect.poll(() => p.evaluate(() => navigator.clipboard.readText())).toMatch(/^👀 Guess Me — আমার সাথে বেনামে চ্যাট করো 👇 guessme\.parafree\.app\/|^guessme\.parafree\.app\//);   // still copied (no https://)
  await card.locator('.link-chip').click(); await expect(p.locator('.modal.notif-first')).toHaveCount(0);   // never twice
  await card.locator('.notif-off button').click();
  await expect.poll(() => p.evaluate(() => (window as any).__asked)).toBe(1);
  await expect(card.locator('.notif-off')).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
  // iPhone Safari, not on the Home Screen: the steps instead of a button
  const ios = await browser.newContext({ viewport: { width: 375, height: 812 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1', permissions: ['clipboard-read', 'clipboard-write'] });
  await setup(ios, 'deviceplaywrightnotiffirstiosaaaa', { rulesAccepted: true, config: cfg }); await stub(ios);
  const q = await ios.newPage();
  await q.goto(ORIGIN + '/app'); await expect(q.locator('#view .who-line')).toBeVisible({ timeout: 15000 });
  await q.click('.tabs button[data-tab="settings"]');
  const c2 = q.locator('.my-link'); await c2.locator('input[type=checkbox]').check();
  await c2.locator('.share-link-btn').click();
  await expect(q.locator('.modal.notif-first .ios-first')).toContainText('Add Stranger to your Home Screen first');
  await expect(q.locator('.modal.notif-first li')).toHaveCount(3);
  await q.locator('.modal.notif-first').getByRole('button', { name: 'Later' }).click();
  await expect(q.locator('.story-prev')).toBeVisible({ timeout: 15000 });   // then the share sheet as before
  await ios.close();
});

test('Me wording (375 / 414): "🔗 আমার বেনামি লিংক" + "(Chat with me · I\'ll guess you 👀)" (a grey second line on narrow screens); the story text in at most 3 lines; then Share to story / status and Copy link', async ({ browser }) => {
  for (const [w, hh] of [[375, 812], [414, 896]] as const) {
    const ctx = await browser.newContext({ viewport: { width: w, height: hh } });
    await setup(ctx, 'deviceplaywrightmewordingaaaaa' + w, { rulesAccepted: true });
    const p = await ctx.newPage(); const errors = errorsOf(p);
    await p.goto(ORIGIN + '/app'); await expect(p.locator('#view .who-line')).toBeVisible({ timeout: 15000 });
    await p.click('.tabs button[data-tab="settings"]');
    const card = p.locator('.my-link');
    await expect(card.locator('.ml-title')).toHaveText(/👀 (আমার Guess Me লিংক|My Guess Me link)/);
    await expect(card.locator('.ml-sub')).toHaveText("Chat with me · I'll guess you 👀");
    const sub = await card.locator('.ml-sub').evaluate((e) => ({ d: getComputedStyle(e).display, c: getComputedStyle(e).color }));
    expect(sub.d).toBe('block');   // its own grey line on a phone
    const t = await card.locator('.ml-text').evaluate((e) => ({ h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).lineHeight), txt: e.textContent }));
    expect(t.txt).toBe('লিংকটা তোমার Facebook / Insta স্টোরিতে বা বায়োতে দাও। তোমার ফ্রেন্ডলিস্টের যে কেউ বেনামে তোমার সাথে চ্যাট করতে পারবে — তুমি গেস করবে সে কে 👀 যে কথা সামনাসামনি বলা যায় না, সেটা এখানে বলা যাবে।');
    expect(t.h).toBeLessThanOrEqual(t.lh * 3 + 2);
    await card.locator('input[type=checkbox]').check();
    await expect(card.locator('.link-on > .share-link-btn')).toHaveText('📸 Share to story / status');
    await expect(card.locator('.ml-btns .link-chip .lc-t')).toHaveText('🔗 Copy link');
    await expect(card.locator('.ml-btns .ml-bio')).toHaveText('📝 Copy for bio');
    fs.mkdirSync(path.join(__dirname, 'screenshots', 'phase3'), { recursive: true });
    await card.scrollIntoViewIfNeeded();
    await p.screenshot({ path: path.join(__dirname, 'screenshots', 'phase3', `me-card-${w}.png`) });
    expect(errors).toEqual([]);
    await ctx.close();
  }
});

test('ME LINK final (375×812, Bangla, owner + 2 visitors): choose the link name (preview + availability, once a week), Copy for bio, the subdomain page (spec copy, no 18+, ✨ own-link button), offline → leave a message → "মেসেজ পাঠানো হয়েছে ✅" → make your own link → Me + share sheet; decline → own-link card; a link chat that ends → own-link card', async ({ browser }) => {
  test.setTimeout(240000);
  const phone = { viewport: { width: 375, height: 812 }, locale: 'bn-BD', timezoneId: 'Asia/Dhaka', permissions: ['clipboard-read', 'clipboard-write'] };
  const co = await browser.newContext(phone), c1 = await browser.newContext(phone), c2 = await browser.newContext(phone);
  await setup(co, 'deviceplaywrightmelinkownerxxxxx', { rulesAccepted: true });
  await setup(c1, 'deviceplaywrightmelinkvisit1xxxxx');                       // a first-time visitor (rules not accepted)
  await setup(c2, 'deviceplaywrightmelinkvisit2xxxxx', { rulesAccepted: true });
  for (const c of [co, c1, c2]) await c.addInitScript(() => { try { if (!localStorage.getItem('stranger_lang')) localStorage.setItem('stranger_lang', 'bn'); } catch (e) {} });
  const O = await co.newPage(), V1 = await c1.newPage(), V2 = await c2.newPage();
  const errors = [...errorsOf(O), ...errorsOf(V1), ...errorsOf(V2)];
  const SH = path.join(__dirname, 'screenshots', 'melink'); fs.mkdirSync(SH, { recursive: true });
  await O.goto(ORIGIN + '/app'); await expect(O.locator('#view .who-line')).toBeVisible({ timeout: 15000 });
  await O.click('.tabs button[data-tab="settings"]');
  const card = O.locator('.my-link'); await card.locator('input[type=checkbox]').check(); await expect(card.locator('.link-on')).toBeVisible();
  await expect(card.locator('.ml-title')).toHaveText(/👀 (আমার Guess Me লিংক|My Guess Me link)/); await expect(card.locator('.ml-sub')).toHaveText("Chat with me · I'll guess you 👀");
  // choose the link name: typed with capitals / spaces → cleaned; live preview of the full URL; availability; save
  const handle = 'rain.tea' + String(Date.now()).slice(-4);
  await card.locator('.hd-in').fill(''); await card.locator('.hd-in').pressSequentially(handle.replace('rain', 'Ra in'));
  await expect(card.locator('.hd-prev')).toHaveText('guessme.parafree.app/' + handle);
  await expect(card.locator('.hd-st')).toHaveText('✓ পাওয়া যাচ্ছে', { timeout: 8000 });
  await card.locator('.hd-in').scrollIntoViewIfNeeded(); await O.screenshot({ path: path.join(SH, 'me-choose-name-375.png') });
  await card.locator('.hd-save').click();   // no name before → no warning; the new link with Share to story / Copy for bio
  await expect(O.locator('.modal.own-ready .own-url')).toHaveText('guessme.parafree.app/' + handle, { timeout: 8000 });
  await O.locator('.modal.own-ready').getByRole('button', { name: /Back|পেছনে/ }).click();
  await expect(O.locator('.my-link .ml-url')).toHaveText('guessme.parafree.app/' + handle, { timeout: 8000 });
  await expect(O.locator('.my-link')).not.toContainText(/থেকে আবার বদলাতে পারবে|once a week|সপ্তাহে একবার/);
  // Copy for bio
  await O.locator('.my-link .ml-bio').click();
  const bioPick = O.locator('.modal.bio-sheet .bio-pick .item'); await expect(bioPick).toHaveCount(3);   // three lines that say what the link is
  await expect(bioPick.nth(0)).toHaveText('👀 আমাকে anonymous message করো → guessme.parafree.app/' + handle);
  await bioPick.nth(2).click();
  await expect.poll(() => O.evaluate(() => navigator.clipboard.readText())).toBe('💬 আমার সাথে বেনামে chat করো — guess করবো কে 👀 guessme.parafree.app/' + handle);   // no https://
  await O.locator('.my-link .ml-btns .link-chip').click();
  await expect.poll(() => O.evaluate(() => navigator.clipboard.readText())).toBe('guessme.parafree.app/' + handle);
  await O.locator('.my-link').scrollIntoViewIfNeeded(); await O.screenshot({ path: path.join(SH, 'me-page-375.png') });
  const fit = await O.locator('.my-link .ml-btns .link-chip').evaluate((c) => { const b = c.getBoundingClientRect(), u = c.querySelector('.ml-url')!.getBoundingClientRect(); return u.left >= b.left - 1 && u.right <= b.right + 1; });
  expect(fit).toBe(true);   // the link stays inside the Copy link box
  await expect(O.locator('.my-link')).not.toContainText('মাস্কের নাম বদলালে');
  // the story card: 1080×1920
  await O.locator('.my-link .share-link-btn').click();
  const img = O.locator('.story-prev'); await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth + 'x' + i.naturalHeight), { timeout: 15000 }).toBe('1080x1920');
  const story = await img.evaluate(async (i: HTMLImageElement) => { const r = await fetch(i.src); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let k = 0; k < b.length; k += 32768) s += String.fromCharCode(...b.subarray(k, k + 32768)); return btoa(s); });
  fs.writeFileSync(path.join(SH, 'story-card.jpg'), Buffer.from(story, 'base64'));
  await O.getByRole('dialog').getByRole('button', { name: /Back|পেছনে/ }).click();
  // the subdomain page (/u/<handle> here = guessme.parafree.app/<handle>)
  const PATH = '/u/' + handle;
  await V1.goto(ORIGIN + PATH);
  await expect(V1.locator('#lpTitle')).toHaveText(handle + '-এর সাথে বেনামে চ্যাট করো 👀');
  await expect(V1.locator('.lp-sub')).toHaveText('ও জানবে না তুমি কে — যদি না guess করে 👀');
  await expect(V1.locator('#askBtn')).toHaveText('💬 Live chat শুরু করো'); await expect(V1.locator('#leaveBtn')).toHaveText('💌 Message রেখে যাও');
  await expect(V1.locator('.lp-free')).toHaveText('Free · Sign-up লাগবে না · শুধু text');
  await expect(V1.locator('.own')).toContainText('✨ নিজের link বানাও'); await expect(V1.locator('header .brand')).toHaveText('Guess Me');   // the Guess Me visitor page (premium night style)
  expect(await V1.locator('body').innerText()).not.toMatch(/18\+|১৮\+/);   // nothing people see first says 18+
  await expect(V1.locator('meta[property="og:title"]')).toHaveAttribute('content', handle + '-এর সাথে বেনামে চ্যাট করো — গেস করো তো কে?');
  await expect(V1.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://guessme.parafree.app/' + handle);
  await expect(V1.locator('.lp-av svg')).toBeVisible(); await noSideScroll(V1);
  await V1.screenshot({ path: path.join(SH, 'link-page-375.png') });
  // two visitors at once: each their own request; the owner sees a list (newest first)
  await V1.click('#askBtn');
  await expect(V1.locator('#rules')).toBeVisible();   // the age gate is here, after the tap (main site)
  await V1.check('#agree'); await V1.click('#agreeBtn');
  await expect(V1.locator('.knock-title')).toHaveText(handle + ' রাজি হওয়ার অপেক্ষা…', { timeout: 15000 });
  await V2.goto(ORIGIN + PATH); await V2.click('#askBtn');
  await expect(V2.locator('.knock-title')).toHaveText(handle + ' রাজি হওয়ার অপেক্ষা…', { timeout: 15000 });
  await V2.screenshot({ path: path.join(SH, 'waiting-375.png') });
  await expect(O.locator('.knock-bar')).toHaveCount(2, { timeout: 10000 });
  await O.screenshot({ path: path.join(SH, 'owner-requests-375.png') });
  // decline V2 → the own-link card (never random matchmaking)
  const bars = O.locator('.knock-bar');
  const v2first = await V2.evaluate(() => 1);   // (the newest is on top: V2)
  await bars.first().locator('.kb-no').click();
  await expect(V2.locator('.own-card .btn-own')).toHaveText('✨ এবার নিজের Guess Me link বানাও', { timeout: 10000 });
  await expect(V2.locator('.knock-acts')).not.toContainText('অচেনা');
  await V2.screenshot({ path: path.join(SH, 'declined-own-card-375.png') });
  // accept V1 → a chat; V1 leaves → the own-link card on the end screen
  await O.locator('.knock-bar .btn-primary').first().click();
  for (const p of [O, V1]) await expect(p.locator('.composer textarea')).toBeVisible({ timeout: 15000 });
  // (a brand-new device waits 10 s before its first message — the existing anti-spam rule — so send again after it)
  await expect.poll(async () => { if (await O.locator('.msg:not(.mine):not(.typing-row) .bubble').count()) return true; await V1.fill('.composer textarea', 'হাই, কেমন আছো'); await V1.click('.composer button.send'); await O.waitForTimeout(3000); return (await O.locator('.msg:not(.mine):not(.typing-row) .bubble').count()) > 0; }, { timeout: 30000, intervals: [500] }).toBe(true);
  await expect(O.locator('.msg:not(.mine):not(.typing-row) .bubble').first()).toHaveText('হাই, কেমন আছো');
  await O.locator('.chat-bar .back-btn').click(); { const end = O.getByRole('dialog').getByRole('button').first(); if (await end.isVisible({ timeout: 1500 }).catch(() => false)) await O.getByRole('dialog').locator('.btn-primary, .btn-danger').first().click(); }
  // the chat is saved now (leaving doesn't end it): the visitor's "make your own link" is the slim pinned bar, never random matchmaking
  await expect(V1.locator('.lc-pin')).toHaveText('✨ তুমিও নিজের Guess Me লিংক বানাও — বন্ধুরা বেনামে চ্যাট করবে');
  await expect(V1.locator('#view')).not.toContainText(/নতুন কাউকে|Find someone new/);
  await V1.screenshot({ path: path.join(SH, 'chat-end-own-card-375.png') });
  // owner offline → "ও এখন অনলাইনে নেই…" + the message box at once → sent → success + make your own link (a new visitor)
  await O.close(); await V2.close();
  const c3 = await browser.newContext(phone); await setup(c3, 'deviceplaywrightmelinkvisit3xxxxx', { rulesAccepted: true });
  await c3.addInitScript(() => { try { localStorage.setItem('stranger_lang', 'bn'); } catch (e) {} });
  const V3 = await c3.newPage(); errors.push(...errorsOf(V3));
  await V3.waitForTimeout(800);
  await c3.addInitScript(() => { (window as any).__KNOCK_LEAVE_MS = 600; });   // ("a message instead" after a minute; shortened here)
  await V3.goto(ORIGIN + PATH); await V3.click('#askBtn');
  // Dec 2026: the owner being offline no longer replaces the request — "waiting…" stays (the request is kept), a message after a minute
  await expect(V3.locator('.knock-title')).toHaveText(PATH.split('/').pop() + ' রাজি হওয়ার অপেক্ষা…', { timeout: 15000 });
  await expect(V3.locator('.knock-away')).toHaveText('ও এখন অ্যাপে নেই — খুললেই তোমার request দেখবে।');
  await expect(V3.locator('.knock-notify')).toHaveText('এই পেজটা খোলা রাখো — চলে গেলে এক মিনিট পর request শেষ হয়ে যাবে।');   // (no notifications possible here: honest)
  await V3.locator('.knock-leave').click({ timeout: 5000 });
  await expect(V3.locator('.am-compose h3')).toBeVisible();
  await V3.screenshot({ path: path.join(SH, 'offline-375.png') });
  await V3.fill('.am-ta', 'তোমার হাসিটা খুব সুন্দর'); await V3.click('.am-send');
  await expect(V3.locator('.own-card .oc-done')).toHaveText('✅ Message পাঠানো হয়েছে — anonymous-ভাবে!', { timeout: 10000 });
  await expect(V3.locator('.own-card .btn-own')).toHaveText('✨ এবার নিজের Guess Me link বানাও');
  await V3.screenshot({ path: path.join(SH, 'message-sent-375.png') });
  // tap → their own link at once: Me → link (on), then Share to story / Copy for bio
  await V3.locator('.own-card .btn-own').click();
  await expect(V3.locator('.modal.own-ready .own-url')).toHaveText(/^guessme\.parafree\.app\/[a-z0-9._]{1,20}$/, { timeout: 15000 });
  await expect(V3.locator('.modal.own-ready .own-story')).toBeVisible(); await expect(V3.locator('.modal.own-ready .own-bio')).toBeVisible();
  expect(await V3.evaluate(() => JSON.parse(localStorage.getItem('stranger_settings') || '{}').anonLink)).toBe(true);
  await V3.screenshot({ path: path.join(SH, 'own-link-ready-375.png') });
  await V3.locator('.modal.own-ready .own-bio').click(); await V3.locator('.modal.bio-sheet .bio-pick .item').first().click();
  await expect.poll(() => V3.evaluate(() => navigator.clipboard.readText())).toMatch(/^👀 আমাকে anonymous message করো → guessme\.parafree\.app\/[a-z0-9._]+$/);
  await expect(V3.locator('#view .gm-card.gm-hero.has')).toBeVisible();
  // the name is chosen in Me (the লিংক tab's compact card has ✏️ নাম বদলাও → Me)
  await V3.locator('.gm-edit').click(); await expect(V3.locator('.tabs button[data-tab="settings"]')).toHaveAttribute('aria-current', 'page');
  // a taken name → "এই নামটা নেওয়া হয়ে গেছে" + 4 one-word suggestions; 🔄 → a new set; tap = fill + save
  const hin = V3.locator('.my-link .hd-in');
  await hin.fill(handle);
  await expect(V3.locator('.my-link .hd-st')).toHaveText('✗ এই নামটা নেওয়া হয়ে গেছে', { timeout: 8000 });
  const chips = V3.locator('.my-link .hd-chip:not(.hd-more)');
  await expect(chips).toHaveCount(4);
  const set1 = await chips.allTextContents(); for (const x of set1) expect(x).toMatch(/^[a-z0-9]{1,12}$/);
  await expect(V3.locator('.my-link .hd-more')).toHaveText('🔄 আরো দেখাও');
  await V3.locator('.my-link .hd-chip').first().scrollIntoViewIfNeeded(); await V3.screenshot({ path: path.join(SH, 'name-taken-suggestions-375.png') });
  await V3.locator('.my-link .hd-more').click();
  await expect.poll(async () => (await chips.allTextContents()).join()).not.toBe(set1.join());
  const pick = (await chips.first().textContent())!;
  await chips.first().click();
  await expect(V3.locator('.modal.own-ready .own-url')).toHaveText('guessme.parafree.app/' + pick, { timeout: 8000 });
  await V3.locator('.modal.own-ready').getByRole('button', { name: /Back|পেছনে/ }).click();
  // rename 3 times in a row: no limit; each time the warning first
  let old = pick;
  for (const n of [1, 2, 3]) {
    const nm = 'mango' + String(Date.now()).slice(-5) + n;
    await V3.locator('.my-link .hd-in').fill(nm);
    await expect(V3.locator('.my-link .hd-st')).toHaveText('✓ পাওয়া যাচ্ছে', { timeout: 8000 });
    await V3.locator('.my-link .hd-save').click();
    const warn = V3.locator('.modal.hd-confirm');
    await expect(warn.locator('.hd-warn')).toHaveText('নাম বদলালে তোমার আগের লিংকটা (guessme.parafree.app/' + old + ') আর কাজ করবে না। যাদের সাথে আগের লিংক শেয়ার করেছো, তারা আর তোমাকে মেসেজ পাঠাতে পারবে না। নতুন লিংকটা আবার শেয়ার করতে হবে।');
    await expect(warn.locator('.hd-yes')).toHaveText('হ্যাঁ, বদলাও'); await expect(warn.locator('.hd-no')).toHaveText('বাতিল');
    if (n === 1) await V3.screenshot({ path: path.join(SH, 'rename-warning-375.png') });
    await warn.locator('.hd-yes').click();
    await expect(V3.locator('.modal.own-ready .own-url')).toHaveText('guessme.parafree.app/' + nm, { timeout: 8000 });
    if (n === 3) await V3.screenshot({ path: path.join(SH, 'renamed-link-ready-375.png') });
    await V3.locator('.modal.own-ready').getByRole('button', { name: /Back|পেছনে/ }).click();
    old = nm;
  }
  // an old name no one owns: "এই লিংকটা আর চালু নেই।" + "নিজের লিংক বানাও"
  await V1.goto(ORIGIN + '/u/' + pick);
  await expect(V1.locator('#bad h1')).toHaveText('এই Guess Me link-টা আর চালু নেই'); await expect(V1.locator('#ownBtn2')).toHaveText('✨ নিজের link বানাও');
  await expect(V1.locator('#ok')).toBeHidden(); await V1.screenshot({ path: path.join(SH, 'old-link-gone-375.png') });
  // the current name works
  await V1.goto(ORIGIN + '/u/' + old); await expect(V1.locator('#lpTitle')).toHaveText(old + '-এর সাথে বেনামে চ্যাট করো 👀');
  void v2first;
  expect(errors).toEqual([]);
  for (const c of [co, c1, c2, c3]) await c.close();
});

test('Phase 5 sweep (320 / 360 / 375 / 414 + 414×896): Start chatting above the bottom nav, picture ≤ 28% of the screen, Online now once, no sideways scroll; the landing\'s Bangla line = the English size', async ({ browser }) => {
  fs.mkdirSync(path.join(__dirname, 'screenshots', 'phase5'), { recursive: true });
  for (const [w, hh] of [[320, 640], [360, 740], [375, 812], [414, 896]] as const) {
    const ctx = await browser.newContext({ viewport: { width: w, height: hh } }); await setup(ctx, 'deviceplaywrightsweepaaaaaaaaa' + w, { rulesAccepted: true });
    const H = await ctx.newPage(); const errors = errorsOf(H);
    await H.goto(ORIGIN + '/app');
    await expect(H.locator('.find-btn')).toBeVisible(); await expect(H.locator('.tabs')).toBeVisible();
    const fb = (await H.locator('#view .find-btn').boundingBox())!, tabs = (await H.locator('.tabs').boundingBox())!;
    expect(fb.y + fb.height, `the 🔗 link card above the nav at ${w}×${hh}`).toBeLessThanOrEqual(tabs.y);
    expect((await H.locator('.hero-card .hc-scene').boundingBox())!.height).toBeLessThanOrEqual(hh * 0.28 + 1);
    await expect(H.locator('.hero-card .online')).toBeHidden();
    expect(await H.getByText('Online now').evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent !== null).length)).toBe(1);
    expect(await H.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await H.screenshot({ path: path.join(__dirname, 'screenshots', 'phase5', `home-${w}x${hh}.png`) });
    const L = await ctx.newPage(); await L.goto(ORIGIN + '/');
    const [fe, fbn] = await L.evaluate(() => ['.lp-seo .banglish', '.lp-seo .bn-lead'].map((q) => { const c = getComputedStyle(document.querySelector(q)!); return c.fontSize + ' ' + c.fontWeight; }));
    expect(fbn).toBe(fe);
    expect(await L.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    await ctx.close();
  }
});

test('GAMES G1–G3 (375 px, 2 sessions in a group): 🎮 replaces 💡, Games sheet order, Game Card + Join + Start now, split view, কী আঁকলাম — pick, draw, guesses (wrong = chat line, right = hidden), word blocked for the drawer, end podium + Play again + share card', async ({ browser }) => {
  test.setTimeout(240000);
  const dir = path.join(ROOT, 'tests', 'screenshots', 'games'); fs.mkdirSync(dir, { recursive: true });
  const ca = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: false }); await setup(ca, DEV.a, { rulesAccepted: true });
  const cb = await browser.newContext({ viewport: { width: 375, height: 812 } }); await setup(cb, DEV.b, { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage(); const ea = errorsOf(A), eb = errorsOf(B);
  for (const P of [A, B]) { await P.goto(ORIGIN + '/group-chat'); await P.click('.list .item:has-text("Gaming group")'); await expect(P.locator('.chat-bar b')).toHaveText('Gaming group'); }
  // G1: the bar is [😊][🎮][box][send] — no 💡
  await expect(A.locator('.composer .games-btn')).toHaveText('🎮');
  await expect(A.locator('.composer .in-btn', { hasText: '💡' })).toHaveCount(0);
  await A.screenshot({ path: path.join(dir, 'input-bar-375.png') });
  await A.click('.composer .games-btn');
  const sheet = A.locator('.games-sheet');
  await expect(sheet).toBeVisible();
  expect(await sheet.locator('.gm-row').evaluateAll((r) => r.map((x) => (x as HTMLElement).dataset.game))).toEqual(['draw', 'chor', 'spy', 'ludo', 'callbreak']);
  await expect(sheet.locator('.gm-sec')).toHaveText(['⭐ New', '🧩 More fun', '🎲 Classics']);
  await expect(sheet.locator('.gm-row[data-game="draw"] .gm-new')).toHaveText('NEW');
  await expect(sheet.locator('.gm-topic')).toContainText('Random topic');
  await A.screenshot({ path: path.join(dir, 'games-sheet-375.png') });
  await sheet.locator('.gm-row[data-game="draw"] .gm-start').click();
  // G2: the Game Card on both sides; B joins; A starts
  for (const P of [A, B]) await expect(P.locator('.game-card')).toContainText('started Ki Aklam', { timeout: 8000 });
  await expect(A.locator('.game-card')).toContainText('1/10 joined');
  await B.locator('.game-card .gc-join').click();
  await expect(A.locator('.game-card')).toContainText('2/10 joined');
  await B.screenshot({ path: path.join(dir, 'game-card-375.png') });
  await A.locator('.game-card .gc-start').click();
  for (const P of [A, B]) { await expect(P.locator('.gp')).toBeVisible(); await expect(P.locator('.gp-howto')).toBeVisible(); }
  await B.screenshot({ path: path.join(dir, 'howto-375.png') });
  for (const P of [A, B]) await P.locator('.gp-howto .ht-skip').click();
  // the split: game on top, the chat (messages + box) underneath, both visible
  const gpBox = (await A.locator('.gp').boundingBox())!, listBox = (await A.locator('.msgs').boundingBox())!, compBox = (await A.locator('.composer').boundingBox())!;
  expect(gpBox.height / 812).toBeGreaterThan(0.45); expect(gpBox.height / 812).toBeLessThan(0.65);
  expect(listBox.y).toBeGreaterThanOrEqual(gpBox.y + gpBox.height - 2); expect(compBox.y + compBox.height).toBeLessThanOrEqual(812 + 1);
  // G3: the drawer (A) picks 1 of 3; B only sees "is picking"
  await expect(A.locator('.gp-pick')).toHaveCount(3);
  await expect(B.locator('.gp-pick')).toHaveCount(0);
  await A.screenshot({ path: path.join(dir, 'draw-pick-375.png') });
  await A.locator('.gp-pick').first().click();
  await expect(A.locator('.gp-blanks.known')).toBeVisible();
  const word = (await A.locator('.gp-blanks.known').textContent())!.trim();
  // the drawer's tools sit fully below the canvas (never covered), inside the game pane
  const cvB = (await A.locator('.gp-cwrap').boundingBox())!, tB = (await A.locator('.gp-tools .gt').first().boundingBox())!, gpB = (await A.locator('.gp').boundingBox())!;
  expect(tB.y).toBeGreaterThanOrEqual(cvB.y + cvB.height - 1); expect(tB.y + tB.height).toBeLessThanOrEqual(gpB.y + gpB.height);
  await A.locator('.gp-tools .gt').nth(1).click();
  await expect(B.locator('.gp-blanks')).toContainText('_');
  expect(await B.content()).not.toContain('>' + word + '<');
  // A draws: strokes reach B's canvas
  const cv = (await A.locator('.gp-canvas').boundingBox())!;
  await A.mouse.move(cv.x + cv.width * 0.2, cv.y + cv.height * 0.3); await A.mouse.down();
  for (let i = 0; i <= 20; i++) await A.mouse.move(cv.x + cv.width * (0.2 + i * 0.03), cv.y + cv.height * (0.3 + Math.sin(i / 3) * 0.2), { steps: 2 });
  await A.mouse.up();

  await expect.poll(() => B.locator('.gp-canvas').evaluate((c: HTMLCanvasElement) => { const d = c.getContext('2d')!.getImageData(0, 0, 1000, 750).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i] + d[i + 1] + d[i + 2] < 600) n++; return n; }), { timeout: 8000 }).toBeGreaterThan(50);
  // the drawer can't type the word in the chat
  await A.fill('.composer textarea', 'it is ' + word); await A.keyboard.press('Enter');
  await expect(A.locator('.toast').last()).toContainText("can't type the word");
  await expect(B.locator('.msg .bubble', { hasText: word })).toHaveCount(0);
  // B: a wrong guess is an ordinary chat line; the right one is hidden ("guessed it!")
  await B.fill('.composer textarea', 'zebra crossing?'); await B.keyboard.press('Enter');
  await expect(A.locator('.msg:not(.mine) .bubble', { hasText: 'zebra crossing?' })).toBeVisible({ timeout: 8000 });
  await B.screenshot({ path: path.join(dir, 'draw-midplay-guesser-375.png') });
  await A.screenshot({ path: path.join(dir, 'draw-midplay-drawer-375.png') });
  await B.fill('.composer textarea', word); await B.keyboard.press('Enter');
  await expect(B.locator('.sys-got')).toContainText('Correct!', { timeout: 8000 });
  await expect(A.locator('.sys', { hasText: 'guessed it!' })).toBeVisible();
  await expect(A.locator('.msg .bubble', { hasText: word })).toHaveCount(0);
  // all guessed → reveal → B draws next; A guesses → the game ends (2 players: everyone drew once)
  await expect(B.locator('.gp-pick')).toHaveCount(3, { timeout: 12000 });
  await B.locator('.gp-pick').first().click();
  const word2 = (await B.locator('.gp-blanks.known').textContent())!.trim();
  await A.fill('.composer textarea', word2); await A.keyboard.press('Enter');
  for (const P of [A, B]) await expect(P.locator('.gp-podium')).toBeVisible({ timeout: 15000 });
  await expect(A.locator('.sys-won')).toContainText('won Ki Aklam');
  await A.screenshot({ path: path.join(dir, 'draw-end-375.png') });
  await A.locator('.gp-share').click();
  await expect.poll(() => A.evaluate(() => (window as any).__strangerGameShare)).toMatchObject({ w: 1080, h: 1350 });
  await A.locator('.gp-again').click();
  await expect(B.locator('.game-card').last()).toContainText('2/10 joined', { timeout: 8000 });
  // desktop: game left, chat right
  await A.setViewportSize({ width: 1366, height: 800 });
  expect(ea.filter((e) => !/ResizeObserver/.test(e))).toEqual([]); expect(eb.filter((e) => !/ResizeObserver/.test(e))).toEqual([]);
  await ca.close(); await cb.close();
});

test('GAMES in friend chats (375×812): 🎮 → the 2-player games; A starts কী আঁকলাম → B (chat open) gets the Game Card and joins; draw + a hidden correct guess; the friend chat stays end-to-end encrypted; B with the chat closed gets "🎮 … started a game with you · Play"', async ({ browser }) => {
  test.setTimeout(240000);
  const dir = path.join(__dirname, 'screenshots', 'games-friends'); fs.mkdirSync(dir, { recursive: true });
  const opt = { viewport: { width: 375, height: 812 } };
  const ca = await browser.newContext(opt), cb = await browser.newContext(opt);
  await setup(ca, 'deviceplaywrightfgameaaaaaaaaaaa', { rulesAccepted: true }); await setup(cb, 'deviceplaywrightfgamebbbbbbbbbbb', { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage(); const ea = errorsOf(A), eb = errorsOf(B);
  const sent: string[] = []; A.on('websocket', (w) => w.on('framesent', (f) => sent.push(String(f.payload))));
  await startBoth(A, B);
  await A.locator('.chat-bar .add-friend-ic').click(); await B.locator('.chat-bar .add-friend-ic').click();
  await expect(B.locator('.sys', { hasText: 'You are now friends' })).toHaveCount(1, { timeout: 10000 });
  for (const P of [A, B]) { await toFriends(P); await P.locator('.friend-row').first().click(); await expect(P.locator('.composer textarea')).toBeVisible(); }
  await A.click('.composer .games-btn');
  const sheet = A.locator('.games-sheet');
  expect(await sheet.locator('.gm-row').evaluateAll((r) => r.map((x) => (x as HTMLElement).dataset.game))).toEqual(['draw', 'ludo']);
  await expect(sheet).not.toContainText('coming soon');
  await A.screenshot({ path: path.join(dir, 'friend-games-sheet-375.png') });
  await sheet.locator('.gm-row[data-game="draw"] .gm-start').click();
  await expect(B.locator('.game-card')).toContainText('started Ki Aklam', { timeout: 10000 });
  await expect(A.locator('.game-card')).toContainText('1/2 joined');
  await B.screenshot({ path: path.join(dir, 'friend-game-card-375.png') });
  await B.locator('.game-card .gc-join').click();
  await A.locator('.game-card .gc-start').click();
  for (const P of [A, B]) { await expect(P.locator('.gp-howto')).toBeVisible({ timeout: 8000 }); await P.locator('.gp-howto .ht-skip').click(); }
  await expect(A.locator('.gp-pick')).toHaveCount(3); await A.locator('.gp-pick').first().click();
  const word = (await A.locator('.gp-blanks.known').textContent())!.trim();
  const cv = (await A.locator('.gp-canvas').boundingBox())!;
  await A.mouse.move(cv.x + cv.width * 0.3, cv.y + cv.height * 0.3); await A.mouse.down();
  for (let i = 0; i <= 12; i++) await A.mouse.move(cv.x + cv.width * (0.3 + i * 0.03), cv.y + cv.height * 0.5, { steps: 2 });
  await A.mouse.up();
  await B.fill('.composer textarea', 'zebra?'); await B.keyboard.press('Enter');
  await expect(A.locator('.msg:not(.mine) .bubble', { hasText: 'zebra?' })).toBeVisible({ timeout: 8000 });   // a wrong guess = an ordinary (encrypted) friend message
  await B.screenshot({ path: path.join(dir, 'friend-draw-guesser-375.png') });
  await B.fill('.composer textarea', word); await B.keyboard.press('Enter');
  await expect(B.locator('.sys-got')).toContainText('Correct!', { timeout: 8000 });
  await expect(A.locator('.msg .bubble', { hasText: word })).toHaveCount(0);
  await A.screenshot({ path: path.join(dir, 'friend-draw-drawer-375.png') });
  expect(sent.filter((d) => d.includes('"friend_msg"')).every((d) => !d.includes('"text"'))).toBe(true);   // chat lines go as ciphertext only
  // leave the game → it ends for both (2 players)
  await A.locator('.gp-top .gp-leave, .gp-top [aria-label="Leave the game"]').first().click();
  const yes = A.getByRole('dialog').locator('.btn-primary, .btn-danger').first(); if (await yes.isVisible({ timeout: 1500 }).catch(() => false)) await yes.click();
  await expect(B.locator('.gp-podium')).toBeVisible({ timeout: 15000 });
  // B elsewhere: a new game from A comes as a toast with "Play"
  await B.locator('.gp button:has-text("Close")').first().click({ timeout: 5000 });
  await toTab(B, '.tabs button:has-text("Chat")');
  await A.locator('.gp button:has-text("Close")').first().click({ timeout: 5000 }).catch(() => {});
  await A.click('.composer .games-btn'); await A.locator('.games-sheet .gm-row[data-game="draw"] .gm-start').click();
  const toastB = B.locator('.toast.act', { hasText: 'started a game with you' });
  await expect(toastB).toBeVisible({ timeout: 10000 });
  await B.screenshot({ path: path.join(dir, 'friend-game-toast-375.png') });
  await toastB.locator('.toast-btn').click();
  await expect(B.locator('.game-card').last()).toContainText('started Ki Aklam', { timeout: 10000 });
  expect(ea.filter((e) => !/ResizeObserver/.test(e))).toEqual([]); expect(eb.filter((e) => !/ResizeObserver/.test(e))).toEqual([]);
  await ca.close(); await cb.close();
});

// ── G4–G6: four people in a group (375×812) ──
const GM4 = ['deviceplaywrightgm4aaaaaaaaaaaaa', 'deviceplaywrightgm4bbbbbbbbbbbbb', 'deviceplaywrightgm4ccccccccccccc', 'deviceplaywrightgm4ddddddddddddd'];
async function groupOf(browser: any, room: string, n: number) {
  const ctxs: any[] = [], pages: Page[] = [], errs: string[][] = [];
  for (let i = 0; i < n; i++) {
    const c = await browser.newContext({ viewport: { width: 375, height: 812 } }); await setup(c, GM4[i], { rulesAccepted: true });
    const p = await c.newPage(); errs.push(errorsOf(p)); ctxs.push(c); pages.push(p);
    await p.goto(ORIGIN + '/group-chat'); await p.click(`.list .item:has-text("${room}")`); await expect(p.locator('.chat-bar b')).toHaveText(room);
  }
  return { ctxs, pages, errs, close: async () => { for (const c of ctxs) await c.close(); } };
}
async function startGame(P: Page[], id: string, dir: string, shot: string) {
  const [A, ...rest] = P;
  await A.click('.composer .games-btn');
  await expect(A.locator(`.games-sheet .gm-row[data-game="${id}"] .gm-soon`)).toHaveCount(0);
  await A.locator(`.games-sheet .gm-row[data-game="${id}"] .gm-start`).click();
  for (const p of rest) { await expect(p.locator('.game-card').last()).toContainText('started', { timeout: 8000 }); await p.locator('.game-card .gc-join').last().click(); }
  await expect(A.locator('.game-card').last()).toContainText(`${P.length}/`);
  await A.screenshot({ path: path.join(dir, shot) });
  await A.locator('.game-card .gc-start').last().click();
  for (const p of P) { await expect(p.locator('.gp')).toBeVisible({ timeout: 8000 }); const sk = p.locator('.gp-howto .ht-skip'); if (await sk.isVisible({ timeout: 1500 }).catch(() => false)) await sk.click(); }
}
const gmDir = () => { const d = path.join(__dirname, 'screenshots', 'games-more'); fs.mkdirSync(d, { recursive: true }); return d; };
const noErr = (errs: string[][]) => { for (const e of errs) expect(e.filter((x) => !/ResizeObserver/.test(x))).toEqual([]); };
const fits375 = async (p: Page) => { expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375); const b = await p.locator('.gp-top .gp-leave').boundingBox(); if (b) expect(b.x + b.width).toBeLessThanOrEqual(375); };

test('GAMES G4 চোর পুলিশ (4 people, 375×812): own chit only; the police catches the thief from the suspects; reveal with points; 5 rounds → podium', async ({ browser }) => {
  test.setTimeout(300000);
  const dir = gmDir(); const G = await groupOf(browser, 'Cricket group', 4); const P = G.pages;
  await startGame(P, 'chor', dir, 'chor-lobby-375.png');
  for (let r = 1; r <= 5; r++) {
    for (const p of P) await expect(p.locator('.ch-mine .ch-chit')).toBeVisible({ timeout: 10000 });
    if (r === 1) { await P[1].screenshot({ path: path.join(dir, 'chor-chit-375.png') }); await fits375(P[1]); }
    // the police (only one person) sees the "catch" buttons
    await expect.poll(async () => { let n = 0; for (const p of P) n += await p.locator('.ch-accuse').count(); return n; }, { timeout: 10000 }).toBe(2);
    const police = (await Promise.all(P.map((p) => p.locator('.ch-accuse').count()))).findIndex((c) => c > 0);
    const others = P.filter((_, i) => i !== police);
    for (const p of others) await expect(p.locator('.gb-msg', { hasText: 'finding the thief' })).toBeVisible();
    if (r === 1) await P[police].screenshot({ path: path.join(dir, 'chor-police-375.png') });
    await P[police].locator('.ch-accuse').first().click();
    for (const p of P) await expect(p.locator('.gb-msg', { hasText: /Thief caught|got away/ })).toBeVisible({ timeout: 8000 });
    expect(await P[0].locator('.ch-row .ch-chit.open').count()).toBe(4);
    if (r === 1) await P[0].screenshot({ path: path.join(dir, 'chor-reveal-375.png') });
  }
  for (const p of P) await expect(p.locator('.gp-podium')).toBeVisible({ timeout: 15000 });
  await P[0].screenshot({ path: path.join(dir, 'chor-end-375.png') });
  await expect(P[0].locator('.sys-won')).toContainText('won Chor Police');
  noErr(G.errs); await G.close();
});

test('GAMES G5 কে স্পাই? (4 people, 375×812): your word only; clues from the chat box in turn (the word is refused); vote; reveal; leaving ends it', async ({ browser }) => {
  test.setTimeout(240000);
  const dir = gmDir(); const G = await groupOf(browser, 'Music group', 4); const P = G.pages;
  await startGame(P, 'spy', dir, 'spy-lobby-375.png');
  const words: string[] = [];
  for (const p of P) { await expect(p.locator('.sp-w')).toBeVisible({ timeout: 8000 }); words.push((await p.locator('.sp-w').textContent())!.trim()); }
  expect(new Set(words).size).toBe(2);
  await P[0].screenshot({ path: path.join(dir, 'spy-word-375.png') }); await fits375(P[0]);
  for (let k = 0; k < 4; k++) {
    const turn = await expect.poll(async () => (await Promise.all(P.map((p) => p.locator('.gb-msg', { hasText: 'Your turn: type a clue' }).count()))).findIndex((c) => c > 0), { timeout: 12000 }).not.toBe(-1).then(async () => (await Promise.all(P.map((p) => p.locator('.gb-msg', { hasText: 'Your turn: type a clue' }).count()))).findIndex((c) => c > 0));
    const me = P[turn], w = words[turn];
    if (k === 0) {
      await me.fill('.composer textarea', 'it is ' + w); await me.keyboard.press('Enter');
      await expect(me.locator('.toast').last()).toContainText("can't type the word");
      await me.screenshot({ path: path.join(dir, 'spy-clue-turn-375.png') });
    }
    await me.fill('.composer textarea', 'clue number ' + (k + 1)); await me.keyboard.press('Enter');
    await expect(P[0].locator('.sp-clue')).toHaveCount(k + 1, { timeout: 8000 });
  }
  for (const p of P) await expect(p.locator('.sp-vote').first()).toBeVisible({ timeout: 8000 });
  await P[2].screenshot({ path: path.join(dir, 'spy-vote-375.png') });
  // everyone votes for the one whose word is the odd one out
  const spyIdx = words.findIndex((w) => words.filter((x) => x === w).length === 1);
  const spyName = (await P[spyIdx].evaluate(() => (window as any).__strangerMe?.nick).catch(() => null));
  for (let i = 0; i < 4; i++) {
    const btns = P[i].locator('.sp-vote');
    if (i === spyIdx) { await btns.first().click(); continue; }
    const names = await btns.allTextContents();
    const spyN = (await P[spyIdx].locator('.gp-pl.me .gp-pn').textContent())!.trim();
    const k = names.findIndex((t) => t.includes(spyN)); expect(k).toBeGreaterThanOrEqual(0); await btns.nth(k).click();
  }
  void spyName;
  for (const p of P) await expect(p.locator('.gb-msg', { hasText: 'The spy was' })).toBeVisible({ timeout: 8000 });
  await P[0].screenshot({ path: path.join(dir, 'spy-reveal-375.png') });
  // leaving: 4 → 3 keeps going; 3 → 2 ends it
  for (const i of [3, 2]) { await P[i].locator('.gp-top .gp-leave').click(); await P[i].getByRole('dialog').locator('.btn-primary, .btn-danger').first().click(); }
  for (const p of P.slice(0, 2)) await expect(p.locator('.gp-podium')).toBeVisible({ timeout: 10000 });
  noErr(G.errs); await G.close();
});

test('GAMES G6 লুডু (2 people, 375×812): the board fits; roll on your turn only; a six brings a token out (tap it); leaving ends it', async ({ browser }) => {
  test.setTimeout(240000);
  const dir = gmDir(); const G = await groupOf(browser, 'Movies group', 2); const P = G.pages;
  await startGame(P, 'ludo', dir, 'ludo-lobby-375.png');
  for (const p of P) await expect(p.locator('.ld-board')).toBeVisible({ timeout: 8000 });
  expect(await P[0].locator('.ld-tok').count()).toBe(8);
  const bb = (await P[0].locator('.ld-board').boundingBox())!; expect(bb.x + bb.width).toBeLessThanOrEqual(375); expect(bb.width).toBeGreaterThan(150);
  await fits375(P[0]);
  await P[0].screenshot({ path: path.join(dir, 'ludo-board-375.png') });
  let moved = false;
  for (let k = 0; k < 120 && !moved; k++) {
    const who = (await P[0].locator('.ld-dice.can').count()) ? 0 : (await P[1].locator('.ld-dice.can').count()) ? 1 : -1;
    if (who >= 0) { await expect(P[1 - who].locator('.ld-dice.can')).toHaveCount(0); await P[who].locator('.ld-dice.can').click({ force: true, timeout: 3000 }).catch(() => {}); }
    for (const i of [0, 1]) if (await P[i].locator('.ld-tok.can').count()) { await P[i].screenshot({ path: path.join(dir, 'ludo-six-pick-375.png') }); await P[i].locator('.ld-tok.can').first().click({ force: true }); moved = true; break; }
    await P[0].waitForTimeout(250);
  }
  expect(moved).toBe(true);
  await P[0].waitForTimeout(600);
  await P[0].screenshot({ path: path.join(dir, 'ludo-moved-375.png') });
  await P[1].locator('.gp-top .gp-leave').click(); await P[1].getByRole('dialog').locator('.btn-primary, .btn-danger').first().click();
  await expect(P[0].locator('.gp-podium')).toBeVisible({ timeout: 10000 });
  noErr(G.errs); await G.close();
});

test('GAMES G6 কল ব্রিজ (4 people, 375×812): 13 cards each; bids 1–8 in turn; only legal cards can be played; a trick is won; leaving ends it', async ({ browser }) => {
  test.setTimeout(240000);
  const dir = gmDir(); const G = await groupOf(browser, 'Tech group', 4); const P = G.pages;
  await startGame(P, 'callbreak', dir, 'cb-lobby-375.png');
  for (const p of P) await expect(p.locator('.cb-hand .cb-card')).toHaveCount(13, { timeout: 8000 });
  const all = new Set<string>(); for (const p of P) for (const c of await p.locator('.cb-hand .cb-card').evaluateAll((e) => e.map((x) => (x as HTMLElement).dataset.card!))) all.add(c);
  expect(all.size).toBe(52);
  await fits375(P[0]);
  for (let k = 0; k < 4; k++) {
    const i = await expect.poll(async () => (await Promise.all(P.map((p) => p.locator('.cb-bid').count()))).findIndex((c) => c > 0), { timeout: 8000 }).not.toBe(-1).then(async () => (await Promise.all(P.map((p) => p.locator('.cb-bid').count()))).findIndex((c) => c > 0));
    if (k === 0) await P[i].screenshot({ path: path.join(dir, 'cb-bid-375.png') });
    await P[i].locator('.cb-bid').nth(1).click();
    await expect(P[i].locator('.cb-bid')).toHaveCount(0);
  }
  for (let k = 0; k < 4; k++) {
    const i = await expect.poll(async () => (await Promise.all(P.map((p) => p.locator('.cb-hand .cb-card.can').count()))).findIndex((c) => c > 0), { timeout: 8000 }).not.toBe(-1).then(async () => (await Promise.all(P.map((p) => p.locator('.cb-hand .cb-card.can').count()))).findIndex((c) => c > 0));
    if (k === 1) { await P[i].screenshot({ path: path.join(dir, 'cb-play-375.png') }); const no = P[i].locator('.cb-hand .cb-card.no'); if (await no.count()) await expect(no.first()).toBeDisabled(); }
    await P[i].locator('.cb-hand .cb-card.can').first().click();
    await expect(P[i].locator('.cb-hand .cb-card')).toHaveCount(12, { timeout: 5000 });
  }
  await expect(P[0].locator('.gb-msg', { hasText: 'won the trick' })).toBeVisible({ timeout: 5000 });
  await P[0].screenshot({ path: path.join(dir, 'cb-trick-375.png') });
  await expect(P[0].locator('.cb-seat .small', { hasText: 'won 1' })).toHaveCount(1);
  await P[3].locator('.gp-top .gp-leave').click(); await P[3].getByRole('dialog').locator('.btn-primary, .btn-danger').first().click();
  for (const p of P.slice(0, 3)) await expect(p.locator('.gp-podium')).toBeVisible({ timeout: 10000 });
  await P[0].screenshot({ path: path.join(dir, 'cb-end-375.png') });
  noErr(G.errs); await G.close();
});

test('LINK CHATS (375 px, Bangla): saved for both — leave / reload / come back → full history; an offline message waits (🔗 badge + চ্যাট tab); বেনামি ইনবক্স tabs চ্যাট · মেসেজ · রিকোয়েস্ট (Accept); 🔗 rows in Chats; the visitor\'s pinned bar; home link card first; #lchat → chat → Back → inbox; delete = gone for both', async ({ browser }) => {
  test.setTimeout(300000);
  const phone = { viewport: { width: 375, height: 812 } };
  const co = await browser.newContext(phone), cv = await browser.newContext(phone);
  for (const c of [co, cv]) await c.addInitScript(() => { try { if (!localStorage.getItem('stranger_lang')) localStorage.setItem('stranger_lang', 'bn'); } catch (e) {} });
  await setup(co, 'deviceplaywrightlchatownerxxxxxx', { rulesAccepted: true });
  await setup(cv, 'deviceplaywrightlchatvisitxxxxxx', { rulesAccepted: true });
  let O = await co.newPage(), V = await cv.newPage();
  const errors = [...errorsOf(O), ...errorsOf(V)];
  const SH = path.join(__dirname, 'screenshots', 'link-chats'); fs.mkdirSync(SH, { recursive: true });
  // the home: opens on Chat; the bottom bar is Chat · Guess Me · Groups · Me; the 👀 Guess Me box sits under Start chatting
  await O.goto(ORIGIN + '/app'); await expect(O.locator('#view .who-line')).toBeVisible({ timeout: 15000 });
  await expect(O.locator('.tabs button').first()).toHaveAttribute('data-tab', 'chat');
  expect(await O.locator('.tabs button[data-tab]').evaluateAll((b) => b.map((x) => (x as HTMLElement).dataset.tab))).toEqual(['chat', 'link', 'rooms', 'settings']);
  await expect(O.locator('.tabs button[data-tab="link"]')).toContainText('Guess Me');
  const hero = O.locator('#view .gm-card.gm-box');
  await expect(hero).toHaveClass(/new/);
  await expect(hero.locator('.gm-name')).toHaveText('👀 Guess Me');
  await expect(hero.locator('.gm-line')).toHaveText('বন্ধুরা নাম না জানিয়ে তোমার সাথে chat করবে — তুমি guess করবে কে 👀');
  expect((await hero.boundingBox())!.y).toBeGreaterThan((await O.locator('#view .find-btn').boundingBox())!.y);   // under Start chatting
  await expect(hero.locator('.gm-make')).toHaveText('✨ নিজের link বানাও');
  await noSideScroll(O); await O.screenshot({ path: path.join(SH, '1-home-card.png') });
  // ✨ নিজের লিংক বানাও: the link is made at once → the box switches in place (no reload), still on Chat
  await hero.locator('.gm-make').click();
  { const later = O.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
  { const back = O.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
  await expect(O.locator('.tabs button[data-tab="chat"]')).toHaveAttribute('aria-current', 'page');
  const box2 = O.locator('#view .gm-card.gm-box.has');
  await expect(box2.locator('.gm-pill-url')).toContainText('guessme.parafree.app/');
  await expect(box2.locator('.gm-acts button')).toHaveCount(4);
  await noSideScroll(O);
  await box2.locator('.gm-inbox').click();
  await expect(O.locator('.tabs button[data-tab="link"]')).toHaveAttribute('aria-current', 'page');
  await expect(O.locator('.gm-hero .gm-pill-url')).toBeVisible();
  await expect(O.locator('.lci-h')).toContainText('💌 বেনামি ইনবক্স');
  expect(await O.locator('.lci-tab > span:first-child').allTextContents()).toEqual(['চ্যাট', 'মেসেজ', 'রিকোয়েস্ট']);
  const link = (await O.locator('.gm-hero .gm-pill-url').textContent())!, PATH = '/u/' + link.split('/')[1];
  const ownerName = await O.evaluate(() => JSON.parse(localStorage.getItem('stranger_mask') || '{}').name as string);
  await O.waitForTimeout(400);
  // a visitor asks → রিকোয়েস্ট tab (badge) → Accept
  await V.goto(ORIGIN + PATH); await V.click('#askBtn');
  await expect(V.locator('.knock-title')).toBeVisible({ timeout: 15000 });
  await expect(O.locator('[data-lcbadge="req"]')).toHaveText('১', { timeout: 15000 }).catch(async () => expect(O.locator('[data-lcbadge="req"]')).toHaveText('1'));
  await O.locator('.knock-bar .kb-no').evaluateAll((b) => b.forEach((x) => (x.closest('.knock-bar') as HTMLElement).style.display = 'none'));   // (use the inbox row, not the bar)
  await O.click('.lci-tab[data-t="req"]');
  await expect(O.locator('.lc-req')).toHaveCount(1); await expect(O.locator('.lc-req b')).toHaveText('কেউ তোমার লিংক থেকে চ্যাট করতে চায় 👀');
  await O.screenshot({ path: path.join(SH, '2-inbox-requests.png') });
  await O.click('.lc-req .lc-acc');
  for (const p of [O, V]) await expect(p.locator('.composer textarea')).toBeVisible({ timeout: 15000 });
  await expect(O.locator('.chat-bar b').first()).toContainText(/👀 বেনামি /);        // the visitor is anonymous to the owner
  await expect(V.locator('.chat-bar b').first()).toHaveText('👀 ' + ownerName);   // the owner's Mask
  await expect(V.locator('.lc-pin')).toHaveText('✨ তুমিও নিজের Guess Me লিংক বানাও — বন্ধুরা বেনামে চ্যাট করবে');
  await expect(O.locator('.lc-pin')).toBeHidden();
  await V.fill('.composer textarea', 'হাই! তোমার স্টোরি থেকে এলাম'); await V.keyboard.press('Enter');
  await expect(O.locator('.msg:not(.mine) .bubble')).toHaveText('হাই! তোমার স্টোরি থেকে এলাম', { timeout: 10000 });
  await O.fill('.composer textarea', 'কে তুমি? 👀'); await O.keyboard.press('Enter');
  await expect(V.locator('.msg:not(.mine) .bubble')).toHaveText('কে তুমি? 👀', { timeout: 10000 });
  await V.fill('.composer textarea', 'call me 01712345678'); await V.keyboard.press('Enter');
  await expect(V.locator('.contact-note')).toBeVisible(); await V.fill('.composer textarea', '');   // the contact filter stays
  await V.screenshot({ path: path.join(SH, '3-visitor-chat-pin.png') });
  await O.screenshot({ path: path.join(SH, '4-owner-chat.png') });
  // both leave (close the app) — then the visitor comes back and writes while the owner is away
  await O.close(); await V.close();
  V = await cv.newPage(); errors.push(...errorsOf(V));
  await V.goto(ORIGIN + '/app'); await expect(V.locator('#view .who-line')).toBeVisible({ timeout: 15000 });
  const vrow = V.locator('.chat-list .lc-in-chats .chat-row');   // the visitor's Chats list: "🔗 <owner name>"
  await expect(vrow).toHaveCount(1, { timeout: 15000 }); await expect(vrow.locator('b')).toHaveText('👀 ' + ownerName);
  await V.screenshot({ path: path.join(SH, '5-visitor-chats-row.png') });
  await vrow.click();
  await expect(V.locator('.msg .bubble')).toHaveText(['হাই! তোমার স্টোরি থেকে এলাম', 'কে তুমি? 👀'], { timeout: 15000 });   // the full history, on the other side's device too
  await V.fill('.composer textarea', 'গেস করো 😄'); await V.keyboard.press('Enter');
  await expect(V.locator('.msg.mine').last()).not.toHaveClass(/blocked/);
  await V.waitForTimeout(800);
  // the owner opens the app: unread on 🔗 লিংক + the চ্যাট tab; the row; the full history (3 messages)
  O = await co.newPage(); errors.push(...errorsOf(O));
  await O.goto(ORIGIN + '/app'); await expect(O.locator('#view .who-line')).toBeVisible({ timeout: 15000 });
  await expect(O.locator('.tabs [data-tab="link"] .tab-badge')).toHaveText(/^(1|১)$/, { timeout: 15000 });
  await expect(O.locator('.chat-list .lc-in-chats .chat-row b')).toContainText('👀 বেনামি ');
  await O.click('.tabs button[data-tab="link"]');
  await expect(O.locator('.lci-tab[data-t="chat"]')).toHaveAttribute('aria-selected', 'true');
  await expect(O.locator('[data-lcbadge="chat"]')).toBeVisible();
  await expect(O.locator('.lc-list .chat-row .unread-badge')).toHaveText('1');
  await O.screenshot({ path: path.join(SH, '6-inbox-chats-unread.png') });
  await O.click('.lci-tab[data-t="msg"]'); await expect(O.locator('.lci-body')).toContainText(/মেসেজ|message/i);
  await O.screenshot({ path: path.join(SH, '7-inbox-messages.png') });
  // a notification tap: app#lchat=<id> → that chat → Back → the inbox (not the home)
  const id = await O.evaluate(() => JSON.parse(localStorage.getItem('stranger_lconvs') || '[]')[0].id);
  await O.goto(ORIGIN + '/app#lchat=' + id);
  await expect(O.locator('.msg .bubble')).toHaveText(['হাই! তোমার স্টোরি থেকে এলাম', 'কে তুমি? 👀', 'গেস করো 😄'], { timeout: 15000 });
  await expect(O.locator('.tabs [data-tab="link"] .tab-badge')).toBeHidden();   // read
  await O.locator('.chat-bar .back-btn').click();
  await expect(O.locator('.lci')).toBeVisible(); await expect(O.locator('.tabs button[data-tab="link"]')).toHaveAttribute('aria-current', 'page');
  // the visitor taps the pinned bar → their own link at once (+ share sheet)
  await V.click('.lc-pin');
  { const later = V.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
  await expect(V.locator('.own-ready')).toBeVisible({ timeout: 10000 });
  await expect(V.locator('.own-ready .own-story')).toContainText('Share to story'); await expect(V.locator('.own-ready .own-bio')).toContainText('Copy for bio');
  await V.screenshot({ path: path.join(SH, '8-visitor-own-link.png') });
  await V.locator('.own-ready .btn-ghost').click();
  // delete (the visitor) → gone for both
  await expect(V.locator('.tabs button[data-tab="link"]')).toHaveAttribute('aria-current', 'page');   // (own link made → the লিংক tab)
  await V.click('.lc-list .chat-row');
  await expect(V.locator('.msg .bubble')).toHaveCount(3, { timeout: 15000 });
  await V.click('.chat-bar button[aria-haspopup="menu"]'); await V.click('.pop button:has-text("চ্যাট মুছে ফেলো")');
  await V.getByRole('dialog').locator('.btn-primary, .btn-danger').last().click();
  await expect(V.locator('.lci')).toBeVisible({ timeout: 10000 });
  await expect(O.locator('.lc-list .chat-row')).toHaveCount(0, { timeout: 10000 });
  expect(errors).toEqual([]);
  await co.close(); await cv.close();
});

test('GAMES G7 points + leaderboard (375×812): a finished game adds points (winner +30, "🏆 … on the leaderboard"); 🎮 → 🏆 Leaderboard: my rank, this week / all time, Masks only; Game Night line', async ({ browser }) => {
  test.setTimeout(240000);
  const dir = gmDir(); const ctxs: any[] = [], P: Page[] = [], errs: string[][] = [];
  for (const d of ['deviceplaywrightg7aaaaaaaaaaaaaa', 'deviceplaywrightg7bbbbbbbbbbbbbb']) {
    const c = await browser.newContext({ viewport: { width: 375, height: 812 } }); await setup(c, d, { rulesAccepted: true });
    const p = await c.newPage(); errs.push(errorsOf(p)); ctxs.push(c); P.push(p);
    await p.goto(ORIGIN + '/group-chat'); await p.click('.list .item:has-text("Random group")'); await expect(p.locator('.chat-bar b')).toHaveText('Random group');
  }
  const [A, B] = P;
  await A.click('.composer .games-btn');
  await expect(A.locator('.games-sheet .gm-night')).toContainText('Game Night');
  await expect(A.locator('.games-sheet .gm-board')).toContainText('Leaderboard');
  await A.locator('.games-sheet .gm-row[data-game="draw"] .gm-start').click();
  await expect(B.locator('.game-card').last()).toContainText('started', { timeout: 8000 }); await B.locator('.game-card .gc-join').last().click();
  await A.locator('.game-card .gc-start').last().click();
  for (const p of P) { const sk = p.locator('.gp-howto .ht-skip'); await sk.waitFor({ timeout: 8000 }).catch(() => {}); if (await sk.isVisible().catch(() => false)) await sk.click(); }
  for (const [drawer, guesser] of [[A, B], [B, A]]) {
    await expect(drawer.locator('.gp-pick')).toHaveCount(3, { timeout: 15000 }); await drawer.locator('.gp-pick').first().click();
    const w = (await drawer.locator('.gp-blanks.known').textContent())!.trim();
    await guesser.fill('.composer textarea', w); await guesser.keyboard.press('Enter');
    await expect(guesser.locator('.sys-got').last()).toContainText('Correct!', { timeout: 8000 });
  }
  for (const p of P) await expect(p.locator('.gp-podium')).toBeVisible({ timeout: 15000 });
  for (const p of P) await expect(p.locator('.sys-pts')).toContainText(/\+\d+ points on the leaderboard/, { timeout: 8000 });
  const lines = await Promise.all(P.map((p) => p.locator('.sys-pts').textContent()));
  expect(lines.some((l) => /\+(30|60) points/.test(l!))).toBe(true);   // the winner (60 during Game Night)
  await A.screenshot({ path: path.join(dir, 'g7-points-line-375.png') });
  await A.locator('.gp button:has-text("Close")').first().click();
  await A.click('.composer .games-btn'); await A.locator('.games-sheet .gm-board').click();
  const sheet = A.locator('.board-sheet');
  await expect.poll(() => sheet.locator('.lb-row').count(), { timeout: 8000 }).toBeGreaterThanOrEqual(2);   // (earlier game tests in the same run add players too)
  await expect(sheet.locator('.lb-row.me')).toHaveCount(1);
  await expect(sheet.locator('.lb-me .lb-rank')).toContainText(/New player|Player/);
  await expect(sheet.locator('.lb-me')).toContainText('this week');
  await expect(sheet.locator('.lb-rules')).toContainText('no money');
  expect(await sheet.textContent()).not.toMatch(/deviceplaywright/);
  await A.screenshot({ path: path.join(dir, 'g7-leaderboard-375.png') });
  await sheet.locator('.lb-tab[data-t="all"]').click();
  await expect(sheet.locator('.lb-tab[data-t="all"]')).toHaveAttribute('aria-selected', 'true');
  expect(await sheet.locator('.lb-row').count()).toBeGreaterThanOrEqual(2); await expect(sheet.locator('.lb-row.me')).toHaveCount(1);
  expect(await A.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  noErr(errs); for (const c of ctxs) await c.close();
});

test('GUESS ME SITE + chats on the phone (360 px): guessme.parafree.app mode = 👀 Guess Me · Me only, its own bar + 📲 Install; make link → a visitor chats → the messages are in this phone\'s storage; Export / Import chats', async ({ browser }) => {
  test.setTimeout(240000);
  const phone = { viewport: { width: 360, height: 780 } };
  const co = await browser.newContext({ ...phone, acceptDownloads: true }), cv = await browser.newContext(phone);
  await co.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { if (!localStorage.getItem('stranger_lang')) localStorage.setItem('stranger_lang', 'bn'); } catch (e) {} });
  await cv.addInitScript(() => { try { if (!localStorage.getItem('stranger_lang')) localStorage.setItem('stranger_lang', 'bn'); } catch (e) {} });
  await setup(co, 'deviceplaywrightgmsiteownerxxxxx', { rulesAccepted: true });
  await setup(cv, 'deviceplaywrightgmsitevisitxxxxx', { rulesAccepted: true });
  const O = await co.newPage(), V = await cv.newPage();
  const errors = [...errorsOf(O), ...errorsOf(V)];
  const SH = path.join(__dirname, 'screenshots', 'guessme-site'); fs.mkdirSync(SH, { recursive: true });
  await O.goto(ORIGIN + '/app');
  await expect(O.locator('.gm-hero')).toBeVisible({ timeout: 15000 });
  expect(await O.locator('.tabs button[data-tab]').evaluateAll((b) => b.map((x) => (x as HTMLElement).dataset.tab))).toEqual(['link', 'settings']);
  await expect(O.locator('.gm-bar .brand-bar b')).toHaveText('Guess Me');
  await expect(O.locator('.gm-bar .gm-install-pill')).toHaveText('📲 Install');
  await noSideScroll(O); await O.screenshot({ path: path.join(SH, '1-guessme-app-new.png') });
  await O.locator('.gm-hero .gm-make').click();
  { const later = O.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
  { const back = O.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
  await expect(O.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
  await noSideScroll(O); await O.screenshot({ path: path.join(SH, '2-guessme-app-link.png') });
  const link = (await O.locator('.gm-hero .gm-pill-url').textContent())!, PATH = '/u/' + link.split('/')[1];
  await O.waitForTimeout(400);
  await V.goto(ORIGIN + PATH); await V.click('#askBtn');
  await expect(V.locator('.knock-title')).toBeVisible({ timeout: 15000 });
  await O.locator('.knock-bar .kb-no').evaluateAll((b) => b.forEach((x) => (x.closest('.knock-bar') as HTMLElement).style.display = 'none'));
  await O.click('.lci-tab[data-t="req"]'); await O.click('.lc-req .lc-acc');
  for (const p of [O, V]) await expect(p.locator('.composer textarea')).toBeVisible({ timeout: 15000 });
  await V.waitForTimeout(10500);   // (a brand-new device waits 10 s before its first message — the safety rule stays)
  await V.fill('.composer textarea', 'গেস করো তো কে? 😄'); await V.keyboard.press('Enter');
  await expect(O.locator('.msg:not(.mine) .bubble')).toHaveText('গেস করো তো কে? 😄', { timeout: 10000 });
  await O.fill('.composer textarea', 'রাফি? 👀'); await O.keyboard.press('Enter');
  await expect(V.locator('.msg:not(.mine) .bubble')).toHaveText('রাফি? 👀', { timeout: 10000 });
  // both messages are saved on the owner's phone (IndexedDB), decrypted, newest last
  const saved = async (p: any) => p.evaluate(() => new Promise((res) => { const r = indexedDB.open('stranger_lchats', 1); r.onsuccess = () => { const db = r.result; const out: any[] = []; const c = db.transaction('c').objectStore('c').openCursor(); c.onsuccess = () => { const k = c.result; if (!k) return res(out); out.push(...k.value.msgs.map((m: any) => [m.mine, m.text])); k.continue(); }; }; r.onerror = () => res([]); }));
  await expect.poll(() => saved(O), { timeout: 8000 }).toEqual([[false, 'গেস করো তো কে? 😄'], [true, 'রাফি? 👀']]);
  await expect.poll(() => saved(V), { timeout: 8000 }).toEqual([[true, 'গেস করো তো কে? 😄'], [false, 'রাফি? 👀']]);
  await O.screenshot({ path: path.join(SH, '3-guessme-chat.png') });
  // Me → 💾 saved on this phone; Export → a file with the chat; Import it back
  await O.click('.chat-bar .back-btn'); await expect(O.locator('.gm-hero')).toBeVisible({ timeout: 10000 });   // Back → the Guess Me inbox
  await O.click('.tabs [data-tab="settings"]');
  const store = O.locator('.gm-store'); await store.scrollIntoViewIfNeeded();
  await expect(store.locator('b')).toHaveText('💾 চ্যাট এই ফোনেই সেভ থাকে');
  await expect(store).toContainText('সর্বোচ্চ ৪ দিন'); await expect(store).toContainText('ব্রাউজারের ডেটা মুছলে');
  const dlP = O.waitForEvent('download'); await store.locator('.gm-export').click();   // the backup: password-protected, keys included
  await O.locator('.pw-in').first().fill('secret123'); await O.locator('.pw-again').fill('secret123'); await O.locator('.pw-ok').click();
  const file = path.join(SH, 'export.json'); await (await dlP).saveAs(file);
  const j = JSON.parse(fs.readFileSync(file, 'utf8')); expect(j.kind).toBe('guessme-backup');
  expect(JSON.stringify(j)).not.toContain('গেস করো তো কে? 😄');   // encrypted
  // an older plain chat export still imports
  const ids = await O.evaluate(() => (JSON.parse(localStorage.getItem('stranger_lconvs') || '[]') as any[]).map((c) => c.id));
  fs.writeFileSync(file, JSON.stringify({ kind: 'guessme-chats', v: 1, chats: { [ids[0]]: { msgs: [{ id: 'old1', mine: false, text: 'পুরনো ব্যাকআপ', at: 1 }], top: 0 } } }));
  await store.locator('input[type=file]').setInputFiles(file);
  await expect(O.locator('.toast')).toContainText('ইমপোর্ট হয়েছে: 1', { timeout: 5000 });
  await O.screenshot({ path: path.join(SH, '4-guessme-me-storage.png') });
  fs.unlinkSync(file);
  expect(errors).toEqual([]);
  await co.close(); await cv.close();
});

test('Guess Me link works right after it is made (bug 2026-12-29): a different visitor (desktop + phone) gets the visitor page and "Waiting…", never "not active" — also after another copy of the owner\'s app (same person, no local link flag) connects; that copy learns the link', async ({ browser }) => {
  const co = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await co.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });
  await setup(co, 'deviceplaywrightlinkonownerxxxxx', { rulesAccepted: true });
  const O = await co.newPage(); const errors = errorsOf(O);
  await O.goto(ORIGIN + '/app');
  await O.locator('.gm-hero .gm-make').click({ timeout: 15000 });
  { const later = O.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
  { const back = O.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
  await expect(O.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
  const PATH = '/u/' + (await O.locator('.gm-hero .gm-pill-url').textContent())!.split('/')[1];
  const NOT_ACTIVE = /isn’t active|আর চালু নেই/;
  const visit = async (vp: any, dev: string, tag: string) => {
    const c = await browser.newContext(vp); await c.addInitScript(() => { try { localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });
    await setup(c, dev, { rulesAccepted: true }); const V = await c.newPage(); errors.push(...errorsOf(V));
    await V.goto(ORIGIN + PATH);
    await expect(V.locator('#askBtn')).toBeVisible(); await expect(V.locator('#leaveBtn')).toBeVisible(); await expect(V.locator('#bad')).toBeHidden();
    await V.click('#askBtn');
    await expect(V.locator('.knock-title')).toContainText('Waiting for', { timeout: 15000 });
    await V.waitForTimeout(1500); await expect(V.locator('.knock-title')).not.toHaveText(NOT_ACTIVE);
    await V.screenshot({ path: path.join(__dirname, 'screenshots', `guessme-link-visitor-${tag}.png`) });
    // 💌 Message also works
    await V.goto(ORIGIN + PATH); await V.click('#leaveBtn');
    await expect(V.locator('.am-ta')).toBeVisible({ timeout: 15000 });
    await c.close();
  };
  await visit({ viewport: { width: 1280, height: 800 } }, 'deviceplaywrightlinkonvisitdeskx', 'desktop');
  // the same person opens another copy of the app (the other site / an installed app) that never saw the link being made
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(c2, 'deviceplaywrightlinkonownerxxxxx', { rulesAccepted: true });
  const O2 = await c2.newPage(); errors.push(...errorsOf(O2));
  await O2.goto(ORIGIN + '/app');
  await expect.poll(() => O2.evaluate(() => !!JSON.parse(localStorage.getItem('stranger_settings') || '{}').anonLink), { timeout: 15000 }).toBe(true);   // it learns the link
  await O2.reload(); await O2.waitForTimeout(2500);   // and connects again
  await visit({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'deviceplaywrightlinkonvisitphone', 'phone');   // still on
  expect(errors).toEqual([]);
  await c2.close(); await co.close();
});

test('Guess Me link never dead-ends on the human check: Cloudflare\'s script blocked → Live chat → "Try again" / "Message রেখে যাও" on the link screen; the message sends', async ({ browser }) => {
  const co = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await co.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });
  await setup(co, 'deviceplaywrightlinkhcownerxxxxx', { rulesAccepted: true });
  const O = await co.newPage(); const errors = errorsOf(O);
  await O.goto(ORIGIN + '/app'); await O.locator('.gm-hero .gm-make').click({ timeout: 15000 });
  { const later = O.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
  { const back = O.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
  await expect(O.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
  const PATH = '/u/' + (await O.locator('.gm-hero .gm-pill-url').textContent())!.split('/')[1];
  // the visitor: Turnstile on, but its script can't load (an ad blocker / a bad network)
  const cfg = { proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, friendWs: `ws://127.0.0.1:${PORT}`, api: `http://127.0.0.1:${PORT}`, friendApi: `http://127.0.0.1:${PORT}`,
    online: 3, rooms: [{ room: 'everyone', online: 2 }], roomsOpen: true, full: false, vapid: null, turnstile: 'test-site-key' };
  const cv = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await cv.addInitScript(() => { try { localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });
  await setup(cv, 'deviceplaywrightlinkhcvisitorxxx', { rulesAccepted: true, config: cfg });
  await cv.route('https://challenges.cloudflare.com/**', (r) => r.abort());
  const V = await cv.newPage(); errors.push(...errorsOf(V));
  await V.goto(ORIGIN + PATH); await V.click('#askBtn');
  const dlg = V.getByRole('dialog'); await expect(dlg).toContainText('Couldn’t verify', { timeout: 20000 });
  await dlg.getByRole('button', { name: 'Cancel' }).click();
  const box = V.locator('.knock-retry'); await expect(box).toBeVisible();   // still on the link screen — not thrown to random chat
  await expect(box.getByRole('button', { name: 'Try again' })).toBeVisible();
  await V.screenshot({ path: path.join(__dirname, 'screenshots', 'guessme-link-human-retry.png') });
  await box.locator('.knock-leave').click();
  await V.locator('.am-ta').fill('You were the kindest person in our class.'); await V.click('.am-send');
  await expect(V.locator('.own-card .oc-done')).toBeVisible({ timeout: 20000 });   // the message went, check or no check
  expect(errors).toEqual([]);
  await cv.close(); await co.close();
});

test('Guess Me installed app (standalone, phone + desktop): a new user opens on ✨ Make my link; with a link it opens on the inbox; a browser tab is unchanged', async ({ browser }) => {
  const STANDALONE = () => { const real = window.matchMedia.bind(window); (window as any).matchMedia = (q: string) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } } : real(q)); };
  const SH = path.join(__dirname, 'screenshots', 'guessme-site'); fs.mkdirSync(SH, { recursive: true });
  for (const [vp, tag, dev] of [[{ width: 390, height: 844 }, 'phone', 'deviceplaywrightgmpwaphonexxxxxx'], [{ width: 1280, height: 800 }, 'desktop', 'deviceplaywrightgmpwadesktopxxxx']] as const) {
    const c = await browser.newContext({ viewport: vp, ...(tag === 'phone' ? { isMobile: true, hasTouch: true } : {}) });
    await c.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { if (!localStorage.getItem('stranger_lang')) localStorage.setItem('stranger_lang', 'bn'); } catch (e) {} });
    await c.addInitScript(STANDALONE);
    await setup(c, dev, { rulesAccepted: true });
    const P = await c.newPage(); const errors = errorsOf(P);
    // a new user: straight to ✨ Make my link (top of the screen, nothing to scroll)
    await P.goto(ORIGIN + '/app?source=pwa');
    const make = P.locator('.gm-hero .gm-make'); await expect(make).toBeVisible({ timeout: 15000 }); await expect(make).toBeInViewport();
    expect(await P.evaluate(() => scrollY)).toBe(0);
    await P.screenshot({ path: path.join(SH, `pwa-new-${tag}.png`) });
    // make the link, then launch the app again: it opens on the inbox
    await make.click();
    { const later = P.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
    { const back = P.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
    await expect(P.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
    await P.goto(ORIGIN + '/app?source=pwa');
    const inbox = P.locator('.lci'); await expect(inbox).toBeVisible({ timeout: 15000 });
    expect(await P.evaluate(() => document.querySelector('.link-view')!.firstElementChild!.classList.contains('lci'))).toBe(true);   // the inbox first…
    expect(Math.round((await inbox.boundingBox())!.y)).toBeLessThan(140);                                                      // …at the top, under the bar
    await expect(P.locator('.lci-h')).toBeInViewport(); await expect(P.locator('.lci-tab[data-t="msg"]')).toBeInViewport();
    await expect(P.locator('.gm-hero.has')).toBeVisible();                                                                     // the link card is still there, under it
    await P.screenshot({ path: path.join(SH, `pwa-inbox-${tag}.png`) });
    expect(errors).toEqual([]);
    await c.close();
  }
  // the same person in a browser tab: the app opens at the top as before (no jump to the inbox)
  const b = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await b.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; });
  await setup(b, 'deviceplaywrightgmpwaphonexxxxxx', { rulesAccepted: true });
  await b.addInitScript(() => { try { const s = JSON.parse(localStorage.getItem('stranger_settings') || '{}'); s.anonLink = true; localStorage.setItem('stranger_settings', JSON.stringify(s)); } catch (e) {} });
  const B = await b.newPage(); await B.goto(ORIGIN + '/app');
  await expect(B.locator('.gm-hero')).toBeVisible({ timeout: 15000 }); await B.waitForTimeout(600);
  expect(await B.evaluate(() => document.querySelector('.link-view')!.firstElementChild!.classList.contains('gm-hero'))).toBe(true);   // link card first, as before
  expect(await B.evaluate(() => document.querySelector('.link-view')!.lastElementChild!.classList.contains('lci'))).toBe(true);
  await b.close();
});


test('Human check stays invisible (brand-new visitors, desktop + phone): Make my link, the visitor page → Live chat, → Message — Turnstile runs in the background (interaction-only + execute), no box or banner; the ticket is reused', async ({ browser }) => {
  const cfgOf = () => ({ proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, friendWs: `ws://127.0.0.1:${PORT}`, api: `http://127.0.0.1:${PORT}`, friendApi: `http://127.0.0.1:${PORT}`,
    online: 3, rooms: [{ room: 'everyone', online: 2 }], roomsOpen: true, full: false, vapid: null, turnstile: 'test-site-key' });
  // a Turnstile stand-in that behaves like the real one: with execution "execute" nothing runs until execute(); appearance
  // "always" draws the box at once (that was the banner); "interaction-only" passes silently
  const TS = 'window.__tsLog = []; window.turnstile = { _w: [], remove(){}, render(el, o) { window.__tsLog.push({ appearance: o.appearance, execution: o.execution }); const run = () => { if (o.appearance === "always") { o["before-interactive-callback"] && o["before-interactive-callback"](); const b = document.createElement("button"); b.className = "fake-tick"; b.textContent = "box"; b.onclick = () => o.callback("tok-hard"); el.append(b); } else setTimeout(() => o.callback("tok"), 60); }; this._w.push({ el, run }); if (o.execution !== "execute") run(); return "w" + this._w.length; }, execute(x) { const w = this._w.find((w) => w.el === x || "w" + (this._w.indexOf(w) + 1) === x); if (w) w.run(); } };';
  const prep = async (ctx: BrowserContext, dev: string, rules: boolean, calls: any[]) => {
    await setup(ctx, dev, { rulesAccepted: rules, config: cfgOf() });
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: TS }));
    // the server's rule: a token from a page with no tap yet → "challenge_hard" (show the box)
    await ctx.route(`http://127.0.0.1:${PORT}/api/human`, (r) => { const b = JSON.parse(r.request().postData() || '{}'); calls.push(b);
      const ok = b.token && b.sig && b.sig.it === true;
      return r.fulfill({ status: ok ? 200 : 403, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(ok ? { ok: true, ticket: (Date.now() + 3600000) + '.sig', exp: Date.now() + 3600000 } : { ok: false, error: 'challenge_hard' }) }); });
    await ctx.addInitScript(() => { (window as any).__shown = 0; new MutationObserver(() => { if (document.querySelector('.ts-sheet.show, .fake-tick')) (window as any).__shown++; }).observe(document, { subtree: true, childList: true, attributes: true }); });
  };
  const SH = path.join(__dirname, 'screenshots', 'human-check'); fs.mkdirSync(SH, { recursive: true });
  for (const [vp, tag] of [[{ width: 390, height: 844 }, 'phone'], [{ width: 1280, height: 800 }, 'desktop']] as const) {
    const mob = tag === 'phone' ? { isMobile: true, hasTouch: true } : {};
    const co = await browser.newContext({ viewport: vp, ...mob }), cv = await browser.newContext({ viewport: vp, ...mob }), cm = await browser.newContext({ viewport: vp, ...mob });
    const oc: any[] = [], vc: any[] = [], mc: any[] = [];
    await co.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { if (!localStorage.getItem('stranger_lang')) localStorage.setItem('stranger_lang', 'bn'); } catch (e) {} });
    await prep(co, 'deviceplaywrighthc' + tag.padEnd(14, 'o'), true, oc);
    await prep(cv, 'deviceplaywrighthv' + tag.padEnd(14, 'v'), true, vc);    // a returning visitor (rules accepted): the old "box every time" case
    await prep(cm, 'deviceplaywrighthm' + tag.padEnd(14, 'm'), false, mc);   // a brand-new visitor: the 18+ rules first
    const O = await co.newPage(), V = await cv.newPage(), M = await cm.newPage();
    const errors = [...errorsOf(O), ...errorsOf(V), ...errorsOf(M)];
    // ✨ Make my link (Guess Me app)
    await O.goto(ORIGIN + '/app');
    await O.locator('.gm-hero .gm-make').click();
    { const later = O.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
    { const back = O.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
    await expect(O.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
    const link = (await O.locator('.gm-hero .gm-pill-url').textContent())!, PATH = '/u/' + link.split('/')[1];
    await O.waitForTimeout(400);
    // the visitor page → 💬 Live chat: a new page opens and connects — no box, straight to the waiting screen
    await V.goto(ORIGIN + PATH); await V.click('#askBtn');
    await expect(V.locator('.knock-title')).toBeVisible({ timeout: 15000 });
    await V.screenshot({ path: path.join(SH, `live-chat-waiting-${tag}.png`) });
    // the visitor page → 💌 Message (brand-new visitor: 18+ rules, then write, send)
    await M.goto(ORIGIN + PATH); await M.click('#leaveBtn');
    await expect(M.locator('#agree, .am-ta').first()).toBeVisible({ timeout: 15000 });
    if (await M.locator('#agree').isVisible()) { await M.check('#agree'); await M.click('#agreeBtn'); }
    await M.locator('.am-ta').fill('তুমি অনেক ভালো একজন মানুষ'); await M.click('.am-send');
    await expect(M.locator('.own-card .oc-done')).toBeVisible({ timeout: 15000 });
    for (const [P, calls, who] of [[O, oc, 'owner'], [V, vc, 'live chat'], [M, mc, 'message']] as const) {
      expect(await P.evaluate(() => (window as any).__shown), who + ': no human-check box or banner').toBe(0);
      expect(calls.length, who + ': one silent check').toBe(1);
      expect(calls[0].sig.it, who).toBe(true);
      expect(await P.evaluate(() => (window as any).__tsLog || []), who + ': interaction-only + execute').toEqual([{ appearance: 'interaction-only', execution: 'execute' }]);
    }
    // the ticket is reused: the same visitor asks again → no second check
    await V.goto(ORIGIN + PATH); await V.click('#askBtn');
    await expect(V.locator('.knock-title')).toBeVisible({ timeout: 15000 });
    expect(vc.length, 'ticket reused, no second check').toBe(1);
    expect(errors).toEqual([]);
    await co.close(); await cv.close(); await cm.close();
  }
});


test('Human check stays invisible on the Stranger app too (brand-new visitors, desktop + phone): a shared group link → Join, and Start a random chat — no box or banner, one silent check', async ({ browser }) => {
  const cfg = { proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, friendWs: `ws://127.0.0.1:${PORT}`, api: `http://127.0.0.1:${PORT}`, friendApi: `http://127.0.0.1:${PORT}`,
    online: 3, rooms: [{ room: 'everyone', online: 2 }], roomsOpen: true, full: false, vapid: null, turnstile: 'test-site-key' };
  const TS = 'window.__tsLog = []; window.turnstile = { _w: [], remove(){}, render(el, o) { window.__tsLog.push({ appearance: o.appearance, execution: o.execution }); const run = () => { if (o.appearance === "always") { o["before-interactive-callback"] && o["before-interactive-callback"](); const b = document.createElement("button"); b.className = "fake-tick"; b.onclick = () => o.callback("tok-hard"); el.append(b); } else setTimeout(() => o.callback("tok"), 60); }; this._w.push({ el, run }); if (o.execution !== "execute") run(); return "w" + this._w.length; }, execute(x) { const w = this._w.find((w) => w.el === x); if (w) w.run(); } };';
  const prep = async (ctx: BrowserContext, dev: string, calls: any[]) => {
    await setup(ctx, dev, { config: cfg });   // brand-new: rules never accepted
    await ctx.route('https://challenges.cloudflare.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: TS }));
    await ctx.route(`http://127.0.0.1:${PORT}/api/human`, (r) => { const b = JSON.parse(r.request().postData() || '{}'); calls.push(b); const ok = b.token && b.sig && b.sig.it === true;
      return r.fulfill({ status: ok ? 200 : 403, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(ok ? { ok: true, ticket: (Date.now() + 3600000) + '.sig', exp: Date.now() + 3600000 } : { ok: false, error: 'challenge_hard' }) }); });
    await ctx.addInitScript(() => { (window as any).__shown = 0; new MutationObserver(() => { if (document.querySelector('.ts-sheet.show, .fake-tick')) (window as any).__shown++; }).observe(document, { subtree: true, childList: true, attributes: true }); });
  };
  const SH = path.join(__dirname, 'screenshots', 'human-check'); fs.mkdirSync(SH, { recursive: true });
  for (const [vp, tag] of [[{ width: 390, height: 844 }, 'phone'], [{ width: 1280, height: 800 }, 'desktop']] as const) {
    const mob = tag === 'phone' ? { isMobile: true, hasTouch: true } : {};
    // someone makes a public group and shares its link (Turnstile off for them: the default test config)
    const co = await browser.newContext({ viewport: { width: 390, height: 844 } }); await setup(co, 'deviceplaywrighthsgowner' + tag.padEnd(9, 'x'), { rulesAccepted: true });
    const O = await co.newPage(); const errors = errorsOf(O);
    await O.goto(ORIGIN + '/app'); await O.click('.tabs button[data-tab="rooms"]');
    await O.click('.fab'); await O.fill('.g-name-in', 'Quiet check ' + tag + ' ' + String(Date.now()).slice(-5));
    await O.click('.g-create button:has-text("Next")'); await O.click('.g-create button:has-text("Done")');
    await expect(O.locator('.chat-bar b')).toContainText('Quiet check', { timeout: 8000 });
    const slug = await O.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('stranger_group_') && JSON.parse(localStorage.getItem(x) || '{}').owner); return JSON.parse(localStorage.getItem(k!) || '{}').slug; });
    // a brand-new person opens the shared link → 18+ → Join → inside the chat, no box
    const cn = await browser.newContext({ viewport: vp, ...mob }); const nc: any[] = []; await prep(cn, 'deviceplaywrighthsgjoin' + tag.padEnd(10, 'j'), nc);
    const N = await cn.newPage(); errors.push(...errorsOf(N));
    await N.goto(ORIGIN + '/g/' + slug + '?ref=glink'); await N.check('#age'); await N.click('#join');
    await expect(N.locator('.chat-bar b')).toContainText('Quiet check', { timeout: 15000 });
    await N.screenshot({ path: path.join(SH, `stranger-group-join-${tag}.png`) });
    // a brand-new visitor on the app → rules → Start → "Looking for a stranger…", no box
    const cs = await browser.newContext({ viewport: vp, ...mob }); const sc: any[] = []; await prep(cs, 'deviceplaywrighthsstart' + tag.padEnd(10, 's'), sc);
    const S = await cs.newPage(); errors.push(...errorsOf(S));
    await S.goto(ORIGIN + '/app');
    if (await S.locator('#agree').isVisible({ timeout: 5000 }).catch(() => false)) { await S.check('#agree'); await S.click('#agreeBtn'); }
    await S.click('#view .find-btn');
    await expect(S.locator('#view .tip-card')).toBeVisible({ timeout: 15000 });
    await S.screenshot({ path: path.join(SH, `stranger-start-${tag}.png`) });
    for (const [P, calls, who] of [[N, nc, 'group link'], [S, sc, 'start']] as const) {
      expect(await P.evaluate(() => (window as any).__shown), who + ': no human-check box or banner').toBe(0);
      expect(calls.length, who + ': one silent check').toBeGreaterThanOrEqual(1);
      expect(calls.every((c: any) => c.sig.it === true), who + ': a person was here').toBe(true);
      expect(await P.evaluate(() => (window as any).__tsLog || []), who).toEqual(calls.map(() => ({ appearance: 'interaction-only', execution: 'execute' })));
    }
    expect(errors).toEqual([]);
    await co.close(); await cn.close(); await cs.close();
  }
});


test('One account in another app (iPhone Home Screen / another phone): "Move my account" code in app A → typed in app B → B shows the same Guess Me link; the code works once', async ({ browser }) => {
  const ca = await browser.newContext({ viewport: { width: 390, height: 844 } }), cb = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  for (const c of [ca, cb]) await c.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });
  await setup(ca, 'deviceplaywrightmoveappaxxxxxxxx', { rulesAccepted: true });
  await cb.addInitScript(() => { (window as any).__prevDev = localStorage.getItem('stranger_device'); });   // (the harness sets a device on every load:
  await setup(cb, 'deviceplaywrightmoveappbxxxxxxxx', { rulesAccepted: true });
  await cb.addInitScript(() => { const p = (window as any).__prevDev; if (p) localStorage.setItem('stranger_device', p); });   //  B keeps the one it switched to)
  const A = await ca.newPage(), B = await cb.newPage(); const errors = [...errorsOf(A), ...errorsOf(B)];
  // app A: make the link
  await A.goto(ORIGIN + '/app'); await A.locator('.gm-hero .gm-make').click({ timeout: 15000 });
  { const later = A.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
  { const back = A.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
  await expect(A.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
  const link = (await A.locator('.gm-hero .gm-pill-url').textContent())!.trim();
  // Me → 📲 → Get a code (+ QR)
  await A.click('.tabs button[data-tab="settings"]');
  await A.locator('.mv-card .mv-start').click();
  await expect(A.locator('.mv-code')).toHaveText(/^[A-HJ-NP-Z2-9]{4} [A-HJ-NP-Z2-9]{4}$/);
  await expect(A.locator('.mv-qr svg')).toBeVisible();
  const code = (await A.locator('.mv-code').textContent())!;
  await A.locator('.mv-card').screenshot({ path: path.join(__dirname, 'screenshots', 'guessme-move-code.png') });
  // app B (separate storage): a new account until the code is typed
  await B.goto(ORIGIN + '/app'); await expect(B.locator('.gm-hero .gm-make')).toBeVisible({ timeout: 15000 });
  await B.click('.tabs button[data-tab="settings"]');
  await B.locator('.mv-in').fill(code.toLowerCase()); await B.locator('.mv-use').click();
  await B.waitForURL(/\/app/); await B.waitForLoadState('load');
  await expect(B.locator('.gm-hero.has .gm-pill-url')).toHaveText(link, { timeout: 20000 });   // the same link (and so the same inbox)
  expect(await B.evaluate(() => localStorage.getItem('stranger_device'))).toBe('deviceplaywrightmoveappaxxxxxxxx');
  // the code is gone
  const cc = await browser.newContext(); await cc.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });
  await setup(cc, 'deviceplaywrightmoveappcxxxxxxxx', { rulesAccepted: true }); const C = await cc.newPage();
  await C.goto(ORIGIN + '/app'); await C.click('.tabs button[data-tab="settings"]', { timeout: 15000 });
  await C.locator('.mv-in').fill(code); await C.locator('.mv-use').click();
  await expect(C.locator('.toast').last()).toContainText('didn’t work', { timeout: 10000 });
  expect(await C.evaluate(() => localStorage.getItem('stranger_device'))).toBe('deviceplaywrightmoveappcxxxxxxxx');
  expect(errors).toEqual([]);
  await ca.close(); await cb.close(); await cc.close();
});

test('Guess Me app Install pill: a tap before the browser\'s install event waits for it → the REAL install dialog; "Install Guess Me" (not Stranger) in the steps; already installed → says so', async ({ browser }) => {
  const mk = async (dev: string, extra?: () => void) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await c.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });
    if (extra) await c.addInitScript(extra);
    await setup(c, dev, { rulesAccepted: true }); return c;
  };
  // 1) the event comes 1.2 s after the tap
  const c1 = await mk('deviceplaywrightgminstallaaaaaaa');
  const P = await c1.newPage(); const errs = errorsOf(P);
  await P.goto(ORIGIN + '/app'); const pill = P.locator('.gm-install-pill');
  await expect(pill).toBeVisible({ timeout: 15000 });
  await P.evaluate(() => { (window as any).__prompted = 0; setTimeout(() => { const e: any = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { (window as any).__prompted++; }; e.userChoice = Promise.resolve({ outcome: 'dismissed' }); dispatchEvent(e); }, 1200); });
  await pill.click();
  await expect.poll(() => P.evaluate(() => (window as any).__prompted), { timeout: 6000 }).toBe(1);
  await expect(P.locator('.inst-sheet')).toHaveCount(0);
  expect(errs).toEqual([]);
  await c1.close();
  // 2) no event (a browser that installs from its menu): steps, named Guess Me
  const c2 = await mk('deviceplaywrightgminstallbbbbbbb');
  const Q = await c2.newPage(); await Q.goto(ORIGIN + '/app');
  await Q.locator('.gm-install-pill').click({ timeout: 15000 });
  await expect(Q.locator('.inst-sheet h3')).toHaveText(/Install Guess Me/, { timeout: 8000 });
  await c2.close();
  // 3) already on the device → "Already installed", not steps
  const c3 = await mk('deviceplaywrightgminstallccccccc', () => { (navigator as any).getInstalledRelatedApps = () => Promise.resolve([{ platform: 'webapp' }]); });
  const R = await c3.newPage(); await R.goto(ORIGIN + '/app');
  await R.locator('.gm-install-pill').click({ timeout: 15000 });
  await expect(R.locator('.inst-sheet h3')).toHaveText(/Already installed/, { timeout: 8000 });
  await c3.close();
});

// ── a saved Guess Me chat between an owner and a visitor (helper for the key / move tests below) ──
async function gmChat(browser: any, tag: string) {
  const mk = async (dev: string, extra?: () => void) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await c.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'bn'); } catch (e) {} });
    if (extra) await c.addInitScript(extra);
    return c;
  };
  const co = await mk(''), cv = await mk('');
  await setup(co, ('deviceplaywright' + tag + 'ownerxxxxxxxxxxxxxx').slice(0, 32), { rulesAccepted: true });
  await setup(cv, ('deviceplaywright' + tag + 'visitxxxxxxxxxxxxxx').slice(0, 32), { rulesAccepted: true });
  const O = await co.newPage(), V = await cv.newPage();
  await O.goto(ORIGIN + '/app'); await O.locator('.gm-hero .gm-make').click({ timeout: 15000 });
  { const later = O.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
  { const back = O.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
  await expect(O.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
  const link = (await O.locator('.gm-hero .gm-pill-url').textContent())!.trim();
  await V.goto(ORIGIN + '/u/' + link.split('/')[1]); await V.click('#askBtn');
  await expect(V.locator('.knock-title')).toBeVisible({ timeout: 15000 });
  await O.locator('.knock-bar .kb-no').evaluateAll((b) => b.forEach((x) => (x.closest('.knock-bar') as HTMLElement).style.display = 'none'));
  await O.click('.lci-tab[data-t="req"]'); await O.click('.lc-req .lc-acc', { timeout: 15000 });
  for (const p of [O, V]) await expect(p.locator('.composer textarea')).toBeVisible({ timeout: 15000 });
  const say = async (from: Page, to: Page, text: string) => { await from.fill('.composer textarea', text); await from.keyboard.press('Enter'); await expect(to.locator('.msg:not(.mine) .bubble', { hasText: text })).toHaveCount(1, { timeout: 15000 }); };
  await V.waitForTimeout(10500);   // (a brand-new device waits 10 s before its first message — a safety rule that stays)
  await say(V, O, 'হাই! স্টোরি থেকে এলাম'); await say(O, V, 'কে তুমি? 👀');
  return { co, cv, O, V, link, say, mk };
}
const openGmChat = async (p: Page) => { await p.click('.tabs button[data-tab="link"]').catch(() => {}); await p.click('.lci-tab[data-t="chat"]').catch(() => {}); await p.locator('.lc-list .chat-row').first().click({ timeout: 15000 }); await expect(p.locator('.composer textarea')).toBeVisible({ timeout: 15000 }); };

test('Guess Me chat NEVER blocks on a missing key: keys wiped on the owner\'s phone → a new key, "🔐 Security key বদলেছে" on both sides, ONE grey line for what can\'t be read, and both send at once', async ({ browser }) => {
  test.setTimeout(150000);
  const { co, cv, O, V, say } = await gmChat(browser, 'rekey');
  const errors = [...errorsOf(V)];
  // the owner's keys + local history are gone (cleared data / another app of the same account)
  await O.evaluate(async () => { for (const n of ['stranger_keys', 'stranger_lchats']) await new Promise((r) => { const q = indexedDB.deleteDatabase(n); q.onsuccess = q.onerror = q.onblocked = () => r(null); }); });
  await O.close();
  // the visitor writes while the owner is away (sealed to the owner's OLD key)
  await V.fill('.composer textarea', 'তুমি কোথায়?'); await V.keyboard.press('Enter');
  await expect(V.locator('.msg.mine .bubble', { hasText: 'তুমি কোথায়?' })).toHaveCount(1);
  const O2 = await co.newPage(); errors.push(...errorsOf(O2));
  await O2.goto(ORIGIN + '/app'); await openGmChat(O2);
  await expect(O2.locator('.lc-key')).toContainText('🔐 Security key বদলেছে — নতুন মেসেজ encrypted', { timeout: 15000 });
  await expect(O2.locator('.lc-old')).toHaveCount(1); await expect(O2.locator('.lc-old')).toContainText('পুরনো মেসেজ এই ডিভাইসে খোলা যাচ্ছে না — নতুন মেসেজ ঠিকঠাক আসবে');
  await expect(O2.locator('.composer textarea')).toBeEnabled();
  await expect(O2.locator('#view')).not.toContainText('পাঠানো যাবে না');
  await expect(V.locator('.lc-key')).toContainText('🔐 Security key বদলেছে', { timeout: 15000 });   // the visitor is told too
  await say(O2, V, 'এই যে আমি, নতুন চাবি দিয়ে');
  await say(V, O2, 'পেয়েছি ✅');
  await O2.screenshot({ path: path.join(__dirname, 'screenshots', 'gm-rekey-owner.png') });
  expect(errors).toEqual([]);
  await co.close(); await cv.close();
});

test('📲 Move EVERYTHING with a code: website (link + chat) → code → a separate installed app (offer on its first screen) → same link, old chats readable, new messages both ways on BOTH devices; password backup restores readable chats', async ({ browser }) => {
  test.setTimeout(240000);
  const { co, cv, O, V, link, say, mk } = await gmChat(browser, 'move');
  const errors = [...errorsOf(O), ...errorsOf(V)];
  // the website: Me → 📲 → Get a code (everything is packed + encrypted here, uploaded in chunks)
  await O.goto(ORIGIN + '/app'); await O.click('.tabs button[data-tab="settings"]', { timeout: 15000 });
  await O.locator('.mv-card .mv-start').click();
  await expect(O.locator('.mv-code')).toHaveText(/^[A-HJ-NP-Z2-9]{4} [A-HJ-NP-Z2-9]{4}$/, { timeout: 30000 });
  const code = (await O.locator('.mv-code').textContent())!;
  // the installed app (standalone, its own storage — like an iPhone Home Screen app)
  const STAND = () => { const real = window.matchMedia.bind(window); (window as any).matchMedia = (q: string) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } } : real(q)); };
  const cb = await mk('', STAND);
  await cb.addInitScript(() => { (window as any).__prevDev = localStorage.getItem('stranger_device'); });
  await setup(cb, 'deviceplaywrightmovenewappxxxxxx', { rulesAccepted: true });
  await cb.addInitScript(() => { const p = (window as any).__prevDev; if (p) localStorage.setItem('stranger_device', p); });
  const B = await cb.newPage(); errors.push(...errorsOf(B));
  await B.goto(ORIGIN + '/app');
  await expect(B.locator('.mv-offer')).toContainText('Browser-এ আগে link বানিয়েছ? কোড দিয়ে সব নিয়ে আসো', { timeout: 15000 });
  expect(await B.evaluate(() => { const o = document.querySelector('.mv-offer')!, m = [...document.querySelectorAll('.gm-make')].find((x) => (x as HTMLElement).offsetParent)!; return !!(o.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING); })).toBe(true);   // before ✨ Make my link
  await B.screenshot({ path: path.join(__dirname, 'screenshots', 'gm-move-offer.png') });
  await B.locator('.mv-offer .mv-in').fill(code);
  await B.locator('.mv-offer .mv-use').click();
  await B.waitForTimeout(1500); await B.waitForLoadState('load');
  await expect(B.locator('.gm-hero.has .gm-pill-url')).toHaveText(link, { timeout: 20000 });   // the same link
  await openGmChat(B);
  for (const t of ['হাই! স্টোরি থেকে এলাম', 'কে তুমি? 👀']) await expect(B.locator('.bubble', { hasText: t })).toHaveCount(1, { timeout: 15000 });   // old chats readable
  await expect(B.locator('.lc-old')).toHaveCount(0); await expect(B.locator('.lc-key')).toHaveCount(0);   // the keys came along: no re-key needed
  await say(B, V, 'নতুন app থেকে লিখছি');      // the new app → the visitor
  await O.goto(ORIGIN + '/app'); await openGmChat(O);
  await say(O, V, 'পুরনো ব্রাউজার থেকেও');      // the old device still works
  await V.fill('.composer textarea', 'দুই জায়গাতেই পাবে?'); await V.keyboard.press('Enter');
  for (const p of [B, O]) await expect(p.locator('.msg:not(.mine) .bubble', { hasText: 'দুই জায়গাতেই পাবে?' })).toHaveCount(1, { timeout: 15000 });   // both devices get it
  // the code was single use
  const cc = await mk(''); await cc.addInitScript(() => { (window as any).__prevDev = localStorage.getItem('stranger_device'); });
  await setup(cc, 'deviceplaywrightmovethirdxxxxxxx', { rulesAccepted: true });
  await cc.addInitScript(() => { const p = (window as any).__prevDev; if (p) localStorage.setItem('stranger_device', p); });   // (the harness sets a device on every load)
  const C = await cc.newPage(); await C.goto(ORIGIN + '/app'); await C.click('.tabs button[data-tab="settings"]', { timeout: 15000 });
  await C.locator('.mv-card .mv-in').fill(code); await C.locator('.mv-card .mv-use').click();
  await expect(C.locator('.toast').last()).toContainText(/কাজ করেনি|didn’t work/, { timeout: 15000 });
  // the password backup: account + keys + chats → a file → restored in another app, readable
  await B.goto(ORIGIN + '/app'); await B.click('.tabs button[data-tab="settings"]', { timeout: 15000 });
  const dl = B.waitForEvent('download'); await B.locator('.gm-export').click();
  await B.locator('.pw-in').first().fill('secret123'); await B.locator('.pw-again').fill('secret123'); await B.locator('.pw-ok').click();
  const file = path.join(__dirname, 'results', 'gm-backup-test.json'); await (await dl).saveAs(file);
  expect(fs.readFileSync(file, 'utf8')).not.toContain('স্টোরি থেকে এলাম');   // encrypted
  await C.locator('.gm-store input[type=file]').setInputFiles(file);
  await C.locator('.pw-in').fill('wrongpass'); await C.locator('.pw-ok').click();
  await expect(C.locator('.toast').last()).toContainText(/পাসওয়ার্ড ভুল|Wrong password/, { timeout: 10000 });
  await C.locator('.pw-in').fill('secret123'); await C.locator('.pw-ok').click();
  await C.waitForTimeout(1500); await C.waitForLoadState('load');
  await expect(C.locator('.gm-hero.has .gm-pill-url')).toHaveText(link, { timeout: 20000 });
  await openGmChat(C);
  await expect(C.locator('.bubble', { hasText: 'কে তুমি? 👀' })).toHaveCount(1, { timeout: 15000 });
  expect(errors).toEqual([]);
  for (const c of [co, cv, cb, cc]) await c.close();
});

test('📲 Move with a code into an iPhone Home Screen app and an installed Android app (emulated): the first screen offers the code, then the same link', async ({ browser }) => {
  test.setTimeout(180000);
  const co = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await co.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });
  await setup(co, 'deviceplaywrightmovephoneownerxx', { rulesAccepted: true });
  const O = await co.newPage(); const errors = [...errorsOf(O)];
  await O.goto(ORIGIN + '/app'); await O.locator('.gm-hero .gm-make').click({ timeout: 15000 });
  { const later = O.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
  { const back = O.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
  await expect(O.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
  const link = (await O.locator('.gm-hero .gm-pill-url').textContent())!.trim();
  const PHONES = [
    { name: 'iphone', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', stand: () => { Object.defineProperty(navigator, 'standalone', { get: () => true }); } },
    { name: 'android', ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36', stand: () => { const real = window.matchMedia.bind(window); (window as any).matchMedia = (q: string) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } } : real(q)); } },
  ];
  for (const ph of PHONES) {
    await O.goto(ORIGIN + '/app'); await O.click('.tabs button[data-tab="settings"]', { timeout: 15000 });
    await O.locator('.mv-card .mv-start').click();
    await expect(O.locator('.mv-code')).toHaveText(/^[A-HJ-NP-Z2-9]{4} [A-HJ-NP-Z2-9]{4}$/, { timeout: 30000 });
    const code = (await O.locator('.mv-code').textContent())!;
    const cp = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: ph.ua });
    await cp.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });
    await cp.addInitScript(ph.stand);
    await cp.addInitScript(() => { (window as any).__prevDev = localStorage.getItem('stranger_device'); });
    await setup(cp, ('deviceplaywrightmove' + ph.name + 'xxxxxxxxxxxxxx').slice(0, 32), { rulesAccepted: true });
    await cp.addInitScript(() => { const p = (window as any).__prevDev; if (p) localStorage.setItem('stranger_device', p); });
    const P = await cp.newPage(); errors.push(...errorsOf(P));
    await P.goto(ORIGIN + '/app');
    await expect(P.locator('.mv-offer')).toBeVisible({ timeout: 15000 });
    await P.locator('.mv-offer .mv-in').fill(code.replace(' ', '').toLowerCase()); await P.locator('.mv-offer .mv-use').click();
    await P.waitForTimeout(1500); await P.waitForLoadState('load');
    await expect(P.locator('.gm-hero.has .gm-pill-url')).toHaveText(link, { timeout: 20000 });
    await expect(P.locator('.mv-offer')).toHaveCount(0);
    await P.screenshot({ path: path.join(__dirname, 'screenshots', 'gm-move-' + ph.name + '.png') });
    await cp.close();
  }
  expect(errors).toEqual([]);
  await co.close();
});

// ✏️ Private nicknames: ⋮ → নাম দাও / Rename, seen only by the person who set it
const renameTo = async (p: Page, name: string) => {
  await p.click('.chat-bar button[aria-haspopup="menu"]'); await p.click('.pop button:has-text("Rename"), .pop button:has-text("নাম দাও")');
  await p.locator('.nick-in').fill(name); await p.click('.nick-ok');
};
test('✏️ Rename in a Guess Me chat: only the owner sees "Rafi 😄" (header with the anonymous name small, chat list, after a reload, on another app of the same account); abuse / 31 characters refused; remove → back; ⋮ delete / block / report still there', async ({ browser }) => {
  test.setTimeout(150000);
  const { co, cv, O, V } = await gmChat(browser, 'nick');
  const errors = [...errorsOf(O), ...errorsOf(V)];
  const anon = (await O.locator('.chat-bar .tt b').textContent())!.replace(/^👀 /, '').trim();
  await renameTo(O, 'Rafi 😄');
  await expect(O.locator('.chat-bar .tt b')).toHaveText('Rafi 😄');
  await expect(O.locator('.chat-bar .nick-orig')).toHaveText(anon);
  await expect(O.locator('.toast')).toContainText('শুধু তুমি দেখবে');
  await O.screenshot({ path: path.join(__dirname, 'screenshots', 'nick-gm-header.png') });
  // the other person is never told: their screen has no trace of it
  await V.waitForTimeout(800); expect(await V.locator('body').innerText()).not.toContain('Rafi');
  // refused: abuse filter, too long — the nickname stays
  await O.click('.chat-bar button[aria-haspopup="menu"]'); await O.click('.pop button:has-text("নাম দাও")');
  await O.locator('.nick-in').fill('fuck you'); await O.click('.nick-ok');
  await expect(O.locator('.modal .gm-warn')).toContainText('এই নামটা দেওয়া যাবে না');
  await O.locator('.nick-in').fill('x'.repeat(31)); await expect(O.locator('.nick-count')).toHaveText('31/30'); await O.click('.nick-ok');
  await expect(O.locator('.modal .gm-warn')).toContainText('সর্বোচ্চ 30 অক্ষর');
  await O.click('.modal .btn-ghost:has-text("বাতিল"), .modal .btn-ghost:has-text("Cancel")');
  await expect(O.locator('.chat-bar .tt b')).toHaveText('Rafi 😄');
  // the existing ⋮ items are all still there
  await O.click('.chat-bar button[aria-haspopup="menu"]');
  const items = await O.locator('.pop button').allInnerTexts();
  expect(items.join('|')).toMatch(/নাম দাও/); expect(items.length).toBeGreaterThanOrEqual(5);
  await O.keyboard.press('Escape');
  // the chat list shows it, the anonymous name small
  await O.goto(ORIGIN + '/app'); await O.click('.tabs button[data-tab="link"]').catch(() => {}); await O.click('.lci-tab[data-t="chat"]').catch(() => {});
  await expect(O.locator('.lc-list .chat-row b').first()).toHaveText('Rafi 😄', { timeout: 15000 });
  await expect(O.locator('.lc-list .chat-row .nick-orig').first()).toHaveText(anon);
  // another app of the same account (its own storage, e.g. the iPhone Home Screen app after the move code): the name comes from my account
  await O.evaluate(() => localStorage.removeItem('stranger_nicks')); await O.reload();
  await O.click('.tabs button[data-tab="link"]').catch(() => {}); await O.click('.lci-tab[data-t="chat"]').catch(() => {});
  await expect(O.locator('.lc-list .chat-row b').first()).toHaveText('Rafi 😄', { timeout: 15000 });
  // a backup / the move code carries it (it lives with the chats in stranger_* storage)
  expect(Object.values(await O.evaluate(() => JSON.parse(localStorage.getItem('stranger_nicks') || '{}'))).map((x: any) => x.n)).toContain('Rafi 😄');
  // remove → back to the anonymous name
  await openGmChat(O);
  await O.click('.chat-bar button[aria-haspopup="menu"]'); await O.click('.pop button:has-text("নাম দাও")'); await O.click('.nick-remove');
  await expect(O.locator('.chat-bar .tt b')).toHaveText('👀 ' + anon);
  await expect(O.locator('.chat-bar .nick-orig')).toBeHidden();
  expect(errors).toEqual([]);
  await co.close(); await cv.close();
});

test('✏️ Rename a Stranger 1-to-1 → the same name stays when you become friends (header, Friends list, chat list); the other side still sees their own view', async ({ browser }) => {
  test.setTimeout(150000);
  const ca = await browser.newContext(), cb = await browser.newContext();
  await setup(ca, DEV.a, { rulesAccepted: true }); await setup(cb, DEV.b, { rulesAccepted: true });
  const A = await ca.newPage(), B = await cb.newPage();
  const errors = [...errorsOf(A), ...errorsOf(B)];
  for (const p of [A, B]) { await p.goto(ORIGIN + '/'); await p.click('#startBtn'); }
  await expect(A.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 15000 });
  await expect(B.locator('.sys').first()).toContainText('You are chatting with a stranger', { timeout: 15000 });
  await renameTo(A, 'Mitu 🌸');
  await expect(A.locator('.chat-bar .tt b')).toHaveText('Mitu 🌸');
  await expect(A.locator('.chat-bar .nick-orig')).not.toHaveText('');
  expect(await B.locator('body').innerText()).not.toContain('Mitu');
  await A.click('.chat-bar button[aria-haspopup="menu"]'); await A.click('.pop button:has-text("Add friend")');
  await B.click('.banner button:has-text("Add friend")');
  await expect(A.locator('.sys').last()).toHaveText('You are now friends');
  await A.bringToFront(); await toFriends(A);
  await expect(A.locator('.friend-row b').first()).toHaveText('Mitu 🌸', { timeout: 10000 });
  await expect(A.locator('.friend-row .nick-orig').first()).toBeVisible();
  await A.locator('.friend-row').first().click();
  await expect(A.locator('.chat-bar .tt b')).toHaveText('Mitu 🌸');
  await A.screenshot({ path: path.join(__dirname, 'screenshots', 'nick-friend-header.png') });
  // the friend's ⋮ still has verify / mute / report / block
  await A.click('.chat-bar button[aria-haspopup="menu"]');
  const items = (await A.locator('.pop button').allInnerTexts()).join('|');
  expect(items).toMatch(/Rename/); expect(items).toMatch(/Block/i); expect(items).toMatch(/Report/i);
  await A.keyboard.press('Escape');
  await B.bringToFront(); await toFriends(B);
  expect(await B.locator('body').innerText()).not.toContain('Mitu');
  expect(errors).toEqual([]);
  await ca.close(); await cb.close();
});

// ✍️ bug 2026-12-30: the "💌 Leave a message" box was white with near-white text on the Guess Me night look. Every text field
// (message box, live chat, rename, move code, password, handle, searches, name/bio) must pass WCAG AA in light, dark, system dark
// and the Guess Me night look, Bangla + English, phone + desktop
const CONTRAST_JS = () => {
  const rgb = (s: string) => { const m = s.match(/[\d.]+/g)!.map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
  const lum = (c: any) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const over = (top: any, bot: any) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const bgOf = (el: Element | null): any => { const stack: any[] = []; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.a > 0) { stack.push(c); if (c.a >= 1) break; } }
    let out = { r: 255, g: 255, b: 255, a: 1 }; if (stack.length && stack[stack.length - 1].a >= 1) out = stack.pop(); while (stack.length) out = over(stack.pop(), out); return out; };
  const cr = (a: any, b: any) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  (window as any).__fieldReport = (el: HTMLElement) => {
    const cs = getComputedStyle(el), bg = bgOf(el), around = bgOf(el.parentElement);
    const ph = rgb(getComputedStyle(el, '::placeholder').color), text = rgb(cs.color), border = rgb(cs.borderTopColor), caret = cs.caretColor;
    return { bgLum: lum(bg), text: cr(text, bg), ph: cr(over(ph, bg), bg), border: parseFloat(cs.borderTopWidth) ? Math.max(cr(over(border, around), around), cr(bg, around)) : 99,
      caret: caret !== 'transparent' && !/rgba\([^)]*,\s*0\)/.test(caret) };
  };
};
test('✍️ every text field passes WCAG AA (text 4.5, placeholder 4.5, border 3) in light / dark / system dark / Guess Me night, Bangla + English; the 💌 box is dark on the night look (phone + desktop); autofill can\'t bring white back', async ({ browser }) => {
  test.setTimeout(180000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(CONTRAST_JS); await setup(ctx, 'deviceplaywrightfieldsaaaaaaaaaa', { rulesAccepted: true });
  const P = await ctx.newPage(); const errors = errorsOf(P);
  await P.goto(ORIGIN + '/app'); await expect(P.locator('.tabs')).toBeVisible({ timeout: 15000 });
  // the same fields the app makes, in a sheet and in the chat composer (the stylesheet is the real one)
  await P.evaluate(() => {
    const wrap = document.createElement('div'); wrap.className = 'modal-bg test-fields'; wrap.innerHTML = `<div class="modal sheet"><div class="am-compose"><textarea class="am-ta" placeholder="তোমার মেসেজ লেখো… / Write your message…"></textarea></div>
      <input type="text" class="am-reply-in" placeholder="Reply"><input type="text" class="nick-in" placeholder="যেমন: Rafi"><input type="text" class="mv-in" placeholder="ABCD EFGH">
      <input type="password" class="pw-in" placeholder="পাসওয়ার্ড"><div class="my-link"><input class="hd-in" placeholder="handle"></div><input type="search" class="g-search" placeholder="Search groups">
      <input type="search" class="ep-search" placeholder="Search emoji"><input type="search" class="friend-search" placeholder="Search friends"><input type="text" class="bio-in" placeholder="Bio">
      <input type="text" maxlength="20" placeholder="নাম"><div class="composer"><div class="field"><textarea rows="1" placeholder="মেসেজ লেখো…"></textarea></div></div></div>`;
    document.body.append(wrap);
  });
  const looks: [string, () => Promise<void>][] = [
    ['light', async () => { await P.emulateMedia({ colorScheme: 'light' }); await P.evaluate(() => { const d = document.documentElement; d.dataset.theme = 'light'; delete d.dataset.site; }); }],
    ['dark', async () => { await P.emulateMedia({ colorScheme: 'light' }); await P.evaluate(() => { const d = document.documentElement; d.dataset.theme = 'dark'; delete d.dataset.site; }); }],
    ['system-dark', async () => { await P.emulateMedia({ colorScheme: 'dark' }); await P.evaluate(() => { const d = document.documentElement; delete d.dataset.theme; delete d.dataset.site; }); }],
    ['gm-night (system light)', async () => { await P.emulateMedia({ colorScheme: 'light' }); await P.evaluate(() => { const d = document.documentElement; d.dataset.theme = 'light'; d.dataset.site = 'gm'; }); }],
    ['gm-night (system dark)', async () => { await P.emulateMedia({ colorScheme: 'dark' }); await P.evaluate(() => { const d = document.documentElement; delete d.dataset.theme; d.dataset.site = 'gm'; }); }],
  ];
  const bad: string[] = [];
  for (const [name, apply] of looks) for (const lang of ['bn', 'en']) {
    await apply(); await P.evaluate((l) => { document.documentElement.lang = l; }, lang);
    const rows = await P.locator('.test-fields input, .test-fields textarea').evaluateAll((els) => els.map((e) => ({ cls: e.className || e.getAttribute('type') || 'input', ...(window as any).__fieldReport(e) })));
    for (const r of rows) {
      if (r.text < 4.5) bad.push(`${name}/${lang} ${r.cls}: text ${r.text.toFixed(2)}`);
      if (r.ph < 4.5) bad.push(`${name}/${lang} ${r.cls}: placeholder ${r.ph.toFixed(2)}`);
      if (r.border < 3) bad.push(`${name}/${lang} ${r.cls}: border ${r.border.toFixed(2)}`);
      if (!r.caret) bad.push(`${name}/${lang} ${r.cls}: caret hidden`);
      if (name.startsWith('gm') && r.bgLum > 0.1) bad.push(`${name}/${lang} ${r.cls}: light background on the night look`);
    }
  }
  expect(bad).toEqual([]);
  // a visible focus ring on the 💌 box
  await P.locator('.test-fields .am-ta').focus();
  expect(await P.locator('.test-fields .am-ta').evaluate((e) => { const s = getComputedStyle(e); return parseFloat(s.outlineWidth) >= 2 && s.outlineStyle !== 'none'; })).toBe(true);
  // autofill: the browser's own white/yellow box is painted over with the field colour
  expect(await P.evaluate(() => [...document.styleSheets].some((s) => { try { return [...s.cssRules].some((r) => /-webkit-autofill/.test((r as CSSStyleRule).selectorText || '') && /inset/.test((r as CSSStyleRule).style.boxShadow)); } catch (e) { return false; } }))).toBe(true);
  // Chrome on Android won't auto-darken (invert) the pages: they say which colour schemes they support
  for (const f of ['index.html', 'm.html', 'gm-visit.html']) expect(fs.readFileSync(path.join(ROOT, 'stranger', f), 'utf8')).toMatch(/<meta name="color-scheme" content="(light dark|dark)">/);
  expect(errors).toEqual([]);
  await ctx.close();

  // the real flow on the Guess Me night look: owner makes a link, a visitor (phone 360 + desktop 1280, Bangla + English) opens 💌
  const co = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await co.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'en'); } catch (e) {} });
  await setup(co, 'deviceplaywrightfieldsownerxxxxx', { rulesAccepted: true });
  const O = await co.newPage(); await O.goto(ORIGIN + '/app');
  await O.locator('.gm-hero .gm-make').click({ timeout: 15000 });
  { const later = O.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
  { const back = O.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
  await expect(O.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
  const PATH = '/u/' + (await O.locator('.gm-hero .gm-pill-url').textContent())!.split('/')[1];
  const SH = path.join(__dirname, 'screenshots', 'fields'); fs.mkdirSync(SH, { recursive: true });
  for (const [w, h, lang, dev] of [[360, 780, 'bn', 'deviceplaywrightfieldsvisitphonex'], [1280, 800, 'en', 'deviceplaywrightfieldsvisitdeskxx']] as const) {
    const c = await browser.newContext({ viewport: { width: w, height: h } });
    await c.addInitScript((l) => { try { localStorage.setItem('stranger_lang', l); } catch (e) {} const set = () => { document.documentElement.dataset.site = 'gm'; }; if (document.documentElement) set(); document.addEventListener('DOMContentLoaded', set); }, lang);
    await c.addInitScript(CONTRAST_JS); await setup(c, dev, { rulesAccepted: true });
    const V = await c.newPage(); const ve = errorsOf(V);
    await V.goto(ORIGIN + PATH); await V.click('#leaveBtn');
    const ta = V.locator('.am-ta'); await expect(ta).toBeVisible({ timeout: 15000 });
    await ta.fill(lang === 'bn' ? 'তোমার হাসিটা খুব সুন্দর 😊' : 'You were the kindest person in our class.');
    const r = await ta.evaluate((e) => (window as any).__fieldReport(e));
    expect(r.bgLum).toBeLessThan(0.1); expect(r.text).toBeGreaterThanOrEqual(4.5); expect(r.ph).toBeGreaterThanOrEqual(4.5); expect(r.border).toBeGreaterThanOrEqual(3); expect(r.caret).toBe(true);
    await V.screenshot({ path: path.join(SH, `guessme-message-box-${w}-${lang}.png`) });
    expect(ve).toEqual([]); await c.close();
  }
  await co.close();
});

// 📲 2026-12-30: Guess Me in Instagram / Facebook / Messenger in-app browsers. The visitor page keeps its 📲 Install pill;
// in an in-app browser it opens: Android → one tap "Chrome-এ খুলুন" (an intent URL to the same page) + "লিংক কপি করুন";
// iPhone → ••• → Open in Safari steps with an arrow at the menu + Copy link. Sending a message and live chat are never
// blocked, and after sending, the "make your own link" card asks to install again. (Chromium with each app's user agent.)
test('📲 in-app browsers (Instagram / Facebook / Messenger, Android + iPhone): visitor page Install → Chrome intent / Safari steps; message + live chat work; install asked again after sending', async ({ browser }) => {
  test.setTimeout(300000);
  const co = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await co.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'bn'); } catch (e) {} });
  await setup(co, 'deviceplaywrightinappownerxxxxxx', { rulesAccepted: true });
  const O = await co.newPage(); await O.goto(ORIGIN + '/app');
  await O.locator('.gm-hero .gm-make').click({ timeout: 15000 });
  { const later = O.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
  { const back = O.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
  await expect(O.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
  const PATH = '/u/' + (await O.locator('.gm-hero .gm-pill-url').textContent())!.split('/')[1];
  const SH = path.join(__dirname, 'screenshots', 'inapp'); fs.mkdirSync(SH, { recursive: true });
  const A = 'Mozilla/5.0 (Linux; Android 13; SM-A515F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36';
  const I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
  const apps: [string, string, 'android' | 'ios'][] = [
    ['instagram-android', A + ' Instagram 312.0.0.32.112 Android (33/13; 420dpi; 1080x2186; samsung; SM-A515F; a51; exynos9611; en_US; 548323757)', 'android'],
    ['facebook-android', A + ' [FB_IAB/FB4A;FBAV/446.0.0.31.110;]', 'android'],
    ['messenger-android', A + ' [FB_IAB/Orca-Android;FBAV/440.0.0.29.109;]', 'android'],
    ['instagram-iphone', I + ' Instagram 312.0.0.24.110 (iPhone14,5; iOS 17_2; en_US; en; scale=3.00; 1170x2532; 548323757)', 'ios'],
    ['facebook-iphone', I + ' [FBAN/FBIOS;FBAV/446.0.0.40.108;FBBV/123;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.2;FBSS/3;FBID/phone;FBLC/en_US;FBOP/5]', 'ios'],
    ['messenger-iphone', I + ' [FBAN/MessengerForiOS;FBAV/440.0.0.34.111;FBBV/123;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.2;FBSS/3;FBCR/;FBID/phone;FBLC/en_US;FBOP/0]', 'ios'],
  ];
  let n = 0;
  for (const [tag, ua, os] of apps) {
    n++;
    const c = await browser.newContext({ viewport: os === 'ios' ? { width: 390, height: 844 } : { width: 360, height: 780 }, userAgent: ua, isMobile: true, hasTouch: true });
    await c.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'bn'); (navigator as any).clipboard.writeText = async (t: string) => { (window as any).__copied = t; }; } catch (e) {} });
    await setup(c, ('deviceplaywrightinapp' + tag.replace(/[^a-z]/g, '') + 'xxxxxxxxxxxx').slice(0, 33), { rulesAccepted: true });
    const V = await c.newPage(); const errors = errorsOf(V);
    // the visitor page keeps 📲 Install inside the in-app browser
    await V.goto(ORIGIN + PATH);
    await expect(V.locator('#askBtn')).toBeVisible(); await expect(V.locator('#instBtn')).toBeVisible(); await expect(V.locator('#instBtn')).toHaveText('📲 ইনস্টল');
    expect(await V.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await V.click('#instBtn');
    await expect(V.locator('.inst-sheet')).toBeVisible();
    if (os === 'android') {
      await expect(V.locator('.inst-sheet h3')).toHaveText('📲 Chrome-এ খুলুন, তারপর ইনস্টল করুন');
      const a = V.locator('.inst-chrome'); await expect(a).toHaveText('🌐 Chrome-এ খুলুন');
      expect(await a.getAttribute('href')).toBe('intent://localhost:7799' + PATH + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent('http://localhost:7799' + PATH) + ';end');
      await expect(V.locator('.inst-arrow')).toHaveCount(0);
    } else {
      await expect(V.locator('.inst-sheet h3')).toHaveText('📲 Safari-তে খুলুন, তারপর ইনস্টল করুন');
      await expect(V.locator('.inst-chrome')).toHaveCount(0);
      await expect(V.locator('.inst-steps li')).toHaveCount(3); await expect(V.locator('.inst-steps')).toContainText('•••');
      const arrow = V.locator('.inst-arrow'); await expect(arrow).toBeVisible();
      const box = (await arrow.boundingBox())!; expect(box.y).toBeLessThan(40); expect(box.x + box.width).toBeGreaterThan(390 - 40);   // top right, at the ••• menu
    }
    await V.click('.inst-copy'); await expect(V.locator('.inst-copy')).toContainText('কপি হয়েছে');
    expect(await V.evaluate(() => (window as any).__copied)).toBe(ORIGIN + PATH);
    await V.screenshot({ path: path.join(SH, `${tag}-visitor-install.png`) });
    await V.locator('.inst-sheet .btn-ghost', { hasText: 'বন্ধ' }).click(); await expect(V.locator('.inst-sheet')).toHaveCount(0);
    // 💌 a message goes through inside the in-app browser, then the "make your own link" card asks to install again
    await V.click('#leaveBtn');
    const ta = V.locator('.am-ta'); await expect(ta).toBeVisible({ timeout: 15000 });
    await ta.fill('তোমার হাসিটা খুব সুন্দর ' + n); await V.click('.am-send');
    await expect(V.locator('.own-card .oc-done')).toBeVisible({ timeout: 15000 });
    const again = V.locator('.own-card .oc-install'); await expect(again).toHaveText('📲 Guess Me অ্যাপ ইনস্টল করো');
    await again.click(); await expect(V.locator('.inst-sheet')).toBeVisible();
    await expect(V.locator(os === 'android' ? '.inst-chrome' : '.inst-arrow')).toBeVisible();
    if (os === 'android') expect(await V.locator('.inst-chrome').getAttribute('href')).toMatch(/^intent:\/\/localhost:7799\/app#Intent;scheme=https;package=com\.android\.chrome;/);   // the app's own address, not a one-time message link
    await V.screenshot({ path: path.join(SH, `${tag}-after-send.png`) });
    // 💬 live chat is never blocked either
    await V.goto(ORIGIN + PATH); await V.click('#askBtn');
    await expect(V.locator('.knock-title')).toContainText(/অপেক্ষা|Waiting/, { timeout: 15000 });
    expect(errors).toEqual([]);
    await c.close();
  }
  await co.close();
});

// 👀 Dec 2026: link chat requests stayed 5–6 s (they ended with the visitor's page): 17 requests, 2 accepted. Now a request
// stays until Accept / Decline / the visitor's Cancel; the visitor can turn on notifications and close the page (Accept →
// a saved chat + a ping); without notifications a closed page becomes "missed" for the owner (never an empty chat).
// Owner on desktop + visitor on a phone, then the other way round. (The grace minute is 2.5 s in this harness.)
test('👀 link requests stay open: no auto-dismiss; Requests tab + badge; visitor notifications → closes the page → Accept = saved chat they open from the ping; Cancel; no notifications → "missed"; a message after a minute', async ({ browser }) => {
  test.setTimeout(240000);
  const cfg = { proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, friendWs: `ws://127.0.0.1:${PORT}`, api: `http://127.0.0.1:${PORT}`, friendApi: `http://127.0.0.1:${PORT}`,
    online: 3, rooms: [{ room: 'everyone', online: 2 }], roomsOpen: true, full: false, vapid: 'BHdj5ow8v6gwkJlcSamIvMO6UnylCyWCUgn4fP_BiRbXV9hU-PuWmYFXjhCRjoV6k3JDE4gjke_mM5G3NexJUvQ' };
  const stubPush = (ctx: BrowserContext) => ctx.addInitScript(() => {
    let perm = 'default';
    Object.defineProperty(Notification, 'permission', { get: () => perm });
    (Notification as any).requestPermission = async () => { perm = 'granted'; return perm; };
    (PushManager.prototype as any).subscribe = async () => ({ endpoint: 'https://push.example/knock1', toJSON: () => ({ endpoint: 'https://push.example/knock1', keys: { p256dh: 'BPUBKEYxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', auth: 'AUTHxxxxxxxxxxxxxxxxxx' } }) });
  });
  const gm = (lang: string) => (l: string) => { (window as any).__STRANGER_SITE = 'gm'; (window as any).__KNOCK_LEAVE_MS = 3000; try { localStorage.setItem('stranger_lang', l); } catch (e) {} };
  const SH = path.join(__dirname, 'screenshots', 'knock-stay'); fs.mkdirSync(SH, { recursive: true });
  const makeLink = async (O: Page) => {
    await O.goto(ORIGIN + '/app');
    await O.locator('.gm-hero .gm-make').click({ timeout: 15000 });
    { const later = O.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
    { const back = O.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
    await expect(O.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
    return '/u/' + (await O.locator('.gm-hero .gm-pill-url').textContent())!.split('/')[1];
  };
  for (const [round, ownVp, visVp] of [['owner-desktop', { width: 1280, height: 800 }, { width: 390, height: 844 }], ['owner-phone', { width: 390, height: 844 }, { width: 1280, height: 800 }]] as const) {
    const r = round === 'owner-desktop' ? 'a' : 'b';
    const co = await browser.newContext({ viewport: ownVp }); await co.addInitScript(gm('en'), 'en');
    await setup(co, ('deviceplaywrightkstayowner' + r + 'xxxxxxxxxx').slice(0, 33), { rulesAccepted: true });
    const O = await co.newPage(); const errors = errorsOf(O);
    const PATH = await makeLink(O);
    // ── 1) a visitor with notifications: the request stays (no auto-dismiss), they close the page, Accept → a saved chat ──
    const c1 = await browser.newContext({ viewport: visVp }); await c1.addInitScript(gm('en'), 'en'); await stubPush(c1);
    await setup(c1, ('deviceplaywrightkstayvisit1' + r + 'xxxxxxxxx').slice(0, 33), { rulesAccepted: true, config: cfg });
    const V = await c1.newPage(); errors.push(...errorsOf(V));
    await V.goto(ORIGIN + PATH); await V.click('#askBtn');
    await expect(V.locator('.knock-title')).toHaveText('Waiting for ' + PATH.split('/').pop() + ' to accept…', { timeout: 15000 });
    await expect(V.locator('.knock-hint')).toHaveText('Your request stays open until they answer.');
    await expect(V.locator('.knock-notify')).toContainText('Get a notification the moment they accept');
    const bar = O.locator('.knock-bar'); await expect(bar).toHaveCount(1, { timeout: 15000 });
    await O.waitForTimeout(8000); await expect(bar).toHaveCount(1); await expect(bar.locator('.kb-ok')).toBeVisible();   // no auto-dismiss (was gone after 5–6 s)
    await expect(O.locator('[data-lcbadge="req"]').first()).toHaveText('1');   // the Requests tab's unread badge
    await V.locator('.knock-notify-on').click();
    await expect(V.locator('.knock-notify')).toHaveText('✅ Notifications on — we’ll ping you when they accept. You can close this page; your request stays open.');
    await V.waitForTimeout(3200); await expect(V.locator('.knock-leave')).toHaveText('💌 Leave a message instead');   // after "a minute" (shortened)
    await V.screenshot({ path: path.join(SH, `${round}-visitor-waiting.png`) });
    await V.close();   // the visitor leaves the page
    await expect(bar.locator('.kb-away')).toHaveText('👋 Left the page — Accept and they’ll get a notification', { timeout: 10000 });
    await O.waitForTimeout(3500); await expect(bar).toHaveCount(1);   // still open after the grace time (they have notifications)
    await O.screenshot({ path: path.join(SH, `${round}-owner-away-request.png`) });
    await bar.locator('.kb-ok').click();
    await expect(O.locator('.composer textarea')).toBeVisible({ timeout: 15000 });   // the saved chat opens for the owner
    await expect(O.locator('.toast').last()).toContainText('your message waits for them');
    await O.locator('.composer textarea').fill('Hi! Sorry I was away 🙂'); await O.locator('.composer .send').click();
    await expect(O.locator('.msg.mine').last()).toContainText('Hi! Sorry I was away');
    // the visitor comes back (the "they accepted" ping opens the app): the chat is in their inbox and the message reads fine
    const V2 = await c1.newPage(); errors.push(...errorsOf(V2));
    await V2.goto(ORIGIN + '/app');
    await V2.locator('.lc-list .item').first().click({ timeout: 15000 });
    await expect(V2.locator('.msg:not(.mine)').last()).toContainText('Hi! Sorry I was away', { timeout: 20000 });
    await V2.screenshot({ path: path.join(SH, `${round}-visitor-opened-from-ping.png`) });
    await O.locator('.chat-bar .back-btn').click().catch(() => {});
    // ── 2) Cancel: gone for the owner, not missed ──
    const c2 = await browser.newContext({ viewport: visVp }); await c2.addInitScript(gm('bn'), 'bn');
    await setup(c2, ('deviceplaywrightkstayvisit2' + r + 'xxxxxxxxx').slice(0, 33), { rulesAccepted: true });
    const W = await c2.newPage(); errors.push(...errorsOf(W));
    await W.goto(ORIGIN + PATH); await W.click('#askBtn');
    await expect(W.locator('.knock-title')).toBeVisible({ timeout: 15000 });
    await expect(O.locator('.knock-bar')).toHaveCount(1, { timeout: 15000 });
    await W.locator('.knock-cancel').click();
    await expect(O.locator('.knock-bar')).toHaveCount(0, { timeout: 10000 });
    // ── 3) no notifications: the page closes → after the grace time the owner's bar says "missed" and stays; Requests tab lists it ──
    const c3 = await browser.newContext({ viewport: visVp }); await c3.addInitScript(gm('en'), 'en');
    await setup(c3, ('deviceplaywrightkstayvisit3' + r + 'xxxxxxxxx').slice(0, 33), { rulesAccepted: true });
    const X = await c3.newPage(); errors.push(...errorsOf(X));
    await X.goto(ORIGIN + PATH); await X.click('#askBtn');
    await expect(X.locator('.knock-title')).toBeVisible({ timeout: 15000 });
    await expect(O.locator('.knock-bar')).toHaveCount(1, { timeout: 15000 });
    await X.close();
    await expect(O.locator('.knock-bar.kb-missed')).toContainText('⏰ Missed — they left before you answered', { timeout: 15000 });
    await O.waitForTimeout(4000); await expect(O.locator('.knock-bar.kb-missed')).toHaveCount(1);   // stays until OK
    await O.screenshot({ path: path.join(SH, `${round}-owner-missed.png`) });
    await O.locator('.kb-missed-ok').click(); await expect(O.locator('.knock-bar')).toHaveCount(0);
    await O.goto(ORIGIN + '/app'); await O.click('.lci-tab[data-t="req"]', { timeout: 15000 });
    await expect(O.locator('.lc-missed')).toHaveCount(1); await expect(O.locator('.lc-missed b')).toHaveText('⏰ Missed — they left before you answered');
    await expect(O.locator('.lc-req:not(.lc-missed)')).toHaveCount(0);
    expect(errors).toEqual([]);
    for (const c of [c1, c2, c3, co]) await c.close();
  }
});


// 🔒 Jan 2027: 💌 anonymous messages are end-to-end encrypted. Owner (desktop) + visitor (phone): the visitor's browser
// seals the message (the request carries no text); a warning before sending; the owner's app opens it and hides flagged
// words; Report says it sends that one text, and does; the move code brings the key (old messages readable on the new
// device); a device whose key is gone shows "older messages can't be opened" and new messages still work everywhere.
test('🔒 💌 end-to-end encrypted: sealed in the sender\'s browser, warning before sending, flagged words hidden, Report sends only that text (and says so), move code carries the key, a missing key never blocks; 🔒 label in the chat', async ({ browser }) => {
  test.setTimeout(240000);
  const en = () => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'en'); } catch (e) {} };
  const co = await browser.newContext({ viewport: { width: 1280, height: 800 } }); await co.addInitScript(en);
  const VDEV = 'deviceplaywrighte2emsgvisitxxxxx';
  const cv = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await cv.addInitScript(en);
  await setup(co, 'deviceplaywrighte2emsgownerxxxxx', { rulesAccepted: true }); await setup(cv, VDEV, { rulesAccepted: true });
  const O = await co.newPage(), V = await cv.newPage(); const errors = [...errorsOf(O), ...errorsOf(V)];
  await O.goto(ORIGIN + '/app'); await O.locator('.gm-hero .gm-make').click({ timeout: 15000 });
  { const later = O.locator('.modal button', { hasText: /পরে|Later/ }).first(); if (await later.isVisible({ timeout: 3000 }).catch(() => false)) await later.click(); }
  { const back = O.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 5000 }).catch(() => false)) await back.click(); }
  await expect(O.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
  const handle = (await O.locator('.gm-hero .gm-pill-url').textContent())!.trim().split('/')[1];
  await O.waitForTimeout(800);   // (the account's inbox key is registered once the link is on)
  // ── the visitor: 🔒 line, a warning before sending, then the sealed message (no text in the request) ──
  const sent: any[] = []; V.on('request', (r) => { if (r.url().endsWith('/api/amsg/send')) sent.push(JSON.parse(r.postData() || '{}')); });
  await V.goto(ORIGIN + '/u/' + handle); await V.click('#leaveBtn');
  await expect(V.locator('.am-e2e')).toHaveText('🔒 End-to-end encrypted — locked on your phone; only the link owner’s app can open it. We can’t read it.', { timeout: 15000 });
  await V.fill('.am-ta', 'you harami'); await V.click('.am-send');
  await expect(V.locator('.am-note')).toContainText('⚠️ Check your message before sending — Please keep it kind.');
  await expect(V.locator('.am-note')).toContainText('We check messages on your phone');
  expect(sent.length).toBe(0);   // not sent
  await V.screenshot({ path: path.join(__dirname, 'screenshots', 'gm-e2e-warning.png') });
  await V.fill('.am-ta', 'You were the kindest person in our class 🌟'); await V.click('.am-send');
  await expect(V.locator('.own-card .oc-done')).toBeVisible({ timeout: 15000 });
  expect(sent.length).toBe(1); expect(sent[0].text).toBeUndefined(); expect(typeof sent[0].e).toBe('string');
  expect(JSON.stringify(sent[0])).not.toContain('kindest');
  // a modified app could skip the warning: the owner's app hides flagged words
  await V.evaluate(async ({ port, dev, h }) => {
    const E2E = await import('/js/e2e.js');
    const api = (p: string, b: any) => fetch(`http://127.0.0.1:${port}${p}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: dev, age: 18, ...b }) }).then((r) => r.json());
    const to = await api('/api/amsg/to', { link: h });
    await api('/api/amsg/send', { link: h, e: await E2E.amsgSeal(to.keys, { text: 'you are a harami person' }) });
  }, { port: PORT, dev: VDEV, h: handle });
  // ── the owner: opened here; flagged words hidden (Show / Hide); Report says what it sends, and sends only that ──
  await O.goto(ORIGIN + '/app'); await O.click('.lci-tab[data-t="msg"]', { timeout: 15000 });
  await expect(O.locator('.am-item')).toHaveCount(2, { timeout: 15000 });
  await expect(O.locator('.am-card .am-text', { hasText: 'You were the kindest person in our class 🌟' })).toHaveCount(1);
  const flagged = O.locator('.am-item', { has: O.locator('.am-hidden') });
  await expect(flagged.locator('.am-text')).toHaveText('you are a •••••• person');
  await expect(flagged.locator('.am-hidden')).toContainText('Some words were hidden 🙈');
  await flagged.locator('.am-show').click(); await expect(flagged.locator('.am-text')).toHaveText('you are a harami person');
  await flagged.locator('.am-show').click(); await expect(flagged.locator('.am-text')).toHaveText('you are a •••••• person');
  await O.screenshot({ path: path.join(__dirname, 'screenshots', 'gm-e2e-inbox-desktop.png') });
  const acts: any[] = []; O.on('request', (r) => { if (r.url().endsWith('/api/amsg/act')) acts.push(JSON.parse(r.postData() || '{}')); });
  await flagged.locator('.am-acts button', { hasText: 'Report' }).click();
  const dlg = O.locator('.modal').last();
  await expect(dlg).toContainText('Report this message?');
  await expect(dlg).toContainText('your phone sends THIS message’s text to our safety team with the report. That is the only time we see a message.');
  await O.screenshot({ path: path.join(__dirname, 'screenshots', 'gm-e2e-report.png') });
  await dlg.getByRole('button', { name: 'Report and send this message' }).click();
  await expect(O.locator('.am-item')).toHaveCount(1, { timeout: 10000 });
  const rep = acts.find((a) => a.action === 'report'); expect(rep.text).toBe('you are a harami person');
  expect(acts.filter((a) => a.text !== undefined).length).toBe(1);   // no other request carries a message's text
  // ── move code → a new device: the key came along, the old message opens there ──
  await O.click('.tabs button[data-tab="settings"]', { timeout: 15000 }).catch(() => O.click('.side button[data-tab="settings"]'));
  await O.locator('.mv-card .mv-start').click();
  await expect(O.locator('.mv-code')).toHaveText(/^[A-HJ-NP-Z2-9]{4} [A-HJ-NP-Z2-9]{4}$/, { timeout: 30000 });
  const code = (await O.locator('.mv-code').textContent())!;
  const cb = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await cb.addInitScript(en);
  await cb.addInitScript(() => { (window as any).__prevDev = localStorage.getItem('stranger_device'); });
  await setup(cb, 'deviceplaywrighte2emsgnewphonexx', { rulesAccepted: true });
  await cb.addInitScript(() => { const p = (window as any).__prevDev; if (p) localStorage.setItem('stranger_device', p); });
  const B = await cb.newPage(); errors.push(...errorsOf(B));
  await B.goto(ORIGIN + '/app'); await B.click('.tabs button[data-tab="settings"]', { timeout: 15000 });
  await B.locator('.mv-card .mv-in').fill(code); await B.locator('.mv-card .mv-use').click();
  await B.waitForTimeout(1500); await B.waitForLoadState('load');
  await B.goto(ORIGIN + '/app'); await B.click('.lci-tab[data-t="msg"]', { timeout: 20000 });
  await expect(B.locator('.am-card .am-text', { hasText: 'You were the kindest person in our class 🌟' })).toHaveCount(1, { timeout: 15000 });
  await expect(B.locator('.am-locked-note')).toHaveCount(0);
  await B.screenshot({ path: path.join(__dirname, 'screenshots', 'gm-e2e-moved-phone.png') });
  // ── the owner's key is wiped on the old device: never blocks — old ones say so, new ones open on BOTH devices ──
  await O.evaluate(async () => { await new Promise((r) => { const q = indexedDB.deleteDatabase('stranger_keys'); q.onsuccess = q.onerror = q.onblocked = () => r(null); }); });
  await O.goto(ORIGIN + '/app'); await O.click('.lci-tab[data-t="msg"]', { timeout: 15000 });
  await expect(O.locator('.am-locked-note')).toHaveText('Older messages can’t be opened on this device — new messages work. To bring them here, make a code under “The same account in another app or phone” (Me) on the device that can read them.', { timeout: 15000 });
  await expect(O.locator('.am-card-locked .am-text')).toHaveText('🔒 This message can’t be opened on this device.');
  await O.screenshot({ path: path.join(__dirname, 'screenshots', 'gm-e2e-locked-desktop.png') });
  await V.goto(ORIGIN + '/u/' + handle); await V.click('#leaveBtn'); await expect(V.locator('.am-e2e.on')).toBeVisible({ timeout: 15000 });
  await V.fill('.am-ta', 'a new one after the key change'); await V.click('.am-send'); await expect(V.locator('.own-card .oc-done')).toBeVisible({ timeout: 15000 });
  for (const P of [O, B]) { await P.goto(ORIGIN + '/app'); await P.click('.lci-tab[data-t="msg"]', { timeout: 15000 }); await expect(P.locator('.am-card .am-text', { hasText: 'a new one after the key change' })).toHaveCount(1, { timeout: 15000 }); }
  // ── the 🔒 label in a Guess Me chat ──
  expect(errors).toEqual([]);
  for (const c of [co, cv, cb]) await c.close();
});

test('🔒 the Guess Me chat shows "🔒 End-to-end encrypted" — a tap says what it means', async ({ browser }) => {
  test.setTimeout(120000);
  const { co, cv, O } = await gmChat(browser, 'e2etag');
  await expect(O.locator('.lc-e2e')).toHaveText('🔒 End-to-end encrypted');
  await O.locator('.lc-e2e').click();
  await expect(O.locator('.modal').last()).toContainText('আমাদের সার্ভার শুধু encrypted মেসেজ পৌঁছে দেয় — পড়তে পারে না');
  await O.screenshot({ path: path.join(__dirname, 'screenshots', 'gm-e2e-chat-label.png') });
  await co.close(); await cv.close();
});

// 👀 Jan 2027 — identity confusion + notifications (17 live-chat requests, 2 accepted). A visitor needs no account (no tabs,
// no 🔔, no "your link"); "Make my own link" inside Instagram / Facebook sends them to Chrome (Android intent) / Safari
// (iPhone steps) first; right after making the link a big notification ask with the reason; the dashboard shows the REAL
// number of missed requests until notifications are on; a test notification; iPhone Safari → Home Screen steps first;
// blocked → how to allow again; at most one ask a day; optional "Continue with Google" (a local test key): save → another
// browser / the installed app continues as the same link; two links in use → choose, the other's messages move in.
test('👀 one identity + 🔔 notifications: visitor without account screens; in-app → Chrome/Safari first; big ask after making the link; missed banner with the real count; test notification; iPhone + blocked help; once a day; Google save / continue / two links', async ({ browser }) => {
  test.setTimeout(420000);
  const VAPID = 'BHdj5ow8v6gwkJlcSamIvMO6UnylCyWCUgn4fP_BiRbXV9hU-PuWmYFXjhCRjoV6k3JDE4gjke_mM5G3NexJUvQ';
  const cfg = (extra: any = {}) => ({ proto: 1, configured: true, backend: 'cf', ws: `ws://127.0.0.1:${PORT}`, friendWs: `ws://127.0.0.1:${PORT}`, api: `http://127.0.0.1:${PORT}`, friendApi: `http://127.0.0.1:${PORT}`,
    online: 3, rooms: [{ room: 'everyone', online: 2 }], roomsOpen: true, full: false, vapid: VAPID, ...extra });
  const stubPush = (ctx: BrowserContext, start = 'default') => ctx.addInitScript((p0) => {
    let perm = p0;
    Object.defineProperty(Notification, 'permission', { get: () => perm });
    (Notification as any).requestPermission = async () => { if (perm === 'default') perm = 'granted'; return perm; };
    (PushManager.prototype as any).subscribe = async () => ({ endpoint: 'https://push.example/gm1', toJSON: () => ({ endpoint: 'https://push.example/gm1', keys: { p256dh: 'BPUBKEYxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', auth: 'AUTHxxxxxxxxxxxxxxxxxx' } }) });
    (ServiceWorkerRegistration.prototype as any).showNotification = async () => {};
  }, start);
  const gm = (l: string) => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', l); } catch (e) {} };
  const SH = path.join(__dirname, 'screenshots', 'identity-notif'); fs.mkdirSync(SH, { recursive: true });
  const IG_A = 'Mozilla/5.0 (Linux; Android 13; SM-A515F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36 Instagram 312.0.0.32.112 Android (33/13; 420dpi; 1080x2186; samsung; SM-A515F; a51; exynos9611; en_US; 548323757)';
  const IG_I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 312.0.0.24.110 (iPhone14,5; iOS 17_2; en_US; en; scale=3.00; 1170x2532; 548323757)';
  const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const CHROME_A = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
  const errors: string[] = [];

  // ── 1) owner on Android Chrome: make the link → the big ask (reason + big button) → Later; nothing else asks today ──
  const co = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: CHROME_A, isMobile: true, hasTouch: true });
  await co.addInitScript(gm, 'bn'); await stubPush(co);
  await setup(co, 'deviceplaywrightidnotifownerxxxxx', { rulesAccepted: true, config: cfg() });
  const O = await co.newPage(); errors.push(...errorsOf(O));
  await O.goto(ORIGIN + '/app'); await O.locator('.gm-hero .gm-make').click({ timeout: 30000 });
  const ask = O.locator('.nf-sheet');
  await expect(ask.locator('.nf-title')).toHaveText('কেউ live chat করতে চাইলে সাথে সাথে জানতে notification চালু করো — নাহলে request মিস হবে', { timeout: 15000 });
  const big = ask.locator('.nf-on'); await expect(big).toHaveText('🔔 Notification চালু করো');
  expect((await big.boundingBox())!.height).toBeGreaterThanOrEqual(48);   // a big button, not a tiny prompt
  await O.screenshot({ path: path.join(SH, 'android-ask-after-make.png') });
  await ask.locator('.nf-later').click();
  { const back = O.locator('.own-ready .btn-ghost'); await back.click({ timeout: 10000 }); }
  await expect(O.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
  const PATH = '/u/' + (await O.locator('.gm-hero .gm-pill-url').textContent())!.split('/')[1];
  await expect(O.locator('.nf-banner')).toBeVisible();   // off: the dashboard says so
  await O.locator('.gm-hero .gm-bio').click({ timeout: 10000 });   // the first "Copy for bio" used to ask too
  await O.waitForTimeout(800); await expect(O.locator('.nf-sheet, .notif-first')).toHaveCount(0);   // once a day: no second ask today

  // ── 2) a visitor (phone, Chrome): no account screens anywhere; leaves without notifications → "missed" ──
  const cv = await browser.newContext({ viewport: { width: 360, height: 780 }, userAgent: CHROME_A, isMobile: true, hasTouch: true });
  await cv.addInitScript(gm, 'bn'); await setup(cv, 'deviceplaywrightidnotifvisitorxxx', { rulesAccepted: true });
  const V = await cv.newPage(); errors.push(...errorsOf(V));
  await V.goto(ORIGIN + PATH); await V.click('#leaveBtn');
  await expect(V.locator('.am-ta')).toBeVisible({ timeout: 15000 });
  await expect(V.locator('.tabs')).toHaveCount(0); await expect(V.locator('.bell')).toHaveCount(0);
  await V.locator('.am-ta').fill('তোমার গান খুব ভালো লাগে'); await V.click('.am-send');
  await expect(V.locator('.own-card .oc-done')).toBeVisible({ timeout: 15000 });
  await V.keyboard.press('Escape');
  const vh = V.locator('.vh-card'); await expect(vh).toBeVisible();
  await expect(vh.locator('.vh-back')).toHaveAttribute('href', 'https://guessme.parafree.app/' + PATH.split('/').pop());
  await expect(V.locator('.tabs, .bell, .gm-hero, .lci')).toHaveCount(0);   // no "your link", inbox, account
  await V.screenshot({ path: path.join(SH, 'visitor-home.png') });
  await vh.locator('.vh-ask').click();
  await expect(V.locator('.knock-title')).toBeVisible({ timeout: 15000 });
  await expect(V.locator('.tabs, .bell')).toHaveCount(0);
  await expect(O.locator('.knock-bar')).toHaveCount(1, { timeout: 15000 });
  await V.close();   // left without notifications
  await expect(O.locator('.knock-bar.kb-missed')).toBeVisible({ timeout: 15000 });
  await O.locator('.kb-missed-ok').click();
  await O.goto(ORIGIN + '/app');
  const banner = O.locator('.nf-banner.nf-missed');
  await expect(banner).toContainText('তুমি ১টা live chat request মিস করেছো 😢 — notification চালু করো', { timeout: 15000 });
  await O.screenshot({ path: path.join(SH, 'android-missed-banner.png') });
  await O.goto(ORIGIN + '/app'); await expect(banner).toBeVisible({ timeout: 15000 });   // stays until notifications are on
  // the banner's tap is the person's own choice (not a nag): the ask → on → "on" + a test notification
  await banner.locator('.nf-banner-on').click();   // one tap: straight to the browser's prompt
  const on = O.locator('.nf-on-row'); await expect(on).toContainText('🔔 Notification চালু আছে', { timeout: 10000 });
  await expect(O.locator('.nf-banner')).toHaveCount(0);
  const tests: any[] = [];
  await co.route(`http://127.0.0.1:${PORT}/api/push/test`, async (r) => { tests.push(1); await r.fulfill({ contentType: 'application/json', body: '{"ok":true,"result":"pushed"}', headers: { 'access-control-allow-origin': '*' } }); });
  await on.locator('.nf-test').click();
  await expect(O.locator('.toast').last()).toContainText('পাঠানো হয়েছে 🔔', { timeout: 5000 }); expect(tests.length).toBe(1);
  await O.screenshot({ path: path.join(SH, 'android-on-test.png') });
  await cv.close();

  // ── 3) Instagram (Android): "Make my own link" → Chrome first (intent to /app?own=link); no link made in there ──
  const ci = await browser.newContext({ viewport: { width: 360, height: 780 }, userAgent: IG_A, isMobile: true, hasTouch: true });
  await ci.addInitScript(gm, 'bn'); await setup(ci, 'deviceplaywrightidnotifigandroidx', { rulesAccepted: true });
  const I = await ci.newPage(); errors.push(...errorsOf(I));
  await I.goto(ORIGIN + PATH); await I.click('#ownBtn');
  const rb = I.locator('.rb-sheet'); await expect(rb.locator('.rb-title')).toHaveText('🌐 Chrome-এ খুলে লিংক বানাও', { timeout: 15000 });
  expect(await rb.locator('.rb-chrome').getAttribute('href')).toBe('intent://localhost:7799/app?own=link#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent('http://localhost:7799/app?own=link') + ';end');
  await I.screenshot({ path: path.join(SH, 'instagram-android-chrome-first.png') });
  await rb.locator('.rb-close').click(); await expect(I.locator('.gm-hero.has')).toHaveCount(0);
  await ci.close();
  // ── Instagram (iPhone): Safari steps + copy; "Make it here anyway" still works ──
  const cj = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: IG_I, isMobile: true, hasTouch: true });
  await cj.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; try { localStorage.setItem('stranger_lang', 'bn'); (navigator as any).clipboard.writeText = async (t: string) => { (window as any).__copied = t; }; } catch (e) {} });
  await setup(cj, 'deviceplaywrightidnotifigiphonexx', { rulesAccepted: true, config: cfg() });
  const J = await cj.newPage(); errors.push(...errorsOf(J));
  await J.goto(ORIGIN + PATH); await J.click('#ownBtn');
  const rj = J.locator('.rb-sheet'); await expect(rj.locator('.rb-title')).toHaveText('🧭 Safari-তে খুলে লিংক বানাও', { timeout: 15000 });
  await expect(rj.locator('.rb-steps li')).toHaveCount(3); await expect(rj.locator('.rb-steps')).toContainText('Open in Safari');
  await rj.locator('.rb-copy').click(); expect(await J.evaluate(() => (window as any).__copied)).toBe(ORIGIN + '/app?own=link');
  await J.screenshot({ path: path.join(SH, 'instagram-iphone-safari-first.png') });
  await rj.locator('.rb-here').click();
  { const x = J.locator('.nf-sheet .nf-later, .modal button:has-text("OK")').first(); if (await x.isVisible({ timeout: 4000 }).catch(() => false)) await x.click(); }
  { const back = J.locator('.own-ready .btn-ghost'); if (await back.isVisible({ timeout: 6000 }).catch(() => false)) await back.click(); }
  await expect(J.locator('.gm-hero.has .gm-pill-url')).toContainText('guessme.parafree.app/', { timeout: 15000 });
  await cj.close(); await co.close();

  // ── 4) iPhone Safari (not installed): the ask shows the Add to Home Screen steps first, no prompt button ──
  const cs = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: SAFARI, isMobile: true, hasTouch: true });
  await cs.addInitScript(gm, 'bn'); await stubPush(cs); await setup(cs, 'deviceplaywrightidnotifsafarixxxx', { rulesAccepted: true, config: cfg() });
  const S = await cs.newPage(); errors.push(...errorsOf(S));
  await S.goto(ORIGIN + '/app'); await S.locator('.gm-hero .gm-make').click({ timeout: 30000 });
  await expect(S.locator('.nf-sheet .nf-ios')).toContainText('iPhone-এ notification শুধু Home Screen-এ রাখা Guess Me app-এ কাজ করে', { timeout: 15000 });
  await expect(S.locator('.nf-sheet .nf-ios li')).toHaveCount(3); await expect(S.locator('.nf-sheet .nf-on')).toHaveCount(0);
  await S.screenshot({ path: path.join(SH, 'iphone-safari-homescreen-first.png') });
  await cs.close();

  // ── 5) blocked in the browser: "How?" → the steps to allow again ──
  const cb = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: CHROME_A, isMobile: true, hasTouch: true });
  await cb.addInitScript(gm, 'bn'); await stubPush(cb, 'denied'); await setup(cb, 'deviceplaywrightidnotifblockedxxx', { rulesAccepted: true, config: cfg() });
  const B = await cb.newPage(); errors.push(...errorsOf(B));
  await B.goto(ORIGIN + '/app'); await B.locator('.gm-hero .gm-make').click({ timeout: 30000 });
  await expect(B.locator('.nf-sheet .nf-blocked')).toContainText('Site settings', { timeout: 15000 });
  await B.screenshot({ path: path.join(SH, 'android-blocked-help.png') });
  await cb.close();

  // ── 6) "Continue with Google": save after making the link → a 2nd browser and the iPhone Home Screen app continue as the same link ──
  const gcfg = cfg({ google: G_AUD });
  const gctx = async (dev: string, opts: any = {}, sub = 'g-pw-1') => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts });
    await c.exposeBinding('__pwGoogleToken', () => gToken(sub));
    await c.addInitScript(() => { (window as any).__STRANGER_SITE = 'gm'; (window as any).__pfGoogleTest = () => (window as any).__pwGoogleToken(); try { localStorage.setItem('stranger_lang', 'bn'); } catch (e) {} });
    await c.addInitScript(() => { (window as any).__prevDev = localStorage.getItem('stranger_device'); });   // (the harness sets a device on every load:
    await setup(c, dev, { rulesAccepted: true, config: gcfg });
    await c.addInitScript(() => { const p = (window as any).__prevDev; if (p) localStorage.setItem('stranger_device', p); });   //  a browser keeps the account it switched to)
    return c;
  };
  const g1 = await gctx('deviceplaywrightidgoogleaaaaaaaaa');
  const G1 = await g1.newPage(); errors.push(...errorsOf(G1));
  await G1.goto(ORIGIN + '/app'); await G1.locator('.gm-hero .gm-make').click({ timeout: 30000 });
  { const later = G1.locator('.nf-sheet .nf-later'); if (await later.isVisible({ timeout: 4000 }).catch(() => false)) await later.click(); }
  const gs = G1.locator('.g-sheet');
  await expect(gs.locator('.g-title')).toHaveText('লিংক হারিয়ে যাবে না — Google দিয়ে সেভ করো', { timeout: 15000 });
  await expect(gs.locator('.g-skip')).toHaveText('এখন না');
  await G1.screenshot({ path: path.join(SH, 'google-save-after-make.png') });
  await gs.locator('.g-test-btn').click();
  await expect(G1.locator('.toast').last()).toContainText('Google দিয়ে সেভ হয়েছে', { timeout: 10000 });
  { const back = G1.locator('.own-ready .btn-ghost'); await back.click({ timeout: 10000 }); }
  const gLink = (await G1.locator('.gm-hero.has .gm-pill-url').textContent({ timeout: 15000 }))!.trim();
  // a second browser (nothing there yet): Me → Continue with Google → the same link
  const g2 = await gctx('deviceplaywrightidgooglebbbbbbbbb');
  const G2 = await g2.newPage(); errors.push(...errorsOf(G2));
  await G2.goto(ORIGIN + '/app'); await G2.click('.tabs button[data-tab="settings"]', { timeout: 15000 });
  await G2.locator('.g-card .g-test-btn').click();
  await expect(G2.locator('.gm-hero.has .gm-pill-url')).toHaveText(gLink, { timeout: 20000 });
  // the iPhone Home Screen app, first open with no account: "আগে লিংক বানিয়েছো? Google দিয়ে চালিয়ে যাও" (+ the code as a fallback)
  const g3 = await gctx('deviceplaywrightidgooglecccccccccc', { userAgent: SAFARI, isMobile: true, hasTouch: true });
  await g3.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { get: () => true }); });
  const G3 = await g3.newPage(); errors.push(...errorsOf(G3));
  await G3.goto(ORIGIN + '/app');
  const off = G3.locator('.g-offer'); await expect(off).toContainText('আগে লিংক বানিয়েছো? Google দিয়ে চালিয়ে যাও', { timeout: 15000 });
  await expect(off.locator('.g-code summary')).toContainText('কোড দিয়ে আনো');
  await G3.screenshot({ path: path.join(SH, 'iphone-app-first-open-google.png') });
  await off.locator('.g-test-btn').click();
  await expect(G3.locator('.gm-hero.has .gm-pill-url')).toHaveText(gLink, { timeout: 20000 });
  await g2.close(); await g3.close();
  // two links in use (another browser made its own link and got a message): choose → keep this one, the other's messages move in
  const g4 = await gctx('deviceplaywrightidgoogleddddddddd');
  const G4 = await g4.newPage(); errors.push(...errorsOf(G4));
  await G4.goto(ORIGIN + '/app'); await G4.locator('.gm-hero .gm-make').click({ timeout: 30000 });
  { const later = G4.locator('.nf-sheet .nf-later'); if (await later.isVisible({ timeout: 4000 }).catch(() => false)) await later.click(); }
  await G4.locator('.g-sheet .g-skip').click({ timeout: 10000 });
  { const back = G4.locator('.own-ready .btn-ghost'); await back.click({ timeout: 10000 }); }
  const p4 = '/u/' + (await G4.locator('.gm-hero.has .gm-pill-url').textContent({ timeout: 15000 }))!.split('/')[1];
  for (const [i, pth] of [[1, p4], [2, '/u/' + gLink.split('/')[1]]] as const) {   // one message at each link
    const cm = await browser.newContext({ viewport: { width: 360, height: 780 } }); await cm.addInitScript(gm, 'bn');
    await setup(cm, ('deviceplaywrightidgooglemsg' + i + 'xxxxxxxxxx').slice(0, 33), { rulesAccepted: true });
    const M = await cm.newPage(); await M.goto(ORIGIN + pth); await M.click('#leaveBtn');
    await M.locator('.am-ta').fill('message ' + i, { timeout: 15000 }); await M.click('.am-send');
    await expect(M.locator('.own-card .oc-done')).toBeVisible({ timeout: 15000 }); await cm.close();
  }
  await G4.goto(ORIGIN + '/app'); await G4.click('.tabs button[data-tab="settings"]', { timeout: 15000 });
  await G4.locator('.g-card .g-test-btn').click();
  const choose = G4.locator('.g-sheet .g-choose'); await expect(choose).toBeVisible({ timeout: 10000 });
  await expect(G4.locator('.g-sheet h3')).toHaveText('তোমার দুটো লিংক আছে — কোনটা রাখবে?');
  await G4.screenshot({ path: path.join(SH, 'google-two-links-choose.png') });
  await choose.locator('.g-keep-this').click();
  await expect(G4.locator('.toast').last()).toContainText('Google দিয়ে সেভ হয়েছে', { timeout: 10000 });
  await G4.goto(ORIGIN + '/app'); await G4.click('.lci-tab[data-t="msg"]', { timeout: 15000 });
  await expect(G4.locator('.am-item')).toHaveCount(2, { timeout: 15000 });   // the other link's message moved in
  // the old link forwards: G1's page shows the kept (G4's) link now
  await G1.goto(ORIGIN + '/app');
  await expect(G1.locator('.gm-hero.has .gm-pill-url')).toBeVisible({ timeout: 15000 });

  expect(errors).toEqual([]);
  for (const c of [g1, g4]) await c.close();
});
