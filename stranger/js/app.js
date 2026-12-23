// Stranger — the chat app. Loaded only after "Start chatting" (the home page itself ships no chat code).
// Text only: no images, voice, video or files anywhere — stickers are our own inline SVGs sent as ids.
import { t, getLang, setLang } from './i18n.js';
import { STICKERS, stickerSvg } from './stickers.js';
import { icebreaker } from './icebreakers.js';
import { LS, deviceId, settings, blocks, met, friendChats, savedChats, deleteEverythingOnDevice } from './store.js';

const PROTO = 1;
const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥'];
const ROOMS = ['everyone', 'study', 'bangladesh', 'tech', 'music', 'movies', 'gaming', 'random'];
const DEVICE = deviceId();
const ga = (name, params = {}) => { try { if (window.gtag) window.gtag('event', name, params); } catch (_) {} };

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
const confirmBox = (title, body, yes, no) => modal((box, close) => box.append(h('h3', { text: title }), h('p', { class: 'muted', text: body }),
  h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: no, onclick: () => close(false) }), h('button', { class: 'btn btn-primary', text: yes, onclick: () => close(true) }))));

/** Generated avatar: a coloured circle with the person's animal (from their public key — stable, anonymous) */
export function avatar(p, size = 36) {
  const hue = Number(p && p.hue) || 150, emoji = (p && p.emoji) || '🙂';
  return h('span', { class: 'avatar', 'aria-hidden': 'true', svg: `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><defs><linearGradient id="g${hue}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 70% 72%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 65% 55%)"/></linearGradient></defs><circle cx="20" cy="20" r="20" fill="url(#g${hue})"/><text x="20" y="27" text-anchor="middle" font-size="20">${emoji}</text></svg>` });
}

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
  u.searchParams.set('device', DEVICE); u.searchParams.set('age', '18');
  const nick = settings.get('nick'); if (nick) u.searchParams.set('nick', nick);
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
  return h('div', { class: 'app-bar' }, left || h('a', { class: 'icon-btn', href: './', 'aria-label': t('home'), text: '←', onclick: (e) => { e.preventDefault(); exitApp(); } }),
    h('div', { class: 'title' }, ...(Array.isArray(title) ? title : [h('div', {}, h('b', { text: title }), sub ? h('div', { class: 'sub', text: sub }) : null)])), ...right);
}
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
  if (tg && (tg.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') || tg.closest('.modal, [role="dialog"]'))) return;
  if (document.querySelector('.modal-bg:not([hidden])')) return;   // a dialog is open
  c.ta.focus();   // the key's character lands in the box
});
// Another tab writing localStorage (settings, language, its own chats) never resets this tab: the open chat, room and
// identity live in memory. Only the colour theme follows along.
window.addEventListener('storage', (e) => { if (e.key === null || e.key === 'stranger_settings') { try { applyTheme(); } catch (_) {} } });
window.addEventListener('beforeunload', (e) => { if (current && current.active && current.active()) { e.preventDefault(); e.returnValue = ''; } });

