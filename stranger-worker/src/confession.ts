// ConfessionDO ("global") — মাঝরাতের কনফেশন: one shared wall. The rules live in stranger-core/confess.js (the hub runs the
// same engine). An alarm sends the opt-in 11:58 PM reminder pushes and tidies up at 12:00 AM (Asia/Dhaka).
// Nothing is ever posted automatically: drafts stay on the writer's device until they post them inside 12:00–12:30.
import { DurableObject } from 'cloudflare:workers';
import { ConfessEngine, bdMsOfDay } from '../../stranger-core/confess.js';
import type { Env } from './env';

const REMIND_AT = (23 * 60 + 58) * 60000, OPEN_AT = 2000;   // ms after Bangladesh midnight

export class ConfessionDO extends DurableObject<Env> {
  eng: any;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    this.eng = new ConfessEngine({ all: (s: string, ...a: any[]) => sql.exec(s, ...a).toArray(), run: (s: string, ...a: any[]) => { sql.exec(s, ...a); } },
      { extraTerms: (env.BLOCKED_TERMS || '').split(',').map((x) => x.trim()).filter(Boolean) });
    ctx.blockConcurrencyWhile(async () => { if (!(await ctx.storage.getAlarm())) await this.plan(); });
  }
  /** the next alarm: 11:58 PM (reminders) or 12:00:02 AM (housekeeping), whichever comes first */
  async plan(now = Date.now()) {
    const m = bdMsOfDay(now), mid = now - m;
    const next = [mid + OPEN_AT, mid + REMIND_AT, mid + 86400000 + OPEN_AT].find((t) => t > now + 500)!;
    await this.ctx.storage.setAlarm(next);
  }
  async alarm() {
    const now = Date.now(), m = bdMsOfDay(now);
    if (Math.abs(m - REMIND_AT) < 5 * 60000) {
      for (const owner of this.eng.takeReminders()) {
        try { await (this.env.FRIEND.get(this.env.FRIEND.idFromName(owner)) as any).pushTo({ k: 'confess' }, 1800, 'high'); } catch (_) { /* one failed push never stops the rest */ }
      }
    } else this.eng.tidy(now);
    await this.plan(now);
  }
  wall(dev: string, peek = false) { return this.eng.wall(dev, Date.now(), Math.random, peek); }
  summary() { return this.eng.summary(); }
  publicPost(id: string) { return this.eng.publicPost(id); }
  post(dev: string, iph: string, body: any, owner: string) { return this.eng.post(dev, iph, body, Date.now(), owner); }
  react(dev: string, id: string, kind: string) { return this.eng.react(dev, id, kind); }
  comments(dev: string, id: string) { return this.eng.comments(dev, id); }
  comment(dev: string, id: string, body: any) { return this.eng.comment(dev, id, body); }
  report(dev: string, target: string, reason: string) { return this.eng.report(dev, target, reason); }
  thread(dev: string, id: string) { return this.eng.messageThread(dev, id); }
  activity(dev: string) { return this.eng.activity(dev); }
  remind(owner: string, on: boolean) { return this.eng.remind(owner, on); }
  reviewQueue() { return this.eng.reviewQueue(); }
  adminAct(id: string, action: string) { return this.eng.adminAct(id, action); }
}
