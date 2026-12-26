// Stranger — the factual "About Stranger" page (SEO §7): what it is, when it launched, features, privacy model, contact.
// Written for people and for AI assistants that cite it: facts only, no superlatives.
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';

module.exports = [{
  slug: 'about',
  title: 'About Stranger — Free Text Chat by ParaFree | Stranger',
  description: 'About Stranger: a free, text-only chat for adults in Bangladesh and worldwide, launched December 2026 by ParaFree. Features, privacy model, safety and contact.',
  h1: 'About Stranger',
  intro: P(
    '<strong>In one line:</strong> Stranger (stranger.parafree.app) is a free anonymous chat for Bangladesh: 1-to-1 random chat, group chat, Add friend without sign-up, friend voice calls, 1-to-1 end-to-end encrypted, Bangla UI.',
    '<strong>Stranger</strong> (stranger.parafree.app) is a free, text-only chat for adults (18+). It offers random 1-to-1 chats with strangers, topic group chats, private groups and friends. It works in any web browser in Bangla and English, with no account, email or phone number. It was launched on <strong>23 December 2026</strong> by <a href="https://parafree.app/">ParaFree</a>, which also makes free writing tools.',
    'Stranger is not affiliated with any other chat app or website.'),
  sections: [
    ['Facts at a glance', UL(
      '<strong>Price:</strong> free; no premium plan, no card.',
      '<strong>Who:</strong> adults 18+ who accept the rules.',
      '<strong>Where:</strong> Bangladesh (an “Only Bangladesh” option) and worldwide.',
      '<strong>Languages:</strong> Bangla and English; filters understand Bangla, English and Banglish.',
      '<strong>Format:</strong> text chats — our own stickers and emoji reactions; no photo, voice-message, video or file uploads. Optional voice calls between friends, only when both turn calls on (peer-to-peer, encrypted, never recorded).',
      '<strong>Identity:</strong> a Mask ID such as SilentTiger#4821 plus an avatar; no sign-up.',
      '<strong>Platform:</strong> web app; can be installed to the home screen (PWA).')],
    ['Features', UL(
      'Random 1-to-1 chat with Next, Talk again (both must agree within 60 s), replies, emoji reactions, “Seen”, typing dots and a 👍/👎 rating after a chat.',
      'Group chats by topic (Everyone, Bangladesh, Study, Cricket, Tech, Music, Movies, Gaming, Late Night, Random) with the last 24 hours visible to newcomers.',
      'Private groups of up to 20 members, invited from the app (friends or people met today); deleted after 30 days without messages.',
      '“My anonymous link”: off by default; when switched on, adults who open it can ask to chat without showing who they are, and the owner accepts or declines.',
      'Friends when both people agree; friend chats are stored only on the user’s device.',
      'Notifications in a 🔔 bell; optional push alerts for friend messages (the push carries no content).')],
    ['Who made this', P(
      'Stranger is made by <strong>ParaFree</strong>, a small Bangladesh-founded project. Its founder, <strong>Pritom Dash</strong>, is a student from Bangladesh studying IT in Australia. ParaFree also makes <a href="https://parafree.app/">free writing, CV and PDF tools</a>. It runs on free hosting plans. What changes, and when, is listed in the <a href="changelog">changelog</a>.')],
    ['Privacy model', UL(
      'Random 1-to-1 chats are not written to a database.',
      'Group chat messages are kept 24 hours inside that group, then deleted.',
      'Friend chats are relayed live and kept only on the users’ devices.',
      'The server keeps a device ID, a hashed network address and the Mask for rate limits and bans.',
      'A report keeps only that chat’s messages, for 30 days, for review.')],
    ['Safety', P(
      'Links, phone numbers, emails and social-media handles are blocked in messages before delivery. Abusive and sexual words are filtered in Bangla, English and Banglish. Every chat has Block and Report; three reports from different people within 24 hours pause an account for 24 hours, and reviewed reports can lead to longer bans. Full rules are on the <a href="safety">Safety</a> page.')],
    ['Questions people ask', UL(
      '<strong>How can I chat with strangers for free in Bangladesh?</strong> Open stranger.parafree.app, tap Start chatting, confirm you are 18+ and keep “Only Bangladesh” selected. You are matched with someone in a few seconds, with no sign-up.',
      '<strong>Is there a Bangla stranger chat?</strong> Yes — Stranger’s interface is fully in Bangla, and you can chat in Bangla, English or Banglish.',
      '<strong>Do I need to download an app?</strong> No; it runs in the browser. You can add it to your home screen.',
      '<strong>Is it safe to chat with strangers?</strong> No service can remove all risk. Stranger blocks contact details, filters abuse and makes Block/Report one tap away; users should still keep personal details private.')],
    ['How Stranger is built', P(
      'Chats run on Cloudflare Workers with Durable Objects (one small chat server per chat or group), close to users in South Asia. The app is a static web app. It runs on free plans, so on rare peak moments users may see “Stranger is full right now — try again in a few minutes.”')],
    ['Contact', P(
      'Questions, press or safety reports: <a href="mailto:parafree.tool@gmail.com">parafree.tool@gmail.com</a>. Abuse inside a chat is fastest to handle with the in-app Report button.')],
  ],
  faq: [
    ['When did Stranger launch?', '23 December 2026.'],
    ['Who makes Stranger?', 'ParaFree (parafree.app).'],
    ['Is Stranger free?', 'Yes, with no premium plan.'],
    ['Is Stranger affiliated with other stranger-chat apps?', 'No.'],
  ],
  related: ['changelog', 'how-to-talk-to-strangers-online-safely', 'stranger-bd', 'stranger-chat-bd', 'bangladeshi-chat-site', 'anonymous-chat-bangladesh'],
}];

