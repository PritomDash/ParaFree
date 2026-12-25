# Stranger wire protocol — v1

Both backends speak exactly this protocol: the Cloudflare worker (`stranger-worker`, main) and the Oracle overflow
server (`stranger-server`). The client never needs to know which backend it is on. The rules (validation, filters,
matching, limits) live in one shared module, `stranger-core/`.

- Transport: WebSocket, **text frames only** (binary frames are refused: Stranger is text only).
- Every frame is one JSON object with a type `t`. Server frames also carry `v` (the protocol version, `1`).
- Heartbeat: the client sends exactly `{"t":"ping"}` every 25 s; the server answers `{"t":"pong"}` (on Cloudflare
  this is answered without waking the Durable Object).
- Nothing about a person is ever sent to others except their **generated nickname** (or the nickname they picked),
  an **avatar** (emoji + hue), a **public key** (`pub`, for blocks/reports/kicks) and, inside a matched chat, a
  **friend key** (`friend`). The device id never leaves the server.

## 0. Config (HTTP)

`GET https://parafree.app/api/stranger-config` (Vercel; picks the active backend):

```json
{ "proto": 1, "backend": "cf", "ws": "wss://stranger-worker.<account>.workers.dev", "online": 128,
  "rooms": [{ "room": "everyone", "online": 40 }], "roomsOpen": true, "full": false, "vapid": "<public key>" }
```

`backend` is `"cf"` or `"oracle"`. The **new sessions** use `ws` from here. Chats that are already running stay on
their backend. When `full` is true, the app shows "Stranger is full right now — try again in a few minutes."

Each backend also answers `GET /health` → `{ ok, proto, backend, usagePct, roomsOpen, newSessions }` and
`GET /config` (the same shape as above, for that backend only).

## 1. Common query parameters (all `/ws/...`)

| param | meaning |
|---|---|
| `device` | anonymous device id from localStorage (16–64 chars `[A-Za-z0-9_-]`) |
| `age=18` | required: set only after the user ticked "I am 18 or older and agree to the rules" |
| `nick` | optional nickname (max 20, filtered; otherwise a generated one such as "Calm Otter") |

A connection that is refused still opens and sends **one** frame, then closes:
`rules_required`, `banned {until}`, `full {overflow}`, `rooms_full`, `error {code}`.

## 2. Random 1-to-1

1. `wss://…/ws/match?device&age=18&region=world|bd&interests=music,tech&last=<pub of previous stranger>`
   - server: `queued {interests, region}`
   - client: `find {blocked: [pub, …]}` (the public keys this device blocked; they are never matched)
   - server: `matched {chat, token, peer: {nick, emoji, hue, pub, friend}, common: [..]}` then closes this socket
   - Matching: shared interests first. After 8 s anyone in the same region pool is fine. Never the previous stranger.
2. `wss://…/ws/chat/<chat>?device&age=18&token=<token>`
   - server: `chat_ready {peerHere, common}`; later `peer_here`
   - client → server: `msg {text, id}`, `typing {on}`, `read {id}`, `skip`, `leave`, `block`, `report {reason}`,
     `friend_add`
   - server → client: `sent {id, at}`, `msg {id, text, at}`, `typing {on}`, `read {id}`, `peer_left`,
     `blocked {id, reason}`, `reported {saved}`, `friend_pending`, `friend_asked`,
     `friend_added {friend, nick, emoji, hue}`, `suspended`
   - The other side gets `peer_left` when someone skips, leaves, blocks, reports, drops off, or never arrives (20 s).

## 3. Rooms and private groups

- Topic room: `wss://…/ws/room/<everyone|study|bangladesh|tech|music|movies|gaming|random>?device&age=18`
  - A room shard holds 1,500 people. Above that, new members go to `#2` ("Everyone #2").
- Private group: `POST /api/group {device, age: 18, title}` → `{id, ownerToken, title}`. The invite link carries
  only `id`. The creator joins with `wss://…/ws/group/<id>?device&age=18&owner=<ownerToken>`; members join without
  `owner`.
- server: `joined {kind: room|group, label, shard, owner, you, history: [last 50], count, slowModeMs}`
- client → server: `msg {text, id}`, `typing {on}`, `report {reason, target: pub}`, `leave`. Groups also have
  `kick {target}` and `close_group` (creator only).
- server → client: `sent`, `msg {id, text, at, from, nick, emoji, hue}`, `room_state {count, typing: [nicks],
  typingMore}` (at most every 1.5 s), `blocked {reason}` (including `slow_mode` — 3 s per member in groups), `kicked`,
  `group_closed`, `notice {code}`.
