// Adds the Google Search Console verification meta tag to the hand-written Stranger pages (home, legal pages).
// The generated landing pages get it from build-stranger-pages.js. Token: GSC_TOKEN env or scripts/stranger-seo.json.
'use strict';
const fs = require('fs'), path = require('path');
const tok = process.env.GSC_TOKEN || JSON.parse(fs.readFileSync(path.join(__dirname, 'stranger-seo.json'), 'utf8')).gscToken || '';
if (!/^[A-Za-z0-9_-]{20,100}$/.test(tok)) { console.log('no GSC token yet — nothing to do'); process.exit(0); }
for (const f of ['index.html', 'privacy.html', 'terms.html', 'safety.html', 'status.html']) {
  const file = path.join(__dirname, '..', 'stranger', f);
  if (!fs.existsSync(file)) continue;
  let s = fs.readFileSync(file, 'utf8').replace(/<meta name="google-site-verification"[^>]*>\n?/g, '');
  s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="google-site-verification" content="' + tok + '">');
  fs.writeFileSync(file, s);
  console.log('added to', f);
}
