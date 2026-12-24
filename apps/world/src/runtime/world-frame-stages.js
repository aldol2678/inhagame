export function createWorldFrameStages(d) {
    const { syncAudio, renderNavigationHud, now, refreshJeongseokStay, locomotion, roadviewGroundHeight } = d;
    const checkShopAccess = (access) => access();
    const LOBBY_SUMMARY_INTERVAL_S = 0.25;
    let lobbySummaryElapsed = LOBBY_SUMMARY_INTERVAL_S;
    // The lobby camera is static; settle its maps/zone/HUD once per position.
    let lobbyHudSettledKey = null;
    let furnitureRefreshSeconds = 0;
    let lastAudioDebugAt = 0;
    // true: a transition/lobby/cinematic owns the frame; caller must return immediately.
    function handleGuardedFrame(dt) {
        syncAudio();
        d.photoMode.update();
        d.dormShop.update();
        if (d.shopPanel.open && d.activeShopAccess && (d.rooms.status().busy || d.biryongRealm?.busy ||
            d.lobbyWorld.active || d.lobbyTransition.active || d.controller.mounted || d.combatRuntime.active || !checkShopAccess(d.activeShopAccess))) {
            d.shopPanel.setOpen(false);
        }
        if (d.rooms.status().busy || d.personalRoomInteraction?.opening || d.biryongRealm?.busy || d.lobbyWorld.active || d.lobbyTransition.active)
            d.playerActivityAudio.reset();
        // Only render the camera while a room/region transaction owns the coordinate frame.
        // Campus observers, resume writes and local motion must not consume an intermediate pose.
        if (d.rooms.status().busy || d.personalRoomInteraction?.opening || d.biryongRealm?.busy) {
            d.orbit.apply(d.player.getLocalPosition(), d.character.eyeHeight);
            return true;
        }
        d.roomSession?.update(dt);
        if (d.rooms.currentSpace === "ROOM_PERSONAL_BASIC") {
            furnitureRefreshSeconds += dt;
            if (furnitureRefreshSeconds >= 15) {
                furnitureRefreshSeconds = 0;
                void d.roomFurniture?.refresh();
            }
        }
        else
            furnitureRefreshSeconds = 0;
        if (d.audioDebug && now() - lastAudioDebugAt > 250) {
            lastAudioDebugAt = now();
            d.audioDebug.textContent = JSON.stringify({ ...(d.worldAudio?.status() ?? { degraded: true }), activity: d.playerActivityAudio.status() }, null, 2);
        }
        if (d.lobbyWorld.active || d.lobbyTransition.active) {
            d.inkyungLivingMoment?.setSuppressed(true);
            d.guestbookWorldLabel.hide();
            d.contextActions.set("backgate-transit", null);
            d.backgateTransitPanel.setOpen(false, { restoreFocus: false });
            // The summaries are DOM readbacks of slow-moving state; they do not need to run every frame.
            lobbySummaryElapsed += dt;
            if (lobbySummaryElapsed >= LOBBY_SUMMARY_INTERVAL_S) {
                lobbySummaryElapsed = 0;
                d.lobbyPresenceSummary.update();
                d.lobbyQuestHighlight.update();
                d.backGateLock.refresh();
            }
        }
        if (d.lobbyTransition.active) {
            d.helicopterFlightHud.update({ suppressed: true });
            const pos = d.player.getLocalPosition();
            d.lobbyTransition.update(Math.min(dt, 0.05));
            d.streaming.update(dt, pos);
            d.places.update(pos);
            d.minimap?.update();
            d.fullMap?.update();
            renderNavigationHud();
            return true;
        }
        if (d.lobbyWorld.active) {
            d.helicopterFlightHud.update({ suppressed: true });
            const pos = d.player.getLocalPosition();
            d.lobbyWorld.update(Math.min(dt, 0.05));
            d.streaming.update(dt, pos);
            const lobbyHudKey = `${pos.x}|${pos.z}`;
            if (lobbyHudKey !== lobbyHudSettledKey) {
                d.places.update(pos);
                d.minimap?.update();
                d.fullMap?.update();
                renderNavigationHud();
                // Keep refreshing until the minimap exists so it still gets its hidden state and geometry mount.
                lobbyHudSettledKey = d.minimap ? lobbyHudKey : null;
            }
            return true;
        }
        lobbyHudSettledKey = null;
        if (d.cinematic.active) {
            const step = Math.min(dt, 0.05);
            const pos = d.player.getLocalPosition();
            d.playerActivityAudio.reset();
            d.inkyungLivingMoment?.setSuppressed(true);
            d.guestbookWorldLabel.hide();
            d.helicopterFlightHud.update({ suppressed: true });
            d.cinematic.update(dt);
            d.character.setMounted(false);
            d.character.setFirstPerson(false);
            d.character.update(step, {
                mounted: false, moving: false, grounded: d.controller.grounded, emote: null, seated: false
            });
            d.streaming.update(step, pos, d.cinematic.streamingInterestPoints());
            d.places.update(pos);
            d.orbit.apply(pos, d.character.eyeHeight);
            d.cinematic.applyCamera();
            d.minimap?.update();
            d.fullMap?.update();
            renderNavigationHud();
            return true;
        }
        return false;
    }
    // Ordinary World stage. Samples footsteps immediately around the real controller and
    // preserves the original ordering of input, collision, combat and character animation.
    function updateLocomotion(dt, inside) {
        d.inkyungLivingMoment?.setSuppressed(inside);
        // Follow reads human input first; Auto Move supplies the existing world-space assist.
        d.follow.update();
        d.playerAutoMove?.update(d.navigation?.getSnapshot() ?? null, d.player.getLocalPosition());
        // Correct restored/teleported unauthorized positions and refresh collision before locomotion.
        d.jeongseokInterior.update();
        d.jeongseokScenes.activeScene()?.setGateAccess(d.jeongseokPolicy.allowsStay());
        if (now() - d.jeongseokCheckAt > 30_000)
            refreshJeongseokStay();
        const footstepFrom = d.player.getLocalPosition().clone();
        const footstepGroundedBefore = d.controller.grounded;
        if (!d.seating.beforeController())
            d.controller.update(Math.min(dt, 0.05), d.orbit.yaw);
        d.playerActivityAudio.observeMove({
            from: footstepFrom, to: d.player.getLocalPosition(), dt, space: d.controller.space.id,
            groundedBefore: footstepGroundedBefore, grounded: d.controller.grounded, moving: d.controller.moving,
            inputEnabled: d.controller.inputEnabled, mounted: d.controller.mounted, swimming: d.controller.swimming === true,
            seated: d.seats.isSeated, blocked: d.controller.groundMovementLocks.size > 0,
            walkSpeed: d.controller.walkSpeed, maxSpeed: d.controller.sprintSpeed
        });
        if (!d.combatFeedback.hitstopActive())
            d.combatWorldMotion.update();
        d.helicopterFlightHud.update();
        d.orbit.setMounted(d.controller.mounted);
        d.character.setMounted(d.controller.mounted);
        // Photo Mode shows the local body once its camera leaves the eye (see subject clearance later in the frame).
        d.character.setFirstPerson(d.orbit.firstPerson && !d.photoMode.active);
        // Locomotion outranks expression: moving, mounting or an incompatible jump ends the emote.
        const emote = d.emotes.update(locomotion());
        d.emoteMenu.setAvailable(!d.controller.mounted && !d.combatRuntime.active);
        d.character.update(Math.min(dt, 0.05), {
            ...locomotion(),
            flightClearance: d.player.getLocalPosition().y - d.controller.groundY - roadviewGroundHeight(d.player.getLocalPosition().x, d.player.getLocalPosition().z),
            emote,
            seated: d.seats.isSeated,
            poseOffsets: d.combatFeedback.poseOffsets() ?? d.biryong?.poseOffsets() ?? null
        });
    }
    return { handleGuardedFrame, updateLocomotion };
}
