"""Build the public TwoStrangerBD landing pages and sitemap. Run from repo root."""
from pathlib import Path
from html import escape
import json
from twostrangerbd_home import render_home

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'stranger' / 'twostrangerbd'
OUT.mkdir(parents=True, exist_ok=True)
SITE = 'https://twostrangerbd.parafree.app'
PAGES = [
    dict(slug='', title='TwoStrangerBD — Chat with Strangers in Bangla',
         desc='Explore TwoStrangerBD, a Bangla and English chat with strangers for adults. Start a chat, learn how matching works, and read practical privacy tips.',
         label='TwoStrangerBD', heading='TwoStrangerBD · দুইজন, এক নতুন আলাপ',
         sections=[
             ('অচেনা মানুষের সাথে চ্যাট', 'TwoStrangerBD is a landing page for the Stranger chat app. If you are looking for Bangla conversation, open the app and start a chat. You can write in Bangla, Banglish or English. The app is intended for adults aged 18 and over.'),
             ('How to start', 'Open the chat app, follow the on-screen prompts and wait for a match. Say hello and give the other person something easy to answer, such as a question about music or a favorite place. If a conversation is not a good fit, you can leave it. Availability depends on who is online.'),
             ('নামের বানান', 'TwoStrangerBD is also searched as TwoStranger, Twostanger or Twostragersbd. This is the TwoStrangerBD page for Stranger chat. Read the guides below for Bangla chat, group conversations and staying safe.'),
             ('Before you chat', 'Choose what to share carefully. Avoid posting your phone number, address, passwords or financial details. Read the privacy and safety guidance before starting, and use the available controls if a conversation becomes uncomfortable.')
         ]),
    dict(slug='bangla-stranger-chat', title='Bangla Stranger Chat — TwoStrangerBD Guide',
         desc='A practical guide to chatting in Bangla or Banglish on TwoStrangerBD, from opening messages to keeping a conversation comfortable.',
         label='Bangla chat', heading='Bangla stranger chat · বাংলায় নতুন আলাপ',
         sections=[
             ('বাংলা নাকি Banglish?', 'You can type in either style. Try “কেমন আছেন?” or “Kemon achen?” and follow the other person’s preference. Short messages are easier to read on a phone. If you switch languages, ask whether the other person is comfortable with it.'),
             ('Opening a conversation', 'Instead of sending only a greeting, add a small topic: “আজ কী গান শুনছেন?” or “Which part of Bangladesh would you like to visit?” A question that leaves room for an answer can help the chat get started.'),
             ('Keep the conversation comfortable', 'Give the other person time to reply. Avoid asking for personal details early on. If the topic feels uncomfortable, change it or leave the chat. You can start a new conversation from the app.')
         ]),
    dict(slug='ochena-manush-chat', title='Ochena Manush Chat — অচেনা মানুষের সাথে চ্যাট',
         desc='What does Ochena Manush Chat mean? Learn how to begin a respectful conversation with someone new on TwoStrangerBD.',
         label='Ochena chat', heading='Ochena manush chat · অচেনা মানুষের সাথে চ্যাট',
         sections=[
             ('What is ochena chat?', 'Ochena means unfamiliar or unknown in Bangla. People use phrases such as “ochena chat” and “অচেনা মানুষের সাথে চ্যাট” when looking for a conversation with someone they have not met. TwoStrangerBD links to the Stranger chat experience.'),
             ('A useful first message', 'Introduce a topic without asking for identifying information. For example, ask which movie someone enjoyed recently or whether they prefer tea or coffee. Share your own answer too, so the conversation goes both ways.'),
             ('Respect the other person’s boundaries', 'A stranger may choose not to answer a question. Accept that and move on. Do not pressure anyone to share photos or contact details. If you feel uncomfortable, leave the conversation and review the safety guidance.')
         ]),
    dict(slug='aguntok-chat', title='Aguntok Chat — বাংলা আড্ডা on TwoStrangerBD',
         desc='Looking for Aguntok chat? Explore Bangla conversation starters, spelling variations and how to open TwoStrangerBD.',
         label='Aguntok chat', heading='Aguntok chat · আগন্তুকের সাথে আড্ডা',
         sections=[
             ('আগন্তুক কথাটির অর্থ', 'Aguntok or agantuk is a Bangla word for a visitor or someone unfamiliar. People may use it informally for a stranger. If you are looking for a place to chat with new people, the TwoStrangerBD page opens the Stranger app.'),
             ('আড্ডার বিষয়', 'Try a shared interest to make the first exchange easier. Ask about a book, a recipe, a football match or a favorite neighborhood café. Keep the discussion general if you would rather not reveal where you live.'),
             ('How to begin', 'Use the Start chat button to open the app. Follow the prompts and wait for a match. When you meet someone new, a simple greeting and a clear question work well. Availability can vary throughout the day.')
         ]),
    dict(slug='anonymous-chat-bangladesh', title='Anonymous Chat in Bangladesh — Privacy Guide',
         desc='Practical privacy tips for anonymous chat in Bangladesh. Learn what to avoid sharing and how to use TwoStrangerBD thoughtfully.',
         label='Privacy guide', heading='Anonymous chat in Bangladesh · গোপনীয়তার টিপস',
         sections=[
             ('What anonymity can mean', 'A chat name can let you participate without introducing yourself by your real name. It does not make every message or device anonymous. Read the service privacy policy to understand what information is processed and how to contact the service.'),
             ('Protect personal details', 'Avoid sharing your phone number, home address, school, workplace or payment information with someone you have just met. A photo or a combination of small details can identify you. Take time before moving a conversation to another platform.'),
             ('When a chat feels wrong', 'Leave if someone pressures you, asks for money or sends unwanted content. Use reporting or blocking options when available. If there is an immediate threat, contact local emergency services or a trusted person.')
         ]),
    dict(slug='bangla-group-chat', title='Bangla Group Chat — TwoStrangerBD Guide',
         desc='Explore group conversation in Bangla, with practical ideas for joining discussions and respecting boundaries in the Stranger app.',
         label='Group chat', heading='Bangla group chat · দলীয় আলাপ',
         sections=[
             ('Group conversations', 'A group chat brings several people into one conversation. Open the Stranger app and look for the group chat option. Follow the prompts to join an available conversation. Group availability can change with activity.'),
             ('Joining the discussion', 'Read the recent messages before replying. If people are discussing a movie or a match, add a relevant question or opinion. Avoid flooding the chat with repeated messages or unsolicited links.'),
             ('Group privacy', 'A group message may be seen by multiple participants. Keep identifying information out of public conversations and leave groups that make you uncomfortable.')
         ]),
    dict(slug='two-stranger-bd', title='Two Stranger BD — Official Chat Entry & FAQ',
         desc='Find the TwoStrangerBD chat entry and answers about Two Stranger BD, Twostranger and common spelling variations.',
         label='Two Stranger BD FAQ', heading='Two Stranger BD · Chat entry and FAQ',
         sections=[
             ('Is this TwoStrangerBD?', 'Yes. This is the TwoStrangerBD landing page at twostrangerbd.parafree.app. You may also see the name written as Two Stranger BD or Twostranger. The Start chat link opens the Stranger app on this domain.'),
             ('What if I searched a different spelling?', 'Searches sometimes omit a letter or swap letters, such as twostrangebd, twostragersbd or twostrngerbd. Check the address bar for twostrangerbd.parafree.app before opening the app. Avoid sharing personal information with anyone claiming to represent a chat service.'),
             ('Do I need to choose a language?', 'You can write in Bangla, Banglish or English. Start with the style that feels natural and ask your chat partner what they prefer. The service is intended for adults aged 18 and over.')
         ])
]

