// Stranger — the chat app. Loaded only after "Start chatting" (the home page itself ships no chat code).
// Text only: no images, voice, video or files anywhere — stickers are our own inline SVGs sent as ids.
// A messenger-style UI: grouped bubbles, tap for the time, reactions (hover on desktop, long-press on phones), reply
// (hover "Reply" on desktop, swipe right on phones), "Seen", typing dots, a ⋮ menu, Next pill, Talk again and ratings.
import { t, getLang, setLang } from './i18n.js';
import { STICKERS, stickerSvg } from './stickers.js';
import { icebreaker } from './icebreakers.js';
import { LS, deviceId, settings, blocks, met, friendChats, savedChats, deleteEverythingOnDevice } from './store.js';
import { AVATARS, COLORS, avatarSvg, isAvatar, isDancing, avatarLabel } from './avatars.js';

const PROTO = 1;
const REACTIONS = ['❤️', '😂', '😮', '😢', '👍', '🙏'];
const ROOMS = ['everyone', 'study', 'bangladesh', 'tech', 'music', 'movies', 'gaming', 'random'];
const DEVICE = deviceId();
// GA event names as shown in reports; old names still work (aliases → the new name)
const GA_ALIAS = { stranger_room_join: 'stranger_group_chat_join' };
const ga = (name, params = {}) => { try { if (window.gtag) window.gtag('event', GA_ALIAS[name] || name, params); } catch (_) {} };
const fine = () => window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// ── tiny DOM helpers (user text only ever goes in as textContent) ──
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'svg') el.innerHTML = v;   // only our own sticker / avatar SVG strings
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
const $ = (s, r = document) => r.querySelector(s);
function toast(msg, ms = 2600) {
  const el = h('div', { class: 'toast', role: 'status', text: msg });
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}
function modal(build) {
  return new Promise((resolve) => {
    const close = (v) => { bg.remove(); document.removeEventListener('keydown', esc); resolve(v); };
    const esc = (e) => { if (e.key === 'Escape') close(null); };
    const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' });
    const bg = h('div', { class: 'modal-bg', onclick: (e) => { if (e.target === bg) close(null); } }, box);
    build(box, close);
    document.body.append(bg);
    document.addEventListener('keydown', esc);
    const f = box.querySelector('input,button'); if (f) f.focus();
  });
}
const confirmBox = (title, body, yes, no) => modal((box, close) => box.append(h('h3', { text: title }), body ? h('p', { class: 'muted', text: body }) : null,
  h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: no, onclick: () => close(false) }), h('button', { class: 'btn btn-primary', text: yes, onclick: () => close(true) }))));

/** A small popover menu under a ⋮ button: items [{ label, icon, onclick, danger }] */
function popMenu(anchor, items) {
  document.querySelectorAll('.pop').forEach((p) => p.remove());
  const menu = h('div', { class: 'pop', role: 'menu' }, ...items.filter(Boolean).map((it) => h('button', { type: 'button', role: 'menuitem', class: it.danger ? 'danger' : null,
    onclick: () => { close(); it.onclick(); } }, h('span', { class: 'ic', text: it.icon || '' }), it.label)));
  const r = anchor.getBoundingClientRect();
  menu.style.top = Math.round(r.bottom + 6) + 'px';
  menu.style.right = Math.max(8, Math.round(window.innerWidth - r.right)) + 'px';
  const close = () => { menu.remove(); document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', esc); };
  const out = (e) => { if (!menu.contains(e.target) && e.target !== anchor) close(); };
  const esc = (e) => { if (e.key === 'Escape') { close(); anchor.focus(); } };
  setTimeout(() => { document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', esc); });
  document.body.append(menu);
  const first = menu.querySelector('button'); if (first) first.focus();
  return close;
}
const moreBtn = (items) => { const b = h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': t('more'), 'aria-haspopup': 'menu', text: '⋮' }); b.addEventListener('click', () => popMenu(b, items())); return b; };

/** A Mask avatar: one of our own SVG avatars (id travels as "emoji") on its colour (index travels as "hue").
 *  Old friend cards from before Masks still carry an emoji + hue: those draw as the old coloured circle. */
export function avatar(p, size = 36) {
  const id = p && p.emoji;
  if (isAvatar(id)) return h('span', { class: 'avatar' + (isDancing(id) ? ' dance' : ''), 'aria-hidden': 'true', svg: avatarSvg(id, p.hue, size) });
  const hue = Number(p && p.hue) || 150, emoji = id || '🙂';
  return h('span', { class: 'avatar', 'aria-hidden': 'true', svg: `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="hsl(${hue} 60% 60%)"/><text x="20" y="27" text-anchor="middle" font-size="20">${emoji}</text></svg>` });
}

// ── my Mask (made by the server on the first visit; kept in this browser — no login, no PIN, no recovery) ──
let MASK = LS.get('stranger_mask');
async function ensureMask() {
  try {
    const r = await (await fetch((config.api || '') + '/api/mask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, lang: getLang() }) })).json();
    if (r && r.ok && r.mask) { MASK = r.mask; LS.set('stranger_mask', MASK); }
  } catch (_) {}
  return MASK;
}
async function updateMask(change) {
  try {
    const r = await (await fetch((config.api || '') + '/api/mask/update', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, ...change }) })).json();
    if (r && r.ok && r.mask) { MASK = r.mask; LS.set('stranger_mask', MASK); return { ok: true }; }
    return { ok: false, error: (r && r.error) || 'connError' };
  } catch (_) { return { ok: false, error: 'connError' }; }
}
const maskErr = (code) => t('maskErr.' + code) === 'maskErr.' + code ? t('connError') : t('maskErr.' + code);
const meCard = () => (MASK ? { nick: MASK.id, emoji: MASK.avatar, hue: MASK.color } : { nick: '', emoji: 'smile', hue: 0 });

// ── sounds (tiny WebAudio blips; off in Settings) ──
let actx = null;
function beep(kind = 'msg') {
  if (!settings.get('sounds')) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime;
    o.frequency.value = kind === 'match' ? 660 : 520; o.type = 'sine';
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + 0.2);
    if (kind === 'match') { const o2 = actx.createOscillator(); o2.frequency.value = 880; o2.connect(g); o2.start(t0 + 0.1); o2.stop(t0 + 0.22); }
  } catch (_) {}
}

// ── backend config + sockets ──
let config = null;
async function loadConfig() {
  try {
    const r = await fetch('/api/stranger-config', { cache: 'no-store' });
    config = await r.json();
  } catch (_) { config = null; }
  if (config && config.backend) {
    const lastB = LS.get('stranger_backend');
    if (lastB && lastB !== config.backend) ga('stranger_backend_switch', { backend: config.backend });
    LS.set('stranger_backend', config.backend);
  }
  return config;
}
const wsUrl = (base, path, params = {}) => {
  const u = new URL(base + path);
  u.searchParams.set('device', DEVICE); u.searchParams.set('age', '18'); u.searchParams.set('lang', getLang());
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, v);
  return u.toString();
};
/** A socket with heartbeats; on(frameType, fn); every frame also goes to on('*') */
function connect(url) {
  const ws = new WebSocket(url), handlers = {};
  let ping = null;
  const api = {
    ws, on(t, fn) { (handlers[t] = handlers[t] || []).push(fn); return api; },
    send(o) { if (ws.readyState === 1) ws.send(JSON.stringify(o)); },
    close() { try { ws.close(1000); } catch (_) {} },
  };
  ws.onopen = () => { ping = setInterval(() => { if (ws.readyState === 1) ws.send('{"t":"ping"}'); }, 25000); (handlers.open || []).forEach((f) => f()); };
  ws.onmessage = (e) => {
    let f; try { f = JSON.parse(e.data); } catch (_) { return; }
    if (f.v && f.v !== PROTO) return;
    (handlers[f.t] || []).forEach((fn) => fn(f));
    (handlers['*'] || []).forEach((fn) => fn(f));
  };
  ws.onclose = (e) => { clearInterval(ping); (handlers.close || []).forEach((f) => f(e)); };
  ws.onerror = () => (handlers.error || []).forEach((f) => f());
  return api;
}
function refusal(f) {
  if (f.t === 'full') { ga('stranger_full'); return t('full'); }
  if (f.t === 'rooms_full') return t('roomsFull');
  if (f.t === 'banned') return t('banned');
  if (f.t === 'suspended') return t('suspended');
  if (f.t === 'rules_required') { LS.del('stranger_rules_v1'); return t('rulesTitle'); }
  return null;
}

