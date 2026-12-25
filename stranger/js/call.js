// Stranger — friend voice calls (voice only, friends only, consent-first).
// Peer-to-peer WebRTC audio, encrypted end to end by DTLS-SRTP; the server only relays signalling (ring, offer/answer,
// ICE, accept/decline/end) and never receives or records audio. Public STUN only — no TURN relay: if the two networks
// can't connect directly within 10 s, the call ends with "Call couldn't connect on this network — try Wi-Fi".
// A call works only when BOTH friends turned on "Allow calls" for each other; either can turn it off at any time.

const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const RING_MS = 30000, CONNECT_MS = 10000;
const PHONE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>';
const LOCK = '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path fill="currentColor" d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-7-2a2 2 0 1 1 4 0v2h-4V7z"/></svg>';
export const ICON_PHONE = PHONE;

const newCallId = () => 'c' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4);
const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/**
 * @param {{ h: Function, t: Function, toast: Function, avatar: Function, send: (o: object) => boolean, friend: (key: string) => any,
 *   log: (friend: string, text: string) => void, ga: Function, changed: () => void, block: (f: any) => void, report: (f: any) => void,
 *   LS: any, beep?: Function }} d
 */
export function createCalls(d) {
  const { h, t } = d;
  let perms = {}, callsOn = true, quiet = null;
  let active = null;   // { friend, call, role, pc, stream, audio, el, status, timers, startAt, muted, speaker, pendingIce, ended }

  const perm = (f) => ({ mine: !!(perms[f] && perms[f].mine), theirs: !!(perms[f] && perms[f].theirs) });
  const both = (f) => { const p = perm(f); return p.mine && p.theirs && callsOn; };

  function setState(s) { perms = s.calls || {}; callsOn = s.callsOn !== false; quiet = s.quiet || null; d.changed(); }
  function setPerm(f, p) {
    const was = both(f);
    perms[f] = { mine: !!p.mine, theirs: !!p.theirs };
    if (!was && both(f)) d.log(f, '📞 ' + t('callsOnLine'));   // both sides see it
    d.changed();
  }
  const allow = (friend, on) => d.send({ t: 'call_allow', to: friend, on: !!on });
  const ask = (friend) => d.send({ t: 'call_ask', to: friend });
  /** ONE step: on for me — and, if the friend hasn't allowed yet, they get "<name> wants to turn on calls" [Allow] [Not now] */
  function oneStep(f) {
    const p = perm(f.friend);
    if (p.mine) { allow(f.friend, false); return d.toast(t('callsTurnedOff', f.nick)); }
    allow(f.friend, true);
    if (!p.theirs) { ask(f.friend); d.toast('📞 ' + t('callsAskedToast', f.nick), 3500); }
  }

  // ── the 📞 button for a friend chat header: bright when both allow, greyed with a lock (not clickable) otherwise ──
  function headerButton(f) {
    const b = h('button', { type: 'button', class: 'call-btn', svg: PHONE });
    const lock = h('span', { class: 'call-lock', svg: LOCK });
    b.append(lock);
    const draw = () => {
      const on = both(f.friend);
      b.classList.toggle('off', !on);
      lock.hidden = on;
      b.setAttribute('aria-label', on ? t('callFriend', f.nick) : t('callsOffTap'));
    };
    b.addEventListener('click', () => { if (both(f.friend)) return start(f); d.offer(f); });   // greyed: the same one-step flow
    draw();
    b.redraw = draw;
    return b;
  }
  /** the status line under "Allow calls from <name>" */
  function statusLine(f) {
    const p = perm(f.friend);
    if (!callsOn) return t('callsMasterOff');
    if (p.mine && p.theirs) return t('callsOnBoth');
    if (p.mine) return t('callsWaiting', f.nick);
    return t('callsBothNeeded');
  }

  // ── WebRTC ──
  async function mic() {
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1, sampleRate: 48000 }, video: false });
  }
  function makePeer() {
    const pc = new RTCPeerConnection({ iceServers: STUN });   // public STUN only — no TURN, so no media ever passes a server
    pc.onicecandidate = (e) => { if (e.candidate && active) d.send({ t: 'call_signal', to: active.friend, call: active.call, ice: { candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex } }); };
    pc.ontrack = (e) => { if (active) active.audio.srcObject = e.streams[0]; };   // played only once connected (never my own mic)
    pc.onconnectionstatechange = () => {
      if (!active || active.pc !== pc) return;
      if (pc.connectionState === 'connected') connected();
      if (pc.connectionState === 'failed') end('failed', { tell: true, note: t('callNoConnect') });
    };
    return pc;
  }
