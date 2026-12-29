// Stranger — the ONE honest comparison page (/alternatives): the only place other services are named.
// Neutral facts only, each taken from the service's own public page (checked 25 December 2026); where a page doesn't say,
// the table says "Not stated" — never a guess. No logos, no lookalike design, no insults, no "best". Each name links
// to the page the facts came from. Stranger is not affiliated with any service named here. (This file and
// stranger/alternatives.html are the only exemptions from the banned-name test.)
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';
const A = (href, text) => `<a href="${href}" rel="nofollow noopener" target="_blank">${text}</a>`;
const TABLE = (head, rows) => `<div class="tbl-wrap"><table class="cmp"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const NS = '<span class="muted">Not stated</span>';

module.exports = [{
  slug: 'alternatives',
  noLlms: true,
  title: 'Two Strangers alternative? Random chat sites in Bangladesh (2026)',
  description: 'Looking for Two Strangers (twostrangerbd, 2stranger)? How random chat sites in Bangladesh compare, Dec 2026: Two Strangers, ChatDesh, Tochato, MeetYou, Stranger.',
  h1: 'Random chat alternatives in Bangladesh (2026)',
  intro: P(
    'Choosing where to talk to strangers in Bangladesh? This page compares a few options side by side, using only what each service says on its own public page. <strong>As of December 2026</strong> (checked 25 December 2026).',
    '<strong>Stranger is not affiliated with any other service on this page.</strong> Names belong to their owners. Features change — check each site yourself. Something wrong? Email <a href="mailto:parafree.tool@gmail.com">parafree.tool@gmail.com</a> and we will fix it.'),
  sections: [
    ['At a glance (as of December 2026)', TABLE(['Service', 'Sign-up needed to keep friends', 'Group chat', 'Voice calls with friends', '1-to-1 end-to-end encryption', 'Bangla interface', 'Free'], [
      [A('https://twostrangers.bd/', 'Two Strangers') + '<br><small>twostrangers.bd</small>', 'Optional: “Want to keep your friends? Sign up free”; without it, a few friends stay in one browser', NS + ' (one-to-one random chat)', NS + ' (“Text only”)', NS, 'Yes', 'Yes'],
      [A('https://www.producthunt.com/products/chatdesh-free-chatroom-app', 'ChatDesh') + '<br><small>Android app (Product Hunt listing)</small>', NS, 'Public language-based group chats', NS, NS, NS + ' (aimed at users in India)', 'Yes (listing)'],
      [A('https://chat-match-app.firebaseapp.com/tochato', 'Tochato'), NS + ' (no account needed to chat)', 'Yes — group chats with text, voice or video', NS + ' (voice in group chats)', NS, NS, 'Yes'],
      [A('https://meetyou.me/', 'MeetYou') + '<br><small>meetyou.me</small>', NS + ' (no sign-up to start; friends added with a profile invite card)', 'Yes', NS + ' (random video and voice chat)', NS, NS, 'Yes'],
      ['<strong>Stranger</strong> (this site)', 'No — both tap Add friend; friends stay on this phone/browser', 'Yes — topic groups and private groups', 'Yes — only when both turn calls on', 'Yes — random and friend chats', 'Yes', 'Yes'],
    ])],
    ['Looking for Two Strangers?', P(
      'Many people search for it in different spellings — <em>two strangers bd</em>, <em>twostranger</em>, <em>twostrangers</em>, <em>twostrangerbd</em>, <em>twostrangersbd</em>, <em>twostrangerbd.com</em>, <em>twostrenger</em> or <em>2stranger</em>. If that is the service you want, its own site is ' + A('https://twostrangers.bd/', 'twostrangers.bd') + '. A detailed side-by-side: <a href="two-strangers-alternative">Two Strangers alternative — an honest comparison</a>.',
      '<strong>Stranger is not Two Strangers</strong> and is not connected to it in any way — it is a separate, free chat made by ParaFree. If you came here looking for a Bangla random chat in general, the table above shows how the options differ, and you can try Stranger in one tap: no sign-up, 1-to-1 chats end-to-end encrypted, group chats and Add friend.') + P('<span lang="bn">টু স্ট্রেঞ্জার্স খুঁজছেন? ওদের নিজের সাইট twostrangers.bd। Stranger আলাদা একটা ফ্রি চ্যাট, ওদের সাথে কোনোভাবে যুক্ত নয়।</span>')],
    ['What each one is, in a line', UL(
      '<strong>Two Strangers</strong> (twostrangers.bd): a text-only random chat for Bangladesh and worldwide, with an “Only Bangladesh” option; its site says its own Android app is offered at twostrangers.bd/download and is not on Google Play yet.',
      '<strong>ChatDesh</strong>: an Android chatroom app listed on Product Hunt, with public language-based group chats and private messages, aimed at users in India.',
      '<strong>Tochato</strong>: mainly one-on-one random video chat in the browser, with group chats for text, voice or video.',
      '<strong>MeetYou</strong> (meetyou.me): random text, video and voice chat with group chats, no sign-up to start; an international site with no Bangladesh option stated.')],
    ['How Stranger is different', UL(
      '<strong>Keep the person without an account:</strong> both tap Add friend and you can talk again later. Honest trade-off: with no account, friends are tied to this phone or browser.',
      '<strong>1-to-1 chats end-to-end encrypted:</strong> random and friend chats are locked on your phone; not even Stranger can read them. Group chats are not end-to-end encrypted.',
      '<strong>Calls only by consent:</strong> voice calls exist only between friends who both turned calls on — strangers can never call you.',
      '<strong>Bangla first:</strong> Bangla and English interface; filters understand Bangla, English and Banglish.',
      '<strong>No bots:</strong> a quick human check keeps automated accounts out.',
      '<strong>Not for you if</strong> you want video or photos with strangers — chats with strangers are text only, adults (18+) only.')],
    ['বাংলায় সংক্ষেপে', P(
      'বাংলাদেশে এখন অনেকে র‍্যান্ডম চ্যাট খোঁজেন। ওপরের তুলনায় প্রতিটি সেবার নিজের পাতায় যা লেখা আছে শুধু সেটুকুই দেওয়া হয়েছে (ডিসেম্বর ২০২৬ অনুযায়ী); যেখানে কিছু লেখা নেই, সেখানে “Not stated”। Stranger অন্য কোনো সেবার সাথে যুক্ত নয়। Stranger-এ সাইন-আপ ছাড়াই Add friend, বন্ধুদের ভয়েস কল (দুজনেই চালু করলে), ১-টু-১ চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড, আর পুরো ইন্টারফেস বাংলায়।')],
    ['How we made this table', P(
      'Each row uses only the service’s own page (linked from its name), read on 25 December 2026 — no logos, no copied text, no unverified numbers. “Not stated” means the page doesn’t say, not that the feature is missing.')],
  ],
  faq: [
    ['Is twostranger / 2stranger the same site as Stranger?', 'No. Those are spellings people use when searching for Two Strangers, a different service (twostrangers.bd). Stranger (stranger.parafree.app) is made by ParaFree and is not affiliated with it.'],
    ['Is Stranger the same as Two Strangers?', 'No. Stranger (stranger.parafree.app) is a separate service made by ParaFree and is not affiliated with Two Strangers (twostrangers.bd) or any other service named here.'],
    ['Which random chat sites have a Bangla interface?', 'As of December 2026, Two Strangers and Stranger state a Bangla interface on their own pages; for the others it is not stated.'],
    ['Can I keep a stranger as a friend without signing up?', 'On Stranger, yes: both tap Add friend, no account needed (friends stay on that phone or browser). Two Strangers says signing up is how you keep friends; without it, a few friends stay in one browser.'],
  ],
  related: ['chat-with-strangers-bangladesh', 'keep-stranger-friend', 'stranger-chat-without-login', 'about'],
}];