// ── app shell ──
const root = $('#app');
let view = 'chat', current = null;   // current = the active session (random chat, room, group, friend chat)
const state = { matching: null, chat: null, friendSock: null, friends: [], requests: [], you: null, presence: {}, roomCounts: {} };

function shell() {
  activeComposer = null;
  root.innerHTML = '';
  root.hidden = false;
  root.className = 'app';
  const tabs = h('nav', { class: 'tabs', 'aria-label': 'Stranger' },
    ...[['chat', '💬'], ['rooms', '👥'], ['friends', '🤝'], ['settings', '⚙️']].map(([v, icon]) =>
      h('button', { type: 'button', 'aria-current': view === v ? 'page' : null, onclick: () => go(v) }, h('span', { text: icon }), t('tabs.' + v))));
  root.append(h('div', { class: 'view', id: 'view' }), tabs);
  document.body.style.overflow = 'hidden';
}
async function go(v, opts = {}) {
  if (current) {   // a live chat asks first; anything else (e.g. still searching) just ends
    if (current.active && current.active() && !opts.force && !(await confirmBox(t('leaveTitle'), t('leaveBody'), t('yesLeave'), t('stay')))) return;
    try { current.end(); } catch (_) {}
  }
  view = v; current = null;
  shell();
  ({ chat: chatHome, rooms: roomsView, friends: friendsView, settings: settingsView }[v] || chatHome)(opts);
}
const viewEl = () => $('#view');
function bar(title, sub, left, right = []) {
  return h('div', { class: 'app-bar' }, left || h('a', { class: 'icon-btn ghost', href: './', 'aria-label': t('home'), text: '←', onclick: (e) => { e.preventDefault(); exitApp(); } }),
    h('div', { class: 'title' }, ...(Array.isArray(title) ? title : [h('div', {}, h('b', { text: title }), sub ? h('div', { class: 'sub', text: sub }) : null)])), ...right);
}
/** The header of a chat: back, avatar, name + status line, "● N online", ⋮ */
function chatBar({ back, av, name, status, right = [] }) {
  const nameEl = h('b', { text: name }), statusEl = h('div', { class: 'sub status', 'aria-live': 'polite', text: status || '' });
  const el = h('div', { class: 'app-bar chat-bar' }, back, av, h('div', { class: 'title' }, h('div', { class: 'tt' }, nameEl, statusEl)), ...right);
  return { el, setName: (n) => { nameEl.textContent = n; }, setStatus: (s, cls) => { statusEl.textContent = s; statusEl.className = 'sub status' + (cls ? ' ' + cls : ''); } };
}
const onlinePill = () => config && config.online ? h('span', { class: 'online-pill', 'aria-label': t('online', config.online) }, h('span', { class: 'dot' }), t('onlineShort', config.online)) : null;
async function exitApp() {
  if (current && current.active && current.active()) {
    if (!(await confirmBox(t('leaveTitle'), t('leaveBody'), t('yesLeave'), t('stay')))) return;
    current.end();
  }
  current = null;
  root.hidden = true; root.innerHTML = '';
  activeComposer = null;
  document.documentElement.classList.remove('pf-start');   // ?start= hid the landing content; show it again
  document.body.style.overflow = '';
  history.replaceState(null, '', location.pathname);
}
// Typing anywhere in a chat or room goes into its message box (no other key shortcuts exist in the app).
let activeComposer = null;
document.addEventListener('keydown', (e) => {
  const c = activeComposer;
  if (!c || !c.ta.isConnected || c.ta.disabled || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.key.length !== 1) return;
  const tg = e.target;
  if (tg && (tg.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') || tg.closest('.modal, [role="dialog"], .pop'))) return;
  if (document.querySelector('.modal-bg:not([hidden]), .pop')) return;   // a dialog or menu is open
  c.ta.focus();   // the key's character lands in the box
});
// Another tab writing localStorage (settings, language, its own chats) never resets this tab: the open chat, room and
// identity live in memory. Only the colour theme follows along.
window.addEventListener('storage', (e) => { if (e.key === null || e.key === 'stranger_settings') { try { applyTheme(); } catch (_) {} } });
window.addEventListener('beforeunload', (e) => { if (current && current.active && current.active()) { e.preventDefault(); e.returnValue = ''; } });

const timeOf = (at) => { try { return new Date(at).toLocaleTimeString(getLang() === 'bn' ? 'bn-BD' : [], { hour: 'numeric', minute: '2-digit' }); } catch (_) { return ''; } };
const snippet = (m) => (m.sticker ? '[' + t('sticker') + ']' : String(m.text || '').slice(0, 80));

// ── message list (shared by random chat, rooms, groups, friend chats) ──
function messageList(opts) {
  // opts: { showNames, onReact(m, emoji), onReply(m), nameOf(m) → label for quotes, peerLabel }
  const list = h('div', { class: 'msgs', role: 'log', 'aria-live': 'polite' });
  const byId = new Map(), data = new Map(), mine = new Map();   // id → row, id → message, id → Set(my reactions)
  let lastRow = null, typingRow = null, seenEl = null;
  const nameOf = (m) => (m.mine ? t('you') : opts.nameOf ? opts.nameOf(m) : (m.who && m.who.nick) || t('stranger'));
  const scroll = () => { list.scrollTop = list.scrollHeight; };

  function picker(m, row) {
    closePicker();
    const p = h('div', { class: 'react-bar', role: 'toolbar', 'aria-label': t('react') }, ...REACTIONS.map((e) => h('button', { type: 'button', text: e, 'aria-label': 'React ' + e,
      onclick: (ev) => { ev.stopPropagation(); react(m, e); closePicker(); } })),
      opts.onReply ? h('button', { type: 'button', class: 'rp', 'aria-label': t('reply'), text: '↩', onclick: (ev) => { ev.stopPropagation(); closePicker(); opts.onReply(m); } }) : null,
      opts.extraActions ? opts.extraActions(m) : null);
    row.append(p); row.classList.add('picking');
    picker.open = { p, row };
  }
  function closePicker() { if (picker.open) { picker.open.p.remove(); picker.open.row.classList.remove('picking'); picker.open = null; } }
  list.addEventListener('click', (e) => { if (!e.target.closest('.react-bar, .acts')) closePicker(); });
  function react(m, e) {
    const s = mine.get(m.id) || new Set();
    if (s.has(e)) return;   // one of each per person
    s.add(e); mine.set(m.id, s);
    addReaction(m.id, e, true);
    opts.onReact && opts.onReact(m, e);
  }

  function add(m) {
    // m: { id, mine, text?, sticker?, who?: {nick, emoji, hue, pub}, at, status?, re? }
    if (typingRow) typingRow.remove();
    const sender = m.mine ? 'me' : (m.who && m.who.pub) || 'peer';
    const at = m.at || Date.now();
    const cont = lastRow && lastRow.isConnected && lastRow.dataset.sender === sender && at - Number(lastRow.dataset.at) < 180000;
    const body = m.sticker ? h('div', { class: 'sticker', role: 'img', 'aria-label': STICKERS[m.sticker]?.label || 'sticker', svg: stickerSvg(m.sticker) })
      : h('div', { class: 'bubble', text: m.text });
    let quote = null;
    if (m.re) {
      const q = data.get(m.re);
      quote = h('button', { type: 'button', class: 'quote', onclick: () => { const r = byId.get(m.re); if (r) { r.scrollIntoView({ block: 'center', behavior: 'smooth' }); r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 900); } } },
        h('span', { class: 'qn', text: '↩ ' + (q ? t('replyingTo', nameOf(q)) : t('replyingTo', '…')) }), h('span', { class: 'qt', text: q ? snippet(q) : t('aMessage') }));
    }
    const whoEl = m.who && !m.mine && opts.showNames && !cont ? h('div', { class: 'who', text: m.who.nick }) : null;
    if (whoEl && opts.onAvatar) { whoEl.classList.add('tap'); whoEl.addEventListener('click', () => opts.onAvatar(m.who)); }
    const col = h('div', { class: 'col' }, whoEl, quote, body,
      h('div', { class: 'reacts' }), h('div', { class: 'meta' }, h('span', { class: 'time', text: timeOf(at) }), m.mine && m.status ? h('span', { class: 'st', text: m.status }) : null));
    const acts = m.id && (opts.onReact || opts.onReply) ? h('div', { class: 'acts' },
      opts.onReact ? h('button', { type: 'button', 'aria-label': t('react'), title: t('react'), text: '☺', onclick: (e) => { e.stopPropagation(); picker(m, row); } }) : null,
      opts.onReply ? h('button', { type: 'button', 'aria-label': t('reply'), title: t('reply'), text: '↩', onclick: (e) => { e.stopPropagation(); opts.onReply(m); } }) : null) : null;
    const av = opts.showNames && !m.mine && m.who ? avatar(m.who, 28) : null;
    if (av && opts.onAvatar) { av.classList.add('tap'); av.setAttribute('role', 'button'); av.setAttribute('tabindex', '0'); av.setAttribute('aria-label', m.who.nick); av.removeAttribute('aria-hidden');
      av.addEventListener('click', (e) => { e.stopPropagation(); opts.onAvatar(m.who); }); av.addEventListener('keydown', (e) => { if (e.key === 'Enter') opts.onAvatar(m.who); }); }
    const row = h('div', { class: 'msg' + (m.mine ? ' mine' : '') + (cont ? ' cont' : ''), 'data-id': m.id || '', 'data-sender': sender, 'data-at': String(at) }, av, col, acts);
    if (cont) lastRow.classList.add('more');
    body.addEventListener('click', () => { if (!row.classList.contains('swiped')) row.classList.toggle('show-time'); });
    if (m.id) touchGestures(row, body, m);
    list.append(row);
    lastRow = row;
    if (m.id) { byId.set(m.id, row); data.set(m.id, m); }
    if (typingRow && typingRow.dataset.on === '1') list.append(typingRow);
    scroll();
    return row;
  }
  // phones: long-press → reactions, swipe right → reply
  function touchGestures(row, body, m) {
    let x0 = 0, y0 = 0, dx = 0, timer = null, moved = false;
    body.addEventListener('touchstart', (e) => {
      const tt = e.touches[0]; x0 = tt.clientX; y0 = tt.clientY; dx = 0; moved = false;
      timer = setTimeout(() => { timer = null; if (!moved && opts.onReact) { picker(m, row); if (navigator.vibrate) navigator.vibrate(8); } }, 450);
    }, { passive: true });
    body.addEventListener('touchmove', (e) => {
      const tt = e.touches[0]; const ddx = tt.clientX - x0, ddy = tt.clientY - y0;
      if (Math.abs(ddx) > 8 || Math.abs(ddy) > 8) { moved = true; clearTimeout(timer); timer = null; }
      if (opts.onReply && ddx > 0 && Math.abs(ddx) > Math.abs(ddy)) { dx = Math.min(80, ddx); row.style.transform = `translateX(${dx}px)`; row.classList.toggle('swiping', dx > 56); }
    }, { passive: true });
    body.addEventListener('touchend', () => {
      clearTimeout(timer); timer = null;
      if (dx > 56 && opts.onReply) { row.classList.add('swiped'); opts.onReply(m); setTimeout(() => row.classList.remove('swiped'), 300); }
      row.style.transform = ''; row.classList.remove('swiping'); dx = 0;
    });
  }
  function addReaction(id, emoji, isMine = false) {
    const row = byId.get(id); if (!row) return;
    const box = row.querySelector('.reacts');
    const ex = [...box.children].find((c) => c.dataset.e === emoji);
    if (ex) { const n = Number(ex.dataset.n) + 1; ex.dataset.n = n; ex.textContent = emoji + ' ' + n; if (isMine) ex.classList.add('me'); }
    else box.append(h('span', { 'data-e': emoji, 'data-n': '1', class: isMine ? 'me' : null, text: emoji }));
  }
  const sys = (text, extra) => { if (typingRow) typingRow.remove(); list.append(h('div', { class: 'sys', text }), extra || ''); lastRow = null; scroll(); };
  const mark = (id, cls, status) => { const row = byId.get(id); if (!row) return; if (cls) row.classList.add(cls); if (status !== undefined) { const meta = row.querySelector('.meta'); let st = meta.querySelector('.st'); if (!st) { st = h('span', { class: 'st' }); meta.append(st); } st.textContent = status; if (cls === 'blocked') row.classList.add('show-time'); } };
  /** "Seen" under my message `id` (only the latest one shows it) */
  function seen(id) {
    const row = byId.get(id); if (!row || !row.classList.contains('mine')) return;
    if (seenEl) seenEl.remove();
    seenEl = h('div', { class: 'seen', text: t('seen') });
    row.querySelector('.col').append(seenEl);
  }
  function typing(on) {
    if (!typingRow) typingRow = h('div', { class: 'msg typing-row', 'aria-hidden': 'true' }, h('div', { class: 'col' }, h('div', { class: 'bubble dots' }, h('i'), h('i'), h('i'))));
    typingRow.dataset.on = on ? '1' : '0';
    if (on) { list.append(typingRow); scroll(); } else typingRow.remove();
  }
  return { el: list, add, addReaction, sys, mark, byId, data, seen, typing, closePicker };
}

function composer({ onSend, onTyping, onNext, extraButtons = [] }) {
  const ta = h('textarea', { rows: '1', maxlength: '500', placeholder: t('placeholder'), 'aria-label': t('placeholder') });
  let typingOn = false, typingTimer = null, replyTo = null;
  const panel = h('div', { class: 'panel', hidden: true });
  const replyText = h('div', { class: 'rq-t' }), replyName = h('div', { class: 'rq-n' });
  const replyBar = h('div', { class: 'reply-bar', hidden: true }, h('div', { class: 'rq' }, replyName, replyText),
    h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': t('cancel'), text: '×', onclick: () => setReply(null) }));
  function setReply(m, label) {
    replyTo = m;
    replyBar.hidden = !m;
    if (m) { replyName.textContent = t('replyingTo', label || (m.mine ? t('you') : (m.who && m.who.nick) || t('stranger'))); replyText.textContent = snippet(m); ta.focus(); }
  }
  const send = (extra = {}) => {
    const text = ta.value.trim(); if (!text && !extra.sticker) return;
    const body = extra.sticker ? { sticker: extra.sticker } : { text };
    if (replyTo) body.re = replyTo.id;
    onSend(body);
    if (!extra.sticker) { ta.value = ''; ta.style.height = ''; }
    setReply(null);
    if (typingOn) { typingOn = false; onTyping && onTyping(false); }
  };
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } else if (e.key === 'Escape' && replyTo) setReply(null); });
  ta.addEventListener('input', () => {
    ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px';
    if (!onTyping) return;
    if (!typingOn && ta.value) { typingOn = true; onTyping(true); }
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => { if (typingOn) { typingOn = false; onTyping(false); } }, 3000);
  });
  const stickerBtn = h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': t('stickers'), title: t('stickers'), text: '🐱', onclick: () => {
    if (!panel.hidden) { panel.hidden = true; return; }
    panel.innerHTML = '';
    panel.append(h('div', { class: 'stickers' }, ...Object.entries(STICKERS).map(([id, s]) =>
      h('button', { type: 'button', 'aria-label': s.label, title: s.label, svg: s.svg, onclick: () => { send({ sticker: id }); panel.hidden = true; } }))));
    panel.hidden = false;
  } });
  const ice = h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': t('icebreaker'), title: t('icebreaker'), text: '💡', onclick: () => { ta.value = icebreaker(getLang()); ta.focus(); ta.dispatchEvent(new Event('input')); } });
  const next = onNext ? h('button', { type: 'button', class: 'next', text: t('next'), onclick: () => onNext() }) : null;
  const sendBtn = h('button', { type: 'button', class: 'send', 'aria-label': t('send'), text: '➤', onclick: () => send() });
  const row = h('div', { class: 'composer' }, next, stickerBtn, ice, ...extraButtons, ta, sendBtn);
  const el = h('div', { class: 'composer-wrap' }, panel, replyBar, row);
  const api = { el, ta, next, setReply, setDisabled(d) { ta.disabled = d; sendBtn.disabled = d; stickerBtn.disabled = d; ice.disabled = d; if (d) setReply(null); } };
  activeComposer = api;
  return api;
}
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// ══════════ random 1-to-1 ══════════
function chatHome() {
  const s = settings.all();
  const v = viewEl();
  const interests = [...s.interests];
  const tagBox = h('div', { class: 'row' });
  const drawTags = () => { tagBox.innerHTML = ''; interests.forEach((tg, i) => tagBox.append(h('button', { type: 'button', class: 'chip on', text: tg + ' ×', onclick: () => { interests.splice(i, 1); settings.set('interests', interests); drawTags(); } }))); };
  const input = h('input', { type: 'text', maxlength: '24', placeholder: t('interestsHint'), 'aria-label': t('interests'),
    onkeydown: (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); const val = input.value.trim().toLowerCase(); if (val && interests.length < 5 && !interests.includes(val)) { interests.push(val); settings.set('interests', interests); drawTags(); } input.value = ''; } } });
  const region = (r) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(settings.get('region') === r), text: r === 'bd' ? t('onlyBd') : t('worldwide'),
    onclick: (e) => { settings.set('region', r); e.target.parentElement.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === e.target))); } });
  const onlineEl = h('p', { class: 'online' }, h('span', { class: 'dot' }), config ? t('online', config.online || 0) : t('connecting'));
  drawTags();
  const meBtn = h('button', { type: 'button', class: 'me-btn', 'aria-label': t('myMask') + (MASK ? ': ' + MASK.id : ''), onclick: () => myMaskView() }, avatar(meCard(), 34));
  v.append(bar('Stranger', null, null, [h('a', { class: 'back-pf', href: 'https://parafree.app/', text: '← ParaFree', 'aria-label': 'Back to ParaFree' }), meBtn]), h('div', { class: 'view-pad' },
    MASK ? h('p', { class: 'small muted you-are' }, t('youAre'), ' ', h('b', { text: MASK.id })) : null,
    h('div', { class: 'card' },
      h('h2', { text: t('findStranger') }),
      h('div', { class: 'row', style: 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px' }, region('world'), region('bd')),
      h('label', { class: 'small muted', text: t('interests') }), input, tagBox,
      h('div', { style: 'margin-top:16px' }, h('button', { type: 'button', class: 'btn btn-primary btn-big', style: 'width:100%', text: t('start'), onclick: () => startMatching() })),
      onlineEl),
    h('p', { class: 'small muted', style: 'margin-top:14px' }, t('rulesIntro'), ' ', h('a', { href: 'safety', text: t('readSafety') }))));
}

function startMatching(last) {
  if (!config || !config.ws) return toast(t('connError'));
  if (config.full) { ga('stranger_full'); return toast(t('full'), 4000); }
  const v = viewEl(); v.innerHTML = ''; v.removeAttribute('style');
  const s = settings.all();
  const status = h('p', { class: 'muted', text: s.interests.length ? t('lookingInterests', s.interests.join(', ')) : t('looking') });
  const sock = connect(wsUrl(config.ws, '/ws/match', { region: s.region, interests: s.interests.join(','), last }));
  let matched = false;
  const cancel = () => { sock.close(); current = null; go('chat', { force: true }); };
  v.append(bar(t('findStranger'), null, h('button', { class: 'icon-btn ghost', 'aria-label': t('cancel'), text: '×', onclick: cancel })),
    h('div', { class: 'waiting' }, h('div', { class: 'spinner', role: 'progressbar', 'aria-label': t('looking') }), status,
      s.interests.length ? h('p', { class: 'small muted', text: t('anyoneSoon') }) : null, h('button', { class: 'btn btn-ghost', text: t('cancel'), onclick: cancel })));
  current = { active: () => false, end: () => sock.close() };
  sock.on('open', () => sock.send({ t: 'find', blocked: blocks.keys() }));
  sock.on('matched', (f) => { matched = true; ga('stranger_match', { region: s.region, interests: f.common.length ? 'shared' : 'none' }); beep('match'); openChat(f); });
  sock.on('*', (f) => { const r = refusal(f); if (r) { matched = true; toast(r, 5000); go('chat', { force: true }); } else if (f.t === 'error') { matched = true; toast(t('connError')); go('chat', { force: true }); } });
  sock.on('close', () => { if (!matched) { toast(t('connError')); go('chat', { force: true }); } });
}

/** "Next" asks once (the first time ever), then skips straight away. */
async function confirmNextOnce() {
  if (LS.get('stranger_next_ok')) return true;
  const ok = await confirmBox(t('nextTitle'), t('nextBody'), t('next'), t('stay'));
  if (ok) LS.set('stranger_next_ok', true);
  return !!ok;
}

function openChat(m) {
  const v = viewEl(); v.innerHTML = '';
  const peer = m.peer;
  met.add(peer);
  // noAgain: no "Talk again" after a skip, block or report (by either side)
  let live = true, ended = false, friendState = 'none', noAgain = false, saveOn = false, againSock = null, lastPeerMsg = null;
  const transcript = [];
  const peerName = () => (friendState === 'friends' && peer.mask ? peer.mask : t('stranger'));
  const list = messageList({ onReact: (msg, e) => sock.send({ t: 'react', id: msg.id, emoji: e }), onReply: (msg) => { if (!ended) comp.setReply(msg, msg.mine ? t('you') : peerName()); }, nameOf: () => peerName() });
  const sock = connect(wsUrl(config.ws, '/ws/chat/' + m.chat, { token: m.token }));
  const comp = composer({
    onSend: (body) => {
      if (ended) return;
      const id = newId(), at = Date.now();
      list.add({ id, mine: true, ...body, at });
      transcript.push({ mine: true, ...body, at });
      sock.send({ t: 'msg', id, ...body });
      if (body.re) ga('stranger_reply', { where: 'chat' });
    },
    onTyping: (on) => sock.send({ t: 'typing', on }),
    onNext: async () => {
      if (ended) return findNew();
      if (!(await confirmNextOnce())) return;
      noAgain = true; finish('skip'); findNew();
    },
  });
  const findNew = () => { if (againSock) againSock.close(); startMatching(peer.pub); };
  const header = chatBar({
    // ← ends the chat but stays here (both sides can rate it or "Talk again"); once it has ended, ← goes back
    back: h('button', { class: 'icon-btn ghost', 'aria-label': t('leave'), text: '←', onclick: async () => {
      if (ended) { if (againSock) againSock.close(); return go('chat', { force: true }); }
      if (!(await confirmBox(t('endTitle'), t('leaveBody'), t('endChat'), t('stay')))) return;
      finish('leave'); list.sys(t('youEndedChat')); showEnded(t('youEnded'));
    } }),
    av: avatar(peer, 38), name: t('stranger'), status: t('statusConnected'),
    right: [onlinePill(), moreBtn(() => [
      friendState !== 'friends' && !ended ? { icon: '🤝', label: t('addFriend'), onclick: () => { sock.send({ t: 'friend_add' }); } } : null,
      { icon: '⚑', label: t('report'), onclick: () => reportFlow((reason) => { sock.send({ t: 'report', reason }); noAgain = true; ga('stranger_report', { where: 'chat' }); }) },
      { icon: '⛔', label: t('block'), danger: true, onclick: () => { blocks.add(peer.pub, peer.nick); sock.send({ t: 'block' }); toast(t('blockedToast')); noAgain = true; ended = true; live = false; showEnded(t('youEnded')); } },
      { icon: '💾', label: t('saveChat'), onclick: () => { saveOn = true; saveTranscript(true); toast(t('savedToast')); ga('stranger_save_chat'); } },
    ])],
  });
  const endPanel = h('div', { class: 'ended', hidden: true });
  v.append(header.el, list.el, endPanel, comp.el);
  v.style.display = 'flex'; v.style.flexDirection = 'column';
  list.sys(m.again ? t('againConnected') : t('connected'));
  if (m.common.length) list.sys(t('common', m.common.join(', ')));
  comp.ta.focus();
  let typingTimer = null;
  const setTyping = (on) => {
    list.typing(on); clearTimeout(typingTimer);
    if (on) { header.setStatus(t('statusTyping'), 'typing'); typingTimer = setTimeout(() => setTyping(false), 6000); }
    else if (!ended) header.setStatus(t('statusConnected'));
  };
  const sendRead = () => { if (lastPeerMsg && settings.get('readReceipts') && document.visibilityState === 'visible' && !ended) { sock.send({ t: 'read', id: lastPeerMsg }); lastPeerMsg = null; } };
  const onVis = () => sendRead();
  document.addEventListener('visibilitychange', onVis);

  function showEnded(statusText) {
    if (showEnded.done) return; showEnded.done = true;
    comp.setDisabled(true); setTyping(false); clearTimeout(typingTimer);
    header.setStatus(statusText || t('statusLeft'), 'left');
    comp.el.hidden = true;
    endPanel.hidden = false;
    const againBtn = noAgain ? null : h('button', { type: 'button', class: 'btn btn-ghost', text: '🔁 ' + t('talkAgain'), onclick: () => talkAgain(againBtn, againNote) });
    const againNote = noAgain ? null : h('p', { class: 'small muted', text: t('talkAgainHint') });
    const rateRow = h('div', { class: 'rate' }, h('span', { text: t('howWas') }),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': '👍', text: '👍', onclick: () => rate(true) }),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': '👎', text: '👎', onclick: () => rate(false) }));
    endPanel.append(...[rateRow, h('div', { class: 'end-actions' }, againBtn, h('button', { type: 'button', class: 'btn btn-primary', text: t('findNew'), onclick: findNew })), againNote].filter(Boolean));
    async function rate(up) {
      rateRow.innerHTML = ''; rateRow.append(h('span', { class: 'muted', text: t('thanksRating') }));
      ga('stranger_rate', { rating: up ? 'up' : 'down' });
      try { await fetch((config.api || '') + '/api/rate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, chat: m.chat, token: m.token, up }) }); } catch (_) {}
    }
    saveTranscript();
    document.removeEventListener('visibilitychange', onVis);
  }
  function talkAgain(btn, note) {
    btn.disabled = true;
    let left = 60, timer = null;
    const tick = () => { btn.textContent = t('talkWaiting', left); if (--left < 0) clearInterval(timer); };
    againSock = connect(wsUrl(config.ws, '/ws/match', { again: m.chat, token: m.token }));
    againSock.on('again_waiting', () => { tick(); timer = setInterval(tick, 1000); });
    againSock.on('matched', (f) => { clearInterval(timer); ga('stranger_talk_again', { result: 'matched' }); beep('match'); againSock = null; openChat(f); });
    againSock.on('again_timeout', () => { clearInterval(timer); btn.textContent = t('talkTimeout'); ga('stranger_talk_again', { result: 'timeout' }); if (note) note.hidden = true; });
    againSock.on('error', () => {});
    againSock.on('*', (f) => { if (f.t === 'error') { clearInterval(timer); btn.textContent = t('talkTimeout'); } });
  }
  function saveTranscript(force) {
    if (!(force || saveOn || settings.get('saveRandom')) || !transcript.length) return;
    savedChats.save({ id: m.chat, at: Date.now(), peer: { nick: peerName(), emoji: peer.emoji, hue: peer.hue }, lines: transcript }).catch(() => {});
  }
  function finish(how) { if (!ended) { sock.send({ t: how }); ended = true; } live = false; saveTranscript(); setTimeout(() => sock.close(), 300); document.removeEventListener('visibilitychange', onVis); }
  current = { active: () => live && !ended, end: () => { finish('leave'); if (againSock) againSock.close(); } };

  sock.on('msg', (f) => { list.add({ id: f.id, mine: false, text: f.text, sticker: f.sticker, re: f.re, at: f.at }); transcript.push({ mine: false, text: f.text, sticker: f.sticker, at: f.at }); setTyping(false); beep();
    lastPeerMsg = f.id; sendRead(); });
  sock.on('sent', (f) => list.mark(f.id));
  sock.on('read', (f) => list.seen(f.id));
  sock.on('blocked', (f) => { list.mark(f.id, 'blocked', t('blockedReason.' + f.reason)); if (f.reason !== 'peer_gone') toast(t('blockedReason.' + f.reason)); });
  sock.on('typing', (f) => setTyping(!!f.on));
  sock.on('react', (f) => list.addReaction(f.id, f.emoji));
  sock.on('peer_left', (f) => { if (f && f.how && f.how !== 'leave') noAgain = true; ended = true; live = false; list.sys(t('strangerLeft')); showEnded(); });
  sock.on('friend_pending', () => { friendState = 'pending'; list.sys(t('friendPending')); });
  sock.on('friend_asked', () => { list.sys(t('friendAsked'), h('div', { class: 'banner' }, h('button', { class: 'btn btn-primary btn-sm', text: '🤝 ' + t('addFriend'), onclick: (e) => { sock.send({ t: 'friend_add' }); e.target.disabled = true; } }))); });
  sock.on('friend_added', (f) => { friendState = 'friends'; peer.mask = f.nick; header.setName(peerName()); list.sys(t('nowFriends')); ga('stranger_friend_add', { where: 'chat' }); ensureFriendSocket(); });
  sock.on('reported', () => { toast(t('reported')); noAgain = true; ended = true; live = false; showEnded(t('youEnded')); });
  sock.on('*', (f) => { const r = refusal(f); if (r) { toast(r, 5000); ended = true; live = false; noAgain = true; showEnded(t('youEnded')); } });
  sock.on('close', () => { if (!ended) { ended = true; live = false; list.sys(t('strangerLeft')); showEnded(); } });
}

function reportFlow(onReport) {
  const reasons = ['spam', 'harassment', 'sexual', 'hate', 'minor', 'scam', 'other'];
  return modal((box, close) => box.append(h('h3', { text: t('reportTitle') }), h('p', { class: 'small muted', text: t('reportBody') }),
    h('div', { class: 'list' }, ...reasons.map((r) => h('button', { class: 'item', type: 'button', text: t('reasons.' + r), onclick: () => { onReport(r); close(r); } }))),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('cancel'), onclick: () => close(null) }))));
}

