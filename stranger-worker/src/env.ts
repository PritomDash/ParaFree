// Stranger worker — bindings and shared helpers.
import type { MatchmakerDO } from './matchmaker';
import type { ChatRoomDO } from './chatroom';
import type { FriendDO } from './friend';
import type { ModerationDO } from './moderation';
import type { GuardDO } from './guard';
import type { DirectoryDO } from './directory';
import type { ConfessionDO } from './confession';
import type { LinkChatDO } from './linkchat';

export interface Env {
  MATCHMAKER: DurableObjectNamespace<MatchmakerDO>;
  CHATROOM: DurableObjectNamespace<ChatRoomDO>;
  FRIEND: DurableObjectNamespace<FriendDO>;
  MODERATION: DurableObjectNamespace<ModerationDO>;
  GUARD: DurableObjectNamespace<GuardDO>;
  DIRECTORY: DurableObjectNamespace<DirectoryDO>;
  CONFESSION: DurableObjectNamespace<ConfessionDO>;
  LINKCHAT: DurableObjectNamespace<LinkChatDO>;
  HMAC_SECRET: string;          // secret — derives public keys, friend keys, IP hashes, chat tokens
  ADMIN_TOKEN: string;          // secret — /admin/* (admin.html "Stranger" tab)
  VAPID_PRIVATE_JWK?: string;   // secret — web push ("New message" only, never content)
  VAPID_PUBLIC_KEY?: string;
  VAPID_SUBJECT?: string;
  GOOGLE_CLIENT_ID?: string;   // public — "Continue with Google" (optional; unset = off). An OAuth Web client id, no secret
  DAILY_REQUEST_LIMIT: string;
  MATCH_BUCKETS: string;
  ALLOWED_ORIGINS: string;
  ALLOWED_ORIGIN_PATTERN?: string;
  BLOCKED_TERMS?: string;
  ORACLE_WS_URL?: string;
  // Part E — no bots (Cloudflare Turnstile → a signed "human ticket" on every WebSocket)
  TURNSTILE_ENABLED?: string;   // "1" = every WebSocket needs a valid human ticket
  TURNSTILE_SITE_KEY?: string;  // public
  TURNSTILE_SECRET?: string;    // secret (set by the owner with `wrangler secret put TURNSTILE_SECRET`)
  TURNSTILE_PREVIEW?: string;   // "1" = Vercel previews may use Cloudflare's test keys (off: anyone could claim to be a preview)
  TEST_TICKET_SECRET?: string;
  E2E_REQUIRED?: string;        // "1" = 1-to-1 + friend chats accept ciphertext only (rollout switch; "0" also accepts the old app's plaintext)  // secret — our own automated tests (headless browsers) get a ticket with it
}

/** Who a socket belongs to — set by the worker after its checks, read by every Durable Object (headers). */
export interface Who {
  device: string;     // never sent to anyone
  pub: string;        // public key (blocks, reports, kicks)
  friend: string;     // friend address
  iph: string;        // hashed IP (bans)
  firstSeen: number;  // first time this device was seen (new-device limits)
  nick: string;
  emoji: string;
  hue: number;
}

export function whoHeaders(w: Who): Record<string, string> {
  return { 'x-pf-who': encodeURIComponent(JSON.stringify(w)) };
}
export function whoFrom(req: Request): Who | null {
  const h = req.headers.get('x-pf-who');
  if (!h) return null;
  try { return JSON.parse(decodeURIComponent(h)); } catch (_) { return null; }
}

export const extraTerms = (env: Env) => (env.BLOCKED_TERMS || '').split(',').map((s) => s.trim()).filter(Boolean);

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });
}

/** Constant-time string compare (admin token). */
export function safeEqual(a: string, b: string) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
