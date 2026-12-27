export function createWorldPhotoBindings(d) {
    return {
        obstacles: () => d.orbit.indoor ? d.orbit.indoor.obstacles : d.orbit.outdoorObstacles,
        floorHeight(x, z) {
            const ground = d.controller.space?.groundHeight?.(x, z);
            // Preserve missing ground semantics on the water branch (Math.max returns NaN).
            return d.rooms().insideRoom || !d.overPondWater(x, z) ? ground : Math.max(ground, d.waterY);
        },
        getState: () => ({
            world: d.player.parent !== null && !d.lobbyWorld.active && !d.lobbyTransition.active,
            region: d.biryongRealm()?.inBiryong === true ? "biryong" : "campus",
            space: d.rooms()?.currentSpace ?? null,
            grounded: d.controller.grounded,
            mounted: d.controller.mounted, combat: d.combatRuntime.active, cinematic: d.cinematic.active === true,
            transitioning: d.rooms()?.status().busy === true || d.biryongRealm()?.busy === true,
            accountId: d.getAccountId()
        }),
        getPointerLocked: () => d.pointerLock.status().locked,
        beforeOpen() {
            d.follow.stop(d.stopReason);
            d.playerAutoMove()?.pause(d.pauseReason);
            d.emoteMenu.setOpen(false);
            d.emotes.cancel("photo-mode");
        },
        requestPose: () => d.seats.isSeated ? "seated" : d.requestEmote("photo_pose"),
        cancelPose() { if (d.emotes.active?.id === "photo_pose")
            d.emotes.cancel("photo-mode-close"); },
        canUseShortcut: () => d.inputFocus.can("GAMEPLAY_SHORTCUT"),
        getMouseLook: () => ({ sensitivity: d.orbit.mouseSensitivity, invertY: d.orbit.invertMouseY }),
        getCaptureContext: () => ({ ...d.smartphone()?.captureContext(), roomStoryTicket: d.roomPhotoStory()?.ticket() }),
        async onCaptured(result, context) {
            const stored = await d.smartphone()?.capture(result, context) ?? null;
            d.roomPhotoStory()?.captured(stored, context.roomStoryTicket);
            return stored;
        },
        getAlbumLatest: () => d.smartphone()?.latestPhoto() ?? null,
        onOpenAlbum: (record) => d.smartphone()?.openAlbum(record) === true,
        pageHide(event, mode, panel, input) {
            mode.close("lifecycle");
            if (!event.persisted) {
                panel.destroy();
                input.destroy();
                mode.destroy();
            }
        }
    };
}
export function createWorldPhonePresentationBindings(d) {
    return {
        learningReturn: () => d.smartphone()?.close(),
        albumViewed: (record) => d.roomPhotoStory()?.albumViewed(record),
        getCaptureContext() {
            const p = d.player.getLocalPosition(), place = d.places.getCurrentPlaceZone();
            const room = d.rooms()?.status();
            return { position: { x: p.x, y: p.y, z: p.z }, mapSourceId: d.navigationSpaceId(),
                locationId: room?.insideRoom ? room.roomId : place?.id ?? null,
                locationName: room?.insideRoom ? (room.roomName || "실내") : place?.displayName || "캠퍼스",
                capturedAtWorld: { period: d.environmentWorldTime.status().period, environmentTime: d.environmentWorldTime.status().environmentTime,
                    serverNowMs: d.environmentWorldTime.status().clock.serverNowMs }, weatherId: d.environment.status().targetWeather };
        },
        canOpen: () => !d.lobbyWorld.active && !d.lobbyTransition.active && !d.rooms()?.status().busy && !d.biryongRealm()?.busy &&
            (d.inputFocus.can("WORLD_ACTION") || d.inputFocus.snapshot().topOwners.every(id => id === "hud-menu")),
        beforeOpen() {
            d.playerAutoMove()?.pause(d.pauseReason);
            d.hudMenu.setOpen(false, { focus: false });
            d.chatPanel.setOpen(false, { focus: false });
            d.emoteMenu.setOpen(false);
        },
        openFriends() {
            if (!d.social.available)
                return false;
            void d.friendPanel.setOpen(true);
            return d.friendPanel.open;
        },
        destinationClick() {
            const snapshot = d.navigation()?.getSnapshot();
            if (snapshot?.status === "GUIDING")
                d.smartphone()?.navigationStarted(snapshot.destination);
        },
        pageHide(event) { if (!event.persisted)
            d.smartphone()?.destroy(); }
    };
}