// ══════════ rooms + private groups ══════════
function roomsView() {
  const v = viewEl();
  const counts = {};
  (config && config.rooms || []).forEach((r) => (counts[r.room] = r.online));
  const titleIn = h('input', { type: 'text', maxlength: '20', placeholder: t('groupTitle'), 'aria-label': t('groupTitle') });
  v.append(bar(t('rooms'), null), h('div', { class: 'view-pad' },
    h('p', { class: 'muted small', text: t('roomsIntro') }),
    config && config.roomsOpen === false ? h('p', { class: 'card', text: t('roomsFull') }) : null,
    h('div', { class: 'list' }, ...ROOMS.map((r) => h('button', { class: 'item', type: 'button', onclick: () => openRoom({ room: r }) },
      h('span', { style: 'font-size:24px', text: { everyone: '🌍', study: '📚', bangladesh: '🇧🇩', tech: '💻', music: '🎵', movies: '🎬', gaming: '🎮', random: '🎲' }[r] }),
      h('span', { class: 'grow' }, h('b', { text: t('roomNames.' + r) }), h('small', { text: t('members', counts[r] || 0) })), '›'))),
    h('div', { class: 'card', style: 'margin-top:18px' }, h('h3', { text: t('createGroup') }), titleIn,
      h('button', { class: 'btn btn-primary', style: 'margin-top:10px', text: t('create'), onclick: async () => {
        try {
          const r = await fetch(config.api + '/api/group', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, title: titleIn.value }) });
          const g = await r.json();
          if (!g.ok) return toast(g.error === 'rooms_full' ? t('roomsFull') : t('connError'));
          LS.set('stranger_group_' + g.id, { owner: g.ownerToken, title: g.title, base: config.ws });
          ga('stranger_group_create');
          openRoom({ group: g.id });
        } catch (_) { toast(t('connError')); }
      } }))));
}

