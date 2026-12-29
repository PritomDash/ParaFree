// 📲 Install the app (PWA) — one module for the landing page and the app.
//  · Android / Chrome / Edge desktop: the native dialog (the beforeinstallprompt event, kept in window.__strangerInstall by index.html)
//  · iPhone / iPad: a small sheet with 3 illustrated steps (Share ⬆️ → "Add to Home Screen" → Add)
//  · Facebook / Messenger / Instagram (and other in-app browsers): they can't install → "open in Chrome/Safari" + Copy link
//  · already installed (display-mode: standalone) or after appinstalled: every install button hides
// GA4: install_button_clicked { where }, install_prompt_shown { method }, app_installed

const UA = () => navigator.userAgent || '';
export const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
export const isInApp = (ua = UA()) => /FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|musical_ly|BytedanceWebview/i.test(ua);
export const isIOS = (ua = UA()) => /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
/** 'installed' | 'inapp' | 'prompt' | 'ios' | 'manual' (a browser that installs from its own menu, or the event hasn't come yet) */
export function installState() {
  if (isStandalone() || localStorage.getItem('stranger_installed') === '1' && !window.__strangerInstall) return 'installed';
  if (isInApp()) return 'inapp';
  if (window.__strangerInstall) return 'prompt';
  if (isIOS()) return 'ios';
  return 'manual';
}

const TXT = {
  en: {
    title: 'Install Stranger', iosLead: 'On iPhone / iPad, in Safari:', s1: 'Tap Share', s2: 'Tap “Add to Home Screen”', s3: 'Tap Add',
    iosNote: 'Stranger opens from your Home Screen like an app. Free, under 1 MB, no App Store.',
    inappTitle: 'Open in Chrome or Safari to install', inappBody: 'Facebook, Messenger and Instagram can’t install apps from their own browser. Copy the link, open it in Chrome (Android) or Safari (iPhone), then tap “Install app”.',
    inappMenu: 'Or tap ⋮ / ••• at the top and choose “Open in browser”.', copy: 'Copy link', copied: 'Link copied ✓',
    manualBody: 'Open your browser menu (⋮) and choose “Install app” or “Add to Home screen”.', close: 'Close',
    installedTitle: 'Already installed ✅', installedBody: 'The app is already on this device — open it from your Home Screen or app list.',
  },
  bn: {
    title: 'Stranger ইনস্টল করো', iosLead: 'আইফোন / আইপ্যাডে, Safari-তে:', s1: 'Share চাপো', s2: '“Add to Home Screen” চাপো', s3: 'Add চাপো',
    iosNote: 'হোম স্ক্রিন থেকে অ্যাপের মতো খুলবে। ফ্রি, ১ MB-এর কম, App Store লাগবে না।',
    inappTitle: 'Chrome/Safari-তে খুলুন, তারপর ইনস্টল করুন', inappBody: 'Facebook, Messenger আর Instagram-এর ভেতরের ব্রাউজার থেকে অ্যাপ ইনস্টল হয় না। লিংকটা কপি করে Chrome (অ্যান্ড্রয়েড) বা Safari (আইফোন)-তে খুলুন, তারপর “অ্যাপ ইনস্টল করো” চাপুন।',
    inappMenu: 'অথবা ওপরে ⋮ / ••• চেপে “Open in browser” বেছে নিন।', copy: 'লিংক কপি করুন', copied: 'লিংক কপি হয়েছে ✓',
    manualBody: 'ব্রাউজারের মেনু (⋮) খুলে “Install app” বা “Add to Home screen” বেছে নাও।', close: 'বন্ধ করো',
    installedTitle: 'অ্যাপ আগেই ইনস্টল করা আছে ✅', installedBody: 'এই ডিভাইসে অ্যাপটা আছে — হোম স্ক্রিন বা অ্যাপ লিস্ট থেকে খোলো।',
  },
};
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  for (const c of kids) if (c != null) e.append(c);
  return e;
};
const track = (ga, name, params) => { try { (ga || ((n, p) => window.gtag && window.gtag('event', n, p)))(name, params || {}); } catch (_) {} };

