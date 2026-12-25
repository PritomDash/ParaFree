// Stranger — the ONE honest alternatives page (SEO §8): the only place other services are named.
// Neutral, verifiable facts only (format, sign-up, cost, status), sourced from each service's own listing or major news
// coverage, with the date checked. No logos, no lookalike design, no unverifiable negative claims. Stranger is not
// affiliated with any service named here. (This file and stranger/alternatives.html are the only exemptions from the
// banned-name test.)
'use strict';
const P = (...a) => a.map((x) => `<p>${x}</p>`).join('\n');
const UL = (...a) => '<ul>' + a.map((x) => `<li>${x}</li>`).join('') + '</ul>';
const TABLE = (head, rows) => `<div class="tbl-wrap"><table class="cmp"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;

module.exports = [{
  slug: 'alternatives',
  noLlms: true,
  title: 'Two Strangers Alternative — Stranger Chat Sites Compared',
  description: 'Looking for a Two Strangers alternative in Bangladesh? How free stranger chat sites compare: text or video, sign-up, cost. Stranger is not affiliated with any of them.',
  h1: 'Free stranger chat sites: how they compare',
  intro: P(
    'Many people in Bangladesh search for <strong>Two Strangers</strong>, <strong>Omegle-style</strong> sites or <strong>Chatib-style</strong> chat rooms when they want to talk with someone new. This page compares a few of them using facts we could check — text or video, sign-up, cost — and explains how Stranger is different.',
    '<strong>Stranger is not affiliated with, endorsed by or connected to any of the services named on this page.</strong> Names belong to their owners. Details change — always check a service’s own site or store listing before you use it. Facts below were checked in December 2026.'),
  sections: [
    ['At a glance', TABLE(['Service', 'Format', 'Sign-up', 'Cost', 'Notes (from its own listing or news)'], [
      ['<strong>Stranger</strong> (this site)', 'Text chats (own stickers, emoji reactions); voice calls only between friends who both allow them', 'None — a Mask ID on your device', 'Free', '18+. Bangla + English. “Only Bangladesh” option. Links and contact details blocked. Random chats not stored.'],
      ['Two Strangers BD: Random Chat (Android app)', 'Text, photos and voice messages (per its Google Play listing)', 'None needed to start; optional Google profile for friends/sync (per listing)', 'Free (per listing)', 'The Play listing shows a minimum age of 13. Several unrelated websites also use the “Two Strangers” name.'],
      ['Omegle', 'Video and text', 'None', 'Was free', 'Closed in November 2023, as announced by its founder and reported by major news outlets.'],
      ['Chatib-style chat-room sites', 'Text chat rooms by topic or location', 'Varies (sources disagree; check the site)', 'Usually free', 'Public topic chats and private messages; some allow photos.'],
    ])],
    ['“Two Strangers” is more than one service', P(
      'The name “Two Strangers” is used by several unrelated websites and apps, each with its own rules — some are text-only, some allow photos. If you are looking for one of them, make sure you are on the one you mean. If what you want is simply a free, text-only stranger chat for Bangladesh, Stranger is one option; it is a separate service made by <a href="https://parafree.app/">ParaFree</a>.')],
    ['Why someone might choose Stranger', UL(
      '<strong>Bangla first:</strong> the interface is in Bangla and English, and abuse filters understand Bangla, English and Banglish.',
      '<strong>Text only, by design:</strong> no photos or video, so nobody can send you unwanted images, and it works on slow mobile data.',
      '<strong>Adults only:</strong> 18+ with rules you accept before chatting.',
      '<strong>Contact details stay private:</strong> phone numbers, links, emails and social handles are blocked in messages.',
      '<strong>No account:</strong> no email or phone number — a Mask ID like SilentTiger#4821.',
      '<strong>Little stored:</strong> random chats aren’t stored on the server; group messages are deleted after 24 hours; friend chats stay on your device.')],
    ['Why someone might choose something else', P('If you want photos or video, voice calls with strangers, or you are under 18, Stranger is not for you — chats with strangers are text only, and it is adults only.')],
    ['বাংলায় সংক্ষেপে', P(
      'অনেকে “Two Strangers” বা এমন নামের চ্যাট খোঁজেন। মনে রাখবেন, এই নামে একাধিক আলাদা ওয়েবসাইট ও অ্যাপ আছে, আর Stranger তাদের কোনোটির সাথে যুক্ত নয়। আপনি যদি বাংলাদেশের মানুষের সাথে ফ্রি, শুধু-টেক্সট, সাইন-আপ ছাড়া চ্যাট চান — Stranger একটি বিকল্প: বাংলা ইন্টারফেস, “শুধু বাংলাদেশ” অপশন, মেসেজে ফোন নম্বর ও লিংক ব্লক, শুধু ১৮+।')],
    ['How we wrote this page', P(
      'We only list facts that a service states about itself (its website or app-store listing) or that were widely reported in the news, and we say where information is unclear. We don’t use other services’ logos or designs. If something here is out of date, email <a href="mailto:parafree.tool@gmail.com">parafree.tool@gmail.com</a> and we will correct it.')],
  ],
  faq: [
    ['Is Stranger the same as Two Strangers?', 'No. Stranger (stranger.parafree.app) is a separate service made by ParaFree and is not affiliated with any service called Two Strangers.'],
    ['Is there a free Two Strangers alternative for Bangladesh?', 'Stranger is one free, text-only option with a Bangla interface and an “Only Bangladesh” choice. Other services exist; compare them on their own sites.'],
    ['Is Omegle still available?', 'No. Omegle closed in November 2023.'],
    ['Does Stranger allow photos or video?', 'No. Stranger is text only, with its own stickers and emoji reactions.'],
  ],
  related: ['stranger-bd', 'stranger-chat-bd', 'about', 'chat-without-login'],
}];