function openRoom({ room, group }) {
  if (!config || !config.ws) return toast(t('connError'));
  const v = viewEl(); v.innerHTML = '';
  const mine = group ? LS.get('stranger_group_' + group) : null;
  const base = (mine && mine.base) || config.ws;
  const sock = connect(group ? wsUrl(base, '/ws/group/' + group, { owner: mine && mine.owner }) : wsUrl(config.ws, '/ws/room/' + room));
  let me = null, isOwner = false, live = true, slowUntil = 0;
  const blockedPubs = new Set(blocks.keys());
  const card = (who) => maskCard(who, {
    report: () => reportFlow((reason) => { sock.send({ t: 'report', reason, target: who.pub }); ga('stranger_report', { where: group ? 'private_group' : 'group_chat' }); }),
    block: () => { blocks.add(who.pub, who.nick); blockedPubs.add(who.pub); list.el.querySelectorAll(`.msg[data-sender="${CSS.escape(who.pub)}"]`).forEach((r) => r.remove()); toast(t('blockedToast')); },
    kick: isOwner && who.pub !== (me && me.pub) ? () => sock.send({ t: 'kick', target: who.pub }) : null,
  });
  const list = messageList({ showNames: true, onAvatar: (who) => card(who), onReact: (m, e) => sock.send({ t: 'react', id: m.id, emoji: e }), onReply: (m) => comp.setReply(m),
    extraActions: (m) => m.mine || !m.who ? null : h('span', { class: 'xa' },
      h('button', { type: 'button', title: t('report'), 'aria-label': t('report'), text: '⚑', onclick: () => reportFlow((reason) => { sock.send({ t: 'report', reason, target: m.who.pub }); ga('stranger_report', { where: group ? 'private_group' : 'group_chat' }); }) }),
      isOwner ? h('button', { type: 'button', title: t('kick'), 'aria-label': t('kick'), text: '🚪', onclick: () => sock.send({ t: 'kick', target: m.who.pub }) }) : null) });
  const comp = composer({
    onSend: (body) => {
      if (Date.now() < slowUntil) return toast(t('blockedReason.slow_mode'));
      const id = newId();
      list.add({ id, mine: true, ...body, who: me, at: Date.now() });
      sock.send({ t: 'msg', id, ...body });
      if (body.re) ga('stranger_reply', { where: group ? 'private_group' : 'group_chat' });
    },
    onTyping: (on) => sock.send({ t: 'typing', on }),
  });
  const header = chatBar({
    back: h('button', { class: 'icon-btn ghost', 'aria-label': t('back'), text: '←', onclick: async () => {
      if (!(await confirmBox(t('leaveTitle'), t('leaveBody'), t('yesLeave'), t('stay')))) return; end(); go('rooms', { force: true }); } }),
    av: h('span', { class: 'room-ic', 'aria-hidden': 'true', text: group ? '🔒' : ({ everyone: '🌍', study: '📚', bangladesh: '🇧🇩', tech: '💻', music: '🎵', movies: '🎬', gaming: '🎮', random: '🎲' }[room] || '👥') }),
    name: group ? (mine && mine.title) || '…' : t('roomNames.' + room), status: '',
    right: group ? [moreBtn(() => [
      { icon: '🔗', label: t('inviteLink'), onclick: () => { navigator.clipboard?.writeText(location.origin + location.pathname + '#group=' + group); toast(t('copied')); } },
      isOwner ? { icon: '🗑', label: t('closeGroup'), danger: true, onclick: async () => { if (await confirmBox(t('closeGroup'), t('leaveBody'), t('closeGroup'), t('stay'))) sock.send({ t: 'close_group' }); } } : null,
    ])] : [],
  });
  let count = 0, typingNames = '';
  const status = () => header.setStatus(typingNames || t('members', count), typingNames ? 'typing' : '');
  v.append(header.el, list.el, comp.el);
  v.style.display = 'flex'; v.style.flexDirection = 'column';
  const end = () => { live = false; sock.send({ t: 'leave' }); sock.close(); };
  current = { active: () => live, end };

  sock.on('joined', (f) => {
    me = f.you; isOwner = !!f.owner;
    comp.setDisabled(false); comp.ta.focus();
    header.setName(f.kind === 'group' ? f.label : (t('roomNames.' + f.room) + (f.shard > 1 ? ' #' + f.shard : '')));
    count = f.count; status();
    f.history.forEach((l) => { if (!blockedPubs.has(l.from)) list.add({ id: l.id, mine: l.from === me.pub, text: l.text, sticker: l.sticker, re: l.re, who: { nick: l.nick, emoji: l.emoji, hue: l.hue, pub: l.from }, at: l.at }); });
    ga('stranger_group_chat_join', { kind: f.kind === 'room' ? 'public' : 'private', group: f.kind === 'room' ? f.room : 'private' });
  });
  sock.on('msg', (f) => { if (blockedPubs.has(f.from)) return; list.add({ id: f.id, mine: false, text: f.text, sticker: f.sticker, re: f.re, who: { nick: f.nick, emoji: f.emoji, hue: f.hue, pub: f.from }, at: f.at }); beep(); });
  sock.on('sent', (f) => { list.mark(f.id); if (group) slowUntil = Date.now() + 3000; });
  sock.on('blocked', (f) => { list.mark(f.id, 'blocked', t('blockedReason.' + f.reason)); toast(t('blockedReason.' + f.reason)); });
  sock.on('room_state', (f) => { count = f.count; typingNames = f.typing.length ? t('typingNames', f.typing.join(', ') + (f.typingMore ? ` +${f.typingMore}` : '')) : ''; status(); });
  sock.on('react', (f) => list.addReaction(f.id, f.emoji));
  sock.on('reported', () => toast(t('reported')));
  sock.on('kicked', () => { live = false; toast(t('kicked'), 4000); go('rooms', { force: true }); });
  sock.on('group_closed', () => { live = false; toast(t('groupClosed'), 4000); go('rooms', { force: true }); });
  sock.on('error', (f) => { if (f && f.code) { live = false; toast(f.code === 'kicked' ? t('kicked') : f.code === 'group_closed' ? t('groupClosed') : t('connError')); go('rooms', { force: true }); } });
  sock.on('*', (f) => { const r = refusal(f); if (r) { live = false; toast(r, 5000); go('rooms', { force: true }); } });
}

