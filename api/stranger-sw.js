// Serves the Stranger service worker with a cache name unique to this deploy (the git commit), so after every deploy the
// browser installs a new worker (skipWaiting + clients.claim) and drops the old cache: nobody keeps running an old app.js
// against a newer chat server. Never cached itself.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

let src = null;
export default function handler(req, res) {
  if (!src) src = readFileSync(join(process.cwd(), 'stranger', 'sw.js'), 'utf8');
  const build = String(process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || 'dev').replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.status(200).send(src.replace(/const VERSION = '[^']*';/, `const VERSION = 'stranger-${build}';`));
}