- History: the last 50 messages, in memory only. It is gone when the room empties.

## 4. Friends (no messages stored on any server)

- `wss://…/ws/friend?device&age=18`
  - server: `friends {you, friends: [{friend, nick, emoji, hue, since}], requests: [...], online}`
  - client → server: `friend_msg {to, text, id}`, `read {id, to}`, `friend_req {to}`, `friend_accept {from}`,
    `friend_decline {from}`, `unfriend {target}`, `presence {friends: [..]}`, `settings {online}`, `invite`
  - server → client: `friend_msg {from, text, id, at}`, `friend_sent {id, to, status: delivered|pushed|offline}`,
    `friend_echo` (your other tabs), `read`, `friend_request`, `friend_added`, `presence {online: {friend: bool}}`,
    `invite {friend, code}`, `unfriended`
- Invite link: `https://stranger.parafree.app/#add=<friend>.<code>` → `POST /api/friend/redeem
  {device, age: 18, to, code}` → `{ok, friend}`. Making the link and using it are the two consents.
- Push: `POST /api/push/subscribe {device, age: 18, subscription}`. Pushes carry **no payload**. The notification
  can only say "New message".

## 5. Blocked reasons

`link`, `email`, `phone`, `handle` (contact details or "add me on <app>"), `language` (profanity / sexual / hate:
English, Bangla, Banglish), `repeat` (the same message 3 times a minute), `slow_down`, `muted` (30 s after
flooding), `new_device` (the first 10 s of a new device), `slow_mode`, `peer_gone`, `not_friend`.

## 6. Versioning

A breaking change bumps `PROTO` in `stranger-core/protocol.js`. The config endpoint returns `proto`, and the app
refuses a backend whose `proto` it does not know.

## Friend voice calls (friend socket `/ws/friend`)

Voice only, friends only, consent-first. Audio is peer-to-peer WebRTC (DTLS-SRTP, Opus, public STUN only, no TURN);
the server relays signalling and never receives audio. Shared rules: `stranger-core/calls.js` (worker + hub).

Client → server:

| frame | fields | notes |
|---|---|---|
| `call_allow` | `to`, `on` | "📞 Allow calls from <friend>". Off by default. |
| `call_ask` | `to` | "Can we call?" — one per friend per 24 h (`error` `call_ask_wait`). |
| `call_ring` | `to`, `call` | Only when both allow (else `call_end` `reason:'off'`). > 30 attempts/hour are ignored. |
| `call_answer` | `to`, `call`, `accept` | |
| `call_signal` | `to`, `call`, `sdp` \| `ice` | The only frame type allowed above 4 KB (max 16 KB). |
| `call_end` | `to`, `call`, `reason` | `hangup`, `declined`, `missed`, `busy`, `failed`, `off`. |
| `call_report` | `to`, `reason` | Admin queue, metadata only. |
| `settings` | `calls`, `quiet` | Master "Allow calls from friends"; quiet hours `{on, from, to, tz}` (silently declined → missed). |

Server → client: `call_perm {friend, mine, theirs}`, `call_incoming {from, call}`, `call_ringing {to, call, push}`,
`call_answer {from, call, accept}`, `call_signal {from, call, sdp|ice}`, `call_end {from, call, reason}` (`call:'*'` = any
call with that friend), `call_ask_sent`, `call_reported`, `notice_item` kinds `call_ask` / `call_missed`. The `friends`
frame carries `calls`, `callsOn`, `quiet` and `ring` (a call still ringing when the app opens from the push).
An offline callee gets an encrypted web push (RFC 8291) whose payload is only `{ "k": "call" }` → "Incoming call".

## “My anonymous link” (stranger.parafree.app/m/Name-1234)

Rules: `stranger-core/knock.js`. Off by default (`settings {link: true}` on `/ws/friend` turns it on). Nothing is stored about visitors except a 24 h “said no” code and a “someone came by” notice.

- Visitor: `wss://…/ws/match?knock=<Name-1234>&kid=<knock id>&pk=<public key>` → `knock_waiting {ms}`, then `matched {…, knock: true}` or one of `knock_off` (off or unknown Mask: the same answer), `knock_no`, `knock_timeout`, `knock_busy`, `knock_wait {ms}`.
- Owner (on `/ws/friend`): `knock {id, pub, emoji, hue, at}`, `knock_gone {id}`; the `friends` frame carries `link` and `knocks`. Decline: `knock_decline {id}`.
- Owner accepts: `wss://…/ws/match?answer=<knock id>&pk=<public key>` → `matched` (a normal end-to-end encrypted chat) or `knock_gone`.
