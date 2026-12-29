// 👀 Guess Me — the anonymous chat link, as one shared piece: the name, the words, the logo, the night card (the box on
// the Chat page + the hero of the Guess Me tab), the "How it works" strip, the inbox tabs with a sliding pill and the empty
// states. Used by the Stranger app (twostrangerbd.parafree.app) AND by guessme.parafree.app (the same app in "Guess Me" mode),
// so there is one codebase, never two copies. Plain DOM, no framework.
//
// The brand name lives here ONCE (GM.name) so it can be changed later. Always two words: "Guess Me".

export const GM = {
  name: 'Guess Me',
  host: 'guessme.parafree.app',          // the link people copy: guessme.parafree.app/<name> (no https:// in anything shown)
  tagline: {
    en: 'Anonymous chat link — friends text you, you guess who 👀',
    bn: 'Anonymous chat link — বন্ধুরা নাম ছাড়া chat করবে, তুমি guess করবে কে 👀',
  },
};

export const GMS = {
  bn: {   // mostly Bangla, with the app words people actually use in English (link, bio, story, inbox, chat, message, share…)
    short: 'Anonymous chat link — তুমি guess করবে কে',
    line: 'বন্ধুরা নাম না জানিয়ে তোমার সাথে chat করবে — তুমি guess করবে কে 👀',
    make: '✨ নিজের link বানাও', making: 'বানানো হচ্ছে…',
    story: '📸 Share to story', bio: '📝 Copy for bio', inbox: '💌 Inbox', change: '✏️ নাম বদলাও',
    copy: 'Copy', copied: 'Copy হয়েছে ✓', tapCopy: 'Tap করে copy করো',
    also: 'guessme.parafree.app-এও খুলতে পারো — একই link, একই inbox',
    how: 'কীভাবে কাজ করে?',
    steps: [['🔗', 'Link বানাও', 'এক tap-এ — নাম বা sign-up লাগবে না'], ['📸', 'Story বা bio-তে দাও', 'Facebook, Instagram, WhatsApp'], ['👀', 'Anonymous chat পাও', 'বন্ধুরা নাম ছাড়া লিখবে — তুমি guess করো কে']],
    empty: {
      chat: ['এখনো কোনো chat নেই', 'Link-টা story-তে দাও — কেউ chat শুরু করলে এখানে দেখবে।'],
      msg: ['এখনো কোনো message নেই', 'তুমি offline থাকলে বন্ধুরা এখানে anonymous message রেখে যাবে।'],
      req: ['এখন কোনো request নেই', 'কেউ তোমার link থেকে live chat করতে চাইলে এখানে আসবে।'],
    },
    share: '📸 Link share করো',
  },
  en: {
    short: 'Anonymous chat link — you guess who',
    line: 'Friends chat with you without telling their name — you guess who 👀',
    make: '✨ Make my link', making: 'Making it…',
    story: '📸 Share to story', bio: '📝 Copy for bio', inbox: '💌 Inbox', change: '✏️ Change name',
    copy: 'Copy', copied: 'Copied ✓', tapCopy: 'Tap to copy',
    also: 'Also at guessme.parafree.app — same link, same inbox',
    how: 'How it works',
    steps: [['🔗', 'Make your link', 'One tap — no name, no sign-up'], ['📸', 'Put it in your story or bio', 'Facebook, Instagram, WhatsApp'], ['👀', 'Get anonymous chats', 'Friends write without their name — you guess who']],
    empty: {
      chat: ['No chats yet', 'Put your link in your story — chats people start show up here.'],
      msg: ['No messages yet', 'When you’re offline, friends leave anonymous messages here.'],
      req: ['No requests right now', 'When someone wants a live chat from your link, it shows up here.'],
    },
    share: '📸 Share your link',
  },
};
export const gmStr = (lang) => GMS[lang === 'bn' ? 'bn' : 'en'];