BANGLA_NOTES = [
    ('কীভাবে শুরু করবেন', 'চ্যাট অ্যাপ খুলে শুরু করার অপশন বেছে নিন। অন্য কেউ অনলাইনে থাকলে ম্যাচ পেতে পারেন। প্রথমেই নিজের ফোন নম্বর বা ঠিকানা দেওয়ার দরকার নেই। পরিচিত হওয়ার জন্য পছন্দের গান, বই বা দৈনন্দিন কোনো বিষয় নিয়ে কথা বলতে পারেন।'),
    ('বাংলায় লিখতে সমস্যা হলে', 'বাংলিশেও কথা বলা যায়। যেমন “আজ কী করলেন?” লিখতে পারেন “Aj ki korlen?”। অপর ব্যক্তি কোন ভাষায় স্বচ্ছন্দ তা জিজ্ঞেস করুন। উত্তর আসতে সময় লাগলে একটু অপেক্ষা করুন।'),
    ('অচেনা কারও সঙ্গে কথা বলার সময়', 'প্রথম আলাপে ব্যক্তিগত তথ্য না দেওয়াই ভালো। কোনো প্রশ্নের উত্তর দিতে অস্বস্তি হলে বিষয় বদলাতে পারেন বা চ্যাট থেকে বের হয়ে যেতে পারেন। সবাইকে নিজের সীমা ঠিক করার সুযোগ দিন।'),
    ('আড্ডা শুরু করার কয়েকটি উপায়', 'কোন গান শুনছেন, কোন বই ভালো লেগেছে বা ছুটির দিনে কী করতে ভালো লাগে জিজ্ঞেস করতে পারেন। নিজের উত্তরও বলুন। এতে কথোপকথন এগোনোর জন্য দুজনের কাছেই একটি বিষয় থাকে।'),
    ('ব্যক্তিগত তথ্য সুরক্ষিত রাখুন', 'ফোন নম্বর, বাসার ঠিকানা, পাসওয়ার্ড বা ব্যাংকের তথ্য শেয়ার করবেন না। কেউ টাকা চাইলে বা চাপ দিলে আলাপ বন্ধ করুন। সেবাটির প্রাইভেসি নীতি পড়ে নিন।'),
    ('গ্রুপে আলাপ', 'গ্রুপে কয়েকজন একসাথে কথা বলতে পারেন। আগে আলোচনার বিষয়টি বুঝে তারপর উত্তর দিন। ব্যক্তিগত তথ্য না দেওয়া এবং অন্যের সীমা মেনে চলা এখানে বিশেষভাবে জরুরি।'),
    ('সঠিক ঠিকানা চিনবেন যেভাবে', 'ব্রাউজারের ঠিকানায় twostrangerbd.parafree.app লেখা আছে কি না দেখুন। নামের বানান আলাদা হলেও এই পেজ থেকে চ্যাট অ্যাপ খুলতে পারবেন। অপরিচিত কাউকে ব্যক্তিগত তথ্য দেওয়ার আগে সতর্ক থাকুন।')
]
for page, note in zip(PAGES, BANGLA_NOTES):
    page['sections'].append(note)

