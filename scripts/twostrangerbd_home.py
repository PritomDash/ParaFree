"""Reuse the complete Stranger landing experience for the TwoStrangerBD home."""
from pathlib import Path
from html import escape
import json
import re

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://twostrangerbd.parafree.app'

def render_home(page, pages):
    source = (ROOT/'stranger/index.html').read_text(encoding='utf8')
    hero = (ROOT/'scripts/templates/twostrangerbd-hero.html').read_text(encoding='utf8')
    head, body = source.split('</head>', 1)
    # Keep the original app styles, scripts, manifest and install integration.
    head = re.sub(r'<title\b[^>]*>.*?</title>', '', head, flags=re.I|re.S)
    head = re.sub(r'<meta\b[^>]*(?:name="(?:description|robots|twitter:[^"]+)"|property="og:[^"]+")[^>]*>', '', head, flags=re.I)
    head = re.sub(r'<link\b[^>]*(?:rel="canonical"|hreflang="[^"]*")[^>]*>', '', head, flags=re.I)
    head = re.sub(r'<script\b[^>]*type="application/ld\+json"[^>]*>.*?</script>', '', head, flags=re.I|re.S)
    schema = {'@context':'https://schema.org','@type':'WebSite','name':'TwoStrangerBD',
              'alternateName':['Two Stranger BD','Twostranger'],'url':SITE+'/'}
    head += f'''
<title>{escape(page['title'])}</title>
<meta name="description" content="{escape(page['desc'])}">
<meta name="robots" content="index,follow">
<link rel="canonical" href="{SITE}/">
<meta property="og:type" content="website"><meta property="og:site_name" content="TwoStrangerBD">
<meta property="og:title" content="{escape(page['title'])}">
<meta property="og:description" content="{escape(page['desc'])}">
<meta property="og:url" content="{SITE}/"><meta property="og:image" content="{SITE}/og-stranger-bn.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/assets/twostrangerbd-hero.css">
<script type="application/ld+json">{json.dumps(schema,ensure_ascii=False)}</script>
'''
    body = body.replace('<body>', '<body class="two-home">', 1)
    start = body.index('<section class="hero lp-hero">')
    end = body.index('<section class="section">', start)
    # The replaced block includes only the old hero and its decorative scene script.
    body = body[:start] + hero + '\n' + body[end:]
    links = ''.join('<a href="/'+p['slug']+'">'+escape(p['label'])+'</a>' for p in pages if p['slug'])
    sections = ''.join('<section><h3>'+escape(h)+'</h3><p>'+escape(t)+'</p></section>' for h,t in page['sections'])
    guides = '<section class="two-guides"><h2>TwoStrangerBD guides</h2><div class="two-guide-links">'+links+'</div><div class="two-guide-copy">'+sections+'</div></section>'
    body = body.replace('<section class="section">', guides+'\n<section class="section">', 1)
    # The original page links to its own editorial URLs. Keep those destinations
    # usable while the new site's six guides use their own canonical routes.
    slugs = {p['slug'] for p in pages if p['slug']}
    def rewrite_anchor(match):
        tag = match.group(0)
        href = re.search(r'href="([^"]+)"', tag)
        if not href: return tag
        target = href.group(1)
        if re.fullmatch(r'[a-z0-9][a-z0-9-]*(?:/[a-z0-9%-]+)*', target) and target not in slugs:
            return tag.replace('href="'+target+'"', 'href="https://stranger.parafree.app/'+target+'"', 1)
        return tag
    body = re.sub(r'<a\b[^>]*>', rewrite_anchor, body, flags=re.I)
    body = body.replace(": sp0.get('from') === 'parafree' ? 'world' : 'bd';", ": 'world';")
    body = body.replace('</body>', '<script src="/js/twostrangerbd-hero.js"></script>\n</body>')
    return head + '</head>' + body