let gid = 0;
/** the Guess Me logo: a green speech bubble with two curious eyes and a coral "?" (our own mark, brand colours) */
export function gmLogo(size = 40) {
  const id = 'gmg' + (++gid);
  return `<svg class="gm-logo" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fd39a"/><stop offset="1" stop-color="#2d6a4f"/></linearGradient></defs>`
    + `<path d="M15 9h33a11 11 0 0 1 11 11v17a11 11 0 0 1-11 11H31l-12 10v-10h-4A11 11 0 0 1 4 37V20A11 11 0 0 1 15 9z" fill="url(#${id})"/>`
    + `<ellipse cx="22.5" cy="28" rx="7" ry="8" fill="#fff"/><ellipse cx="40.5" cy="28" rx="7" ry="8" fill="#fff"/>`
    + `<circle cx="25.5" cy="29.5" r="3.6" fill="#13261e"/><circle cx="43.5" cy="29.5" r="3.6" fill="#13261e"/><circle cx="26.6" cy="28.2" r="1.1" fill="#fff"/><circle cx="44.6" cy="28.2" r="1.1" fill="#fff"/>`
    + `<circle cx="53" cy="12" r="10" fill="#f4845f" stroke="#fff" stroke-width="2.5"/>`
    + `<path d="M49.6 9.6a3.6 3.6 0 1 1 5.2 3.2c-1.1.6-1.6 1.2-1.6 2.3" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="53.2" cy="18.4" r="1.5" fill="#fff"/></svg>`;
}

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
/** a light "press" buzz where phones support it (never on desktop, never with reduced motion) */
export const buzz = (ms = 8) => { try { if (!reduced() && navigator.vibrate && matchMedia('(pointer: coarse)').matches) navigator.vibrate(ms); } catch (_) {} };
/** a small confetti burst from a point (CSS only, removed after) */
export function confetti(from) {
  if (reduced() || !from || !from.getBoundingClientRect) return;
  const r = from.getBoundingClientRect(), box = el('div', { class: 'gm-confetti', 'aria-hidden': 'true' });
  box.style.left = (r.left + r.width / 2) + 'px'; box.style.top = (r.top + r.height / 2) + 'px';
  const cols = ['#5fd39a', '#f4845f', '#ffd166', '#ffffff', '#9b8cff'];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, d = 38 + (i % 3) * 16;
    box.append(el('i', { style: `--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 12}px;background:${cols[i % cols.length]};animation-delay:${(i % 4) * 18}ms` }));
  }
  document.body.append(box); setTimeout(() => box.remove(), 900);
}
const sky = (n = 16) => el('span', { class: 'gm-sky', 'aria-hidden': 'true' }, ...Array.from({ length: n }, (_, i) => el('i', { style: `left:${(i * 53 + 7) % 100}%;top:${(i * 37 + 11) % 92}%;animation-delay:${(i % 6) * 0.5}s` })));

/** the link pill: big, bold, tap = copy (shine sweep + morph to ✓ + confetti) */
export function linkPill({ lang, link, onCopy, big = false }) {
  const S = gmStr(lang);
  const tag = el('span', { class: 'gm-pill-tag', text: S.copy });
  const b = el('button', { type: 'button', class: 'gm-pill' + (big ? ' big' : ''), 'aria-label': S.tapCopy + ': ' + link },
    el('span', { class: 'gm-pill-url', text: link }), tag);
  b.addEventListener('click', async () => {
    buzz(); b.classList.remove('shine'); void b.offsetWidth; b.classList.add('shine', 'done'); tag.textContent = '✓';
    confetti(b);
    try { await onCopy(); } catch (_) {}
    setTimeout(() => { b.classList.remove('done'); tag.textContent = S.copy; }, 1800);
  });
  return b;
}

/**
 * The Guess Me night card. variant 'box' = the box on the Chat page (same size as the old night card);
 * 'hero' = the top of the Guess Me tab (bigger pill, glowing Share to story, How it works).
 * has = the person already has a link. Callbacks do the real work (copy, story, bio, inbox, change name, make).
 */