EXTRA_BANGLA = [
    ('আলাপের জন্য কয়েকটি প্রশ্ন', 'কোন গান শুনলে মন ভালো হয়? ছুটির দিনে কী করতে পছন্দ করেন? নতুন কোনো খাবার খেয়েছেন? এমন প্রশ্ন দিয়ে আলাপ শুরু করতে পারেন। অপর ব্যক্তি উত্তর দিতে না চাইলে অন্য বিষয়ে যান।'),
    ('বাংলিশে কথার উদাহরণ', '“আজ দিন কেমন গেল?” লিখতে পারেন “Aj din kemon gelo?”। “আপনার পছন্দের সিনেমা কী?” লিখতে পারেন “Apnar pochonder cinema ki?”। বানান নিয়ে চিন্তা না করে সহজ ভাষায় লিখুন।'),
    ('প্রথম বার্তায় কী লিখবেন', 'নিজের পরিচয় প্রকাশ না করেও বন্ধুত্বপূর্ণভাবে কথা বলা যায়। “হ্যালো, আজ কী নিয়ে আড্ডা দিতে চান?” লিখতে পারেন। অপর ব্যক্তির নাম, ঠিকানা বা ছবি চেয়ে শুরু করার প্রয়োজন নেই।'),
    ('আগন্তুক আর অচেনা মানুষ', 'আগন্তুক বলতে নতুন আসা কাউকেও বোঝায়। অনলাইনে নতুন কারও সঙ্গে পরিচয় হলে নিজের পছন্দের বিষয় নিয়ে কথা বলতে পারেন। অন্যের অনুমতি ছাড়া তার কথা বা ছবি বাইরে ছড়াবেন না।'),
    ('চ্যাটের বাইরে যাওয়ার আগে', 'কেউ অন্য অ্যাপে যেতে বললে আগে ভেবে দেখুন। নতুন প্ল্যাটফর্মে আপনার প্রোফাইল বা ফোন নম্বর দেখা যেতে পারে। অস্বস্তি হলে আলাপ বন্ধ রাখুন এবং ব্যক্তিগত তথ্য দেবেন না।'),
    ('গ্রুপে কথা বলার শিষ্টাচার', 'একই সময়ে অনেকে লিখলে কোন বার্তার উত্তর দিচ্ছেন তা পরিষ্কার করুন। কারও অনুমতি ছাড়া ব্যক্তিগত বার্তা পাঠাবেন না। নতুন সদস্যকে স্বাগত জানাতে আলোচনার বিষয়টি সংক্ষেপে বলতে পারেন।'),
    ('নাম ও ঠিকানা মিলিয়ে নিন', 'Two Stranger BD নামটি একসঙ্গে লিখলে TwoStrangerBD হয়। এই পেজের ঠিকানা twostrangerbd.parafree.app। চ্যাট শুরু করতে এখানকার Open chat app বাটন ব্যবহার করতে পারেন।')
]
for page, note in zip(PAGES, EXTRA_BANGLA):
    page['sections'].append(note)

