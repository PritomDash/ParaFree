// Stranger — the one dedicated comparison page for people searching for Two Strangers (/two-strangers-alternative).
// Same rules as /alternatives (the only other page allowed to name another service): neutral facts taken only from that
// service's own public page (checked 25 December 2026, as on /alternatives), "Not stated" where it doesn't say, no
// prices / limits / numbers about them, no logos or lookalike design, no "best", and a clear "not affiliated" line at the
// top. Their own site is linked so anyone who wanted it gets there. (Exempt from the banned-name test with /alternatives.)
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';
const A = (href, text) => `<a href="${href}" rel="nofollow noopener" target="_blank">${text}</a>`;
const TABLE = (head, rows) => `<div class="tbl-wrap"><table class="cmp"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const NS = '<span class="muted">Not stated</span>';
const THEIRS = A('https://twostrangers.bd/', 'twostrangers.bd');

module.exports = [{
  slug: 'two-strangers-alternative', updated: '2026-12-29', noLlms: true,
  title: 'Two Strangers alternative — Stranger vs Two Strangers (honest)',
  description: 'Searching twostrangerbd, two strangers bd or 2stranger? Their site is twostrangers.bd. Stranger is a separate free Bangla chat — an honest side-by-side.',
  h1: 'Two Strangers alternative — an honest comparison',
  intro: P(
    'If you searched for <strong>Two Strangers</strong> — or typed it as <em>twostrangerbd</em>, <em>twostrangersbd</em>, <em>twostranger</em>, <em>two stranger</em>, <em>twostrangerbd.com</em>, <em>twostrenger</em> or <em>2stranger</em> — the service you are looking for is at ' + THEIRS + '.',
    '<strong>This page is not Two Strangers and is not connected to it.</strong> It belongs to <strong>Stranger</strong> (stranger.parafree.app), a different free chat for Bangladesh made by ParaFree. If you want to know how the two compare — or you are simply looking for a Bangla random chat — read on. Names belong to their owners; something wrong here? Email <a href="mailto:parafree.tool@gmail.com">parafree.tool@gmail.com</a> and we will fix it.'),
  sections: [
    ['Side by side (as of December 2026)', TABLE(['', 'Two Strangers', 'Stranger (this site)'], [
      ['Website', THEIRS, 'stranger.parafree.app'],
      ['Random 1-to-1 text chat', 'Yes', 'Yes'],
      ['“Only Bangladesh” option', 'Yes', 'Yes (the default for direct visitors) + Worldwide'],
      ['Bangla interface', 'Yes', 'Yes (Bangla and English)'],
      ['Keep a person you met', 'Sign up free to keep friends; without it, a few friends stay in one browser (their page)', 'Both tap Add friend — no account; friends stay on this phone/browser'],
      ['Group chats', NS + ' (one-to-one random chat)', 'Topic groups + private groups (up to 20)'],
      ['Voice calls with friends', NS + ' (“Text only”)', 'Yes — only when both turn calls on'],
      ['1-to-1 end-to-end encryption', NS, 'Yes — random and friend chats'],
      ['Anonymous chat link for your bio', NS, 'Yes — Guess Me (guessme.parafree.app)'],
      ['Games', NS, 'Yes, in groups — points only'],
      ['App', 'Android app from their own site (not on Google Play yet, their page says)', 'Web app; add to home screen (no store)'],
      ['Free', 'Yes', 'Yes'],
    ])],
    ['How we made this table', P('The Two Strangers column uses only what its own public page says (read 25 December 2026). “Not stated” means the page doesn’t say — not that the feature is missing. Features change; check ' + THEIRS + ' yourself. We don’t use their logo, design or text, and we don’t comment on their numbers or limits.')],
    ['Why someone might try Stranger too', UL(
      '<strong>Keep the person without an account.</strong> After a good chat, both tap Add friend and talk again later — no sign-up. (Honest trade-off: friends are tied to this phone or browser.)',
      '<strong>1-to-1 chats end-to-end encrypted.</strong> Random and friend chats are locked on your phone — not even Stranger can read them. Group chats are not end-to-end encrypted.',
      '<strong>Group chats and games.</strong> Bangladesh, Study, Cricket, Music, Late Night and more, plus private groups where you can play Ludo, Call Bridge or “কী আঁকলাম” for points.',
      '<strong>Calls only by consent.</strong> Voice calls exist only between friends who both turned calls on; strangers can never call you.',
      '<strong>Guess Me.</strong> Your own anonymous chat link for your Facebook or Instagram bio — friends message you without their name.',
      '<strong>Not for you if</strong> you want video, photos or a single account across devices — Stranger is text only, adults only, with no accounts.')],
    ['বাংলায়: টু স্ট্রেঞ্জার্স খুঁজছেন?', P(
      'অনেকে খোঁজেন <em>টু স্ট্রেঞ্জার্স</em>, <em>two stranger bd</em>, <em>twostrangerbd</em> বা <em>2stranger</em> লিখে। ওদের নিজের সাইট ' + THEIRS + '। <strong>এই সাইটটা টু স্ট্রেঞ্জার্স নয়, ওদের সাথে কোনোভাবে যুক্তও নয়।</strong>',
      'এটা <strong>Stranger</strong> — ParaFree-র বানানো আলাদা একটা ফ্রি বাংলা চ্যাট। এখানে অ্যাকাউন্ট ছাড়াই Add friend করা যায়, ১-টু-১ চ্যাট এন্ড-টু-এন্ড এনক্রিপ্টেড, গ্রুপ চ্যাট আর গ্রুপে গেম আছে, আর আছে Guess Me — নিজের বেনামি চ্যাট লিংক। দুটোই চাইলে ব্যবহার করতে পারেন; কোনটা ভালো লাগে, নিজে দেখে নিন।')],
    ['Try Stranger in one tap', P('No sign-up and no app store: tap Start chatting, confirm you are 18+, keep “Only Bangladesh”. If it isn’t for you, no harm done — there is nothing to delete. More options side by side: <a href="alternatives">random chat alternatives in Bangladesh</a>.')],
    ['Safety, the same everywhere', P('Whatever chat you use: don’t share your phone number, area, school or workplace with someone you just met; never share an OTP or mobile-wallet number; and meet anyone from online only in a busy public place, telling someone first. On Stranger, contact details can’t be sent to strangers, abuse is filtered in Bangla, English and Banglish, and Block and Report are one tap away.')],
  ],
  faq: [
    ['Is this the Two Strangers website?', 'No. Two Strangers is at twostrangers.bd. This site is Stranger (stranger.parafree.app), a separate service made by ParaFree and not affiliated with Two Strangers.'],
    ['twostrangerbd / 2stranger লিখে খুঁজলাম — এটা কি সেই সাইট?', 'না। টু স্ট্রেঞ্জার্সের নিজের সাইট twostrangers.bd। এটা Stranger, আলাদা একটা ফ্রি চ্যাট, ওদের সাথে যুক্ত নয়।'],
    ['What is the difference between Stranger and Two Strangers?', 'Both offer free random text chat with an Only Bangladesh option and a Bangla interface. Stranger also has Add friend without an account, end-to-end encrypted 1-to-1 chats, group chats with games, friend voice calls by consent and the Guess Me anonymous link.'],
    ['Can I use both?', 'Yes. They are independent services; using one doesn’t affect the other.'],
  ],
  related: ['alternatives', 'chat-with-strangers-bangladesh', 'keep-stranger-friend', 'stranger-chat-bd'],
}];