// ── message list (shared by random chat, rooms, groups, friend chats) ──
function messageList(opts) {
  const list = h('div', { class: 'msgs', role: 'log', 'aria-live': 'polite' });
  const byId = new Map();
  let openBar = null;
  const closeBar = () => { if (openBar) { openBar.remove(); openBar = null; } };
  list.addEventListener('click', (e) => { if (!e.target.closest('.react-bar') && !e.target.closest('.bubble,.sticker')) closeBar(); });
  function add(m) {
    // m: { id, mine, text?, sticker?, who?: {nick, emoji, hue, pub}, at, status? }
    const body = m.sticker ? h('div', { class: 'sticker', role: 'img', 'aria-label': STICKERS[m.sticker]?.label || 'sticker', svg: stickerSvg(m.sticker) })
      : h('div', { class: 'bubble', text: m.text });
    const col = h('div', {}, m.who && !m.mine && opts.showNames ? h('div', { class: 'who', text: m.who.nick }) : null, body,
      h('div', { class: 'reacts' }), m.mine && m.status ? h('div', { class: 'meta', text: m.status }) : null);
    const row = h('div', { class: 'msg' + (m.mine ? ' mine' : ''), 'data-id': m.id || '' }, opts.showNames && !m.mine && m.who ? avatar(m.who, 28) : null, col);
    if (opts.onReact && m.id) body.addEventListener('click', () => {
      closeBar();
      openBar = h('div', { class: 'react-bar', role: 'toolbar' }, ...REACTIONS.map((e) => h('button', { type: 'button', text: e, 'aria-label': 'React ' + e,
        onclick: () => { opts.onReact(m, e); addReaction(m.id, e); closeBar(); } })),
        opts.extraActions ? opts.extraActions(m) : null);
      row.append(openBar);
    });
    list.append(row);
    if (m.id) byId.set(m.id, row);
    list.scrollTop = list.scrollHeight;
    return row;
  }
  function addReaction(id, emoji) {
    const row = byId.get(id); if (!row) return;
    const box = row.querySelector('.reacts');
    const ex = [...box.children].find((c) => c.dataset.e === emoji);
    if (ex) { const n = Number(ex.dataset.n) + 1; ex.dataset.n = n; ex.textContent = emoji + ' ' + n; }
    else box.append(h('span', { 'data-e': emoji, 'data-n': '1', text: emoji }));
  }
  const sys = (text, extra) => { list.append(h('div', { class: 'sys', text }), extra || ''); list.scrollTop = list.scrollHeight; };
  const mark = (id, cls, status) => { const row = byId.get(id); if (!row) return; if (cls) row.classList.add(cls); if (status !== undefined) { let meta = row.querySelector('.meta'); if (!meta) { meta = h('div', { class: 'meta' }); row.lastChild.append(meta); } meta.textContent = status; } };
  return { el: list, add, addReaction, sys, mark, byId };
}

