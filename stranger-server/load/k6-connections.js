// k6 load test for the overflow server: N concurrent WebSocket connections that wait in the match pool, get paired,
// join their chat and exchange a message every ~20 s, with heartbeats every 25 s.
//   k6 run -e TARGET=wss://ws.stranger.parafree.app -e VUS=10000 load/k6-connections.js
//   (VUS=10000 / 30000 / 50000 — run the big ones from more than one load machine: one k6 box tops out near 20-30k
//   sockets; use `k6 cloud` or several hosts with -e VUS split between them)
// Watch on the VM: `htop`, `journalctl -u stranger -f`, `ss -s`. Never point this at the Cloudflare worker
// (it would spend the free daily request budget).
import ws from 'k6/ws';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const TARGET = __ENV.TARGET || 'ws://127.0.0.1:8443';
const VUS = Number(__ENV.VUS || 10000);
const HOLD = __ENV.HOLD || '5m';
const matched = new Counter('stranger_matched');
const relayed = new Counter('stranger_relayed');
const matchTime = new Trend('stranger_match_ms');

export const options = {
  scenarios: {
    sockets: { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '3m', target: VUS }, { duration: HOLD, target: VUS }, { duration: '1m', target: 0 }], gracefulRampDown: '30s' },
  },
  thresholds: { ws_connecting: ['p(95)<1500'], stranger_match_ms: ['p(95)<15000'] },
};

const device = () => 'k6load-' + __VU + '-' + __ITER + '-' + Math.random().toString(36).slice(2, 10);

export default function () {
  const dev = device();
  let chat = null;
  const t0 = Date.now();
  ws.connect(`${TARGET}/ws/match?age=18&region=world&device=${dev}`, null, (socket) => {
    socket.on('open', () => socket.send(JSON.stringify({ t: 'find', blocked: [] })));
    socket.on('message', (raw) => { const f = JSON.parse(raw); if (f.t === 'matched') { chat = f; matched.add(1); matchTime.add(Date.now() - t0); socket.close(); } });
    socket.setTimeout(() => socket.close(), 60000);
  });
  if (!chat) return;
  const res = ws.connect(`${TARGET}/ws/chat/${chat.chat}?age=18&device=${dev}&token=${chat.token}`, null, (socket) => {
    socket.setInterval(() => socket.send('{"t":"ping"}'), 25000);
    socket.setInterval(() => socket.send(JSON.stringify({ t: 'msg', text: 'load test message', id: String(Date.now()) })), 20000 + Math.random() * 5000);
    socket.on('message', (raw) => { if (raw.indexOf('"t":"msg"') > 0) relayed.add(1); if (raw.indexOf('peer_left') > 0) socket.close(); });
    socket.setTimeout(() => socket.close(), 4 * 60 * 1000);
  });
  check(res, { 'chat socket opened (101)': (r) => r && r.status === 101 });
  sleep(1);
}
