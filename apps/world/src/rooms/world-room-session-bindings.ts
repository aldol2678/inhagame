// World composition only. Room access, membership, account identity and storage remain
// owned by the existing room session/furniture clients and server.
type Role = "owner" | "visitor";
export type RoomSnapshot = {
  active: boolean; phase: "IDLE" | "CHECKING" | "READY" | "DEGRADED" | "LOCAL";
  roomId: string | null; role: Role | null; count: number; ownerDisplayName?: string | null;
  participants: readonly unknown[];
};
export type RoomTransitionSnapshot = {
  roomId: string | null;
  metadata?: { personalRoomId?: string | null; ownerUserId?: string | null; visitRole?: Role | null; ownerDisplayName?: string | null } | null;
};
type RoomEntry = { roomId: string; ownerUserId: string; role: Role; ownerDisplayName: string | null };
export interface WorldRoomSessionOptions {
  rooms(): { currentSpace: string; exit(options: {force: true}): unknown };
  roomSession(): { status(): Pick<RoomSnapshot,"active"|"roomId">; stop(): unknown; enter(options: RoomEntry): unknown };
  roomFurniture(): { reset(): unknown; bind(roomId: string): unknown };
  cookingFeature(): { reset(): unknown; update(): unknown };
  roomHud: { update(state: RoomSnapshot): unknown };
  ownerKnocks: { readonly running: boolean; start(): unknown; stop(): unknown };
  knockPrompt: { clear(): unknown; prune(): unknown };
  zoneEl: { textContent: string | null };
  diffRoomVisitors(previous: RoomSnapshot, next: RoomSnapshot): { joined: string[]; left: string[] };
  showWorldStatus(message: string): unknown;
  announceFurnitureCompatibility(): unknown;
}

export function createWorldRoomSessionBindings(d: WorldRoomSessionOptions) {
  const syncOwnerKnocks = (state: RoomSnapshot) => {
    const home = state.active && state.role === "owner";
    if (home && !d.ownerKnocks.running) d.ownerKnocks.start();
    else if (!home && d.ownerKnocks.running) { d.ownerKnocks.stop(); d.knockPrompt.clear(); }
    if (home) d.knockPrompt.prune();
  };
  let lastRoomVisitors: RoomSnapshot | null = null;
  const announceRoomVisitors = (state: RoomSnapshot) => {
    const ready = state.active && state.phase === "READY";
    // The first READY snapshot of a stay is the baseline: only later arrivals and departures are news.
    if (!ready || lastRoomVisitors?.roomId !== state.roomId) {
      lastRoomVisitors = ready ? state : (state.active ? lastRoomVisitors : null);
      return;
    }
    const { joined, left } = d.diffRoomVisitors(lastRoomVisitors!, state);
    lastRoomVisitors = state;
    if (joined.length) d.showWorldStatus(`${joined.join(", ")}님이 놀러 왔어요 👋`);
    else if (left.length) d.showWorldStatus(`${left.join(", ")}님이 돌아갔어요`);
  };
  const roomLocationLabel = (state: RoomSnapshot) => state.role === "owner"
    ? `🏠 제1생활관 · 내 방 · ${state.count}명`
    : `🏠 제1생활관 · ${state.ownerDisplayName ?? "친구"}의 방 · ${state.count}명`;
  return {
    onAccessLost({ role, reason }: { role: Role; reason: string }) {
      if (d.rooms().currentSpace !== "ROOM_PERSONAL_BASIC") return;
      d.rooms().exit({ force: true });
      d.showWorldStatus(role === "owner" || reason === "IDENTITY" || reason === "SIGNED_OUT"
        ? "개인방 연결이 끊겨 생활관 로비로 돌아왔어요."
        : reason === "ROOM_PRIVATE" ? "친구가 방을 비공개로 바꿔 생활관 로비로 돌아왔어요."
          : "방 방문 권한이 바뀌어 생활관 로비로 돌아왔어요.");
    },
    onSessionChange(state: RoomSnapshot) {
      d.roomHud.update(state);
      announceRoomVisitors(state);
      syncOwnerKnocks(state);
      if (state.active && d.rooms().currentSpace === "ROOM_PERSONAL_BASIC") d.zoneEl.textContent = roomLocationLabel(state);
    },
    onRoomChange(status: RoomTransitionSnapshot) {
      const meta = status.roomId === "ROOM_PERSONAL_BASIC" ? status.metadata : null;
      if (!meta?.personalRoomId || !meta?.ownerUserId) { d.cookingFeature().reset(); d.roomSession().stop(); d.roomFurniture().reset(); return; }
      d.announceFurnitureCompatibility();
      d.cookingFeature().update();
      void d.roomFurniture().bind(meta.personalRoomId.toLowerCase());
      const current = d.roomSession().status();
      if (current.active && current.roomId === meta.personalRoomId.toLowerCase()) return;
      void d.roomSession().enter({
        roomId: meta.personalRoomId, ownerUserId: meta.ownerUserId,
        role: meta.visitRole === "visitor" ? "visitor" : "owner",
        ownerDisplayName: meta.ownerDisplayName ?? null
      });
    }
  };
}