// ══════════ friends (relay only; chats stored on this device) ══════════
function ensureFriendSocket() {
  if (state.friendSock && state.friendSock.ws.readyState <= 1) return state.friendSock;
  if (!config) return null;
  const s = connect(wsUrl(config.friendWs || config.ws, '/ws/friend'));
  state.friendSock = s;
  s.on('open', () => s.send({ t: 'settings', online: !!settings.get('onlineStatus') }));
  s.on('friends', (f) => { state.you = f.you; state.friends = f.friends; state.requests = f.requests; if (view === 'friends' && !current) go('friends', { force: true }); if (state.friends.length) s.send({ t: 'presence', friends: state.friends.map((x) => x.friend) }); });
  s.on('friend_added', (f) => { if (!state.friends.some((x) => x.friend === f.friend)) state.friends.push(f); state.requests = state.requests.filter((r) => r.friend !== f.friend); if (view === 'friends' && !current) go('friends', { force: true }); });
  s.on('friend_request', (f) => { state.requests = [...state.requests.filter((r) => r.friend !== f.friend), f]; toast('🤝 ' + t('requests') + ': ' + f.nick); if (view === 'friends' && !current) go('friends', { force: true }); });
  s.on('presence', (f) => { state.presence = f.online; });
  s.on('friend_card', (f) => { const x = state.friends.find((y) => y.friend === f.friend); if (x) Object.assign(x, { nick: f.nick, emoji: f.emoji, hue: f.hue }); if (view === 'friends' && !current) go('friends', { force: true }); });
  s.on('friend_req_sent', (f) => { if (f.mask) toast(t('requestSentTo', f.mask)); });
  s.on('error', (f) => { if (f && ['mask_not_found', 'mask_is_you', 'already_friends', 'slow_down'].includes(f.code)) toast(maskErr(f.code), 3500); });
  s.on('friend_msg', async (f) => { await friendChats.add(f.from, { id: f.id, mine: false, text: f.text, sticker: f.sticker, re: f.re, at: f.at }); beep();
    if (state.openFriend === f.from && state.onFriendMsg) state.onFriendMsg(f); else toast('💬 ' + (state.friends.find((x) => x.friend === f.from)?.nick || t('friends'))); });
  s.on('friend_echo', async (f) => { await friendChats.add(f.to, { id: f.id, mine: true, text: f.text, sticker: f.sticker, re: f.re, at: f.at }); });
  s.on('close', () => { setTimeout(() => { if (state.friendSock === s) { state.friendSock = null; if (LS.get('stranger_has_friends')) ensureFriendSocket(); } }, 5000); });
  return s;
}

