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
      'Group chats by topic (Everyone, Bangladesh, Study, Tech, Music, Movies, Gaming, Random) with the last 24 hours visible to newcomers.',
      'Private groups of up to 20 members, invited from the app (friends or people met today); deleted after 30 days without messages.',
      'Friends when both people agree; friend chats are stored only on the user’s device.',
      'Notifications in a 🔔 bell; optional push alerts for friend messages (the push carries no content).')],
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
  related: ['stranger-bd', 'stranger-chat-bd', 'bangladeshi-chat-site', 'anonymous-chat-bangladesh'],
}];
