// Stranger — /changelog: what changed, newest first, in plain words. Add an entry with every release that users notice
// (the page's date and sitemap lastmod follow the newest entry). Facts only.
'use strict';
const RELEASES = [
  ['2026-12-26', 'Anonymous links, two new groups, new guides', [
    '<strong>My anonymous link</strong> (Me tab): share a link in your story or status. Adults who open it can ask to chat with you without showing who they are; you accept or say no. Off until you switch it on.',
    'A share picture for Instagram and Facebook stories and WhatsApp status, drawn on your own device.',
    'New public group chats: <a href="chat/cricket">Cricket</a> and <a href="chat/late-night">Late Night</a>.',
    'New pages: a <a href="how-to-talk-to-strangers-online-safely">safety guide</a>, pages for <a href="chat-with-strangers-india">India</a>, <a href="chat-with-strangers-pakistan">Pakistan</a> and <a href="chat-with-bangladeshi-abroad">Bangladeshis abroad</a>, and this changelog.']],
  ['2026-12-25', 'Encryption, voice calls between friends, no bots', [
    'One-to-one chats (random and friends) are end-to-end encrypted. Group chats are not, and the app says so inside each group.',
    'Voice calls between friends, only when both people switch them on. Quiet hours turn a call into a missed call.',
    'A human check before the first chat keeps automated visitors out.',
    'Phone numbers, links, emails and social handles are stopped before they can be sent to a stranger, with a short pause after three tries.',
    'Notifications say who wrote or called, never what was written.',
    'Safety tips while you wait for a match; clearer privacy, terms and safety pages in Bangla and English.',
    'Fixed: when many people searched at the same second, one person could be matched twice.']],
  ['2026-12-24', 'Mask IDs, private groups, steadier connections', [
    'Mask IDs such as SilentTiger#4821 with built-in avatars, and adding a friend by Mask ID.',
    'Private groups of up to 20 people with invites, an owner and a member list.',
    'Group chats show the last 24 hours of messages.',
    'A chat survives a locked phone or a short loss of signal instead of ending.',
    'A list of your chats, a Me tab, emoji reactions, replies and a layout for computers.',
    'Fixed: the app could hang on “Connecting…” when it was open in a second tab.']],
  ['2026-12-23', 'Stranger launches', [
    'Free text chat for adults: random one-to-one chats, topic group chats and friends, in Bangla and English, with no account.']],
];
const day = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
module.exports = [{
  slug: 'changelog', updated: RELEASES[0][0], releases: RELEASES,
  title: 'Changelog — what is new in Stranger, by date',
  description: 'What changed in Stranger, newest first: anonymous links, new group chats, end-to-end encryption, voice calls between friends, Mask IDs, fixes and launch.',
  h1: 'What’s new in Stranger',
  intro: `<p>Every release that you can notice, newest first. <strong>Latest update: ${day(RELEASES[0][0])}.</strong> Stranger is a free, text-only chat for adults, made by ParaFree and launched on 23 December 2026.</p>`,
  sections: [...RELEASES.map(([d, h, items]) => [`${day(d)}: ${h}`, `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>`]),
    ['Found a problem, or missing something?', '<p>Write to <a href="mailto:parafree.tool@gmail.com">parafree.tool@gmail.com</a>. Please describe what you did and which phone or browser you use. For a person who breaks the rules, the Report button inside the chat is faster.</p>']],
  faq: [
    ['When was Stranger last updated?', `${day(RELEASES[0][0])}: ${RELEASES[0][1].toLowerCase()}.`],
    ['Do I have to update the app myself?', 'No. Stranger is a website, so a new version is used the next time you open it.'],
    ['When did Stranger launch?', '23 December 2026.'],
  ],
  related: ['about', 'how-to-talk-to-strangers-online-safely', 'chat-rooms-without-registration', 'anonymous-chat-no-signup'],
}];
