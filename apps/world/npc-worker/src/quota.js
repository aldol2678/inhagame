import { DurableObject } from 'cloudflare:workers';

const DAY = 86_400_000;

// One row represents exactly one approved attempt, for both counts.
// Keep successful claims even on provider error, cancellation or invalid output.
export class NpcAiQuota extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = ctx.storage.sql;
    this.db.exec('CREATE TABLE IF NOT EXISTS attempts (at INTEGER NOT NULL, profile TEXT NOT NULL)');
    this.db.exec('CREATE INDEX IF NOT EXISTS attempts_time ON attempts(at)');
  }

  async claim(profile) {
    const userMax = Number(this.env.NPC_AI_USER_DAILY_LIMIT);
    const globalMax = Number(this.env.NPC_AI_GLOBAL_DAILY_LIMIT);
    if (![userMax, globalMax].every(n => Number.isSafeInteger(n) && n > 0)) throw Error('Invalid limits');
    const storage = this.ctx.storage;
    if (await storage.getAlarm() === null) await storage.setAlarm((Math.floor(Date.now() / DAY) + 1) * DAY);
    return storage.transactionSync(() => {
      const now = Date.now();
      const midnight = Math.floor(now / DAY) * DAY;
      const counts = this.db.exec(
        'SELECT COUNT(*) AS total, COUNT(CASE WHEN profile=? THEN 1 END) AS personal FROM attempts WHERE at >= ?',
        profile, midnight).one();
      if (counts.total >= globalMax) return 'PILOT_GLOBAL_DAILY_LIMIT';
      if (counts.personal >= userMax) return 'PILOT_USER_DAILY_LIMIT';
      const recent = this.db.exec('SELECT COUNT(*) AS n FROM attempts WHERE at > ? AND profile=?',
        now - 60_000, profile).one().n;
      if (recent >= 6) return 'PILOT_CALL_LIMIT';
      this.db.exec('INSERT INTO attempts(at,profile) VALUES (?,?)', now, profile);
      return 'OK';
    });
  }

  async alarm() {
    const today = Math.floor(Date.now() / DAY) * DAY;
    this.db.exec('DELETE FROM attempts WHERE at < ?', today - 30 * DAY);
    if (this.db.exec('SELECT 1 FROM attempts LIMIT 1').toArray().length) {
      await this.ctx.storage.setAlarm(today + DAY);
    }
  }
}