/** Opus tuned for voice: mono, DTX (silence costs nothing), in-band FEC (survives lost packets), ~32 kb/s */
  function preferOpus(sdp) {
    const m = sdp.match(/a=rtpmap:(\d+) opus\/48000/i);
    if (!m) return sdp;
    const pt = m[1], want = { minptime: '10', useinbandfec: '1', usedtx: '1', stereo: '0', 'sprop-stereo': '0', maxaveragebitrate: '32000' };
    const re = new RegExp('a=fmtp:' + pt + ' ([^\\r\\n]*)');
    if (re.test(sdp)) return sdp.replace(re, (_, p) => { const kv = {}; p.split(';').forEach((x) => { const [k, v] = x.split('='); if (k) kv[k.trim()] = (v || '').trim(); }); Object.assign(kv, want); return 'a=fmtp:' + pt + ' ' + Object.entries(kv).map(([k, v]) => k + '=' + v).join(';'); });
    return sdp.replace(m[0], m[0] + '\r\na=fmtp:' + pt + ' ' + Object.entries(want).map(([k, v]) => k + '=' + v).join(';'));
  }
  async function addIce(c) {
    if (!active || !active.pc) return;
    if (!active.pc.remoteDescription) { active.pendingIce.push(c); return; }
    try { await active.pc.addIceCandidate(c); } catch (_) {}
  }
  async function flushIce() { const l = active ? active.pendingIce.splice(0) : []; for (const c of l) await addIce(c); }

  // ── the full-screen call sheet (incoming, calling, in call) ──
  function screen(f, mode) {
    const status = h('div', { class: 'call-status', 'aria-live': 'polite' });
    const timer = h('div', { class: 'call-timer', hidden: true });
    const note = h('p', { class: 'call-note small' });
    const btn = (cls, label, icon, fn) => h('button', { type: 'button', class: 'call-act ' + cls, 'aria-label': label, onclick: fn }, h('span', { class: 'ca-ic', text: icon }), h('span', { class: 'ca-l', text: label }));
    const acts = h('div', { class: 'call-acts' });
    const links = h('div', { class: 'call-links' });
    const el = h('div', { class: 'call-screen', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('voiceCall') },
      h('div', { class: 'call-top' }, d.avatar(f, 104), h('div', { class: 'call-name', text: f.nick }), status, timer), note, acts, links);
    document.body.append(el);
    const api = { el, status, timer, note, acts, links, btn };
    if (!d.LS.get('stranger_call_note_seen')) { note.textContent = t('callFirstNote'); d.LS.set('stranger_call_note_seen', 1); }
    return api;
  }
  function inCallButtons() {
    const s = active.ui;
    s.acts.innerHTML = ''; s.links.innerHTML = '';
    const mute = s.btn('mute', t('mute'), '🎙️', () => {
      active.muted = !active.muted;
      active.stream && active.stream.getAudioTracks().forEach((tr) => { tr.enabled = !active.muted; });
      mute.setAttribute('aria-pressed', String(active.muted)); mute.querySelector('.ca-ic').textContent = active.muted ? '🔇' : '🎙️';
    });
    mute.setAttribute('aria-pressed', 'false');
    const spk = s.btn('speaker', t('speaker'), '🔈', async () => {
      active.speaker = !active.speaker;
      spk.setAttribute('aria-pressed', String(active.speaker)); spk.querySelector('.ca-ic').textContent = active.speaker ? '🔊' : '🔈';
      // browsers decide the output route on phones; where an output can be chosen (setSinkId) we switch, else louder playback
      try { if (active.audio.setSinkId) await active.audio.setSinkId(active.speaker ? 'default' : 'communications'); } catch (_) {}
      active.audio.volume = active.speaker ? 1 : 0.8;
    });
    spk.setAttribute('aria-pressed', 'false');
    const endB = s.btn('end', t('endCall'), '📵', () => end('hangup', { tell: true }));
    s.acts.append(mute, spk, endB);
  }

  // ── outgoing ──
  async function start(f) {
    if (active) return d.toast(t('callBusy'));
    if (!both(f.friend)) return d.toast(t('callsOff'));
    active = { friend: f.friend, f, call: newCallId(), role: 'caller', pendingIce: [], timers: [], audio: new Audio() };
    active.audio.autoplay = true;
    active.ui = screen(f, 'out');
    active.ui.status.textContent = t('calling');
    inCallButtons();
    try { active.stream = await mic(); } catch (_) { end('failed', { tell: false, note: t('micDenied') }); return; }
    if (!active) return;
    d.send({ t: 'call_ring', to: f.friend, call: active.call });
    d.ga('stranger_call_start');
    active.timers.push(setTimeout(() => { if (active && !active.answered) { end('missed', { tell: true, log: t('callNoAnswer') }); } }, RING_MS));
  }
  async function answered(f) {   // the friend accepted: send the offer
    if (!active || active.role !== 'caller' || active.call !== f.call) return;
    if (!f.accept) return end('declined', { tell: false, log: t('callDeclined'), note: t('callDeclined') });
    active.answered = true;
    active.ui.status.textContent = t('connecting');
    const pc = active.pc = makePeer();
    active.stream.getTracks().forEach((tr) => pc.addTrack(tr, active.stream));
    const offer = await pc.createOffer({ offerToReceiveAudio: true });
    await pc.setLocalDescription({ type: 'offer', sdp: preferOpus(offer.sdp) });
    d.send({ t: 'call_signal', to: active.friend, call: active.call, sdp: { type: 'offer', sdp: pc.localDescription.sdp } });
    connectTimer();
  }

  // ── incoming ──
  function incoming(m) {
    const f = d.friend(m.from);
    if (!f) return;
    if (active) { d.send({ t: 'call_end', to: m.from, call: m.call, reason: 'busy' }); d.log(m.from, '📞 ' + t('callMissed')); return; }
    if (!both(m.from)) return d.send({ t: 'call_end', to: m.from, call: m.call, reason: 'off' });
    active = { friend: m.from, f, call: m.call, role: 'callee', pendingIce: [], timers: [], audio: new Audio() };
    active.audio.autoplay = true;
    const s = active.ui = screen(f, 'in');
    s.status.textContent = t('incomingCall');
    s.acts.append(
      s.btn('decline', t('decline'), '✖', () => end('declined', { tell: true, log: t('callMissed') })),
      s.btn('accept', t('accept'), '📞', () => accept()));
    s.links.append(
      h('button', { type: 'button', class: 'link-btn', text: t('callsTurnOffFrom'), onclick: () => { allow(m.from, false); end('declined', { tell: true, log: t('callMissed') }); } }),
      h('button', { type: 'button', class: 'link-btn', text: t('block'), onclick: () => { end('declined', { tell: true }); d.block(f); } }),
      h('button', { type: 'button', class: 'link-btn', text: t('report'), onclick: () => { end('declined', { tell: true }); d.report(f); } }));
    ringTone(true);
    active.timers.push(setTimeout(() => { if (active && active.role === 'callee' && !active.accepted) end('missed', { tell: false, log: t('callMissed') }); }, RING_MS));
  }
  async function accept() {
    if (!active || active.role !== 'callee') return;
    ringTone(false);
    active.accepted = true;
    try { active.stream = await mic(); } catch (_) { end('declined', { tell: true, note: t('micDenied') }); return; }
    if (!active) return;
    active.pc = makePeer();
    active.stream.getTracks().forEach((tr) => active.pc.addTrack(tr, active.stream));
    active.ui.status.textContent = t('connecting');
    inCallButtons();
    d.send({ t: 'call_answer', to: active.friend, call: active.call, accept: true });
    d.ga('stranger_call_accept');
    connectTimer();
  }
  async function signal(m) {
    if (!active || active.call !== m.call || active.friend !== m.from) return;
    const pc = active.pc;
    if (m.sdp && pc) {
      await pc.setRemoteDescription(m.sdp);
      if (m.sdp.type === 'offer') {
        const ans = await pc.createAnswer();
        await pc.setLocalDescription({ type: 'answer', sdp: preferOpus(ans.sdp) });
        d.send({ t: 'call_signal', to: active.friend, call: active.call, sdp: { type: 'answer', sdp: pc.localDescription.sdp } });
      }
      await flushIce();
    }
    if (m.ice) await addIce(m.ice);
  }
  function connectTimer() {
    active.timers.push(setTimeout(() => {
      if (active && !active.startAt) end('failed', { tell: true, note: t('callNoConnect'), log: t('callNoConnectShort') });
    }, CONNECT_MS));
  }
  function connected() {
    if (!active || active.startAt) return;
    active.startAt = Date.now();
    const s = active.ui;
    s.status.textContent = t('inCall');
    s.timer.hidden = false; s.timer.textContent = '0:00';
    active.audio.play().catch(() => {});   // the friend's voice starts now
    if (!s.nr) { s.nr = h('p', { class: 'call-nr small', text: '🎧 ' + t('noiseReduction') }); s.timer.after(s.nr); }
    active.timers.push(setInterval(() => { if (active && active.startAt) s.timer.textContent = mmss(Date.now() - active.startAt); }, 1000));
  }

  // ── ending (any reason) ──
  function end(reason, o = {}) {
    if (!active) return;
    const a = active; active = null;
    ringTone(false);
    a.timers.forEach((x) => { clearTimeout(x); clearInterval(x); });
    if (o.tell) d.send({ t: 'call_end', to: a.friend, call: a.call, reason });
    try { a.pc && a.pc.close(); } catch (_) {}
    try { a.stream && a.stream.getTracks().forEach((tr) => tr.stop()); } catch (_) {}
    try { a.audio.srcObject = null; } catch (_) {}
    const log = a.startAt ? '📞 ' + t('callLog', mmss(Date.now() - a.startAt)) : o.log ? '📞 ' + o.log : null;
    if (log) d.log(a.friend, log);
    if (a.startAt) d.ga('stranger_call_end', { secs: Math.round((Date.now() - a.startAt) / 1000) });
    if (o.note && a.ui) {
      a.ui.status.textContent = o.note; a.ui.timer.hidden = true;
      a.ui.acts.innerHTML = ''; a.ui.links.innerHTML = '';
      a.ui.acts.append(a.ui.btn('end', t('close'), '✕', () => a.ui.el.remove()));
      setTimeout(() => a.ui.el.remove(), 4000);
    } else if (a.ui) a.ui.el.remove();
  }
  let tone = null, actx = null;
  /** a phone-like ring: two tones (440 + 480 Hz) 1.2 s on, 1.8 s off, until answered (max 30 s) */
  function ringTone(on) {
    if (!on) { if (tone) { clearInterval(tone); tone = null; } try { actx && actx.close(); } catch (_) {} actx = null; try { navigator.vibrate && navigator.vibrate(0); } catch (_) {} return; }
    const ring = () => {
      try {
        actx = actx || new (window.AudioContext || window.webkitAudioContext)();
        const g = actx.createGain(); g.gain.value = 0.0001; g.connect(actx.destination);
        for (const f of [440, 480]) { const o = actx.createOscillator(); o.frequency.value = f; o.connect(g); o.start(); o.stop(actx.currentTime + 1.25); }
        g.gain.exponentialRampToValueAtTime(0.18, actx.currentTime + 0.05); g.gain.setValueAtTime(0.18, actx.currentTime + 1.1); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 1.2);
      } catch (_) { if (d.beep) d.beep(); }
      try { navigator.vibrate && navigator.vibrate([500, 300, 500]); } catch (_) {}
    };
    ring(); tone = setInterval(ring, 3000);
  }

  // ── frames from the friend socket ──
  function onFrame(type, m) {
    if (type === 'call_perm') return setPerm(m.friend, m);
    if (type === 'call_incoming') return incoming(m);
    if (type === 'call_answer') return answered(m);
    if (type === 'call_signal') return signal(m).catch(() => {});
    if (type === 'call_ringing') { if (active && active.call === m.call) active.ui.status.textContent = t('ringing'); return; }
    if (type === 'call_busy_here') return;
    if (type === 'call_end') {
      if (!active || active.friend !== m.from || (m.call !== '*' && m.call !== active.call)) return;
      if (m.reason === 'elsewhere') return end('elsewhere', {});
      if (m.reason === 'busy') return end('busy', { note: t('callBusyThem'), log: t('callNoAnswer') });
      if (m.reason === 'off') return end('off', { note: t('callsOff') });
      if (m.reason === 'declined') return end('declined', { note: t('callDeclined'), log: t('callDeclined') });
      if (m.reason === 'missed') return end('missed', { log: t('callMissed') });
      if (m.reason === 'failed') return end('failed', { note: t('callNoConnect'), log: t('callNoConnectShort') });
      return end('hangup', {});
    }
  }
  /** the app opened from the "Incoming call" push while it still rings */
  function pendingRing(r) { if (r && r.from && !active) incoming(r); }

  return { setState, setPerm, perm, both, allow, ask, oneStep, headerButton, statusLine, onFrame, pendingRing, start, end: () => active && end('hangup', { tell: true }), get active() { return active; }, get callsOn() { return callsOn; }, get quiet() { return quiet; } };
}
