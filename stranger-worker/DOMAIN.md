# stranger.parafree.app — domain setup (Vercel + DNS)

The Stranger app, its landing pages, sitemap and robots live in this repo under `/stranger/`. `vercel.json` rewrites
the host `stranger.parafree.app` to that folder, with clean URLs; `/api/*` is not rewritten. The chat backend is the
Cloudflare worker (and optionally Oracle); see `DEPLOY.md` and `../stranger-server/ORACLE.md`.

## 1. Add the domain to the Vercel project
Vercel → the ParaFree project → **Settings → Domains → Add** → `stranger.parafree.app` → assign it to the
**Production** environment (no redirect).

## 2. DNS record
Vercel then shows the record to create. Where to add it depends on where `parafree.app`'s DNS is hosted:

- **DNS at Vercel** (Vercel nameservers): nothing to do — it is added automatically.
- **DNS at Cloudflare or a registrar:** add `CNAME  stranger  cname.vercel-dns.com`.
  - On Cloudflare, set it to **DNS only (grey cloud)**. Vercel needs to issue the TLS certificate itself, and
    proxying through Cloudflare in front of Vercel is not recommended.

Wait until Vercel shows **Valid Configuration** (usually a few minutes). The HTTPS certificate is issued
automatically.

## 3. Environment variables (Vercel → Settings → Environment Variables → Production)

| Name | Value |
|---|---|
| `STRANGER_CF_URL` | `https://stranger-worker.<your-subdomain>.workers.dev` (from `wrangler deploy`) |
| `ORACLE_WS_URL` | optional: `wss://ws.stranger.parafree.app` — leave unset to skip overflow |

Redeploy after setting them. Check that `https://parafree.app/api/stranger-config` answers `"configured":true`.

## 4. Search engines
- **Google Search Console:** add a property for `https://stranger.parafree.app/` (URL prefix). You can verify it
  through the existing parafree.app domain property, or with the same HTML file method you used for parafree.app.
  Then submit `https://stranger.parafree.app/sitemap.xml` and request indexing for `/` and the 12 landing pages.
- **Bing Webmaster Tools:** add the site or import it from Search Console.
- **IndexNow:** pings go out automatically after each production deploy (`.github/workflows/indexnow.yml`, step
  "stranger.parafree.app"). The key file is served at `https://stranger.parafree.app/<key>.txt`.

## 5. Preview without the domain
Every Vercel preview deployment serves the app at `https://<preview>.vercel.app/stranger/`, using relative paths. Its
`/api/stranger-config` uses the same environment variables (set them for **Preview** too, or the app shows a
connection message). Pages under `/stranger/*.html` on non-Stranger hosts send `X-Robots-Tag: noindex`, so previews
and `parafree.app/stranger/…` are not indexed.