function friendsView() {
  const v = viewEl();
  const s = ensureFriendSocket();
  if (state.friends.length) LS.set('stranger_has_friends', true);
  const reqs = state.requests.map((r) => h('div', { class: 'item' }, avatar(r), h('span', { class: 'grow' }, h('b', { text: r.nick })),
    h('button', { class: 'btn btn-primary btn-sm', text: t('accept'), onclick: () => { s && s.send({ t: 'friend_accept', from: r.friend }); ga('stranger_friend_add', { where: 'request' }); } }),
    h('button', { class: 'btn btn-ghost btn-sm', text: t('decline'), onclick: () => { s && s.send({ t: 'friend_decline', from: r.friend }); state.requests = state.requests.filter((x) => x !== r); go('friends', { force: true }); } })));
  const friends = state.friends.map((f) => h('button', { class: 'item', type: 'button', onclick: () => openFriendChat(f) }, avatar(f, 40),
    h('span', { class: 'grow' }, h('b', { text: f.nick }), h('small', { text: state.presence[f.friend] ? '● ' + t('onlineWord') : '' })), '›'));
  const metList = met.list().filter((m) => !state.friends.some((f) => f.friend === m.friend)).map((m) => h('div', { class: 'item' }, avatar(m), h('span', { class: 'grow' }, h('b', { text: m.nick || t('stranger') })),
    h('button', { class: 'btn btn-ghost btn-sm', text: t('sendRequest'), onclick: (e) => { s && s.send({ t: 'friend_req', to: m.friend }); e.target.disabled = true; e.target.textContent = t('requestSent'); } })));
  const inviteOut = h('div', { class: 'small' });
  const maskIn = h('input', { type: 'text', maxlength: '30', placeholder: 'SilentTiger#4821', 'aria-label': t('addByMask'), autocomplete: 'off', spellcheck: 'false' });
  const addByMask = () => { const v2 = maskIn.value.trim(); if (!/#\s*\d{4}$/.test(v2)) return toast(maskErr('mask_not_found')); if (!s) return toast(t('connError')); s.send({ t: 'friend_req', mask: v2 }); maskIn.value = ''; };
  maskIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') addByMask(); });
  v.append(bar(t('friends'), null), h('div', { class: 'view-pad' },
    h('p', { class: 'muted small', text: t('friendsIntro') }),
    h('section', { class: 'card add-mask' }, h('h3', { text: t('addByMask') }), h('p', { class: 'muted small', text: t('addByMaskHint') }),
      h('div', { class: 'row-in' }, maskIn, h('button', { class: 'btn btn-primary btn-sm', text: t('add'), onclick: addByMask })),
      MASK ? h('p', { class: 'small muted', style: 'margin:8px 0 0' }, t('yourMaskId'), ' ', h('b', { text: MASK.id })) : null),
    reqs.length ? h('section', {}, h('h3', { text: t('requests') }), h('div', { class: 'list' }, reqs)) : null,
    h('section', {}, h('h3', { style: 'margin-top:16px', text: t('friends') }), friends.length ? h('div', { class: 'list' }, friends) : h('p', { class: 'muted small', text: t('noFriends') })),
    h('section', {}, h('h3', { style: 'margin-top:16px', text: t('metToday') }), h('p', { class: 'muted small', text: t('metHint') }), metList.length ? h('div', { class: 'list' }, metList) : h('p', { class: 'muted small', text: '—' })),
    h('section', { class: 'card', style: 'margin-top:16px' }, h('h3', { text: t('invite') }), h('p', { class: 'muted small', text: t('inviteHint') }),
      h('button', { class: 'btn btn-ghost btn-sm', text: t('makeInvite'), onclick: () => {
        if (!s) return toast(t('connError'));
        s.on('invite', (f) => { const link = location.origin + location.pathname + '#add=' + f.friend + '.' + f.code; inviteOut.innerHTML = ''; inviteOut.append(h('input', { type: 'text', readonly: true, value: link }), h('button', { class: 'btn btn-ghost btn-sm', style: 'margin-top:6px', text: t('copy'), onclick: () => { navigator.clipboard?.writeText(link); toast(t('copied')); } })); });
        s.send({ t: 'invite' });
      } }), inviteOut),
    'PushManager' in window && config && config.vapid ? h('section', { class: 'card', style: 'margin-top:16px' }, h('h3', { text: t('alerts') }), h('p', { class: 'muted small', text: t('alertsHint') }),
      h('button', { class: 'btn btn-ghost btn-sm', text: '🔔 ' + t('alerts'), onclick: enablePush })) : null));
}

function openFriendChat(f) {
  const v = viewEl(); v.innerHTML = '';
  const s = ensureFriendSocket();
  const list = messageList({ onReact: (m, e) => s && s.send({ t: 'react', id: m.id, emoji: e, to: f.friend }), onReply: (m) => comp.setReply(m, m.mine ? t('you') : f.nick), nameOf: () => f.nick });
  const comp = composer({
    onSend: async (body) => {
      const id = newId(), at = Date.now();
      list.add({ id, mine: true, ...body, at, status: '…' });
      await friendChats.add(f.friend, { id, mine: true, ...body, at });
      s ? s.send({ t: 'friend_msg', to: f.friend, id, ...body }) : toast(t('connError'));
      if (body.re) ga('stranger_reply', { where: 'friend' });
    },
  });
  const unfriend = () => { blocks.add(f.friend, f.nick); s && s.send({ t: 'unfriend', target: f.friend }); state.friends = state.friends.filter((x) => x !== f); toast(t('blockedToast')); state.openFriend = null; go('friends', { force: true }); };
  const header = chatBar({
    back: h('button', { class: 'icon-btn ghost', 'aria-label': t('back'), text: '←', onclick: () => { state.openFriend = null; go('friends', { force: true }); } }),
    av: avatar(f, 38), name: f.nick, status: state.presence[f.friend] ? '● ' + t('onlineWord') : '',
    right: [moreBtn(() => [
      { icon: '⚑', label: t('report'), onclick: () => reportFlow(() => unfriend()) },
      { icon: '⛔', label: t('blockUnfriend'), danger: true, onclick: unfriend },
    ])],
  });
  v.append(header.el, h('p', { class: 'small muted hint', text: t('friendChatHint') }), list.el, comp.el);
  v.style.display = 'flex'; v.style.flexDirection = 'column';
  state.openFriend = f.friend;
  let lastMineSeen = null;
  friendChats.list(f.friend).then((ms) => ms.forEach((m) => list.add(m)));
  const statusText = { delivered: t('delivered'), pushed: t('alerted'), offline: t('offline') };
  s && s.on('friend_sent', (x) => { if (x.to === f.friend) { list.mark(x.id, null, statusText[x.status] || ''); friendChats.update(f.friend, x.id, { status: statusText[x.status] }); } });
  s && s.on('blocked', (x) => list.mark(x.id, 'blocked', t('blockedReason.' + x.reason)));
  s && s.on('react', (x) => { if (x.from === f.friend) list.addReaction(x.id, x.emoji); });
  state.onFriendMsg = (m) => { list.add({ id: m.id, mine: false, text: m.text, sticker: m.sticker, re: m.re, at: m.at }); if (settings.get('readReceipts') && document.visibilityState === 'visible') s.send({ t: 'read', id: m.id, to: f.friend }); };
  s && s.on('read', (x) => { if (x.from === f.friend) { list.seen(x.id); lastMineSeen = x.id; } });
}

async function enablePush() {
  try {
    if ((await Notification.requestPermission()) !== 'granted') return;
    const reg = await navigator.serviceWorker.ready;
    const key = Uint8Array.from(atob(config.vapid.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((config.vapid.length + 3) % 4)), (c) => c.charCodeAt(0));
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await fetch((config.friendApi || config.api) + '/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, subscription: { endpoint: sub.endpoint } }) });
    toast('🔔 ✓');
  } catch (_) { toast(t('connError')); }
}

// ══════════ settings ══════════
function settingsView() {
  const v = viewEl(), s = settings.all();
  const toggle = (key, label, after) => h('label', { class: 'switch' }, h('span', { text: label }),
    h('input', { type: 'checkbox', checked: s[key] ? true : null, onchange: (e) => { settings.set(key, e.target.checked); after && after(e.target.checked); } }));
  const saved = h('div', { class: 'list' });
  const showSaved = (c) => modal((box, close) => box.append(h('h3', { text: c.peer.nick }),
    ...c.lines.map((l) => h('p', { class: 'small', text: (l.mine ? t('you') : c.peer.nick) + ': ' + (l.text ?? '[' + (STICKERS[l.sticker]?.label || 'sticker') + ']') })),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))));
  savedChats.list().then((l) => l.forEach((c) => saved.append(
    h('button', { class: 'item', type: 'button', onclick: () => showSaved(c) }, avatar(c.peer),
      h('span', { class: 'grow' }, h('b', { text: c.peer.nick }), h('small', { text: new Date(c.at).toLocaleString() }))))));
  const blocked = blocks.list();
  v.append(bar(t('settings'), null), h('div', { class: 'view-pad' },
    h('button', { type: 'button', class: 'card mask-card-btn', onclick: () => myMaskView() }, avatar(meCard(), 52),
      h('span', { class: 'grow' }, h('small', { class: 'muted', text: t('myMask') }), h('b', { text: MASK ? MASK.id : '…' })), h('span', { class: 'chev', text: t('editMask') + ' ›' })),
    h('div', { class: 'card', style: 'margin-top:14px' },
      h('div', { class: 'switch' }, h('span', { text: t('language') }), h('select', { 'aria-label': t('language'), onchange: (e) => { setLang(e.target.value); go('settings', { force: true }); } },
        h('option', { value: 'en', selected: getLang() === 'en' ? true : null, text: 'English' }), h('option', { value: 'bn', selected: getLang() === 'bn' ? true : null, text: 'বাংলা' }))),
      h('div', { class: 'switch' }, h('span', { text: t('theme') }), h('select', { 'aria-label': t('theme'), onchange: (e) => { settings.set('theme', e.target.value); applyTheme(); } },
        ...['dark', 'light', 'system'].map((x) => h('option', { value: x, selected: s.theme === x ? true : null, text: t(x) })))),
      toggle('sounds', t('sounds')),
      toggle('onlineStatus', t('onlineStatus'), (on) => state.friendSock && state.friendSock.send({ t: 'settings', online: on })),
      toggle('readReceipts', t('readReceipts')),
      toggle('saveRandom', t('saveRandom'))),
    h('div', { class: 'card', style: 'margin-top:14px' },
      h('h3', { text: t('whoToMeet') }), h('p', { class: 'small muted', text: (s.region === 'bd' ? t('onlyBd') : t('worldwide')) + (s.interests.length ? ' · ' + s.interests.join(', ') : '') })),
    h('div', { class: 'card', style: 'margin-top:14px' }, h('h3', { text: t('blockList') }),
      blocked.length ? h('div', { class: 'list' }, ...blocked.map((b) => h('div', { class: 'item' }, h('span', { class: 'grow', text: b.nick || b.pub }), h('button', { class: 'btn btn-ghost btn-sm', text: t('unblock'), onclick: () => { blocks.remove(b.pub); go('settings', { force: true }); } }))))
        : h('p', { class: 'muted small', text: t('none') })),
    h('div', { class: 'card', style: 'margin-top:14px' }, h('h3', { text: t('savedChats') }), saved),
    h('div', { style: 'margin-top:14px' }, h('button', { class: 'btn btn-danger', text: t('deleteChats'), onclick: async () => {
      if (!(await confirmBox(t('deleteChats'), '', t('deleteChats'), t('cancel')))) return; await deleteEverythingOnDevice(); toast(t('deleted')); go('settings', { force: true }); } })),
    h('p', { class: 'small muted', style: 'margin-top:18px' }, h('a', { href: 'safety', text: t('safety') }), ' · ', h('a', { href: 'terms', text: t('terms') }), ' · ', h('a', { href: 'privacy', text: t('privacy') }))));
}
// ══════════ My Mask: name (3 changes a day, the number stays), avatar + colour — no photos, nothing personal ══════════
function myMaskView() {
  view = 'settings'; current = null; shell();
  const v = viewEl();
  const preview = h('div', { class: 'mask-preview' });
  const idEl = h('div', { class: 'mask-id' });
  const draw = () => { preview.innerHTML = ''; preview.append(avatar(meCard(), 96)); idEl.textContent = MASK ? MASK.id : '…'; left.textContent = MASK ? t('renamesLeft', MASK.renamesLeft) : ''; nameIn.value = MASK ? MASK.name : ''; mark(); };
  const nameIn = h('input', { type: 'text', maxlength: '20', 'aria-label': t('maskName'), autocomplete: 'off', spellcheck: 'false' });
  const left = h('p', { class: 'small muted', style: 'margin:6px 0 0' });
  const err = h('p', { class: 'small err', role: 'alert' });
  const saveName = async () => {
    err.textContent = '';
    if (!MASK || nameIn.value.trim() === MASK.name) return;
    const r = await updateMask({ name: nameIn.value.trim() });
    if (!r.ok) { err.textContent = maskErr(r.error); return; }
    draw(); toast(t('maskSaved')); ga('stranger_mask_edit', { what: 'name' });
  };
  nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveName(); });
  const grid = h('div', { class: 'avatar-grid', role: 'radiogroup', 'aria-label': t('avatarPick') }, ...AVATARS.map((id) => h('button', { type: 'button', role: 'radio', 'data-id': id, 'aria-label': avatarLabel(id),
    onclick: async () => { const r = await updateMask({ avatar: id }); if (!r.ok) return toast(maskErr(r.error)); draw(); ga('stranger_mask_edit', { what: 'avatar' }); } }, avatar({ emoji: id, hue: MASK ? MASK.color : 0 }, 44))));
  const colors = h('div', { class: 'color-row', role: 'radiogroup', 'aria-label': t('colorPick') }, ...COLORS.map((c, i) => h('button', { type: 'button', role: 'radio', 'data-i': String(i), 'aria-label': t('colorPick') + ' ' + (i + 1), style: `background:${c}`,
    onclick: async () => { const r = await updateMask({ color: i }); if (!r.ok) return toast(maskErr(r.error)); grid.querySelectorAll('button').forEach((b) => { b.innerHTML = ''; b.append(avatar({ emoji: b.dataset.id, hue: i }, 44)); }); draw(); } })));
  function mark() {
    grid.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(!!MASK && b.dataset.id === MASK.avatar)));
    colors.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(!!MASK && Number(b.dataset.i) === MASK.color)));
  }
  v.append(bar(t('myMask'), null, h('button', { class: 'icon-btn ghost', 'aria-label': t('back'), text: '←', onclick: () => go('settings', { force: true }) })), h('div', { class: 'view-pad' },
    h('div', { class: 'card mask-head' }, preview, idEl, h('p', { class: 'small muted', text: t('maskNote') })),
    h('div', { class: 'card', style: 'margin-top:14px' }, h('h3', { text: t('maskName') }), h('p', { class: 'small muted', text: t('maskNameHint') }),
      h('div', { class: 'row-in' }, nameIn, h('span', { class: 'num', text: MASK ? '#' + MASK.num : '' }), h('button', { class: 'btn btn-primary btn-sm', text: t('saveName'), onclick: saveName })), left, err),
    h('div', { class: 'card', style: 'margin-top:14px' }, h('h3', { text: t('colorPick') }), colors, h('h3', { style: 'margin-top:16px', text: t('avatarPick') }), grid)));
  draw();
  if (!MASK) ensureMask().then(draw);
}

