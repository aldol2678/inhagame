// World-side presentation wiring. Server and controller decisions stay in main/their clients.
// Read late peers at callback time, never at construction (some are declared later).
type Focus = { acquire(): unknown; release(): unknown };
type Doc = Pick<Document, "getElementById" | "body">;
type UserId = string;
type SessionId = string;
type Remote = { userId?: string; sessionId?: string };
type Position = { x: number; z: number };
type Online = {
  userId?: string | null;
  remotePlayer(sessionId: SessionId): Remote | null | undefined;
  status(): { placeZone?: string | null };
  nearbyRemotes?(): Remote[] | null | undefined;
  network?: { placeZoneId?: string | null; zoneSynced?: boolean; state?: string } | null;
};
type Social = { isBlocked(userId: UserId): boolean; relationshipOf(userId: UserId): string };
type PlayerCard = { open(sessionId: SessionId): unknown; openUser(userId: UserId, nickname: string): unknown; close(): unknown };
type Panel = { setOpen(open: boolean): unknown };
type Entry = { mine: boolean; userId: UserId; nickname: string };
export interface WorldSocialPanelOptions {
  document: Doc;
  playerCardInput: Focus;
  nearbyPanelInput: Focus;
  friendPanelInput: Focus;
  guestbookInput: Focus;
  online(): Online | null | undefined;
  rooms(): { insideRoom: boolean } | null | undefined;
  player: { getLocalPosition(): Position };
  social: Social;
  playerCard(): PlayerCard;
  chatPanel(): { setOpen(open: boolean, options: { focus: false }): unknown };
  emoteMenu(): Panel;
  guestbookPanel(): Panel;
  requestEmote(name: "wave"): unknown;
}
export function createWorldSocialPanelBindings(d: WorldSocialPanelOptions) {
  return {
    playerCard() {
      return {
        panel: d.document.getElementById("player-card"),
        getRemote: (sessionId: SessionId) => d.online()?.remotePlayer(sessionId) ?? null,
        getSelfUserId: () => d.online()?.userId ?? null,
        getPlaceZoneId: () => d.online()?.status().placeZone ?? null,
        onOpenChange: (open: boolean) => {
          if (open) d.playerCardInput.acquire();
          else d.playerCardInput.release();
        }
      };
    },
    nearby() {
      return {
        toggle: d.document.getElementById("nearby-toggle"), panel: d.document.getElementById("nearby-panel"),
        getRemotes: () => d.online()?.nearbyRemotes?.() ?? [],
        getPosition: () => d.player.getLocalPosition(),
        getZoneId: () => d.online()?.network?.placeZoneId ?? null,
        getSelfUserId: () => d.online()?.userId ?? null,
        isBlocked: (userId: UserId) => d.social.isBlocked(userId),
        relationshipOf: (userId: UserId) => d.social.relationshipOf(userId),
        getAvailability: () => !d.online()?.userId ? "guest" : d.rooms()?.insideRoom ? "indoor"
          : d.online()!.network?.zoneSynced ? "online" : d.online()!.network?.state === "OFFLINE" ? "offline" : "connecting",
        onInspect: (sessionId: SessionId) => d.playerCard().open(sessionId),
        onWave: () => d.requestEmote("wave"),
        onOpenChange: (open: boolean) => {
          if (open) d.nearbyPanelInput.acquire();
          else d.nearbyPanelInput.release();
        },
        onOpen: () => { d.playerCard().close(); d.chatPanel().setOpen(false, { focus: false }); d.emoteMenu().setOpen(false); }
      };
    },
    friend() {
      return {
        toggle: d.document.getElementById("open-friends"),
        panel: d.document.getElementById("friend-panel"),
        onOpenChange: (open: boolean) => {
          if (open) d.friendPanelInput.acquire();
          else d.friendPanelInput.release();
        },
        fallbackFocus: () => d.document.body?.dataset?.lobbyShell === "true"
          ? d.document.getElementById("lobby-friends-summary")
          : d.document.getElementById("open-friends")
      };
    },
    guestbook() {
      return {
        panel: d.document.getElementById("guestbook-panel"),
        onOpenChange: (open: boolean) => {
          if (open) d.guestbookInput.acquire();
          else d.guestbookInput.release();
        },
        onOpenProfile: async (entry: Entry) => {
          if (entry.mine) {
            d.document.getElementById("open-profile")?.click();
            await d.guestbookPanel().setOpen(false);
            return true;
          }
          const opening = d.playerCard().openUser(entry.userId, entry.nickname);
          await d.guestbookPanel().setOpen(false);
          return opening;
        }
      };
    },
    accompany() {
      return {
        panel: d.document.getElementById("accompany-panel"),
        getSelfUserId: () => d.online()?.userId ?? null
      };
    }
  };
}

// Bind DOM targets at the same time as the original constructors; keep late readings lazy.
export function lobbyMenuTargets(document: Doc) {
  return {
    toggle: document.getElementById("lobby-menu-toggle"),
    panel: document.getElementById("lobby-menu"),
    profileButton: document.getElementById("lobby-open-profile"),
    settingsButton: document.getElementById("lobby-open-settings"),
    existingProfileButton: document.getElementById("open-profile"),
    existingSettingsButton: document.getElementById("open-settings")
  };
}
export function lobbyPlayerSummaryTargets(document: Doc) {
  return {
    nameElement: document.getElementById("lobby-player-name"),
    lookElement: document.getElementById("lobby-player-look"),
    progressionElement: document.getElementById("lobby-player-progression"),
    walletElement: document.getElementById("lobby-player-wallet"),
    accountElement: document.getElementById("lobby-player-account")
  };
}
export function lobbyPresenceSummaryTargets(document: Doc) {
  return {
    zoneElement: document.getElementById("lobby-zone-presence"),
    friendsButton: document.getElementById("lobby-friends-summary")
  };
}
