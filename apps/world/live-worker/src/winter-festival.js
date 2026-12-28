// SQLite KV is already isolated by channel and Place Zone. Only the room writes
// these event keys. No campus account inventory, currency, pose or clock input.
import { distanceTo, REACH } from "../../src/winter/exploration.js";

const GIANT = "winter:festival:v1";
const ALBUM = "winter:album:v1:";
const TOTAL = "winter:album-count:v1";
export const FESTIVAL_LIMITS = Object.freeze({
  wave: 30_000, construction: 60 * 60_000, display: 30 * 60_000, albums: 100_000
});

export class WinterFestival {
  constructor({ store, randomId, now, schedule, broadcast, privateSend, occupied }) {
    Object.assign(this, { store, randomId, now, schedule, broadcast, privateSend, occupied });
    this.giant = store?.get(GIANT) ?? null;
    this.albums = new Map(); // connected accounts only, across tabs
    this.wave = this.#wave(now());
  }

  #wave(now) {
    return this.giant ? Math.max(0, Math.floor((now - this.giant.createdAt) / FESTIVAL_LIMITS.wave)) : -1;
  }

  // Derive the three server-issued ids again after hibernation. No periodic
  // storage writes and no history of expired crystals or collected ids.
  #crystals() {
    if (!this.giant) return [];
    const { id, x, y, z, createdAt, expiresAt } = this.giant;
    const end = Math.min(expiresAt, createdAt + (this.wave + 1) * FESTIVAL_LIMITS.wave);
    return [0, 1, 2].map(i => {
      const kind = 3 * (this.wave % 2) + i;
      // Rotate around the build site on every wave. A blocked landmark
      // will not make one kind permanently unreachable.
      const angle = 2 * i * Math.PI / 3 + this.wave * 2.39996323;
      const radius = 5 + (i + this.wave) % 3;
      return {
        id: id + "-" + this.wave + "-" + i, kind, expiresAt: end,
        x: x + radius * Math.sin(angle), y, z: z + radius * Math.cos(angle)
      };
    });
  }

  snapshot(now) {
    const g = this.giant;
    const giant = g && {
      x: g.x, y: g.y, z: g.z, yaw: g.yaw, count: g.donors.length,
      contributors: new Set(g.donors).size, expiresAt: g.expiresAt
    };
    return { t: "festival", now, giant, crystals: this.#crystals() };
  }

  album(userId) {
    if (!this.albums.has(userId)) this.albums.set(userId, this.store?.get(ALBUM + userId) ?? null);
    const stored = this.albums.get(userId);
    const ids = this.#crystals().map(c => c.id);
    return {
      t: "album", kinds: stored?.kinds.slice() ?? [], donations: stored?.donations ?? 0,
      collected: stored?.collected.filter(id => ids.includes(id)) ?? [], claimed: stored?.claimed ?? false,
      starlight: stored?.starlight ?? false
    };
  }

  forget(userId) {
    this.albums.delete(userId);
  }

  // Keep a single timer only while a live room can see the crystals. Sleeping
  // rooms use the existing sweep alarm for the giant's expiry.
  refresh(now, changed = false) {
    if (this.giant && this.giant.expiresAt <= now) {
      this.giant = null;
      this.store?.delete(GIANT);
      changed = true;
    }
    const previous = this.wave;
    this.wave = this.#wave(now);
    if (changed || previous !== this.wave) this.broadcast(this.snapshot(now));
    if (previous !== this.wave) {
      for (const [userId, album] of this.albums) {
        if (album?.collected.length) this.privateSend(userId, this.album(userId));
      }
    }
    const next = this.occupied() ? this.#crystals()[0]?.expiresAt : undefined;
    if (!this.schedule || next === this.next) return;
    this.cancel?.();
    this.next = next;
    this.cancel = next && this.schedule(() => {
      this.next = this.cancel = undefined;
      this.refresh(this.now());
    }, Math.max(1, next - now));
  }

  // One permanent zone cosmetic per contributor, even if they left before
  // completion. Do not cache offline accounts or disclose the donor list.
  #celebrate(userId, album) {
    album.starlight = true;
    for (const donor of new Set(this.giant.donors)) {
      if (donor === userId) continue;
      const prior = this.albums.get(donor) ?? this.store?.get(ALBUM + donor);
      if (!prior || prior.starlight) continue;
      const updated = { ...prior, starlight: true };
      this.store?.put(ALBUM + donor, updated);
      if (this.albums.has(donor)) {
        this.albums.set(donor, updated);
        this.privateSend(donor, this.album(donor));
      }
    }
  }

  command({ userId, sid, pose }, { op, id }, now, snow) {
    this.refresh(now);
    const { t, ...album } = this.album(userId);
    const fresh = !this.albums.get(userId);
    const count = fresh ? this.store?.get(TOTAL) ?? 0 : 0;
    if (count >= FESTIVAL_LIMITS.albums) return "이 구역의 축제 도감 등록이 마감됐어요.";
    if (op === "donate") {
      if (this.giant?.donors.length === 6) return "대형 눈사람이 이미 완성됐어요.";
      if (this.giant?.donors.filter(d => d === userId).length >= 5) return "마지막 눈덩이는 다른 분이 보태야 해요.";
      // The socket may only consume its own actual ball, never one named by
      // the request. Its position places the sculpture but awards no progress.
      const ball = snow.consume(sid, now);
      if (!ball) return "먼저 눈덩이를 들고 와 주세요.";
      this.giant ??= {
        id: this.randomId(), createdAt: now, donors: [],
        x: ball.x, y: ball.y, z: ball.z, yaw: ball.yaw > 0 ? ball.yaw - 180 : ball.yaw + 180
      };
      this.giant.donors.push(userId);
      this.giant.expiresAt = now + (this.giant.donors.length === 6 ? FESTIVAL_LIMITS.display : FESTIVAL_LIMITS.construction);
      this.store?.put(GIANT, this.giant);
      album.donations++;
      if (this.giant.donors.length === 6) this.#celebrate(userId, album);
      this.refresh(now, true);
    } else if (op === "collect") {
      const crystal = this.#crystals().find(c => c.id === id);
      if (!crystal) return "새로 나타난 눈결정을 골라 주세요.";
      if (album.collected.includes(id)) return "이미 주운 눈결정이에요.";
      if (!pose || !["idle", "walk", "run"].includes(pose.anim) || !(distanceTo(pose, crystal) <= REACH)) {
        return "눈결정 가까이 걸어가서 주워 주세요.";
      }
      album.collected.push(id);
      if (!album.kinds.includes(crystal.kind)) album.kinds.push(crystal.kind);
      album.kinds.sort((a, b) => a - b);
    } else if (op === "claim") {
      if (album.claimed) return "이미 오로라 장식을 받았어요.";
      if (!album.donations || album.kinds.length !== 6) return "눈덩이를 보태고 눈결정 여섯 종류를 모아 주세요.";
      album.claimed = true;
    } else return "축제 동작을 다시 선택해 주세요.";
    if (fresh) this.store?.put(TOTAL, count + 1);
    this.store?.put(ALBUM + userId, album);
    this.albums.set(userId, album);
    this.privateSend(userId, { t, ...album });
  }
}