/** Tap an avatar in a group chat → the mask card: avatar, Mask ID, Add friend, Block, Report (and Remove for owners). */
function maskCard(who, actions) {
  if (!who || (MASK && who.nick === MASK.id)) return;
  return modal((box, close) => box.append(h('div', { class: 'mask-card' }, avatar(who, 72), h('div', { class: 'mask-id', text: who.nick })),
    h('div', { class: 'list' },
      h('button', { class: 'item', type: 'button', onclick: () => { const s = ensureFriendSocket(); if (s) { const send = () => s.send({ t: 'friend_req', mask: who.nick }); s.ws.readyState === 1 ? send() : s.on('open', send); } close(); } }, '🤝 ', t('addFriend')),
      h('button', { class: 'item', type: 'button', onclick: () => { close(); actions.report(); } }, '⚑ ', t('report')),
      h('button', { class: 'item danger', type: 'button', onclick: () => { close(); actions.block(); } }, '⛔ ', t('block')),
      actions.kick ? h('button', { class: 'item danger', type: 'button', onclick: () => { close(); actions.kick(); } }, '🚪 ', t('kick')) : null),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))));
}
export function applyTheme() { const th = settings.get('theme'); if (th === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', th); }

// ══════════ entry (called by the home page after the 18+ rules were accepted) ══════════
export async function start(opts = {}) {
  applyTheme();
  view = opts.view || 'chat';
  shell();
  viewEl().append(h('div', { class: 'waiting' }, h('div', { class: 'spinner' }), h('p', { class: 'muted', text: t('connecting') })));
  await loadConfig();
  if (!config || !config.configured) { go(view, { force: true }); return toast(t('connError'), 4000); }
  await ensureMask();
  if (LS.get('stranger_has_friends')) ensureFriendSocket();
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('group')) { view = 'rooms'; shell(); return openRoom({ group: hash.get('group') }); }
  if (hash.get('add')) {
    const [to, code] = hash.get('add').split('.');
    history.replaceState(null, '', location.pathname);
    try {
      const r = await (await fetch((config.friendApi || config.api) + '/api/friend/redeem', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, to, code }) })).json();
      if (r.ok) { ga('stranger_friend_add', { where: 'invite' }); toast(t('friendAdded', r.friend.nick), 4000); LS.set('stranger_has_friends', true); state.friendSock = null; ensureFriendSocket(); return go('friends', { force: true }); }
      toast(t('connError'));
    } catch (_) { toast(t('connError')); }
  }
  if (opts.view === 'rooms' && opts.room) { shell(); return openRoom({ room: opts.room }); }
  if (opts.autostart) { go('chat', { force: true }); return startMatching(); }
  go(view, { force: true });
  setInterval(() => { if (!current) loadConfig(); }, 60000);
}
