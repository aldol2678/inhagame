export function createWorldSocialPanelBindings(d) {
    return {
        playerCard() {
            return {
                panel: d.document.getElementById("player-card"),
                getRemote: (sessionId) => d.online()?.remotePlayer(sessionId) ?? null,
                getSelfUserId: () => d.online()?.userId ?? null,
                getPlaceZoneId: () => d.online()?.status().placeZone ?? null,
                onOpenChange: (open) => {
                    if (open)
                        d.playerCardInput.acquire();
                    else
                        d.playerCardInput.release();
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
                isBlocked: (userId) => d.social.isBlocked(userId),
                relationshipOf: (userId) => d.social.relationshipOf(userId),
                getAvailability: () => !d.online()?.userId ? "guest" : d.rooms()?.insideRoom ? "indoor"
                    : d.online().network?.zoneSynced ? "online" : d.online().network?.state === "OFFLINE" ? "offline" : "connecting",
                onInspect: (sessionId) => d.playerCard().open(sessionId),
                onWave: () => d.requestEmote("wave"),
                onOpenChange: (open) => {
                    if (open)
                        d.nearbyPanelInput.acquire();
                    else
                        d.nearbyPanelInput.release();
                },
                onOpen: () => { d.playerCard().close(); d.chatPanel().setOpen(false, { focus: false }); d.emoteMenu().setOpen(false); }
            };
        },
        friend() {
            return {
                toggle: d.document.getElementById("open-friends"),
                panel: d.document.getElementById("friend-panel"),
                onOpenChange: (open) => {
                    if (open)
                        d.friendPanelInput.acquire();
                    else
                        d.friendPanelInput.release();
                },
                fallbackFocus: () => d.document.body?.dataset?.lobbyShell === "true"
                    ? d.document.getElementById("lobby-friends-summary")
                    : d.document.getElementById("open-friends")
            };
        },
        guestbook() {
            return {
                panel: d.document.getElementById("guestbook-panel"),
                onOpenChange: (open) => {
                    if (open)
                        d.guestbookInput.acquire();
                    else
                        d.guestbookInput.release();
                },
                onOpenProfile: async (entry) => {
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
export function lobbyMenuTargets(document) {
    return {
        toggle: document.getElementById("lobby-menu-toggle"),
        panel: document.getElementById("lobby-menu"),
        profileButton: document.getElementById("lobby-open-profile"),
        settingsButton: document.getElementById("lobby-open-settings"),
        existingProfileButton: document.getElementById("open-profile"),
        existingSettingsButton: document.getElementById("open-settings")
    };
}
export function lobbyPlayerSummaryTargets(document) {
    return {
        nameElement: document.getElementById("lobby-player-name"),
        lookElement: document.getElementById("lobby-player-look"),
        progressionElement: document.getElementById("lobby-player-progression"),
        walletElement: document.getElementById("lobby-player-wallet"),
        accountElement: document.getElementById("lobby-player-account")
    };
}
export function lobbyPresenceSummaryTargets(document) {
    return {
        zoneElement: document.getElementById("lobby-zone-presence"),
        friendsButton: document.getElementById("lobby-friends-summary")
    };
}