// small line icons for the iPhone steps (no emoji in the pictures, so nothing shows as boxes)
const SVG_NS = 'http://www.w3.org/2000/svg';
const icon = (d) => { const s = document.createElementNS(SVG_NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '26'); s.setAttribute('height', '26'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = d; return s; };
const ICON_SHARE = '<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>';
const ICON_ADD = '<rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
const ICON_OK = '<path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';

/** the sheet (own DOM, works on the landing page before the app has loaded) */
function sheet(lang, build, name) {
  const prev = document.querySelector('.inst-bg'); if (prev) prev.remove();
  const box = el('div', { class: 'inst-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'instT' });
  const bg = el('div', { class: 'inst-bg', onclick: (e) => { if (e.target === bg) close(); } }, box);
  const esc = (e) => { if (e.key === 'Escape') close(); };
  function close() { bg.remove(); document.removeEventListener('keydown', esc); }
  const T0 = TXT[lang] || TXT.en, nm = name || 'Stranger';
  build(box, close, nm === 'Stranger' ? T0 : { ...T0, title: T0.title.replace('Stranger', nm), iosNote: T0.iosNote.replace('Stranger', nm) });
  document.body.append(bg); document.addEventListener('keydown', esc);
  const f = box.querySelector('button'); if (f) f.focus();
  return { close, box };
}

/** the "📲 Install app" tap. → 'accepted' | 'dismissed' | 'ios' | 'inapp' | 'manual' | 'installed' */
/** The browser's install event can come a few seconds after the page loads. A tap before it waits for it (up to 3.5 s,
 *  still inside the tap's user activation, so the real install dialog can open) instead of falling back to steps. */
export function waitInstallEvent(ms = 3500) {
  if (window.__strangerInstall) return Promise.resolve(window.__strangerInstall);
  return new Promise((res) => {
    const on = (e) => { clearTimeout(tm); window.__strangerInstall = e; res(e); };
    const tm = setTimeout(() => { removeEventListener('beforeinstallprompt', on); res(window.__strangerInstall || null); }, ms);
    addEventListener('beforeinstallprompt', on, { once: true });
  });
}
/** the browser never sends the install event when the app is already installed: say so instead of showing steps */
export async function alreadyInstalled() { try { return !!(navigator.getInstalledRelatedApps && (await navigator.getInstalledRelatedApps()).length); } catch (_) { return false; } }
export async function openInstall(where = 'menu', { lang = 'en', ga, url = location.origin + '/', name = 'Stranger' } = {}) {
  let st = installState();
  // The native prompt is handled synchronously by landing-page click handlers. Waiting here for a late
  // beforeinstallprompt event would consume the user's activation and make prompt() fail in Chromium.
  track(ga, 'install_button_clicked', { where, state: st });
  if (st === 'installed') { hideInstallButtons(); return 'installed'; }
  if (st === 'prompt') {
    const e = window.__strangerInstall; window.__strangerInstall = null;
    track(ga, 'install_prompt_shown', { method: 'native', where });
    try { e.prompt(); const r = await e.userChoice; if (r && r.outcome === 'accepted') markInstalled(ga, 'prompt'); return r ? r.outcome : 'dismissed'; } catch (_) { return 'dismissed'; }
  }
  track(ga, 'install_prompt_shown', { method: st, where });
  if (st === 'inapp') {
    sheet(lang, (box, close, T) => box.append(
      el('h3', { id: 'instT', text: '📲 ' + T.inappTitle }), el('p', { class: 'inst-p', text: T.inappBody }), el('p', { class: 'inst-p muted small', text: T.inappMenu }),
      el('div', { class: 'inst-row' },
        el('button', { type: 'button', class: 'btn btn-ghost', text: T.close, onclick: close }),
        el('button', { type: 'button', class: 'btn btn-primary inst-copy', text: '🔗 ' + T.copy, onclick: async (ev) => {
          const b = ev.currentTarget; let ok = false;
          try { await navigator.clipboard.writeText(url); ok = true; } catch (_) {
            try { const ta = el('textarea', { readonly: '' }); ta.value = url; ta.style.cssText = 'position:fixed;opacity:0'; document.body.append(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (__) {}
          }
          if (ok) b.textContent = T.copied;
        } }))), name);
    return 'inapp';
  }
  if (st === 'ios') {
    sheet(lang, (box, close, T) => box.append(
      el('h3', { id: 'instT', text: '📲 ' + T.title }), el('p', { class: 'inst-p muted', text: T.iosLead }),
      el('ol', { class: 'inst-steps' },
        el('li', {}, el('span', { class: 'inst-ic' }, icon(ICON_SHARE)), el('span', { class: 'inst-n', text: '1' }), el('span', { text: T.s1 + ' ⬆️' })),
        el('li', {}, el('span', { class: 'inst-ic' }, icon(ICON_ADD)), el('span', { class: 'inst-n', text: '2' }), el('span', { text: T.s2 })),
        el('li', {}, el('span', { class: 'inst-ic' }, icon(ICON_OK)), el('span', { class: 'inst-n', text: '3' }), el('span', { text: T.s3 }))),
      el('p', { class: 'inst-p small muted', text: T.iosNote }),
      el('div', { class: 'inst-row' }, el('button', { type: 'button', class: 'btn btn-primary', text: T.close, onclick: close }))), name);
    return 'ios';
  }
  if (await alreadyInstalled()) {
    sheet(lang, (box, close, T) => box.append(el('h3', { id: 'instT', text: T.installedTitle }), el('p', { class: 'inst-p', text: T.installedBody }),
      el('div', { class: 'inst-row' }, el('button', { type: 'button', class: 'btn btn-primary', text: T.close, onclick: close }))), name);
    return 'installed';
  }
  sheet(lang, (box, close, T) => box.append(el('h3', { id: 'instT', text: '📲 ' + T.title }), el('p', { class: 'inst-p', text: T.manualBody }),
    el('div', { class: 'inst-row' }, el('button', { type: 'button', class: 'btn btn-primary', text: T.close, onclick: close }))), name);
  return 'manual';
}

export function hideInstallButtons() { document.querySelectorAll('[data-install]').forEach((x) => { x.hidden = true; }); document.querySelectorAll('.install-banner').forEach((x) => x.remove()); }
let installedOnce = false;
function markInstalled(ga, how) {
  try { localStorage.setItem('stranger_installed', '1'); } catch (_) {}
  hideInstallButtons();
  if (!installedOnce) { installedOnce = true; track(ga, 'app_installed', { method: how }); }
}
/** call once per page: hides the buttons in the installed app and after appinstalled */
export function wireInstall(ga) {
  if (isStandalone()) hideInstallButtons();
  window.addEventListener('appinstalled', () => markInstalled(ga, 'appinstalled'));
}