export function gmCard({ lang, variant = 'box', has, link, badge = 0, also = false, on }) {
  const S = gmStr(lang), hero = variant === 'hero';
  const head = el('div', { class: 'gm-head' }, el('span', { class: 'gm-mark', html: gmLogo(hero ? 46 : 38) }),
    el('span', { class: 'gm-titles' }, el(hero ? 'h2' : 'b', { class: 'gm-name', text: '👀 ' + GM.name }), el('small', { class: 'gm-tag', text: S.short })));
  const card = el('section', { class: 'gm-card gm-' + variant + (has ? ' has' : ' new'), 'aria-label': GM.name }, sky(hero ? 22 : 16), el('span', { class: 'gm-glow', 'aria-hidden': 'true' }), head,
    el('p', { class: 'gm-line', text: S.line }));
  const press = (fn) => (e) => { buzz(); fn(e); };
  if (has) {
    card.append(linkPill({ lang, link, onCopy: on.copy, big: hero }));
    const badgeEl = el('span', { class: 'gm-badge inbox-badge tab-badge', hidden: !badge, text: badge > 99 ? '99+' : String(badge || '') });
    if (hero) {
      card.append(el('button', { type: 'button', class: 'gm-btn gm-main gm-story', onclick: press(on.story) }, el('span', { text: S.story })),
        el('div', { class: 'gm-acts two' },
          el('button', { type: 'button', class: 'gm-btn gm-sec gm-bio', onclick: press(on.bio), text: S.bio }),
          el('button', { type: 'button', class: 'gm-btn gm-sec gm-edit', onclick: press(on.edit), text: S.change })));
    } else {
      card.append(el('div', { class: 'gm-acts' },
        el('button', { type: 'button', class: 'gm-btn gm-main gm-story', onclick: press(on.story), text: S.story }),
        el('button', { type: 'button', class: 'gm-btn gm-sec gm-bio', onclick: press(on.bio), text: S.bio }),
        el('button', { type: 'button', class: 'gm-btn gm-sec gm-inbox', onclick: press(on.inbox) }, S.inbox, ' ', badgeEl),
        el('button', { type: 'button', class: 'gm-btn gm-text gm-edit', onclick: press(on.edit), text: S.change })));
    }
  } else {
    const mk = el('button', { type: 'button', class: 'gm-btn gm-main gm-make', text: S.make });
    mk.addEventListener('click', async () => { buzz(12); mk.disabled = true; mk.textContent = S.making; try { await on.make(); } finally { if (mk.isConnected) { mk.disabled = false; mk.textContent = S.make; } } });
    card.append(mk);
  }
  if (hero && also) card.append(el('p', { class: 'gm-also', text: S.also }));
  return card;
}

/** "How it works" — 3 steps, collapsible (open the first time, then closed) */
export function howItWorks(lang, { open = false } = {}) {
  const S = gmStr(lang);
  const d = el('details', { class: 'gm-how' }, el('summary', { text: S.how }),
    el('ol', { class: 'gm-steps' }, ...S.steps.map(([ic, t1, t2], i) => el('li', { style: `--i:${i}` }, el('span', { class: 'gm-step-ic', text: ic }), el('span', {}, el('b', { text: t1 }), el('small', { text: t2 }))))));
  if (open) d.open = true;
  return d;
}

/** segmented tabs with a pill that slides to the selected one. items: [[key, label]]; onPick(key) */
export function segTabs({ items, sel, onPick, label }) {
  const pill = el('span', { class: 'gm-seg-pill', 'aria-hidden': 'true' });
  const box = el('div', { class: 'lci-tabs gm-seg', role: 'tablist', 'aria-label': label || '' }, pill);
  const move = () => { const b = box.querySelector('[aria-selected="true"]'); if (!b) return; pill.style.width = b.offsetWidth + 'px'; pill.style.transform = `translateX(${b.offsetLeft}px)`; };
  for (const [k, text] of items) {
    box.append(el('button', { type: 'button', role: 'tab', class: 'lci-tab', 'data-t': k, 'aria-selected': String(k === sel), onclick: () => { buzz(); box.querySelectorAll('.lci-tab').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.t === k))); move(); onPick(k); } },
      el('span', { text }), el('span', { class: 'lci-badge', 'data-lcbadge': k, hidden: true })));
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(move) : null;
  if (ro) ro.observe(box); else setTimeout(move, 0);
  requestAnimationFrame(move);
  box.select = (k) => { box.querySelectorAll('.lci-tab').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.t === k))); move(); };
  return box;
}

/** a friendly empty state: a small drawing + two lines + "Share your link" */
export function emptyState(lang, kind, onShare) {
  const S = gmStr(lang), [t1, t2] = S.empty[kind] || S.empty.chat;
  return el('div', { class: 'gm-empty lc-empty' }, el('span', { class: 'gm-empty-art', html: gmLogo(64) }), el('b', { text: t1 }), el('p', { class: 'small muted', text: t2 }),
    onShare ? el('button', { type: 'button', class: 'gm-btn gm-sec gm-empty-share', text: S.share, onclick: () => { buzz(); onShare(); } }) : null);
}
