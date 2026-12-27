// Stranger — the 😊 panel under the message box: "😊 Emoji | 🐱 Stickers". Emoji: search (English, Banglish, Bangla),
// Recent, categories, skin tones. Stickers: our own pack. Tapping an emoji types it into the box (the keyboard stays shut
// so the panel stays); tapping a sticker sends it. The panel sits in the composer, above the box — it pushes the
// messages up instead of covering them, and closes when the keyboard opens (the box gets focus).
import { CATEGORIES, searchEmoji, recentEmoji, skinTone, withTone } from './emoji.js';

/**
 * @param {{ h: Function, t: Function, lang: () => string, stickers: Record<string, { label: string, svg: string }>,
 *           onEmoji: (e: string) => void, onSticker: (id: string) => void }} o
 */
export function emojiPanel(o) {
  const { h, t } = o;
  const bn = () => o.lang() === 'bn';
  let tab = 'emoji', cat = 'recent';
  const body = h('div', { class: 'ep-body', role: 'tabpanel' });
  const search = h('input', { type: 'search', class: 'ep-search', placeholder: t('emojiSearch'), 'aria-label': t('emojiSearch'), enterkeyhint: 'search', autocomplete: 'off' });
  const toneBtn = h('button', { type: 'button', class: 'ep-tone', 'aria-label': t('skinTone'), title: t('skinTone'), text: '👋' + skinTone.get() });
  const cats = h('div', { class: 'ep-cats', role: 'tablist', 'aria-label': t('emojiCategories') });
  const tabs = h('div', { class: 'ep-tabs', role: 'tablist' },
    h('button', { type: 'button', role: 'tab', class: 'ep-tab', 'data-tab': 'emoji', 'aria-selected': 'true', text: '😊 ' + t('emojiTab'), onclick: () => setTab('emoji') }),
    h('button', { type: 'button', role: 'tab', class: 'ep-tab', 'data-tab': 'stickers', 'aria-selected': 'false', text: '🐱 ' + t('stickers'), onclick: () => setTab('stickers') }));
  const top = h('div', { class: 'ep-top' }, search, toneBtn);
  const el = h('div', { class: 'emoji-panel' }, tabs, top, cats, body);

  const pick = (item) => { const e = withTone(item, skinTone.get()); recentEmoji.add(e); o.onEmoji(e); };
  const grid = (items, label) => h('div', { class: 'ep-sec' }, label ? h('div', { class: 'ep-label', text: label }) : null,
    h('div', { class: 'ep-grid' }, ...items.map((it) => h('button', { type: 'button', class: 'ep-e', text: withTone(it, skinTone.get()), 'aria-label': (it.k || '').split(' ')[0] || it.e, onclick: () => pick(it) }))));
  function drawCats() {
    cats.innerHTML = '';
    const all = [{ id: 'recent', icon: '🕘', en: 'Recent', bn: 'সাম্প্রতিক' }, ...CATEGORIES];
    for (const c of all) cats.append(h('button', { type: 'button', role: 'tab', class: 'ep-cat', 'aria-selected': String(c.id === cat), 'aria-label': bn() ? c.bn : c.en, title: bn() ? c.bn : c.en, text: c.icon, onclick: () => { cat = c.id; search.value = ''; draw(); } }));
  }
  function draw() {
    body.innerHTML = '';
    top.hidden = cats.hidden = tab !== 'emoji';
    if (tab === 'stickers') {
      body.append(h('div', { class: 'stickers' }, ...Object.entries(o.stickers).map(([id, s]) =>
        h('button', { type: 'button', 'aria-label': s.label, title: s.label, svg: s.svg, onclick: () => o.onSticker(id) }))));
      return;
    }
    drawCats();
    const q = search.value.trim();
    if (q) { const r = searchEmoji(q); body.append(r.length ? grid(r) : h('p', { class: 'small muted ep-none', text: t('emojiNone') })); return; }
    if (cat === 'recent') {
      const rec = recentEmoji.get().map((e) => ({ e, k: '', tone: false }));
      body.append(rec.length ? grid(rec, bn() ? 'সাম্প্রতিক' : 'Recent') : h('p', { class: 'small muted ep-none', text: t('emojiNoRecent') }));
      body.append(grid(CATEGORIES[0].items.slice(0, 32), bn() ? CATEGORIES[0].bn : CATEGORIES[0].en));
      return;
    }
    const c = CATEGORIES.find((x) => x.id === cat) || CATEGORIES[0];
    body.append(grid(c.items, bn() ? c.bn : c.en));
  }
  function setTab(v) { tab = v; el.querySelectorAll('.ep-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === v))); draw(); }
  search.addEventListener('input', draw);
  toneBtn.addEventListener('click', () => {
    const tones = skinTone.all;
    const row = h('div', { class: 'ep-tones', role: 'radiogroup', 'aria-label': t('skinTone') }, ...tones.map((x) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(x === skinTone.get()), text: '👋' + x,
      onclick: () => { skinTone.set(x); toneBtn.textContent = '👋' + x; row.remove(); draw(); } })));
    const old = el.querySelector('.ep-tones'); if (old) return old.remove();
    top.after(row);
  });
  draw();
  return { el, refresh: draw, setTab, get tab() { return tab; } };
}