function composer({ onSend, onTyping, extraButtons = [] }) {
  const ta = h('textarea', { rows: '1', maxlength: '500', placeholder: t('placeholder'), 'aria-label': t('placeholder') });
  let typingOn = false, typingTimer = null;
  const panel = h('div', { class: 'panel', hidden: true });
  const send = () => {
    const text = ta.value.trim(); if (!text) return;
    onSend({ text }); ta.value = ''; ta.style.height = '';
    if (typingOn) { typingOn = false; onTyping && onTyping(false); }
  };
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  ta.addEventListener('input', () => {
    ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px';
    if (!onTyping) return;
    if (!typingOn && ta.value) { typingOn = true; onTyping(true); }
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => { if (typingOn) { typingOn = false; onTyping(false); } }, 3000);
  });
  const stickerBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('stickers'), title: t('stickers'), text: '🐱', onclick: () => {
    if (!panel.hidden) { panel.hidden = true; return; }
    panel.innerHTML = '';
    panel.append(h('div', { class: 'stickers' }, ...Object.entries(STICKERS).map(([id, s]) =>
      h('button', { type: 'button', 'aria-label': s.label, title: s.label, svg: s.svg, onclick: () => { onSend({ sticker: id }); panel.hidden = true; } }))));
    panel.hidden = false;
  } });
  const ice = h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('icebreaker'), title: t('icebreaker'), text: '💡', onclick: () => { ta.value = icebreaker(getLang()); ta.focus(); ta.dispatchEvent(new Event('input')); } });
  const el = h('div', {}, panel, h('div', { class: 'composer' }, stickerBtn, ice, ...extraButtons, ta, h('button', { type: 'button', class: 'send', 'aria-label': t('send'), text: '➤', onclick: send })));
  const api = { el, ta, setDisabled(d) { ta.disabled = d; } };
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
  v.append(bar('Stranger', null, null, [h('a', { class: 'back-pf', href: 'https://parafree.app/', text: '← ParaFree', 'aria-label': 'Back to ParaFree' })]), h('div', { class: 'view-pad' },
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
  const v = viewEl(); v.innerHTML = '';
  const s = settings.all();
  const status = h('p', { class: 'muted', text: s.interests.length ? t('lookingInterests', s.interests.join(', ')) : t('looking') });
  const sock = connect(wsUrl(config.ws, '/ws/match', { region: s.region, interests: s.interests.join(','), last }));
  let matched = false;
  const cancel = () => { sock.close(); current = null; go('chat', { force: true }); };
  v.append(bar(t('findStranger'), null, h('button', { class: 'icon-btn', 'aria-label': t('cancel'), text: '×', onclick: cancel })),
    h('div', { class: 'waiting' }, h('div', { class: 'spinner', role: 'progressbar', 'aria-label': t('looking') }), status,
      s.interests.length ? h('p', { class: 'small muted', text: t('anyoneSoon') }) : null, h('button', { class: 'btn btn-ghost', text: t('cancel'), onclick: cancel })));
  current = { active: () => false, end: () => sock.close() };
  sock.on('open', () => sock.send({ t: 'find', blocked: blocks.keys() }));
  sock.on('matched', (f) => { matched = true; ga('stranger_match', { region: s.region, interests: f.common.length ? 'shared' : 'none' }); beep('match'); openChat(f); });
  sock.on('*', (f) => { const r = refusal(f); if (r) { matched = true; toast(r, 5000); go('chat', { force: true }); } else if (f.t === 'error') { matched = true; toast(t('connError')); go('chat', { force: true }); } });
  sock.on('close', () => { if (!matched) { toast(t('connError')); go('chat', { force: true }); } });
}

function openChat(m) {
  const v = viewEl(); v.innerHTML = '';
  const peer = m.peer;
  met.add(peer);
  let live = true, ended = false, friendState = 'none';
  const transcript = [];
  const list = messageList({ onReact: (msg, e) => sock.send({ t: 'react', id: msg.id, emoji: e }) });
  const typingEl = h('div', { class: 'typing', 'aria-live': 'polite' });
  const sock = connect(wsUrl(config.ws, '/ws/chat/' + m.chat, { token: m.token }));
  const friendBtn = h('button', { class: 'btn btn-ghost btn-sm', text: '🤝 ' + t('addFriend'), onclick: () => { sock.send({ t: 'friend_add' }); friendBtn.disabled = true; } });
  let nextArmed = null;
  const nextBtn = h('button', { class: 'btn btn-primary btn-sm', text: t('next'), onclick: () => {
    if (ended) return startMatching(peer.pub);
    if (!nextArmed) { nextBtn.textContent = t('sure'); nextArmed = setTimeout(() => { nextArmed = null; nextBtn.textContent = t('next'); }, 3000); return; }
    clearTimeout(nextArmed); finish('skip'); startMatching(peer.pub);
  } });
  const comp = composer({
    onSend: (body) => {
      if (ended) return;
      const id = newId();
      list.add({ id, mine: true, ...body, at: Date.now() });
      transcript.push({ mine: true, ...body, at: Date.now() });
      sock.send({ t: 'msg', id, ...body });
    },
    onTyping: (on) => sock.send({ t: 'typing', on }),
  });
  const actions = h('div', { class: 'actions' }, nextBtn, friendBtn,
    h('button', { class: 'btn btn-ghost btn-sm', text: '⚑ ' + t('report'), onclick: () => reportFlow((reason) => { sock.send({ t: 'report', reason }); ga('stranger_report', { where: 'chat' }); }) }),
    h('button', { class: 'btn btn-danger btn-sm', text: '⛔ ' + t('block'), onclick: () => { blocks.add(peer.pub, peer.nick); sock.send({ t: 'block' }); toast(t('blockedToast')); ended = true; live = false; showEnded(); } }));
  v.append(bar([avatar(peer, 38), h('div', {}, h('b', { text: peer.nick }), h('div', { class: 'sub', text: m.common.length ? t('common', m.common.join(', ')) : t('stranger') }))], null,
    h('button', { class: 'icon-btn', 'aria-label': t('leave'), text: '←', onclick: async () => { if (!ended && !(await confirmBox(t('leaveTitle'), t('leaveBody'), t('yesLeave'), t('stay')))) return; finish('leave'); go('chat', { force: true }); } })),
    list.el, typingEl, actions, comp.el);
  v.style.display = 'flex'; v.style.flexDirection = 'column';
  list.sys(t('connected'));
  if (m.common.length) list.sys(t('common', m.common.join(', ')));
  comp.ta.focus();

  function showEnded() {
    comp.setDisabled(true); typingEl.textContent = '';
    nextBtn.textContent = t('findNew'); friendBtn.disabled = friendState === 'friends';
    list.sys(t('strangerLeft'), h('div', { class: 'banner' }, h('button', { class: 'btn btn-primary', text: t('findNew'), onclick: () => startMatching(peer.pub) })));
    saveTranscript();
  }
  function saveTranscript() {
    if (!settings.get('saveRandom') || !transcript.length || saveTranscript.done) return;
    saveTranscript.done = true;
    savedChats.save({ id: m.chat, at: Date.now(), peer: { nick: peer.nick, emoji: peer.emoji, hue: peer.hue }, lines: transcript }).catch(() => {});
  }
  function finish(how) { if (!ended) { sock.send({ t: how }); ended = true; } live = false; saveTranscript(); sock.close(); }
  current = { active: () => live && !ended, end: () => finish('leave') };

  sock.on('msg', (f) => { list.add({ id: f.id, mine: false, text: f.text, sticker: f.sticker, at: f.at }); transcript.push({ mine: false, text: f.text, sticker: f.sticker, at: f.at }); typingEl.textContent = ''; beep();
    if (settings.get('readReceipts') && document.visibilityState === 'visible') sock.send({ t: 'read', id: f.id }); });
  sock.on('sent', (f) => list.mark(f.id));
  sock.on('read', (f) => list.mark(f.id, null, '✓✓'));
  sock.on('blocked', (f) => { list.mark(f.id, 'blocked', t('blockedReason.' + f.reason)); if (f.reason !== 'peer_gone') toast(t('blockedReason.' + f.reason)); });
  sock.on('typing', (f) => { typingEl.textContent = f.on ? t('typing') : ''; });
  sock.on('react', (f) => list.addReaction(f.id, f.emoji));
  sock.on('peer_left', () => { ended = true; live = false; showEnded(); });
  sock.on('friend_pending', () => { friendState = 'pending'; list.sys(t('friendPending')); });
  sock.on('friend_asked', () => { list.sys(t('friendAsked')); friendBtn.disabled = false; friendBtn.classList.add('btn-primary'); });
  sock.on('friend_added', (f) => { friendState = 'friends'; friendBtn.disabled = true; list.sys(t('friendAdded', f.nick)); ga('stranger_friend_add', { where: 'chat' }); ensureFriendSocket(); });
  sock.on('reported', () => { toast(t('reported')); ended = true; live = false; showEnded(); });
  sock.on('*', (f) => { const r = refusal(f); if (r) { toast(r, 5000); ended = true; live = false; comp.setDisabled(true); } });
  sock.on('close', () => { if (!ended) { ended = true; live = false; showEnded(); } });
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
          const r = await fetch(config.api + '/api/group', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, title: titleIn.value, nick: settings.get('nick') || undefined }) });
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
  const title = h('b', { text: group ? (mine && mine.title) || '…' : t('roomNames.' + room) }), sub = h('div', { class: 'sub' });
  const list = messageList({ showNames: true, onReact: (m, e) => sock.send({ t: 'react', id: m.id, emoji: e }),
    extraActions: (m) => m.mine || !m.who ? null : h('span', {},
      h('button', { type: 'button', title: t('report'), 'aria-label': t('report'), text: '⚑', onclick: () => reportFlow((reason) => { sock.send({ t: 'report', reason, target: m.who.pub }); ga('stranger_report', { where: group ? 'group' : 'room' }); }) }),
      isOwner ? h('button', { type: 'button', title: t('kick'), 'aria-label': t('kick'), text: '🚪', onclick: () => sock.send({ t: 'kick', target: m.who.pub }) }) : null) });
  const typingEl = h('div', { class: 'typing' });
  const comp = composer({
    onSend: (body) => {
      if (Date.now() < slowUntil) return toast(t('blockedReason.slow_mode'));
      const id = newId();
      list.add({ id, mine: true, ...body, who: me, at: Date.now() });
      sock.send({ t: 'msg', id, ...body });
    },
    onTyping: (on) => sock.send({ t: 'typing', on }),
  });
  const extra = h('div', { class: 'actions', hidden: true });
  v.append(bar([h('div', {}, title, sub)], null, h('button', { class: 'icon-btn', 'aria-label': t('back'), text: '←', onclick: async () => {
    if (!(await confirmBox(t('leaveTitle'), t('leaveBody'), t('yesLeave'), t('stay')))) return; end(); go('rooms', { force: true }); } })), extra, list.el, typingEl, comp.el);
  v.style.display = 'flex'; v.style.flexDirection = 'column';
  const end = () => { live = false; sock.send({ t: 'leave' }); sock.close(); };
  current = { active: () => live, end };

  sock.on('joined', (f) => {
    me = f.you; isOwner = !!f.owner;
    comp.setDisabled(false); comp.ta.focus();
    title.textContent = f.kind === 'group' ? f.label : (t('roomNames.' + f.room) + (f.shard > 1 ? ' #' + f.shard : ''));
    sub.textContent = t('members', f.count);
    f.history.forEach((l) => list.add({ id: l.id, mine: l.from === me.pub, text: l.text, sticker: l.sticker, who: { nick: l.nick, emoji: l.emoji, hue: l.hue, pub: l.from }, at: l.at }));
    ga('stranger_room_join', { kind: f.kind, room: f.kind === 'room' ? f.room : 'private' });
    if (group) {
      const link = location.origin + location.pathname + '#group=' + group;
      extra.hidden = false;
      extra.append(h('button', { class: 'btn btn-ghost btn-sm', text: '🔗 ' + t('copy') + ' — ' + t('inviteLink'), onclick: () => { navigator.clipboard?.writeText(link); toast(t('copied')); } }),
        isOwner ? h('button', { class: 'btn btn-danger btn-sm', text: t('closeGroup'), onclick: async () => { if (await confirmBox(t('closeGroup'), t('leaveBody'), t('closeGroup'), t('stay'))) sock.send({ t: 'close_group' }); } }) : null);
    }
  });
  sock.on('msg', (f) => { list.add({ id: f.id, mine: false, text: f.text, sticker: f.sticker, who: { nick: f.nick, emoji: f.emoji, hue: f.hue, pub: f.from }, at: f.at }); beep(); });
  sock.on('sent', (f) => { list.mark(f.id); if (group) slowUntil = Date.now() + 3000; });
  sock.on('blocked', (f) => { list.mark(f.id, 'blocked', t('blockedReason.' + f.reason)); toast(t('blockedReason.' + f.reason)); });
  sock.on('room_state', (f) => { sub.textContent = t('members', f.count); typingEl.textContent = f.typing.length ? t('typingNames', f.typing.join(', ') + (f.typingMore ? ` +${f.typingMore}` : '')) : ''; });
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
  s.on('friend_msg', async (f) => { await friendChats.add(f.from, { id: f.id, mine: false, text: f.text, sticker: f.sticker, at: f.at }); beep();
    if (state.openFriend === f.from && state.onFriendMsg) state.onFriendMsg(f); else toast('💬 ' + (state.friends.find((x) => x.friend === f.from)?.nick || t('friends'))); });
  s.on('friend_echo', async (f) => { await friendChats.add(f.to, { id: f.id, mine: true, text: f.text, sticker: f.sticker, at: f.at }); });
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
    h('span', { class: 'grow' }, h('b', { text: f.nick }), h('small', { text: state.presence[f.friend] ? '● online' : '' })), '›'));
  const metList = met.list().filter((m) => !state.friends.some((f) => f.friend === m.friend)).map((m) => h('div', { class: 'item' }, avatar(m), h('span', { class: 'grow' }, h('b', { text: m.nick })),
    h('button', { class: 'btn btn-ghost btn-sm', text: t('sendRequest'), onclick: (e) => { s && s.send({ t: 'friend_req', to: m.friend }); e.target.disabled = true; e.target.textContent = t('requestSent'); } })));
  const inviteOut = h('div', { class: 'small' });
  v.append(bar(t('friends'), null), h('div', { class: 'view-pad' },
    h('p', { class: 'muted small', text: t('friendsIntro') }),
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
  const list = messageList({ onReact: (m, e) => s && s.send({ t: 'react', id: m.id, emoji: e, to: f.friend }) });
  const comp = composer({
    onSend: async (body) => {
      const id = newId(), at = Date.now();
      list.add({ id, mine: true, ...body, at, status: '…' });
      await friendChats.add(f.friend, { id, mine: true, ...body, at });
      s ? s.send({ t: 'friend_msg', to: f.friend, id, ...body }) : toast(t('connError'));
    },
  });
  v.append(bar([avatar(f, 38), h('div', {}, h('b', { text: f.nick }), h('div', { class: 'sub', text: state.presence[f.friend] ? '● online' : '' }))], null,
    h('button', { class: 'icon-btn', 'aria-label': t('back'), text: '←', onclick: () => { state.openFriend = null; go('friends', { force: true }); } }),
    [h('button', { class: 'icon-btn', title: t('report'), 'aria-label': t('report'), text: '⚑', onclick: () => reportFlow(() => { blocks.add(f.friend, f.nick); s && s.send({ t: 'unfriend', target: f.friend }); state.friends = state.friends.filter((x) => x !== f); toast(t('blockedToast')); go('friends', { force: true }); }) })]),
    h('p', { class: 'small muted', style: 'padding:8px 14px;margin:0', text: t('friendChatHint') }), list.el, comp.el);
  v.style.display = 'flex'; v.style.flexDirection = 'column';
  state.openFriend = f.friend;
  friendChats.list(f.friend).then((ms) => ms.forEach((m) => list.add(m)));
  const statusText = { delivered: t('delivered'), pushed: t('alerted'), offline: t('offline') };
  s && s.on('friend_sent', (x) => { if (x.to === f.friend) { list.mark(x.id, null, statusText[x.status] || ''); friendChats.update(f.friend, x.id, { status: statusText[x.status] }); } });
  s && s.on('blocked', (x) => list.mark(x.id, 'blocked', t('blockedReason.' + x.reason)));
  s && s.on('react', (x) => { if (x.from === f.friend) list.addReaction(x.id, x.emoji); });
  state.onFriendMsg = (m) => { list.add({ id: m.id, mine: false, text: m.text, sticker: m.sticker, at: m.at }); if (settings.get('readReceipts')) s.send({ t: 'read', id: m.id, to: f.friend }); };
  s && s.on('read', (x) => { if (x.from === f.friend) list.mark(x.id, null, '✓✓'); });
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
  const nick = h('input', { type: 'text', maxlength: '20', value: s.nick, placeholder: t('nickHint'), 'aria-label': t('nickname') });
  const saved = h('div', { class: 'list' });
  const showSaved = (c) => modal((box, close) => box.append(h('h3', { text: c.peer.nick }),
    ...c.lines.map((l) => h('p', { class: 'small', text: (l.mine ? t('you') : c.peer.nick) + ': ' + (l.text ?? '[' + (STICKERS[l.sticker]?.label || 'sticker') + ']') })),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))));
  savedChats.list().then((l) => l.forEach((c) => saved.append(
    h('button', { class: 'item', type: 'button', onclick: () => showSaved(c) }, avatar(c.peer),
      h('span', { class: 'grow' }, h('b', { text: c.peer.nick }), h('small', { text: new Date(c.at).toLocaleString() }))))));
  const blocked = blocks.list();
  v.append(bar(t('settings'), null), h('div', { class: 'view-pad' },
    h('div', { class: 'card' },
      h('div', { class: 'switch' }, h('span', { text: t('language') }), h('select', { 'aria-label': t('language'), onchange: (e) => { setLang(e.target.value); go('settings', { force: true }); } },
        h('option', { value: 'en', selected: getLang() === 'en' ? true : null, text: 'English' }), h('option', { value: 'bn', selected: getLang() === 'bn' ? true : null, text: 'বাংলা' }))),
      h('div', { class: 'switch' }, h('span', { text: t('theme') }), h('select', { 'aria-label': t('theme'), onchange: (e) => { settings.set('theme', e.target.value); applyTheme(); } },
        ...['system', 'light', 'dark'].map((x) => h('option', { value: x, selected: s.theme === x ? true : null, text: t(x) })))),
      toggle('sounds', t('sounds')),
      toggle('onlineStatus', t('onlineStatus'), (on) => state.friendSock && state.friendSock.send({ t: 'settings', online: on })),
      toggle('readReceipts', t('readReceipts')),
      toggle('saveRandom', t('saveRandom'))),
    h('div', { class: 'card', style: 'margin-top:14px' }, h('h3', { text: t('nickname') }), nick,
      h('button', { class: 'btn btn-ghost btn-sm', style: 'margin-top:8px', text: t('save'), onclick: () => { settings.set('nick', nick.value.trim().slice(0, 20)); toast('✓'); } }),
      h('h3', { style: 'margin-top:16px', text: t('whoToMeet') }), h('p', { class: 'small muted', text: (s.region === 'bd' ? t('onlyBd') : t('worldwide')) + (s.interests.length ? ' · ' + s.interests.join(', ') : '') })),
    h('div', { class: 'card', style: 'margin-top:14px' }, h('h3', { text: t('blockList') }),
      blocked.length ? h('div', { class: 'list' }, ...blocked.map((b) => h('div', { class: 'item' }, h('span', { class: 'grow', text: b.nick || b.pub }), h('button', { class: 'btn btn-ghost btn-sm', text: t('unblock'), onclick: () => { blocks.remove(b.pub); go('settings', { force: true }); } }))))
        : h('p', { class: 'muted small', text: t('none') })),
    h('div', { class: 'card', style: 'margin-top:14px' }, h('h3', { text: t('savedChats') }), saved),
    h('div', { style: 'margin-top:14px' }, h('button', { class: 'btn btn-danger', text: t('deleteChats'), onclick: async () => {
      if (!(await confirmBox(t('deleteChats'), '', t('deleteChats'), t('cancel')))) return; await deleteEverythingOnDevice(); toast(t('deleted')); go('settings', { force: true }); } })),
    h('p', { class: 'small muted', style: 'margin-top:18px' }, h('a', { href: 'safety', text: t('safety') }), ' · ', h('a', { href: 'terms', text: t('terms') }), ' · ', h('a', { href: 'privacy', text: t('privacy') }))));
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