def url(slug):
    return SITE + ('/' + slug if slug else '/')

def render(page):
    slug = page['slug']
    nav = ''.join('<a href="' + ('/' + p['slug'] if p['slug'] else '/') + '"' +
                  (' aria-current="page"' if p['slug'] == slug else '') + '>' +
                  escape(p['label']) + '</a>' for p in PAGES)
    sections = ''.join('<section><h2>' + escape(h) + '</h2><p>' + escape(t) + '</p></section>'
                       for h,t in page['sections'])
    schema = {'@context':'https://schema.org','@type':'WebPage','name':page['title'],
              'description':page['desc'],'url':url(slug),'inLanguage':['bn','en']}
    if not slug:
        schema = {'@context':'https://schema.org','@type':'WebSite','name':'TwoStrangerBD',
                  'alternateName':['Two Stranger BD','Twostranger'],'url':url(slug)}
    return f'''<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(page['title'])}</title>
<meta name="description" content="{escape(page['desc'])}">
<meta name="robots" content="index,follow">
<link rel="canonical" href="{url(slug)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="TwoStrangerBD">
<meta property="og:title" content="{escape(page['title'])}">
<meta property="og:description" content="{escape(page['desc'])}">
<meta property="og:url" content="{url(slug)}">
<meta property="og:image" content="{SITE}/og-stranger-bn.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/twostrangerbd-seo.css">
<script type="application/ld+json">{json.dumps(schema,ensure_ascii=False)}</script>
</head><body>
<header><a class="brand" href="/"><img src="/logo.svg" width="136" height="40" alt="Stranger"><span>TwoStrangerBD</span></a><a class="cta" href="/app">Start chat ↗</a></header>
<main><div class="eyebrow">TWOSTRANGERBD · 18+</div><h1>{escape(page['heading'])}</h1>
<p class="intro">{escape(page['desc'])}</p><a class="cta" href="/app">Open chat app</a>
<div class="sections">{sections}</div>
<nav aria-label="Explore TwoStrangerBD guides"><h2>Explore the guides</h2><div class="links">{nav}</div></nav></main>
<footer><a href="https://stranger.parafree.app/privacy">Privacy</a> · <a href="https://stranger.parafree.app/safety">Safety</a> · <a href="https://stranger.parafree.app/terms">Terms</a></footer>
</body></html>'''

for page in PAGES:
    (OUT / ((page['slug'] or 'index') + '.html')).write_text(render_home(page, PAGES) if not page['slug'] else render(page), encoding='utf8')
entries = ''.join('  <url><loc>' + url(p['slug']) + '</loc></url>\n' for p in PAGES)
(OUT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + entries + '</urlset>\n', encoding='utf8')
(OUT/'sitemap-index.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>' + SITE + '/sitemap.xml</loc></sitemap></sitemapindex>\n', encoding='utf8')
(OUT/'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ' + SITE + '/sitemap-index.xml\n', encoding='utf8')
