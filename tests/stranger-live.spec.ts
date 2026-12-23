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

async function liveContext(browser: any): Promise<BrowserContext> {
  const ctx: BrowserContext = await browser.newContext();
  const origin = new URL(LIVE).origin, secret = bypassSecret();
  await ctx.route(/googletagmanager|google-analytics|doubleclick|googlesyndication/, (r) => r.abort());
  // the bypass header goes to the preview host only (not to the worker or anything else)
  if (secret) await ctx.route((u) => u.origin === origin, (r) => r.continue({ headers: { ...r.request().headers(), 'x-vercel-protection-bypass': secret } }));
  return ctx;
}
const errorsOf = (page: Page) => { const e: string[] = []; page.on('pageerror', (x) => e.push(String(x))); return e; };

test('live: two devices match → message → link & phone blocked → friends both sides → report', async ({ browser }) => {
  const cA = await liveContext(browser), cB = await liveContext(browser);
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
  await expect(A.locator('.msg.blocked .meta').last()).toContainText("Links aren't allowed.", { timeout: 10000 });
  await A.fill('.composer textarea', 'call me 01712 345678');
  await A.keyboard.press('Enter');
  await expect(A.locator('.msg.blocked .meta').last()).toContainText("Phone numbers aren't allowed.", { timeout: 10000 });
  await A.waitForTimeout(1500);
  expect(await B.locator('.msg:not(.mine) .bubble').allTextContents()).toEqual(['hello from the live test']);   // nothing blocked reached B

  await A.click('.chat-bar button[aria-label="More"]');
  await A.click('.pop button:has-text("Add friend")');
  await expect(B.locator('.sys').last()).toContainText('wants to be friends', { timeout: 15000 });
  await B.click('.banner button:has-text("Add friend")');
  await expect(A.locator('.sys').last()).toContainText('now friends', { timeout: 15000 });
  await expect(B.locator('.sys').last()).toContainText('now friends', { timeout: 15000 });

  await B.click('.chat-bar button[aria-label="More"]');
  await B.click('.pop button:has-text("Report")');
  await B.getByRole('dialog').locator('.list .item').first().click();
  await expect(B.locator('.toast').filter({ hasText: 'The report was sent.' })).toBeVisible({ timeout: 15000 });

  expect(errors).toEqual([]);
  await cA.close(); await cB.close();
});
