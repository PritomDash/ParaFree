// Stranger service worker: the app shell works offline-first (fast on 3G), and friend-message pushes show only
// "New message" — the push carries no content at all, so the notification can't say who or what.
// The app shell only — never API answers or WebSockets (sockets don't go through fetch at all).
const VERSION = 'stranger-v4';   // replaced per deploy with the commit (api/stranger-sw.js)
const SHELL = ['./', 'app', 'assets/stranger.css', 'js/app.js', 'js/call.js', 'js/contact-filter.js', 'js/tips.js', 'js/e2e.js', 'js/filters.js', 'js/i18n.js', 'js/store.js', 'js/stickers.js', 'js/icebreakers.js', 'icons/icon.svg', 'icons/icon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((p) => new URL(p, self.registration.scope).toString()))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/ws/')) return;   // never cache API answers
  if (e.request.mode === 'navigate') {   // pages: network first, cached copy when offline
    e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match(new URL('./', self.registration.scope).toString()))));
    return;
  }
  // code and styles: network first (a new version is used at once after a deploy), the cached copy only when offline;
  // images: cache first
  const fresh = /\.(js|css|webmanifest)$/.test(u.pathname);
  const save = (r) => { if (r.ok && /\.(css|js|svg|png|jpg|webmanifest)$/.test(u.pathname)) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return r; };
  e.respondWith(fresh ? fetch(e.request).then(save).catch(() => caches.match(e.request))
    : caches.match(e.request).then((hit) => hit || fetch(e.request).then(save)));
});
self.addEventListener('push', (e) => {
  let kind = null;
  try { kind = e.data ? e.data.json().k : null; } catch (_) {}   // an encrypted push carries only a kind, never a name or text
  const icon = new URL('icons/icon-192.png', self.registration.scope).toString();
  if (kind === 'call') return e.waitUntil(self.registration.showNotification('Stranger', { body: 'Incoming call · ইনকামিং কল', icon, tag: 'stranger-call', renotify: true, requireInteraction: true, vibrate: [400, 200, 400], data: { open: 'app' } }));
  e.waitUntil(self.registration.showNotification('Stranger', { body: 'Something new for you · আপনার জন্য নতুন কিছু', icon, tag: 'stranger-new', renotify: true }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow(new URL(e.notification.tag === 'stranger-call' ? 'app' : 'app#notifications', self.registration.scope).toString());
  }));
});
