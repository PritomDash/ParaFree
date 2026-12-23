// Test helpers: open a WebSocket to the worker (SELF) and read its frames.
import { SELF } from 'cloudflare:test';

export const dev = (n: string | number) => ('device-test-' + String(n).padStart(6, '0') + '-xxxxxxxx').slice(0, 32);

export interface Sock { ws: WebSocket; frames: any[]; next: (t?: string, ms?: number) => Promise<any>; send: (o: any) => void; closed: Promise<number> }

/** Connect to a /ws/… path (age=18 added unless noAge). The socket records every frame. */
export async function connect(path: string, params: Record<string, string> = {}, opts: { noAge?: boolean; ip?: string; origin?: string | null } = {}): Promise<Sock> {
  const u = new URL('https://stranger.test' + path);
  if (!opts.noAge) u.searchParams.set('age', '18');
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const res = await SELF.fetch(u.toString(), { headers: { upgrade: 'websocket', ...(opts.origin === null ? {} : { origin: opts.origin || 'https://stranger.parafree.app' }), 'cf-connecting-ip': opts.ip || '203.0.113.' + (Math.floor(Math.random() * 200) + 1) } });
  const ws = res.webSocket;
  if (!ws) throw new Error('no websocket: ' + res.status + ' ' + (await res.text()));
  ws.accept();
  const frames: any[] = [];
  const waiters: { t?: string; resolve: (f: any) => void }[] = [];
  let closeResolve: (c: number) => void;
  const closed = new Promise<number>((r) => (closeResolve = r));
  let seen = 0;
  ws.addEventListener('message', (e) => {
    const f = JSON.parse(e.data as string);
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
  return { ws, frames, next, send: (o) => ws.send(JSON.stringify(o)), closed };
}

/** Two devices matched and both joined their private chat. */
export async function pair(a: string, b: string, extra: Record<string, string> = {}) {
  const ma = await connect('/ws/match', { device: a, region: 'world', ...extra });
  const mb = await connect('/ws/match', { device: b, region: 'world', ...extra });
  ma.send({ t: 'find', blocked: [] });
  mb.send({ t: 'find', blocked: [] });
  const fa = await ma.next('matched'), fb = await mb.next('matched');
  const ca = await connect('/ws/chat/' + fa.chat, { device: a, token: fa.token });
  await ca.next('chat_ready');
  const cb = await connect('/ws/chat/' + fb.chat, { device: b, token: fb.token });
  await cb.next('chat_ready');
  await ca.next('peer_here');
  return { fa, fb, ca, cb };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