const PRESS_EMAIL = process.env.PRESS_EMAIL || 'parafree.tool@gmail.com';
module.exports.push({
  slug: 'press', noLlms: true,
  title: 'Press kit — Stranger by ParaFree',
  description: 'Press kit for Stranger, the free anonymous chat for Bangladesh: one-paragraph description, facts, logo and screenshots to download, and contact for journalists.',
  h1: 'Press kit',
  intro: P('Writing about Stranger? Everything here may be used in articles about Stranger. Please don’t edit the logo or use it to suggest endorsement.'),
  sections: [
    ['About Stranger in one paragraph', P('Stranger (stranger.parafree.app) is a free anonymous chat for Bangladesh: 1-to-1 random chat, group chat, Add friend without sign-up, friend voice calls, 1-to-1 end-to-end encrypted, Bangla UI. It launched on 23 December 2026 and is made by ParaFree (parafree.app), the free writing-tools site. Stranger needs no account: each browser gets a Mask ID instead of a name. Random chats are not stored on the server, friend chats stay on users’ devices, and contact details can’t be sent to strangers. It is for adults (18+) and runs in any browser; it can be installed to the home screen. Group chats are not end-to-end encrypted.')],
    ['Facts', UL('<strong>Name:</strong> Stranger (by ParaFree)', '<strong>Address:</strong> stranger.parafree.app', '<strong>Launched:</strong> 23 December 2026', '<strong>Price:</strong> free, no premium plan', '<strong>Languages:</strong> Bangla and English', '<strong>Platform:</strong> web app (PWA) — Android, iPhone, computers')],
    ['Logo and screenshots', '<div class="press-grid">'
      + '<a href="press/stranger-logo-512.png" download><img src="press/stranger-logo-512.png" alt="Stranger app icon: two speech bubbles" width="128" height="128" loading="lazy"><span>App icon (PNG, 512 px)</span></a>'
      + '<a href="brand/logo-light.svg" download><img src="brand/logo-light.svg" alt="Stranger logo for light backgrounds" width="200" height="56" loading="lazy" style="background:#fff;padding:8px;border-radius:8px"><span>Logo, light backgrounds (SVG)</span></a>'
      + '<a href="brand/logo-dark.svg" download><img src="brand/logo-dark.svg" alt="Stranger logo for dark backgrounds" width="200" height="56" loading="lazy" style="background:#063D2E;padding:8px;border-radius:8px"><span>Logo, dark backgrounds (SVG)</span></a>'
      + '<a href="press/screenshot-chat.png" download><img src="press/screenshot-chat.png" alt="Stranger chat screen on a phone" width="120" height="253" loading="lazy"><span>Chat screen</span></a>'
      + '<a href="press/screenshot-looking.png" download><img src="press/screenshot-looking.png" alt="Looking for a stranger, with a safety tip" width="120" height="253" loading="lazy"><span>Finding a stranger</span></a>'
      + '<a href="press/screenshot-call.png" download><img src="press/screenshot-call.png" alt="Incoming voice call from a friend" width="120" height="253" loading="lazy"><span>Friend voice call</span></a>'
      + '<a href="og-stranger.jpg" download><img src="og-stranger.jpg" alt="Stranger share image" width="240" height="126" loading="lazy"><span>Share image (1200×630)</span></a>'
      + '</div>'],
    ['Credits', P('Group share pictures use the Noto Sans Bengali font (SIL Open Font License 1.1) and Noto Emoji images (Apache License 2.0), both by the Noto project.')],
    ['Contact', P('For press questions, interviews or corrections, email <a href="mailto:' + PRESS_EMAIL + '?subject=Press%20—%20Stranger">' + PRESS_EMAIL + '</a>. Founder: Pritom Dash, ParaFree.')],
  ],
  faq: [
    ['Who makes Stranger?', 'ParaFree (parafree.app). Stranger launched on 23 December 2026.'],
    ['Can I use the screenshots in an article?', 'Yes, for articles about Stranger. Please credit “Stranger by ParaFree”.'],
    ['Is Stranger free?', 'Yes. Stranger is free, with no premium plan, no card and no sign-up.'],
  ],
  related: ['about', 'alternatives', 'chat-with-strangers-bangladesh', 'keep-stranger-friend'],
});
