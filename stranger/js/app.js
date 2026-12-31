// Stranger — the chat app. Loaded only after "Start chatting" (the home page itself ships no chat code).
// Text only in chats: no images, video or files — stickers are our own inline SVGs sent as ids. Friends can opt in to
// peer-to-peer voice calls (js/call.js): both must allow it; audio never reaches our servers.
// Messenger-style: the Chat tab is an inbox (current random chat, friend chats, private group chats, saved chats);
// chats keep running while you look at other tabs; every socket reconnects by itself (phones lock, apps switch,
// networks blink) and a 1-to-1 chat resumes instead of ending; a 🔔 panel collects notifications.
import { t, getLang, setLang } from './i18n.js';
import { STICKERS, stickerSvg } from './stickers.js';
import { icebreaker } from './icebreakers.js';
import { installState as instState, openInstall, wireInstall, isInApp, isAndroid, chromeIntent } from './install.js';
import { emojiPanel } from './emojipanel.js';
import { openGamesSheet, createGameUI } from './games.js';
import { amsgCard, amsgStory, str as amsgStr } from './amsg.js';
import { lcStr, lcPeerName } from './linkchat-ui.js';
import { GM, gmStr, gmCard, howItWorks, segTabs, emptyState, gmLogo } from './guessme-ui.js';
import { myRep, lcLoad, lcAdd, lcDrop, lcExport, lcImport } from './lcstore.js';
import { selfHarm } from './confess-core.js';
import { LS, deviceId, settings, blocks, met, friendChats, savedChats, deleteEverythingOnDevice, claimStorage, shareIdentity, storeNewIdentity, cookieSet, cookieGet, switchIdentity } from './store.js';
import { cleanMoveCode, okMoveCode, newMoveCode, NICK, cleanNickname, nagOk, missedCount } from './account.js';
import * as Vault from './vault.js';
import * as Nicks from './nicks.js';
import { qrMatrix } from './qr.js';
import { AVATARS, COLORS, avatarSvg, isAvatar, isDancing, avatarLabel } from './avatars.js';
import { createCalls } from './call.js';
import { contactMatch, feedbackPattern } from './contact-filter.js';
import { TIPS, TIP_MS, tipOrder } from './tips.js';
import * as E2E from './e2e.js';
import { abuseReason, maskAbuse } from './filters.js';
import { GROUP, TAGS, TEMPLATES, QUICK_EMOJI, inviteBadge, cleanTitle, cleanEmoji, checkGroupText, searchGroups, filterGroups, trending, newest, trendScore } from './groups.js';
// for tests: how many random-chat key sessions are alive right now (a count only — never keys)
try { window.__strangerE2E = { live: () => E2E.liveSessions() }; } catch (_) {}

const PROTO = 1;
const REACTIONS = ['❤️', '😂', '😮', '😢', '👍', '🙏'];
const ROOMS = ['everyone', 'study', 'bangladesh', 'cricket', 'tech', 'music', 'movies', 'gaming', 'latenight', 'random'];
const ROOM_ICON = { everyone: '🌍', study: '📚', bangladesh: '🇧🇩', cricket: '🏏', latenight: '🌙', tech: '💻', music: '🎵', movies: '🎬', gaming: '🎮', random: '🎲' };
await shareIdentity();   // one identity per device: the shared cookie decides (store.js) — before the id is read
const DEVICE = deviceId();
storeNewIdentity(DEVICE);   // (a brand-new id: the cookie gets it, so every other site continues with it)
// GA event names as shown in reports; old names still work (aliases → the new name)
const GA_ALIAS = { stranger_room_join: 'stranger_group_chat_join' };
const ga = (name, params = {}) => { try { if (window.gtag) window.gtag('event', GA_ALIAS[name] || name, params); } catch (_) {} };
const standalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;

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
// 'gm' = this app runs on guessme.parafree.app (Guess Me only: no bottom bar, the Guess Me tab is the whole app)
const SITE_MODE = /(^|\.)guessme\.parafree\.app$/.test(location.hostname) || document.documentElement.dataset.site === 'gm' || window.__STRANGER_SITE === 'gm' ? 'gm' : 'stranger';   // (__STRANGER_SITE: tests on localhost)
function toast(msg, ms = 2600) {
  const el = h('div', { class: 'toast', role: 'status', text: msg });
  const up = [...document.querySelectorAll('body > .toast')].reduce((y, x) => Math.max(y, window.innerHeight - x.getBoundingClientRect().top), 0);
  if (up) el.style.bottom = (up + 8) + 'px';   // stack above one that is still showing — never two on top of each other
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}
/** a toast with one action ("Open") */
function toastAct(msg, label, fn, ms = 5000) {
  document.querySelectorAll('.toast.act').forEach((x) => x.remove());
  const el = h('div', { class: 'toast act', role: 'status' }, h('span', { text: msg }), h('button', { type: 'button', class: 'toast-btn', text: label, onclick: () => { el.remove(); fn(); } }));
  document.body.append(el); setTimeout(() => el.remove(), ms);
}
function modal(build, cls = '') {
  return new Promise((resolve) => {
    let done = false;
    const entry = { onBack: () => { if (!done) { done = true; bg.remove(); document.removeEventListener('keydown', esc); resolve(null); } } };
    const close = (v) => { if (done) return; done = true; bg.remove(); document.removeEventListener('keydown', esc); popNav(entry); resolve(v); };
    const esc = (e) => { if (e.key === 'Escape') close(null); };
    const box = h('div', { class: 'modal ' + cls, role: 'dialog', 'aria-modal': 'true' });
    const bg = h('div', { class: 'modal-bg', onclick: (e) => { if (e.target === bg) close(null); } }, box);
    build(box, close);
    document.body.append(bg);
    document.addEventListener('keydown', esc);
    pushNav(entry);
    const f = box.querySelector('input,button'); if (f) f.focus();
  });
}
const confirmBox = (title, body, yes, no) => modal((box, close) => box.append(h('h3', { text: title }), body ? h('p', { class: 'muted', text: body }) : null,
  h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: no, onclick: () => close(false) }), h('button', { class: 'btn btn-primary', text: yes, onclick: () => close(true) }))));


// ══════════ Back button / back gesture (Android, browsers, the installed app): navigate INSIDE the app ══════════
// Every screen or overlay that "Back" should close pushes one history entry with an onBack action. The ← arrows call
// history.back(), so they share this logic. A closed-by-itself overlay removes its entry quietly. At the Chat list,
// Back asks once ("Press back again to exit") and only a second Back within 2 s leaves.
const navStack = [];
let navQueue = 0, navBusy = false, navReady = false, lastExitToast = 0;
// quiet steps back (an overlay closed itself, a tab switch): one history.back() at a time — browsers drop overlapping ones
let navWaiters = [];
function quietBack(n) { navQueue += n; const p = new Promise((r) => navWaiters.push(r)); if (!navBusy) navStep(); return p; }
function navStep() { if (navQueue > 0) { navQueue--; navBusy = true; try { history.back(); } catch (_) { navBusy = false; navQueue = 0; navSettled(); } } else { navBusy = false; navSettled(); } }
function navSettled() { const w = navWaiters; navWaiters = []; w.forEach((r) => r()); }
/** wait until our own quiet steps are done (before pushing a new entry) */
const navIdle = () => (navBusy || navQueue ? new Promise((r) => navWaiters.push(r)) : Promise.resolve());
function navInit() {
  if (navReady) return; navReady = true;
  try { history.replaceState({ sx: 'root' }, ''); history.pushState({ sx: 'home' }, ''); } catch (_) {}
  window.addEventListener('popstate', onNavPop);
}
function pushNav(entry) {
  if (!navReady) return entry;
  navStack.push(entry);
  navIdle().then(() => { if (navStack.includes(entry)) try { history.pushState({ sx: 'nav', n: navStack.length }, ''); } catch (_) {} });
  return entry;
}
/** the screen/overlay closed by itself (a button): drop its history entry without running onBack */
function popNav(entry) {
  const i = navStack.lastIndexOf(entry); if (i < 0) return Promise.resolve();
  const n = navStack.length - i;
  navStack.splice(i);
  return quietBack(n);
}
/** leaving to a top-level tab: forget every open screen entry at once */
function clearNav() { if (!navStack.length) return; const n = navStack.length; navStack.length = 0; quietBack(n); }
function onNavPop() {
  if (navBusy) { navStep(); return; }   // one of our own quiet steps
  const top = navStack.pop();
  if (top) { try { top.onBack(); } catch (_) {} return; }
  // no screen open: a tab → the Chat tab; the Chat list → "press back again to exit"
  if (view !== 'chat' || current || (rc && rc.mounted)) { navIdle().then(() => { try { history.pushState({ sx: 'home' }, ''); } catch (_) {} }); return go('chat', { force: true }); }
  if (Date.now() - lastExitToast < 2000) { try { history.back(); } catch (_) {} return; }   // the second Back: leave
  lastExitToast = Date.now();
  toast(t('backAgainToExit'), 2000);
  navIdle().then(() => { try { history.pushState({ sx: 'home' }, ''); } catch (_) {} });
}
const navBack = () => { if (navStack.length) history.back(); else go(view === 'chat' ? 'chat' : view, { force: true }); };

/** A small popover menu under a ⋮ button: items [{ label, icon, onclick, danger }] */
function popMenu(anchor, items) {
  document.querySelectorAll('.pop').forEach((p) => p.remove());
  const menu = h('div', { class: 'pop', role: 'menu' }, ...items.filter(Boolean).map((it) => h('button', { type: 'button', role: 'menuitem', class: it.danger ? 'danger' : null,
    onclick: () => { close(); it.onclick(); } }, it.svg ? h('span', { class: 'ic ic-svg', svg: it.svg }) : h('span', { class: 'ic', text: it.icon || '' }), it.sub ? h('span', { class: 'pm-l' }, it.label, h('small', { class: 'pm-sub', text: it.sub })) : it.label)));
  const r = anchor.getBoundingClientRect();
  menu.style.top = Math.round(r.bottom + 6) + 'px';
  menu.style.right = Math.max(8, Math.round(window.innerWidth - r.right)) + 'px';
  let gone = false;
  const entry = pushNav({ onBack: () => { if (gone) return; gone = true; menu.remove(); document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', esc); } });
  const close = () => { if (gone) return; gone = true; menu.remove(); document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', esc); popNav(entry); };
  const out = (e) => { if (!menu.contains(e.target) && e.target !== anchor) close(); };
  const esc = (e) => { if (e.key === 'Escape') { close(); anchor.focus(); } };
  setTimeout(() => { document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', esc); });
  document.body.append(menu);
  const first = menu.querySelector('button'); if (first) first.focus();
  return close;
}
const GOOD_CHAT_MSGS = 15;   // 2.7
const ICON_PERSON_PLUS = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1"/><path d="M19 8v6M16 11h6"/></svg>';
const ICON_PERSON_CHECK = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1"/><path d="M16 11l2 2 4-4"/></svg>';
const moreBtn = (items) => { const b = h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': t('more'), 'aria-haspopup': 'menu', text: '⋮' }); b.addEventListener('click', () => popMenu(b, items())); return b; };

/** A Mask avatar: one of our own SVG avatars (its id travels as "emoji") on its colour (index travels as "hue").
 *  Old friend cards from before Masks still carry an emoji + hue: those draw as the old coloured circle. */
export function avatar(p, size = 36) {
  const id = p && p.emoji;
  if (isAvatar(id)) return h('span', { class: 'avatar' + (isDancing(id) ? ' dance' : ''), 'aria-hidden': 'true', svg: avatarSvg(id, p.hue, size) });
  const hue = Number(p && p.hue);
  // a Mask colour index (0–11) or an old friend card's hue (0–359)
  const bg = Number.isInteger(hue) && hue >= 0 && hue < COLORS.length ? COLORS[hue] : `hsl(${Number.isFinite(hue) ? hue : 150} 55% 45%)`;
  // an old friend card's emoji draws as it is; anything else (an unknown avatar id, nothing) → the name's initials, never a raw word
  const isEmoji = typeof id === 'string' && id.length <= 8 && !/[A-Za-z0-9]/.test(id) && /\p{Extended_Pictographic}/u.test(id);
  const label = isEmoji ? id : initials(p && p.nick);
  const fs = isEmoji ? 20 : 15;
  return h('span', { class: 'avatar', 'aria-hidden': 'true', svg: `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="${bg}"/><text x="20" y="${isEmoji ? 27 : 25}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="#fff" font-family="system-ui, sans-serif">${escHtml(label)}</text></svg>` });
}
/** 1–3 emoji and nothing else → shown big, without a bubble */
function isEmojiOnly(text) { if (!text || text.length > 24) return false; const s2 = text.replace(/\s+/g, ''); if (/[\p{L}\p{N}]/u.test(s2)) return false; const n = (s2.match(/\p{Extended_Pictographic}(\u200d\p{Extended_Pictographic}|\ufe0f|\p{Emoji_Modifier})*/gu) || []).length; return n >= 1 && n <= 3 && s2.replace(/\p{Extended_Pictographic}|\u200d|\ufe0f|\p{Emoji_Modifier}|\p{Regional_Indicator}/gu, '') === ''; }
/** "SilentTiger#4821" → "ST"; "নীলবাঘ#1234" → "নী"; nothing → "?" */
function initials(nick) {
  const name = String(nick || '').split('#')[0].trim();
  if (!name) return '?';
  const caps = name.match(/\p{Lu}/gu);
  if (caps && caps.length >= 2) return caps[0] + caps[1];
  return [...name].slice(0, name.match(/^\p{Script=Bengali}/u) ? 2 : 1).join('').toUpperCase();
}
const escHtml = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── my Mask (made by the server on the first visit; kept in this browser — no login, no PIN, no recovery) ──
let MASK = LS.get('stranger_mask');
/** G7: the game leaderboards (weekly + all time) and my points / rank */
async function gameBoard() {
  try { return await (await fetch((config.api || '') + '/api/games/board', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, lang: getLang() }), signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined })).json(); } catch (_) { return { ok: false }; }
}
async function ensureMask() {
  try {
    const r = await (await fetch((config.api || '') + '/api/mask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, lang: getLang() }), signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined })).json();
    if (r && r.ok && r.mask) { const had = MASK && MASK.code; MASK = r.mask; LS.set('stranger_mask', MASK); refreshMeTab(); if (!had && view === 'link' && !current && !(rc && rc.mounted)) go('link', { force: true }); }   // (the Guess Me screen drawn before the Mask arrived: its link shows now)
  } catch (_) {}
  return MASK;
}
async function updateMask(change) {
  try {
    const r = await (await fetch((config.api || '') + '/api/mask/update', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, ...change }) })).json();
    if (r && r.ok && r.mask) { MASK = r.mask; LS.set('stranger_mask', MASK); refreshMeTab(); return { ok: true }; }
    return { ok: false, error: (r && r.error) || 'connError' };
  } catch (_) { return { ok: false, error: 'connError' }; }
}

// ── active status (from the friend objects' heartbeats; nothing for people who hide it — and hidden people see nothing) ──
function activeText(friend) {
  if (state.hiddenMe) return '';
  if (state.presence && state.presence[friend]) return t('activeNow');
  const last = state.lastSeen && state.lastSeen[friend];
  if (!last) return '';
  const min = Math.max(1, Math.round((Date.now() - last) / 60000));
  if (min < 60) return t('activeMin', min);
  const hr = Math.round(min / 60);
  if (hr < 24) return t('activeHr', hr);
  if (hr < 48) return t('activeYesterday');
  return '';
}
function avWithDot(f, size) { return h('span', { class: 'av-wrap', 'data-friend': f.friend }, avatar(f, size), state.presence && state.presence[f.friend] && !state.hiddenMe ? h('span', { class: 'on-dot', 'aria-label': t('activeNow') }) : null); }
function refreshPresence() {
  document.querySelectorAll('.act[data-friend]').forEach((x) => { x.textContent = activeText(x.dataset.friend); x.classList.toggle('on', !!(state.presence && state.presence[x.dataset.friend])); });
  document.querySelectorAll('.av-wrap[data-friend]').forEach((w) => { const on = !!(state.presence && state.presence[w.dataset.friend]) && !state.hiddenMe; let d = w.querySelector('.on-dot'); if (on && !d) w.append(h('span', { class: 'on-dot', 'aria-label': t('activeNow') })); if (!on && d) d.remove(); });
  if (state.drawStrip) state.drawStrip();
  refreshMeTab();
}
function refreshMeTab() { const ti = document.querySelector('.tabs [data-tab="settings"] .ti'); if (!ti || !MASK) return; ti.className = 'ti ti-av'; ti.textContent = ''; ti.append(avatar(meCard(), 24)); if (settings.get('onlineStatus') !== false) ti.append(h('span', { class: 'on-dot me-dot', 'aria-hidden': 'true' })); }
const regionLabel = (r) => t('whoToMeet') + ': ' + (r === 'bd' ? '🇧🇩 ' + t('onlyBd') : '🌍 ' + t('worldwide')) + ' ▾';
const maskErr = (code) => (t('maskErr.' + code) === 'maskErr.' + code ? t('connError') : t('maskErr.' + code));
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
/** admin stats: a page event, counts only (no text, no names) — see /hit on the worker */
function hitStat(k) { try { const b = config && (config.friendApi || config.api); if (b && navigator.sendBeacon) navigator.sendBeacon(b + '/hit?k=' + k); } catch (_) {} }
window.addEventListener('appinstalled', () => hitStat(SITE_MODE === 'gm' ? 'install_gm' : 'install_st'));
async function loadConfig() {
  try {
    const r = await fetch('/api/stranger-config', { cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined });
    config = await r.json();
  } catch (_) { /* keep the last good config */ }
  if (config && config.backend) {
    const lastB = LS.get('stranger_backend');
    if (lastB && lastB !== config.backend) ga('stranger_backend_switch', { backend: config.backend });
    LS.set('stranger_backend', config.backend);
  }
  return config;
}
// ══════════ Part E — no bots: Cloudflare Turnstile once → a signed "human ticket" (12 h) on every socket ══════════
// Real people are never punished for pasting or typing fast. Scripts that skip the website have no ticket.
const HUMAN_KEY = 'stranger_human';
// a tap / key on this page — or on the page of ours this tab just came from (the visitor page's Live chat, a group's
// Join, the landing's Start: sessionStorage 'pf_it', this tab only), or a notification tap — counts as a person being here
const NOTIF_OPEN = /[?&](friend|group|lchat|call|missed|messages|inbox|notifications)(=|&|$)/.test(location.search);
let humanInteracted = NOTIF_OPEN || (() => { try { return sessionStorage.getItem('pf_it') === '1'; } catch (_) { return false; } })();
const interactWaiters = [];
for (const ev of ['pointerdown', 'keydown', 'touchstart', 'focusin']) window.addEventListener(ev, () => {
  if (!humanInteracted) { humanInteracted = true; try { sessionStorage.setItem('pf_it', '1'); } catch (_) {} }
  while (interactWaiters.length) interactWaiters.shift()();
}, { capture: true, passive: true });
/** wait (at most ms) for the first tap / key on a page opened without one, so the check can stay invisible */
const waitInteraction = (ms) => (humanInteracted ? Promise.resolve() : new Promise((r) => { const t0 = setTimeout(r, ms); interactWaiters.push(() => { clearTimeout(t0); r(); }); }));
const humanTicket = () => { const x = LS.get(HUMAN_KEY); return x && x.device === DEVICE && x.exp > Date.now() + 60000 ? x.ticket : null; };
const humanSignals = () => ({ wd: navigator.webdriver === true, hl: /HeadlessChrome/.test(navigator.userAgent), it: humanInteracted });
let turnstileScript = null, humanP = null;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!turnstileScript) turnstileScript = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true;
    s.onload = () => res(window.turnstile); s.onerror = () => { turnstileScript = null; rej(new Error('turnstile')); };
    document.head.append(s);
  });
  return turnstileScript;
}
/** one Turnstile token, run silently in the background (interaction-only + execute): nothing shows unless Cloudflare
 *  itself asks for a tick — then a small centered card with the box, gone the moment it passes (hard = show the box;
 *  quiet = never ask: a failure just returns null) */
async function turnstileToken(siteKey, hard, quiet = false) {
  let ts = null;
  for (let i = 0; i < 2 && !ts; i++) { try { ts = await loadTurnstile(); } catch (_) { await new Promise((r) => setTimeout(r, 1200)); } }   // one silent retry
  for (let attempt = 0; ; attempt++) {
    if (!ts) { if (quiet || !(await retrySheet())) return null; try { ts = await loadTurnstile(); } catch (_) { ts = null; } continue; }
    const tok = await new Promise((resolve) => {
      // the card exists from the start but is hidden (display:none); it only appears if Cloudflare needs a tick (the box is inside)
      const holder = h('div', { class: 'ts-holder' });
      const sheet = h('div', { class: 'ts-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('humanCheckTitle') },
        h('div', { class: 'ts-card' }, h('p', { class: 'ts-title', text: t('humanCheckTitle') }), holder,
          h('button', { type: 'button', class: 'ts-cancel', text: t('cancel'), onclick: () => finish(null) })));
      let done = false;
      const finish = (v) => { if (done) return; done = true; try { ts.remove(wid); } catch (_) {} sheet.remove(); resolve(v); };
      if (hard) sheet.classList.add('show');
      document.body.append(sheet);
      const wid = ts.render(holder, { sitekey: siteKey, appearance: hard ? 'always' : 'interaction-only', execution: 'execute', language: getLang() === 'bn' ? 'bn' : 'en',
        theme: document.documentElement.dataset.theme === 'light' ? 'light' : document.documentElement.dataset.theme === 'dark' || document.documentElement.dataset.site === 'gm' ? 'dark' : 'auto', size: 'flexible',
        'before-interactive-callback': () => sheet.classList.add('show'),
        'after-interactive-callback': () => sheet.classList.remove('show'),
        callback: (v) => finish(v), 'error-callback': () => finish(undefined), 'timeout-callback': () => finish(undefined) });
      try { ts.execute(holder); } catch (_) {}   // run it now, in the background, while the app shows its normal connecting state
    });
    if (tok !== undefined) return tok;            // a token, or null = Cancel
    if (attempt >= 1 && (quiet || !(await retrySheet()))) return null;   // failed twice → "Couldn't verify — tap to try again"
  }
}
function retrySheet() {
  return modal((box, close) => box.append(h('h3', { text: t('humanCheckTitle') }), h('p', { text: t('humanRetry') }),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('cancel'), onclick: () => close(false) }), h('button', { class: 'btn btn-primary', text: t('tryAgain'), onclick: () => close(true) }))));
}
/** Make sure this device holds a valid human ticket (no-op when Turnstile is off). → true when it does. */
function ensureHuman(force = false, { quiet = false } = {}) {
  if (!config || !config.turnstile) return Promise.resolve(true);
  if (!force && humanTicket()) return Promise.resolve(true);
  if (humanP) return humanP;
  humanP = (async () => {
    const post = (body) => fetch((config.api || '') + '/api/human', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, lang: getLang(), ...body }) })
      .then(async (r) => ({ ...(await r.json().catch(() => ({}))), status: r.status }))
      .catch(() => ({ ok: false, error: 'net' }));
    const save = (r) => { LS.set(HUMAN_KEY, { device: DEVICE, ticket: r.ticket, exp: r.exp }); setTimeout(() => { try { ensureFriendSocket(); } catch (_) {} }, 0); return true; };
    const test = LS.get('stranger_test_key');   // our own automated tests only (a private value; never in the page)
    if (test) { const r = await post({ test }); if (r.ok) return save(r); }
    const preview = /\.vercel\.app$/.test(location.hostname);
    const siteKey = preview ? '1x00000000000000000000AA' : config.turnstile;   // Cloudflare's official test key on previews
    await waitInteraction(5000);   // a page opened with no tap yet (rare now): give the person a moment, so no box is needed
    for (let tries = 0, hard = false; tries < 3; tries++) {
      const token = await turnstileToken(siteKey, quiet ? false : hard, quiet);
      if (!token) return false;
      const r = await post({ token, preview, sig: humanSignals() });
      if (r.ok) { ga('stranger_human_ok'); return save(r); }
      if (r.error === 'automation' || r.error === 'not_allowed') { toast(t('humanFailed'), 4000); return false; }
      // A server rejection means this token cannot be used. Reopening Turnstile automatically just
      // gives the person the same failing loop; let them retry from Start after showing the failure.
      if (r.error === 'challenge' || r.error === 'challenge_hard') { toast(t('humanRetry'), 4000); return false; }
      if (r.error === 'human_unavailable' || r.error === 'net' || r.status >= 500) { toast(t('connError'), 5000); return false; }
      hard = true;
    }
    return false;
  })().finally(() => { humanP = null; });
  return humanP;
}

const wsUrl = (base, path, params = {}) => {
  const u = new URL(base + path);
  u.searchParams.set('device', DEVICE); u.searchParams.set('age', '18');
  if (humanTicket()) u.searchParams.set('ticket', humanTicket());
  u.searchParams.set('lang', getLang());
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, v);
  return u.toString();
};

// Sockets that heal themselves. A close the server meant (refused, banned, kicked, "matched", a newer tab of the same
// device, a normal 1000) is final; anything else (1001 going away, 1006 dropped, 1011/1012 restarts) reconnects with
// backoff — at once when the phone comes back online or the tab becomes visible again. Frames sent while it is down
// are queued and go out on reconnect. Events: open (every connect), reopen, drop, close (final), plus each frame type.
const live = new Set();
const FINAL = new Set([1000, 1008, 4000, 4001, 4002, 4003, 4004]);
// Back online or back on screen (a phone unlocked, the app reopened): check every socket now — a dead one is replaced
// at once instead of waiting for the browser to notice (that can take 10 s or more).
window.addEventListener('online', () => live.forEach((s) => s.check(true)));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') live.forEach((s) => s.check(false)); });
// Every socket reconnects by itself: backoff 0.5 s, 1 s, 2 s, 4 s, 8 s …; the server resumes the same chat / group (1-to-1:
// a 60 s grace on the server; messages not confirmed go out again, ids make repeats harmless). Before each (re)connect a
// fresh human ticket is fetched if the old one expired (an expired ticket used to make every reconnect fail for good).
// opts.where = 'chat' | 'group' | 'match' | 'friend' … (only for the disconnect analytics)
const dropSent = new Map();
function logDrop(where, code, aliveMs) {
  const k = where + ':' + code, now = Date.now();
  if (now - (dropSent.get(k) || 0) < 60000) return;   // at most one per kind and close code a minute
  dropSent.set(k, now);
  ga('ws_disconnect', { where: where || 'other', code: String(code), alive_s: Math.round(aliveMs / 1000), app: standalone() ? 'app' : 'browser', online: navigator.onLine ? 'yes' : 'no', visible: document.visibilityState });
}
/** what to show while a socket is down: nothing for the first 4 s, then "Reconnecting…", and "Connection lost" only when
 *  offline or after 30 s (it keeps trying all the while) */
function downText(sock) {
  const d = sock.downFor;
  if (!d) return null;
  if (!navigator.onLine || d >= 30000) return t('connLost');
  return d >= 4000 ? t('reconnecting') : null;
}
/** call fn every second while the socket is down (and once when it's back) */
function whileDown(sock, fn) {
  let iv = null;
  sock.on('drop', () => { if (!iv) iv = setInterval(() => { fn(); if (!sock.downFor) { clearInterval(iv); iv = null; } }, 1000); fn(); });
  sock.on('open', () => { clearInterval(iv); iv = null; fn(); });
}
function connect(url, opts = {}) {
  const handlers = {};
  let ws = null, ping = null, byUs = false, tries = 0, timer = null, queue = [], downSince = 0, slowDown = false, lastSeen = 0, probe = null, openedAt = 0, everOpen = false;
  const emit = (t, f) => (handlers[t] || []).forEach((fn) => { try { fn(f); } catch (e) { console.error(e); } });
  const api = {
    get ws() { return ws; },
    get up() { return !!ws && ws.readyState === 1; },
    /** how long this socket has been down (0 = up) */
    get downFor() { return downSince ? Date.now() - downSince : 0; },
    on(t, fn) { (handlers[t] = handlers[t] || []).push(fn); return api; },
    send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); else if (opts.reconnect && !byUs && o.t !== 'typing' && o.t !== 'ping') queue.push(o); },
    close() { byUs = true; clearTimeout(timer); live.delete(api); try { if (ws) ws.close(1000); } catch (_) {} },
    retryNow() { if (timer && !byUs) { clearTimeout(timer); timer = null; open(); } },
    /** is it still alive? waiting to retry → retry now; silent too long (or `hard`) → replace it; else ping and replace it if nothing comes back in 4 s */
    check(hard) {
      if (byUs || !opts.reconnect) return;
      if (timer) return api.retryNow();
      if (!ws || ws.readyState !== 1 || hard || Date.now() - lastSeen > 30000) return kill();
      try { ws.send('{"t":"ping"}'); } catch (_) { return kill(); }
      const t0 = Date.now(); clearTimeout(probe);
      probe = setTimeout(() => { if (lastSeen < t0 && !byUs) kill(); }, 4000);
    },
    /** give up on this socket now (dead or half-open) and connect again; the server resumes the session */
    kill() { kill(); },
  };
  function kill() {
    if (byUs || !opts.reconnect || !ws) return;
    const old = ws; clearInterval(ping); clearTimeout(probe);
    old.onopen = old.onmessage = old.onclose = old.onerror = null;
    try { old.close(4999, 'replaced'); } catch (_) {}
    if (!downSince) downSince = Date.now();
    logDrop(opts.where, 'dead', Date.now() - openedAt);
    emit('drop', { code: 4999 });
    clearTimeout(timer); timer = null;
    tries = Math.max(tries, 1);   // so the next open counts as a reconnect ("reopen": unconfirmed messages go out again)
    open();
  }
  async function open() {
    timer = null;
    if (byUs) return;
    lastSeen = Date.now();
    // an expired human ticket (12 h, or 10 min after an outage / bot reports): get a fresh one first, never reconnect with the old one
    if (config && config.turnstile && !humanTicket()) {
      const ok = await ensureHuman().catch(() => false);
      if (byUs) return;
      if (!ok) { if (!downSince) downSince = Date.now(); timer = setTimeout(open, 5000); return; }
    }
    try { const u = new URL(url); const tk = humanTicket(); if (tk) u.searchParams.set('ticket', tk); else u.searchParams.delete('ticket'); if (everOpen) u.searchParams.set('resume', '1'); url = u.toString(); } catch (_) {}
    ws = new WebSocket(url);
    ws.onopen = () => {
      const again = tries > 0 || everOpen; tries = 0; downSince = 0; openedAt = Date.now(); everOpen = true;
      // heartbeat: the server answers every ping; nothing heard for 35 s = a dead socket → replace it
      ping = setInterval(() => { if (ws.readyState !== 1) return; if (opts.reconnect && Date.now() - lastSeen > 35000) return kill(); ws.send('{"t":"ping"}'); }, 15000);
      emit('open');
      if (again) emit('reopen');
      const q = queue; queue = []; q.forEach((o) => ws.send(JSON.stringify(o)));
    };
    ws.onmessage = (e) => {
      lastSeen = Date.now();
      let f; try { f = JSON.parse(e.data); } catch (_) { return; }
      if (f.v && f.v !== PROTO) return;
      if (opts.reconnect && f.t === 'error' && f.code === 'slow_down') { slowDown = true; return; }   // too many new sockets from this network: wait, then retry
      if (f.t === 'challenge' || (f.t === 'error' && f.code === 'human_required')) { LS.set(HUMAN_KEY, null); if (f.t === 'challenge') ensureHuman(true); return; }   // (human_required: the next open() fetches a new ticket first)
      emit(f.t, f); emit('*', f);
    };
    ws.onclose = (e) => {
      clearInterval(ping);
      if (!byUs) logDrop(opts.where, e.code, openedAt ? Date.now() - openedAt : 0);
      if (e.code === 4001 && !byUs) { live.delete(api); emit('replaced', e); emit('close', e); return; }   // the same chat opened in another tab / the app
      if (slowDown && !byUs) { slowDown = false; if (!downSince) downSince = Date.now(); emit('drop', e); timer = setTimeout(open, 4000 + Math.random() * 4000); return; }
      const giveUp = opts.giveUpMs && downSince && Date.now() - downSince > opts.giveUpMs;
      if (!byUs && opts.reconnect && !FINAL.has(e.code) && !giveUp) {
        if (!downSince) downSince = Date.now();
        emit('drop', e);
        timer = setTimeout(open, Math.min(8000, 500 * 2 ** tries++) + Math.random() * 250);
        return;
      }
      live.delete(api);
      emit('close', e);
    };
  }
  if (opts.reconnect) live.add(api);
  open();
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
// 👀 someone's link page → "Live chat" / "Leave a message": a visitor needs no account. While VISITOR is set the app shows
// only that: no tabs, no 🔔, no "your link" / inbox — the way back to their page, and "Make my own link" (which ends it)
let VISITOR = null;   // { link, handle } of the link being visited
let view = 'chat', current = null;   // current = a session that ends when you leave the screen (queue, group chat)
let rc = null;                        // the random 1-to-1 chat: keeps running while you look at other tabs
const state = { friendSock: null, friends: [], requests: [], you: null, presence: {}, openFriend: null, amsgUnread: 0, lconvs: LS.get('stranger_lconvs', []) || [], openLink: null };
// 🔗 saved link chats (the server's list: who, when, unread — never the messages) + the requests waiting at my link
const LCX = () => lcStr(getLang());
const lcUnread = () => (state.lconvs || []).reduce((a, c) => a + (Number(c.unread) || 0), 0);
const knockReqs = () => notices.list().filter((n) => n.kind === 'knock');
const inboxBadge = () => lcUnread() + (state.amsgUnread || 0) + knockReqs().length;

const unread = { get: () => LS.get('stranger_unread', {}), add(k) { const u = this.get(); u[k] = (u[k] || 0) + 1; LS.set('stranger_unread', u); }, clear(k) { const u = this.get(); if (u[k]) { delete u[k]; LS.set('stranger_unread', u); } }, total() { return Object.values(this.get()).reduce((a, b) => a + b, 0); } };
// group notifications: "N new messages" per group while you aren't in it (kept on this device; cleared when you open it)
const gunread = {
  all() { const o = LS.get('stranger_gunread', {}); return o && typeof o === 'object' ? o : {}; },
  get(id) { return Number(this.all()[id]) || 0; },
  add(id, n) { const o = this.all(); o[id] = Math.min(999, (Number(o[id]) || 0) + Math.max(1, Number(n) || 1)); LS.set('stranger_gunread', o); },
  clear(id) { const o = this.all(); if (o[id]) { delete o[id]; LS.set('stranger_gunread', o); } },
  total() { return Object.entries(this.all()).filter(([id]) => LS.get('stranger_group_' + id)).reduce((a, [, n]) => a + (Number(n) || 0), 0); },
};
let inGroup = null;   // the group open on screen right now (its messages never count as unread)
const mutedGroups = () => Object.keys(localStorage).filter((k) => k.startsWith('stranger_mute_') && LS.get(k)).map((k) => k.slice('stranger_mute_'.length)).filter((id) => /^[a-z0-9]{6,32}$/.test(id));
const syncGroupMutes = () => { try { state.friendSock && state.friendSock.send({ t: 'settings', gmute: mutedGroups() }); } catch (_) {} };
const chatBadge = () => unread.total() + gunread.total() + (rc && !rc.mounted ? rc.unread : 0);

function shell() {
  activeComposer = null;
  root.innerHTML = '';
  root.hidden = false;
  root.className = 'app';
  const tabs = h('nav', { class: 'tabs', 'aria-label': 'Stranger' },
    ...(SITE_MODE === 'gm' ? [['link', '👀'], ['settings', '🙂']] : [['chat', '💬'], ['link', '👀'], ['rooms', '👥'], ['settings', '🙂']]).map(([v, icon]) =>
      h('button', { type: 'button', 'data-tab': v, 'aria-current': view === v ? 'page' : null, onclick: () => go(v) }, (v === 'settings' && MASK ? h('span', { class: 'ti ti-av' }, avatar(meCard(), 24), settings.get('onlineStatus') !== false ? h('span', { class: 'on-dot me-dot', 'aria-hidden': 'true' }) : null) : h('span', { class: 'ti', text: icon })), t('tabs.' + v), h('span', { class: 'tab-badge', hidden: true }))));
  // desktop rail only: theme toggle + settings shortcut at the bottom (Phase 0); the phone bar keeps its 4 items
  const dark = () => (document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
  tabs.append(h('div', { class: 'rail-tools' },
    h('button', { type: 'button', class: 'rail-btn', 'aria-label': t('themeToggle'), title: t('themeToggle'), text: dark() ? '☀️' : '🌙', onclick: (e) => { settings.set('theme', dark() ? 'light' : 'dark'); applyTheme(); e.currentTarget.textContent = dark() ? '☀️' : '🌙'; } }),
    h('button', { type: 'button', class: 'rail-btn', 'aria-label': t('settingsShortcut'), title: t('settingsShortcut'), text: '⚙️', onclick: () => go('settings') })));
  if (SITE_MODE === 'gm') root.classList.add('gm-site');
  tabs.querySelector('[data-tab="chat"]')?.append(h('span', { class: 'live-badge', text: t('liveBadge'), hidden: true }));
  if (VISITOR) { root.classList.add('gm-visitor'); root.append(h('div', { class: 'view', id: 'view' })); document.body.style.overflow = 'hidden'; return; }   // a visitor: no tabs
  root.append(h('div', { class: 'view', id: 'view' }), tabs);
  document.body.style.overflow = 'hidden';
  refreshBadges();
}
function refreshBadges() {
  { const lb = root.querySelector('.tabs [data-tab="chat"] .live-badge'); if (lb) lb.hidden = !(rc && rc.active() && !rc.ended); }   // "Live" while a random chat is on
  const n = chatBadge(), b = root.querySelector('.tabs [data-tab="chat"] .tab-badge');
  if (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n); }
  const g = gunread.total(), gb = root.querySelector('.tabs [data-tab="rooms"] .tab-badge');
  if (gb) { gb.hidden = !g; gb.textContent = g > 99 ? '99+' : String(g); }
  { const u = state.amsgUnread || 0, ib = inboxBadge(), lb2 = root.querySelector('.tabs [data-tab="link"] .tab-badge'); if (lb2) { lb2.hidden = !ib; lb2.textContent = ib > 99 ? '99+' : String(ib); }
    document.querySelectorAll('.amsg-badge').forEach((x) => { x.hidden = !u; x.textContent = u > 99 ? '99+' : String(u); });
    document.querySelectorAll('.inbox-badge').forEach((x) => { x.hidden = !ib; x.textContent = ib > 99 ? '99+' : String(ib); });
    const tb = { chat: lcUnread(), msg: u, req: knockReqs().length };
    document.querySelectorAll('[data-lcbadge]').forEach((x) => { const n = tb[x.dataset.lcbadge] || 0; x.hidden = !n; x.textContent = n > 99 ? '99+' : String(n); }); }
  const k = notices.unread();
  try { const all = n + g + inboxBadge(); if (navigator.setAppBadge) { if (all) navigator.setAppBadge(all); else navigator.clearAppBadge(); } } catch (_) {}   // the number on the app icon
  document.querySelectorAll('.bell .badge').forEach((x) => { x.hidden = !k; x.textContent = k > 99 ? '99+' : String(k); });
}
async function go(v, opts = {}) {
  if (SITE_MODE === 'gm' && v !== 'link' && v !== 'settings') v = 'link';   // guessme.parafree.app: the Guess Me app only
  if (v === 'confess') v = 'chat';   // Confess is retired (2026-12-29): any old way in lands on Chat
  clearNav();
  if (current) {   // a group chat or a search ends when you leave it (a group chat asks first)
    if (current.active && current.active() && !opts.force && !(await confirmBox(t('leaveTitle'), t('leaveBody'), t('yesLeave'), t('stay')))) return;
    try { current.end(); } catch (_) {}
  }
  if (rc) rc.unmount();
  if (state.closeFriendGame) { try { state.closeFriendGame(); } catch (_) {} state.closeFriendGame = null; }
  state.openFriend = null; state.openLink = null;
  view = v; current = null;
  shell();
  if (VISITOR) return visitorHome();
  ({ link: linkView, chat: inbox, rooms: roomsView, friends: friendsView, settings: settingsView }[v] || inbox)(opts);
}
const viewEl = () => $('#view');
const bellBtn = () => h('button', { type: 'button', class: 'icon-btn ghost bell', 'aria-label': t('notifications'), onclick: () => openNotices() }, h('span', { text: '🔔', 'aria-hidden': 'true' }), h('span', { class: 'badge', hidden: true }));
/** The bar of a top-level screen (Chats, Group Chats, Friends, Settings): title + 🔔 */
// The bar of the main tabs: the Stranger logo + name + a live "● N online" (the tab's name is in the bottom nav), and 🔔
const LOGO = '<svg class="lg-mark" width="30" height="30" viewBox="0 0 64 64" aria-hidden="true"><style>.lg-w{stroke:#13261E}@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .lg-g{fill:#4ADE9E}:root:not([data-theme=light]) .lg-r{fill:#FF6B6F}:root:not([data-theme=light]) .lg-w{stroke:#F2FBF6}}:root[data-theme=dark] .lg-g{fill:#4ADE9E}:root[data-theme=dark] .lg-r{fill:#FF6B6F}:root[data-theme=dark] .lg-w{stroke:#F2FBF6}</style><defs><linearGradient id="amg" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#12936A"/><stop offset="1" stop-color="#0A6B4A"/></linearGradient><mask id="amm" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/><path d="M35 21H48A13 13 0 0 1 61 34V37A13 13 0 0 1 48 50H39L26.2 59.4Q24.4 60.6 24.9 58.6L27.6 48.8A13 13 0 0 1 22 37V34A13 13 0 0 1 35 21Z" fill="#000" stroke="#000" stroke-width="6" stroke-linejoin="round"/></mask></defs><path class="lg-g" d="M16 5H28A13 13 0 0 1 41 18V21A13 13 0 0 1 28 34H20L7.2 43.4Q5.4 44.6 5.9 42.6L8.6 32.8A13 13 0 0 1 3 21V18A13 13 0 0 1 16 5Z" fill="url(#amg)" mask="url(#amm)"/><path class="lg-r" d="M35 21H48A13 13 0 0 1 61 34V37A13 13 0 0 1 48 50H39L26.2 59.4Q24.4 60.6 24.9 58.6L27.6 48.8A13 13 0 0 1 22 37V34A13 13 0 0 1 35 21Z" fill="#F2545B"/></svg>';
const knownConfig = () => { if (config) return config; try { const c = JSON.parse(localStorage.getItem('stranger_config') || 'null'); return c && c.configured ? c : null; } catch (_) { return null; } };
const liveCount = () => { const c = knownConfig(); return c && c.online != null ? (Number(c.online) < 5 ? t('onlineShort', 0) : t('onlineShort', Number(c.online).toLocaleString(getLang() === 'bn' ? 'bn-BD' : 'en-US'))) : t('connecting'); };   // below 5: "Online now 🟢" (2.4)
function refreshLiveCounts() {
  document.querySelectorAll('.live-count .n').forEach((x) => { x.textContent = liveCount(); });
  document.querySelectorAll('.who-line .online .n').forEach((x) => { const c = knownConfig(); x.textContent = c ? t('online', c.online || 0) : t('connecting'); });
}
function topBar(title, extra = []) {
  if (SITE_MODE === 'gm') {   // guessme.parafree.app: the Guess Me logo + name, the permanent 📲 Install pill, 🔔
    const el = h('div', { class: 'app-bar top-bar gm-bar' },
      h('div', { class: 'brand-bar', role: 'heading', 'aria-level': '1', 'aria-label': GM.name + ' · ' + title }, h('span', { class: 'logo', svg: gmLogo(30) }), h('div', { class: 'bt' }, h('b', { text: GM.name }))),
      ...extra, installState() === 'installed' ? null : h('button', { type: 'button', class: 'gm-install-pill', 'data-install': '', text: '📲 Install', onclick: () => installApp('gm_top') }), VISITOR ? null : bellBtn());
    return el;
  }
  const el = h('div', { class: 'app-bar top-bar' },
    h('div', { class: 'brand-bar', role: 'heading', 'aria-level': '1', 'aria-label': 'Stranger · ' + title },
      h('span', { class: 'logo', svg: LOGO }),
      h('div', { class: 'bt' }, h('b', { text: 'Stranger' }), h('small', { class: 'live-count' }, h('span', { class: 'pulse', 'aria-hidden': 'true' }), h('span', { class: 'n', text: liveCount() })))),
    ...extra, VISITOR ? null : bellBtn());
  setTimeout(refreshBadges);
  return el;
}
/** Mask IDs: only the name is shown big ("SilentTiger"); the number ("#4821") small and grey under it — and only in the chat
 *  header, the profile card and the member list, never glued to the name in message lines or lists (Phase 0) */
const maskName = (n) => String(n || '').replace(/\s*#\d{4}$/, '');
const maskNum = (n) => { const m = /#(\d{4})$/.exec(String(n || '')); return m ? '#' + m[1] : ''; };
function bar(title, sub, left, right = []) {
  return h('div', { class: 'app-bar' }, left || null,
    h('div', { class: 'title' }, ...(Array.isArray(title) ? title : [h('div', {}, h('b', { text: title }), sub ? h('div', { class: 'sub', text: sub }) : null)])), ...right);
}
/** The header of a chat — minimal: [avatar] name / status line on the left, one ⋮ menu on the right. Nothing else. */
function chatBar({ av, name, num = '', status, menu, extra = [], back, nick }) {
  // nick: { key: () => chat key, plain?: () => the anonymous name for the rename sheet } — my private nickname shows instead, the anonymous name small underneath
  let orig = name;
  const nameEl = h('b', { text: name }), statusEl = h('div', { class: 'sub status', 'aria-live': 'polite', text: status || '' });
  const numEl = h('span', { class: 'mask-num', text: num, hidden: !num });
  const origEl = h('span', { class: 'nick-orig', hidden: true });
  const draw = () => {
    const n = nick ? Nicks.nickOf(nick.key()) : '';
    nameEl.textContent = n || orig; origEl.hidden = !n; origEl.textContent = n ? String(orig).replace(/^👀 /, '') + (num ? ' ' + num : '') : ''; numEl.hidden = !!n || !num;
  };
  if (nick) {
    const m0 = menu, unsub = Nicks.onNicks(() => (nameEl.isConnected ? draw() : unsub()));
    menu = () => [{ icon: '✏️', label: t('renameNick'), onclick: () => renameSheet(nick.key(), nick.plain ? nick.plain() : String(orig).replace(/^👀 /, '')) }, ...(m0 ? m0() : [])];
    draw();
  }
  // inside a conversation the bottom nav is hidden: ← goes back to the list
  const backBtn = h('button', { type: 'button', class: 'icon-btn ghost back-btn', 'aria-label': t('back'), text: '←', onclick: () => (navStack.length ? history.back() : back ? back() : go(view, { force: true })) });
  const el = h('div', { class: 'app-bar chat-bar' }, backBtn, av, h('div', { class: 'title' }, h('div', { class: 'tt' }, nameEl, h('div', { class: 'sub-row' }, origEl, numEl, statusEl))), ...extra.filter(Boolean), moreBtn(menu));
  return { el, setName: (n) => { orig = n; if (nick) draw(); else nameEl.textContent = n; }, setStatus: (s, cls) => { statusEl.textContent = s; statusEl.className = 'sub status' + (cls ? ' ' + cls : ''); } };
}
// the random chat header when nothing else is going on (2.8): no site-wide count here
const onlineText = () => t('chattingWith');
async function exitApp() {
  if (standalone() || /\/app\/?$/.test(location.pathname)) return go('chat', { force: true });   // the installed app never shows the landing page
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
window.addEventListener('beforeunload', (e) => { if ((rc && rc.active()) || (current && current.active && current.active())) { e.preventDefault(); e.returnValue = ''; } });

const timeOf = (at) => { try { return new Date(at).toLocaleTimeString(getLang() === 'bn' ? 'bn-BD' : [], { hour: 'numeric', minute: '2-digit' }); } catch (_) { return ''; } };
const whenOf = (at) => { const d = new Date(at), now = new Date(); return d.toDateString() === now.toDateString() ? timeOf(at) : d.toLocaleDateString(getLang() === 'bn' ? 'bn-BD' : [], { day: 'numeric', month: 'short' }); };
const snippet = (m) => (m.sticker ? '[' + t('sticker') + ']' : String(m.text || '').slice(0, 80));

// ── notifications (kept on this device; delivered live by the friend socket, web push when the app is closed) ──
const notices = {
  list: () => LS.get('stranger_notices', []),
  save(l) { LS.set('stranger_notices', l.slice(0, 100)); refreshBadges(); },
  unread() { return this.list().filter((n) => !n.read).length; },
  /** add or refresh one notification; `key` folds repeats (e.g. several messages from one friend) into one row */
  add(kind, data = {}, key = '') {
    const l = this.list(), k = key || kind + ':' + Date.now() + Math.random();
    const old = l.find((n) => n.key === k);
    if (old) { if (kind !== 'friend_msg' && old.kind === kind) return; old.at = Date.now(); old.read = false; old.count = (old.count || 1) + 1; Object.assign(old.data, data); l.sort((a, b) => b.at - a.at); }
    else l.unshift({ key: k, kind, data, at: Date.now(), read: false, count: 1 });
    this.save(l);
  },
  patch(key, data) { const l = this.list(), n = l.find((x) => x.key === key); if (n) { Object.assign(n.data, data); this.save(l); } },   // (no new alert: e.g. a request's visitor left the page)
  remove(key) { this.save(this.list().filter((n) => n.key !== key)); },
  read(key) { const l = this.list(); const n = l.find((x) => x.key === key); if (n) n.read = true; this.save(l); },
  readAll() { this.save(this.list().map((n) => ({ ...n, read: true }))); },
};
function noticeText(n) {
  const d = n.data || {};
  if (n.kind === 'friend_request') return t('nFriendRequest', d.nick || t('stranger'));
  if (n.kind === 'friend_msg') return t('nFriendMsg', { nick: d.nick || t('friends'), n: n.count || 1 });
  if (n.kind === 'friends_now') return t('nFriendsNow', d.nick || t('stranger'));
  if (n.kind === 'report_action') return t('nReportAction');
  if (n.kind === 'call_missed') return '📞 ' + t('nCallMissed', (state.friends.find((x) => x.friend === d.from) || {}).nick || t('friends'));
  if (n.kind === 'fgame') return '🎮 ' + t('fgameAsk', (state.friends.find((x) => x.friend === d.from) || {}).nick || t('friends'));
  if (n.kind === 'call_ask') return '📞 ' + t('callAskIn', (state.friends.find((x) => x.friend === d.from) || {}).nick || t('friends'));
  if (n.kind === 'group_invite') return t('nGroupInvite', { nick: (d.from && d.from.nick) || t('stranger'), title: d.title || t('privateGroup') });
  if (n.kind === 'knock') return n.data && n.data.src === 'confess' ? '🌙 ' + t('nKnockConfess') : n.data && n.data.src === 'reply' ? L().replied : t('nKnock');
  if (n.kind === 'knock_missed') return t('nKnockMissed');
  if (n.kind === 'group_warning') return t('nGroupWarning', { title: d.title || t('privateGroup'), date: new Date(d.deleteAt || Date.now()).toLocaleDateString() });
  return t('nGeneric');
}
function openNotices() {
  ga('stranger_notifications_open');
  return modal((box, close) => {
    const draw = () => {
      box.innerHTML = '';
      const l = notices.list();
      box.append(h('div', { class: 'sheet-head' }, h('h3', { text: t('notifications') }),
        l.some((n) => !n.read) ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: t('markAllRead'), onclick: () => { notices.readAll(); draw(); } }) : null));
      if (!l.length) box.append(h('p', { class: 'muted', text: t('noNotifications') }));
      box.append(h('div', { class: 'list notice-list' }, ...l.map((n) => {
        const d = n.data || {};
        const actions = n.kind === 'group_invite' ? h('div', { class: 'row-actions' },
          h('button', { type: 'button', class: 'btn btn-primary btn-sm', text: t('join'), onclick: (e) => { e.stopPropagation(); friendSock()?.send({ t: 'group_respond', group: d.group, id: d.id, join: true }); notices.remove(n.key); close(); } }),
          h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: t('noThanks'), onclick: (e) => { e.stopPropagation(); friendSock()?.send({ t: 'group_respond', group: d.group, id: d.id, join: false }); notices.remove(n.key); draw(); } }))
          : n.kind === 'knock' ? h('div', { class: 'row-actions' },
          h('button', { type: 'button', class: 'btn btn-primary btn-sm', text: '💬 ' + t('knockChat'), onclick: (e) => { e.stopPropagation(); close(); answerKnock(d.id); } }),
          h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: t('noThanks'), onclick: (e) => { e.stopPropagation(); declineKnock(d.id); draw(); } }))
          : n.kind === 'friend_request' ? h('div', { class: 'row-actions' },
          h('button', { type: 'button', class: 'btn btn-primary btn-sm', text: t('accept'), onclick: (e) => { e.stopPropagation(); friendSock()?.send({ t: 'friend_accept', from: d.friend }); notices.remove(n.key); ga('stranger_friend_add', { where: 'notification' }); draw(); } }),
          h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: t('decline'), onclick: (e) => { e.stopPropagation(); friendSock()?.send({ t: 'friend_decline', from: d.friend }); notices.remove(n.key); state.requests = state.requests.filter((r) => r.friend !== d.friend); draw(); } })) : null;
        return h('div', { class: 'item notice' + (n.read ? '' : ' unread'), role: 'button', tabindex: '0', onclick: () => { notices.read(n.key); close(); openNotice(n); } },
          h('span', { class: 'n-ic', text: { friend_request: '🤝', friend_msg: '💬', friends_now: '🎉', report_action: '🛡️', group_invite: '👥', group_warning: '⏳', knock: '👀', knock_missed: '👀' }[n.kind] || '🔔' }),
          h('span', { class: 'grow' }, h('span', { class: 'n-t', text: noticeText(n) }), h('small', { text: whenOf(n.at) }), actions));
      })));
      box.append(h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() })));
      refreshBadges();
    };
    draw();
  }, 'sheet');
}
function openNotice(n) {
  const d = n.data || {};
  if (n.kind === 'friend_msg') { const f = state.friends.find((x) => x.friend === d.friend); if (f) return openFriendChat(f); }
  const fr = state.friends.find((x) => x.friend === (d.friend || d.from));
  if (n.kind === 'fgame' && fr) { LS.set('stranger_fgame_' + fr.friend, Date.now()); return openFriendChat(fr); }
  if ((n.kind === 'friends_now' || n.kind === 'call_missed' || n.kind === 'call_ask') && fr) return openFriendChat(fr);
  if (n.kind === 'friend_request' || n.kind === 'friends_now') return go('friends');
  if (n.kind === 'report_action') return toast(t('nReportAction'), 4000);
  if (n.kind === 'knock') return answerKnock(d.id);
  if (n.kind === 'knock_missed') return go('link', { tab: 'req' });
  if (n.kind === 'group_warning' && d.group) return openRoom({ group: d.group });
}

// ── message list (shared by random chat, group chats, friend chats) ──
function messageList(opts) {
  // opts: { showNames, onReact(m, emoji), onReply(m), nameOf(m) → label for quotes, extraActions(m) }
  const list = h('div', { class: 'msgs', role: 'log', 'aria-live': 'polite' });
  const byId = new Map(), data = new Map(), mine = new Map();   // id → row, id → message, id → Set(my reactions)
  let lastRow = null, typingRow = null, seenEl = null;
  const nameOf = (m) => (m.mine ? t('you') : opts.nameOf ? opts.nameOf(m) : (m.who && m.who.nick) || t('stranger'));
  const scroll = () => { list.scrollTop = list.scrollHeight; hideNewPill(); };
  const atBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  const newPill = h('button', { type: 'button', class: 'new-pill', hidden: true, text: '↓ ' + t('newMessage'), onclick: () => list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' }) });
  function showNewPill() { if (!newPill.isConnected) list.append(newPill); else list.append(newPill); newPill.hidden = false; }
  function hideNewPill() { newPill.hidden = true; }
  list.addEventListener('scroll', () => { if (atBottom()) hideNewPill(); }, { passive: true });

  function picker(m, row, fromPress = false) {
    closePicker();
    const opened = fromPress ? Date.now() : 0;   // a long-press: its own finger-up must not close it
    const choose = (fn) => (ev) => { ev.preventDefault(); ev.stopPropagation(); closePicker(); fn(); };
    const bar = h('div', { class: 'react-bar', role: 'toolbar', 'aria-label': t('react') }, ...REACTIONS.map((e) => h('button', { type: 'button', text: e, 'aria-label': 'React ' + e,
      'aria-pressed': String(!!(mine.get(m.id) || new Set()).has(e)), onclick: choose(() => toggleReact(m, e)) })),
      opts.onReply ? h('button', { type: 'button', class: 'rp', 'aria-label': t('reply'), text: '↩', onclick: choose(() => opts.onReply(m)) }) : null,
      opts.extraActions ? opts.extraActions(m) : null, opts.ownerActions ? opts.ownerActions(m) : null);
    // a full-screen layer: a tap anywhere outside the bar closes it (ignoring the tap that ends the long-press)
    bar.addEventListener('click', (ev) => { if (ev.target.closest && ev.target.closest('.xa-pin')) setTimeout(closePicker, 0); });
    const layer = h('div', { class: 'react-layer' }, bar);
    layer.addEventListener('click', (ev) => { if (ev.target === layer && Date.now() - opened > 400) closePicker(); });
    layer.addEventListener('contextmenu', (ev) => ev.preventDefault());
    document.body.append(layer);
    const r = row.querySelector('.bubble, .sticker')?.getBoundingClientRect() || row.getBoundingClientRect();
    const bw = bar.offsetWidth, bh = bar.offsetHeight, vw = document.documentElement.clientWidth;
    let left = row.classList.contains('mine') ? r.right - bw : r.left;
    left = Math.max(8, Math.min(left, vw - bw - 8));
    let top = r.top - bh - 8; if (top < 8) top = r.bottom + 8;
    Object.assign(bar.style, { left: left + 'px', top: top + 'px' });
    row.classList.add('picking');
    const onKey = (ev) => { if (ev.key === 'Escape') closePicker(); };
    document.addEventListener('keydown', onKey);
    picker.open = { layer, row, onKey };
    bar.querySelector('button')?.focus({ preventScroll: true });
  }
  function closePicker() { if (picker.open) { picker.open.layer.remove(); picker.open.row.classList.remove('picking'); document.removeEventListener('keydown', picker.open.onKey); picker.open = null; } }
  /** my reaction: add it, or take it back if I already reacted with that emoji (one of each per person) */
  function toggleReact(m, e) {
    const s = mine.get(m.id) || new Set();
    const off = s.has(e);
    if (off) s.delete(e); else s.add(e);
    mine.set(m.id, s);
    addReaction(m.id, e, true, off ? -1 : 1);
    opts.onReact && opts.onReact(m, e, off);
  }

  function add(m, o = {}) {
    // m: { id, mine, text?, sticker?, who?: {nick, emoji, hue, pub}, at, status?, re? }   o.top: older history, put above
    if (m.id && byId.has(m.id)) return byId.get(m.id);   // already shown (e.g. history again after a reconnect)
    if (typingRow) typingRow.remove();
    const sender = m.mine ? 'me' : (m.who && m.who.pub) || 'peer';
    const at = m.at || Date.now();
    const cont = !o.top && lastRow && lastRow.isConnected && lastRow.dataset.sender === sender && at - Number(lastRow.dataset.at) < 180000;
    const body = m.sticker ? h('div', { class: 'sticker', role: 'img', 'aria-label': STICKERS[m.sticker]?.label || 'sticker', svg: stickerSvg(m.sticker) })
      : h('div', { class: 'bubble' + (isEmojiOnly(m.text) ? ' emoji-only' : ''), text: m.text });
    let quote = null;
    if (m.re) {
      const q = data.get(m.re);
      quote = h('button', { type: 'button', class: 'quote', onclick: () => { const r = byId.get(m.re); if (r) { r.scrollIntoView({ block: 'center', behavior: 'smooth' }); r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 900); } } },
        h('span', { class: 'qn', text: q ? nameOf(q) : '…' }), h('span', { class: 'qt', text: q ? snippet(q) : t('aMessage') }));
      // 2.8: "↩ You replied" above a faded quote, then the reply
      quote = h('div', { class: 'reply-wrap' }, h('div', { class: 'reply-label', text: '↩ ' + (m.mine ? t('youReplied') : t('theyReplied', m.who ? maskName(m.who.nick) : t('stranger'))) }), quote);
    }
    const badge = m.who && opts.badgeOf ? opts.badgeOf(m.who.pub) : '';
    const whoEl = m.who && !m.mine && opts.showNames && !cont ? h('div', { class: 'who', 'data-pub': m.who.pub || '' }, h('span', { class: 'who-n', text: maskName(m.who.nick) }), h('span', { class: 'inv-badge', text: badge, hidden: !badge })) : null;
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
    if (m.id) { byId.set(m.id, row); data.set(m.id, m); }
    if (o.top) {   // older messages from scrolling up: keep the view where it was
      const h0 = list.scrollHeight;
      list.insertBefore(row, list.firstChild);
      list.scrollTop += list.scrollHeight - h0;
      return row;
    }
    const wasAtBottom = atBottom();
    row.classList.add('new');
    list.append(row);
    lastRow = row;
    if (typingRow && typingRow.dataset.on === '1') list.append(typingRow);
    if (m.mine || wasAtBottom) scroll(); else showNewPill();
    return row;
  }
  // phones: long-press → reactions, swipe right → reply
  function touchGestures(row, body, m) {
    let x0 = 0, y0 = 0, dx = 0, timer = null, moved = false;
    body.addEventListener('contextmenu', (e) => { e.preventDefault(); clearTimeout(timer); timer = null; if (opts.onReact && !picker.open) picker(m, row); });
    body.addEventListener('touchstart', (e) => {
      const tt = e.touches[0]; x0 = tt.clientX; y0 = tt.clientY; dx = 0; moved = false;
      timer = setTimeout(() => { timer = null; if (!moved && opts.onReact && !picker.open) { picker(m, row, true); if (navigator.vibrate) navigator.vibrate(8); } }, 450);
    }, { passive: true });
    body.addEventListener('touchmove', (e) => {
      const tt = e.touches[0]; const ddx = tt.clientX - x0, ddy = tt.clientY - y0;
      if (Math.abs(ddx) > 8 || Math.abs(ddy) > 8) { moved = true; clearTimeout(timer); timer = null; }
      if (opts.onReply && ddx > 0 && Math.abs(ddx) > Math.abs(ddy)) { dx = Math.min(80, ddx); row.style.transform = `translateX(${dx}px)`; row.classList.toggle('swiping', dx > 56); }
    }, { passive: true });
    body.addEventListener('touchcancel', () => { clearTimeout(timer); timer = null; row.style.transform = ''; dx = 0; });
    body.addEventListener('touchend', () => {
      clearTimeout(timer); timer = null;
      if (dx > 56 && opts.onReply) { row.classList.add('swiped'); opts.onReply(m); setTimeout(() => row.classList.remove('swiped'), 300); }
      row.style.transform = ''; row.classList.remove('swiping'); dx = 0;
    });
  }
  function addReaction(id, emoji, isMine = false, d = 1) {
    const row = byId.get(id); if (!row) return;
    const box = row.querySelector('.reacts');
    let chip = [...box.children].find((c) => c.dataset.e === emoji);
    const n = Math.max(0, (chip ? Number(chip.dataset.n) : 0) + d);
    if (!n) { if (chip) chip.remove(); return; }
    if (!chip) {
      chip = h('button', { type: 'button', class: 'chip', 'data-e': emoji, onclick: (ev) => { ev.stopPropagation(); const m = data.get(id); if (m && opts.onReact) toggleReact(m, emoji); } });
      box.append(chip);
    }
    chip.dataset.n = String(n);
    chip.textContent = n > 1 ? emoji + ' ' + n : emoji;
    const me = (mine.get(id) || new Set()).has(emoji);
    chip.classList.toggle('me', me);
    chip.setAttribute('aria-label', emoji + ' ' + n + (me ? ' · ' + t('you') : ''));
  }
  const sys = (text, extra, cls = '') => { if (typingRow) typingRow.remove(); const line = h('div', { class: 'sys' + (cls ? ' ' + cls : ''), text }); list.append(line, extra || ''); lastRow = null; scroll(); return { remove: () => { line.remove(); if (extra && extra.remove) extra.remove(); } }; };
  const mark = (id, cls, status) => { const row = byId.get(id); if (!row) return; if (cls) row.classList.add(cls); if (status !== undefined) { const meta = row.querySelector('.meta'); let st = meta.querySelector('.st'); if (!st) { st = h('span', { class: 'st' }); meta.append(st); } st.textContent = status; if (cls === 'blocked') row.classList.add('show-time'); } };
  /** "Seen" under my message `id` (only the latest one shows it) */
  function seen(id) {
    const row = byId.get(id); if (!row || !row.classList.contains('mine')) return;
    if (seenEl) seenEl.remove();
    seenEl = h('div', { class: 'seen', text: t('seen') });
    row.querySelector('.col').append(seenEl);
  }
  function typing(on) {
    if (!typingRow) typingRow = h('div', { class: 'msg typing-row', 'aria-hidden': 'true' }, h('div', { class: 'col typing-col' }, h('div', { class: 'bubble dots' }, h('i'), h('i'), h('i')), opts.typingLabel ? h('span', { class: 'typing-label', text: opts.typingLabel }) : null));
    typingRow.dataset.on = on ? '1' : '0';
    if (on) { list.append(typingRow); scroll(); } else typingRow.remove();
  }
  // a static note (e.g. the safety line at the top of a random chat): looks like a system line, kept apart from them
  const note = (text) => { list.append(h('div', { class: 'sys-note', text })); scroll(); };
  return { el: list, add, addReaction, sys, note, mark, byId, data, seen, typing, closePicker, scroll };
}

function composer({ onSend, onTyping, onNext, extraButtons = [], contactGuard = false, abuseGuard = false, onGames = null, intercept = null }) {
  const ta = h('textarea', { rows: '1', maxlength: '500', placeholder: t('placeholder'), 'aria-label': t('placeholder') });
  // Part C: with strangers (random chats, public group chats) contact details are checked on this device before sending
  const note = h('div', { class: 'contact-note', role: 'status', hidden: true });
  // Part E: a hidden field people never see or reach; only a bot filling every input fills it
  const hp = h('input', { type: 'text', name: 'website', class: 'hp-field', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
  let noteTimer = null;
  const showNote = (text, ms = 6000) => { note.textContent = text; note.hidden = false; clearTimeout(noteTimer); noteTimer = setTimeout(() => { note.hidden = true; }, ms); };
  // a blocked message is just not sent — no cooldown, no ban. The note says what looked like a contact, and
  // "This is wrong? Tell us" sends only the rule + the matched part (digits masked) so the list can be fixed.
  const contactNote = (m) => {
    clearTimeout(noteTimer);
    note.innerHTML = ''; note.hidden = false;
    const why = m && m.match ? t('contactWhy', m.match) : t('contactNote');
    const fb = m && m.rule ? h('button', { type: 'button', class: 'note-fb', text: t('contactWrong'), onclick: async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try { await fetch(((config && (config.api || config.friendApi)) || '') + '/filter-feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(feedbackPattern(m)) }); } catch (_) {}
      ga('contact_filter_wrong', { rule: m.rule });
      b.textContent = t('contactThanks');
    } }) : null;
    note.append(h('span', { text: why }), fb ? ' ' : '', fb || '');
    noteTimer = setTimeout(() => { note.hidden = true; }, 12000);
  };
  const strike = (m) => contactNote(m);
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
    const text = noBidi(ta.value).trim(); if (!text && !extra.sticker) return;
    if (config && config.turnstile && !humanInteracted) return;   // no tap / key / focus ever on this page = not a person
    const cm = contactGuard && text && !extra.sticker ? contactMatch(text) : null;
    if (cm) { strike(cm); return; }   // not sent; the text stays to edit (and nothing else happens)
    if (abuseGuard && text && !extra.sticker && abuseReason(text)) { showNote(t('abuseNote')); return; }   // encrypted chats: checked here, the server can't read them
    const body = extra.sticker ? { sticker: extra.sticker } : { text };
    if (replyTo) body.re = replyTo.id;
    if (hp.value) body.hp = 1;
    const hadFocus = document.activeElement === ta || keepKb;
    if (!(intercept && !extra.sticker && intercept(body))) onSend(body);   // a game guess goes to the game first (G3)
    if (!extra.sticker) { ta.value = ''; ta.style.height = ''; ta.classList.remove('full'); }
    setReply(null);
    if (typingOn) { typingOn = false; onTyping && onTyping(false); }
    if (hadFocus && !extra.sticker) { ta.focus({ preventScroll: true }); requestAnimationFrame(() => { if (ta.isConnected && document.activeElement !== ta) ta.focus({ preventScroll: true }); keepBottom(); }); }   // the keyboard stays open
  };
  let keepKb = false;   // the box had focus when the send button was pressed
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } else if (e.key === 'Escape' && replyTo) setReply(null); });
  const grow = () => {   // one line → up to 4 lines, then it scrolls (no visible scrollbar)
    ta.style.height = 'auto';
    const max = 4 * 22 + 20, hh = Math.min(max, ta.scrollHeight);
    ta.style.height = hh + 'px'; ta.classList.toggle('full', ta.scrollHeight > max);
  };
  ta.addEventListener('input', () => {
    grow();
    if (!onTyping) return;
    if (!typingOn && ta.value) { typingOn = true; onTyping(true); }
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => { if (typingOn) { typingOn = false; onTyping(false); } }, 3000);
  });
  // 😊 → the panel "😊 Emoji | 🐱 Stickers" (Phase 0). It sits above the box in the page flow — the messages move up, never
  // under it; tapping the box (the keyboard opens) closes it. Emoji are typed at the cursor without opening the keyboard.
  let ep = null, caret = null;
  const keepBottom = () => requestAnimationFrame(() => { const l = el.parentNode && el.parentNode.querySelector('.msgs'); if (l) l.scrollTop = l.scrollHeight; });
  const closePanel = () => { if (!panel.hidden) { panel.hidden = true; emojiBtn.setAttribute('aria-expanded', 'false'); } };
  const emojiBtn = h('button', { type: 'button', class: 'in-btn emoji-btn', 'aria-label': t('emoji'), title: t('emoji'), 'aria-expanded': 'false', text: '😊', onpointerdown: (e) => e.preventDefault(), onclick: () => {
    if (!panel.hidden) return closePanel();
    if (!ep) ep = emojiPanel({ h, t, lang: getLang, stickers: STICKERS,
      onEmoji: (e) => { const a = caret ? caret[0] : ta.value.length, b = caret ? caret[1] : a; ta.setRangeText(e, a, b, 'end'); caret = [a + e.length, a + e.length]; ta.dispatchEvent(new Event('input')); },
      onSticker: (id) => { send({ sticker: id }); closePanel(); } });
    caret = [ta.selectionStart ?? ta.value.length, ta.selectionEnd ?? ta.value.length];
    panel.innerHTML = ''; panel.append(ep.el); ep.refresh(); panel.hidden = false; emojiBtn.setAttribute('aria-expanded', 'true');
    if (document.activeElement === ta) ta.blur();   // the keyboard goes down; the panel takes its place
    keepBottom();
  } });
  const stickerBtn = emojiBtn;   // (setDisabled below)
  ta.addEventListener('focus', () => {
    closePanel(); caret = null;
    const l = el.parentNode && el.parentNode.querySelector('.msgs');
    if (l && !l.__kbWired) {   // a finger scrolling the messages UP closes the keyboard (like Messenger); scrolling down or our own scroll-to-bottom never does
      l.__kbWired = true;
      let y0 = null;
      l.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
      l.addEventListener('touchmove', (e) => { if (y0 !== null && e.touches[0].clientY - y0 > 40 && document.activeElement === ta) { ta.blur(); y0 = null; } }, { passive: true });
      l.addEventListener('touchend', () => { y0 = null; }, { passive: true });
    }
  });
  const topic = () => { ta.value = icebreaker(getLang()); ta.focus(); ta.dispatchEvent(new Event('input')); };
  // G1: 🎮 replaces 💡 — the Games sheet (the old random topic is its bottom row)
  const ice = onGames ? h('button', { type: 'button', class: 'in-btn games-btn', 'aria-label': t('gamesBtn'), title: t('gamesBtn'), text: '🎮', onpointerdown: (e) => e.preventDefault(), onclick: () => { closePanel(); if (document.activeElement === ta) ta.blur(); onGames(); } })
    : h('button', { type: 'button', class: 'in-btn', 'aria-label': t('icebreaker'), title: t('icebreaker'), text: '💡', onclick: topic });
  // random chats: "Next" at the left of the message bar
  const next = onNext ? h('button', { type: 'button', class: 'next next-pill', text: t('next'), onpointerdown: (e) => e.preventDefault(), onclick: () => { ga('stranger_next', { where: 'bar' }); onNext(); } }) : null;
  const sendBtn = h('button', { type: 'button', class: 'send', 'aria-label': t('send'), text: '➤',
    onpointerdown: (e) => { if (document.activeElement === ta) { keepKb = true; e.preventDefault(); } },   // tapping send never blurs the box (no keyboard flicker)
    onclick: () => { send(); keepKb = false; } });
  const field = h('div', { class: 'field' }, h('div', { class: 'in-left' }, emojiBtn, ice, ...extraButtons), ta, sendBtn);
  // random chats: Next sits at the left of the bar (Phase 0 / 7.4)
  const row = h('div', { class: 'composer' + (next ? ' has-next' : '') }, next, field);
  const el = h('div', { class: 'composer-wrap' }, panel, replyBar, note, row, hp);
  const api = { el, ta, next, setReply, contactNote, strike, topic, sendBody: (b) => onSend(b), setDisabled(d) { ta.disabled = d; sendBtn.disabled = d; stickerBtn.disabled = d; ice.disabled = d; if (d) setReply(null); } };
  return api;
}
/** direction overrides / isolates are removed from message text (they can make text read differently than it is) */
const noBidi = (x) => (typeof x === 'string' ? x.replace(/[\u202a-\u202e\u2066-\u2069]/g, '') : x);
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// ══════════ the Chat tab: an inbox ══════════
async function inbox() {
  const v = viewEl();
  const s = settings.all();
  const interests = [...s.interests];
  const tagBox = h('div', { class: 'row' });
  const drawTags = () => { tagBox.innerHTML = ''; interests.forEach((tg, i) => tagBox.append(h('button', { type: 'button', class: 'chip on', text: tg + ' ×', onclick: () => { interests.splice(i, 1); settings.set('interests', interests); drawTags(); } }))); };
  const input = h('input', { type: 'text', maxlength: '24', placeholder: t('interestsHint'), 'aria-label': t('interests'),
    onkeydown: (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); const val = input.value.trim().toLowerCase(); if (val && interests.length < 5 && !interests.includes(val)) { interests.push(val); settings.set('interests', interests); drawTags(); } input.value = ''; } } });
  const regionBtn = (r) => { const b = h('button', { type: 'button', class: 'chip', 'data-region': r, 'aria-pressed': String(settings.get('region') === r), text: r === 'bd' ? t('onlyBd') : t('worldwide') });
    b.addEventListener('click', () => { settings.set('region', r); try { sessionStorage.setItem('stranger_region', r); } catch (_) {} ga('stranger_region_change', { region: r }); b.parentElement.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b))); const sm = b.closest('details')?.querySelector('summary'); if (sm) sm.textContent = regionLabel(r); }); return b; };
  drawTags();
  const rows = h('div', { class: 'list chat-list', 'aria-label': t('chats') });          // 💬 Chats: friends + the random chat
  const grows = h('div', { class: 'list chat-list g-rows', 'aria-label': t('homeGroups') });   // 👥 Groups: mine, with messages only
  const friendStrip = h('div', { class: 'home-fstrip', role: 'list', 'aria-label': t('yourFriends') },
    h('button', { type: 'button', class: 'hf-add', role: 'listitem', onclick: () => go('friends') }, h('span', { class: 'hf-av', svg: ICON_PERSON_PLUS }), h('small', { text: t('addFriendShort') })),
    ...state.friends.map((f) => h('button', { type: 'button', class: 'hf-f', role: 'listitem', onclick: () => openFriendChat(f) }, avWithDot(f, 48), h('small', { text: Nicks.nickOf(Nicks.keyPub(f.friend)) || maskName(f.nick) }))));
  const chatsSec = h('section', { class: 'home-sec' }, h('h2', { class: 'home-h', text: '💬 ' + t('chats') }), friendStrip, rows);
  const groupsSec = h('section', { class: 'home-sec', hidden: true }, h('h2', { class: 'home-h', text: '👥 ' + t('homeGroups') }), grows);
  const live = rc && rc.active();
  const regionBox = h('details', { class: 'opts region-opts' }, h('summary', { class: 'region-now', text: regionLabel(settings.get('region')) }),
    h('div', { class: 'row', style: 'display:flex;gap:8px;flex-wrap:wrap;margin:10px 0' }, regionBtn('world'), regionBtn('bd')),
    h('label', { class: 'small muted', text: t('interests') }), input, tagBox);
  const whoLine = h('div', { class: 'who-line' },   // the live count (honest: "Online now 🟢" below 5) + my avatar + "You are …"
    h('p', { class: 'online small' }, h('span', { class: 'dot' }), h('span', { class: 'n', text: config ? t('online', config.online || 0) : t('connecting') })),
    MASK ? h('button', { type: 'button', class: 'you-are small', onclick: () => myMaskView() }, avatar(meCard(), 22), h('span', { class: 'ya-t' }, t('youAre') + ' ', h('b', { text: maskName(MASK.id) }))) : null);
  const friendsBtn = h('button', { type: 'button', class: 'icon-btn ghost friends-btn', 'aria-label': t('tabs.friends'), title: t('tabs.friends'), onclick: () => go('friends') }, h('span', { text: '🤝', 'aria-hidden': 'true' }));   // (Friends left the bottom bar for 🔗 লিংক)
  v.append(topBar(t('chats'), [friendsBtn]), h('div', { class: 'view-pad' },
    installBanner(),
    live ? null : homeHero({ regionBox, whoLine }),
    live ? whoLine : null,
    live ? null : explainerBar(),
    pushCard(),
    chatsSec, groupsSec));
  // the rows: the current random chat, friend chats, my private group chats, saved random chats (72 h)
  const items = [], gitems = [];
  if (rc && !rc.active() && !rc.mounted) { try { rc.dispose && rc.dispose(); } catch (_) {} rc = null; }   // an ended random chat is gone from the list at once
  if (rc && rc.active()) items.push({ at: rc.lastAt, el: chatRow({ av: avatar(rc.peer, 46), ...(rc.peer && (rc.peer.friend || rc.peer.pub) ? named(Nicks.keyPub(rc.peer.friend || rc.peer.pub), rc.title()) : { name: rc.title() }), preview: rc.ended ? t('youEnded') + ' · ' + rc.preview() : rc.preview(), at: rc.lastAt, badge: rc.unread, live: rc.active(), onclick: () => mountRandom() }) });
  const u = unread.get();
  const lasts = await Promise.all(state.friends.map((f) => friendChats.list(f.friend).then((l) => l[l.length - 1]).catch(() => null)));
  state.friends.forEach((f, i) => { const last = lasts[i]; items.push({ at: last ? last.at : f.since || 0, el: chatRow({ av: avWithDot(f, 46), ...named(Nicks.keyPub(f.friend), maskName(f.nick)), preview: last ? (last.mine ? t('you') + ': ' : '') + snippet(last) : t('sayHi'), at: last && last.at, badge: u[f.friend] || 0, online: !!state.presence[f.friend], onclick: () => openFriendChat(f) }) }); });
  for (const c of state.lconvs || []) items.push({ at: c.last || 0, el: h('div', { class: 'lc-in-chats' }, lcRow(c)) });   // 🔗 saved link chats, with a small 🔗 tag
  const pinOrder = gpins.list();
  for (const k of Object.keys(localStorage).filter((x) => x.startsWith('stranger_group_'))) {
    const g = LS.get(k); const id = k.slice('stranger_group_'.length);
    const pi = pinOrder.indexOf(id);
    const gu = gunread.get(id);
    if (g && g.title !== undefined && (gu || (g.last && (g.last.text || g.last.sticker)))) gitems.push({ at: g.last && g.last.at ? Math.max(g.last.at, gu ? (g.lastNew || 0) : 0) : gu ? (g.lastNew || g.at) : g.at, pin: pi >= 0 ? GROUP.pinsMax - pi : 0, el: chatRow({ av: h('span', { class: 'room-ic big', 'aria-hidden': 'true', text: g.icon || '🔒' }), name: (pi >= 0 ? '📌 ' : '') + (g.title || t('privateGroup')), preview: groupPreview(g, gu), at: g.last && g.last.at ? Math.max(g.last.at, g.at || 0) : gu ? (g.lastNew || g.at) : g.at, badge: gu, onclick: () => openRoom({ group: id, source: 'mine' }) }) });
  }
  const saved = [];   // saved random chats (72 h, this device) are read-only, under Me → Saved chats — never a way to contact anyone
  saved.forEach((c) => { const last = c.lines[c.lines.length - 1]; items.push({ at: c.at, el: chatRow({ av: avatar(c.peer, 46), name: c.peer.nick, preview: t('savedChat') + (last ? ' · ' + snippet(last) : ''), at: c.at, badge: 0, onclick: () => showSaved(c) }) }); });
  items.sort((a, b) => (b.at || 0) - (a.at || 0));   // latest message first
  gitems.sort((a, b) => (b.pin || 0) - (a.pin || 0) || (b.at || 0) - (a.at || 0));   // pinned groups first (in pin order), then latest
  if (!rows.isConnected) return;
  if (!items.length) rows.append(h('p', { class: 'muted small empty', text: t('noChatsYet') }));
  else rows.append(...items.map((x) => x.el));
  // groups with no messages yet stay in Groups → My groups (never here); more than 5 → "See all groups →"
  groupsSec.hidden = !gitems.length;
  grows.append(...gitems.slice(0, 5).map((x) => x.el));
  if (gitems.length > 5) grows.append(h('button', { type: 'button', class: 'linkish see-all-g', text: t('seeAllGroups'), onclick: () => go('rooms') }));
}
/** P1: the home = one premium hero card — a live scene (with real-info glass chips) + hello, headline, Start, region,
 *  "Who to meet". Friends and groups are the two sections under the card (Chats, then Groups). */
function homeHero({ regionBox, whoLine }) {
  const sceneBox = h('div', { class: 'hc-scene' });
  const chips = h('div', { class: 'hc-chips', 'aria-live': 'off' });
  sceneBox.append(chips);
  const start = () => startMatching();
  const card = h('section', { class: 'hero-card', 'aria-label': t('findStrangerBig') },
    sceneBox,
    h('div', { class: 'hc-body' },
      whoLine,
      h('h2', { class: 'hc-title', text: t('heroHeadline') }),
      h('div', { class: 'hc-start' },
        h('button', { type: 'button', class: 'btn btn-primary btn-big find-btn', text: t('startChatting'), onclick: start }),
        h('button', { type: 'button', class: 'hc-go', 'aria-label': t('findStrangerBig'), text: '→', onclick: start })),
      h('p', { class: 'hc-anon small', text: '🔒 ' + t('youAreAnon') }),
      guessMeBox('home'),   // 👀 Guess Me, in the night-card spot under Start
      h('hr', { class: 'hc-hr' }),
      regionBox));
  // the live scene + chips (only real information): rotate every ~6 s
  queueMicrotask(async () => {
    if (!sceneBox.isConnected) return;
    const { mountScene } = await import('./scenes.js');
    const ctl = mountScene(sceneBox, { lang: getLang() });
    const facts = () => {
      const f = [];
      const top = (config && config.rooms || []).filter((r) => r.online > 0).sort((a, b) => b.online - a.online)[0];
      if (top) f.push((ROOM_ICON[top.room] || '💬') + ' ' + t('roomNames.' + top.room) + ': ' + t('peopleHere', top.online));
      f.push('🔒 ' + t('chipE2E'), '🤝 ' + t('chipNoLogin'));
      return f;
    };
    let i = 0, tm = 0;
    const draw = () => {
      if (!chips.isConnected) { ctl.stop(); clearInterval(tm); return; }
      const all = facts(), pick = [all[i % all.length], all[(i + 1) % all.length]];
      chips.innerHTML = ''; pick.forEach((x, k) => chips.append(h('span', { class: 'glass-chip', style: 'animation-delay:' + k * 0.35 + 's', text: x })));
      i++;
    };
    draw();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) tm = setInterval(draw, 6000);
  });
  return card;
}

// ══════════ মাঝরাতের কনফেশন: the /confess page (js/confess.js, loaded on demand), the home banner, the 🌙 tab, the group card ══════════
// The server decides the window (12:00:00–12:30:00 AM Bangladesh time); here only the clock for the countdowns.
const CF_WIN = 30 * 60000, CF_SOON = (23 * 60 + 45) * 60000, CF_DAY = 86400000;
let cfSkew = 0, cfSum = LS.get('stranger_confess_sum') || { count: 0, activity: 0 };
const cfNow = () => Date.now() + cfSkew;
const cfMs = (x) => (((x + 21600000) % CF_DAY) + CF_DAY) % CF_DAY;
function confessPhase(x = cfNow()) { const m = cfMs(x); return m <= CF_WIN ? 'open' : m >= CF_SOON ? 'soon' : 'closed'; }
const confessNew = () => Math.max(0, (cfSum.activity || 0) - (Number(LS.get('stranger_confess_seen')) || 0));
const cfDigits = (x) => (getLang() === 'bn' ? String(x).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]) : String(x));
const cfClock = (ms, withH) => { const s = Math.max(0, Math.ceil(ms / 1000)), hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60, p = (n) => String(n).padStart(2, '0');
  return cfDigits(withH ? p(hh) + ':' + p(mm) + ':' + p(ss) : p(hh * 60 + mm) + ':' + p(ss)); };
const cfWords = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)), hh = Math.floor(m / 60); return hh ? t('cfHM', cfDigits(hh), cfDigits(m % 60)) : t('cfM', cfDigits(m)); };
const confessApi = (op, body = {}) => fetch((config.api || '') + '/api/confess' + op, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, lang: getLang(), ...body }) }).then((r) => r.json());
async function refreshConfess() {
  return;   // Confess is retired
  try {
    const r = await confessApi('/summary');
    if (r && r.ok) { if (r.window && r.window.now) cfSkew = r.window.now - Date.now(); cfSum = { count: r.count || 0, activity: r.activity || 0 }; LS.set('stranger_confess_sum', cfSum); refreshBadges(); }
  } catch (_) { /* offline: the last known numbers */ }
}
async function confessRemind() {
  if (!config.vapid || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') await enablePush();
  if (Notification.permission !== 'granted') return false;
  const r = await confessApi('/remind', { on: true }).catch(() => null);
  return !!(r && r.ok);
}
let cfPage = null, cfEntry = null;
const homePath = () => (/(^|\.)stranger\.parafree\.app$/.test(location.hostname) ? '/' : location.pathname.replace(/confess\/?$/, '').replace(/(app|group-chat)\/?$/, '') || '/');
/** ➤ "বন্ধুকে পাঠাও" from the confession page: an ordinary (end-to-end encrypted) message in that friend's chat */
async function sendToFriend(key, text) {
  const s = ensureFriendSocket(), pub = s ? await friendKey(key) : null;
  if (!s || !pub) return false;
  const id = newId(), at = Date.now(), body = { text };
  await friendChats.add(key, { id, mine: true, ...body, at });
  const c = await E2E.friendEncrypt(pub, body);
  s.send({ t: 'friend_msg', to: key, id, e: c.e, n: c.n, s: c.s });
  return true;
}
async function openConfessPage(source) {
  if (cfPage) return;
  const { openConfess } = await import('./confess.js');
  if (cfPage) return;
  ga('confess_page_view', { source });
  LS.set('stranger_confess_seen', cfSum.activity || 0); refreshBadges();
  cfEntry = { onBack: () => { if (cfPage && cfPage.closeTop()) { navIdle().then(() => pushNav(cfEntry)); return; } closeConfessPage(); } };
  cfPage = openConfess({ api: confessApi, ga, toast, source, remind: confessRemind,
    back: () => { if (cfPage && cfPage.closeTop()) return; if (navStack.includes(cfEntry)) history.back(); else closeConfessPage(); },
    knock: (id) => { const e = cfEntry; closeConfessPage(); if (e) popNav(e); knockOn('', id); },
    friends: () => state.friends.map((f) => ({ friend: f.friend, nick: f.nick, emoji: f.emoji, hue: f.hue })), sendToFriend: (f, text) => sendToFriend(f.friend, text) });
  pushNav(cfEntry);
  navIdle().then(() => { try { if (cfPage) history.replaceState(history.state, '', homePath() + 'confess'); } catch (_) {} });
}
function closeConfessPage() {
  if (!cfPage) return;
  cfPage.close(); cfPage = null;
  const i = navStack.indexOf(cfEntry); if (i >= 0) navStack.splice(i, 1);   // (popstate already took its history step)
  cfEntry = null;
  refreshConfess();
}
/** the big event banner on the Chat home, under Start */
function homeConfessBanner() {
  const tt = h('b', { class: 'cfb-t' }), line = h('span', { class: 'cfb-l' }), digits = h('span', { class: 'cfb-d', role: 'timer' }), btn = h('span', { class: 'cfb-btn' });
  const stars = h('span', { class: 'cfb-sky', 'aria-hidden': 'true' }, ...Array.from({ length: 18 }, (_, i) => h('i', { style: `left:${(i * 53) % 100}%;top:${(i * 37) % 90}%;animation-delay:${(i % 6) * 0.5}s` })));
  const el = h('button', { type: 'button', class: 'cf-banner', onclick: () => go('confess', { source: 'home_card' }) }, stars, h('span', { class: 'cfb-moon', 'aria-hidden': 'true' }),
    h('span', { class: 'cfb-txt' }, tt, line), h('span', { class: 'cfb-r' }, digits, btn));
  let tm = 0;
  const draw = () => {
    if (!el.isConnected) { clearInterval(tm); return; }
    const n = cfNow(), p = confessPhase(n), m = cfMs(n), toMid = CF_DAY - m;
    el.classList.toggle('live', p === 'open');
    if (p === 'open') { tt.textContent = '🔴 ' + t('cfLiveNow'); line.textContent = t('cfLeftLine', cfClock(CF_WIN - m)); digits.textContent = cfClock(CF_WIN - m); btn.textContent = t('cfConfessNow'); }
    else if (cfSum.count > 0 && p !== 'soon') { tt.textContent = t('cfReadToday'); line.textContent = t('cfPosts', cfDigits(cfSum.count)) + ' · ' + t('cfNextIn'); digits.textContent = cfClock(toMid, true); btn.textContent = t('cfRead'); }
    else { tt.textContent = '🌙 ' + t('cfEventTitle'); line.textContent = t('cfEventLine'); digits.textContent = cfClock(toMid, true); btn.textContent = t('cfJoin'); }
    el.setAttribute('aria-label', tt.textContent + '. ' + line.textContent);
  };
  draw(); tm = setInterval(draw, 1000);
  return el;
}
// only one prompt at a time (Phase 2.6): a new one waits its turn or is skipped
const prompts = {
  cur: null,
  show(el, ms) { if (this.cur && this.cur.isConnected) return false; this.cur = el; if (ms) setTimeout(() => { if (this.cur === el) this.hide(); }, ms); return true; },
  hide() { if (this.cur) { const c = this.cur; this.cur = null; c.classList.add('out'); setTimeout(() => c.remove(), 260); } },
};
const cfTonight = () => new Date(cfNow() - cfMs(cfNow()) + (confessPhase() === 'soon' ? CF_DAY : 0) + 21600000).toISOString().slice(0, 10);
function confessExplain() {
  return modal((box, close) => box.append(h('h3', { text: '🌙 ' + t('cfEventName') }), h('p', { text: t('cfExplain1') }), h('p', { text: t('cfExplain2') }), h('p', { text: t('cfExplain3') }),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('close'), onclick: () => close() }), h('button', { class: 'btn btn-primary', text: t('cfOpenPage'), onclick: () => { close(); go('confess', { source: 'group_card' }); } }))));
}
/** inside a group: the slim card (11:45 PM–12:30 AM only, under the header, never in the history) + the daytime pop-up */
function groupConfess({ group, isOff, composer: comp }) {
  return { card: null, noteMsg() {}, draw() {} };   // Confess is retired: no group card, no pop-up
  const card = h('div', { class: 'cf-gcard', hidden: true, role: 'note' });
  const dismissed = () => LS.get('stranger_cf_dismiss') === cfTonight();
  const recent = [];
  let tm = 0;
  const draw = () => {
    if (!card.isConnected) { clearInterval(tm); return; }
    const n = cfNow(), p = confessPhase(n), m = cfMs(n);
    const show = !isOff() && !dismissed() && (p === 'open' || p === 'soon');
    card.hidden = !show; if (!show) return;
    const k = p + (p === 'open' ? '' : ''), body = p === 'open' ? '🔴 ' + t('cfLiveNow') + ' · ' + t('cfConfessAnon') : '🌙 ' + t('cfStartsAt12') + ' · ' + cfClock(CF_DAY - m);
    if (card.dataset.k !== k) {
      card.dataset.k = k; card.innerHTML = '';
      card.append(h('button', { type: 'button', class: 'cf-gc-t', onclick: () => go('confess', { source: 'group_card' }) }, h('span', { class: 'cf-gc-txt' })),
        p === 'open' ? h('button', { type: 'button', class: 'btn btn-primary btn-sm', text: t('cfGo'), onclick: () => go('confess', { source: 'group_card' }) })
          : h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: t('cfRemindMe'), onclick: async () => { toast((await confessRemind()) ? t('cfRemindOk') : t('cfRemindNo')); } }),
        h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': t('cfDismiss'), text: '×', onclick: () => { LS.set('stranger_cf_dismiss', cfTonight()); card.hidden = true; } }));
    }
    card.querySelector('.cf-gc-txt').textContent = body;
  };
  draw(); tm = setInterval(draw, 1000);
  refreshConfess().then(draw);   // the server's clock (the card's times come from it)
  /** a message in this group: 3+ messages from 2+ people in 5 minutes → the daytime pop-up (once per 3 h, never while typing) */
  const noteMsg = (pub) => {
    const n = Date.now(); recent.push({ pub, at: n }); while (recent.length && n - recent[0].at > 300000) recent.shift();
    if (isOff() || recent.length < 3 || new Set(recent.map((r) => r.pub)).size < 2) return;
    if (confessPhase() !== 'closed' || n - (Number(LS.get('stranger_cf_pop_at')) || 0) < 3 * 3600000) return;
    if (comp && comp.ta && (document.activeElement === comp.ta || comp.ta.value.trim())) return;   // never while typing
    const pop = h('div', { class: 'cf-pop', role: 'status' }, h('p', { text: t('cfPopLine') }), h('div', { class: 'cf-pop-row' }, h('small', { text: t('cfStartsIn', cfWords(CF_DAY - cfMs(cfNow()))) }),
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: t('cfWhat'), onclick: () => { prompts.hide(); confessExplain(); } }),
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: '🔔 ' + t('cfRemindMe'), onclick: async () => { prompts.hide(); const ok = await confessRemind(); toast(ok ? t('cfRemindOk') : t('cfRemindNo')); if (ok) ga('confess_reminder_optin', { where: 'group_pop' }); } })));
    if (!prompts.show(pop, 6000)) return;
    LS.set('stranger_cf_pop_at', n);
    card.after(pop);   // in the flow under the header: it pushes the messages down, never covers them
  };
  return { card, noteMsg, draw };
}
/** the one-line explainer under the hero (once; "Got it" hides it for good) */
function explainerBar() {
  if (LS.get('stranger_explainer_ok')) return null;
  const b = h('div', { class: 'explainer-bar', role: 'note' }, h('span', { class: 'grow small', text: t('explainerLine') }),
    h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: t('gotIt'), onclick: () => { LS.set('stranger_explainer_ok', 1); b.remove(); } }));
  return b;
}
/** ✏️ the name a list shows: my private nickname (with the anonymous name small) or the anonymous name */
const named = (key, anon) => { const n = Nicks.nickOf(key); return n ? { name: n, orig: anon } : { name: anon }; };
function chatRow({ av, name, orig, preview, at, badge, live, online, onclick }) {
  return h('button', { type: 'button', class: 'item chat-row' + (badge ? ' has-unread' : ''), onclick },
    h('span', { class: 'av-wrap' }, av, online || live ? h('span', { class: 'on-dot', 'aria-hidden': 'true' }) : null),
    h('span', { class: 'grow' }, h('span', { class: 'r1' }, h('b', { text: name }), orig ? h('small', { class: 'nick-orig', text: orig }) : null, h('small', { class: 'when', text: at ? whenOf(at) : '' })),
      h('span', { class: 'r2' }, h('span', { class: 'pv', text: preview || '' }), badge ? h('span', { class: 'unread-badge', text: badge > 99 ? '99+' : String(badge) }) : null)));
}
const showSaved = (c) => modal((box, close) => box.append(h('h3', { text: c.peer.nick }), h('p', { class: 'small muted', text: t('savedChat') + ' · ' + new Date(c.at).toLocaleString() }),
  ...c.lines.map((l) => h('p', { class: 'small', text: (l.mine ? t('you') : c.peer.nick) + ': ' + (l.text ?? '[' + (STICKERS[l.sticker]?.label || 'sticker') + ']') })),
  h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))));

// ══════════ random 1-to-1 ══════════
/** Searching never times out: a dropped queue socket reconnects and re-enters the queue silently, same region. */
/** End-to-end encryption needs WebCrypto: a browser without it is told to update — never a plaintext fallback. */
function secureOk() {
  if (E2E.supported()) return true;
  modal((box, close) => box.append(h('h3', { text: t('tooOldTitle') }), h('p', { text: t('tooOld') }), h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', text: t('done'), onclick: () => close() }))));
  return false;
}
async function startMatching(last) {
  if (!secureOk()) return go('chat', { force: true });
  if (config && config.turnstile && !(await ensureHuman())) return;
  if (!config || !config.ws) return toast(t('connError'));
  if (config.full) { ga('stranger_full'); return toast(t('full'), 4000); }
  if (rc && !rc.active()) rc = null;
  if (rc) return mountRandom();
  if (current) { try { current.end(); } catch (_) {} current = null; }
  view = 'chat'; shell();
  const v = viewEl();
  const s = settings.all();
  const keys = await E2E.randomKeys();   // a fresh key pair for this match (memory only)
  const q = { region: s.region, interests: s.interests.join(','), last, pk: keys.pub };   // fixed for this search, also after reconnects
  const status = h('p', { class: 'muted', text: s.interests.length ? t('lookingInterests', s.interests.join(', ')) : t('looking') });
  const sock = connect(wsUrl(config.ws, '/ws/match', q), { reconnect: true, where: 'match' });
  let matched = false;
  const cancel = () => { sock.close(); current = null; go('chat', { force: true }); };
  // P4: a calm full-height screen — the live scene, a radar with my avatar in the middle, elapsed seconds, tips
  if (!s.interests.length) status.textContent = s.region === 'bd' ? t('lookingBd') : t('looking');
  const secs = h('span', { class: 'w-secs', text: '0s' });
  const t0 = Date.now();
  const tick = setInterval(() => { if (!secs.isConnected) return clearInterval(tick); secs.textContent = Math.round((Date.now() - t0) / 1000) + 's'; }, 1000);
  const radar = h('div', { class: 'radar', role: 'progressbar', 'aria-label': t('looking') }, h('span', { class: 'ring' }), h('span', { class: 'ring r2' }), h('span', { class: 'ring r3' }),
    ...[0, 1, 2, 3].map((i) => h('span', { class: 'blip b' + i, 'aria-hidden': 'true' })), h('span', { class: 'radar-me' }, MASK ? avatar(meCard(), 56) : null));
  const sceneBox = h('div', { class: 'w-scene' }, radar);
  v.append(bar(t('findStranger'), null, null, [h('button', { class: 'icon-btn ghost', 'aria-label': t('cancel'), text: '×', onclick: cancel })]),
    h('div', { class: 'waiting' }, sceneBox, h('div', { class: 'w-status' }, status, secs),
      s.interests.length ? h('p', { class: 'small muted', text: t('anyoneSoon') }) : null, tipCard(), h('button', { class: 'btn btn-ghost w-cancel', text: t('cancel'), onclick: cancel })));
  import('./scenes.js').then(({ mountScene }) => { if (sceneBox.isConnected) { const c = mountScene(sceneBox, { everyMs: 0, lang: getLang() }); const stop = setInterval(() => { if (!sceneBox.isConnected) { c.stop(); clearInterval(stop); } }, 2000); } });
  const me = { active: () => false, isSearch: true, end: () => { gone = true; sock.close(); } };
  let gone = false;
  current = me;
  tellTabs('search');
  // matching runs ONLY while this "Looking for a stranger…" screen is shown: leaving it (another tab, a group, a friend
  // chat, Back) ends the search on the server, and a match that still arrives then is thrown away — never a jump
  const stillHere = () => !gone && current === me;
  pushNav({ onBack: () => cancel() });
  sock.on('open', () => { if (stillHere()) sock.send({ t: 'find', blocked: blocks.keys() }); else sock.close(); });
  sock.on('matched', async (f) => {
    matched = true; sock.close();
    if (!stillHere()) { ga('stranger_match_discarded', { why: 'left_search' }); return; }
    current = null; ga('stranger_match', { region: q.region, interests: f.common.length ? 'shared' : 'none' });
    try { f.session = await keys.finish(f.peerPk, f.chat); } catch (_) { toast(t('secureFail'), 3500); return go('chat', { force: true }); }
    if (current !== null || (rc && rc.active())) { ga('stranger_match_discarded', { why: 'moved_on' }); return; }   // the person went somewhere else meanwhile
    beep('match');
    // a quick "Connected ✓" morph of the radar (400 ms), then the chat
    const rd = v.querySelector('.radar');
    if (rd && !matchMedia('(prefers-reduced-motion: reduce)').matches) { rd.classList.add('done'); rd.append(h('span', { class: 'radar-ok', text: t('connectedOk') })); await new Promise((r) => setTimeout(r, 400)); }
    if (current !== null || (rc && rc.active())) return;
    openChat(f); });
  sock.on('*', (f) => { const r = refusal(f); if (r) { matched = true; sock.close(); if (!stillHere()) return; current = null; toast(r, 5000); go('chat', { force: true }); } });
  sock.on('close', () => { if (!matched && stillHere()) { current = null; toast(t('connError')); go('chat', { force: true }); } });   // only a final refusal gets here
}

/** Part D: one safety / friendship tip at a time, a soft fade every 5 s, random order, never the same twice in a row */
function tipCard() {
  const text = h('p', { class: 'tip-text', 'aria-live': 'polite' });
  const card = h('div', { class: 'tip-card' }, h('span', { class: 'tip-ic', 'aria-hidden': 'true', text: '💡' }), text);
  let order = tipOrder(), i = 0, last = -1;
  const show = () => {
    if (i >= order.length) { order = tipOrder(TIPS.length, last); i = 0; }
    last = order[i++];
    text.textContent = TIPS[last][getLang() === 'bn' ? 1 : 0];
    card.dataset.tip = String(last);
  };
  show();
  const timer = setInterval(() => {
    if (!card.isConnected) return clearInterval(timer);
    card.classList.add('fade');
    setTimeout(() => { show(); card.classList.remove('fade'); }, 350);
  }, TIP_MS);
  return card;
}

/** "Next" asks once (the first time ever), then skips straight away. */
async function confirmNextOnce() {
  if (settings.get('skipConfirm')) return true;
  const ok = await modal((box, close) => {
    const cb = h('input', { type: 'checkbox', id: 'nextNoAsk' });
    box.append(h('h3', { text: t('nextTitle') }), h('p', { class: 'muted', text: t('nextBody2') }),
      h('label', { class: 'check', for: 'nextNoAsk' }, cb, ' ', t('dontAskAgain')),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('stay'), onclick: () => close(false) }),
        h('button', { class: 'btn btn-primary', text: t('next'), onclick: () => { if (cb.checked) settings.set('skipConfirm', true); close(true); } })));
  });
  return !!ok;
}

// one device, one active chat: when this tab / the app starts a search or opens a chat, a search still running in another
// tab of the same device (same localStorage) is cancelled there — it can never pull anyone into a second chat
let tabs = null;
try { tabs = new BroadcastChannel('stranger_tabs'); tabs.onmessage = (e) => { if (e.data && (e.data.t === 'search' || e.data.t === 'chat') && current && current.isSearch) { try { current.end(); } catch (_) {} current = null; toast(t('searchOtherTab'), 4000); go('chat', { force: true }); } }; } catch (_) { tabs = null; }
const tellTabs = (kind) => { try { tabs && tabs.postMessage({ t: kind }); } catch (_) {} };
function openChat(m) {
  tellTabs('chat');
  LS.set('stranger_chatted', 1);   // (the notification card appears only after a first chat)
  if (rc) { try { rc.dispose(); } catch (_) {} }
  rc = createRandomChat(m); setTimeout(refreshBadges, 0);   // "Live" on the Chat tab
  mountRandom();
}
function mountRandom() {
  if (!rc) return go('chat', { force: true });
  if (current) { try { current.end(); } catch (_) {} current = null; }
  state.openFriend = null;
  view = 'chat'; shell();
  rc.mount(viewEl());
  root.classList.add('in-convo');
  refreshBadges();
  const entry = pushNav({ onBack: async () => {
    if (!rc || !rc.active()) return go('chat', { force: true });
    if (await confirmBox(t('endTitle'), t('leaveBody'), t('endChat'), t('stay'))) { rc.leaveNow && rc.leaveNow(); go('chat', { force: true }); }
    else pushNav(entry);   // Stay: Back works again next time
  } });
}

function createRandomChat(m) {
  const peer = m.peer;
  met.add(peer);
  // noAgain: no "Talk again" after a skip, block or report (by either side)
  let ended = false, friendState = 'none', noAgain = false, saveOn = false, againSock = null, lastPeerMsg = null, peerAway = false, meDown = false;
  const transcript = [];
  const session = m.session;   // end-to-end keys for this chat (memory only)
  let sendQ = Promise.resolve(), recvQ = Promise.resolve(), badShown = false;
  const unacked = new Map();   // my messages the server hasn't confirmed yet → sent again after a reconnect (ids make it safe)
  const S = { id: m.chat, peer, mounted: false, unread: 0, lastAt: Date.now(), ended: false, lastLine: null };
  const peerName = () => (friendState === 'friends' && peer.mask ? peer.mask : t('stranger'));
  const list = messageList({ typingLabel: t('strangerTypingShort'), onReact: (msg, e, off) => sock.send({ t: 'react', id: msg.id, emoji: e, ...(off ? { off: true } : {}) }), onReply: (msg) => { if (!ended) comp.setReply(msg, msg.mine ? t('you') : peerName()); }, nameOf: () => peerName() });
  // the chat socket resumes after drops (same chat token); the server keeps the chat for 60 s
  const sock = connect(wsUrl(config.ws, '/ws/chat/' + m.chat, { token: m.token }), { reconnect: true, giveUpMs: 90000, where: 'chat' });
  const gameUI = createGameUI({ h, lang: getLang, avatar: (p, n) => avatar(p, n), kind: 'p', send: (o) => sock.send(o), list, me: () => null, toast, ga, confirm: (a, b) => confirmBox(a, b, a, t('cancel')), sendChat: (body) => comp.sendBody(body), view: () => S.v });
  for (const k of ['game', 'gdraw', 'gsys', 'gguess', 'game_err']) sock.on(k, (f) => gameUI.onFrame({ ...f, t: k }));
  const comp = composer({
    contactGuard: true, abuseGuard: true,
    onGames: () => openGamesSheet({ h, modal, lang: getLang, kind: 'p', ga, board: gameBoard, avatar: (p, n) => avatar(p, n), onStart: (id) => { if (!ended) gameUI.start(id); }, onTopic: () => comp.topic() }),
    intercept: (b) => !ended && gameUI.intercept(b),
    onSend: (body) => {
      if (ended) return;
      const id = newId(), at = Date.now();
      list.add({ id, mine: true, ...body, at, status: sock.up ? undefined : t('sending') });
      transcript.push({ mine: true, ...body, at }); friendNudge();
      S.lastLine = { mine: true, ...body }; S.lastAt = at;
      // encrypted on this device; the server only relays the ciphertext (the reply id travels inside it too)
      sendQ = sendQ.then(async () => { if (!session || session.ended) return; const c = await session.encrypt(body); const out = { t: 'msg', id, e: c.e, n: c.n }; sock.send(out); unacked.set(id, out); }).catch(() => list.mark(id, 'blocked', t('secureFail')));
      if (body.re) ga('stranger_reply', { where: 'chat' });
    },
    onTyping: (on) => sock.send({ t: 'typing', on }),
    onNext: async () => {
      if (ended) return findNew();
      if (!(await confirmNextOnce())) return;
      noAgain = true; finish('skip'); findNew();
    },
  });
  const findNew = () => { if (againSock) againSock.close(); rc = null; startMatching(peer.pub); };
  const leave = async () => { if (ended) return; if (!(await confirmBox(t('endTitle'), t('leaveBody'), t('endChat'), t('stay')))) return; finish('leave'); list.sys(t('youEndedChat')); showEnded(t('youEnded')); };
  const addBtn = h('button', { type: 'button', class: 'add-friend-ic', 'aria-label': t('addFriend'), title: t('addFriend'), onpointerdown: (e) => e.preventDefault() }, h('span', { class: 'af-ic', svg: ICON_PERSON_PLUS }), h('span', { class: 'af-label' }));
  const setAdd = (st) => {   // none | sent | asked | friends
    addBtn.dataset.state = st;
    addBtn.querySelector('.af-ic').innerHTML = st === 'friends' ? ICON_PERSON_CHECK : ICON_PERSON_PLUS;
    addBtn.querySelector('.af-label').textContent = st === 'asked' ? t('accept') : '';
    addBtn.setAttribute('aria-label', st === 'friends' ? t('nowFriends') : st === 'asked' ? t('accept') : st === 'sent' ? t('requestSentShort') : t('addFriend'));
  };
  setAdd('none');
  // 2.7: a good chat (15+ messages, both sides talking) → one slim banner under the header + a green dot on the icon that stays
  let nudged = false;
  function friendNudge() {
    if (nudged || ended || friendState === 'friends' || addBtn.dataset.state === 'sent') return;
    const mineN = transcript.filter((x) => x.mine).length, theirN = transcript.length - mineN;
    if (transcript.length < GOOD_CHAT_MSGS || mineN < 5 || theirN < 5) return;
    nudged = true; addBtn.classList.add('has-dot'); ga('add_friend_nudge_shown', {});
    const bn = h('div', { class: 'friend-nudge', role: 'note' }, h('span', { class: 'fn-ic', svg: ICON_PERSON_PLUS }), h('span', { class: 'fn-t', text: t('friendNudge') }),
      h('button', { type: 'button', class: 'btn btn-primary btn-sm fn-add', text: t('addFriend'), onclick: () => { ga('add_friend_nudge_accepted', {}); bn.remove(); addBtn.click(); } }),
      h('button', { type: 'button', class: 'icon-btn ghost fn-x', 'aria-label': t('close'), text: '✕', onclick: () => bn.remove() }));
    list.el.before(bn);
  }
  addBtn.addEventListener('click', () => {
    addBtn.classList.remove('has-dot'); const nb = addBtn.closest('.view') && addBtn.closest('.view').querySelector('.friend-nudge'); if (nb) nb.remove();
    if (friendState === 'friends' || ended || addBtn.dataset.state === 'sent') return;
    sock.send({ t: 'friend_add' });
    if (addBtn.dataset.state !== 'asked') { setAdd('sent'); toast(t('requestSentShort')); }
  });
  const header = chatBar({
    av: avatar(peer, 38), name: t('stranger'), status: onlineText(), extra: [addBtn], back: () => go('chat', { force: true }), nick: { key: () => Nicks.keyPub(peer.friend || peer.pub), plain: () => (peer.nick ? maskName(peer.nick) : t('stranger')) },
    menu: () => [
      friendState !== 'friends' && !ended ? { svg: ICON_PERSON_PLUS, label: t('addFriend'), onclick: () => addBtn.click() } : null,
      !ended ? { icon: '➕', label: t('inviteToGroup'), onclick: () => pickGroupThen((g) => sendGroupInvite(g, { chat: m.chat, token: m.token })) } : null,
      { icon: '⚑', label: t('report'), onclick: () => reportFlow(async (reason) => {
        // the chat is end-to-end encrypted: our team can only see messages if the reporter chooses to send them
        const share = await confirmBox(t('reportShareTitle'), t('reportShareBody'), t('reportShareYes'), t('reportShareNo'));
        const recent = share ? transcript.slice(-30).map((x) => ({ mine: !!x.mine, text: x.text !== undefined ? String(x.text) : '[sticker: ' + x.sticker + ']', at: x.at })) : [];
        sock.send({ t: 'report', reason, transcript: recent }); noAgain = true; ga('stranger_report', { where: 'chat', shared: share ? 'yes' : 'no' }); }) },
      { icon: '⛔', label: t('block'), danger: true, onclick: () => { blocks.add(peer.pub, peer.nick); sock.send({ t: 'block' }); toast(t('blockedToast')); noAgain = true; ended = true; showEnded(t('youEnded')); } },
      { icon: '💾', label: t('saveChat'), onclick: () => { saveOn = true; saveTranscript(true); toast(t('savedToast')); ga('stranger_save_chat'); } },
      ended ? { icon: '←', label: t('backToChats'), onclick: () => go('chat', { force: true }) } : { icon: '🚪', label: t('leaveChat'), danger: true, onclick: leave },
    ],
  });
  const endPanel = h('div', { class: 'ended', hidden: true });
  let askedLine = null, pendingLine = null;
  list.note('🔒 ' + t('e2eNote'));
  list.note('🔒 ' + t('noPersonalDetails'));
  list.sys(m.again ? t('againConnected') : m.src === 'confess' ? '🌙 ' + t('fromConfession') : m.knock ? t(m.knock === 'visitor' ? 'knockIn' : 'knockOpened') : t('connected'));
  if (m.common.length) list.sys(t('common', m.common.join(', ')));
  let typingTimer = null;
  const baseStatus = () => { if (ended) return null; const d = downText(sock); return d ? [d, 'warn'] : peerAway ? [t('peerAway'), 'warn'] : [onlineText(), '']; };
  const setTyping = (on) => {
    list.typing(on); clearTimeout(typingTimer);
    if (on) { header.setStatus(t('strangerTyping'), 'typing'); typingTimer = setTimeout(() => setTyping(false), 6000); }
    else { const b = baseStatus(); if (b) header.setStatus(b[0], b[1]); }
  };
  const refreshStatus = () => { const b = baseStatus(); if (b) header.setStatus(b[0], b[1]); };
  const sendRead = () => { if (lastPeerMsg && S.mounted && settings.get('readReceipts') && document.visibilityState === 'visible' && !ended) { sock.send({ t: 'read', id: lastPeerMsg }); lastPeerMsg = null; } };
  const onVis = () => sendRead();
  document.addEventListener('visibilitychange', onVis);

  function showEnded(statusText) {
    if (S.ended) return; S.ended = ended = true;
    setTimeout(refreshBadges, 0);   // the "Live" badge goes
    setTimeout(() => session && session.end(), 400);   // the keys are gone with the chat
    if (!S.mounted && view === 'chat' && !current && !state.openFriend) setTimeout(() => { if (!S.mounted && view === 'chat' && !current && !state.openFriend) go('chat', { force: true }); }, 0);   // the list drops it at once
    comp.setDisabled(true); setTyping(false); clearTimeout(typingTimer);
    header.setStatus(statusText || t('statusLeft'), 'left');
    comp.el.hidden = true;
    addBtn.hidden = true; if (comp.next) comp.next.hidden = true;
    endPanel.hidden = false;
    if (activeComposer === comp) activeComposer = null;
    const againBtn = noAgain ? null : h('button', { type: 'button', class: 'btn btn-ghost', text: '🔁 ' + t('talkAgain'), onclick: () => talkAgain(againBtn, againNote) });
    const againNote = noAgain ? null : h('p', { class: 'small muted', text: t('talkAgainHint') });
    const rateRow = h('div', { class: 'rate' }, h('span', { text: t('howWas') }),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': '👍', text: '👍', onclick: () => rate(true) }),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': '👎', text: '👎', onclick: () => rate(false) }));
    const shareRow = h('div', { class: 'share-row', hidden: true }, h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: '📣 ' + t('shareStranger'), onclick: () => shareSheet('after_chat') }));
    const showShare = () => { shareRow.hidden = false; };
    if (transcript.length >= 6) showShare();
    if (m.knock === 'visitor') endPanel.append(rateRow, ownCard('chat_end'), h('div', { class: 'end-actions' }, h('button', { type: 'button', class: 'btn btn-ghost', text: L().home, onclick: () => go('chat', { force: true }) })));   // a link chat: their own link next, never random matchmaking
    else endPanel.append(...[rateRow, shareRow, h('div', { class: 'end-actions' }, againBtn, h('button', { type: 'button', class: 'btn btn-primary', text: t('findNew'), onclick: findNew })), againNote].filter(Boolean));
    async function rate(up) {
      rateRow.innerHTML = ''; rateRow.append(h('span', { class: 'muted', text: t('thanksRating') }));
      ga('stranger_rate', { rating: up ? 'up' : 'down' });
      if (up) { maybeInstallBanner(); showShare(); }
      try { await fetch((config.api || '') + '/api/rate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, chat: m.chat, token: m.token, up }) }); } catch (_) {}
    }
    saveTranscript();
    if (transcript.length >= 6) maybeInstallBanner();
    document.removeEventListener('visibilitychange', onVis);
    refreshBadges();
  }
  function talkAgain(btn, note) {
    btn.disabled = true;
    let left = 60, timer = null;
    const tick = () => { btn.textContent = t('talkWaiting', left); if (--left < 0) clearInterval(timer); };
    const againKeys = E2E.randomKeys();
    againKeys.then((k) => { againSock = connect(wsUrl(config.ws, '/ws/match', { again: m.chat, token: m.token, pk: k.pub }), { reconnect: true, giveUpMs: 60000, where: 'again' }); wireAgain(); });
    function wireAgain() {
    againSock.on('again_waiting', () => { if (!timer) { tick(); timer = setInterval(tick, 1000); } });
    againSock.on('matched', async (f) => { clearInterval(timer); againSock.close(); againSock = null;
      if (!S.mounted || current) { ga('stranger_match_discarded', { why: 'talk_again_left' }); return; }   // they left this screen: never pulled into a chat
      ga('stranger_talk_again', { result: 'matched' });
      try { f.session = await (await againKeys).finish(f.peerPk, f.chat); } catch (_) { return toast(t('secureFail'), 3500); }
      if (!S.mounted || current) return;
      beep('match'); openChat(f); });
    againSock.on('again_timeout', () => { clearInterval(timer); btn.textContent = t('talkTimeout'); ga('stranger_talk_again', { result: 'timeout' }); if (note) note.hidden = true; });
    againSock.on('*', (f) => { if (f.t === 'error') { clearInterval(timer); btn.textContent = t('talkTimeout'); } });
    }
  }
  function saveTranscript(force) {
    if (!(force || saveOn || settings.get('saveRandom')) || !transcript.length) return;
    savedChats.save({ id: m.chat, at: Date.now(), peer: { nick: peerName(), emoji: peer.emoji, hue: peer.hue }, lines: transcript }).catch(() => {});
  }
  function finish(how) { if (!ended) { sock.send({ t: how }); ended = true; } saveTranscript(); setTimeout(() => session && session.end(), 400); setTimeout(() => sock.close(), 300); document.removeEventListener('visibilitychange', onVis); }
  const gotLine = (at) => { S.lastAt = at || Date.now(); if (!S.mounted) { S.unread++; refreshBadges(); } };

  sock.on('msg', (f0) => { recvQ = recvQ.then(async () => {
    if (list.byId && list.byId.has(f0.id)) return;   // already have it (sent again after a reconnect)
    const body = session && f0.e ? await session.decrypt(f0.e, f0.n) : null;
    if (!body) { if (!badShown) { badShown = true; list.sys('⚠️ ' + t('undecryptable')); } return; }
    const f = { id: f0.id, at: f0.at, text: typeof body.text === 'string' ? noBidi(body.text) : undefined, sticker: typeof body.sticker === 'string' && STICKERS[body.sticker] ? body.sticker : undefined, re: typeof body.re === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(body.re) ? body.re : undefined };
    if (f.text === undefined && f.sticker === undefined) return;
    list.add({ id: f.id, mine: false, text: f.text, sticker: f.sticker, re: f.re, at: f.at }); transcript.push({ mine: false, text: f.text, sticker: f.sticker, at: f.at }); friendNudge(); S.lastLine = { mine: false, text: f.text, sticker: f.sticker }; setTyping(false); beep();
    lastPeerMsg = f.id; sendRead(); gotLine(f.at); }).catch(() => {}); });
  sock.on('sent', (f) => { unacked.delete(f.id); list.mark(f.id, null, ''); });
  sock.on('reopen', () => { for (const o of unacked.values()) sock.send(o); });
  sock.on('read', (f) => list.seen(f.id));
  sock.on('blocked', (f) => { list.mark(f.id, 'blocked', t('blockedReason.' + f.reason)); if (CONTACT_SERVER.includes(f.reason)) return comp.contactNote(f.match ? { match: f.match, rule: f.rule } : null); if (f.reason !== 'peer_gone' && f.reason !== 'peer_away') toast(t('blockedReason.' + f.reason)); });
  sock.on('typing', (f) => setTyping(!!f.on));
  sock.on('react', (f) => list.addReaction(f.id, f.emoji, false, f.off ? -1 : 1));
  whileDown(sock, () => { if (!ended) refreshStatus(); });
  sock.on('replaced', () => { if (!ended) toast(t('openElsewhere'), 5000); });
  sock.on('chat_ready', (f) => { peerAway = !f.peerHere && transcript.length > 0; refreshStatus(); gameUI.sync(); });
  sock.on('peer_away', () => { if (!ended) { peerAway = true; setTyping(false); refreshStatus(); } });
  sock.on('peer_here', () => { peerAway = false; refreshStatus(); });
  sock.on('peer_left', (f) => { if (f && f.how && f.how !== 'leave') noAgain = true; if (ended) return; list.sys(t('strangerLeft'), '', 'sys-left'); showEnded(); gotLine(); autoConnect(); });
  // Settings → "Auto-connect after a chat ends" (OFF by default): only when the stranger left, only while this ended chat is
  // still on screen, with a 3 s countdown you can cancel. Never from another screen, never after you ended it yourself.
  function autoConnect() {
    if (!settings.get('autoConnect')) return;
    let n = 3, stop = false;
    const note = h('p', { class: 'small muted auto-next', role: 'status' }), cancel = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: t('cancel'), onclick: () => { stop = true; row.remove(); } });
    const row = h('div', { class: 'auto-next-row' }, note, cancel);
    endPanel.prepend(row);
    const tick = () => { if (stop || !S.mounted || view !== 'chat') return row.remove(); if (n <= 0) { row.remove(); return findNew(); } note.textContent = t('autoNextIn', n); n--; setTimeout(tick, 1000); };
    tick();
  }
  sock.on('friend_pending', () => { friendState = 'pending'; setAdd('sent'); if (pendingLine) pendingLine.remove(); pendingLine = list.sys(t('friendPending')); });
  sock.on('friend_asked', () => { if (friendState !== 'friends') setAdd('asked'); if (askedLine) askedLine.remove(); askedLine = list.sys(t('friendAsked'), h('div', { class: 'banner' }, h('button', { class: 'btn btn-primary btn-sm', text: t('addFriend'), onclick: (e) => { sock.send({ t: 'friend_add' }); e.target.disabled = true; } }))); gotLine(); });
  sock.on('friend_added', (f) => { friendState = 'friends'; setAdd('friends'); if (askedLine) { askedLine.remove(); askedLine = null; } if (pendingLine) { pendingLine.remove(); pendingLine = null; } peer.mask = f.nick; header.setName(peerName()); list.sys(t('nowFriends')); knownFriends.add(f.friend); notices.add('friends_now', { nick: f.nick, friend: f.friend }, 'fn:' + f.friend); ga('stranger_friend_add', { where: 'chat' }); ensureFriendSocket(); });
  sock.on('reported', (f) => { if (f && f.game) return; toast(t('reported')); noAgain = true; showEnded(t('youEnded')); });
  sock.on('error', (f) => { if (f && (f.code === 'chat_ended' || f.code === 'not_member')) { if (!ended) { list.sys(t('strangerLeft'), '', 'sys-left'); showEnded(); } } });
  sock.on('*', (f) => { const r = refusal(f); if (r) { toast(r, 5000); noAgain = true; showEnded(t('youEnded')); } });
  sock.on('close', () => { if (!ended) { list.sys(t('strangerLeft'), '', 'sys-left'); showEnded(); } });

  Object.assign(S, {
    active: () => !ended,
    title: () => peerName(),
    preview: () => (S.lastLine ? (S.lastLine.mine ? t('you') + ': ' : '') + snippet(S.lastLine) : t('statusConnected')),
    mount(v) {
      S.mounted = true; S.unread = 0;
      v.innerHTML = '';
      S.v = v; v.append(header.el, gameUI.pane, list.el, endPanel, comp.el);
      v.style.display = 'flex'; v.style.flexDirection = 'column';
      activeComposer = ended ? null : comp;
      list.scroll();
      if (!ended) comp.ta.focus();
      sendRead();
    },
    unmount() { S.mounted = false; if (ended && againSock) { againSock.close(); againSock = null; } },   // left the ended chat: "Talk again" stops waiting
    leaveNow() { if (!ended) { finish('leave'); list.sys(t('youEndedChat')); showEnded(t('youEnded')); } },
    dispose() { finish('leave'); if (againSock) againSock.close(); },
  });
  return S;
}

function reportFlow(onReport) {
  const reasons = ['spam', 'harassment', 'sexual', 'hate', 'minor', 'scam', 'bot', 'other'];
  return modal((box, close) => box.append(h('h3', { text: t('reportTitle') }), h('p', { class: 'small muted', text: t('reportBody') }),
    h('div', { class: 'list' }, ...reasons.map((r) => h('button', { class: 'item', type: 'button', text: t('reasons.' + r), onclick: () => { onReport(r); close(r); } }))),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('cancel'), onclick: () => close(null) }))));
}


// ══════════ groups (Groups 2.0): my groups, pins, invites, the add-member picker ══════════
const GROUP_ICONS = QUICK_EMOJI;
/** a group's row in the chat list: the last message ("Nick: text"), never just "Public group" */
function groupPreview(g, gu) {
  const l = g.last;
  if (l && (l.text || l.sticker)) return (l.mine ? t('you') : maskName(l.nick || '')) + ': ' + (l.sticker ? '🐱 ' + t('stickerWord') : l.text);
  return gu ? t('newInGroup', gu) : t('noMessagesYet');
}
const noteGroupLast = (id, last) => { const g = LS.get('stranger_group_' + id); if (g) LS.set('stranger_group_' + id, { ...g, last: { nick: String(last.nick || ''), text: String(last.text || '').slice(0, 80), sticker: !!last.sticker, mine: !!last.mine, at: last.at || Date.now() } }); };
/** Phase 3: merged duplicates — the saved copy becomes the main group (unread counts move with it) */
function applyMerges(merged) {
  for (const [dup, main] of Object.entries(merged || {})) {
    const old = LS.get('stranger_group_' + dup); if (!old) continue;
    const n = gunread.get(dup); gunread.clear(dup);
    const pins = LS.get('stranger_gpins', []);
    try { localStorage.removeItem('stranger_group_' + dup); } catch (_) {}
    if (!LS.get('stranger_group_' + main.id)) keepGroup(main.id, { title: main.title, icon: main.emoji, pub: true, slug: main.slug, ...(old.last ? { last: old.last } : {}) });
    if (n) gunread.add(main.id, n);
    if (Array.isArray(pins)) LS.set('stranger_gpins', pins.map((x) => (x === dup ? main.id : x)).filter((x, i, a) => a.indexOf(x) === i));
  }
}
function myGroups() {
  return Object.keys(localStorage).filter((k) => k.startsWith('stranger_group_')).map((k) => ({ id: k.slice('stranger_group_'.length), ...(LS.get(k) || {}) }))
    .filter((g) => g.title !== undefined).sort((a, b) => (b.at || 0) - (a.at || 0));
}
function keepGroup(id, info) { LS.set('stranger_group_' + id, { ...(LS.get('stranger_group_' + id) || {}), base: config.ws, at: Date.now(), ...info }); }
// pinned groups (this device only): up to 5, in the order the person dragged them
const gpins = {
  list() { const l = LS.get('stranger_gpins', []); return Array.isArray(l) ? l.filter((id) => LS.get('stranger_group_' + id)).slice(0, GROUP.pinsMax) : []; },
  has(id) { return this.list().includes(id); },
  toggle(id) { const l = this.list(); if (l.includes(id)) { LS.set('stranger_gpins', l.filter((x) => x !== id)); return false; } if (l.length >= GROUP.pinsMax) { toast(t('pinsFull', GROUP.pinsMax)); return null; } LS.set('stranger_gpins', [...l, id]); return true; },
  set(order) { LS.set('stranger_gpins', order.slice(0, GROUP.pinsMax)); },
};
/** target: { to: friendKey } | { mask: 'Name#1234' } | { chat, token } (the stranger of a 1-to-1 chat) */
async function sendGroupInvite(group, target, quiet = false) {
  try {
    const r = await (await fetch((config.api || '') + '/api/group/invite', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, group, ...target }) })).json();
    if (!quiet) toast(r.ok ? t('inviteSentToast') : (t('groupErr.' + r.error) === 'groupErr.' + r.error ? t('connError') : t('groupErr.' + r.error)), 3500);
    if (r.ok) ga('stranger_group_invite', { how: target.to ? 'friend' : target.mask ? 'mask' : 'chat' });
    return r.ok;
  } catch (_) { if (!quiet) toast(t('connError')); return false; }
}
/** "Invite to my group": pick one of my groups (or create one), then `fn(groupId)` */
function pickGroupThen(fn) {
  const gs = myGroups();
  if (!gs.length) return createGroupFlow();
  if (gs.length === 1) return fn(gs[0].id);
  modal((box, close) => box.append(h('h3', { text: t('inviteToGroup') }),
    h('div', { class: 'list' }, ...gs.map((g) => h('button', { type: 'button', class: 'item', onclick: () => { close(); fn(g.id); } }, h('span', { class: 'room-ic', text: g.icon || '🔒' }), h('span', { class: 'grow' }, h('b', { text: g.title || t('privateGroup') })), '›'))),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))), 'sheet');
}
/** a picker: my friends (checkboxes), people met today, and search by Mask ID. `exclude` = Mask IDs already in. → [{to}|{mask}] */
function peoplePicker({ title, cta, exclude = [], onDone }) {
  const ex = new Set(exclude.map((x) => String(x).toLowerCase()));
  const chosen = new Map();
  const row = (key, p, target) => {
    const cb = h('input', { type: 'checkbox', 'aria-label': p.nick || t('stranger'), onchange: (e) => { if (e.target.checked) chosen.set(key, target); else chosen.delete(key); count(); } });
    return h('label', { class: 'item pick-row' }, cb, avatar(p, 34), h('span', { class: 'grow' }, h('b', { text: maskName(p.nick) || t('stranger') })));
  };
  const friends = state.friends.filter((f) => !ex.has(String(f.nick || '').toLowerCase()));
  const metToday = met.list().filter((m) => m.friend && !state.friends.some((f) => f.friend === m.friend));
  const go2 = h('button', { class: 'btn btn-primary', text: cta, disabled: true });
  const count = () => { go2.disabled = !chosen.size; go2.textContent = chosen.size ? cta + ' (' + chosen.size + ')' : cta; };
  return modal((box, close) => {
    go2.onclick = () => { const l = [...chosen.values()]; close(); onDone(l); };
    box.append(h('h3', { text: title }),
      h('h4', { class: 'pick-h', text: t('friends') + (friends.length ? ' · ' + friends.length : '') }),
      friends.length ? h('div', { class: 'list pick-list' }, ...friends.map((f) => row('f:' + f.friend, f, { to: f.friend }))) : h('p', { class: 'muted small', text: t('noFriendsYet') }),
      metToday.length ? h('h4', { class: 'pick-h', text: t('metToday') }) : null,
      metToday.length ? h('div', { class: 'list pick-list' }, ...metToday.map((m) => row('t:' + m.friend, { ...m, nick: m.nick || t('stranger') }, { to: m.friend }))) : null,
      h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('cancel'), onclick: () => close() }), go2));
  }, 'sheet');
}
const groupErrText = (r) => (r && r.error === 'bad_name' ? t('badName.' + (r.reason || 'language')) : r && r.error === 'too_many_groups' ? t('tooManyGroups', GROUP.createsPerDay) : r && r.error === 'too_many_groups_network' ? t('tooManyGroupsNet') : r && r.error === 'rooms_full' ? t('roomsFull') : r && r.error === 'slow_down' ? t('slowDownTry') : t('connError'));
/** "+ Create group": (1) name + emoji (templates, quick picks or the emoji keyboard) → (2) Public / Private → Done */
function createGroupFlow(prefill = '') {
  let icon = '💬', vibe = '', template = '', pub = true;
  const nameIn = h('input', { type: 'text', maxlength: String(GROUP.titleMax), placeholder: t('groupNamePh'), 'aria-label': t('groupTitle'), value: prefill, class: 'g-name-in' });
  const err = h('p', { class: 'small g-err', role: 'alert', hidden: true });
  const shown = h('button', { type: 'button', class: 'g-emoji-now', 'aria-label': t('groupIcon'), text: icon });
  const kb = h('input', { type: 'text', class: 'g-emoji-kb', 'aria-label': t('emojiKeyboard'), placeholder: '🙂', maxlength: '16', autocomplete: 'off',
    oninput: () => { const e = cleanEmoji(kb.value, ''); if (e) { setIcon(e); kb.value = ''; } } });
  const setIcon = (e) => { icon = e; shown.textContent = e; icons.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.textContent === e))); };
  const icons = h('div', { class: 'icon-row', role: 'radiogroup', 'aria-label': t('groupIcon') }, ...GROUP_ICONS.map((ic) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(ic === icon), text: ic, onclick: () => setIcon(ic) })));
  shown.onclick = () => kb.focus();
  const tpls = h('div', { class: 'chips-scroll', 'aria-label': t('templates') }, ...TEMPLATES.map((tp) => h('button', { type: 'button', class: 'chip', text: tp.emoji + ' ' + tp.title,
    onclick: (e) => { template = tp.id; nameIn.value = tp.title; vibe = tp.vibe; setIcon(tp.emoji); tpls.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === e.currentTarget))); err.hidden = true; } })));
  const showErr = (msg) => { err.textContent = msg; err.hidden = false; };
  modal((box, close) => {
    const step1 = () => {
      box.innerHTML = '';
      box.append(h('div', { class: 'g-steps', text: t('stepOf', { n: 1, of: 2 }) }), h('h3', { text: t('createGroup') }), tpls,
        h('div', { class: 'g-name-row' }, shown, nameIn), err,
        h('p', { class: 'small muted', text: t('pickEmoji') }), icons, h('label', { class: 'small muted g-kb-l' }, t('emojiKeyboard'), kb),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('cancel'), onclick: () => close() }),
          h('button', { class: 'btn btn-primary', text: t('next') + ' →', onclick: () => {
            const title = cleanTitle(nameIn.value);
            const bad = checkGroupText(title);
            if (bad) return showErr(bad === 'empty' ? t('badName.empty') : t('badName.' + bad));
            step2();
          } })));
      setTimeout(() => nameIn.focus(), 50);
    };
    const step2 = () => {
      box.innerHTML = '';
      const opt = (val, emoji, title, body) => h('button', { type: 'button', class: 'g-vis', role: 'radio', 'aria-checked': String(pub === val), onclick: (e) => { pub = val; box.querySelectorAll('.g-vis').forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget))); } },
        h('span', { class: 'g-vis-e', text: emoji }), h('span', { class: 'grow' }, h('b', { text: title }), h('small', { text: body })));
      const done = h('button', { class: 'btn btn-primary', text: t('done') + ' ✓' });
      done.onclick = async () => {
        done.disabled = true;
        try {
          const r = await fetch(config.api + '/api/group', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, title: cleanTitle(nameIn.value), icon, pub, vibe, template }) });
          const g = await r.json();
          if (!g.ok && g.error === 'name_taken' && g.group) {   // one public group per name: offer the one that exists
            done.disabled = false;
            if (await confirmBox(t('nameTakenTitle'), t('nameTakenBody', g.group.title), t('joinIt'), t('cancel'))) { close(); keepGroup(g.group.id, { title: g.group.title, icon: g.group.emoji, pub: true, slug: g.group.slug }); openRoom({ group: g.group.id, source: 'name_taken' }); }
            return;
          }
          if (!g.ok) { done.disabled = false; return showErr(groupErrText(g)); }
          close();
          keepGroup(g.id, { owner: g.ownerToken, title: g.title, code: g.code, icon: g.icon, pub: g.pub, slug: g.slug, vibe: g.vibe });
          groupsCache = null;
          ga('group_created', { visibility: pub ? 'public' : 'private', template: template || 'none' });
          openRoom({ group: g.id });
        } catch (_) { done.disabled = false; showErr(t('connError')); }
      };
      box.append(h('div', { class: 'g-steps', text: t('stepOf', { n: 2, of: 2 }) }), h('h3', { text: shown.textContent + ' ' + cleanTitle(nameIn.value) }),
        h('div', { class: 'g-vis-row', role: 'radiogroup', 'aria-label': t('whoCanJoin') }, opt(true, '🌍', t('publicGroup'), t('publicGroupHint')), opt(false, '🔒', t('privateGroupT'), t('privateGroupHint'))),
        err, h('p', { class: 'small muted', text: t('descLater') }),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: '← ' + t('back'), onclick: () => step1() }), done));
    };
    step1();
  }, 'sheet g-create');
}

// ══════════ the Group tab: search, filter chips, 🔥 Trending now · ✨ New · ⭐ My groups ══════════
let groupsCache = null;   // { at, groups } from GET /groups (public groups only — never private ones)
const TOPIC_TAGS = { everyone: ['fun'], study: ['study'], bangladesh: ['bangla'], cricket: ['cricket'], tech: [], music: ['fun'], movies: ['fun'], gaming: ['fun'], latenight: ['latenight'], random: ['fun'] };
function topicGroups() {
  const counts = {}; (config && config.rooms || []).forEach((r) => (counts[r.room] = r.online));
  return ROOMS.map((r) => ({ id: 'topic:' + r, topic: r, title: t('roomNames.' + r), emoji: ROOM_ICON[r], vibe: t('topicVibe'), tags: TOPIC_TAGS[r] || [], online: counts[r] || 0, msgs1h: 0, created: 0, av: [] }));
}
async function loadGroups(force = false) {
  if (!force && groupsCache && Date.now() - groupsCache.at < 15000) return groupsCache.groups;
  try {
    const r = await fetch((config.api || '') + '/groups', { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
    const j = await r.json();
    if (j && j.ok) { groupsCache = { at: Date.now(), groups: j.groups || [] }; LS.set('stranger_groups_cache', groupsCache); applyMerges(j.merged); }
  } catch (_) { /* keep what we have */ }
  return groupsCache ? groupsCache.groups : null;
}
const agoText = (at) => {
  const s = Math.max(0, (Date.now() - at) / 1000);
  try { const rtf = new Intl.RelativeTimeFormat(getLang() === 'bn' ? 'bn' : 'en', { numeric: 'auto' });
    return s < 60 ? t('justNow') : s < 3600 ? rtf.format(-Math.round(s / 60), 'minute') : s < 86400 ? rtf.format(-Math.round(s / 3600), 'hour') : rtf.format(-Math.round(s / 86400), 'day'); } catch (_) { return ''; }
};
const numText = (n) => Number(n || 0).toLocaleString(getLang() === 'bn' ? 'bn-BD' : 'en-US');
function activeLine(g) {
  if (g.online > 0) return t('gActiveNow', numText(g.online));
  if (g.last && !g.topic) return t('activeAgo', agoText(g.last));
  return g.topic ? t('openToAll') : t('quietNow');
}
/** one big card: emoji, name, one-line vibe, avatars of people active now, "active 2 min ago" */
function groupCard(g, opts = {}) {
  const isNew = !g.topic && g.created && Date.now() - g.created < 3 * 86400000 && (g.members || 0) < 10;   // older than 3 days or 10+ members: no ✨ New
  const avs = (g.av || []).slice(0, 4);
  const card = h('button', { type: 'button', class: 'gcard' + (opts.pinned ? ' pinned' : ''), 'data-gid': g.id, onclick: () => openGroupItem(g, opts.source || 'list') },
    h('span', { class: 'g-emoji', 'aria-hidden': 'true', text: g.emoji || '💬' }),
    h('span', { class: 'g-body' },
      h('span', { class: 'g-r1' }, h('b', { class: 'g-name', text: g.title }),
        opts.pinned ? h('span', { class: 'g-pin', 'aria-label': t('pinned'), text: '📌' }) : null,
        g.back ? h('span', { class: 'g-tag back', text: '🔄 ' + t('backOnline') }) : isNew ? h('span', { class: 'g-tag new', text: '✨ ' + t('newTag') }) : null,
        !g.topic && g.pub === false ? h('span', { class: 'g-tag', text: '🔒' }) : null),
      g.vibe ? h('span', { class: 'g-vibe', text: g.vibe }) : null,
      h('span', { class: 'g-r3' },
        avs.length ? h('span', { class: 'g-avs', 'aria-hidden': 'true' }, ...avs.map((a) => avatar({ nick: '', emoji: a.e, hue: a.h }, 22))) : null,
        h('span', { class: 'g-act' + (g.online > 0 ? ' live' : ''), text: activeLine(g) }),
        g.members ? h('span', { class: 'g-mem', text: t('membersShort', numText(g.members)) }) : null)));
  return card;
}
function openGroupItem(g, source) {
  if (g.topic) return openRoom({ room: g.topic });
  if (!LS.get('stranger_group_' + g.id)) keepGroup(g.id, { title: g.title, icon: g.emoji, pub: g.pub !== false, slug: g.slug, vibe: g.vibe, joinSource: source });
  openRoom({ group: g.id, source });
}
/** long-press or ⋮ on a joined group: 📌 Pin / Unpin (pins stay on this device) */
function groupMenu(anchor, g, redraw) {
  const pinned = gpins.has(g.id);
  popMenu(anchor, [
    { icon: '📌', label: pinned ? t('unpin') : t('pin'), onclick: () => { const r = gpins.toggle(g.id); if (r !== null) { toast(r ? t('pinnedToast') : t('unpinnedToast')); redraw(); } } },
    { icon: '💬', label: t('openGroup'), onclick: () => openGroupItem(g, 'mine') },
  ]);
}
function withHold(el, fn) {   // long-press (500 ms) → fn; a normal tap stays a tap
  let timer = null, fired = false;
  el.addEventListener('pointerdown', (e) => { fired = false; timer = setTimeout(() => { fired = true; fn(e); }, 500); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, () => clearTimeout(timer));
  el.addEventListener('click', (e) => { if (fired) { e.preventDefault(); e.stopImmediatePropagation(); fired = false; } }, true);
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); clearTimeout(timer); fired = true; fn(e); });
}
function roomsView() {
  const v = viewEl();
  const recent = () => LS.get('stranger_gsearch', []);
  const remember = (q) => { q = q.trim(); if (!q) return; LS.set('stranger_gsearch', [q, ...recent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6)); };
  let chip = sessionStorage.getItem('stranger_gchip') || 'all', query = '';
  const search = h('input', { type: 'search', class: 'g-search', placeholder: t('searchGroupsPh'), 'aria-label': t('searchGroups'), autocomplete: 'off', enterkeyhint: 'search', maxlength: '60' });
  const chips = h('div', { class: 'chips-scroll g-chips', role: 'toolbar', 'aria-label': t('filters') },
    ...['all', 'active', ...TAGS].map((c) => h('button', { type: 'button', class: 'chip', 'data-chip': c, 'aria-pressed': String(c === chip), text: t('gchip.' + c),
      onclick: () => { chip = c; try { sessionStorage.setItem('stranger_gchip', c); } catch (_) {} chips.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.chip === c))); draw(); } })));
  const recents = h('div', { class: 'g-recent', hidden: true });
  const body = h('div', { class: 'g-body-list', 'aria-live': 'polite' });
  const fab = h('button', { type: 'button', class: 'fab', 'aria-label': t('createGroup'), onclick: () => createGroupFlow() }, h('span', { 'aria-hidden': 'true', text: '+' }), ' ' + t('createGroupShort'));
  v.append(topBar(t('rooms')), h('div', { class: 'g-top' }, search, recents, chips), h('div', { class: 'view-pad g-pad' }, body), fab);
  const all = () => [...((groupsCache && groupsCache.groups) || []), ...topicGroups()];
  const section = (title, items, opts = {}) => h('section', { class: 'g-sec' + (opts.cls ? ' ' + opts.cls : '') }, h('h2', { class: 'g-h', text: title }),
    items.length ? h('div', { class: 'g-list' }, ...items) : h('p', { class: 'muted small g-empty', text: opts.empty || t('noGroupsYet') }));
  const mineCards = () => {
    const mine = myGroups(), pins = gpins.list();
    const pinned = pins.map((id) => mine.find((g) => g.id === id)).filter(Boolean);
    const rest = mine.filter((g) => !pins.includes(g.id));
    const live = new Map(((groupsCache && groupsCache.groups) || []).map((g) => [g.id, g]));
    const toCard = (g, isPinned) => {
      const d = live.get(g.id) || {};
      const c = groupCard({ ...d, id: g.id, title: g.title || d.title || t('privateGroup'), emoji: g.icon || d.emoji || '💬', vibe: g.vibe || d.vibe, pub: g.pub, last: d.last || g.at, online: d.online || 0, av: d.av, members: d.members }, { pinned: isPinned, source: 'mine' });
      const gu = gunread.get(g.id);
      c.querySelector('.g-r1').append(h('span', { class: 'g-unread', 'data-gunread': g.id, 'aria-label': t('newInGroup', gu), text: String(gu), hidden: !gu }));
      const wrap = h('div', { class: 'gwrap', 'data-gid': g.id }, c,
        isPinned ? h('button', { type: 'button', class: 'g-drag', 'aria-label': t('dragToReorder'), text: '⠿' }) : null,
        h('button', { type: 'button', class: 'g-more icon-btn ghost', 'aria-label': t('more'), 'aria-haspopup': 'menu', text: '⋮', onclick: (e) => groupMenu(e.currentTarget, g, draw) }));
      withHold(c, () => groupMenu(wrap.querySelector('.g-more'), g, draw));
      return wrap;
    };
    return [...pinned.map((g) => toCard(g, true)), ...rest.map((g) => toCard(g, false))];
  };
  function wireDrag(listEl) {   // drag the ⠿ handle to reorder pinned groups
    listEl.querySelectorAll('.g-drag').forEach((hd) => hd.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const item = hd.closest('.gwrap'); item.classList.add('dragging'); hd.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const pinnedEls = [...listEl.querySelectorAll('.gwrap')].filter((x) => x.querySelector('.g-drag'));
        for (const other of pinnedEls) { if (other === item) continue; const r = other.getBoundingClientRect(); if (ev.clientY > r.top && ev.clientY < r.bottom) { if (ev.clientY < r.top + r.height / 2) other.before(item); else other.after(item); break; } }
      };
      const up = () => { hd.removeEventListener('pointermove', move); hd.removeEventListener('pointerup', up); hd.removeEventListener('pointercancel', up); item.classList.remove('dragging');
        gpins.set([...listEl.querySelectorAll('.gwrap')].filter((x) => x.querySelector('.g-drag')).map((x) => x.dataset.gid)); };
      hd.addEventListener('pointermove', move); hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up);
    }));
  }
  function skeleton(n = 3) { return h('div', { class: 'g-list', 'aria-hidden': 'true' }, ...Array.from({ length: n }, () => h('div', { class: 'gcard skel' }, h('span', { class: 'g-emoji' }), h('span', { class: 'g-body' }, h('span', { class: 'sk-l' }), h('span', { class: 'sk-l short' }))))); }
  function draw() {
    if (!body.isConnected) return;
    body.innerHTML = '';
    const q = query.trim();
    const loaded = !!groupsCache;
    if (q || chip !== 'all') {
      let pool = filterGroups(all(), chip);
      const res = q ? searchGroups(pool, q, 40) : [...pool].sort((a, b) => trendScore(b) - trendScore(a) || (b.last || 0) - (a.last || 0));
      if (!loaded && !res.length) return body.append(skeleton());
      body.append(h('p', { class: 'small muted g-count', text: q ? t('resultsFor', { n: res.length, q }) : t('groupsCount', res.length) }));
      if (res.length) body.append(h('div', { class: 'g-list' }, ...res.map((g) => groupCard(g, { source: q ? 'search' : 'list' }))));
      else body.append(h('div', { class: 'g-none' }, h('p', { text: q ? t('noGroupFound') : t('noGroupsHere') }),
        h('button', { type: 'button', class: 'btn btn-primary', text: q ? t('createNamed', q.slice(0, GROUP.titleMax)) : '+ ' + t('createGroup'), onclick: () => createGroupFlow(q.slice(0, GROUP.titleMax)) })));
      body.querySelectorAll('.gcard').forEach((c) => c.addEventListener('click', () => remember(q)));
      return;
    }
    // Phase 3: only two sections — ⭐ My groups, then 🧭 Explore (every open public group I'm not in, busiest first)
    const mine = mineCards();
    const ms = section('⭐ ' + t('myGroups'), mine, { empty: t('noMyGroups'), cls: 'g-mine' });
    body.append(ms);
    wireDrag(ms);
    if (!loaded) { body.append(section('🧭 ' + t('exploreGroups'), [])); body.querySelectorAll('.g-sec:last-child .g-empty').forEach((e) => e.replaceWith(skeleton(3))); }
    else {
      const minesIds = new Set(myGroups().map((g) => g.id)), liveCut = Date.now() - 15 * 60000;
      const others = [...all()].filter((g) => !minesIds.has(g.id)).sort((a, b) => trendScore(b) - trendScore(a) || (b.last || 0) - (a.last || 0));
      const liveG = others.filter((g) => (g.last || 0) > liveCut).slice(0, 10);   // 🔥 only groups with a real message in the last 15 minutes
      if (liveG.length) body.append(section('🔥 ' + t('liveNowGroups'), liveG.map((g) => groupCard(g, { source: 'live' }))));
      const ex = others.filter((g) => !liveG.includes(g)).slice(0, 40);
      body.append(section('🧭 ' + t('exploreGroups'), ex.map((g) => groupCard(g, { source: 'explore' })), { empty: liveG.length ? t('noMoreGroups') : t('nobodyActive') }));
    }
    // the always-open topic chats (the /chat/<topic> pages lead here) — compact, after the three sections
    const counts = {}; (config && config.rooms || []).forEach((r) => (counts[r.room] = r.online));
    body.append(h('section', { class: 'g-sec g-topics' }, h('h2', { class: 'g-h', text: '💬 ' + t('topicChats') }),
      config && config.roomsOpen === false ? h('p', { class: 'card', text: t('roomsFull') }) : null,
      h('div', { class: 'list' }, ...ROOMS.map((r) => h('button', { class: 'item', type: 'button', onclick: () => openRoom({ room: r }) },
        h('span', { style: 'font-size:24px', text: ROOM_ICON[r] }), h('span', { class: 'grow' }, h('b', { text: t('roomNames.' + r) }), h('small', { text: t('members', counts[r] || 0) })), '›')))));
  }
  let deb = null;
  search.addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(() => { query = search.value; recents.hidden = true; draw(); }, 120); });
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { remember(search.value); search.blur(); } });
  search.addEventListener('focus', () => {
    const r = recent();
    if (search.value || !r.length) return;
    recents.innerHTML = ''; recents.hidden = false;
    recents.append(h('span', { class: 'small muted', text: t('recentSearches') }), ...r.map((x) => h('button', { type: 'button', class: 'chip', text: '🕘 ' + x, onmousedown: (e) => e.preventDefault(), onclick: () => { search.value = x; query = x; recents.hidden = true; draw(); } })),
      h('button', { type: 'button', class: 'chip ghost', text: t('clear'), onmousedown: (e) => e.preventDefault(), onclick: () => { LS.set('stranger_gsearch', []); recents.hidden = true; } }));
  });
  search.addEventListener('blur', () => setTimeout(() => { recents.hidden = true; }, 150));
  if (!groupsCache) { const c = LS.get('stranger_groups_cache'); if (c && c.groups) groupsCache = { at: 0, groups: c.groups }; }
  draw();
  const t0 = performance.now();
  loadGroups(true).then(() => { draw(); try { window.__strangerGroupsMs = Math.round(performance.now() - t0); } catch (_) {} });
}

async function openRoom({ room, group, source }) {
  if (!config || !config.ws) return toast(t('connError'));
  if (config.turnstile && !(await ensureHuman())) return;
  if (current) { try { current.end(); } catch (_) {} current = null; }
  if (rc) rc.unmount();
  view = group ? 'chat' : 'rooms'; shell(); root.classList.add('in-convo');
  pushNav({ onBack: () => go(group ? 'chat' : 'rooms', { force: true }) });
  const v = viewEl();
  const mine = group ? LS.get('stranger_group_' + group) : null;
  const base = (mine && mine.base) || config.ws;
  const sock = connect(group ? wsUrl(base, '/ws/group/' + group, { owner: mine && mine.owner, code: mine && mine.code }) : wsUrl(config.ws, '/ws/room/' + room), { reconnect: true, where: group ? 'group' : 'room' });
  let confessOff = false, gcfRef = null, canInvite = false, membersCanInvite = false, memberIds = [], isPub = !!(mine && mine.pub), slug = (mine && mine.slug) || '', pinned = null, mutedMe = false, mutedPubs = new Set();
  let brought = {}, invited = 0, wallGoal = GROUP.wallGoal, myRef = LS.get('stranger_ref') || '';
  const moments = [];   // recent lines of this group (for "Share as image"): { id, mine, name, text, sticker }
  const badgeText = (pub) => { const b = inviteBadge(brought[pub]); return b ? b.emoji + ' ' + t('broughtBadge', b.min) : ''; };
  const redrawBadges = () => list.el.querySelectorAll('.who[data-pub]').forEach((w) => { const b = w.querySelector('.inv-badge'); const tx = badgeText(w.dataset.pub); b.textContent = tx; b.hidden = !tx; });
  let me = null, isOwner = false, live = true, slowUntil = 0, lastSendAt = 0, joinedOnce = false, oldest = 0, more = true, loading = false;
  const blockedPubs = new Set(blocks.keys());
  const muteKey = 'stranger_mute_' + (group || room), muted = () => !!LS.get(muteKey);
  const card = (who) => maskCard(who, {
    report: () => reportFlow((reason) => { sock.send({ t: 'report', reason, target: who.pub }); ga('stranger_report', { where: group ? 'private_group' : 'group_chat' }); }),
    block: () => { blocks.add(who.pub, who.nick); blockedPubs.add(who.pub); list.el.querySelectorAll('.msg').forEach((r) => { if (r.dataset.sender === who.pub) r.remove(); }); toast(t('blockedToast')); },
    kick: isOwner && who.pub !== (me && me.pub) ? () => sock.send({ t: 'kick', target: who.pub }) : null,
    mute: group && isOwner && who.pub !== (me && me.pub) ? { on: mutedPubs.has(who.pub), run: () => sock.send({ t: 'mute', target: who.pub, on: !mutedPubs.has(who.pub) }) } : null,
    makeOwner: group && isOwner && who.pub !== (me && me.pub) ? () => sock.send({ t: 'transfer', target: who.pub }) : null,
  });
  const list = messageList({ showNames: true, onAvatar: (who) => card(who), onReact: (m, e, off) => sock.send({ t: 'react', id: m.id, emoji: e, ...(off ? { off: true } : {}) }), onReply: (m) => comp.setReply(m),
    extraActions: (m) => m.mine || !m.who ? null : h('span', { class: 'xa' },
      h('button', { type: 'button', title: t('report'), 'aria-label': t('report'), text: '⚑', onclick: () => reportFlow((reason) => { sock.send({ t: 'report', reason, target: m.who.pub }); ga('stranger_report', { where: group ? 'private_group' : 'group_chat' }); }) }),
      isOwner ? h('button', { type: 'button', title: t('kick'), 'aria-label': t('kick'), text: '🚪', onclick: () => sock.send({ t: 'kick', target: m.who.pub }) }) : null),
    badgeOf: (pub) => (group ? badgeText(pub) : ''),
    ownerActions: (m) => h('span', { class: 'xa' },
      group && m.id && (m.text || m.sticker) ? h('button', { type: 'button', class: 'xa-pin', title: t('shareAsImage'), 'aria-label': t('shareAsImage'), text: '🖼', onclick: () => shareMoment(m.id) }) : null,
      group && isOwner && m.id ? h('button', { type: 'button', class: 'xa-pin', title: t('pinMessage'), 'aria-label': t('pinMessage'), text: '📌', onclick: () => sock.send({ t: 'pin', id: m.id }) }) : null) });
  const goalBar = h('div', { class: 'goal-bar', hidden: true });
  const drawGoal = () => {
    goalBar.innerHTML = '';
    if (!group || !isOwner) { goalBar.hidden = true; return; }
    goalBar.hidden = false;
    const n = Math.min(invited, wallGoal), done = invited >= wallGoal;
    goalBar.append(h('span', { class: 'goal-t', text: done ? t('wallUnlocked') : t('wallGoal', { n, goal: wallGoal }) }),
      h('span', { class: 'goal-track', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(wallGoal), 'aria-valuenow': String(n) }, h('span', { class: 'goal-fill', style: 'width:' + Math.round((n / wallGoal) * 100) + '%' })));
  };
  // invite friends: the system share sheet, WhatsApp, Messenger, Facebook, Copy — prefilled, never sent automatically
  function inviteSheet(where = 'header') {
    const link = groupLink(), text = t('groupInviteText', link);
    const go3 = (method, href) => { ga('group_invite_shared', { method, where, visibility: isPub ? 'public' : 'private' }); if (href) window.open(href, '_blank', 'noopener'); };
    modal((box, close) => box.append(h('h3', { text: t('inviteFriendsTitle') }), h('p', { class: 'small muted', text: text }),
      h('div', { class: 'list share-list' },
        navigator.share ? h('button', { type: 'button', class: 'item', onclick: async () => { try { await navigator.share({ title: (LS.get('stranger_group_' + group) || {}).title || 'Stranger', text }); go3('system'); close(); } catch (_) {} } }, '📤 ', t('shareMore')) : null,
        h('button', { type: 'button', class: 'item', onclick: () => { go3('whatsapp', 'https://wa.me/?text=' + encodeURIComponent(text)); close(); } }, '🟢 WhatsApp'),
        h('button', { type: 'button', class: 'item', onclick: () => { go3('messenger', /android|iphone|ipad/i.test(navigator.userAgent) ? 'fb-messenger://share/?link=' + encodeURIComponent(link) : 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link)); close(); } }, '💬 Messenger'),
        h('button', { type: 'button', class: 'item', onclick: () => { go3('facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link)); close(); } }, '📘 Facebook'),
        h('button', { type: 'button', class: 'item', onclick: () => { go3('copy'); copyText(link); close(); } }, '🔗 ', t('copyLink'))),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))), 'sheet');
  }
  // the banner after my 3rd message in this group (once per group; ✕ hides it for good)
  const inviteBanner = () => h('div', { class: 'invite-banner', role: 'note' }, h('span', { class: 'ib-t', text: t('bringFriends') }),
    h('span', { class: 'ib-btns' },
      h('button', { type: 'button', class: 'chip', text: 'WhatsApp', onclick: () => { const tx = t('groupInviteText', groupLink()); ga('group_invite_shared', { method: 'whatsapp', where: 'banner' }); window.open('https://wa.me/?text=' + encodeURIComponent(tx), '_blank', 'noopener'); } }),
      h('button', { type: 'button', class: 'chip', text: 'Messenger', onclick: () => { const l = groupLink(); ga('group_invite_shared', { method: 'messenger', where: 'banner' }); window.open(/android|iphone|ipad/i.test(navigator.userAgent) ? 'fb-messenger://share/?link=' + encodeURIComponent(l) : 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(l), '_blank', 'noopener'); } }),
      h('button', { type: 'button', class: 'chip', text: 'Facebook', onclick: () => { ga('group_invite_shared', { method: 'facebook', where: 'banner' }); window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(groupLink()), '_blank', 'noopener'); } }),
      h('button', { type: 'button', class: 'chip', text: t('copyLink'), onclick: () => { ga('group_invite_shared', { method: 'copy', where: 'banner' }); copyText(groupLink()); } })),
    h('button', { type: 'button', class: 'icon-btn ghost ib-x', 'aria-label': t('close'), text: '✕', onclick: (e) => { LS.set('stranger_ginvb_' + group, 1); e.currentTarget.closest('.invite-banner').remove(); } }));
  async function shareMoment(id) {
    const i = moments.findIndex((x) => x.id === id); if (i < 0) return;
    const g = LS.get('stranger_group_' + group) || {};
    try {
      const [{ momentImage }, { LOGO: MARK }] = await Promise.all([import('./moment.js'), import('./story.js')]);
      const file = await momentImage({ title: g.title || '', emoji: g.icon || '💬', link: isPub && slug ? 'twostrangerbd.parafree.app/g/' + slug : 'twostrangerbd.parafree.app', lines: moments.slice(Math.max(0, i - 2), i + 1),
        you: t('you'), logo: MARK, stickerSvg, cta: t('joinAnon'), subtitle: t('groupOnStranger') });
      ga('share_as_image', { visibility: isPub ? 'public' : 'private' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: isPub && slug ? groupLink() : '' }); return; } catch (_) { return; } }
      const url = URL.createObjectURL(file), a = h('a', { href: url, download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast(t('imageSaved'));
      try { window.__strangerMoment = { size: file.size, type: file.type }; } catch (_) {}
    } catch (_) { toast(t('connError')); }
  }
  const pinBar = h('div', { class: 'pin-bar', hidden: true, role: 'note' });
  const drawPin = () => {
    pinBar.innerHTML = '';
    if (!pinned) { pinBar.hidden = true; return; }
    pinBar.hidden = false;
    pinBar.append(h('span', { class: 'pin-ic', 'aria-hidden': 'true', text: '📌' }),
      h('button', { type: 'button', class: 'pin-t', onclick: () => { const row = list.byId.get(pinned.id); if (row) { row.scrollIntoView({ block: 'center' }); row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 1200); } } },
        h('b', { text: pinned.nick || '' }), ' ', pinned.text || ('[' + t('sticker') + ']')),
      isOwner ? h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': t('unpinMessage'), text: '✕', onclick: () => sock.send({ t: 'pin', id: null }) }) : null);
  };
  list.note(t('groupNotE2e'));   // honest: group chats are not end-to-end encrypted
  const gameUI = group || room ? createGameUI({ h, lang: getLang, avatar: (p, n) => avatar(p, n), kind: 'g', send: (o) => sock.send(o), list, me: () => me, toast, ga, confirm: (a, b) => confirmBox(a, b, a, t('cancel')), view: () => v,
    sendChat: (body, already, id) => { if (already) { list.add({ id, mine: true, ...body, who: me, at: Date.now() }); remember({ id, mine: true, name: me && me.nick, text: body.text }); } else comp.sendBody(body); } }) : null;
  if (gameUI) for (const k of ['game', 'gdraw', 'gsys', 'gguess', 'game_err']) sock.on(k, (f) => gameUI.onFrame({ ...f, t: k }));
  const comp = composer({
    contactGuard: !group || isPub,   // public group chats are filtered; private groups are not
    onGames: gameUI ? () => openGamesSheet({ h, modal, lang: getLang, kind: 'g', ga, board: gameBoard, avatar: (p, n) => avatar(p, n), onStart: (id) => gameUI.start(id), onTopic: () => comp.topic() }) : null,
    intercept: gameUI ? (b) => gameUI.intercept(b) : null,
    onSend: (body) => {
      if (Date.now() < slowUntil) return toast(t('blockedReason.slow_mode'));
      const id = newId();
      if (group) lastSendAt = Date.now();   // slow mode counts from the moment I press send (the server's own check is the real one)
      list.add({ id, mine: true, ...body, who: me, at: Date.now() });
      remember({ id, mine: true, name: me && me.nick, text: body.text, sticker: body.sticker });
      if (gcfRef) gcfRef.noteMsg(me && me.pub || 'me');
      if (group) noteGroupLast(group, { nick: me && me.nick, text: body.text, sticker: body.sticker, mine: true });
      sock.send({ t: 'msg', id, ...body });
      if (body.re) ga('stranger_reply', { where: group ? 'private_group' : 'group_chat' });
    },
    onTyping: (on) => sock.send({ t: 'typing', on }),
  });
  const leaveRoom = async () => {
    if (!(await confirmBox(group ? t('leaveGroup') : t('leaveChat'), group ? t('leaveGroupForGood') : t('leaveGroupBody'), t('yesLeave'), t('stay')))) return;
    if (group) { sock.send({ t: 'leave_group' }); localStorage.removeItem('stranger_group_' + group); live = false; setTimeout(() => sock.close(), 300); } else end();
    go(group ? 'chat' : 'rooms', { force: true });
  };
  const header = chatBar({
    av: h('span', { class: 'room-ic g-head-ic', 'aria-hidden': 'true', text: group ? ((mine && mine.icon) || '💬') : (ROOM_ICON[room] || '👥') }),
    name: group ? (mine && mine.title) || '…' : t('roomNames.' + room), status: '', back: () => go(group ? 'chat' : 'rooms', { force: true }),
    extra: group ? [h('button', { type: 'button', class: 'icon-btn ghost invite-btn', 'aria-label': t('inviteFriendsTitle'), title: t('inviteFriendsTitle'), onclick: () => (canInvite || isPub ? inviteSheet('header') : toast(t('groupErr.not_allowed'))) }, h('span', { 'aria-hidden': 'true', text: '👥' }), h('span', { class: 'ib-plus', 'aria-hidden': 'true', text: '+' }))] : [],
    menu: () => [
      { icon: '👥', label: t('membersMenu'), onclick: () => { sock.send({ t: 'members' }); } },
      { icon: muted() ? '🔔' : '🔕', label: muted() ? t('unmuteGroup') : t('muteGroup'), onclick: () => { LS.set(muteKey, muted() ? null : 1); toast(muted() ? t('mutedToast') : t('unmutedToast')); syncGroupMutes(); } },
      { icon: '⚑', label: t('reportGroup'), onclick: () => reportFlow((reason) => { sock.send({ t: 'report', reason, target: 'group' }); ga('stranger_report', { where: 'group_whole' }); }) },
      group && canInvite ? { icon: '➕', label: t('addMember'), onclick: () => addMembers() } : null,
      group && canInvite ? { icon: '🔗', label: t('inviteLink'), onclick: () => (isPub ? copyText(groupLink()) : sock.send({ t: 'invite_link' })) } : null,
      group && canInvite ? { icon: '👥', label: t('inviteFriendsTitle'), onclick: () => inviteSheet('menu') } : null,
      group && isOwner ? { icon: '✏️', label: t('editGroup'), onclick: () => editGroupSheet() } : null,
      group && pinned && isOwner ? { icon: '📌', label: t('unpinMessage'), onclick: () => sock.send({ t: 'pin', id: null }) } : null,
      group ? { icon: gpins.has(group) ? '📍' : '📌', label: gpins.has(group) ? t('unpin') : t('pin'), onclick: () => { const r = gpins.toggle(group); if (r !== null) toast(r ? t('pinnedToast') : t('unpinnedToast')); } } : null,
      false && group && isOwner ? { icon: '🌙', label: confessOff ? t('cfGroupTurnOn') : t('cfGroupTurnOff'), onclick: () => sock.send({ t: 'set_confess', on: confessOff }) } : null,
      group && isOwner && !isPub ? { icon: membersCanInvite ? '☑️' : '⬜', label: t('membersCanInvite'), onclick: () => sock.send({ t: 'set_invites', on: !membersCanInvite }) } : null,
      group && isOwner && !isPub ? { icon: '♻️', label: t('resetLink'), onclick: () => sock.send({ t: 'reset_link' }) } : null,
      group && isOwner ? { icon: '🗑', label: t('closeGroup'), danger: true, onclick: async () => { if (await confirmBox(t('closeGroup'), t('leaveBody'), t('closeGroup'), t('stay'))) sock.send({ t: 'close_group' }); } } : null,
      { icon: '🚪', label: group ? t('leaveGroup') : t('leaveChat'), danger: true, onclick: leaveRoom },
    ],
  });
  let count = 0, typingNames = '', down = false;
  let memberTotal = 0, memberToday = 0;   // unique members (server) · unique people who messaged today
  const status = () => header.setStatus(downText(sock) || typingNames || (group && memberTotal ? t('onlineOfMembers', { on: count, all: memberTotal }) : t('members', count)), downText(sock) ? 'warn' : typingNames ? 'typing' : '');
  // 2.5: no welcome / "joined" lines in the chat — the rules live behind a chip
  const rulesChip = group || room ? h('button', { type: 'button', class: 'rules-chip', text: t('rulesChip'), onclick: () => modal((box, close) => box.append(h('h3', { text: t('groupRulesTitle') }),
    h('ul', { class: 'rules-list' }, ...t('groupRulesBody').map((r) => h('li', { text: r }))), h('button', { type: 'button', class: 'btn btn-primary', text: t('groupRulesOk'), onclick: close }))) }) : null;
  const gcf = groupConfess({ group, isOff: () => confessOff, composer: comp }); gcfRef = gcf;
  v.append(header.el, ...(gameUI ? [gameUI.pane] : []), ...(gcf.card ? [gcf.card] : []), pinBar, goalBar, rulesChip ? h('div', { class: 'chip-row' }, rulesChip) : null, list.el, comp.el);
  v.style.display = 'flex'; v.style.flexDirection = 'column';
  activeComposer = comp;
  // the group's link: /g/<slug> (public, a page with a preview picture) or /j/<code> (private); ?ref= says who shared it
  const groupLink = () => { const g = LS.get('stranger_group_' + group) || {}, r = myRef || 'invite'; return isPub && slug ? SITE_URL + '/g/' + slug + '?ref=' + r : g.code ? SITE_URL + '/j/' + g.code + '?ref=' + r : SITE_URL + '/' + '?ref=invite#group=' + group; };
  function editGroupSheet() {
    const cur = LS.get('stranger_group_' + group) || {};
    let icon = cur.icon || '💬';
    const nameIn = h('input', { type: 'text', maxlength: String(GROUP.titleMax), value: cur.title || '', 'aria-label': t('groupTitle') });
    const vibeIn = h('input', { type: 'text', maxlength: String(GROUP.vibeMax), value: cur.vibe || '', placeholder: t('vibePh'), 'aria-label': t('groupVibe') });
    const icons = h('div', { class: 'icon-row', role: 'radiogroup', 'aria-label': t('groupIcon') }, ...GROUP_ICONS.map((ic) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(ic === icon), text: ic,
      onclick: () => { icon = ic; icons.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.textContent === ic))); } })));
    const kb = h('input', { type: 'text', class: 'g-emoji-kb', placeholder: '🙂', 'aria-label': t('emojiKeyboard'), maxlength: '16', oninput: () => { const e = cleanEmoji(kb.value, ''); if (e) { icon = e; kb.value = e; } } });
    const err = h('p', { class: 'small g-err', role: 'alert', hidden: true });
    modal((box, close) => box.append(h('h3', { text: t('editGroup') }), h('label', { class: 'small muted', text: t('groupTitle') }), nameIn, h('label', { class: 'small muted', text: t('groupVibe') }), vibeIn,
      icons, h('label', { class: 'small muted g-kb-l' }, t('emojiKeyboard'), kb), err,
      h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('cancel'), onclick: () => close() }),
        h('button', { class: 'btn btn-primary', text: t('save'), onclick: () => {
          const bad = checkGroupText(cleanTitle(nameIn.value)) || checkGroupText(cleanTitle(vibeIn.value, GROUP.vibeMax), undefined, { allowEmpty: true });
          if (bad) { err.textContent = t('badName.' + bad); err.hidden = false; return; }
          sock.send({ t: 'edit_group', title: nameIn.value, emoji: icon, vibe: vibeIn.value }); close();
        } }))), 'sheet');
  }
  const end = () => { live = false; sock.send({ t: 'leave' }); sock.close(); };
  // switching tabs never "leaves" a group: no question, the history stays (24 h) and you're back in one tap
  current = { active: () => false, end: () => { live = false; sock.close(); if (inGroup === group) inGroup = null; } };
  if (mine) LS.set('stranger_group_' + group, { ...mine, at: Date.now() });
  if (group) { inGroup = group; gunread.clear(group); refreshBadges(); }

  sock.on('joined', (f) => {
    if (gameUI) setTimeout(() => gameUI.sync(), 0);
    me = f.you; confessOff = !!f.confessOff; isOwner = !!f.owner; canInvite = !!f.canInvite; membersCanInvite = !!f.membersCanInvite; memberTotal = f.members || 0; memberToday = f.today || 0;
    if (group) {
      isPub = !!f.pub; slug = f.slug || slug; pinned = f.pinned || null; mutedMe = !!f.mutedMe; drawPin();
      if (f.myref) { myRef = f.myref; LS.set('stranger_ref', f.myref); }
      brought = f.brought || {}; invited = f.invited || 0; wallGoal = f.wallGoal || GROUP.wallGoal; drawGoal(); redrawBadges();
      keepGroup(group, { title: f.room || (mine && mine.title), ...(f.icon ? { icon: f.icon } : {}), pub: isPub, slug, vibe: f.vibe || '', ...(f.code ? { code: f.code } : {}) });
      header.el.querySelector('.g-head-ic') && (header.el.querySelector('.g-head-ic').textContent = f.icon || '💬');
      if (mutedMe) list.sys(t('youAreMuted'));
    }
    comp.setDisabled(false); comp.ta.focus();
    header.setName(f.kind === 'group' ? f.label : (t('roomNames.' + f.room) + (f.shard > 1 ? ' #' + f.shard : '')));
    count = f.count; status();
    // the past 24 h (up to 100, with reactions and reply quotes), then "— You joined —"; older ones load when you scroll up
    const fresh = !joinedOnce; joinedOnce = true;
    f.history.forEach((l) => { if (!list.byId.has(l.id) && !blockedPubs.has(l.from)) { showLine(l); } });
    if (f.history.length) oldest = oldest ? Math.min(oldest, f.history[0].at) : f.history[0].at;
    { const lh = [...f.history].reverse().find((l) => (l.text || l.sticker) && !blockedPubs.has(l.from)); if (group && lh) noteGroupLast(group, { nick: lh.nick, text: lh.text, sticker: lh.sticker, at: lh.at, mine: !!(f.you && lh.from === f.you.pub) }); }
    more = f.history.length >= 100;
    if (fresh && group && !f.history.length) list.note(t('emptyGroup'));
    if (!fresh) return;
    ga('stranger_group_chat_join', { kind: f.kind === 'room' ? 'public' : 'private', group: f.kind === 'room' ? f.room : 'private' });
    if (group && !(mine && mine.joinedOnce)) { keepGroup(group, { joinedOnce: true }); ga('group_joined', { source: source === 'invite' ? 'invite' : source === 'link' ? 'link' : 'list', visibility: isPub ? 'public' : 'private' }); }
  });
  const remember = (x, top) => { if (!group || !x.id || moments.some((y) => y.id === x.id)) return; if (top) moments.unshift(x); else moments.push(x); if (moments.length > 300) moments.shift(); };
  function showLine(l, top = false) {
    remember({ id: l.id, mine: !!me && l.from === me.pub, name: l.nick, text: l.text, sticker: l.sticker }, top);
    list.add({ id: l.id, mine: !!me && l.from === me.pub, text: l.text, sticker: l.sticker, re: l.re, who: { nick: l.nick, emoji: l.emoji, hue: l.hue, pub: l.from }, at: l.at }, { top });
    for (const [e, n] of Object.entries(l.reacts || {})) for (let i = 0; i < n; i++) list.addReaction(l.id, e);
  }
  list.el.addEventListener('scroll', () => { if (list.el.scrollTop < 60 && more && !loading && oldest) { loading = true; sock.send({ t: 'history', before: oldest }); } });
  sock.on('history', (f) => {
    loading = false;
    const lines = (f.lines || []).filter((l) => !list.byId.has(l.id));
    if (!lines.length) { more = false; return; }
    for (const l of [...lines].reverse()) showLine(l, true);
    oldest = lines[0].at;
    if ((f.lines || []).length < 100) more = false;
  });
  sock.on('purged', (f) => list.el.querySelectorAll('.msg').forEach((r) => { if (r.dataset.sender === f.from) r.remove(); }));
  whileDown(sock, () => status());
  sock.on('msg', (f) => { if (blockedPubs.has(f.from)) return; gcf.noteMsg(f.from); if (group) noteGroupLast(group, { nick: f.nick, text: f.text, sticker: f.sticker, at: f.at }); remember({ id: f.id, mine: false, name: f.nick, text: f.text, sticker: f.sticker }); list.add({ id: f.id, mine: false, text: f.text, sticker: f.sticker, re: f.re, who: { nick: f.nick, emoji: f.emoji, hue: f.hue, pub: f.from }, at: f.at }); if (!muted()) beep(); });
  sock.on('sent', (f) => {
    list.mark(f.id);
    if (!group) return;
    slowUntil = Math.max(slowUntil, (lastSendAt || Date.now()) + 2900);
    const k = 'stranger_gsent_' + group, n = (Number(LS.get(k)) || 0) + 1; LS.set(k, n);
    if (n === 3 && !LS.get('stranger_ginvb_' + group) && !comp.el.parentNode.querySelector('.invite-banner')) comp.el.before(inviteBanner());
  });
  sock.on('invites', (f) => { if (f.pub) brought[f.pub] = f.brought; invited = f.invited || invited; wallGoal = f.wallGoal || wallGoal; redrawBadges(); drawGoal(); if (me && f.pub === me.pub) toast(t('inviteCounted')); });
  sock.on('blocked', (f) => { list.mark(f.id, 'blocked', t('blockedReason.' + f.reason)); if (CONTACT_SERVER.includes(f.reason)) return comp.contactNote(f.match ? { match: f.match, rule: f.rule } : null); toast(t('blockedReason.' + f.reason)); });
  sock.on('room_state', (f) => { count = f.count; if (group && typeof f.members === 'number') { memberTotal = f.members; memberToday = f.today || 0; } const ty = f.typing.filter((n) => !(me && n === me.nick));   // never "<me> typing…" (the server's list includes the sender)
    typingNames = ty.length ? t('typingNames', ty.join(', ') + (f.typingMore ? ` +${f.typingMore}` : '')) : ''; status(); });
  sock.on('react', (f) => list.addReaction(f.id, f.emoji, false, f.off ? -1 : 1));
  sock.on('reported', (f) => { if (!(f && f.game)) toast(t('reported')); });
  const addMembers = () => { sock.send({ t: 'members' }); pendingAdd = true; };
  let pendingAdd = false;
  sock.on('invite_link', (f) => { keepGroup(group, { code: f.code }); copyText(groupLink()); });
  sock.on('group_edited', (f) => { header.setName(f.title); const ic = header.el.querySelector('.g-head-ic'); if (ic) ic.textContent = f.icon; keepGroup(group, { title: f.title, icon: f.icon, vibe: f.vibe }); list.sys(t('groupEdited')); });
  sock.on('pinned', (f) => { pinned = f.pinned; drawPin(); if (pinned) list.sys(t('messagePinned')); });
  sock.on('muted', (f) => { mutedMe = !!f.on; list.sys(f.on ? t('youAreMuted') : t('youAreUnmuted')); });
  sock.on('mute_done', (f) => { if (f.on) mutedPubs.add(f.target); else mutedPubs.delete(f.target); toast(f.on ? t('memberMuted') : t('memberUnmuted')); });
  sock.on('group_settings', (f) => {
    if ('confessOff' in f) { confessOff = !!f.confessOff; gcf.draw(); if (isOwner) toast(confessOff ? t('cfGroupOffToast') : t('cfGroupOnToast')); return; }
    membersCanInvite = !!f.membersCanInvite; canInvite = isOwner || membersCanInvite; toast(membersCanInvite ? t('membersCanInviteOn') : t('membersCanInviteOff')); });
  sock.on('you_own', () => { isOwner = true; canInvite = true; list.sys(t('youOwnNow')); });
  sock.on('invite_sent', () => toast(t('inviteSentToast')));
  sock.on('members', (f) => {
    memberIds = (f.list || []).map((x) => x.nick);
    if (group && typeof f.members === 'number') { memberTotal = f.members; memberToday = f.today || 0; status(); }
    if (pendingAdd) { pendingAdd = false; return peoplePicker({ title: t('addMember'), cta: t('sendInvites'), exclude: memberIds, onDone: async (l) => { let n = 0; for (const x of l) if (await sendGroupInvite(group, x, true)) n++; toast(n ? t('invitesSent', n) : t('connError')); } }); }
    const list2 = (f.list || []).sort((a, b) => Number(b.online) - Number(a.online));
    modal((box, close) => box.append(h('div', { class: 'sheet-head' }, h('h3', { text: t('membersMenu') + ' · ' + (group && memberTotal ? memberTotal : list2.length) })),
      group && memberTotal ? h('p', { class: 'muted member-stats', text: t('memberStats', { all: memberTotal, today: memberToday }) }) : null,
      h('div', { class: 'list members-list' }, ...list2.map((x) => {
        const fr = friendByMask(x.nick), isMe = me && x.pub === me.pub;
        return h('button', { type: 'button', class: 'item', onclick: () => { if (isMe) return; close(); card({ pub: x.pub, nick: x.nick, emoji: x.emoji, hue: x.hue }); } },
          h('span', { class: 'av-wrap' }, avatar(x, 36), x.online ? h('span', { class: 'on-dot', 'aria-label': t('onlineWord') }) : null),
          h('span', { class: 'grow' }, h('b', { text: maskName(x.nick) + (isMe ? ' (' + t('you') + ')' : '') }), h('small', { class: 'mask-num', text: maskNum(x.nick) }), fr ? h('span', { class: 'badge-friend', text: t('friendBadge') }) : null, x.brought && inviteBadge(x.brought) ? h('span', { class: 'inv-badge', text: badgeText(x.pub) }) : null));
      })),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))));
  });
  const out = (msg) => { if (!live) return; live = false; sock.close(); current = null; toast(msg, 4000); go(group ? 'chat' : 'rooms', { force: true }); };
  sock.on('kicked', () => out(t('kicked')));
  sock.on('group_merged', (f) => {   // Phase 3: same name, one group — move to the main group
    live = false; sock.close();
    if (group) applyMerges({ [group]: f });
    toast(t('groupMerged', f.title || ''), 4500);
    current = null; openRoom({ group: f.id, source: 'merged' });
  });
  sock.on('group_closed', (f) => { if (group) { localStorage.removeItem('stranger_group_' + group); gpins.set(gpins.list().filter((x) => x !== group)); } out(f && f.reason === 'hidden' ? t('groupGone') : t('groupClosed')); });
  const FATAL = /^(no_group|group_closed|kicked|not_member|group_full|group_unavailable|slow_down|rooms_full|no_room|room_full|bad_device)$/;
  sock.on('error', (f) => {
    if (!f || !f.code) return;
    if (f.code === 'bad_name') return toast(t('badName.' + (f.reason || 'language')));
    if (!FATAL.test(f.code)) return toast(t('groupErr.' + f.code) === 'groupErr.' + f.code ? t('connError') : t('groupErr.' + f.code));
    if (group && /no_group|group_closed|kicked|group_unavailable/.test(f.code)) { localStorage.removeItem('stranger_group_' + group); gpins.set(gpins.list().filter((x) => x !== group)); }
    out(f.code === 'kicked' ? t('kicked') : f.code === 'group_closed' || f.code === 'group_unavailable' || f.code === 'no_group' ? t('groupGone') : f.code === 'not_member' ? t('groupNeedsLink') : f.code === 'group_full' ? t('groupFull') : t('connError'));
  });
  sock.on('*', (f) => { const r = refusal(f); if (r) out(r); });
  sock.on('close', (e) => out(e && e.code === 4001 ? t('openElsewhere') : t('connError')));
}

// ══════════ friend voice calls (consent-first; js/call.js) ══════════
let callsApi = null;
const quietSettings = () => ({ on: !!settings.get('quietOn'), from: Number(settings.get('quietFrom') ?? 23), to: Number(settings.get('quietTo') ?? 7), tz: new Date().getTimezoneOffset() });
function calls() {
  if (callsApi) return callsApi;
  callsApi = createCalls({ h, t, toast, avatar, LS, beep: () => beep('msg'), ga,
    send: (o) => { const s = state.friendSock; if (!s) { toast(t('connError')); return false; } s.send(o); return true; },
    friend: (k) => state.friends.find((x) => x.friend === k),
    log: (friend, text) => { const m = { id: newId(), sys: true, text, at: Date.now() }; friendChats.add(friend, m); if (state.openFriend === friend && state.onFriendSys) state.onFriendSys(text); },
    changed: () => { if (state.onCallPerm) state.onCallPerm(); },
    block: (f) => { blocks.add(f.friend, f.nick); state.friendSock && state.friendSock.send({ t: 'block', target: f.friend }); state.friends = state.friends.filter((x) => x.friend !== f.friend); toast(t('blockedToast')); if (state.openFriend === f.friend) { state.openFriend = null; go('chat', { force: true }); } },
    report: (f) => reportFlow((reason) => { state.friendSock && state.friendSock.send({ t: 'call_report', to: f.friend, reason }); toast(t('reported')); }),
    offer: async (f) => { if (await confirmBox('📞 ' + t('callsTurnOn', f.nick), calls().statusLine(f), t('turnOn'), t('notNow'))) calls().oneStep(f); },
  });
  return callsApi;
}
const CONTACT_SERVER = ['phone', 'link', 'email', 'handle'];
const CALL_FRAMES = ['call_perm', 'call_incoming', 'call_answer', 'call_signal', 'call_end', 'call_ringing', 'call_busy_here'];

// ══════════ "My anonymous link" (/m/SilentTiger-4821): someone opens it, waits live, the owner lets them in ══════════
// No message can be left and the owner never learns who it is: an avatar and [Chat] / [No thanks]. Accepting makes a
// normal end-to-end encrypted random chat (Add friend, contact filter, Report and Block as always).
// the personal link: chatwithme-anonymously.parafree.app/<handle> — the handle the person chose in Me, else their short code
const LINK_HOST = GM.host;   // 👀 Guess Me: guessme.parafree.app/<name> (old chatwithme-anonymously links 301 here)
const myHandle = () => (MASK ? MASK.handle || MASK.code || '' : '');
// what people see and copy has no "https://" (apps still turn it into a link); only the Facebook share box needs the full URL
const myLinkUrl = () => (myHandle() ? 'https://' + LINK_HOST + '/' + myHandle() : '');
const myLink = () => (myHandle() ? LINK_HOST + '/' + myHandle() : '');
const myLinkShown = () => (myHandle() ? LINK_HOST + '/' + myHandle() : '…');
const hasOwnName = () => !!(MASK && MASK.handle && MASK.handle !== MASK.code);
// "Copy for bio": the copied text always says what the link is (3 lines to pick from; the last one picked is remembered)
const BIO_LINES = [
  ['👀 আমাকে anonymous message করো → ', '👀 Send me an anonymous message → '],
  ['🤫 নাম ছাড়া যা খুশি বলো 👇 ', '🤫 Say anything, no names 👇 '],
  ['💬 আমার সাথে বেনামে chat করো — guess করবো কে 👀 ', '💬 Chat with me anonymously — I’ll guess who 👀 '],
];
const bioText = (i = Number(localStorage.getItem('gm_bio') || 0) || 0) => (BIO_LINES[i] || BIO_LINES[0])[getLang() === 'bn' ? 0 : 1] + myLink();
/** Copy for bio → pick one of three explainer lines (each ends with the link) */
async function copyBio(where) {
  await modal((box, close) => box.append(h('h3', { text: getLang() === 'bn' ? '📝 Bio-র জন্য একটা বেছে নাও' : '📝 Pick a line for your bio' }),
    h('div', { class: 'list share-list bio-pick' }, ...BIO_LINES.map((_, i) => h('button', { type: 'button', class: 'item', onclick: () => {
      try { localStorage.setItem('gm_bio', String(i)); } catch (_) {}
      ga('share_click', { via: 'bio', where, v: i }); copyText(bioText(i)); close(); } }, bioText(i)))),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))), 'sheet bio-sheet');
}
/** 👀 link requests stay open (Dec 2026): the visitor's "get notified" card, the owner's away / missed states (styles kept here, next to the code) */
function knockCss() {
  if (document.getElementById('knock-css')) return;
  document.head.append(h('style', { id: 'knock-css', text: [
    '.knock-notify { margin: 10px auto 4px; max-width: 420px; padding: 12px 14px; border-radius: 14px; background: var(--surface2); border: 1px solid var(--border); display: grid; gap: 8px; justify-items: center; text-align: center; }',
    '.knock-notify p { margin: 0; line-height: 1.5; }',
    '.knock-notify.on { border-color: color-mix(in srgb, var(--accent2) 60%, transparent); }',
    'p.knock-notify { display: block; }',
    '.knock-away { margin: 6px auto 0; max-width: 420px; }',
    '.knock-bar .kb-t { display: block; }',
    '.knock-bar .kb-away, .lc-req .lc-req-away { display: block; font-size: 12.5px; color: var(--text2); margin-top: 2px; }',
    '.knock-bar .kb-away[hidden] { display: none; }',
    '.knock-bar.kb-missed { opacity: .96; }',
    '.knock-bar .kb-ic, .lc-missed .kb-ic { font-size: 22px; width: 36px; text-align: center; flex: none; }',
    '.lc-missed-h { margin: 16px 0 6px; font-weight: 700; }',
    '.lc-missed b { font-weight: 600; }',
    '.lc-e2e-row { display: flex; justify-content: center; padding: 6px 12px 0; }',
    '.lc-e2e { font: inherit; font-size: 12px; font-weight: 600; color: var(--text2); background: var(--surface2); border: 1px solid var(--border); border-radius: 999px; padding: 3px 10px; cursor: pointer; }',
    '.lc-e2e:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }',
    '.am-e2e { margin: 8px 0 0; color: var(--text2); line-height: 1.45; }',
    '.am-e2e.on { color: var(--text); }',
    '.am-note b { font-weight: 700; }',
    '.am-locked-note { margin: 0 0 10px; padding: 10px 12px; border-radius: 12px; background: var(--surface2); border: 1px solid var(--border); line-height: 1.45; }',
    '.am-card-locked { padding: 16px; border-radius: 16px; background: var(--surface2); border: 1px dashed var(--border); }',
    '.am-card-locked .am-text { margin: 0 0 6px; font-weight: 600; }',
    '.am-hidden { margin: 6px 0 0; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }',
    /* 🔔 notifications (Guess Me owners): the big ask, the missed banner, on + test, blocked help */
    '.nf-sheet { text-align: center; }',
    '.nf-sheet .nf-big-ic { font-size: 44px; line-height: 1; margin: 4px 0 8px; }',
    '.nf-sheet .nf-title { font-size: 18px; line-height: 1.45; margin: 0 0 12px; }',
    '.nf-sheet .nf-body { text-align: left; }',
    '.nf-sheet .inst-steps, .rb-sheet .inst-steps { text-align: left; margin: 8px 0 12px; padding-left: 22px; display: grid; gap: 6px; line-height: 1.45; }',
    '.nf-acts { display: grid; gap: 8px; margin-top: 12px; }',
    '.nf-acts .nf-on { width: 100%; }',
    '.nf-panel { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 12px 0; padding: 12px 14px; border-radius: 14px; background: var(--surface2); border: 1px solid var(--border); }',
    '.nf-panel .grow { flex: 1 1 180px; line-height: 1.45; }',
    '.nf-banner.nf-missed { border-color: #F2545B; background: color-mix(in srgb, #F2545B 12%, var(--surface2)); font-weight: 600; }',
    '.nf-on-row { border-color: color-mix(in srgb, var(--accent2) 50%, transparent); }',
    '.nf-blocked p { margin: 0 0 4px; }',
    /* 👀 a link born in a real browser; the visitor screen; "Continue with Google" */
    '.rb-sheet .rb-chrome { display: block; width: 100%; text-align: center; margin: 12px 0 4px; text-decoration: none; }',
    '.rb-sheet .rb-copy { width: 100%; }',
    '.rb-sheet .rb-row { justify-content: space-between; margin-top: 12px; }',
    '.gm-visitor .view { padding-bottom: 0; }',
    '.vh-card { display: grid; gap: 8px; text-align: center; }',
    '.vh-card .vh-t { font-size: 18px; font-weight: 700; margin: 0; }',
    '.vh-acts { display: grid; gap: 8px; margin-top: 6px; }',
    '.vh-acts .vh-back { text-decoration: none; text-align: center; }',
    '.vh-own { display: grid; gap: 8px; margin-top: 12px; text-align: center; }',
    '.vh-own .vh-own-btn { width: 100%; font-weight: 700; border-radius: 14px; background: #F2545B; border-color: #F2545B; color: #fff; }',
    '.g-row { display: grid; justify-items: center; gap: 6px; margin: 12px 0 6px; min-height: 44px; }',
    '.g-sheet { text-align: center; }',
    '.g-sheet .g-skip { margin-top: 4px; }',
    '.g-choose { display: grid; gap: 8px; margin-top: 12px; }',
    '.g-card { display: grid; gap: 4px; margin: 12px 0; }',
    '.g-code { margin-top: 8px; }',
    '.g-code summary { cursor: pointer; color: var(--text2); }'
  ].join('\n') }));
}
/** a link request: "a message instead" shows after this long (tests shorten it) */
const KNOCK_LEAVE_AFTER = Number(window.__KNOCK_LEAVE_MS) || 60000;
/** the waiting screen: get pinged the moment they accept (then this page can close; the request stays open) */
function notifyCard() {
  knockCss(); const S2 = L();
  if (!pushPossible() || (isIOS() && !standalone()) || Notification.permission === 'denied') return h('p', { class: 'small muted knock-notify', text: S2.notifyKeep });
  if (notifReady()) return h('p', { class: 'small knock-notify on', text: S2.notifyAlready });
  const card = h('div', { class: 'knock-notify' }, h('p', { class: 'small', text: S2.notifyAsk }));
  const btn = h('button', { type: 'button', class: 'btn btn-primary btn-sm knock-notify-on', text: S2.notifyOn, onclick: async () => {
    btn.disabled = true;
    if ((await enablePush({ ready: false })) && notifReady()) { ga('stranger_knock_notify', {}); card.classList.add('on'); card.replaceChildren(h('p', { class: 'small', text: S2.notifyDone })); }
    else btn.disabled = false;
  } });
  card.append(btn);
  return card;
}
const newKnockId = () => Array.from(crypto.getRandomValues(new Uint8Array(14)), (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
function gotKnock(k, liveNow) {
  if (blocks.keys().includes(k.pub)) return declineKnock(k.id);   // someone I blocked: a quiet no
  const l = notices.list(), had = l.some((n) => n.key === 'kn:' + k.id);
  const st = { away: !!k.away, push: !!k.push };
  if (had) { notices.patch('kn:' + k.id, st); knockBarState(k); return; }   // the same request again (the visitor's page left / came back)
  notices.add('knock', { id: k.id, emoji: k.emoji, hue: k.hue, ...st, ...(k.src ? { src: k.src } : {}) }, 'kn:' + k.id);
  if (!liveNow) return;
  beep(); localNotify('knock', {});
  knockBar(k);
}
/** the server's list is the truth: knocks that ended while this app was closed leave the bell */
function syncKnocks(list) {
  const ids = new Set(list.map((k) => 'kn:' + k.id));
  for (const n of notices.list()) if (n.kind === 'knock' && !ids.has(n.key)) notices.remove(n.key);
  for (const k of list) gotKnock(k, false);
  for (const k of list) knockBar(k);   // everyone waiting, newest on top
}
const knockLabel = (k) => k.src === 'confess' ? '🌙 ' + t('nKnockConfess') : k.src === 'reply' ? L().replied : t('nKnock');
/** the pending requests: one bar each over whatever is open (newest on top) — Accept / Decline; each accepted one is its own chat.
 *  A bar never goes away by itself: only Accept, Decline, the visitor's Cancel — or it turns into "missed" (they left, no notifications) */
function knockBar(k) {
  if (blocks.keys().includes(k.pub)) return;
  knockCss();
  if (document.querySelector('.knock-bar[data-knock="' + k.id + '"]')) return knockBarState(k);
  let stack = document.querySelector('.knock-stack');
  if (!stack) { stack = h('div', { class: 'knock-stack', role: 'region', 'aria-label': t('nKnock') }); document.body.append(stack); }
  const kt = knockLabel(k);
  const bar = h('div', { class: 'knock-bar', role: 'alertdialog', 'aria-label': kt, 'data-knock': k.id }, avatar(k, 36),
    h('span', { class: 'grow' }, h('span', { class: 'kb-t', text: kt }), h('small', { class: 'kb-away', hidden: true })),
    h('button', { type: 'button', class: 'btn btn-primary btn-sm kb-ok', text: t('accept'), onclick: () => { bar.remove(); answerKnock(k.id); } }),
    h('button', { type: 'button', class: 'btn btn-ghost btn-sm kb-no', 'aria-label': t('decline'), text: t('decline'), onclick: () => { bar.remove(); declineKnock(k.id); } }));
  stack.prepend(bar);
  knockBarState(k);
}
function knockBarState(k) {
  const b = document.querySelector('.knock-bar[data-knock="' + k.id + '"] .kb-away'); if (!b) return;
  b.hidden = !(k.away && k.push); b.textContent = L().reqAway;
}
/** the visitor left without notifications: the bar says "missed" and stays until the owner taps OK (never an empty chat) */
function knockMissed(id) {
  notices.remove('kn:' + id);
  notices.add('knock_missed', { id: 'km' + id, kind: 'knock_missed', at: Date.now() }, 'nt:km' + id);
  const bar = document.querySelector('.knock-bar[data-knock="' + id + '"]');
  if (!bar) return;
  bar.classList.add('kb-missed'); bar.setAttribute('aria-label', L().reqMissed);
  bar.replaceChildren(h('span', { class: 'grow', text: L().reqMissed }),
    h('button', { type: 'button', class: 'btn btn-ghost btn-sm kb-missed-ok', text: L().reqMissedOk, onclick: () => { bar.remove(); notices.read('nt:km' + id); } }));
}
function declineKnock(id) { notices.remove('kn:' + id); friendSock()?.send({ t: 'knock_decline', id }); }
/** the owner taps Chat: their key goes to the visitor through the same match as a random chat */
async function answerKnock(id) {
  document.querySelectorAll('.knock-bar[data-knock="' + id + '"]').forEach((b) => b.remove());   // the others keep waiting in the list
  if (current) { try { current.end(); } catch (_) {} current = null; }   // a search (or a group) still running ends first: never two chats
  if (rc && rc.active()) {   // already in a random chat: it ends first (asks, like Back does)
    if (!(await confirmBox(t('endTitle'), t('leaveBody'), t('endChat'), t('stay')))) return;
    rc.leaveNow(); rc = null;
  }
  if (!secureOk() || (config.turnstile && !(await ensureHuman()))) return;
  notices.remove('kn:' + id);
  const keys = await E2E.linkKeys();   // this conversation's own key pair (kept on this device: the chat is saved)
  const sock = connect(wsUrl(config.ws, '/ws/match', { answer: id, pk: keys.pub }));
  let done = false;
  const gone = (msg) => { if (done) return; done = true; sock.close(); toast(msg, 4000); };
  sock.on('matched', async (f) => { if (done) return; done = true; sock.close();
    if (f.lc) { try { await keys.adopt(f.lc); } catch (_) { return toast(t('secureFail'), 3500); } ga('stranger_link_chat', { side: 'owner' }); beep('match'); return openLinkChat(f.lc, { from: 'link', fresh: true }); }
    try { f.session = await keys.finish(f.peerPk, f.chat); } catch (_) { return toast(t('secureFail'), 3500); }
    ga('stranger_link_chat', { side: 'owner' }); f.knock = 'owner'; beep('match'); openChat(f); });
  sock.on('knock_saved', async (f) => { if (done) return; done = true; sock.close();   // the visitor left the page but has notifications: a saved chat, they're pinged
    if (!f || !/^[a-z0-9]{24}$/.test(f.lc || '')) return toast(t('connError'), 3000);
    try { await keys.adopt(f.lc); } catch (_) { return toast(t('secureFail'), 3500); }
    ga('stranger_link_chat', { side: 'owner', away: 'yes' }); toast(L().reqSaved, 5000); return openLinkChat(f.lc, { from: 'link', fresh: true }); });
  sock.on('knock_gone', () => gone(t('knockLeft')));   // (missed: the friend socket's knock_gone says so)
  sock.on('*', (f) => { const r = refusal(f); if (r || f.t === 'error') gone(r || t('connError')); });
  sock.on('close', () => gone(t('connError')));
}
/** a link visitor whose human check didn't go through (blocked script, cancelled): never a dead end — Try again, or
 *  leave a message (that always works), right here on the link screen */
function knockRetry(link, cpost, rmsg, handle) {
  view = 'chat'; shell(); root.classList.add('in-convo');
  const box = h('div', { class: 'waiting knock-wait knock-retry' },
    h('h2', { class: 'knock-title', text: t('humanRetry') }),
    h('div', { class: 'knock-acts' },
      h('button', { type: 'button', class: 'btn btn-primary btn-big', text: t('tryAgain'), onclick: () => knockOn(link, cpost, rmsg, handle) }),
      link && !cpost && !rmsg ? h('button', { type: 'button', class: 'btn btn-ghost knock-leave', text: L().leave, onclick: () => { box.replaceChildren(composeBox(link, { offline: false })); } }) : null));
  viewEl().append(box);
  ga('stranger_link_knock', { result: 'human_retry' });
}
/** a visitor opened someone's link (the 18+ rules are accepted by now): wait at the door */
async function knockOn(link, cpost = '', rmsg = '', handle = '') {
  if (!secureOk()) return go('chat', { force: true });
  if (config.turnstile && !(await ensureHuman().catch(() => false))) return knockRetry(link, cpost, rmsg, handle);
  const name = cpost ? t('confessWriter') : rmsg ? '🎭' : handle || String(link || '').replace(/-(\d{4})$/, '#$1');
  view = 'chat'; shell();
  root.classList.add('in-convo');
  const v = viewEl(), kid = newKnockId(), keys = await E2E.linkKeys();
  keys.keep().catch(() => {});   // kept on this device: if they accept after this page closed, the saved chat uses this key
  const canLeave = !!link && !cpost && !rmsg;   // a visitor of an anonymous link can leave a message instead of waiting
  const S2 = L();
  // "waiting for a reply…" until they accept or decline, or I cancel — the request no longer ends when this page closes
  const title = h('h2', { class: 'knock-title', text: canLeave ? S2.waitingFor(name) : t('knockWaiting', name) }), text = h('p', { class: 'muted knock-hint', text: canLeave ? S2.waitHint : t('knockWaitHint') });
  const spin = h('div', { class: 'spinner', role: 'progressbar', 'aria-label': title.textContent }), away = h('p', { class: 'small muted knock-away', hidden: true, text: S2.ownerAway });
  const acts = h('div', { class: 'knock-acts' }), box = h('div', { class: 'waiting knock-wait' }, spin, title, text, away, notifyCard(), tipCard(), acts);
  let over = false;
  const leave = () => { over = true; sock.close(); current = null; go('chat', { force: true }); };   // Back: the request stays (notifications) or ends after a minute
  const cancel = () => { if (over) return; over = true; try { sock.send({ t: 'knock_cancel' }); } catch (_) {} setTimeout(() => sock.close(), 400); ga('stranger_link_knock', { result: 'cancel' }); current = null; toast(S2.reqCancelled, 2500); go('chat', { force: true }); };
  acts.append(h('button', { type: 'button', class: 'btn btn-ghost knock-cancel', text: canLeave ? S2.cancelReq : t('cancel'), onclick: cancel }));
  if (canLeave) setTimeout(() => {   // after a minute: a message instead (the request stays open too)
    if (over || !box.isConnected || box.querySelector('.knock-leave')) return;
    acts.prepend(h('button', { type: 'button', class: 'btn btn-primary knock-leave', text: S2.leaveInstead, onclick: () => leaveMessage(link) }));
  }, KNOCK_LEAVE_AFTER);
  v.append(box);
  const sock = connect(wsUrl(config.ws, '/ws/match', rmsg ? { rknock: rmsg, kid, pk: keys.pub } : cpost ? { cknock: cpost, kid, pk: keys.pub } : { knock: link, kid, pk: keys.pub }), { reconnect: true });
  current = { active: () => false, end: () => { over = true; sock.close(); } };
  pushNav({ onBack: leave });
  const end = (msg, how) => {   // an honest ending, and what to do instead
    if (over) return; over = true; sock.close(); ga('stranger_link_knock', { result: how });
    spin.remove(); away.remove(); box.querySelector('.tip-card')?.remove(); box.querySelector('.knock-notify')?.remove();
    title.textContent = msg; text.textContent = cpost ? t('confessKnockInstead') : t('knockInstead'); acts.innerHTML = '';
    box.querySelector('.am-compose')?.remove();
    if (how === 'self') {   // my own link: what it's for + Share (no search)
      title.textContent = L().ownTitle; text.textContent = L().ownBody;
      return acts.append(h('button', { type: 'button', class: 'btn btn-primary btn-big', text: L().shareIt, onclick: () => { current = null; go('settings', { force: true }).then(() => storySheet()); } }),
        h('button', { type: 'button', class: 'btn btn-ghost', text: L().home, onclick: () => { current = null; go('chat', { force: true }); } }));
    }
    if (how === 'off' && canLeave) {   // switched off / no such link
      title.textContent = L().notActive; text.textContent = '';
      return acts.append(h('button', { type: 'button', class: 'btn btn-primary btn-big', text: L().home, onclick: () => { current = null; go('chat', { force: true }); } }));
    }
    if (canLeave) {   // a link visitor: never sent into random matchmaking — leave a message instead, and make their own link
      if (['timeout', 'busy', 'wait', 'closed', 'error'].includes(how)) { title.textContent = how === 'timeout' ? L().offline : msg; text.textContent = ''; box.append(composeBox(link, { offline: true })); }
      box.append(ownCard(how === 'no' ? 'declined' : 'timeout'));
      return acts.append(h('button', { type: 'button', class: 'btn btn-ghost', text: L().home, onclick: () => { current = null; go('chat', { force: true }); } }));
    }
    acts.append(h('button', { type: 'button', class: 'btn btn-primary btn-big', text: '🔎 ' + t('findStrangerBig'), onclick: () => { current = null; startMatching(); } }),
      h('button', { type: 'button', class: 'btn btn-ghost', text: '👀 ' + t('getMyLink'), onclick: () => { current = null; go('settings', { force: true }); } }));
  };
  sock.on('knock_offline', () => { if (canLeave && !over) away.hidden = false; });   // the owner isn't in the app: they get a push; the request stays open
  const opened = async (lc) => {   // accepted (live, or after this page was away): the saved chat
    over = true; sock.close(); current = null;
    try { await keys.adopt(lc); } catch (_) { toast(t('secureFail'), 3500); return go('chat', { force: true }); }
    ga('stranger_link_chat', { side: 'visitor' }); beep('match'); return openLinkChat(lc, { from: 'link', fresh: true });
  };
  sock.on('knock_saved', (f) => { if (f && /^[a-z0-9]{24}$/.test(f.lc || '')) { toast(S2.acceptedOpen, 3000); opened(f.lc); } });
  sock.on('knock_cancelled', () => { over = true; });
  sock.on('matched', async (f) => { over = true; sock.close(); current = null;
    if (f.lc) return opened(f.lc);
    try { f.session = await keys.finish(f.peerPk, f.chat); } catch (_) { toast(t('secureFail'), 3500); return go('chat', { force: true }); }
    ga('stranger_link_chat', { side: 'visitor' }); f.knock = 'visitor'; beep('match'); openChat(f); });
  sock.on('knock_off', () => end(cpost ? t('confessKnockOff') : t('knockOff'), 'off'));
  sock.on('knock_no', () => end(t('knockNo'), 'no'));
  sock.on('knock_timeout', () => end(t('knockTimeout'), 'timeout'));
  sock.on('knock_busy', () => end(t('knockBusy'), 'busy'));
  sock.on('knock_wait', () => end(t('knockAgainLater'), 'wait'));
  sock.on('*', (f) => { const r = refusal(f); if (r) end(r, 'refused'); else if (f.t === 'error' && f.code === 'mask_is_you') end(t('knockIsYou'), 'self'); else if (f.t === 'error' && f.code !== 'human_required') end(t('connError'), 'error'); });
  sock.on('close', () => end(t('connError'), 'closed'));
}
/** Me → "My anonymous link": off until turned on; copy, or share a 9:16 picture */
/** "Choose your link name": a live preview of the full link + an availability check; once a week */
function handleRow() {
  // the link name: type anything (1–20 a-z 0-9 . _), live check; taken / empty → 4 free one-word suggestions (tap = fill + save);
  // no time limit; changing a chosen name asks first (the old link stops working)
  const S2 = L(), cur = hasOwnName() ? MASK.handle : '';
  const inp = h('input', { class: 'hd-in', value: cur, maxlength: '20', autocapitalize: 'none', autocomplete: 'off', spellcheck: 'false', inputmode: 'url', 'aria-label': S2.handleTitle });
  const prevName = h('b', { text: cur || myHandle() }), prev = h('p', { class: 'hd-prev' }, LINK_HOST + '/', prevName);
  const st = h('p', { class: 'small hd-st muted', text: S2.handleHint });
  const save = h('button', { type: 'button', class: 'btn btn-primary btn-sm hd-save', text: S2.handleSave, disabled: true });
  const sugBox = h('div', { class: 'hd-sug', hidden: true });
  let seq = 0, timer = 0, seed = Math.floor(Math.random() * 1000);
  const say = (cls, text) => { st.className = 'small hd-st ' + cls; st.textContent = text; };
  const showSug = (list) => {
    sugBox.replaceChildren();
    if (!list || !list.length) { sugBox.hidden = true; return; }
    sugBox.append(h('p', { class: 'small muted hd-sug-t', text: S2.sugTitle }),
      h('div', { class: 'hd-chips' }, ...list.map((x) => h('button', { type: 'button', class: 'hd-chip', text: x, onclick: () => { inp.value = x; prevName.textContent = x; doSave(x); } })),
        h('button', { type: 'button', class: 'hd-chip hd-more', text: S2.sugMore, onclick: () => { seed += 1; more(); } })));
    sugBox.hidden = false;
  };
  const more = async () => { const r = await amsgApi('/api/mask/handle', { handle: inp.value && inp.value !== cur ? inp.value : '', check: true, seed }); const r2 = r && r.ok ? await amsgApi('/api/mask/handle', { handle: '', check: true, seed }) : r; showSug(r2 && r2.suggestions); };
  const check = async () => {
    const v = inp.value; save.disabled = true;
    if (v && v === cur) { showSug(null); return say('muted', S2.handleHint); }
    const n = ++seq; if (v) say('muted', S2.checking);
    const r = await amsgApi('/api/mask/handle', { handle: v, check: true, seed });
    if (n !== seq) return;
    if (r && r.ok) { say('ok', '✓ ' + S2.available); save.disabled = !!r.mine; showSug(null); }
    else { const empty = r && r.error === 'handle_empty'; say(empty ? 'muted' : 'bad', (empty ? '' : '✗ ') + (S2['h.' + (r && r.error)] || t('connError'))); showSug(r && r.suggestions); }
  };
  async function doSave(v) {
    if (hasOwnName() && v !== MASK.handle) {   // the old link stops working: say so first
      const yes = await modal((box, close) => box.append(h('h3', { text: S2.warnTitle }), h('p', { class: 'hd-warn', text: S2.warn(LINK_HOST + '/' + MASK.handle) }),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost hd-no', text: S2.warnNo, onclick: () => close(false) }), h('button', { class: 'btn btn-danger hd-yes', text: S2.warnYes, onclick: () => close(true) }))), 'sheet hd-confirm');
      if (!yes) return;
    }
    save.disabled = true;
    const r = await amsgApi('/api/mask/handle', { handle: v, seed });
    if (r && r.ok && r.mask) { MASK = r.mask; LS.set('stranger_mask', MASK); ga('stranger_handle_set'); await go('settings', { force: true }); return linkReadySheet(); }
    say('bad', '✗ ' + (S2['h.' + (r && r.error)] || t('connError'))); showSug(r && r.suggestions);
  }
  inp.addEventListener('input', () => { const c = inp.value.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 20); if (c !== inp.value) inp.value = c; prevName.textContent = c || myHandle(); clearTimeout(timer); timer = setTimeout(check, 350); });
  save.onclick = () => doSave(inp.value);
  // no name chosen yet: a cute free name filled in (not saved yet) + more chips
  if (!cur) setTimeout(async () => { const r = await amsgApi('/api/mask/handle', { handle: '', check: true, seed }); if (!inp.value && r && r.suggestions && r.suggestions.length && inp.isConnected) { inp.value = r.suggestions[0]; prevName.textContent = inp.value; say('ok', '✓ ' + S2.available); save.disabled = false; showSug(r.suggestions.slice(1)); } }, 0);
  return h('div', { class: 'hd-row' }, h('label', { class: 'hd-label', text: S2.handleTitle }), h('div', { class: 'hd-field' }, inp, save), prev, st, sugBox);
}
/** the new link, right after it was made or renamed: Share to story / Copy for bio */
async function linkReadySheet() {
  const S2 = L();
  await modal((box, close) => box.append(h('h3', { class: 'own-ready-t', text: S2.ownReady }), h('p', { class: 'own-url', text: myLinkShown() }),
    h('div', { class: 'list share-list' },
      h('button', { type: 'button', class: 'item own-story', onclick: () => { close(); storySheet(); } }, '📸 Share to story / status'),
      h('button', { type: 'button', class: 'item own-bio', onclick: () => { close(); copyBio('own_link'); } }, '📝 Copy for bio')),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))), 'sheet own-ready');
}
function myLinkCard() {
  const on = !!settings.get('anonLink');
  // the title + a grey second line, the text (3 lines), the link name, then Share to story / Copy link / Copy for bio
  const box = h('div', { class: 'link-on', hidden: !on },
    handleRow(),
    h('button', { type: 'button', class: 'btn btn-primary share-link-btn', text: '📸 Share to story / status', onclick: async () => { await notifFirst(); storySheet(); } }),
    h('div', { class: 'ml-btns' },
      h('button', { type: 'button', class: 'btn btn-ghost link-chip', 'aria-label': t('copyLink'), onclick: async () => { await notifFirst(); ga('share_click', { via: 'copy', where: 'my_link' }); copyText(myLink()); } },
        h('span', { class: 'lc-t', text: '🔗 Copy link' }), h('b', { class: 'ml-url', text: myLinkShown() })),
      h('button', { type: 'button', class: 'btn btn-ghost ml-bio', onclick: async () => { await notifFirst(); copyBio('my_link'); } }, h('span', { class: 'lc-t', text: '📝 Copy for bio' }))),
    notifPanel(),
    h('p', { class: 'small muted', text: t('myLinkOnHint') }));
  const more = h('p', { class: 'ml-text', text: 'লিংকটা তোমার Facebook / Insta স্টোরিতে বা বায়োতে দাও। তোমার ফ্রেন্ডলিস্টের যে কেউ বেনামে তোমার সাথে চ্যাট করতে পারবে — তুমি গেস করবে সে কে 👀 যে কথা সামনাসামনি বলা যায় না, সেটা এখানে বলা যাবে।',
    onclick: (e) => e.currentTarget.classList.toggle('open') });
  return h('div', { class: 'card my-link' },
    h('label', { class: 'switch' }, h('span', { class: 'ml-head' }, h('b', { class: 'ml-title', text: '👀 ' + (getLang() === 'bn' ? 'আমার Guess Me লিংক' : 'My Guess Me link') }), h('span', { class: 'ml-sub', text: 'Chat with me · I\'ll guess you 👀' })),
      h('input', { type: 'checkbox', 'aria-label': t('myLink'), checked: on ? true : null, onchange: (e) => {
      settings.set('anonLink', e.target.checked); box.hidden = !e.target.checked; ga('stranger_link_toggle', { on: e.target.checked ? 'yes' : 'no' });
      const fs = ensureFriendSocket(); if (fs) fs.send({ t: 'settings', link: e.target.checked });
      else if (e.target.checked) ensureHuman().then((ok) => { if (ok) ensureFriendSocket(); });   // (its first frame carries the setting)
      if (!e.target.checked) { syncKnocks([]); document.querySelectorAll('.knock-bar').forEach((b) => b.remove()); toast(t('myLinkOffDone')); } } })),
    more, box);
}
async function storySheet() {
  const { storyImage } = await import('./story.js');
  const file = await storyImage(myLinkShown(), LS.get('stranger_mask') ? avatarSvg(meCard().emoji, Number(meCard().hue) || 0, 260) : '').catch(() => null);
  if (!file) return toast(t('connError'));
  const link = myLink(), text = bioText(), src = URL.createObjectURL(file);
  const save = () => { const a = h('a', { href: src, download: file.name }); document.body.append(a); a.click(); a.remove(); toast(t('storySaved'), 3500); };
  const canFiles = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  await modal((box, close) => box.append(h('h3', { text: t('shareMyLink') }), h('img', { class: 'story-prev', src, alt: t('storyText'), width: 1080, height: 1920 }),
    h('p', { class: 'small muted', text: t('storyHint') }),
    h('div', { class: 'list share-list' },
      canFiles ? h('button', { type: 'button', class: 'item', onclick: async () => { ga('share_click', { via: 'story', where: 'my_link' }); try { await navigator.clipboard.writeText(link); } catch (_) {} try { await navigator.share({ files: [file], text }); close(); } catch (_) {} } }, '📤 ', t('storyShare')) : null,
      h('button', { type: 'button', class: 'item', onclick: () => { ga('share_click', { via: 'save_image', where: 'my_link' }); save(); } }, '⬇ ', t('storySave')),
      h('button', { type: 'button', class: 'item', onclick: () => { ga('share_click', { via: 'whatsapp', where: 'my_link' }); window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener'); } }, '🟢 WhatsApp'),
      h('button', { type: 'button', class: 'item', onclick: () => { ga('share_click', { via: 'facebook', where: 'my_link' }); window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(myLinkUrl()), '_blank', 'noopener'); } }, '📘 Facebook'),
      h('button', { type: 'button', class: 'item', onclick: () => { ga('share_click', { via: 'copy', where: 'my_link' }); copyText(link); } }, '🔗 ', t('copyLink'))),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))), 'sheet');
  URL.revokeObjectURL(src);
}

// ══════════ 💌 anonymous link upgrade: notifications first, Messages inbox, leave a message ══════════
const L = () => amsgStr(getLang());
const amsgApi = async (path, body) => { try { return await (await fetch((config.api || '') + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, ...body }) })).json(); } catch (_) { return { ok: false, error: 'connError' }; } };
const notifReady = () => pushPossible() && Notification.permission === 'granted' && !(isIOS() && !standalone());
/** iPhone, not installed: web push needs the Home Screen app — the 3 steps */
const iosSteps = () => h('div', { class: 'ios-first' }, h('p', { class: 'small', text: L().iosFirst }), h('ol', { class: 'inst-steps' }, ...L().iosSteps.map((s) => h('li', { text: s }))));
/** the first "Copy link" / "Share to story": ask for notifications first (else a message would arrive unseen), then go on */
async function notifFirst(force = false) {
  if ((!force && LS.get('stranger_notif_first')) || notifReady() || !nagFree()) return;   // (never more than one ask a day)
  LS.set('stranger_notif_first', Date.now()); nagMark();
  const ios = isIOS() && !standalone();
  if (!ios && (!pushPossible() || Notification.permission === 'denied')) return;
  ga('stranger_notif_sheet', { where: 'my_link', ios: ios ? 'yes' : 'no' });
  await modal((box, close) => box.append(...[h('h3', { class: 'notif-first-t', text: L().notifTitle }), ios ? iosSteps() : null,
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: L().later, onclick: () => { ga('stranger_notif_sheet_choice', { choice: 'later' }); close(); } }),
      ios ? null : h('button', { class: 'btn btn-primary', text: L().notifOn, onclick: async () => { ga('stranger_notif_sheet_choice', { choice: 'on' }); await enablePush(); close(); } }))].filter(Boolean)), 'sheet notif-first');
}
// ══════════ 🔔 Guess Me notifications: asked at the right moment, what's being missed, a test, help when blocked ══════════
// A sheet that ASKS (notifications, saving with Google) appears at most once a day (account.js nagOk). The dashboard banner
// with the real number of missed live-chat requests is not a pop-up: it stays until notifications are on.
const NAG_KEY = 'gm_nag_at';
const nagFree = () => nagOk(LS.get(NAG_KEY));
const nagMark = () => LS.set(NAG_KEY, Date.now());
const bnNum = (n) => (getLang() === 'bn' ? Number(n).toLocaleString('bn-BD') : String(n));
const appName = () => (SITE_MODE === 'gm' ? 'Guess Me' : 'Stranger');
/** where notifications stand here: 'on' | 'ios' (iPhone Safari: only the Home Screen app) | 'inapp' | 'blocked' | 'ask' | 'none' */
function notifState() {
  if (notifReady()) return 'on';
  if (isIOS() && !standalone() && !isInApp()) return 'ios';
  if (isInApp()) return 'inapp';
  if (!pushPossible()) return 'none';
  return Notification.permission === 'denied' ? 'blocked' : 'ask';
}
/** iPhone, Safari: notifications need the Home Screen app — these steps first */
function iosAddSteps() {
  const bn = getLang() === 'bn';
  return h('div', { class: 'ios-first nf-ios' },
    h('p', { class: 'small', text: bn ? 'iPhone-এ notification শুধু Home Screen-এ রাখা ' + appName() + ' app-এ কাজ করে। আগে app-টা যোগ করো:' : 'On iPhone, notifications only work in the ' + appName() + ' app on your Home Screen. Add it first:' }),
    h('ol', { class: 'inst-steps' }, ...(bn ? ['Safari-র নিচে Share ⬆️ চাপো', '“Add to Home Screen” চাপো', 'Home Screen থেকে ' + appName() + ' খুলে “Notification চালু করো” চাপো'] : ['Tap Share ⬆️ at the bottom of Safari', 'Tap “Add to Home Screen”', 'Open ' + appName() + ' from your Home Screen and tap “Turn on notifications”']).map((s) => h('li', { text: s }))));
}
/** notifications were blocked: how to allow them again, for this browser */
function blockedSteps() {
  const bn = getLang() === 'bn', ua = navigator.userAgent;
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS/.test(ua);
  let steps;
  if (isIOS()) steps = bn ? ['iPhone-এর Settings খোলো', 'Notifications → ' + appName(), '“Allow Notifications” চালু করো'] : ['Open your iPhone Settings', 'Notifications → ' + appName(), 'Turn on “Allow Notifications”'];
  else if (isAndroid() && standalone()) steps = bn ? ['Phone-এর Settings → Apps → ' + appName() + ' (বা Chrome)', 'Notifications → চালু করো', 'App-টা আবার খোলো'] : ['Phone Settings → Apps → ' + appName() + ' (or Chrome)', 'Notifications → turn on', 'Open the app again'];
  else if (isAndroid()) steps = bn ? ['Chrome-এ ঠিকানার পাশের 🔒 বা ⋮ চাপো', 'Permissions / Site settings → Notifications', '“Allow” বেছে নাও, তারপর page reload করো'] : ['In Chrome, tap 🔒 or ⋮ next to the address', 'Permissions / Site settings → Notifications', 'Choose “Allow”, then reload the page'];
  else if (safari) steps = bn ? ['Safari → Settings → Websites', 'Notifications → এই site → “Allow”', 'Page reload করো'] : ['Safari → Settings → Websites', 'Notifications → this site → “Allow”', 'Reload the page'];
  else steps = bn ? ['ঠিকানার বাম পাশের 🔒 (বা ⓘ) চাপো', 'Notifications → “Allow”', 'Page reload করো'] : ['Click 🔒 (or ⓘ) left of the address', 'Notifications → “Allow”', 'Reload the page'];
  return h('div', { class: 'nf-blocked' }, h('p', { class: 'small', text: bn ? 'এই browser-এ notification বন্ধ (block) করা আছে। আবার চালু করতে:' : 'Notifications are blocked in this browser. To allow them again:' }),
    h('ol', { class: 'inst-steps' }, ...steps.map((s) => h('li', { text: s }))));
}
/** the big ask (right after "Make my own link", or a tap on the banner). force: the person tapped — not a nag */
async function notifAsk(where, { force = false } = {}) {
  const st = notifState();
  if (st === 'on' || st === 'none') return st === 'on';
  if (st === 'inapp') return force ? inAppNotifSheet() : false;
  if (!force && !nagFree()) return false;
  nagMark(); LS.set('stranger_notif_first', Date.now());
  const bn = getLang() === 'bn';
  knockCss(); ga('stranger_notif_sheet', { where, state: st });
  const ok = await modal((box, close) => {
    const body = h('div', { class: 'nf-body' });
    const row = h('div', { class: 'nf-acts' });
    box.append(h('div', { class: 'nf-big-ic', 'aria-hidden': 'true', text: '🔔' }),
      h('h3', { class: 'nf-title notif-first-t', text: bn ? 'কেউ live chat করতে চাইলে সাথে সাথে জানতে notification চালু করো — নাহলে request মিস হবে' : 'Turn on notifications to know the moment someone wants to live chat — otherwise you’ll miss the request' }), body, row);
    if (st === 'ios') body.append(iosAddSteps());
    if (st === 'blocked') body.append(blockedSteps());
    if (st === 'ask') row.append(h('button', { type: 'button', class: 'btn btn-primary btn-big nf-on', text: bn ? '🔔 Notification চালু করো' : '🔔 Turn on notifications', onclick: async (e) => {
      const b = e.currentTarget; b.disabled = true; ga('stranger_notif_sheet_choice', { choice: 'on', where });
      const done = await enablePush();
      if (done && notifReady()) return close(true);
      b.disabled = false;
      if (pushPossible() && Notification.permission === 'denied') { body.replaceChildren(blockedSteps()); b.remove(); }
    } }));
    row.append(h('button', { type: 'button', class: 'btn btn-ghost nf-later', text: st === 'ask' ? (bn ? 'পরে' : 'Later') : 'OK', onclick: () => { ga('stranger_notif_sheet_choice', { choice: 'later', where }); close(false); } }));
  }, 'sheet notif-first nf-sheet');
  refreshNotifPanels();
  return !!ok;
}
/** Facebook / Instagram / Messenger's browser can't get notifications: say so, and how to take the link to a real browser */
function inAppNotifSheet() {
  const bn = getLang() === 'bn';
  return modal((box, close) => box.append(h('div', { class: 'nf-big-ic', 'aria-hidden': 'true', text: '🔔' }),
    h('h3', { class: 'nf-title', text: bn ? 'Instagram / Facebook-এর ভেতরের browser-এ notification হয় না' : 'Instagram / Facebook’s built-in browser can’t show notifications' }),
    h('p', { class: 'small', text: bn ? 'Chrome বা Safari-তে তোমার একই লিংক চালাতে: ' + (googleOn() ? 'নিচে Google দিয়ে সেভ করো, তারপর Chrome/Safari-তে Google দিয়ে চালিয়ে যাও। অথবা ' : '') + 'Me → “অন্য app বা ফোনে একই account” থেকে কোড বানিয়ে Chrome/Safari-তে লেখো।' : 'To use the same link in Chrome or Safari: ' + (googleOn() ? 'save it with Google below, then continue with Google there. Or ' : '') + 'make a code in Me → “The same account in another app or phone” and enter it in Chrome/Safari.' }),
    googleOn() ? googleRow('inapp') : null,
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-ghost', text: 'OK', onclick: () => close(false) }),
      h('button', { type: 'button', class: 'btn btn-primary', text: bn ? 'কোড বানাও' : 'Make a code', onclick: () => { close(false); go('settings', { force: true }).then(() => document.querySelector('#view .mv-card')?.scrollIntoView({ block: 'center' })); } }))), 'sheet nf-sheet');
}
/** 🔔 "Send a test notification": a real push through the server, the same path a live-chat request takes */
function testNotifBtn() {
  const bn = getLang() === 'bn';
  return h('button', { type: 'button', class: 'btn btn-ghost btn-sm nf-test', text: bn ? '🔔 Test notification পাঠাও' : '🔔 Send a test notification', onclick: async (e) => {
    const b = e.currentTarget; b.disabled = true; ga('stranger_notif_test', {});
    let r = null;
    try { r = await (await fetch((config.friendApi || config.api) + '/api/push/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18 }) })).json(); } catch (_) {}
    b.disabled = false;
    if (r && r.ok) return toast(bn ? 'পাঠানো হয়েছে 🔔 — কয়েক সেকেন্ডের মধ্যে আসবে' : 'Sent 🔔 — it should arrive in a few seconds', 4500);
    if (r && r.result === 'slow_down') return toast(bn ? 'একটু পরে আবার চেষ্টা করো' : 'Try again in a few seconds');
    toast(bn ? 'এই phone-এ পৌঁছায়নি — notification আবার চালু করা হচ্ছে…' : 'It didn’t reach this phone — turning notifications on again…', 4500);
    if (pushPossible() && Notification.permission === 'granted') { await enablePush({ ready: false }); refreshNotifPanels(); }
  } });
}
/** the dashboard line: on (+ test) · off · "you missed N live chat requests 😢" — until notifications are on */
function notifPanel() {
  const st = notifState(), bn = getLang() === 'bn', n = missedCount(notices.list());
  knockCss();
  if (st === 'on') return h('div', { class: 'nf-panel nf-on-row' }, h('span', { class: 'grow small', text: bn ? '🔔 Notification চালু আছে' : '🔔 Notifications are on' }), testNotifBtn());
  if (st === 'none') return null;
  const text = n ? (bn ? 'তুমি ' + bnNum(n) + 'টা live chat request মিস করেছো 😢 — notification চালু করো' : 'You missed ' + n + ' live chat request' + (n === 1 ? '' : 's') + ' 😢 — turn on notifications')
    : st === 'blocked' ? (bn ? '🔕 Notification block করা — request মিস হবে' : '🔕 Notifications are blocked — you’ll miss requests') : L().notifOff;
  return h('div', { class: 'nf-panel notif-off nf-banner' + (n ? ' nf-missed' : ''), role: n ? 'status' : null }, h('span', { class: 'grow', text }),
    h('button', { type: 'button', class: 'btn btn-primary btn-sm nf-banner-on', text: st === 'blocked' ? (bn ? 'কীভাবে?' : 'How?') : L().turnOn, onclick: async () => { ga('stranger_notif_banner', { missed: n ? 'yes' : 'no', state: st });
      if (st === 'ask') { await enablePush(); return refreshNotifPanels(); }   // (they tapped Turn on: straight to the browser's prompt)
      notifAsk('banner', { force: true }); } }));
}
function refreshNotifPanels() { document.querySelectorAll('.nf-panel').forEach((p) => { const n = notifPanel(); if (n) p.replaceWith(n); else p.remove(); }); }

// ══════════ 👀 one identity per person: visitors need no account; a link is born where it will be used ══════════
/** Facebook / Instagram / Messenger's browser: make the link in Chrome (Android, one tap) / Safari (iPhone steps) instead —
 *  a link made in there can be lost when that browser forgets this page. → 'here' (make it here anyway) | null */
function realBrowserSheet(where) {
  const bn = getLang() === 'bn', ios = isIOS(), url = location.origin + '/app?own=link';
  ga('gm_real_browser_sheet', { where, os: isAndroid() ? 'android' : ios ? 'ios' : 'other' });
  knockCss();
  return modal((box, close) => {
    const copied = h('span', { class: 'small muted rb-copied', hidden: true, text: bn ? 'কপি হয়েছে ✓' : 'Copied ✓' });
    box.append(h('h3', { class: 'rb-title', text: ios ? (bn ? '🧭 Safari-তে খুলে লিংক বানাও' : '🧭 Make your link in Safari') : (bn ? '🌐 Chrome-এ খুলে লিংক বানাও' : '🌐 Make your link in Chrome') }),
      h('p', { class: 'small rb-why', text: bn ? 'Instagram / Facebook / Messenger-এর ভেতরের browser-এ বানানো লিংক পরে হারিয়ে যেতে পারে। ' + (ios ? 'Safari' : 'Chrome') + '-এ বানালে লিংক, inbox আর notification সব এক জায়গায় থাকবে।' : 'A link made inside Instagram / Facebook / Messenger can get lost later. Made in ' + (ios ? 'Safari' : 'Chrome') + ', your link, inbox and notifications stay in one place.' }));
    if (isAndroid()) box.append(h('a', { class: 'btn btn-primary btn-big rb-chrome', href: chromeIntent(url), onclick: () => ga('gm_real_browser_go', { where }) }, bn ? '🌐 Chrome-এ খোলো' : '🌐 Open in Chrome'));
    else box.append(h('ol', { class: 'inst-steps rb-steps' }, ...(bn ? ['ওপরে ডান কোণে ••• (বা ⋯) চাপো', '“Open in Safari” / “Open in external browser” বেছে নাও', 'Safari-তে “নিজের লিংক বানাও” চাপো'] : ['Tap ••• (or ⋯) at the top right', 'Choose “Open in Safari” / “Open in external browser”', 'In Safari, tap “Make my own link”']).map((s) => h('li', { text: s }))),
      h('button', { type: 'button', class: 'btn btn-primary rb-copy', text: bn ? '🔗 লিংক কপি করো' : '🔗 Copy the link', onclick: async () => { try { await navigator.clipboard.writeText(url); copied.hidden = false; } catch (_) { toast(url, 6000); } } }), copied);
    box.append(h('div', { class: 'row rb-row' }, h('button', { type: 'button', class: 'btn btn-ghost btn-sm rb-here', text: bn ? 'এখানেই বানাও' : 'Make it here anyway', onclick: () => { ga('gm_real_browser_here', { where }); close('here'); } }),
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm rb-close', text: bn ? 'বন্ধ' : 'Close', onclick: () => close(null) })));
  }, 'sheet rb-sheet');
}
/** a visitor's live chat: the Mask behind the short link first (the same as arriving from the link page) */
async function visitorKnock() {
  const V = VISITOR; if (!V) return;
  if (V.mask) return knockOn(V.mask, '', '', V.handle);
  const r = await fetch((config.api || '') + '/api/mask/peek', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, code: V.code || V.link }) }).then((x) => x.json()).catch(() => null);
  if (!r || !r.ok || !r.card) return toast(t('linkGone'));
  V.mask = r.card.id.replace('#', '-');
  return knockOn(V.mask, '', '', V.handle || r.card.handle || '');
}
/** a visitor of someone's link, after the chat / message: back to their page, again, or make my own (no account screens) */
function visitorHome() {
  const bn = getLang() === 'bn', V = VISITOR, name = V.handle || String(V.link).replace(/-(\d{4})$/, '#$1');
  const page = 'https://' + LINK_HOST + '/' + encodeURIComponent(V.handle || V.link);
  knockCss();
  viewEl().append(topBar('👀 ' + GM.name), h('div', { class: 'view-pad gm-view vh-view' },
    h('div', { class: 'card vh-card' },
      h('p', { class: 'vh-t', text: bn ? name + '-কে আবার লিখবে?' : 'Write to ' + name + ' again?' }),
      h('p', { class: 'small muted', text: bn ? 'ও জানবে না তুমি কে। কোনো account লাগবে না।' : 'They won’t know who you are. No account needed.' }),
      h('div', { class: 'vh-acts' },
        h('button', { type: 'button', class: 'btn btn-primary vh-ask', text: bn ? '💬 Live chat শুরু করো' : '💬 Start a live chat', onclick: () => visitorKnock() }),
        h('button', { type: 'button', class: 'btn btn-ghost vh-leave', text: bn ? '💌 Message রেখে যাও' : '💌 Leave a message', onclick: () => leaveMessage(V.link) }),
        h('a', { class: 'btn btn-ghost vh-back', href: page, text: bn ? '← ' + name + '-এর page-এ ফিরে যাও' : '← Back to ' + name + '’s page' }))),
    h('div', { class: 'card vh-own' }, h('p', { class: 'small', text: L().ownHint }),
      h('button', { type: 'button', class: 'btn btn-own vh-own-btn', text: L().ownBtn, onclick: () => makeOwnLink('visitor') }))));
}

// ══════════ "Continue with Google" (optional): one link on every browser, the installed app and a new phone ══════════
// Off until the worker has GOOGLE_CLIENT_ID (config.google). Only an HMAC of Google's account number is kept on the server.
const googleOn = () => !!(config && config.google);
let gisLoad = null;
function loadGis() {
  if (window.__pfGoogleTest) return Promise.resolve(null);   // (tests: a local token, no Google script)
  if (!gisLoad) gisLoad = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => ok(window.google); s.onerror = () => { gisLoad = null; no(new Error('gis')); }; document.head.append(s); });
  return gisLoad;
}
/** the "Continue with Google" button (Google's own button, or the test stand-in) */
function googleRow(where, onDone) {
  knockCss();
  const bn = getLang() === 'bn', slot = h('div', { class: 'g-slot' }), err = h('p', { class: 'small gm-warn g-err', hidden: true });
  const done = async (credential) => { const r = await googleSignIn(credential, where); if (r && onDone) onDone(r); if (!r) { err.hidden = false; err.textContent = bn ? 'হয়নি — আবার চেষ্টা করো' : 'That didn’t work — try again'; } };
  if (window.__pfGoogleTest) slot.append(h('button', { type: 'button', class: 'btn btn-ghost g-test-btn', text: 'Continue with Google', onclick: async () => done(await window.__pfGoogleTest()) }));
  else loadGis().then((g) => {
    if (!g || !g.accounts) throw new Error('gis');
    g.accounts.id.initialize({ client_id: config.google, callback: (resp) => done(resp && resp.credential), ux_mode: 'popup', auto_select: false, itp_support: true });
    g.accounts.id.renderButton(slot, { theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: bn ? 'bn' : 'en', width: 280 });
  }).catch(() => { err.hidden = false; err.textContent = bn ? 'Google এখন লোড হচ্ছে না — পরে চেষ্টা করো' : 'Google isn’t loading right now — try later'; });
  return h('div', { class: 'g-row' }, slot, err);
}
async function googleCall(body) { try { return await (await fetch((config.friendApi || config.api) + '/api/id/google', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, ...body }) })).json(); } catch (_) { return null; } }
/** the token → the server: saved under this Google · this browser continues as the Google account · or, two links: choose */
async function googleSignIn(credential, where) {
  if (typeof credential !== 'string' || !credential) return null;
  const bn = getLang() === 'bn';
  let r = await googleCall({ credential });
  if (r && r.ok && r.act === 'choose') {
    const keep = await modal((box, close) => box.append(h('h3', { text: bn ? 'তোমার দুটো লিংক আছে — কোনটা রাখবে?' : 'You have two links — which one do you keep?' }),
      h('p', { class: 'small muted', text: bn ? 'অন্যটার message এটাতে চলে আসবে। পুরনো লিংকে কেউ এলে এটাতেই পৌঁছাবে। কিছু মুছবে না।' : 'The other one’s messages move into it. Anyone opening the old link reaches this one. Nothing is deleted.' }),
      h('div', { class: 'g-choose' },
        h('button', { type: 'button', class: 'btn btn-primary g-keep-this', text: (bn ? 'এই browser-এর লিংক' : 'This browser’s link') + ' · 💌 ' + bnNum(r.here.amsg || 0), onclick: () => close('this') }),
        h('button', { type: 'button', class: 'btn btn-ghost g-keep-google', text: (bn ? 'Google-এ সেভ করা লিংক' : 'The link saved with Google') + ' · 💌 ' + bnNum(r.google.amsg || 0), onclick: () => close('google') }))), 'sheet g-sheet');
    if (!keep) return null;
    r = await googleCall({ credential, keep });
  }
  if (!r || !r.ok) return null;
  ga('gm_google', { act: r.act, where });
  LS.set('gm_google_saved', '1');
  if (r.device && r.device !== DEVICE) {   // this browser continues as the Google account: same link, inbox and chats
    let prev = null; try { prev = await cookieGet(); } catch (_) {}
    switchIdentity(r.device); await cookieSet(r.device, prev || undefined);
    toast(bn ? 'তোমার লিংক আর inbox এসে গেছে ✅' : 'Your link and inbox are here ✅', 3000);
    setTimeout(() => location.replace(location.pathname.replace(/[^/]*$/, '') + 'app'), 700);
    return r;
  }
  toast(bn ? 'Google দিয়ে সেভ হয়েছে ✅ — লিংক আর হারাবে না' : 'Saved with Google ✅ — your link won’t get lost', 3500);
  return r;
}
/** after the link is made: "লিংক হারিয়ে যাবে না — Google দিয়ে সেভ করো" + Skip (once a day at most; never when already saved) */
async function googleSaveSheet(where, { made = false } = {}) {   // made: part of making the link (asked once, then), not a nag
  if (!googleOn() || LS.get('gm_google_saved') === '1' || (!made && !nagFree())) return;
  const st = await googleCall({ status: true });
  if (st && st.saved) { LS.set('gm_google_saved', '1'); return; }
  nagMark();
  const bn = getLang() === 'bn';
  ga('gm_google_sheet', { where });
  await modal((box, close) => box.append(h('h3', { class: 'g-title', text: bn ? 'লিংক হারিয়ে যাবে না — Google দিয়ে সেভ করো' : 'Don’t lose your link — save it with Google' }),
    h('p', { class: 'small muted', text: bn ? 'একই Google দিয়ে যেকোনো browser, installed app বা নতুন phone-এ একই লিংক আর inbox। আমরা তোমার email বা নাম রাখি না।' : 'The same Google account = the same link and inbox in any browser, the installed app or a new phone. We don’t keep your email or name.' }),
    googleRow(where, () => close(true)),
    h('button', { type: 'button', class: 'btn btn-ghost g-skip', text: bn ? 'এখন না' : 'Skip', onclick: () => { ga('gm_google_skip', { where }); close(false); } })), 'sheet g-sheet');
}
/** the card version (the লিংক tab, Me): the same save, whenever the person wants it */
function googleCard(where) {
  const bn = getLang() === 'bn';
  const card = h('div', { class: 'card g-card' }, h('b', { class: 'g-title', text: bn ? '🔐 লিংক হারিয়ে যাবে না — Google দিয়ে সেভ করো' : '🔐 Don’t lose your link — save it with Google' }),
    h('p', { class: 'small muted', text: bn ? 'অন্য browser, installed app বা নতুন phone-এ Google দিয়ে চালিয়ে গেলেই একই লিংক আর inbox।' : 'Continue with Google in another browser, the installed app or a new phone: the same link and inbox.' }),
    googleRow(where, () => card.remove()));
  return card;
}
/** 💌 the account inbox key: made on this device if it has none, and its PUBLIC key added to the account (once per
 *  session) so senders can seal messages for it. A device without the account key never blocks: it adds its own. */
let inboxReg = null;
function registerInbox(force = false) {
  if (!config || !secureOk() || !E2E.supported()) return Promise.resolve(null);
  if (!inboxReg || force) inboxReg = (async () => {
    const k = await E2E.inboxKey(), r = await amsgApi('/api/amsg/key', { pub: k.pub });
    if (!r || !r.ok) { inboxReg = null; return null; }
    return r.keys || [];
  })().catch(() => { inboxReg = null; return null; });
  return inboxReg;
}
/** "💌 Leave a message": a box (300 characters). The filters run HERE (the message is end-to-end encrypted: the server
 *  can't read it) — a warning before sending; then it's sealed for the link owner's inbox key(s) and sent. */
function composeBox(link, { offline = false, onSent } = {}) {
  const S2 = L(), ta = h('textarea', { class: 'am-ta', maxlength: '300', rows: '4', placeholder: S2.ph, 'aria-label': S2.leaveTitle });
  const count = h('span', { class: 'small muted am-count', text: S2.left(300) }), note = h('p', { class: 'small am-note', hidden: true, role: 'alert' });
  const lock = h('p', { class: 'small am-e2e', hidden: true });
  const btn = h('button', { type: 'button', class: 'btn btn-primary am-send', text: S2.send });
  let toP = null;
  const keysFor = () => (toP = toP || amsgApi('/api/amsg/to', { link }).then((r) => r || { ok: false, error: 'conn' }));
  keysFor().then((r) => { if (!r.ok) return; lock.hidden = false; const on = !!(r.keys && r.keys.length && E2E.supported()); lock.classList.toggle('on', on); lock.textContent = on ? S2.e2eSend : S2.e2eLegacy; });
  ta.addEventListener('input', () => { count.textContent = S2.left(300 - [...ta.value].length); note.hidden = true; });
  const warn = (why) => { note.hidden = false; note.replaceChildren(h('b', { text: '⚠️ ' + S2.warnSend }), h('span', { text: ' — ' + why + ' ' }), h('span', { class: 'muted', text: S2.warnBody })); };
  btn.onclick = async () => {
    const text = ta.value.trim(); if (!text) { note.hidden = false; note.textContent = S2['err.empty']; return; }
    if (contactMatch(text)) return warn(S2.contact);   // checked on this device (the server can't read an encrypted message)
    if (abuseReason(text)) return warn(S2.abuse);
    // a link message never fails on the human check: try it (silent), but the message goes either way (limits apply to every message)
    if (config.turnstile) await ensureHuman(false, { quiet: true }).catch(() => false);
    btn.disabled = true;
    let r;
    try {
      const to = await keysFor();
      if (to.ok && to.keys && to.keys.length && E2E.supported()) r = await amsgApi('/api/amsg/send', { link, e: await E2E.amsgSeal(to.keys, { text }) });   // 🔒 sealed here
      else if (to.ok) r = await amsgApi('/api/amsg/send', { link, text });   // the owner has no inbox key yet (their app wasn't opened since): the old way, filtered on the server too
      else r = to;
    } catch (_) { r = null; }
    btn.disabled = false;
    if (r && r.ok) {
      ga('stranger_amsg_sent', { offline: offline ? 'yes' : 'no', e2e: to2(r) });
      const sh = selfHarm(text);
      box.parentElement?.querySelectorAll(':scope > .own-card').forEach((x) => x.remove()); box.replaceChildren(ownCard('sent', true));   // one card: "sent" replaces the plain one
      if (sh) box.prepend(h('p', { class: 'small am-help', text: '💚 ' + S2.selfharm }));
      if (onSent) onSent(); return;
    }
    const e = r && r.error;
    note.hidden = false; note.textContent = S2['err.' + e] || (['link', 'email', 'phone', 'handle'].includes(e) ? S2.contact : e === 'language' ? S2.abuse : t('connError'));
  };
  const to2 = () => (lock.classList.contains('on') ? 'yes' : 'no');
  const box = h('div', { class: 'am-compose' }, h('h3', { text: offline ? S2.offline : S2.leaveTitle }), ta, h('div', { class: 'am-row' }, count, btn), note, lock, h('p', { class: 'small muted am-keep', text: S2.keep }));
  knockCss();
  return box;
}
function leaveMessage(link) { return modal((box, close) => box.append(composeBox(link), h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))), 'sheet'); }
// ══════════ the growth loop: "নিজের লিংক বানাও" after a message is sent, after a link chat, or when the owner can't answer ══════════
function ownCard(from, done = false) {
  const S2 = L();
  return h('div', { class: 'own-card' }, h('p', { class: 'oc-done', text: done ? S2.sentDone : S2.ownTitle2 }), h('p', { text: S2.ownHint }),
    h('button', { type: 'button', class: 'btn btn-own', text: S2.ownBtn, onclick: () => makeOwnLink(from) }),
    // 📲 after a message is sent: the install prompt again (in Facebook / Instagram / Messenger it opens the "open in Chrome / Safari" help)
    done && installState() !== 'installed' ? h('button', { type: 'button', class: 'btn btn-ghost oc-install', 'data-install': '', style: 'margin-top:8px;width:100%', text: getLang() === 'bn' ? '📲 Guess Me অ্যাপ ইনস্টল করো' : '📲 Install the Guess Me app', onclick: () => installApp('after_send') }) : null);
}
/** one tap: the visitor's own link at once (no sign-up) → Me → link, the notification sheet, then Share to story / Copy for bio */
async function makeOwnLink(from = 'link', { here = false } = {}) {
  document.querySelectorAll('.modal-bg').forEach((x) => x.remove()); clearNav();
  // Facebook / Instagram / Messenger: the link is made in Chrome / Safari instead (where it will be kept and used)
  if (!here && isInApp() && !(settings.get('anonLink') && MASK && MASK.code)) { if ((await realBrowserSheet(from)) !== 'here') return; }
  VISITOR = null;   // from here on: their own account
  if (current) { try { current.end(); } catch (_) {} current = null; }
  ga('stranger_own_link', { from }); amsgApi('/api/link/own', { from });   // counted: own links made from someone else's link
  if (!MASK || !MASK.code) await ensureMask();
  settings.set('anonLink', true);
  registerInbox();
  const fs = ensureFriendSocket(); if (fs) fs.send({ t: 'settings', link: true });
  else ensureHuman().then((ok) => { if (ok) ensureFriendSocket(); });   // (its first frame carries the setting)
  const box = from === 'home' && view === 'chat' && document.querySelector('#view .gm-card.gm-box');   // (#view: the landing page has its own box)
  if (box) { const nb = guessMeBox('home'); box.replaceWith(nb); nb.classList.add('flash'); }   // the box switches at once, no reload
  else {
    await go('link', { force: true });
    const card = document.querySelector('#view .gm-card.gm-hero'); if (card) { card.scrollIntoView({ block: 'start' }); card.classList.add('flash'); }
  }
  await notifAsk('made', { force: true });   // right after "Make my own link": the reason, a big button
  await googleSaveSheet('made', { made: true });   // (only when "Continue with Google" is on; Skip is always there)
  await linkReadySheet();
}
/** Me → 💌 Messages: the inbox (newest first), each a poster card with Reply / Share to story / Delete / Report / Block */
function openInbox() { return go('link', { tab: 'msg' }); }
/** which inbox tab opens first: requests waiting → রিকোয়েস্ট; unread chats → চ্যাট; unread messages → মেসেজ; else চ্যাট */
const inboxTab = () => (knockReqs().length ? 'req' : lcUnread() ? 'chat' : state.amsgUnread ? 'msg' : 'chat');
/** 💌 the messages left at my link, into a box (the মেসেজ tab). Each is opened HERE (end-to-end encrypted); flagged words
 *  are hidden on this device; one this device has no key for says so (never blocks the rest). */
async function amsgListInto(list) {
  const S2 = L();
  knockCss();
  list.replaceChildren(h('div', { class: 'spinner' }));
  await registerInbox();
  let r = await amsgApi('/api/amsg/list', {});
  if (!r || !r.ok) { await new Promise((ok) => setTimeout(ok, 900)); r = await amsgApi('/api/amsg/list', {}); }   // one retry (a dropped request)
  list.textContent = '';
  if (!r || !r.ok) return list.append(h('p', { class: 'muted', text: t('connError') }));
  if (!r.messages.length) return list.append(h('p', { class: 'muted am-empty', text: S2.empty }));
  const pubs = (r.keys || []).map((k) => k.pub);
  let lockedNote = null;
  for (const m0 of r.messages) {
    const m = { ...m0 };
    if (m.e) { const b = await E2E.amsgOpen(m.e).catch(() => null); if (b) m.text = b.text; else m.locked = true; }
    else if (m.text && pubs.length && E2E.supported()) {   // an old plain-text message: encrypted here, and the server's copy replaced by the ciphertext
      E2E.amsgSeal(pubs, { text: m.text }).then((e) => amsgApi('/api/amsg/act', { id: m.id, action: 'seal', e })).catch(() => {});
    }
    const item = h('div', { class: 'am-item' + (m.locked ? ' am-locked' : '') });
    const act = async (action, ok, extra = {}) => { const x = await amsgApi('/api/amsg/act', { id: m.id, action, ...extra }); if (x && x.ok) { item.remove(); state.amsgUnread = x.unread || 0; refreshBadges(); toast(ok); } else toast(t('connError')); };
    if (m.locked) {
      if (!lockedNote) { lockedNote = h('p', { class: 'small muted am-locked-note', text: S2.lockedOld }); list.prepend(lockedNote); }
      item.append(h('div', { class: 'am-card am-card-locked' }, h('p', { class: 'am-text', text: S2.locked }), h('small', { class: 'muted', text: whenOf(m.at) })),
        h('div', { class: 'am-acts' }, h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: S2.del, onclick: async () => { if (await confirmBox(S2.delAsk, '', S2.del, t('cancel'))) act('delete', S2.deleted); } })));
      list.append(item); continue;
    }
    const masked = maskAbuse(m.text || ''), shown = { ...m, text: masked.text };
    let card = amsgCard(h, shown, getLang()), open = false;
    const toggle = masked.hidden ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm am-show', text: S2.showWords, onclick: () => { open = !open; const c2 = amsgCard(h, open ? m : shown, getLang()); card.replaceWith(c2); card = c2; toggle.textContent = open ? S2.hideWords : S2.showWords; } }) : null;
    item.append(...[card,
      masked.hidden ? h('p', { class: 'small muted am-hidden' }, h('span', { text: S2.hiddenWords + ' ' }), toggle) : null,
      selfHarm(m.text) || m.selfharm ? h('p', { class: 'small am-help', text: '💚 ' + S2.selfharm }) : null,
      h('div', { class: 'am-acts' },
        m.reply ? h('button', { type: 'button', class: 'btn btn-primary btn-sm', text: S2.reply, onclick: () => { ga('stranger_amsg_reply'); document.querySelector('.modal-bg')?.remove(); clearNav(); knockOn('', '', m.id); } }) : null,
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: S2.story, onclick: () => amsgStorySheet(open || !masked.hidden ? m : shown) }),
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: S2.del, onclick: async () => { if (await confirmBox(S2.delAsk, '', S2.del, t('cancel'))) act('delete', S2.deleted); } }),
        // Report: the ONE time the server sees a message — this one's text, sent by this device, after saying so
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm danger', text: S2.report, onclick: async () => { if (await confirmBox(S2.repTitle, S2.repBody, S2.repYes, S2.repNo)) act('report', S2.reported, { text: m.text }); } }),
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm danger', text: S2.block, onclick: async () => { if (await confirmBox(S2.block, S2.blockAsk, S2.block, t('cancel'))) act('block', S2.blocked); } }))].filter(Boolean));
    list.append(item);
  }
  if (r.unread) { amsgApi('/api/amsg/act', { action: 'read_all' }); state.amsgUnread = 0; refreshBadges(); }
}
// ══════════ 🔗 the লিংক tab: my link + the বেনামি ইনবক্স (চ্যাট · মেসেজ · রিকোয়েস্ট) ══════════
function lcRow(c) {
  const X = LCX(), name = lcPeerName(c.peer, getLang()), nk = Nicks.nickOf(Nicks.keyLc(c.id));
  return h('div', { class: 'lc-row-wrap', 'data-lc': c.id }, chatRow({ av: avatar({ emoji: c.peer.emoji, hue: c.peer.hue }, 46), name: nk || '👀 ' + name, orig: nk ? name : '',
    preview: c.role === 'o' ? X.ownerNote : X.visitorNote, at: c.last, badge: Number(c.unread) || 0, onclick: () => openLinkChat(c.id, { from: 'link' }) }));
}
function linkView(opts = {}) {
  const v = viewEl(), X = LCX();
  let tab = opts.tab || inboxTab();
  const body = h('div', { class: 'lci-body' });
  const share = () => (settings.get('anonLink') ? gmOn('link_tab').story() : makeOwnLink('link_tab'));
  const tabs = segTabs({ items: [['chat', X.tChat], ['msg', X.tMsg], ['req', X.tReq]], sel: tab, label: X.inbox, onPick: (k) => { tab = k; draw(); } });
  const draw = () => {
    tabs.select(tab);
    body.replaceChildren();
    body.classList.remove('gm-in'); void body.offsetWidth; body.classList.add('gm-in');
    if (tab === 'chat') {
      const l = state.lconvs || [];
      body.append(l.length ? h('div', { class: 'list chat-list lc-list' }, ...l.map(lcRow)) : emptyState(getLang(), 'chat', share));
    } else if (tab === 'msg') {
      const box = h('div', { class: 'am-list' }); body.append(box); amsgListInto(box);
    } else {
      const reqs = knockReqs(), S2 = L(); knockCss();
      const missed = notices.list().filter((n) => n.kind === 'knock_missed' && Date.now() - n.at < 7 * 86400000).slice(0, 20);   // the last week's missed requests
      if (!reqs.length && !missed.length) body.append(emptyState(getLang(), 'req', share));
      for (const n of reqs) {
        const d = n.data || {};
        body.append(h('div', { class: 'item lc-req', 'data-knock': d.id }, avatar(d, 40),
          h('span', { class: 'grow' }, h('b', { text: d.src === 'confess' ? X.reqConfess : d.src === 'reply' ? X.reqReply : X.reqLine }), h('small', { class: 'muted when', text: whenOf(n.at) }),
            d.away && d.push ? h('small', { class: 'lc-req-away', text: S2.reqAway }) : null),
          h('button', { type: 'button', class: 'btn btn-primary btn-sm lc-acc', text: X.accept, onclick: () => answerKnock(d.id) }),
          h('button', { type: 'button', class: 'btn btn-ghost btn-sm lc-dec', text: X.decline, onclick: () => { declineKnock(d.id); draw(); refreshBadges(); } })));
      }
      if (missed.length) {   // ⏰ they left before an answer (no notifications to tell them): shown, never an empty chat
        body.append(h('h3', { class: 'lc-missed-h small muted', text: S2.reqMissedH }));
        for (const n of missed) body.append(h('div', { class: 'item lc-req lc-missed' },
          h('span', { class: 'grow' }, h('b', { text: S2.reqMissed }), h('small', { class: 'muted when', text: whenOf(n.at) }))));
        if (missed.some((n) => !n.read)) { const l = notices.list(); for (const n of l) if (n.kind === 'knock_missed') n.read = true; notices.save(l); }   // seen here
      }
    }
    refreshBadges();
  };
  state.onLinkChange = () => { if (view === 'link' && body.isConnected) { if (tab !== 'msg') draw(); else refreshBadges(); } };
  const has = !!settings.get('anonLink');
  const hero = gmCard({ lang: getLang(), variant: 'hero', has, link: myLinkShown(), badge: inboxBadge(), also: SITE_MODE !== 'gm', on: gmOn('link_tab') });
  const inboxSec = h('section', { class: 'lci', 'aria-label': X.inbox }, h('h2', { class: 'home-h lci-h' }, X.inbox, ' ', h('span', { class: 'inbox-badge tab-badge', hidden: true })), tabs, body);
  // the installed Guess Me app opens on the inbox once there is a link (inbox first, the link card under it);
  // new users — and every browser tab — keep ✨ Make my link / the link card at the top
  const pwaInbox = SITE_MODE === 'gm' && has && standalone();
  v.append(topBar('👀 ' + GM.name), h('div', { class: 'view-pad link-view gm-view' + (pwaInbox ? ' pwa-inbox' : '') },
    ...(pwaInbox ? [notifPanel(), inboxSec, hero] : [!has && standalone() ? moveOfferCard() : null, hero, has ? notifPanel() : null, has && googleOn() && LS.get('gm_google_saved') !== '1' ? googleCard('link_tab') : null, howItWorks(getLang(), { open: !has }), inboxSec])));
  draw();
}
/** a progress bar + a line of text (the move, the backup) */
function progressBox() {
  const bar = h('i'), txt = h('span', { class: 'small muted mv-st' });
  const el = h('div', { class: 'mv-prog', hidden: true }, h('div', { class: 'mv-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' }, bar), txt);
  return { el, set(frac, text) { el.hidden = false; const p = Math.max(0, Math.min(100, Math.round(frac * 100))); bar.style.width = p + '%'; el.firstChild.setAttribute('aria-valuenow', String(p)); if (text != null) txt.textContent = text; }, hide() { el.hidden = true; } };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** one call, tried a few times (a phone on a weak network) */
async function apiRetry(path, body, ok = (r) => r && r.ok, tries = 4) {
  let r = null;
  for (let i = 0; i < tries; i++) { r = await amsgApi(path, body); if (ok(r) || (r && /^(bad|bad_code|taken|too_big)$/.test(r.error))) return r; await sleep(800 * 2 ** i); }
  return r;
}
/** the friend socket tells the server this device's (new) identity key */
function resendFriendSettings() { const s = state.friendSock; if (s && s.sendSettings) s.sendSettings(); }
/** Everything for this account, encrypted on this phone, up to the relay in chunks (resumable). → the code */
async function moveUpload(prog, bn, code0) {
  const code = code0 || newMoveCode(), { lookup, key } = await Vault.moveKeys(code);
  prog.set(0.03, bn ? 'চাবিগুলো তৈরি হচ্ছে…' : 'Preparing your keys…');
  if (!code0) {
    const up = await E2E.upgradeKeys((lc, pk) => amsgApi('/api/lchat/rekey', { id: lc, pk }));
    if (up.identity) resendFriendSettings();
  }
  prog.set(0.08, bn ? 'চ্যাট আর মেসেজ গোছানো হচ্ছে…' : 'Packing your chats…');
  const chunks = await Vault.sealChunks(await Vault.collect(), key);
  const st = code0 ? await amsgApi('/api/id/move/status', { lookup }) : null, have = new Set((st && st.ok && st.have) || []);
  for (let i = 0; i < chunks.length; i++) {
    if (!have.has(i)) { const r = await apiRetry('/api/id/move/put', { lookup, idx: i, total: chunks.length, data: chunks[i] }); if (!r || !r.ok) { const e = new Error((r && r.error) || 'net'); e.code = code; throw e; } }
    prog.set(0.1 + 0.9 * (i + 1) / chunks.length, (bn ? 'আপলোড হচ্ছে (এনক্রিপ্টেড)… ' : 'Uploading (encrypted)… ') + (i + 1) + '/' + chunks.length);
  }
  return code;
}
/** Me → 📲 the same account in another app or phone — EVERYTHING moves: account, name, link, keys, chats.
 *  A one-time code (+ QR) here, "Use code" there. iPhone Home Screen apps keep their own storage: this is how they get it. */
function moveCard() {
  const bn = getLang() === 'bn';
  const out = h('div', { class: 'mv-out', hidden: true }), prog = progressBox();
  const show = (code) => {
    const m = qrMatrix(location.origin + '/app#move=' + code, 'M'), n = m.length;
    let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) d += 'M' + x + ' ' + y + 'h1v1h-1z';
    const qr = h('span', { class: 'mv-qr', svg: '<svg viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" width="148" height="148" aria-hidden="true" shape-rendering="crispEdges"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>' });
    out.hidden = false; prog.hide();
    out.replaceChildren(h('div', { class: 'mv-code', text: code.slice(0, 4) + ' ' + code.slice(4) }), qr,
      h('p', { class: 'small muted', text: bn ? '১০ মিনিট চলবে, একবারই। নাম, লিংক, ইনবক্স, চাবি আর সব চ্যাট নতুন app-এ যাবে — end-to-end encrypted, আমাদের সার্ভার পড়তে পারে না। কাউকে দেখাবে না।' : 'Works once, for 10 minutes. Name, link, inbox, keys and every chat go to the new app — end-to-end encrypted, our server can’t read it. Don’t show it to anyone.' }));
  };
  const startBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-sm mv-start', text: bn ? '🔑 কোড বানাও' : '🔑 Get a code', onclick: () => run() });
  async function run(code0) {
    startBtn.disabled = true; out.hidden = true;
    try { show(await moveUpload(prog, bn, code0)); }
    catch (e) {
      prog.set(0, e && e.message === 'too_big' ? (bn ? 'চ্যাট অনেক বড় — আগে “চ্যাট এক্সপোর্ট” দিয়ে ব্যাকআপ নাও' : 'Too much to move at once — use Export with a password instead') : (bn ? 'নেটওয়ার্ক সমস্যা — আবার চেষ্টা করো' : 'Network problem — try again'));
      if (e && e.code) { out.hidden = false; out.replaceChildren(h('button', { type: 'button', class: 'btn btn-primary btn-sm mv-resume', text: bn ? '↻ যেখানে থেমেছিল সেখান থেকে' : '↻ Resume', onclick: () => run(e.code) })); }
    }
    startBtn.disabled = false;
  }
  return h('div', { class: 'card mv-card' },
    h('b', { text: '📲 ' + (bn ? 'অন্য app বা ফোনে একই account' : 'The same account in another app or phone') }),
    h('p', { class: 'small muted', text: bn ? 'iPhone-এ Home Screen app-এর storage আলাদা। এখানে কোড বানাও, ওখানে লেখো (বা QR scan করো) — একই নাম, লিংক, ইনবক্স আর পুরনো সব চ্যাট।' : 'On iPhone the Home Screen app keeps its own storage. Get a code here, type it there (or scan the QR) — same name, link, inbox and all your old chats.' }),
    h('div', { class: 'row' }, startBtn), prog.el, out,
    moveCodeEntry());
}
/** "I have a code": the input + Use code (Me, and the installed app's first screen) */
function moveCodeEntry() {
  const bn = getLang() === 'bn';
  const inp = h('input', { type: 'text', class: 'mv-in', placeholder: 'ABCD EFGH', maxlength: '12', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': bn ? 'কোড' : 'Code' });
  const useBtn = h('button', { type: 'button', class: 'btn btn-primary btn-sm mv-use', text: bn ? 'কোড দিয়ে আনো' : 'Use code', onclick: () => claimMove(inp.value) });
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') claimMove(inp.value); });
  return h('div', { class: 'row mv-have' }, inp, useBtn);
}
/** the installed app's first screen (no link yet): bring everything from the browser instead of a second link */
function moveOfferCard() {
  const bn = getLang() === 'bn';
  if (googleOn()) return h('div', { class: 'card mv-card mv-offer g-offer' },   // the installed app, first open: Google first, the code as the fallback
    h('b', { text: bn ? '👋 আগে লিংক বানিয়েছো? Google দিয়ে চালিয়ে যাও' : '👋 Made a link before? Continue with Google' }),
    h('p', { class: 'small muted', text: bn ? 'Browser-এ Google দিয়ে সেভ করে থাকলে একই লিংক, inbox আর chat এখানে চলে আসবে।' : 'If you saved it with Google in the browser, the same link, inbox and chats come here.' }),
    googleRow('pwa_first'),
    h('details', { class: 'g-code' }, h('summary', { class: 'small', text: bn ? 'Google দিয়ে সেভ করোনি? কোড দিয়ে আনো' : 'Didn’t save with Google? Use a code' }),
      h('p', { class: 'small muted', text: bn ? 'Browser-এ Guess Me খোলো → Me → “অন্য app বা ফোনে একই account” → কোড বানাও। তারপর এখানে লেখো।' : 'In the browser open Guess Me → Me → “The same account in another app or phone” → make a code. Then enter it here.' }),
      moveCodeEntry()));
  return h('div', { class: 'card mv-card mv-offer' },
    h('b', { text: bn ? '📲 Browser-এ আগে link বানিয়েছ? কোড দিয়ে সব নিয়ে আসো' : '📲 Made your link in the browser? Bring everything with a code' }),
    h('p', { class: 'small muted', text: bn ? 'Browser-এ Guess Me খোলো → Me → “অন্য app বা ফোনে একই account” → কোড বানাও। তারপর এখানে লেখো।' : 'In the browser open Guess Me → Me → “The same account in another app or phone” → Get a code. Then type it here.' }),
    moveCodeEntry());
}
let claiming = false;
/** one person, two links in use: keep one — the other's 💌 messages move into it, its address keeps working. → 'this' | 'other' */
function keepWhichSheet(here, other) {
  const bn = getLang() === 'bn'; knockCss();
  return modal((box, close) => box.append(h('h3', { text: bn ? 'তোমার দুটো লিংক আছে — কোনটা রাখবে?' : 'You have two links — which one do you keep?' }),
    h('p', { class: 'small muted', text: bn ? 'অন্যটার message এটাতে চলে আসবে। পুরনো লিংকে কেউ এলে এটাতেই পৌঁছাবে। কিছু মুছবে না।' : 'The other one’s messages move into it. Anyone opening the old link reaches this one. Nothing is deleted.' }),
    h('div', { class: 'g-choose' },
      h('button', { type: 'button', class: 'btn btn-primary keep-other', text: (bn ? 'যে লিংকটা আনছো' : 'The link you’re bringing') + ' · 💌 ' + bnNum((other && other.amsg) || 0), onclick: () => close('other') }),
      h('button', { type: 'button', class: 'btn btn-ghost keep-this', text: (bn ? 'এখানকার লিংক' : 'The link here') + ' · 💌 ' + bnNum((here && here.amsg) || 0), onclick: () => close('this') }))), 'sheet g-sheet').then((v) => v || 'other');
}
/** bring everything here with a move code: download (resumable), open on this phone, merge, switch, reload */
async function claimMove(raw, resume = null) {
  const bn = getLang() === 'bn', code = cleanMoveCode(raw);
  if (!okMoveCode(code)) return toast(bn ? 'কোডটা ঠিক নেই — ৮ অক্ষর' : 'That code isn’t right — 8 characters');
  if (claiming) return; claiming = true;
  const prog = progressBox(); let close = () => {};
  modal((box, c) => { close = c; box.classList.add('mv-modal'); box.append(h('h3', { text: '📲 ' + (bn ? 'তোমার account আসছে…' : 'Bringing your account…') }), prog.el); });
  const fail = (msg) => { claiming = false; close(); toast(msg, 5000); };
  try {
    prog.set(0.02, bn ? 'কোড যাচাই হচ্ছে…' : 'Checking the code…');
    const { lookup, key } = await Vault.moveKeys(code);
    let claim = resume && resume.lookup === lookup ? resume.claim : '';
    let r = null; const t0 = Date.now();
    for (;;) {   // the old app may still be uploading: wait for it
      r = await apiRetry('/api/id/move/get', { lookup, idx: 0, ...(claim ? { claim } : {}) }, (x) => x && (x.ok || x.error === 'not_ready' || x.error === 'bad_code'));
      if (r && r.ok) break;
      if (r && r.error === 'not_ready' && Date.now() - t0 < 180000) { prog.set(0.05 + 0.25 * (r.have || 0) / (r.total || 1), bn ? 'অন্য app থেকে আপলোড শেষ হওয়ার অপেক্ষা…' : 'Waiting for the other app to finish uploading…'); await sleep(1500); continue; }
      return fail(r && r.error === 'bad_code' ? (bn ? 'কোডটা কাজ করেনি — নতুন কোড বানাও' : 'That code didn’t work — get a new one') : (bn ? 'নেটওয়ার্ক সমস্যা — আবার চেষ্টা করো' : 'Network problem — try again'));
    }
    claim = r.claim; LS.set('stranger_mv_pending', { code, lookup, claim, at: Date.now() });   // (closed or offline mid-way: the next open resumes)
    const chunks = [r.data];
    for (let i = 1; i < r.total; i++) {
      const x = await apiRetry('/api/id/move/get', { lookup, idx: i, claim });
      if (!x || !x.ok) return fail(bn ? 'ডাউনলোড থেমে গেছে — app আবার খুললে বাকিটা আসবে' : 'Download stopped — reopen the app to finish');
      chunks.push(x.data); prog.set(0.3 + 0.6 * (i + 1) / r.total, (bn ? 'ডাউনলোড হচ্ছে… ' : 'Downloading… ') + (i + 1) + '/' + r.total);
    }
    prog.set(0.92, bn ? 'এই ফোনে খোলা হচ্ছে…' : 'Opening on this phone…');
    const bundle = await Vault.openChunks(chunks, key);
    let keep = bundle.device;
    if (bundle.device !== DEVICE) {   // (a link already used here is never lost) — two links in use: the person chooses
      const c = await amsgApi('/api/id/merge', { other: bundle.device, check: true });
      let pick = null;
      if (c && c.ok && c.both) { close(); pick = await keepWhichSheet(c.here, c.other); modal((box, c2) => { close = c2; box.classList.add('mv-modal'); box.append(h('h3', { text: '📲 ' + (bn ? 'তোমার account আসছে…' : 'Bringing your account…') }), prog.el); }); }
      const m = await amsgApi('/api/id/merge', { other: bundle.device, ...(pick ? { keep: pick } : {}) }); if (m && m.ok && m.keep) keep = m.keep;
    }
    await Vault.apply(bundle, keep);
    await amsgApi('/api/id/move/done', { lookup, claim });   // the encrypted copy is deleted from the relay
    LS.del('stranger_mv_pending');
    prog.set(1, bn ? 'সব এসে গেছে ✅' : 'Everything is here ✅');
    toast(bn ? 'Account, লিংক আর চ্যাট এসে গেছে ✅' : 'Your account, link and chats are here ✅');
    setTimeout(() => location.replace(location.pathname), 800);
  } catch (_) { fail(bn ? 'কোডটা কাজ করেনি — নতুন কোড বানাও' : 'That code didn’t work — get a new one'); }
}
/** Me → 💾 where Guess Me chats live (Part 5D): on this phone; Export / Import a backup; the 7-day name note */
/** a password for the backup file (repeat: when making one) → the password, or null */
/** ✏️ নাম দাও / Rename: my private nickname for this chat — edit, or remove (back to the anonymous name) */
function renameSheet(key, plain) {
  const bn = getLang() === 'bn';
  return modal((box, close) => {
    const cur = Nicks.nickOf(key);
    const inp = h('input', { type: 'text', class: 'nick-in', value: cur, maxlength: '64', enterkeyhint: 'done', autocomplete: 'off', 'aria-label': bn ? 'নাম' : 'Name', placeholder: bn ? 'যেমন: Rafi 😄' : 'e.g. Rafi 😄' });
    const count = h('small', { class: 'muted nick-count' }), err = h('p', { class: 'small gm-warn', hidden: true });
    const upd = () => { const n = [...inp.value.trim()].length; count.textContent = n + '/' + NICK.max; count.classList.toggle('over', n > NICK.max); };
    const fail = (m) => { err.hidden = false; err.textContent = m; };
    const ok = h('button', { type: 'button', class: 'btn btn-primary nick-ok', text: bn ? 'সেভ' : 'Save' });
    const save = async (val) => {
      const n = cleanNickname(val);
      if (n === null) return fail(bn ? 'সর্বোচ্চ ' + NICK.max + ' অক্ষর' : 'Up to ' + NICK.max + ' characters');
      if (n && abuseReason(n)) return fail(bn ? 'এই নামটা দেওয়া যাবে না — অন্য কিছু লেখো' : 'That name isn’t allowed — try another');
      ok.disabled = true; const r = await Nicks.setNick(amsgApi, key, n); ok.disabled = false;
      if (!r.ok) return fail(r.error === 'abuse' ? (bn ? 'এই নামটা দেওয়া যাবে না — অন্য কিছু লেখো' : 'That name isn’t allowed — try another') : r.error === 'full' ? (bn ? 'অনেক নাম হয়ে গেছে — কয়েকটা মুছে দাও' : 'Too many names saved — remove a few') : t('connError'));
      toast(n ? (bn ? '✏️ নাম সেভ হয়েছে — শুধু তুমি দেখবে' : '✏️ Saved — only you see it') : (bn ? 'বেনামি নামে ফিরে গেছে' : 'Back to the anonymous name'));
      close(true);
    };
    ok.onclick = () => save(inp.value);
    inp.addEventListener('input', upd); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(inp.value); });
    box.append(h('h3', { text: '✏️ ' + (bn ? 'নাম দাও' : 'Rename') }),
      h('p', { class: 'small muted', text: bn ? 'শুধু তুমি দেখবে — ও কখনো জানবে না, ওর বেনামি নামও বদলাবে না।' : 'Only you see it — they’re never told, and their anonymous name doesn’t change.' }),
      h('p', { class: 'small nick-was', text: (bn ? 'বেনামি নাম: ' : 'Anonymous name: ') + plain }),
      inp, count, err,
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-ghost', text: t('cancel'), onclick: () => close(null) }),
        cur ? h('button', { type: 'button', class: 'btn btn-ghost nick-remove', text: bn ? 'নাম মুছে দাও' : 'Remove name', onclick: () => save('') }) : null, ok));
    upd(); setTimeout(() => { inp.focus(); inp.select(); }, 50);
  });
}
function passwordBox(bn, repeat) {
  return modal((box, close) => {
    const a = h('input', { type: 'password', class: 'pw-in', autocomplete: 'new-password', 'aria-label': bn ? 'পাসওয়ার্ড' : 'Password', placeholder: bn ? 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'Password (6+ characters)' });
    const b = repeat ? h('input', { type: 'password', class: 'pw-in pw-again', autocomplete: 'new-password', 'aria-label': bn ? 'আবার লেখো' : 'Repeat', placeholder: bn ? 'আবার লেখো' : 'Repeat it' }) : null;
    const err = h('p', { class: 'small gm-warn', hidden: true });
    const go = () => {
      if (a.value.length < 6) { err.hidden = false; err.textContent = bn ? 'কমপক্ষে ৬ অক্ষর' : 'At least 6 characters'; return; }
      if (b && b.value !== a.value) { err.hidden = false; err.textContent = bn ? 'দুটো মিলছে না' : 'They don’t match'; return; }
      close(a.value);
    };
    for (const x of [a, b]) if (x) x.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    box.append(h('h3', { text: '🔐 ' + (repeat ? (bn ? 'ব্যাকআপের পাসওয়ার্ড' : 'Backup password') : (bn ? 'ব্যাকআপের পাসওয়ার্ড দাও' : 'Enter the backup password')) }),
      h('p', { class: 'small muted', text: repeat ? (bn ? 'ফাইলে তোমার account, চাবি আর সব চ্যাট থাকবে — এই পাসওয়ার্ড দিয়ে এনক্রিপ্ট করা। পাসওয়ার্ড ভুললে ফাইল খোলা যাবে না।' : 'The file holds your account, keys and every chat — encrypted with this password. Forget it and the file can’t be opened.') : (bn ? 'যে পাসওয়ার্ড দিয়ে ব্যাকআপ বানিয়েছিলে' : 'The password you made the backup with') }),
      a, b, err, h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-ghost', text: t('cancel'), onclick: () => close(null) }), h('button', { type: 'button', class: 'btn btn-primary pw-ok', text: 'OK', onclick: go })));
    setTimeout(() => a.focus(), 50);
  });
}
function gmStorageCard() {
  const bn = getLang() === 'bn';
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    let j = null; try { j = JSON.parse(await f.text()); } catch (_) { return toast(bn ? 'ফাইলটা ঠিক নেই' : 'That file isn’t a Guess Me backup'); }
    if (Vault.isBackup(j)) {   // the password backup: account, keys, every chat — readable again after the restore
      for (let tries = 0; tries < 3; tries++) {
        const pw = await passwordBox(bn, false); if (pw == null) return;
        let b; try { b = await Vault.openBackup(j, pw); } catch (_) { toast(bn ? 'পাসওয়ার্ড ভুল' : 'Wrong password'); continue; }
        let keep = b.device;
        if (b.device !== DEVICE) { const m = await amsgApi('/api/id/merge', { other: b.device }); if (m && m.ok && m.keep) keep = m.keep; }
        await Vault.apply(b, keep);
        toast(bn ? 'ব্যাকআপ ফিরে এসেছে ✅' : 'Backup restored ✅');
        return setTimeout(() => location.replace(location.pathname), 800);
      }
      return;
    }
    try { const r = await lcImport(JSON.stringify(j)); toast((bn ? 'ইমপোর্ট হয়েছে: ' : 'Imported: ') + r.n + (bn ? 'টা চ্যাট' : ' chats')); } catch (_) { toast(bn ? 'ফাইলটা ঠিক নেই' : 'That file isn’t a Guess Me backup'); }
  } });
  return h('div', { class: 'card gm-store' },
    h('b', { text: '💾 ' + (bn ? 'চ্যাট এই ফোনেই সেভ থাকে' : 'Chats are saved on this phone only') }),
    h('p', { class: 'small muted', text: bn ? 'Guess Me চ্যাট তোমার ফোনে থাকে; সার্ভার encrypted কপি শুধু পৌঁছে দেওয়া পর্যন্ত রাখে (সর্বোচ্চ ৪ দিন)। 💌 মেসেজ সার্ভারে লক করা অবস্থায় ৩০ দিন থাকে — খুলতে পারে শুধু তোমার অ্যাপ।' : 'Guess Me chats live on your phone; the server keeps an encrypted copy only until it’s delivered (max 4 days). 💌 Messages wait on the server locked for 30 days — only your app can open them.' }),
    h('p', { class: 'small gm-warn', text: bn ? '⚠️ ব্রাউজারের ডেটা মুছলে এই ফোনের পুরনো চ্যাট হারাবে — পাসওয়ার্ড দিয়ে ব্যাকআপ রাখো (চাবিসহ, তাই ফেরত আনলে পুরনো চ্যাট আবার পড়া যায়)।' : '⚠️ Clearing browser data loses the old chats on this phone — keep a password backup (keys included, so restored chats are readable).' }),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm gm-export', text: bn ? '⬇ ব্যাকআপ (পাসওয়ার্ড)' : '⬇ Backup (password)', onclick: async () => {
        const pw = await passwordBox(bn, true); if (pw == null) return;
        const up = await E2E.upgradeKeys((lc, pk) => amsgApi('/api/lchat/rekey', { id: lc, pk })).catch(() => ({}));
        if (up && up.identity) resendFriendSettings();
        const blob = await Vault.backupFile(await Vault.collect(), pw), url = URL.createObjectURL(blob), a = h('a', { href: url, download: 'guessme-backup-' + new Date().toISOString().slice(0, 10) + '.json' });
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      } }),
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm gm-import', text: bn ? '⬆ ব্যাকআপ ফেরত আনো' : '⬆ Restore backup', onclick: () => file.click() }), file));
}
/** what the Guess Me buttons do — the same everywhere (the Chat-page box, the Guess Me tab, guessme.parafree.app) */
function gmOn(where) {
  return {
    copy: async () => { ga('share_click', { via: 'copy', where }); try { await navigator.clipboard.writeText(myLink()); toast(gmStr(getLang()).copied); } catch (_) { toast(myLink(), 5000); } },
    story: async () => { await notifFirst(); ga('share_click', { via: 'story_btn', where }); storySheet(); },
    bio: async () => { await notifFirst(); copyBio(where); },
    inbox: () => go('link', { tab: inboxTab() }),
    edit: () => go('settings').then(() => document.querySelector('.my-link')?.scrollIntoView({ block: 'start' })),
    make: () => makeOwnLink(where),
  };
}
/** 👀 the Guess Me box on the Chat page, under Start chatting (the old night-card spot): make the link / the link + 4 buttons */
function guessMeBox(where = 'home') {
  return gmCard({ lang: getLang(), variant: 'box', has: !!settings.get('anonLink'), link: myLinkShown(), badge: inboxBadge(), on: gmOn(where) });
}
/** the লিংক tab, once the link exists: the link + Share to story / Copy link / Copy for bio (the name and on/off live in Me) */
// the লিংক tab: a compact card so the inbox stays in view; the name is chosen / changed in Me (✏️ নাম বদলাও)
function linkMiniCard() {
  const X = LCX();
  return h('section', { class: 'card my-link lm-card' },
    h('div', { class: 'lm-top' }, h('b', { class: 'lm-t', text: '🔗 ' + (getLang() === 'bn' ? 'আমার বেনামি লিংক' : 'My anonymous link') }),
      h('button', { type: 'button', class: 'linkish lm-edit', text: getLang() === 'bn' ? '✏️ নাম বদলাও' : '✏️ Change name', onclick: () => go('settings').then(() => document.querySelector('.my-link')?.scrollIntoView({ block: 'start' })) })),
    h('div', { class: 'link-on' },
      h('button', { type: 'button', class: 'btn btn-primary share-link-btn', text: '📸 Share to story / status', onclick: async () => { await notifFirst(); storySheet(); } }),
      h('div', { class: 'ml-btns' },
        h('button', { type: 'button', class: 'btn btn-ghost link-chip', 'aria-label': t('copyLink'), onclick: async () => { await notifFirst(); ga('share_click', { via: 'copy', where: 'link_tab' }); copyText(myLink()); } },
          h('span', { class: 'lc-t', text: '🔗 Copy link' }), h('b', { class: 'ml-url', text: myLinkShown() })),
        h('button', { type: 'button', class: 'btn btn-ghost ml-bio', onclick: async () => { await notifFirst(); copyBio('link_tab'); } }, h('span', { class: 'lc-t', text: '📝 Copy for bio' }))),
      notifPanel()));
}
/** the first, biggest card on the home + the লিংক tab before a link exists: make it / Share to story */
function linkHomeCard(where = 'home') {
  const X = LCX(), on = !!settings.get('anonLink');
  return h('section', { class: 'link-hero', 'aria-label': X.homeTitle },
    h('h2', { class: 'lh-title', text: X.homeTitle }),
    h('p', { class: 'lh-sub', text: X.homeSub }),
    h('div', { class: 'lh-btns' },
      on ? h('button', { type: 'button', class: 'btn btn-primary btn-big lh-inbox', onclick: () => go('link', { tab: inboxTab() }) }, X.homeInbox, ' ', h('span', { class: 'inbox-badge tab-badge', hidden: !inboxBadge(), text: String(inboxBadge() || '') }))
        : h('button', { type: 'button', class: 'btn btn-primary btn-big lh-make', text: X.homeMake, onclick: () => makeOwnLink(where) }),
      h('button', { type: 'button', class: 'btn btn-ghost lh-story', text: '📸 ' + X.homeStory, onclick: async () => { if (!settings.get('anonLink')) return makeOwnLink(where); await notifFirst(); storySheet(); } })));
}

/** 👀 background sync (Part 5D): chats with new messages are fetched into this phone's storage right away (the server
 *  keeps an undelivered copy only 4 days), then acknowledged — without opening each chat */
let lcSyncing = false;
async function syncLinkChats() {
  if (lcSyncing || !config || !secureOk()) return;
  lcSyncing = true;
  try {
    for (const c of (state.lconvs || []).filter((x) => Number(x.unread) > 0 && x.id !== state.openLink).slice(0, 20)) {
      const r = await amsgApi('/api/lchat/pull', { id: c.id, rep: myRep() });
      if (!r || !r.ok || !r.hist || !r.hist.length) continue;
      if (r.myPk && !(await E2E.linkHasKey(c.id, r.myPk))) await E2E.adoptPending(c.id, r.myPk).catch(() => false);   // accepted after my request's page closed: the kept key
      const out = []; let top = 0;
      for (const m of r.hist) { top = Math.max(top, m.seq); const b = await E2E.linkDecrypt(c.id, r.peerPk, m, m.mine).catch(() => null); out.push(b ? { id: m.id, mine: !!m.mine, text: b.text, sticker: b.sticker, re: b.re, at: m.at, seq: m.seq } : { id: m.id, mine: !!m.mine, at: m.at, seq: m.seq, x: 1 }); }   // x: can't be read on this device (the chat shows one grey line)
      await lcAdd(c.id, out);
      if (top) await amsgApi('/api/lchat/ack', { id: c.id, rep: myRep(), upto: top });
    }
  } catch (_) {} finally { lcSyncing = false; }
}
// ══════════ 🔗 one saved link chat (LinkChatDO): history from the server (ciphertext), keys on this device ══════════
async function openLinkChat(id, { from = 'link', fresh = false } = {}) {
  if (!secureOk() || !/^[a-z0-9]{24}$/.test(id)) return;
  if (current) { try { current.end(); } catch (_) {} current = null; }
  if (rc) rc.unmount();
  if (state.closeFriendGame) { try { state.closeFriendGame(); } catch (_) {} state.closeFriendGame = null; }
  document.querySelectorAll('.modal-bg').forEach((x) => x.remove());
  clearNav();
  const X = LCX();
  state.openFriend = null;
  view = 'chat'; shell(); root.classList.add('in-convo');
  const back = () => go(from === 'chat' ? 'chat' : 'link', { force: true, tab: 'chat' });   // ← the inbox list (never the home)
  pushNav({ onBack: back });
  const v = viewEl();
  let conv = (state.lconvs || []).find((c) => c.id === id) || null, role = conv ? conv.role : '', peer = conv ? conv.peer : null, peerPk = '', myOk = true, sh = false, lastMine = '';
  let rekeying = null, oldLine = null;
  const name = () => lcPeerName(peer, getLang());
  const pending = new Map();   // id → frame, until the server says it has it (a resend after a reconnect is ignored there)
  const early = [];            // typed before the chat finished opening (no key yet): sent right after
  const seqOf = new Map();     // my message id → its number on the server (for Seen)
  let peerReadSeq = 0;
  const drawSeen = () => { if (lastMine && (seqOf.get(lastMine) || Infinity) <= peerReadSeq) list.seen(lastMine); };
  const list = messageList({ onReply: (m) => comp.setReply(m, m.mine ? X.you : name()), nameOf: () => name() });
  const help = () => { if (sh) return; sh = true; list.sys('💚 তুমি একা নও। কথা বলতে চাইলে কান পেতে রই (বিনামূল্যে মানসিক সহায়তা) আছে, আর জরুরি বিপদে ৯৯৯-এ কল করো।'); };
  const show = (m, b) => { if (list.byId.has(m.id)) return; list.add({ id: m.id, mine: !!m.mine, text: b.text, sticker: b.sticker, re: b.re, at: m.at }); if (m.mine) lastMine = m.id; if (b.text && selfHarm(b.text)) help(); };
  const keep = (m, b) => lcAdd(id, [{ id: m.id, mine: !!m.mine, text: b.text, sticker: b.sticker, re: b.re, at: m.at, ...(m.seq ? { seq: m.seq } : {}) }]);   // on this phone (Part 5D)
  const got = (upto) => { if (upto) sock.send({ t: 'lgot', upto }); };   // "stored here" → the server drops its copy for this app
  lcLoad(id).then((r) => { for (const m of r.msgs) { if (m.x) { badOld(); continue; } if (m.mine && m.seq) seqOf.set(m.id, m.seq); show(m, m); } list.scroll && list.scroll(); });
  const sock = connect(wsUrl(config.ws, '/ws/lchat/' + id, { rep: myRep() }), { reconnect: true, where: 'lchat' });
  const ended = () => { try { sock.close(); } catch (_) {} if (state.openLink === id) state.openLink = null; };
  current = { active: () => false, end: ended };
  state.openLink = id;
  const comp = composer({
    contactGuard: true, abuseGuard: true,
    onTyping: (on) => { if (on) sock.send({ t: 'ltyping' }); },
    onSend: async (body0) => {
      const { hp, ...body } = body0;
      const mid = newId(), at = Date.now();
      list.add({ id: mid, mine: true, ...body, at, status: '…' }); lastMine = mid; keep({ id: mid, mine: true, at }, body);
      if (body.text && selfHarm(body.text)) help();
      if (!myOk) { try { await rekey(); } catch (_) { list.mark(mid, 'blocked', t('secureFail')); return; } }   // a missing key never blocks: a new one, then send
      if (!peerPk) { early.push([mid, body, hp]); return; }
      await sendEnc(mid, body, hp);
    },
  });
  // this device has no key for this chat (cleared data / new install / another app took it): a new key pair, published —
  // both sides see "Security key changed", and older messages that can't be read here become ONE grey line
  const keyLine = () => list.sys(X.keyChanged, null, 'lc-key');
  const badOld = () => { if (!oldLine) oldLine = list.sys(X.oldUnreadable, null, 'lc-old'); };
  function rekey() {
    return rekeying || (rekeying = (async () => { const pk = await E2E.linkRekey(id); sock.send({ t: 'lrekey', pk }); myOk = true; keyLine(); })().finally(() => { rekeying = null; }));
  }
  async function sendEnc(mid, body, hp) {
    let c; try { c = await E2E.linkEncrypt(id, peerPk, body); } catch (_) { list.mark(mid, 'blocked', t('secureFail')); return; }
    const fr = { t: 'lmsg', id: mid, e: c.e, n: c.n, s: c.s, ...(hp ? { hp: 1 } : {}) };
    pending.set(mid, fr); sock.send(fr);
  }
  const del = async (block) => {
    if (!(await confirmBox(block ? X.block : X.delAsk, block ? X.blockBody : X.delBody, block ? X.block : X.delYes, t('cancel')))) return;
    sock.send({ t: 'ldelete', ...(block ? { block: true } : {}) });
  };
  const report = () => reportFlow(async (reason) => {
    const lines = [...list.data.values()].filter((m) => m.text).slice(-50).map((m) => ({ mine: !!m.mine, text: m.text, at: m.at }));
    const share = await confirmBox(t('reportShareTitle'), t('reportShareBody'), t('reportShareYes'), t('reportShareNo'));   // end-to-end encrypted: only what the reporter chooses to send
    sock.send({ t: 'report', reason, transcript: share ? lines : [] }); ga('stranger_report', { where: 'link_chat', shared: share ? 'yes' : 'no' });
  });
  const avBox = h('span', { class: 'lc-av' }, avatar(peer || { emoji: '🎭', hue: 0 }, 38));
  const header = chatBar({ av: avBox, name: '👀 ' + (peer ? name() : '…'), status: '', back, nick: { key: () => Nicks.keyLc(id), plain: () => (peer ? name() : '…') },
    menu: () => [
      friendNow ? null : { svg: ICON_PERSON_PLUS, label: t('addFriend'), onclick: () => { sock.send({ t: 'friend_add' }); } },
      { icon: '🗑', label: X.del, onclick: () => del(false) },
      ...(role === 'o' ? [{ icon: '⛔', label: X.block, danger: true, onclick: () => del(true) }] : []),
      { icon: '⚑', label: X.report, onclick: report },
      { icon: '←', label: X.back, onclick: back },
    ] });
  // the visitor: a slim pinned bar — one tap makes their own link (then Share to story / Copy for bio)
  const pin = h('button', { type: 'button', class: 'lc-pin', hidden: true, text: X.pin, onclick: () => { ga('stranger_own_link', { from: 'link_chat_pin' }); makeOwnLink('link_chat'); } });
  const note = h('p', { class: 'lc-note small muted' });
  const e2eTag = h('button', { type: 'button', class: 'lc-e2e', 'aria-label': X.e2e, text: X.e2e, onclick: () => modal((box, close) => box.append(h('h3', { text: X.e2e }), h('p', { text: X.e2eWhy }), h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', text: 'OK', onclick: () => close() }))), 'sheet') });   // 🔒 what it means, on a tap
  knockCss();
  v.append(header.el, pin, h('div', { class: 'lc-e2e-row' }, e2eTag), list.el, comp.el);
  v.style.display = 'flex'; v.style.flexDirection = 'column';
  activeComposer = comp;
  list.note(X.savedNote);
  const drawRole = () => { pin.hidden = role !== 'v' || !!settings.get('anonLink'); header.setName('👀 ' + name()); };
  if (role) drawRole();
  let typingTm = 0;
  sock.on('lc_open', async (f) => {
    role = f.role; peer = f.peer; peerPk = f.peerPk || '';
    if (peer) avBox.replaceChildren(avatar(peer, 38));
    drawRole();
    myOk = (await E2E.linkHasKey(id, f.myPk)) || (await E2E.adoptPending(id, f.myPk).catch(() => false));   // accepted after my request's page closed: the kept key
    if (!myOk) await rekey().catch(() => {});
    if (!list.el.querySelector('.lc-role')) list.sys('🎭 ' + (role === 'o' ? X.ownerNote : X.visitorNote), null, 'lc-role');
    let top = 0;
    for (const m of f.hist || []) { top = Math.max(top, Number(m.seq) || 0); if (m.mine) seqOf.set(m.id, m.seq); if (list.byId.has(m.id)) continue; const b = await E2E.linkDecrypt(id, peerPk, m, m.mine); if (b) { show(m, b); await keep(m, b); } else { badOld(); lcAdd(id, [{ id: m.id, mine: !!m.mine, at: m.at, seq: m.seq, x: 1 }]); } }
    got(top);
    for (const [mid, body, hp] of early.splice(0)) await sendEnc(mid, body, hp);
    if (fresh && !(f.hist || []).length && !list.el.querySelector('.lc-hi')) list.sys(X.sayHi, null, 'lc-hi');
    for (const fr of pending.values()) sock.send(fr);   // sent while the connection was down
    header.setStatus(f.peerHere ? X.online : X.away, f.peerHere ? 'on' : '');
    peerReadSeq = Number(f.peerRead) || 0; drawSeen();
    list.scroll && list.scroll();
  });
  sock.on('lmsg', async (m) => {
    const b = await E2E.linkDecrypt(id, peerPk, m, m.mine); if (!b) { badOld(); await lcAdd(id, [{ id: m.id, mine: !!m.mine, at: m.at, seq: m.seq, x: 1 }]); got(m.seq); return; }
    if (m.mine) seqOf.set(m.id, m.seq);
    show(m, b); list.typing(false);
    await keep(m, b); got(m.seq);
    if (!m.mine && document.visibilityState === 'visible') sock.send({ t: 'lread' });
  });
  sock.on('lack', (x) => { pending.delete(x.id); seqOf.set(x.id, x.seq); list.mark(x.id, null, ''); drawSeen(); lcAdd(id, [{ id: x.id, seq: x.seq }]); });
  sock.on('lerr', (x) => { pending.delete(x.id); const r = t('blockedReason.' + x.code); list.mark(x.id, 'blocked', r === 'blockedReason.' + x.code ? t('connError') : r); });
  sock.on('lrekey', async (x) => {   // the other side (or another app of mine) has a new key
    if (x.peerPk) { peerPk = x.peerPk; keyLine(); }
    if (x.myPk) myOk = await E2E.linkHasKey(id, x.myPk);   // (not here: the next send makes one — never a block)
  });
  sock.on('lread', (x) => { peerReadSeq = Math.max(peerReadSeq, Number(x.seq) || 0); drawSeen(); });
  sock.on('ltyping', () => { list.typing(true); clearTimeout(typingTm); typingTm = setTimeout(() => list.typing(false), 4000); });
  sock.on('lpresence', (x) => header.setStatus(x.here ? X.online : X.away, x.here ? 'on' : ''));
  sock.on('reported', () => toast(t('reported')));
  // both tap Add friend → friends (then each sees the other's Mask in Friends, like any chat)
  let friendNow = false, askedLine = null, pendingLine = null;
  sock.on('friend_pending', () => { if (pendingLine) pendingLine.remove(); pendingLine = list.sys(t('friendPending')); });
  sock.on('friend_asked', () => { if (askedLine) askedLine.remove(); askedLine = list.sys(t('friendAsked'), h('div', { class: 'banner' }, h('button', { class: 'btn btn-primary btn-sm', text: t('addFriend'), onclick: (e) => { sock.send({ t: 'friend_add' }); e.target.disabled = true; } }))); });
  sock.on('friend_added', (f) => { friendNow = true; if (askedLine) { askedLine.remove(); askedLine = null; } if (pendingLine) { pendingLine.remove(); pendingLine = null; } list.sys(t('nowFriends')); knownFriends.add(f.friend); notices.add('friends_now', { nick: f.nick, friend: f.friend }, 'fn:' + f.friend); ga('stranger_friend_add', { where: 'link_chat' }); ensureFriendSocket(); });
  sock.on('lgone', (x) => {
    lcDrop(id);   // deleted / blocked / released: gone from this phone too
    ended(); E2E.linkForget(id);
    state.lconvs = (state.lconvs || []).filter((c) => c.id !== id); LS.set('stranger_lconvs', state.lconvs); refreshBadges();
    toast(x.why === 'mine' ? X.goneMine : x.why === 'theirs' ? X.goneTheirs : x.why === 'old' ? X.goneOld : x.why === 'released' ? X.goneRel : X.gone, 3500);
    back();
  });
  const onVis = () => { if (document.visibilityState === 'visible' && state.openLink === id) sock.send({ t: 'lread' }); };
  document.addEventListener('visibilitychange', onVis);
  sock.on('close', () => { if (state.openLink !== id) document.removeEventListener('visibilitychange', onVis); });
}
/** a message → the 1080 × 1920 story picture (my reply under it is optional) */
async function amsgStorySheet(m) {
  const S2 = L(), reply = h('input', { type: 'text', class: 'am-reply-in', maxlength: '120', placeholder: S2.storyReply, 'aria-label': S2.storyReply });
  const img = h('img', { class: 'story-prev', alt: S2.story, width: 1080, height: 1920 });
  let file = null;
  const draw = async () => { file = await amsgStory(m, reply.value, myLinkShown(), getLang()).catch(() => null); if (file) img.src = URL.createObjectURL(file); };
  let tm = 0; reply.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 400); });
  await draw();
  await modal((box, close) => box.append(h('h3', { text: S2.story }), img, reply,
    h('div', { class: 'list share-list' },
      h('button', { type: 'button', class: 'item', onclick: async () => { if (!file) return; ga('share_click', { via: 'story', where: 'amsg' }); const link = myLink() + '?ref=amsg';
        try { await navigator.clipboard.writeText(link); } catch (_) {}
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: link }); } catch (_) {} } else { const a = h('a', { href: img.src, download: file.name }); document.body.append(a); a.click(); a.remove(); toast(t('storySaved'), 3500); } } }, S2.story),
      h('button', { type: 'button', class: 'item', onclick: () => { if (!file) return; const a = h('a', { href: img.src, download: file.name }); document.body.append(a); a.click(); a.remove(); toast(t('storySaved'), 3500); } }, '⬇ ', t('storySave'))),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))), 'sheet');
}
// ══════════ friends (relay only; chats stored on this device) ══════════
const knownFriends = { get: () => new Set(LS.get('stranger_known_friends', [])), add(f) { const s = this.get(); s.add(f); LS.set('stranger_known_friends', [...s].slice(-500)); } };
const friendSock = () => ensureFriendSocket();
function ensureFriendSocket() {
  if (state.friendSock) return state.friendSock;
  if (!config) return null;
  // the human check runs on Start / joining a group; a device that already has friends re-checks silently after expiry
  if (config.turnstile && !humanTicket()) { if (LS.get('stranger_has_friends')) ensureHuman().then((ok) => { if (ok) ensureFriendSocket(); }); return null; }
  const s = connect(wsUrl(config.friendWs || config.ws, '/ws/friend'), { reconnect: true, where: 'friend' });
  state.friendSock = s;
  s.on('open', () => setTimeout(syncGroupMutes, 300));
  s.sendSettings = async () => { const id = E2E.supported() ? await E2E.identity().catch(() => null) : null;   // my public identity key (the private one only ever leaves inside an encrypted move / backup)
    s.send({ t: 'settings', online: !!settings.get('onlineStatus'), invites: settings.get('groupInvites') !== false, metReq: settings.get('metRequests') !== false, calls: settings.get('callsFromFriends') !== false, link: !!settings.get('anonLink'), quiet: quietSettings(), ...(id ? { idk: id.pub } : {}) }); };
  s.on('open', () => s.sendSettings());
  s.on('keys', (k) => { for (const [f, pub] of Object.entries(k.keys || {})) if (pub) pinKey(f, pub); keyWaiters.splice(0).forEach((w) => w()); });
  for (const ty of CALL_FRAMES) s.on(ty, (m) => calls().onFrame(ty, m));
  s.on('call_incoming', (m) => localNotify('call', { n: (state.friends.find((x) => x.friend === m.from) || {}).nick || '', f: m.from, c: m.call }));
  s.on('call_ask_sent', () => toast('📞 ' + t('callAskSent')));
  s.on('friends', (f) => {
    if (f.link) registerInbox();   // 💌 senders seal messages for this account's inbox key(s)
    const first = LS.get('stranger_known_friends') === null;
    const known = knownFriends.get();
    state.you = f.you; state.friends = f.friends; state.requests = f.requests;
    calls().setState(f); if (f.ring) setTimeout(() => calls().pendingRing(f.ring), 0);
    if (pendingOpen) { const h0 = pendingOpen; pendingOpen = null; setTimeout(() => handleOpen(h0), 0); }
    for (const fr of f.friends) if (!known.has(fr.friend)) { if (!first) notices.add('friends_now', { nick: fr.nick, friend: fr.friend }, 'fn:' + fr.friend); knownFriends.add(fr.friend); }
    if (first) LS.set('stranger_known_friends', f.friends.map((x) => x.friend));
    for (const r of f.requests) notices.add('friend_request', { nick: r.nick, friend: r.friend }, 'fr:' + r.friend);
    for (const n of f.notices || []) notices.add(n.kind, n, 'nt:' + n.id);
    syncKnocks(f.knocks || []);
    // one person, several copies of the app (stranger + guessme sites, installed apps, an old cached one): the server's
    // link state is the truth — a copy that didn't know about the link learns it; a link the old bug switched off
    // (a connect from another copy) comes back on; one switched off on purpose stays off here too
    if (typeof f.link === 'boolean' && f.link !== !!settings.get('anonLink')) {
      if (f.link) { settings.set('anonLink', true); if (view === 'link' && !current && !(rc && rc.mounted)) go('link', { force: true }); }
      else if (f.linkOff === 'toggle') settings.set('anonLink', false);
      else s.send({ t: 'settings', link: true });
    }
    if (Array.isArray(f.lconvs)) { state.lconvs = f.lconvs; LS.set('stranger_lconvs', f.lconvs); syncLinkChats(); }
    state.amsgUnread = Number(f.amsgUnread) || 0; refreshBadges();
    if (state.onLinkChange) state.onLinkChange();
    friendChats.pruneExcept && friendChats.pruneExcept(new Set(f.friends.map((x) => x.friend))).catch(() => {});   // only real friends' chats stay on the device
    if (f.friends.length) { LS.set('stranger_has_friends', true); s.send({ t: 'presence', friends: f.friends.map((x) => x.friend) }); }
    if ((view === 'friends' || view === 'chat') && !current && !(rc && rc.mounted) && !state.openFriend) go(view, { force: true });
  });
  s.on('friend_added', (f) => { if (!state.friends.some((x) => x.friend === f.friend)) state.friends.push(f); state.requests = state.requests.filter((r) => r.friend !== f.friend); notices.remove('fr:' + f.friend);
    if (!knownFriends.get().has(f.friend)) { knownFriends.add(f.friend); notices.add('friends_now', { nick: f.nick, friend: f.friend }, 'fn:' + f.friend); }
    LS.set('stranger_has_friends', true);
    if (view === 'friends' && !current) go('friends', { force: true }); });
  s.on('friend_request', (f) => { localNotify('req', { n: f.nick, f: f.friend }); state.requests = [...state.requests.filter((r) => r.friend !== f.friend), f]; { const c = document.querySelector('.req-chip'); if (c) { c.hidden = false; c.querySelector('.badge').textContent = String(state.requests.length); } } notices.add('friend_request', { nick: f.nick, friend: f.friend }, 'fr:' + f.friend); toast('🤝 ' + t('nFriendRequest', f.nick)); if (view === 'friends' && !current) go('friends', { force: true }); });
  s.on('knock', (k) => { gotKnock(k, true); if (state.onLinkChange) state.onLinkChange(); });
  s.on('knock_gone', (f) => { if (f.missed) knockMissed(f.id); else { notices.remove('kn:' + f.id); document.querySelectorAll('.knock-bar').forEach((b) => { if (b.dataset.knock === f.id) b.remove(); }); } if (state.onLinkChange) state.onLinkChange(); });
  // 🔗 a saved link chat changed (new / a message / read / deleted): the lists, badges, and a toast for a new message elsewhere
  s.on('lconv', (c) => {
    const old = (state.lconvs || []).find((x) => x.id === c.id);
    state.lconvs = (state.lconvs || []).filter((x) => x.id !== c.id);
    if (!c.gone) state.lconvs.unshift({ id: c.id, role: c.role, peer: c.peer, src: c.src, created: c.created, last: c.last, unread: c.unread });
    state.lconvs.sort((a, b) => (b.last || 0) - (a.last || 0));
    LS.set('stranger_lconvs', state.lconvs); refreshBadges();
    if (c.gone && !old) return;
    if (!c.gone && (c.unread || 0) > ((old && old.unread) || 0) && state.openLink !== c.id) {
      const name = lcPeerName(c.peer, getLang());
      if (document.visibilityState === 'visible') { beep(); toastAct(LCX().newChat(name), amsgStr(getLang()).open, () => openLinkChat(c.id, { from: 'link' }), 5000); }
      else localNotify('lmsg', { n: name, f: c.id });
    }
    if (state.onLinkChange) state.onLinkChange();
    if (view === 'chat' && !current && !(rc && rc.mounted) && !state.openFriend && !state.openLink) go('chat', { force: true });
  });
  s.on('group_answer', (f) => {
    if (f.ok && f.joined) { keepGroup(f.group, { title: f.title, code: f.code }); ga('stranger_group_join_invite'); return openRoom({ group: f.group }); }
    if (!f.ok) toast(t('groupErr.' + f.error) === 'groupErr.' + f.error ? t('connError') : t('groupErr.' + f.error), 3500);
  });
  // a group I'm in got messages while I'm elsewhere: a badge (Chat + Group tabs, the group's row), a short toast + sound
  // unless I muted that group; a system notification when the app is in the background
  s.on('group_activity', (f) => {
    if (!f || !f.group || !LS.get('stranger_group_' + f.group) || inGroup === f.group) return;
    gunread.add(f.group, f.n);
    { const gg = LS.get('stranger_group_' + f.group); if (gg) LS.set('stranger_group_' + f.group, { ...gg, lastNew: Date.now(), ...(f.last ? { last: { nick: String(f.last.nick || ''), text: String(f.last.text || '').slice(0, 80), sticker: !!f.last.sticker, at: Number(f.last.at) || Date.now() } } : {}) }); }
    refreshBadges();
    document.querySelectorAll('[data-gunread="' + f.group + '"]').forEach((x) => { x.textContent = String(gunread.get(f.group)); x.hidden = false; });
    if (LS.get('stranger_mute_' + f.group)) return;
    // the server tells the open app every 20 s (badges + Chat list); a toast at most every 2 minutes per group — a mention / reply always
    const tk = 'stranger_gtoast_' + f.group, quietToast = !f.mention && Date.now() - (Number(sessionStorage.getItem(tk)) || 0) < GROUP.toastEveryMs;
    if (document.visibilityState === 'visible') { if (!quietToast) { try { sessionStorage.setItem(tk, String(Date.now())); } catch (_) {} toastAct(f.mention ? t(f.mention === 'reply' ? 'groupReplied' : 'groupMentioned', { who: f.from || '', title: f.title || '' }) : t('groupNew', { n: gunread.get(f.group) || f.n || 1, title: f.title || '' }), t('open'), () => openRoom({ group: f.group, source: 'notification' })); beep('msg'); } }
    else localNotify('group', { n: f.title || '', f: f.group });
    if (view === 'chat' && !current && !(rc && rc.mounted) && !state.openFriend) go('chat', { force: true });
  });
  s.on('notice_item', (n) => { if (n.kind === 'call_missed') { const m = { id: newId(), sys: true, text: '📞 ' + t('callMissed'), at: n.at || Date.now() }; friendChats.add(n.from, m); if (state.openFriend === n.from && state.onFriendSys) state.onFriendSys(m.text); }
    if (n.kind === 'fgame') {   // 🎮 a friend started a game with me
      LS.set('stranger_fgame_' + n.from, Date.now());
      if (state.openFriend === n.from && state.onFriendGame) { state.onFriendGame(n); return; }
      const fr = state.friends.find((x) => x.friend === n.from);
      if (fr) toastAct('🎮 ' + t('fgameAsk', fr.nick), t('fgameJoin'), () => openFriendChat(fr), 8000);
      return;
    }
    if (n.kind === 'call_ask') { LS.set('stranger_callask_' + n.from, Date.now()); if (state.openFriend === n.from && state.onCallAsk) state.onCallAsk(); else toast('📞 ' + t('callAskCard', (state.friends.find((x) => x.friend === n.from) || {}).nick || t('friends')), 4000); }
    notices.add(n.kind, n, 'nt:' + n.id); if (n.kind === 'group_invite') toast('👥 ' + noticeText({ kind: n.kind, data: n }), 4000); if (n.kind === 'report_action') toast('🛡️ ' + t('nReportAction'), 4000); });
  s.on('amsg', (f) => {   // 💌 a new anonymous message at my link (the text comes only when I open Messages)
    state.amsgUnread = Number(f.unread) || 0; refreshBadges();
    if (document.visibilityState === 'visible') toastAct(amsgStr(getLang()).inbox, amsgStr(getLang()).open, () => openInbox(), 5000); else localNotify('amsg', {});
  });
  s.on('presence', (f) => { state.presence = f.online || {}; state.lastSeen = f.last || {}; state.hiddenMe = !!f.hidden; refreshPresence(); });
  s.on('friend_card', (f) => { if (f.idk) pinKey(f.friend, f.idk); const x = state.friends.find((y) => y.friend === f.friend); if (x) Object.assign(x, { nick: f.nick, emoji: f.emoji, hue: f.hue }); if (view === 'friends' && !current) go('friends', { force: true }); });
  s.on('friend_req_sent', (f) => { if (f.mask) toast(t('requestSentTo', f.mask)); });
  s.on('error', (f) => { if (f && f.code === 'call_ask_wait') return toast(t('callAskWait'), 3500); if (f && f.code === 'request_wait') return toast(t('requestWait'), 4000); if (f && ['mask_not_found', 'mask_is_you', 'already_friends', 'slow_down'].includes(f.code)) toast(maskErr(f.code), 3500); });
  s.on('friend_msg', async (f0) => { const f = await openFriendMsg(f0, false); if (!f) return; await friendChats.add(f.from, { id: f.id, mine: false, text: f.text, sticker: f.sticker, re: f.re, at: f.at }); const muted = !!LS.get('stranger_mute_f_' + f.from); if (!muted) beep();
    state.presence = { ...(state.presence || {}), [f.from]: true }; state.lastSeen = { ...(state.lastSeen || {}), [f.from]: Date.now() }; refreshPresence();   // they just wrote: active now
    if (state.openFriend === f.from && state.onFriendMsg) state.onFriendMsg(f);
    else { const nick = state.friends.find((x) => x.friend === f.from)?.nick || t('friends'); unread.add(f.from); if (!muted) { notices.add('friend_msg', { nick, friend: f.from }, 'fm:' + f.from); toast('💬 ' + nick); } refreshBadges(); }
    if (!muted) localNotify('msg', { n: state.friends.find((x) => x.friend === f.from)?.nick || '', f: f.from }); });
  s.on('friend_echo', async (f0) => { const f = await openFriendMsg(f0, true); if (!f) return; await friendChats.add(f.to, { id: f.id, mine: true, text: f.text, sticker: f.sticker, re: f.re, at: f.at }); });
  s.on('close', () => { if (state.friendSock === s) state.friendSock = null; });
  return s;
}

function friendsView() {
  const v = viewEl();
  const s = ensureFriendSocket();
  const u = unread.get();
  // people, Messenger-style: a strip of round avatars (online friends, then people met today), then a compact list
  const byActive = (a, b) => (Number(!!state.presence[b.friend]) - Number(!!state.presence[a.friend])) || ((state.lastSeen?.[b.friend] || 0) - (state.lastSeen?.[a.friend] || 0));
  const friends = [...state.friends].sort(byActive);
  const metToday = met.list().filter((m) => m.friend && !state.friends.some((f) => f.friend === m.friend));
  const firstName = (n) => String(n || '').split('#')[0].replace(/([a-z])([A-Z]).*/, '$1').slice(0, 10) || t('stranger');
  // header: "Friends" + requests chip + search + 🔔
  const reqChip = h('button', { type: 'button', class: 'req-chip', 'aria-label': t('requests'), hidden: !state.requests.length, onclick: () => requestsSheet() },
    h('span', { class: 'ic-svg', svg: ICON_PERSON_PLUS }), h('span', { class: 'badge', text: String(state.requests.length) }));
  const searchIn = h('input', { type: 'search', class: 'friend-search', placeholder: t('searchFriends'), 'aria-label': t('searchFriends'), hidden: true });
  const searchBtn = h('button', { type: 'button', class: 'icon-btn ghost', 'aria-label': t('searchFriends'), svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    onclick: () => { searchIn.hidden = !searchIn.hidden; if (!searchIn.hidden) searchIn.focus(); else { searchIn.value = ''; filter(); } } });
  const head = h('div', { class: 'app-bar top-bar friends-bar' }, h('div', { class: 'title' }, h('b', { text: t('friends') })), reqChip, searchBtn, bellBtn());
  // the strip
  const bubble = (p, kind) => h('button', { type: 'button', class: 'strip-item ' + kind, 'aria-label': (p.nick || t('stranger')) + (kind === 'met' ? ' · ' + t('metToday') : ''),
    onclick: () => (kind === 'met' ? metCard(p) : openFriendChat(p)) },
    h('span', { class: 'ring' }, avatar(p, 56), kind === 'online' ? h('span', { class: 'on-dot' }) : null, kind === 'met' ? h('span', { class: 'plus', text: '+' }) : null),
    h('small', { text: kind === 'met' ? t('stranger') : firstName(p.nick) }));
  const strip = h('div', { class: 'people-strip', role: 'list' });
  const drawStrip = () => {   // redrawn when presence arrives (online friends first, then people met today)
    const online = [...state.friends].sort(byActive).filter((f) => state.presence[f.friend] && !state.hiddenMe);
    strip.innerHTML = '';
    online.forEach((f) => strip.append(bubble(f, 'online'))); metToday.forEach((m) => strip.append(bubble(m, 'met')));
    strip.hidden = !strip.children.length;
  };
  drawStrip();
  state.drawStrip = () => { if (strip.isConnected) drawStrip(); };
  // the list
  const rowFor = (f) => {
    const row = h('div', { class: 'friend-row', 'data-name': String(f.nick || '').toLowerCase(), role: 'button', tabindex: '0', onclick: () => openFriendChat(f), onkeydown: (e) => { if (e.key === 'Enter') openFriendChat(f); } },
      avWithDot(f, 44),
      h('span', { class: 'grow' }, h('b', { text: Nicks.nickOf(Nicks.keyPub(f.friend)) || maskName(f.nick) }), Nicks.nickOf(Nicks.keyPub(f.friend)) ? h('small', { class: 'nick-orig', text: maskName(f.nick) }) : null, h('small', { class: 'act' + (state.presence[f.friend] ? ' on' : ''), 'data-friend': f.friend, text: activeText(f.friend) })),
      u[f.friend] ? h('span', { class: 'unread-badge', text: String(u[f.friend]) }) : null,
      h('button', { type: 'button', class: 'msg-btn', 'aria-label': t('message') + ' ' + f.nick, svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>', onclick: (e) => { e.stopPropagation(); openFriendChat(f); } }));
    const menu = () => popMenu(row, [
      { icon: '➕', label: t('inviteToGroup'), onclick: () => pickGroupThen((g) => sendGroupInvite(g, { to: f.friend })) },
      { icon: LS.get('stranger_mute_f_' + f.friend) ? '🔔' : '🔕', label: LS.get('stranger_mute_f_' + f.friend) ? t('unmuteFriend') : t('muteFriend'), onclick: () => { const on = !LS.get('stranger_mute_f_' + f.friend); LS.set('stranger_mute_f_' + f.friend, on ? 1 : null); toast(on ? t('mutedFriendToast') : t('unmutedToast')); } },
      { icon: '⛔', label: t('blockUnfriend'), danger: true, onclick: async () => { if (!(await confirmBox(t('blockUnfriend'), f.nick, t('blockUnfriend'), t('cancel')))) return; s && s.send({ t: 'block', target: f.friend }); blocks.add(f.friend, f.nick); state.friends = state.friends.filter((x) => x.friend !== f.friend); go('friends', { force: true }); } },
    ]);
    row.addEventListener('contextmenu', (e) => { e.preventDefault(); menu(); });   // long-press (desktop right-click)
    let x0 = 0, y0 = 0;
    row.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    row.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (dx < -60 && Math.abs(dy) < 40) menu(); });   // swipe left
    return row;
  };
  const list = h('div', { class: 'friend-list' }, ...friends.map(rowFor));
  const filter = () => { const q = searchIn.value.trim().toLowerCase(); list.querySelectorAll('.friend-row').forEach((r) => { r.hidden = !!q && !r.dataset.name.includes(q); }); };
  searchIn.addEventListener('input', filter);
  const empty = !friends.length && !metToday.length ? h('div', { class: 'empty friends-empty' }, h('p', { text: t('friendsEmpty') }),
    h('button', { class: 'btn btn-primary', text: '🔎 ' + t('findStrangerBig'), onclick: () => startMatching() })) : null;
  v.append(head, h('div', { class: 'view-pad friends-pad' }, searchIn, strip, empty, friends.length ? list : null));
  setTimeout(refreshBadges);
  if (s && state.friends.length) s.send({ t: 'presence', friends: state.friends.map((x) => x.friend) });

  function requestsSheet() {
    modal((box, close) => box.append(h('div', { class: 'sheet-head' }, h('h3', { text: t('requests') + ' · ' + state.requests.length })),
      h('div', { class: 'list' }, ...state.requests.map((r) => h('div', { class: 'item' }, avatar(r, 40), h('span', { class: 'grow' }, h('b', { text: r.nick })),
        h('button', { class: 'btn btn-primary btn-sm', text: t('accept'), onclick: () => { s && s.send({ t: 'friend_accept', from: r.friend }); notices.remove('fr:' + r.friend); state.requests = state.requests.filter((x) => x.friend !== r.friend); ga('stranger_friend_add', { where: 'request' }); close(); go('friends', { force: true }); } }),
        h('button', { class: 'btn btn-ghost btn-sm', text: t('decline'), onclick: () => { s && s.send({ t: 'friend_decline', from: r.friend }); notices.remove('fr:' + r.friend); state.requests = state.requests.filter((x) => x.friend !== r.friend); close(); go('friends', { force: true }); } })))),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))), 'sheet');
  }
  /** someone met today: only a friend request is possible (they decide) */
  function metCard(m) {
    modal((box, close) => box.append(h('div', { class: 'mask-card' }, avatar(m, 72), h('div', { class: 'mask-id', text: t('stranger') }), h('p', { class: 'small muted', text: t('metToday') })),
      h('div', { class: 'list' }, h('button', { class: 'item', type: 'button', onclick: (e) => { s && s.send({ t: 'friend_req', to: m.friend }); toast(t('requestSentShort')); close(); } }, h('span', { class: 'ic-svg', svg: ICON_PERSON_PLUS }), ' ', t('addFriend'))),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))));
  }
}

// ── friend-chat keys: each friend's public identity key, pinned on first sight; a change shows a warning ──
const keyWaiters = [];
const pins = () => LS.get('stranger_fkeys', {});
function pinKey(friend, pub) {
  const p = pins(), before = p[friend];
  if (before === pub) return;
  p[friend] = pub; LS.set('stranger_fkeys', p);
  if (before) {   // the friend's security code changed (new phone / cleared data — or someone in the middle): say so
    const nick = (state.friends.find((x) => x.friend === friend) || {}).nick || t('friends');
    const text = '⚠️ ' + t('keyChanged', nick);
    friendChats.add(friend, { id: newId(), sys: true, text, at: Date.now() });
    if (state.openFriend === friend && state.onFriendSys) state.onFriendSys(text); else toast(text, 5000);
  }
}
async function friendKey(friend) {
  if (pins()[friend]) return pins()[friend];
  const s = state.friendSock;
  if (!s) return null;
  await new Promise((res) => { keyWaiters.push(res); s.send({ t: 'keys', friends: [friend] }); setTimeout(res, 4000); });
  return pins()[friend] || null;
}
const lastSeenN = (friend) => Number(LS.get('stranger_fn_' + friend, 0)) || 0;
/** decrypt one friend frame → a message with text / sticker, or null (shown once as "couldn't be decrypted") */
async function openFriendMsg(f, mine) {
  const who = mine ? f.to : f.from;
  if (typeof f.e !== 'string') return null;
  const pub = await friendKey(who);
  let body = pub ? await E2E.friendDecrypt(pub, f, mine ? 0 : lastSeenN(who), mine) : null;
  if (!body && !mine) {   // maybe their key changed: ask once more, then try again
    await new Promise((res) => { keyWaiters.push(res); state.friendSock && state.friendSock.send({ t: 'keys', friends: [who] }); setTimeout(res, 4000); });
    const p2 = pins()[who]; if (p2 && p2 !== pub) body = await E2E.friendDecrypt(p2, f, lastSeenN(who), false);
  }
  if (!body) { if (!mine) { const text = '⚠️ ' + t('undecryptable'); friendChats.add(who, { id: newId(), sys: true, text, at: Date.now() }); if (state.openFriend === who && state.onFriendSys) state.onFriendSys(text); } return null; }
  if (!mine) LS.set('stranger_fn_' + who, f.n);
  return { ...f, text: typeof body.text === 'string' ? noBidi(body.text) : undefined, sticker: typeof body.sticker === 'string' && STICKERS[body.sticker] ? body.sticker : undefined, re: typeof body.re === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(body.re) ? body.re : undefined };
}
/** Friend chat ⋮ → Verify: a 12-digit safety code both friends compare (in person or another way). */
async function verifySheet(f) {
  const me = await E2E.identity().catch(() => null), pub = await friendKey(f.friend);
  const code = me && pub ? await E2E.safetyCode(me.pub, pub) : null;
  modal((box, close) => box.append(h('h3', { text: '🔐 ' + t('verifyTitle') }),
    code ? h('p', { class: 'safety-code', text: code }) : h('p', { class: 'muted', text: t('verifyNoKey', f.nick) }),
    h('p', { class: 'small muted', text: t('verifyBody', f.nick) }),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', text: t('done'), onclick: () => close() }))));
}
function openFriendChat(f) {
  if (!secureOk()) return;   // friend chats are end-to-end encrypted: no WebCrypto, no chat
  if (current) { try { current.end(); } catch (_) {} current = null; }
  if (rc) rc.unmount();
  if (state.closeFriendGame) { try { state.closeFriendGame(); } catch (_) {} state.closeFriendGame = null; }
  const from = view === 'friends' ? 'friends' : 'chat';   // ← goes back where you came from
  view = 'chat'; shell(); root.classList.add('in-convo');
  pushNav({ onBack: () => go(from, { force: true }) });
  const v = viewEl();
  const s = ensureFriendSocket();
  unread.clear(f.friend); notices.remove('fm:' + f.friend); refreshBadges();
  const list = messageList({ onReact: (m, e, off) => s && s.send({ t: 'react', id: m.id, emoji: e, to: f.friend, ...(off ? { off: true } : {}) }), onReply: (m) => comp.setReply(m, m.mine ? t('you') : f.nick), nameOf: () => f.nick });
  // 🎮 games with this friend: a small game room for the two of you (game frames only — the chat itself stays end-to-end encrypted)
  let fg = null, fgWant = '';
  const gameUI = createGameUI({ h, lang: getLang, avatar: (p, n) => avatar(p, n), kind: 'p', send: (o) => fg && fg.send(o), list, me: () => null, toast, ga, confirm: (a, b) => confirmBox(a, b, a, t('cancel')), sendChat: (body) => comp.sendBody(body), view: () => v });
  const fgOpen = (start) => {
    if (fg) { if (start) { gameUI.start(start); if (s) s.send({ t: 'fgame', to: f.friend, g: start }); } else fg.send({ t: 'game', a: 'state' }); return; }   // (a new game: the friend is told again)
    fgWant = start || '';
    if (s) s.send({ t: 'fgame', to: f.friend, ...(start ? { g: start } : {}) }); else toast(t('connError'));
  };
  s && s.on('fgame_room', (x) => {
    if (x.to !== f.friend || state.openFriend !== f.friend || fg) return;
    fg = connect(wsUrl(config.ws, '/ws/fgame/' + x.id, { token: x.token }), { reconnect: true, where: 'fgame' });
    for (const k of ['game', 'gdraw', 'gsys', 'gguess', 'game_err']) fg.on(k, (fr) => gameUI.onFrame({ ...fr, t: k }));
    fg.on('fgame_ready', () => { if (fgWant) { gameUI.start(fgWant); fgWant = ''; } else fg.send({ t: 'game', a: 'state' }); });
  });
  state.closeFriendGame = () => { if (fg) fg.close(); fg = null; };
  state.onFriendGame = (n) => { if (n.from === f.friend && state.openFriend === f.friend) fgOpen(''); };
  if (Date.now() - Number(LS.get('stranger_fgame_' + f.friend) || 0) < 120000) setTimeout(() => fgOpen(''), 0);   // they started one a moment ago: show it
  const comp = composer({
    abuseGuard: true,
    onGames: () => openGamesSheet({ h, modal, lang: getLang, kind: 'f', ga, board: gameBoard, avatar: (p, n) => avatar(p, n), onStart: (id) => fgOpen(id), onTopic: () => comp.topic() }),
    intercept: (b) => gameUI.intercept(b),
    onSend: async (body) => {
      const id = newId(), at = Date.now();
      list.add({ id, mine: true, ...body, at, status: '…' });
      await friendChats.add(f.friend, { id, mine: true, ...body, at });
      if (!s) return toast(t('connError'));
      const pub = await friendKey(f.friend);
      if (!pub) { list.mark(id, 'blocked', t('friendNoKey')); return; }   // never plaintext: wait until their app has a key
      const c = await E2E.friendEncrypt(pub, body);
      s.send({ t: 'friend_msg', to: f.friend, id, e: c.e, n: c.n, s: c.s });
      if (body.re) ga('stranger_reply', { where: 'friend' });
    },
  });
  const unfriend = () => { blocks.add(f.friend, f.nick); s && s.send({ t: 'unfriend', target: f.friend }); state.friends = state.friends.filter((x) => x !== f); toast(t('blockedToast')); state.openFriend = null; go('chat', { force: true }); };
  const callBtn = calls().headerButton(f);
  const header = chatBar({
    av: avWithDot(f, 38), name: maskName(f.nick), num: maskNum(f.nick), status: activeText(f.friend), back: () => go(from, { force: true }), extra: [callBtn], nick: { key: () => Nicks.keyPub(f.friend), plain: () => maskName(f.nick) + ' ' + maskNum(f.nick) },
    menu: () => [
      { icon: '🔐', label: t('verify'), onclick: () => verifySheet(f) },
      { icon: '📞', label: calls().perm(f.friend).mine ? t('callsTurnOff', f.nick) : t('callsTurnOn', f.nick), sub: calls().statusLine(f), onclick: () => calls().oneStep(f) },
      { icon: '➕', label: t('inviteToGroup'), onclick: () => pickGroupThen((g) => sendGroupInvite(g, { to: f.friend })) },
      { icon: '🎭', label: t('viewMaskCard'), onclick: () => maskCard({ nick: f.nick, emoji: f.emoji, hue: f.hue, pub: f.friend }) },
      { icon: LS.get('stranger_mute_f_' + f.friend) ? '🔔' : '🔕', label: LS.get('stranger_mute_f_' + f.friend) ? t('unmuteFriend') : t('muteFriend'), onclick: () => { const on = !LS.get('stranger_mute_f_' + f.friend); LS.set('stranger_mute_f_' + f.friend, on ? 1 : null); toast(on ? t('mutedFriendToast') : t('unmutedToast')); } },
      { icon: '⚑', label: t('report'), onclick: () => reportFlow(() => unfriend()) },
      { icon: '⛔', label: t('blockUnfriend'), danger: true, onclick: unfriend },
      { icon: '←', label: t('backToChats'), onclick: () => go('chat', { force: true }) },
    ],
  });
  v.append(header.el, gameUI.pane, list.el, comp.el);
  list.note('🔒 ' + t('e2eNote'));
  v.style.display = 'flex'; v.style.flexDirection = 'column';
  activeComposer = comp;
  state.openFriend = f.friend;
  friendChats.list(f.friend).then((ms) => ms.forEach((m) => (m.sys ? list.sys(m.text) : list.add(m))));
  state.onFriendSys = (text) => list.sys(text);
  let askCard = null;
  state.onCallAsk = () => {   // "<name> wants to turn on calls 📞" [Allow] [Not now]
    if (askCard) askCard.remove();
    if (!LS.get('stranger_callask_' + f.friend) || calls().perm(f.friend).mine) return;
    const done = () => { LS.set('stranger_callask_' + f.friend, null); if (askCard) { askCard.remove(); askCard = null; } };
    askCard = list.sys('📞 ' + t('callAskCard', f.nick), h('div', { class: 'banner' },
      h('button', { class: 'btn btn-primary btn-sm', text: t('allow'), onclick: () => { calls().allow(f.friend, true); done(); } }),
      h('button', { class: 'btn btn-ghost btn-sm', text: t('notNow'), onclick: done })));
  };
  state.onCallPerm = () => { callBtn.redraw(); if (calls().perm(f.friend).mine && askCard) { askCard.remove(); askCard = null; LS.set('stranger_callask_' + f.friend, null); } };
  setTimeout(() => state.onCallAsk && state.openFriend === f.friend && state.onCallAsk(), 50);
  const statusText = { delivered: t('delivered'), pushed: t('alerted'), offline: t('offline') };
  s && s.on('friend_sent', (x) => { if (x.to === f.friend) { list.mark(x.id, null, statusText[x.status] || ''); friendChats.update(f.friend, x.id, { status: statusText[x.status] }); } });
  s && s.on('blocked', (x) => list.mark(x.id, 'blocked', t('blockedReason.' + x.reason)));
  s && s.on('react', (x) => { if (x.from === f.friend) list.addReaction(x.id, x.emoji, false, x.off ? -1 : 1); });
  state.onFriendMsg = (m) => { list.add({ id: m.id, mine: false, text: m.text, sticker: m.sticker, re: m.re, at: m.at }); if (settings.get('readReceipts') && document.visibilityState === 'visible') s.send({ t: 'read', id: m.id, to: f.friend }); };
  s && s.on('read', (x) => { if (x.from === f.friend) list.seen(x.id); });
}

// ══════════ notifications (like Messenger, as far as the web allows) ══════════
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const pushPossible = () => 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window && !!(config && config.vapid);
/** "Get notified when friends message or call you? 🔔" — after the first chat, never on the first open; "Later" = 3 days */
function pushCard() {
  if (!LS.get('stranger_chatted')) return null;
  const later = Number(LS.get('stranger_push_later', 0));
  if (later && Date.now() - later < 3 * 86400000) return null;
  if (isIOS() && !standalone()) {   // iPhone: web notifications only work from the Home Screen app
    return h('div', { class: 'push-card' }, h('p', { text: '🔔 ' + t('pushIosTip') }),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost btn-sm', text: t('later'), onclick: (e) => { LS.set('stranger_push_later', Date.now()); e.target.closest('.push-card').remove(); } })));
  }
  if (!pushPossible() || Notification.permission !== 'default') return null;
  const card = h('div', { class: 'push-card' }, h('p', { text: t('pushAsk') }),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-ghost btn-sm', text: t('later'), onclick: () => { LS.set('stranger_push_later', Date.now()); card.remove(); ga('stranger_push_card', { choice: 'later' }); } }),
      h('button', { class: 'btn btn-primary btn-sm', text: t('turnOn'), onclick: async () => { ga('stranger_push_card', { choice: 'on' }); await enablePush(); card.remove(); } })));
  return card;
}
/** the app is open but hidden (another tab / app in front): show the same notification the push would */
async function localNotify(kind, d) {
  try {
    if (document.visibilityState === 'visible' || !('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.ready;
    const icon = new URL('icons/icon-192.png', reg.scope).toString();
    if (kind === 'msg') reg.showNotification(t('pushMsgTitle', d.n), { body: '', icon, tag: 'msg-' + d.f, renotify: true, data: { open: 'app#friend=' + d.f, kind: 'msg', at: Date.now() } });
    if (kind === 'req') reg.showNotification(t('nFriendRequest', d.n), { icon, tag: 'req-' + d.f, data: { open: 'app#friends', kind: 'req', at: Date.now() } });
    if (kind === 'group') reg.showNotification('💬 ' + t('groupNewTitle', d.n), { icon, tag: 'group-' + d.f, renotify: true, data: { open: 'app#group=' + d.f, kind: 'group', at: Date.now() } });
    if (kind === 'amsg') reg.showNotification('You got a new anonymous message 💌', { body: 'তোমার বেনামি লিংকে নতুন মেসেজ', icon, tag: 'amsg', data: { open: 'app#messages', kind: 'amsg', at: Date.now() } });
    if (kind === 'lmsg') reg.showNotification('👀 ' + (d.n || '') + ' · নতুন মেসেজ', { body: 'Guess Me · New message in your anonymous chat', icon, tag: 'lmsg-' + d.f, renotify: true, data: { open: 'app#lchat=' + d.f, kind: 'lmsg', at: Date.now() } });
    if (kind === 'knock') reg.showNotification(t('nKnock'), { icon, tag: 'knock', renotify: true, data: { open: 'app#notifications', kind: 'knock', at: Date.now() } });
    if (kind === 'call') reg.showNotification('📞 ' + t('pushCallTitle', d.n), { body: t('pushCallBody'), icon, tag: 'call-' + d.c, renotify: true, requireInteraction: true, vibrate: [500, 300, 500, 300, 500],
      actions: [{ action: 'answer', title: t('accept') }, { action: 'decline', title: t('decline') }], data: { open: 'app#call=' + d.c + '&from=' + d.f, kind: 'call', at: Date.now() } });
  } catch (_) {}
}
/** a notification was tapped (or the app was opened from one): go to that chat / screen */
let pendingOpen = location.hash && /^#(friend|friends|call|missed|notifications|messages|lchat|inbox|own)/.test(location.hash) ? location.hash : null;
function handleOpen(hash) {
  if (!hash) return;
  const q = new URLSearchParams(hash.slice(1));
  const fr = (k) => state.friends.find((x) => x.friend === k);
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch (_) {}
  if (q.has('friend') && fr(q.get('friend'))) return openFriendChat(fr(q.get('friend')));
  if (q.has('friends')) return go('friends');
  if (q.has('group') && /^[a-z0-9]{6,32}/.test(q.get('group'))) return openRoom({ group: q.get('group').split('.')[0], source: 'notification' });
  if (q.has('notifications')) return openNotices();
  if (q.has('messages')) return openInbox();
  if (q.has('lchat') && /^[a-z0-9]{24}$/.test(q.get('lchat'))) return openLinkChat(q.get('lchat'), { from: 'link' });   // 🔗 a link-chat notification: that chat (Back → the inbox)
  if (q.has('inbox')) return go('link', { tab: 'chat' });
  if (q.has('own')) return makeOwnLink('nudge');   // 👀 the one "make your own Guess Me link" reminder
  if (q.has('call')) {   // still ringing → the incoming sheet is already up (from the "friends" frame); else: missed
    if (calls().active) return;
    setTimeout(() => { if (!calls().active) { toast('📞 ' + t('callMissed'), 4000); const f = fr(q.get('from')); if (f) openFriendChat(f); } }, 1500);
    return;
  }
  if (q.has('missed')) { toast('📞 ' + t('callMissed'), 4000); const f = fr(q.get('missed')); if (f) openFriendChat(f); }
}
window.addEventListener('hashchange', () => { if (/^#(lchat|inbox|messages|own)=?/.test(location.hash)) handleOpen(location.hash); });   // (a notification opened while the app is already on screen)
try { navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.t === 'open') { try { handleOpen(new URL(e.data.url).hash); } catch (_) {} } }); } catch (_) {}

async function enablePush({ ready = true } = {}) {   // ready: the "you're all set" test notification (worded for a link owner)
  try {
    if ((await Notification.requestPermission()) !== 'granted') return false;
    const reg = await navigator.serviceWorker.ready;
    const key = Uint8Array.from(atob(config.vapid.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((config.vapid.length + 3) % 4)), (c) => c.charCodeAt(0));
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await fetch((config.friendApi || config.api) + '/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, rep: myRep(), subscription: (() => { const j = sub.toJSON(); return { endpoint: j.endpoint, keys: j.keys }; })() }) });
    toast('🔔 ✓');
    if (!ready) return true;
    try { await reg.showNotification(getLang() === 'bn' ? 'সব রেডি 👀' : 'You’re all set 👀', { body: getLang() === 'bn' ? 'কেউ তোমার Guess Me লিংকে লিখলেই এখানে জানতে পারবে।' : 'You’ll hear here as soon as someone writes on your Guess Me link.', icon: SITE_MODE === 'gm' ? '/icons/gm-192.png' : '/icons/icon-192.png', tag: 'gm-test' }); } catch (_) {}   // the test notification
    return true;
  } catch (_) { toast(t('connError')); return false; }
}

// ══════════ install the app (PWA) ══════════
const installState = () => instState();   // 'installed' | 'inapp' | 'prompt' | 'ios' | 'manual' (js/install.js)
/** 📲 the install tap anywhere in the app: native dialog / iPhone steps / "open in Chrome/Safari" (js/install.js) */
export function installApp(where = 'menu') { return openInstall(where, { lang: getLang() === 'bn' ? 'bn' : 'en', ga, url: SITE_MODE === 'gm' ? location.origin + '/app' : SITE_URL + '/', name: SITE_MODE === 'gm' ? 'Guess Me' : 'Stranger' }); }
/** A good chat (6+ messages, or a 👍) earns the install banner; it is shown later, on the chat list after the chat
 *  has ENDED — never during a conversation, never in the installed app, and once per 7 days if dismissed. */
function maybeInstallBanner() { LS.set('stranger_install_earned', Date.now()); }
function installBanner() {
  const st = installState();
  if (st === 'installed' || st === 'inapp' || !LS.get('stranger_install_earned')) return null;
  if (rc && rc.active()) return null;
  if (LS.get('stranger_install_dismissed')) return null;   // one-time card: closed once (or used) → never again
  const b = h('div', { class: 'install-banner', role: 'region', 'aria-label': t('installApp') },
    h('img', { src: 'icons/icon.svg', alt: '', width: '40', height: '40' }),
    h('div', { class: 'grow' }, h('b', { text: t('installBannerTitle') }), h('div', { class: 'small muted', text: st === 'ios' ? t('installIos') : t('installBannerBody') })),
    h('button', { class: 'btn btn-primary btn-sm', text: '📲 ' + t('installApp'), onclick: () => { LS.set('stranger_install_dismissed', Date.now()); prompts.hide(); installApp('card'); } }),
    h('button', { class: 'icon-btn ghost', 'aria-label': t('notNow'), text: '×', onclick: () => { LS.set('stranger_install_dismissed', Date.now()); prompts.hide(); } }));
  if (!prompts.show(b)) return null;   // only one prompt at a time (the prompt manager)
  return b;
}
wireInstall(ga);   // GA4 app_installed + every install button hides (also in the installed app)
// the keyboard (phones): the input bar stays above it and the last message stays visible. Android Chrome resizes the page
// (viewport meta interactive-widget=resizes-content); where it doesn't (iPhone Safari, older Chrome) the app follows visualViewport.
(function keyboardFit() {
  const vv = window.visualViewport; if (!vv || matchMedia('(min-width: 900px)').matches) return;
  let raf = 0;
  const fit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
    const app = document.querySelector('.app'); if (!app) return;
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);   // the part of the screen the keyboard covers
    const l = app.querySelector('.msgs'), atEnd = l && l.scrollHeight - l.scrollTop - l.clientHeight < 80;
    if (kb > 60) { app.style.bottom = kb + 'px'; app.style.top = vv.offsetTop + 'px'; } else { app.style.bottom = ''; app.style.top = ''; }
    if (l && atEnd) l.scrollTop = l.scrollHeight;   // the newest message stays in view
  }); };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
})();

// ══════════ settings ══════════
/** A friend invite link (made by the friend socket; good for 7 days). */
function makeInviteLink() {
  return new Promise((resolve) => {
    const fs = ensureFriendSocket();
    if (!fs) return resolve(null);
    const done = setTimeout(() => resolve(null), 8000);
    fs.on('invite', (f) => { clearTimeout(done); resolve(location.origin + location.pathname.replace(/\/(app|group-chat)\/?$/, '/') + '#add=' + f.friend + '.' + f.code); });
    fs.send({ t: 'invite' });
  });
}

const SITE_URL = 'https://twostrangerbd.parafree.app';
// ── "Share Stranger" (Me, and after a good chat): WhatsApp, Messenger, Facebook, copy link — always ?ref=share ──
function shareSheet(where) {
  const url = SITE_URL + '/?ref=share';
  const text = t('shareText');
  const go2 = (via, href) => { ga('share_click', { via, where }); if (href) window.open(href, '_blank', 'noopener'); };
  modal((box, close) => box.append(h('h3', { text: t('shareStranger') }), h('p', { class: 'small muted', text: t('shareHint') }),
    h('div', { class: 'list share-list' },
      navigator.share ? h('button', { type: 'button', class: 'item', onclick: async () => { ga('share_click', { via: 'system', where }); try { await navigator.share({ title: 'Stranger', text, url }); close(); } catch (_) {} } }, '📤 ', t('shareMore')) : null,
      h('button', { type: 'button', class: 'item', onclick: () => { go2('whatsapp', 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + url)); close(); } }, '🟢 WhatsApp'),
      h('button', { type: 'button', class: 'item', onclick: () => { go2('messenger', /android|iphone|ipad/i.test(navigator.userAgent) ? 'fb-messenger://share/?link=' + encodeURIComponent(url) : 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url)); close(); } }, '💬 Messenger'),
      h('button', { type: 'button', class: 'item', onclick: () => { go2('facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url)); close(); } }, '📘 Facebook'),
      h('button', { type: 'button', class: 'item', onclick: () => { go2('copy'); copyText(url); close(); } }, '🔗 ', t('copyLink'))),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))), 'sheet');
}
async function copyText(text) { try { await navigator.clipboard.writeText(text); toast(t('copied')); } catch (_) { toast(text, 5000); } }

// ══════════ Me: my Mask card + settings, grouped (CHAT / PRIVACY / YOUR DATA / APP) ══════════
/** Me → Privacy: optional quiet hours (calls are silently declined and shown as missed) */
function quietRow() {
  const send = () => state.friendSock && state.friendSock.send({ t: 'settings', quiet: quietSettings() });
  const hours = (key, dflt) => h('select', { 'aria-label': key === 'quietFrom' ? t('quietFrom') : t('quietTo'), onchange: (e) => { settings.set(key, Number(e.target.value)); send(); } },
    ...Array.from({ length: 24 }, (_, i) => h('option', { value: String(i), selected: Number(settings.get(key) ?? dflt) === i ? true : null, text: String(i).padStart(2, '0') + ':00' })));
  const times = h('div', { class: 'quiet-times', hidden: !settings.get('quietOn') }, h('span', { text: t('quietFrom') }), hours('quietFrom', 23), h('span', { text: t('quietTo') }), hours('quietTo', 7));
  return h('div', { class: 'quiet-row' },
    h('label', { class: 'switch' }, h('span', { text: '🌙 ' + t('quietHours') }), h('input', { type: 'checkbox', checked: settings.get('quietOn') ? true : null, onchange: (e) => { settings.set('quietOn', e.target.checked); times.hidden = !e.target.checked; send(); } })),
    times);
}
function settingsView() {
  const v = viewEl(), s = settings.all();
  const toggle = (key, label, after) => h('label', { class: 'switch' }, h('span', { text: label }),
    h('input', { type: 'checkbox', checked: s[key] ? true : null, onchange: (e) => { settings.set(key, e.target.checked); after && after(e.target.checked); } }));
  const row = (icon, label, onclick, extra) => h('button', { type: 'button', class: 'me-row', onclick }, h('span', { class: 'ic', text: icon }), h('span', { class: 'grow', text: label }), extra || h('span', { class: 'chev', text: '›' }));
  const group = (title, ...rows) => h('section', { class: 'me-group' }, h('h3', { class: 'me-group-title', text: title }), h('div', { class: 'card me-card-rows' }, ...rows.filter(Boolean)));
  const saved = h('div', { class: 'list' });
  savedChats.list().then((l) => { if (!l.length) saved.append(h('p', { class: 'muted small', text: t('none') })); l.forEach((c) => saved.append(
    h('button', { class: 'item', type: 'button', onclick: () => showSaved(c) }, avatar(c.peer),
      h('span', { class: 'grow' }, h('b', { text: c.peer.nick }), h('small', { text: new Date(c.at).toLocaleString() }))))); });
  const blocked = blocks.list();
  const ist = installState();
  // ── the profile card ──
  const bioIn = h('input', { type: 'text', maxlength: '60', value: (MASK && MASK.bio) || '', placeholder: t('bioPlaceholder'), 'aria-label': t('bio'), class: 'bio-in' });
  const bioErr = h('p', { class: 'small err', role: 'alert' });
  const bioCount = h('small', { class: 'muted bio-count', text: `${[...bioIn.value].length}/60` });
  bioIn.addEventListener('input', () => { bioCount.textContent = `${[...bioIn.value].length}/60`; bioErr.textContent = ''; });
  const saveBio = async () => {
    if (!MASK || bioIn.value.trim() === (MASK.bio || '')) return;
    const r = await updateMask({ bio: bioIn.value });
    if (!r.ok) { bioErr.textContent = maskErr(r.error); return; }
    bioIn.value = MASK.bio || ''; toast(t('maskSaved')); ga('stranger_mask_edit', { what: 'bio' });
  };
  bioIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); bioIn.blur(); } });
  bioIn.addEventListener('change', saveBio);
  const since = MASK && MASK.since ? new Date(MASK.since).toLocaleDateString(getLang() === 'bn' ? 'bn-BD' : 'en-GB', { month: 'long', year: 'numeric' }) : '';
  const nf = state.friends.length;
  const avBtn = h('button', { type: 'button', class: 'me-av', 'aria-label': t('editMask'), onclick: () => myMaskView() }, avatar(meCard(), 76), h('span', { class: 'pen', text: '✏️' }), settings.get('onlineStatus') !== false ? h('span', { class: 'on-dot big-dot', 'aria-hidden': 'true' }) : null);
  const visible = settings.get('onlineStatus') !== false;
  const myStatus = h('button', { type: 'button', class: 'my-status' + (visible ? ' on' : ''), onclick: () => { const el = document.querySelector('.me-group input[type=checkbox]'); const g = [...document.querySelectorAll('.me-group-title')].find((x) => x.textContent === t('mePrivacy')); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
    h('span', { class: 'dot' }), visible ? t('youActive') : t('youHidden'));
  const profile = h('div', { class: 'card me-profile' }, avBtn,
    h('button', { type: 'button', class: 'mask-chip', 'aria-label': t('copyId'), onclick: () => MASK && copyText(MASK.id) }, h('b', { text: MASK ? MASK.id : '…' }), h('span', { class: 'cp', text: '⧉' })),
    h('p', { class: 'small muted me-stats', text: t('nFriends', nf) + (since ? ' · ' + t('memberSince', since) : '') }),
    myStatus,
    h('div', { class: 'bio-wrap' }, bioIn, bioCount), bioErr,
    h('div', { class: 'row me-actions' },
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: '✏️ ' + t('editMask'), onclick: () => myMaskView() }),
));
  const blockedBox = h('div', { class: 'me-sub', hidden: true },
    blocked.length ? h('div', { class: 'list' }, ...blocked.map((b) => h('div', { class: 'item' }, h('span', { class: 'grow', text: b.nick || b.pub }), h('button', { class: 'btn btn-ghost btn-sm', text: t('unblock'), onclick: () => { blocks.remove(b.pub); go('settings', { force: true }); } }))))
      : h('p', { class: 'muted small', text: t('none') }));
  const savedBox = h('div', { class: 'me-sub', hidden: true }, saved);
  const opener = (box) => (e) => { box.hidden = !box.hidden; const c = e.currentTarget.querySelector('.chev'); if (c) c.textContent = box.hidden ? '›' : '⌄'; };
  v.append(topBar(t('tabs.settings')), h('div', { class: 'view-pad' },
    profile,
    myLinkCard(),
    gmStorageCard(),
    googleOn() && LS.get('gm_google_saved') !== '1' ? googleCard('me') : null,
    moveCard(),
    h('button', { type: 'button', class: 'me-row am-row-me', onclick: () => go('link', { tab: inboxTab() }) }, h('span', { class: 'ic', text: '💌' }), h('span', { class: 'grow', text: LCX().inbox.replace('💌 ', '') }), h('span', { class: 'inbox-badge tab-badge', hidden: !inboxBadge(), text: String(inboxBadge() || '') }), h('span', { class: 'chev', text: '›' })),
    group(t('meChat'),
      h('div', { class: 'me-row static' }, h('span', { class: 'ic', text: '🌍' }), h('span', { class: 'grow' }, t('whoToMeet'), h('small', { class: 'muted', text: (s.region === 'bd' ? t('onlyBd') : t('worldwide')) + (s.interests.length ? ' · ' + s.interests.join(', ') : '') }))),
      toggle('sounds', '🔔 ' + t('sounds')),
      toggle('readReceipts', '✓✓ ' + t('readReceipts')),
      toggle('skipConfirm', '⏭ ' + t('skipConfirm')),
      toggle('autoConnect', '🔁 ' + t('autoConnect')),
      isIOS() && !standalone() ? row('🔔', t('alerts'), () => toast(t('pushIosTip'), 6000)) : pushPossible() ? row('🔔', t('alerts'), () => enablePush(), h('span', { class: 'chev', text: Notification.permission === 'granted' ? '✓' : '›' })) : null,
      toggle('saveRandom', '💾 ' + t('saveRandom'))),
    group(t('mePrivacy'),
      toggle('onlineStatus', '🟢 ' + t('onlineStatus'), (on) => { if (state.friendSock) { state.friendSock.send({ t: 'settings', online: on }); state.friendSock.send({ t: 'presence', friends: state.friends.map((x) => x.friend) }); } refreshMeTab(); const ms = document.querySelector('.my-status'); if (ms) { ms.classList.toggle('on', on); ms.lastChild.textContent = on ? t('youActive') : t('youHidden'); } }),
      toggle('groupInvites', '👥 ' + t('allowGroupInvites'), (on) => state.friendSock && state.friendSock.send({ t: 'settings', invites: on })),
      toggle('metRequests', '🤝 ' + t('allowMetRequests'), (on) => state.friendSock && state.friendSock.send({ t: 'settings', metReq: on })),
      h('label', { class: 'switch' }, h('span', { text: '📞 ' + t('allowCallsMaster') }), h('input', { type: 'checkbox', checked: settings.get('callsFromFriends') !== false ? true : null, onchange: (e) => { settings.set('callsFromFriends', e.target.checked); state.friendSock && state.friendSock.send({ t: 'settings', calls: e.target.checked }); } })),
      quietRow(),
      row('⛔', t('blockList') + (blocked.length ? ` (${blocked.length})` : ''), opener(blockedBox)), blockedBox,
      row('🛡️', t('safety'), () => { location.href = 'safety'; })),
    group(t('meData'),
      row('🗂️', t('savedChats'), opener(savedBox)), savedBox,
      row('🗑️', t('deleteChats'), async () => {
        if (!(await confirmBox(t('deleteChats'), '', t('deleteChats'), t('cancel')))) return; await deleteEverythingOnDevice(); toast(t('deleted')); go('settings', { force: true }); }),
      row('🔒', t('privacy'), () => { location.href = 'privacy'; }),
      row('📜', t('termsLink'), () => { location.href = 'terms'; }),
      row('🛡️', t('safetyLink'), () => { location.href = 'safety'; }),
      row('👍', t('followUs'), () => { window.open('https://www.facebook.com/profile.php?id=61597740312551', '_blank', 'noopener'); })),
    group(t('meApp'),
      ist !== 'installed' ? row('📲', t('installApp'), () => installApp('me')) : ist === 'installed' ? h('div', { class: 'me-row static' }, h('span', { class: 'ic', text: '⬇' }), h('span', { class: 'grow', text: t('installApp') }), h('small', { class: 'muted', text: '✓ ' + t('installed') })) : null,
      h('div', { class: 'switch' }, h('span', { text: '🌐 ' + t('language') }), h('select', { 'aria-label': t('language'), onchange: (e) => { setLang(e.target.value); go('settings', { force: true }); } },
        h('option', { value: 'en', selected: getLang() === 'en' ? true : null, text: 'English' }), h('option', { value: 'bn', selected: getLang() === 'bn' ? true : null, text: 'বাংলা' }))),
      row('🖼️', t('wallpaper'), () => wallpaperSheet()),
      h('div', { class: 'switch' }, h('span', { text: '🎨 ' + t('theme') }), h('select', { 'aria-label': t('theme'), onchange: (e) => { settings.set('theme', e.target.value); applyTheme(); } },
        ...['dark', 'light', 'system'].map((x) => h('option', { value: x, selected: s.theme === x ? true : null, text: t(x) })))),
      row('📜', t('terms'), () => { location.href = 'terms'; }),
      row('📣', t('shareStranger'), () => shareSheet('me')),
      row('✍️', t('aboutParaFree'), () => { location.href = 'https://parafree.app/'; }))));
  if (!MASK || MASK.since === undefined) ensureMask().then(() => { if (view === 'settings' && !current && MASK && MASK.since !== undefined) go('settings', { force: true }); });
}
// ══════════ My Mask: name (3 changes a day, the number stays), avatar + colour — no photos, nothing personal ══════════
function myMaskView() {
  if (current) { try { current.end(); } catch (_) {} current = null; }
  if (rc) rc.unmount();
  view = 'settings'; shell();
  pushNav({ onBack: () => go('settings', { force: true }) });
  const v = viewEl();
  const preview = h('div', { class: 'mask-preview' });
  const idEl = h('div', { class: 'mask-id' });
  const nameIn = h('input', { type: 'text', maxlength: '20', 'aria-label': t('maskName'), autocomplete: 'off', spellcheck: 'false' });
  const left = h('p', { class: 'small muted', style: 'margin:6px 0 0' });
  const err = h('p', { class: 'small err', role: 'alert' });
  const numEl = h('span', { class: 'num' });
  const draw = () => { preview.innerHTML = ''; preview.append(avatar(meCard(), 96)); idEl.textContent = MASK ? MASK.id : '…'; numEl.textContent = MASK ? '#' + MASK.num : ''; left.textContent = MASK ? t('renamesLeft', MASK.renamesLeft) : ''; nameIn.value = MASK ? MASK.name : ''; mark(); };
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
      h('div', { class: 'row-in' }, nameIn, numEl, h('button', { class: 'btn btn-primary btn-sm', text: t('saveName'), onclick: saveName })), left, err),
    h('div', { class: 'card', style: 'margin-top:14px' }, h('h3', { text: t('colorPick') }), colors, h('h3', { style: 'margin-top:16px', text: t('avatarPick') }), grid)));
  draw();
  if (!MASK) ensureMask().then(draw);
}

/** The mask card (tap an avatar or a name): avatar, Mask ID, bio, then Message (friends) or Add friend, Block, Report —
 *  and Remove for a group's owner. `actions` gives the place-specific ones (report / block / kick). */
const friendByMask = (id) => id && state.friends.find((f) => f.nick && f.nick.toLowerCase() === String(id).toLowerCase());
function maskCard(who, actions = {}) {
  if (!who || !who.nick || (MASK && who.nick === MASK.id)) return;
  const bio = h('p', { class: 'small muted mask-bio' });
  const fr = friendByMask(who.nick);
  if (/#\d{4}$/.test(who.nick)) fetch((config.api || '') + '/api/mask/peek', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, mask: who.nick }) })
    .then((r) => r.json()).then((r) => { if (r && r.ok && r.card && r.card.bio) bio.textContent = '“' + r.card.bio + '”'; }).catch(() => {});
  return modal((box, close) => box.append(h('div', { class: 'mask-card' }, avatar(who, 72), h('div', { class: 'mask-id', text: maskName(who.nick) }), maskNum(who.nick) ? h('div', { class: 'mask-num', text: maskNum(who.nick) }) : null, fr ? h('span', { class: 'badge-friend', text: t('friendBadge') }) : null, bio),
    h('div', { class: 'list' },
      fr ? h('button', { class: 'item', type: 'button', onclick: () => { close(); openFriendChat(fr); } }, '💬 ', t('message')) : null,
      fr ? h('button', { class: 'item call-allow', type: 'button', onclick: () => { close(); calls().oneStep(fr); } }, '📞 ', calls().perm(fr.friend).mine ? t('callsTurnOff', fr.nick) : t('callsTurnOn', fr.nick), h('small', { class: 'muted', text: ' · ' + calls().statusLine(fr) }))
        : null,
      fr ? null
        : h('button', { class: 'item', type: 'button', onclick: () => { const fs = ensureFriendSocket(); if (fs) fs.send({ t: 'friend_req', mask: who.nick }); close(); } }, h('span', { class: 'ic-svg', svg: ICON_PERSON_PLUS }), ' ', t('addFriend')),
      h('button', { class: 'item', type: 'button', onclick: () => { close(); (actions.invite || (() => pickGroupThen((g) => sendGroupInvite(g, { mask: who.nick }))))(); } }, '➕ ', t('inviteToGroup')),
      actions.makeOwner ? h('button', { class: 'item', type: 'button', onclick: () => { close(); actions.makeOwner(); } }, '👑 ', t('makeOwner')) : null,
      actions.report ? h('button', { class: 'item', type: 'button', onclick: () => { close(); actions.report(); } }, '⚑ ', t('report')) : null,
      actions.block ? h('button', { class: 'item danger', type: 'button', onclick: () => { close(); actions.block(); } }, '⛔ ', t('block')) : null,
      actions.mute ? h('button', { class: 'item', type: 'button', onclick: () => { close(); actions.mute.run(); } }, actions.mute.on ? '🔊 ' : '🔇 ', actions.mute.on ? t('unmuteMember') : t('muteMember')) : null,
      actions.kick ? h('button', { class: 'item danger', type: 'button', onclick: () => { close(); actions.kick(); } }, '🚪 ', t('removeMember')) : null),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', text: t('back'), onclick: () => close() }))));
}
function applyWall() { const w = settings.get('wallpaper') || 'dots'; if (w === 'dots') document.documentElement.removeAttribute('data-wall'); else document.documentElement.setAttribute('data-wall', w); }
function wallpaperSheet() {
  const W = [['dots', t('wallDots')], ['doodles', t('wallDoodles')], ['gradient', t('wallGradient')], ['plain', t('wallPlain')], ['beige', t('wallBeige')]];
  modal((box, close) => { const tiles = h('div', { class: 'wall-tiles', role: 'radiogroup', 'aria-label': t('wallpaper') }, ...W.map(([id, label]) => h('button', { type: 'button', role: 'radio', class: 'wall-tile', 'data-w': id, 'aria-checked': String((settings.get('wallpaper') || 'dots') === id), text: label,
    onclick: () => { settings.set('wallpaper', id); applyWall(); tiles.querySelectorAll('.wall-tile').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.w === id))); ga('stranger_wallpaper', { wall: id }); } })));
    box.append(h('h3', { text: t('wallpaper') }), h('p', { class: 'small muted', text: t('wallHint') }), tiles, h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', text: t('done'), onclick: () => close() }))); }, 'sheet');
}
export function applyTheme() { applyWall(); const th = settings.get('theme'); if (th === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', th); }

// test hook (Playwright): drop the current chat's socket as a phone would when it locks — the chat must resume
// (the socket dies like on a locked phone; the page notices — as it does on unlock / back online — and reconnects)
window.__strangerTest = { nav: () => ({ stack: navStack.length, queue: navQueue, busy: navBusy, state: history.state, view, inConvo: root.classList.contains('in-convo') }), dropChat() { const s = rc && rc.active() && [...live].find((x) => x.ws && /\/ws\/chat\//.test(x.ws.url)); if (s) s.kill(); return !!s; }, dropAll() { let n = 0; live.forEach((x) => { if (x.ws && x.ws.readyState === 1) { x.kill(); n++; } }); return n; } };

// ══════════ entry (called by the home page after the 18+ rules were accepted) ══════════
export async function start(opts = {}) {
  applyTheme();
  // /confess (a shared link, Facebook, a typed URL): the Chat home goes UNDER it, so Back always lands at home, never off the site
  const cfStart = false;   // (Confess is retired)
  const cfQ = new URLSearchParams(location.search), cfSource = cfQ.get('ref') === 'share' ? 'share' : cfQ.get('from') === 'remind' ? 'remind' : opts.source || 'link';
  if (cfStart) try { history.replaceState(null, '', homePath()); } catch (_) {}
  navInit();   // the back button / gesture stays inside the app
  if ((opts.view === 'knock' || opts.view === 'leave') && (opts.link || opts.code || opts.mask)) VISITOR = { link: opts.link || opts.mask || opts.code, mask: opts.mask || '', code: opts.code || '', handle: opts.handle || '' };
  view = opts.view === 'home' || opts.view === 'confess' ? 'chat' : opts.view || 'chat';
  shell();
  viewEl().append(h('div', { class: 'waiting' }, h('div', { class: 'spinner' }), h('p', { class: 'muted', text: t('connecting') })));
  // Boot watchdog: never an endless spinner. Each step has its own time limit; if the app isn't up in 8 s, say so and offer Retry.
  let step = 'config', booted = false;
  const dog = setTimeout(() => {
    if (booted) return;
    console.warn('[stranger] boot stuck at step:', step);
    ga('stranger_boot_fail', { step });
    const v = viewEl(); if (!v) return;
    v.innerHTML = '';
    v.append(h('div', { class: 'waiting boot-fail', role: 'alert' }, h('p', { class: 'big', text: '⚠️' }), h('p', { text: t('cantConnect') }), h('p', { class: 'small muted', text: t('bootStep', step) }),
      h('button', { class: 'btn btn-primary', text: t('retry'), onclick: () => location.reload() })));
  }, 8000);
  const limit = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise((r) => setTimeout(r, ms))]);
  // Fast boot (< 2 s): the chat list renders at once from what this device already knows (the last config, the Mask);
  // the fresh config, the Mask and the friend socket arrive in the background and update the screen when they land.
  const cached = LS.get('stranger_config');
  if (cached && cached.configured && cached.ws) config = config || cached;
  const fresh = loadConfig().then((c) => { if (c && c.configured) { LS.set('stranger_config', c); refreshLiveCounts(); } return c; });
  if (!config) await limit(fresh, 6000);   // the very first visit: the config is needed once
  if (!config || !config.configured) { booted = true; clearTimeout(dog); go(view, { force: true }); return toast(t('connError'), 4000); }
  step = 'storage';
  await limit(claimStorage(DEVICE), 400);    // chats kept here belong to this identity only (never blocks the app)
  step = 'friends';
  booted = true; clearTimeout(dog);
  // the Mask (made on the first visit) — in the background; the header / Me / "You are …" update when it arrives
  const hadMask = !!MASK;
  // (a visitor: the Mask is made quietly — a live-chat request needs it — but no account screens and no friend socket)
  const maskReady = ensureMask().then(() => { if (VISITOR) return; refreshMeTab(); if (!hadMask && MASK && view === 'chat' && !current && !(rc && rc.mounted) && !state.openFriend) go('chat', { force: true }); });
  if (!VISITOR) ensureFriendSocket();   // friend requests, messages and notices arrive live
  else if (!hadMask) await limit(maskReady, 6000);
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('group')) {   // from a /g/ or /j/ page (or an older #group= link): straight into the group
    const [gid, code] = hash.get('group').split('.');
    if (code) keepGroup(gid, { code, title: (LS.get('stranger_group_' + gid) || {}).title || t('privateGroup') });
    const ref = new URLSearchParams(location.search).get('ref') || '';
    try { history.replaceState(null, '', location.pathname); } catch (_) {}
    return openRoom({ group: gid, source: /^(glink|jlink)$/.test(ref) || !ref ? 'link' : 'invite' });
  }
  if (hash.get('add')) { history.replaceState(null, '', location.pathname); toast(t('friendLinksGone'), 5000); }
  if (location.hash === '#notifications') { history.replaceState(null, '', location.pathname); go('chat', { force: true }); return openNotices(); }
  if (opts.view === 'rooms' && ROOMS.includes(opts.room)) return openRoom({ room: opts.room });
  if (opts.view === 'own' || new URLSearchParams(location.search).get('own')) { try { history.replaceState(null, '', location.pathname); } catch (_) {} go('chat', { force: true }); return makeOwnLink('link'); }   // ✨ "নিজের লিংক বানাও" on someone's link page
  if (opts.view === 'leave' && opts.link) { go('chat', { force: true }); return leaveMessage(opts.link); }   // 💌 straight to the message box (the app behind it)
  if (opts.view === 'knock' && !opts.mask && opts.code) {   // /m/<code>: the short link → the Mask behind it
    const r = await fetch((config.api || '') + '/api/mask/peek', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: DEVICE, age: 18, code: opts.code }) }).then((x) => x.json()).catch(() => null);
    if (!r || !r.ok || !r.card) { toast(t('linkGone')); return go('chat', { force: true }); }
    return knockOn(r.card.id.replace('#', '-'), '', '', opts.handle || r.card.handle || '');
  }
  if (opts.view === 'knock') return knockOn(opts.mask, '', '', opts.handle || '');
  setInterval(async () => { if (document.visibilityState === 'visible' && !root.classList.contains('in-convo')) { await loadConfig(); refreshLiveCounts(); } }, 30000);   // the live count in the header
  if (opts.autostart && !cfStart) return startMatching();
  go(view, { force: true });
  // ✏️ my private nicknames from my account (the same on all my apps); a list on screen redraws with them
  Nicks.onNicks(() => { if (!root.classList.contains('in-convo') && (view === 'chat' || view === 'link' || view === 'friends')) go(view, { force: true }); });
  Nicks.syncNicks(amsgApi);
  // 📲 a scanned "Move my account" QR (…/app#move=CODE — the code never reaches a server log): ask, then bring it in
  { const p = LS.get('stranger_mv_pending'); if (p && p.code && Date.now() - (p.at || 0) < 10 * 60000) setTimeout(() => claimMove(p.code, p), 600); else if (p) LS.del('stranger_mv_pending'); }   // a move that stopped half way: finish it
  const mv = (location.hash.match(/^#move=([A-Za-z0-9-]{8,12})$/) || [])[1];
  if (mv) { try { history.replaceState(history.state, '', location.pathname + location.search); } catch (_) {}
    const bn = getLang() === 'bn';
    confirmBox(bn ? 'এই account এখানে আনবে?' : 'Bring that account here?', bn ? 'একই নাম, Guess Me লিংক আর ইনবক্স এই app-এ চলে আসবে। কিছুই মুছবে না।' : 'The same name, Guess Me link and inbox will open in this app. Nothing is deleted.', bn ? 'হ্যাঁ, আনো' : 'Yes, bring it', t('cancel')).then((ok) => { if (ok) claimMove(mv); });
  }
}
