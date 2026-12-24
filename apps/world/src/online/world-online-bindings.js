export function createOnlinePresentation(d) {
    return {
        avatarOptions(app, parent, camera, canvas) {
            return {
                app, parent, camera, canvas,
                // Tapping a nameplate inspects that player; never while typing a chat message.
                onInspect: (sessionId) => { if (!d.chatPanel().open)
                    void d.playerCard().open(sessionId); }
            };
        },
        hudElement: () => d.document.getElementById("online-status"),
        isSeated: () => d.seats.isSeated
    };
}
export function bindWorldOnlineEvents(online, d) {
    online.chat.feed.onChange(entries => d.chatPanel().renderFeed(entries));
    online.onRemoteTeleport(userId => {
        d.follow.notifyTeleport(userId);
        if (d.accompany()?.peerId === userId)
            void d.accompany().end("teleport");
    });
}
export function startPopulationLifecycle(d) {
    d.setHeartbeat(d.startHeartbeat({
        onRevoked: () => {
            // A world-only operator kick does not delete the account or character.
            // Stop Realtime immediately; the server rejects further heartbeats until expiry.
            d.online()?.stop();
            const status = d.document.getElementById('online-status');
            if (status)
                status.textContent = '관리자가 월드 접속을 종료했습니다. 차단 해제 후 새로고침하세요.';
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
        if (d.getCount())
            return d.getCount();
        d.setCount(d.startCount({
            onChange: () => d.lobbyPresenceSummary.update()
        }));
        d.lobbyPresenceSummary.update();
        return d.getCount();
    };
    if (d.getHeartbeat()?.initialPulse?.finally) {
        void d.getHeartbeat().initialPulse.finally(startPopulationCount);
    }
    else {
        startPopulationCount();
    }
}
export function bindPopulationPageHide(window, getCount) {
    window.addEventListener("pagehide", event => {
        if (!event.persisted)
            getCount()?.stop();
    });
}
