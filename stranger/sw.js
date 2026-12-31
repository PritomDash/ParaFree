// Stranger service worker: the app shell works offline-first (fast on 3G), and friend-message pushes show only
// "New message" — the push carries no content at all, so the notification can't say who or what.
// The app shell only — never API answers or WebSockets (sockets don't go through fetch at all).
const VERSION = 'stranger-v6';   // replaced per deploy with the commit (api/stranger-sw.js)
const SHELL = ['./', 'app', 'assets/stranger.css', 'js/app.js', 'js/call.js', 'js/story.js', 'js/amsg.js', 'js/contact-filter.js', 'js/tips.js', 'js/e2e.js', 'js/filters.js', 'js/i18n.js', 'js/account.js', 'js/vault.js', 'js/nicks.js', 'js/store.js', 'js/stickers.js', 'js/icebreakers.js', 'js/games.js', 'js/install.js', 'js/linkchat-ui.js', 'js/guessme-ui.js', 'js/lcstore.js', 'js/confess-core.js', 'icons/icon.svg', 'icons/icon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((p) => new URL(p, self.registration.scope).toString()))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'pf-nicks').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/ws/')) return;   // never cache API answers
  if (e.request.mode === 'navigate') {   // pages: network first, cached copy when offline
    e.respondWith(fetch(e.request).then((r) => { if (/\/m\//.test(u.pathname)) return r; const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match(new URL('./', self.registration.scope).toString()))));
    return;
  }
  // code and styles: network first (a new version is used at once after a deploy), the cached copy only when offline;
  // images: cache first
  const fresh = /\.(js|css|webmanifest)$/.test(u.pathname);
  const save = (r) => { if (r.ok && /\.(css|js|svg|png|jpg|webmanifest)$/.test(u.pathname)) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return r; };
  e.respondWith(fresh ? fetch(e.request).then(save).catch(() => caches.match(e.request))
    : caches.match(e.request).then((hit) => hit || fetch(e.request).then(save)));
});
// ── push: Messenger-style notifications. The push is encrypted (RFC 8291) and says only what happened and who
// ({ k, n: Mask name, f: friend, c: call }); never message text — friend chats are end-to-end encrypted. ──
const bnNum = (x) => String(x).replace(/[0-9]/g, (c) => '০১২৩৪৫৬৭৮৯'[c]);
const NOTE = {
  msg: (d) => ({ title: d.n ? 'New message from ' + d.n : 'New message', body: d.n ? d.n + '-এর নতুন মেসেজ' : 'নতুন মেসেজ', tag: 'msg-' + (d.f || ''), open: d.f ? 'app#friend=' + d.f : 'app' }),
  req: (d) => ({ title: (d.n || 'Someone') + ' wants to be friends', body: (d.n || 'কেউ') + ' বন্ধু হতে চান', tag: 'req-' + (d.f || ''), open: 'app#friends' }),
  // groups: name only, never message text. "আড্ডা: ৫টা নতুন মেসেজ 💬" (batched, at most 1 per group per 2 h)
  group: (d) => ({ title: (d.n || 'গ্রুপ') + ': ' + (d.c ? bnNum(d.c) + 'টা ' : '') + 'নতুন মেসেজ 💬', body: (d.c ? d.c + ' new message' + (d.c === '1' ? '' : 's') : 'New messages') + ' in ' + (d.n || 'your group'), tag: 'group-' + (d.f || ''), open: d.f ? 'app#group=' + d.f : 'app' }),
  gmention: (d) => ({ title: (d.c || 'কেউ') + ' তোমাকে মেনশন করেছে · ' + (d.n || 'গ্রুপ'), body: (d.c || 'Someone') + ' mentioned you in ' + (d.n || 'your group'), tag: 'gm-' + (d.f || ''), open: d.f ? 'app#group=' + d.f : 'app' }),
  greply: (d) => ({ title: (d.c || 'কেউ') + ' তোমার মেসেজের রিপ্লাই দিয়েছে · ' + (d.n || 'গ্রুপ'), body: (d.c || 'Someone') + ' replied to you in ' + (d.n || 'your group'), tag: 'gm-' + (d.f || ''), open: d.f ? 'app#group=' + d.f : 'app' }),
  greengage: (d) => ({ title: 'তোমার গ্রুপে কথা চলছে 👀', body: (d.n || 'Your group') + ' is talking — come say hi', tag: 'group-' + (d.f || ''), open: d.f ? 'app#group=' + d.f : 'app' }),
  knock: () => ({ title: '👀 Guess Me · Someone wants to chat with you anonymously', body: 'তোমার Guess Me link থেকে কেউ live chat করতে চায় — এখনই খোলো', tag: 'knock', open: 'app#notifications' }),
  // 🔗 a new message in a saved link chat: who (their Mask, or the anonymous alias) — never the text; opens that chat
  knock_ok: (d) => ({ title: '✅ ' + (d.n || 'ও') + ' তোমার chat request accept করেছে 💬', body: 'Guess Me · They accepted your chat request — tap to open the chat', tag: 'knock_ok-' + (d.f || ''), open: d.f ? 'app#lchat=' + d.f : 'app#inbox', requireInteraction: true }),
  lmsg: (d) => ({ title: '👀 ' + (d.n || 'বেনামি') + ' · নতুন message', body: 'Guess Me · New message in your anonymous chat', tag: 'lmsg-' + (d.f || ''), open: d.f ? 'app#lchat=' + d.f : 'app#inbox' }),
  // 💌 a message left at my link / a reply to a message I left — never the text
  amsg: () => ({ title: '👀 Guess Me · You got a new anonymous message 💌', body: 'তোমার Guess Me link-এ নতুন anonymous message এসেছে 💌', tag: 'amsg', open: 'app#messages' }),
  // Part 5C: the one opt-in reminder for someone who messaged a Guess Me link
  // 🔔 the owner's own "test notification" button: proof that requests will reach this phone
  gmtest: () => ({ title: '🔔 Guess Me · Test notification ✅', body: 'Notification কাজ করছে — কেউ live chat চাইলে বা message দিলে এভাবেই জানবে', tag: 'gmtest', open: 'app' }),
  gmnudge: () => ({ title: '👀 Want to know what your friends think of you?', body: 'নিজের Guess Me link বানাও — বন্ধুরা তোমাকে anonymous message করবে', tag: 'gmnudge', open: 'app#own' }),
  reply: () => ({ title: 'They replied to your message 💬', body: 'তোমার বেনামি মেসেজের উত্তর এসেছে — চ্যাট করতে ট্যাপ করো', tag: 'reply', open: 'app#notifications' }),
  call_ask: (d) => ({ title: (d.n || 'A friend') + ' wants to turn on calls 📞', body: 'কল চালু করার অনুরোধ', tag: 'ask-' + (d.f || ''), open: d.f ? 'app#friend=' + d.f : 'app' }),
  missed: (d) => ({ title: 'Missed call' + (d.n ? ' from ' + d.n : ''), body: 'মিসড কল', tag: 'call-' + (d.c || d.f || ''), open: d.f ? 'app#friend=' + d.f : 'app' }),
  call: (d) => ({ title: '📞 ' + (d.n || 'A friend') + ' is calling…', body: 'Tap to answer · ধরতে ট্যাপ করুন', tag: 'call-' + (d.c || ''), open: 'app#call=' + (d.c || '') + '&from=' + (d.f || ''),
    requireInteraction: true, vibrate: [500, 300, 500, 300, 500], actions: [{ action: 'answer', title: 'Answer' }, { action: 'decline', title: 'Decline' }] }),
};
// ✏️ my private nickname for the sender (pages keep a copy in Cache Storage 'pf-nicks'): "Rafi 😄 · বেনামি ময়ূর"
const NICK_KEY = { msg: 'p', req: 'p', call: 'p', call_ask: 'p', missed: 'p', lmsg: 'lc' };
async function withNick(d) {
  try {
    const pre = NICK_KEY[d.k]; if (!pre || !d.f) return d;
    const r = await (await caches.open('pf-nicks')).match('/__nicks'); if (!r) return d;
    const nick = (await r.json())[pre + ':' + d.f];
    return nick ? { ...d, n: d.n ? nick + ' · ' + d.n : nick } : d;
  } catch (_) { return d; }
}
self.addEventListener('push', (e) => {
  let d = null;
  try { d = e.data ? e.data.json() : null; } catch (_) {}
  const icon = new URL((self.location && /^guessme\./.test(self.location.hostname)) ? 'icons/gm-192.png' : 'icons/icon-192.png', self.registration.scope).toString();
  const make = d && NOTE[d.k];
  if (!make) return e.waitUntil(self.registration.showNotification('Stranger', { body: 'Something new for you · আপনার জন্য নতুন কিছু', icon, tag: 'stranger-new', renotify: true, data: { open: 'app#notifications' } }));
  e.waitUntil(withNick(d).then((d) => { const n = make(d); return self.registration.showNotification(n.title, { body: n.body, icon, badge: icon, tag: n.tag, renotify: true, requireInteraction: !!n.requireInteraction,
    silent: d.s === '1', vibrate: d.s === '1' ? undefined : (n.vibrate || [200]), actions: n.actions || [], data: { open: n.open, kind: d.k, at: Date.now() } }); }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  if (e.action === 'decline') return;   // the call just rings out on the caller's side (shown as missed)
  const d = e.notification.data || {};
  let open = d.open || 'app#notifications';
  if (d.kind === 'call' && Date.now() - (d.at || 0) > 30000) open = open.replace(/^app#call=[^&]*&from=/, 'app#missed=');   // no longer ringing → "Missed call"
  const url = new URL(open, self.registration.scope).toString();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) { c.postMessage({ t: 'open', url }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});

