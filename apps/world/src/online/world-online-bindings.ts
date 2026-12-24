// Presentation and lifecycle coordination only. Main chooses authentication,
// moderation, and telemetry constructors/policies; the clients own RPC/retention.
export interface OnlinePresentationOptions {
  document: Pick<Document, "getElementById">;
  chatPanel(): { open: boolean };
  playerCard(): { open(sessionId: string): unknown };
  seats: { isSeated: boolean };
}
export function createOnlinePresentation(d: OnlinePresentationOptions) {
  return {
    avatarOptions<A, P, C, E>(app: A, parent: P, camera: C, canvas: E) {
      return {
        app, parent, camera, canvas,
        // Tapping a nameplate inspects that player; never while typing a chat message.
        onInspect: (sessionId: string) => { if (!d.chatPanel().open) void d.playerCard().open(sessionId); }
      };
    },
    hudElement: () => d.document.getElementById("online-status"),
    isSeated: () => d.seats.isSeated
  };
}

type OnlineEvents<E> = {
  chat: { feed: { onChange(callback: (entries: E) => unknown): unknown } };
  onRemoteTeleport(callback: (userId: string) => void): unknown;
};
export function bindWorldOnlineEvents<E>(online: OnlineEvents<E>, d: {
  chatPanel(): { renderFeed(entries: E): unknown };
  follow: { notifyTeleport(userId: string): unknown };
  accompany(): { peerId?: string | null; end(reason: "teleport"): unknown } | null | undefined;
}) {
  online.chat.feed.onChange(entries => d.chatPanel().renderFeed(entries));
  online.onRemoteTeleport(userId => {
    d.follow.notifyTeleport(userId);
    if (d.accompany()?.peerId === userId) void d.accompany()!.end("teleport");
  });
}

export type PopulationSpace = "housing_lobby" | "personal_room" | "club_room" | "lobby" | "campus";
export interface PopulationCallbacks {
  onRevoked(): void;
  getSnapshot(): { placeZoneId: string | null; space: PopulationSpace };
}
type CountCallbacks = { onChange(): unknown };
type Heartbeat = { initialPulse?: { finally(callback: () => unknown): unknown } | null };
type Count = { stop(): unknown };
export interface PopulationLifecycleOptions<H extends Heartbeat, C extends Count> {
  document: Pick<Document, "getElementById">;
  online(): { stop(): unknown } | null | undefined;
  rooms(): { insideRoom: boolean; room?: { type?: string } | null };
  places: { getCurrentPlaceZone(): { id: string } | null | undefined };
  lobbyWorld: { active: boolean };
  lobbyPresenceSummary: { update(): unknown };
  startHeartbeat(callbacks: PopulationCallbacks): H | null;
  startCount(callbacks: CountCallbacks): C | null;
  getHeartbeat(): H | null;
  setHeartbeat(value: H | null): void;
  getCount(): C | null;
  setCount(value: C | null): void;
}

export function startPopulationLifecycle<H extends Heartbeat, C extends Count>(d: PopulationLifecycleOptions<H, C>) {
  d.setHeartbeat(d.startHeartbeat({
    onRevoked: () => {
      // A world-only operator kick does not delete the account or character.
      // Stop Realtime immediately; the server rejects further heartbeats until expiry.
      d.online()?.stop();
      const status = d.document.getElementById('online-status');
      if (status) status.textContent = '관리자가 월드 접속을 종료했습니다. 차단 해제 후 새로고침하세요.';
    },
    getSnapshot: () => ({
      placeZoneId: d.rooms().insideRoom ? null : d.places.getCurrentPlaceZone()?.id ?? null,
      space: d.rooms().insideRoom
        ? d.rooms().room?.type === "housing_lobby" ? "housing_lobby"
          : d.rooms().room?.type === "personal" ? "personal_room"
          : "club_room"
        : d.lobbyWorld.active ? "lobby" : "campus"
    })
  }));
  const startPopulationCount = () => {
    if (d.getCount()) return d.getCount();
    d.setCount(d.startCount({
      onChange: () => d.lobbyPresenceSummary.update()
    }));
    d.lobbyPresenceSummary.update();
    return d.getCount();
  };
  if (d.getHeartbeat()?.initialPulse?.finally) {
    void d.getHeartbeat()!.initialPulse!.finally(startPopulationCount);
  } else {
    startPopulationCount();
  }
}

export function bindPopulationPageHide(window: Pick<Window, "addEventListener">, getCount: () => Count | null | undefined) {
  window.addEventListener("pagehide", event => {
    if (!event.persisted) getCount()?.stop();
  });
}
