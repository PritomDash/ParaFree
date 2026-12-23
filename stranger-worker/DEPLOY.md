# Deploying the Stranger worker (Cloudflare Workers Free — no card)

## 1. Cloudflare API token: exact permissions

Cloudflare dashboard → My Profile → **API Tokens** → *Create Token* → **Create Custom Token**:

| Scope | Permission | Access |
|---|---|---|
| Account | **Workers Scripts** | Edit |
| Account | **Account Settings** | Read |
| User | **User Details** | Read |
| User | **Memberships** | Read |
| Zone (only when you add the custom domain later) | **Workers Routes** | Edit — *Zone: parafree.app* |

- Account resources: *Include → your account*. Zone resources: *Include → Specific zone → parafree.app* (or skip
  the zone row while you only use workers.dev).
- Durable Objects need no extra permission: they deploy as part of Workers Scripts.
- TTL: give it an end date. Client IP filtering: optional.
- Keep the token in your password manager. It goes into an environment variable (step 2), never into a file in this
  repo.

## 2. Deploy to workers.dev (preview)

PowerShell, in `stranger-worker`:

```powershell
$env:CLOUDFLARE_API_TOKEN = Read-Host "Cloudflare API token" -AsSecureString | ConvertFrom-SecureString -AsPlainText
npm install
npx wrangler whoami                      # shows the account; nothing secret is printed
# secrets (each command asks for the value; it is never shown or stored in the repo)
npx wrangler secret put HMAC_SECRET      # paste 64 random characters
npx wrangler secret put ADMIN_TOKEN      # a long random string for admin.html's "Stranger" tab
node scripts/gen-vapid.mjs               # makes web-push keys: private one → secret, public one → printed (it is public)
#   then put the printed public key in wrangler.jsonc → vars.VAPID_PUBLIC_KEY
npm test                                 # 68 tests, local only
npx wrangler deploy                      # → https://stranger-worker.<your-subdomain>.workers.dev
```

Random values for `HMAC_SECRET` / `ADMIN_TOKEN`:
`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` (run it yourself and paste the result
straight into the prompt).

Check: `https://stranger-worker.<sub>.workers.dev/health` → `{"ok":true,"proto":1,"backend":"cf",...}`.

## 3. Point the site at it (Vercel environment variables)

| Name | Value |
|---|---|
| `STRANGER_CF_URL` | `https://stranger-worker.<sub>.workers.dev` |
| `ORACLE_WS_URL` | optional: `wss://ws.stranger.parafree.app` (Phase 2, `stranger-server/ORACLE.md`) — leave unset to skip overflow |

The config endpoint `parafree.app/api/stranger-config` picks the backend from these values. Chat traffic never goes
through Vercel.

## 4. Free-plan limits (honest numbers)

- Workers Free: 100,000 requests per day (resets 00:00 UTC). Durable Objects on Free: SQLite-backed only. Incoming
  WebSocket messages count 20 messages = 1 request.
- The worker counts its own usage (GuardDO) and stops **new room joins at 90 %** and **new sessions at 95 %**. New
  sessions then go to the overflow backend if `STRANGER_ORACLE_URL` is set. Otherwise people see "Stranger is full
  right now — try again in a few minutes." Running chats are never cut.
- The count is an estimate (batched per isolate). Check the real figure in the Cloudflare dashboard → Workers →
  Metrics.

## 5. Custom domain for the WebSocket backend (optional, later)

Workers → stranger-worker → Settings → Domains & Routes → *Add custom domain* → `rt.stranger.parafree.app`. That needs
the `parafree.app` DNS zone on Cloudflare. The app itself stays on Vercel (`stranger.parafree.app`, see
`stranger-worker/DOMAIN.md`). Then set `STRANGER_CF_URL` to `https://rt.stranger.parafree.app` and add that origin to nothing
else: CORS is already handled by `ALLOWED_ORIGINS`.
