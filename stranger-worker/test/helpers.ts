// Test helpers: open a WebSocket to the worker (SELF) and read its frames.
import { SELF } from 'cloudflare:test';

export const dev = (n: string | number) => ('device-test-' + String(n).padStart(6, '0') + '-xxxxxxxx').slice(0, 32);

export interface Sock { ws: WebSocket; frames: any[]; next: (t?: string, ms?: number) => Promise<any>; send: (o: any) => void; closed: Promise<number> }

/** One fixed IP per test device (10.x.y.z from a hash of the device): IP bans in one test never hit another test's
 *  devices by chance (a random pick from 200 addresses used to collide now and then → a flaky "banned"). */
export function ipFor(device: string) {
  let h = 2166136261;
  for (let i = 0; i < device.length; i++) h = Math.imul(h ^ device.charCodeAt(i), 16777619) >>> 0;
  return `10.${(h >>> 16) & 255}.${(h >>> 8) & 255}.${h & 255}`;
}

/** Connect to a /ws/… path (age=18 added unless noAge). The socket records every frame. */
// 1-to-1 and friend chats are end-to-end encrypted: like a real app, the test client wraps a message's body into an opaque
// "ciphertext" (here: base64url JSON — the server can't tell and never looks inside) and unwraps what it receives.
// { raw: true } sends a frame exactly as written (to test that plaintext is refused).
let ctr = 0;
const b64u = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))));
export function seal(o: any, friend = false) {
  const { text, sticker, re, ...rest } = o;
  const body: any = { pad: 'x'.repeat(24) }; if (text !== undefined) body.text = text; if (sticker !== undefined) body.sticker = sticker; if (re !== undefined) body.re = re;
  return { ...rest, e: b64u(JSON.stringify(body)), n: Date.now() * 1000 + (++ctr), ...(friend ? { s: 'c2FsdHNhbHRzYWx0c2FsdA' } : {}) };
}
export function unseal(f: any) {
  if (typeof f.e !== 'string') return f;
  try { const b = JSON.parse(unb64u(f.e)); delete b.pad; const { e, n, s, ...rest } = f; return { ...rest, ...b }; } catch (_) { return f; }
}
export async function connect(path: string, params: Record<string, string> = {}, opts: { noAge?: boolean; ip?: string; origin?: string | null } = {}): Promise<Sock> {
  const u = new URL('https://stranger.test' + path);
  if (!opts.noAge) u.searchParams.set('age', '18');
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const res = await SELF.fetch(u.toString(), { headers: { upgrade: 'websocket', ...(opts.origin === null ? {} : { origin: opts.origin || 'https://stranger.parafree.app' }), 'cf-connecting-ip': opts.ip || ipFor(params.device || '') } });
  const ws = res.webSocket;
  if (!ws) throw new Error('no websocket: ' + res.status + ' ' + (await res.text()));
  ws.accept();
  const frames: any[] = [];
  const waiters: { t?: string; resolve: (f: any) => void }[] = [];
  let closeResolve: (c: number) => void;
  const closed = new Promise<number>((r) => (closeResolve = r));
  let seen = 0;
  ws.addEventListener('message', (e) => {
    const f = unseal(JSON.parse(e.data as string));
    frames.push(f);
    for (let i = 0; i < waiters.length; i++) if (!waiters[i].t || waiters[i].t === f.t) { waiters.splice(i, 1)[0].resolve(f); break; }
  });
  ws.addEventListener('close', (e) => closeResolve(e.code));
  /** the next unread frame (of type t), waiting up to ms */
  const next = (t?: string, ms = 5000) => new Promise<any>((resolve, reject) => {
    for (let i = seen; i < frames.length; i++) if (!t || frames[i].t === t) { seen = i + 1; return resolve(frames[i]); }
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${t || 'a frame'}; got ${JSON.stringify(frames.map((f) => f.t))}`)), ms);
    waiters.push({ t, resolve: (f) => { clearTimeout(timer); seen = frames.indexOf(f) + 1; resolve(f); } });
  });
  const wrap = (o: any) => {
    if (o.raw) { const { raw, ...x } = o; return x; }
    if (o.t === 'msg' && path.startsWith('/ws/chat/') && (o.text !== undefined || o.sticker !== undefined)) return seal(o);
    if (o.t === 'friend_msg' && (o.text !== undefined || o.sticker !== undefined)) return seal(o, true);
    return o;
  };
  return { ws, frames, next, send: (o) => ws.send(JSON.stringify(wrap(o))), closed };
}

/** Two devices matched and both joined their private chat. */
export async function pair(a: string, b: string, extra: Record<string, string> = {}) {
  // a shared interest only these two have: they match each other at once, never someone left waiting by another test
  const tag = 'pair' + Math.random().toString(36).replace(/[^a-z]/g, '').slice(0, 8);
  const ma = await connect('/ws/match', { device: a, region: 'world', interests: tag, ...extra });
  const mb = await connect('/ws/match', { device: b, region: 'world', interests: tag, ...extra });
  ma.send({ t: 'find', blocked: [] });
  mb.send({ t: 'find', blocked: [] });
  const fa = await ma.next('matched'), fb = await mb.next('matched');
  const ca = await connect('/ws/chat/' + fa.chat, { device: a, token: fa.token });
  await ca.next('chat_ready');
  const cb = await connect('/ws/chat/' + fb.chat, { device: b, token: fb.token });
  const rb = await cb.next('chat_ready');
  // both are in: B's chat_ready says so (A also gets peer_here, which a busy test machine can deliver late)
  if (!rb.peerHere) await ca.next('peer_here', 12000);
  return { fa, fb, ca, cb };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
