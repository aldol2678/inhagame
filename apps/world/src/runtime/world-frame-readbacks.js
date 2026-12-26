export function updateWorldContextActions(d, dt, pos, inside, inBiryong, place) {
    const building5CombatAction = d.building5Combat.observe(pos, {
        placeZoneId: place?.id ?? d.combatRuntime.snapshot().placeZoneId,
        grounded: d.controller.grounded,
        blocked: inside || d.controller.mounted || d.seats.isSeated || d.lobbyWorld.active || d.lobbyTransition.active ||
            !d.inputFocus.can("WORLD_ACTION")
    });
    d.contextActions.set("building5-combat", building5CombatAction);
    d.accompany?.update();
    if (!inside)
        d.npcTest?.observePlace?.(place?.id, pos);
    if (!inside)
        d.core15Funnel?.observePlayerEncounter((0, d.getMapSocialMarkers)(), pos);
    // P1 unified interaction contract: dialogue > seated/seat > mount.
    // Keyboard shortcuts remain active, but the mobile-visible label never leaks E/F/M hints.
    const nearbySeat = d.seating.refreshNearby();
    const guestbookAction = d.guestbookInteraction?.observe(pos, { blocked: inside || d.controller.mounted }) ?? null;
    d.guestbookWorldLabel.update({
        visible: !inside && !d.guestbookPanel.open,
        nearby: d.guestbookInteraction?.nearby === true && !d.controller.mounted,
        available: d.guestbook.available
    });
    d.contextActions.set("seat", d.seats.isSeated ? {
        icon: "🧍", label: "일어나기", shortcut: "F", priority: 280, pressed: true,
        trigger: () => (0, d.toggleSeat)()
    } : nearbySeat ? {
        icon: "🪑", targetId: nearbySeat.id, label: "앉기", shortcut: "F", priority: 260, distance: nearbySeat.distance ?? 0,
        pressed: false, trigger: () => (0, d.toggleSeat)()
    } : null);
    d.contextActions.set("guestbook", guestbookAction);
    d.commissionTrials?.update();
    d.cookingFeature.update();
    d.contextActions.set("room-furniture", d.roomFurnitureFunctions.contextAction());
    d.contextActions.set("personal-room-environment", d.personalRoomEnvironment.contextAction());
    d.contextActions.set("dorm-furniture-shop", d.dormShop.contextAction());
    if (inside || d.controller.mounted)
        d.backgateTransitPanel.setOpen(false, { restoreFocus: false });
    d.contextActions.set("backgate-transit", inBiryong ? null : d.backgateTransit.observe(pos, (0, d.backgateTransitState)()));
    d.contextActions.set("biryong-station-transit", inBiryong
        ? d.biryongStationTransit?.observe(pos, {
            grounded: d.controller.grounded,
            blocked: d.biryongRealm.busy || d.controller.mounted || d.seats.isSeated || !d.inputFocus.can("WORLD_ACTION")
        }) ?? null
        : null);
    d.contextActions.set("biryong-npc", inBiryong
        ? d.biryongVillageDialogue?.getContextAction({
            blocked: d.biryongRealm.busy || d.controller.mounted || d.seats.isSeated ||
                d.combatRuntime.active || !d.inputFocus.can("WORLD_ACTION")
        }) ?? null
        : null);
    d.contextActions.set("inkyung-duck", inside ? null : d.inkyungDucks.getContextAction(pos));
    const fishingBlocked = inside || d.controller.mounted || d.seats.isSeated || d.fishingPanel?.open === true;
    if (!fishingBlocked && d.fishing.state === d.FISHING_CLIENT_STATE.UNAVAILABLE && (0, d.findNearbyFishingSpot)(pos))
        void d.fishing.probe();
    d.contextActions.set("inkyung-fishing", (0, d.fishingContextAction)(pos, {
        available: d.fishing.available, blocked: fishingBlocked,
        onOpen: (spot) => d.fishingPanel?.setOpen(true, spot)
    }));
    d.contextActions.set("inkyung-water-path", inside ? null : d.inkyungWaterPath.contextAction(pos));
    d.contextActions.set("biryong", inside ? null : d.biryong?.getContextAction(pos, { blocked: d.controller.mounted || d.seats.isSeated }) ?? null);
    d.contextActions.set("mcm-event", inside ? null : d.mcmEventRuntime.contextAction());
    d.contextActions.set("mcm-minigame", d.rooms.currentSpace === d.MCM_2026_ROOM_ID ? d.mcmMinigame.contextAction() : null);
    // S1-C2: while following, the shared slot offers the stop (no separate Follow button).
    d.contextActions.set("follow", d.follow.active ? {
        icon: "👣", label: "친구 따라가기 중지", priority: d.FOLLOW_CONTEXT_PRIORITY, pressed: true,
        trigger: () => d.follow.stop(d.FollowStopReason.EXPLICIT)
    } : null);
    // Public lobby door, protected B1 transfers, inner reader and public-side guide.
    d.contextActions.set("jeongseok-interior", inBiryong ? null : d.jeongseokInterior.contextAction({
        position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted
    }));
    d.jeongseokInterior.update();
    d.jeongseokScenes.activeScene()?.update(pos, dt);
    // Club Room P0 door: 🚪 동아리방 들어가기 outside, 🚪 본관으로 나가기 inside.
    d.contextActions.set("jeongseok-gate", inBiryong ? null : d.jeongseok.contextAction({
        position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted, space: d.rooms.currentSpace, busy: d.rooms.status().busy
    }));
    d.contextActions.set("jeongseok-guide", inBiryong ? null : d.jeongseok.npcContextAction({
        position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted, space: d.rooms.currentSpace, busy: d.rooms.status().busy
    }));
    if (inBiryong) {
        d.contextActions.set("room-door", null);
        d.contextActions.set("personal-room-door", null);
        d.contextActions.set("friend-room-knock", null);
    }
    else {
        d.contextActions.set("room-door", d.rooms.contextAction({ position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted }));
        d.contextActions.set("personal-room-door", d.personalRoomInteraction?.contextAction({
            position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted
        }) ?? null);
        d.contextActions.set("friend-room-knock", d.friendRoomVisit?.contextAction({
            position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted
        }) ?? null);
    }
    d.contextActions.set("npc", inside ? null : d.npcTest?.getContextAction?.() ?? null);
    d.contextActions.set("inkyung-daily", inside ? null : d.inkyungDailyNpcs.getContextAction());
    // Transport has its own slot: a nearby NPC and the bike are offered together (F and M).
    const mountContextAction = d.controller.getMountContextAction();
    // Recheck the live gate/locks and mount offer at activation, even for a retained button callback.
    d.transportActions.set("mount", mountContextAction ? { ...mountContextAction, trigger: () => d.controller.transportAction() } : null);
    if (d.combatRuntime.active) {
        for (const key of [
            "seat", "room-furniture", "personal-room-environment", "guestbook", "dorm-furniture-shop", "backgate-transit", "biryong-station-transit",
            "biryong-npc", "inkyung-duck", "inkyung-daily", "inkyung-fishing", "inkyung-water-path", "biryong", "mcm-event", "mcm-minigame", "follow",
            "room-door", "personal-room-door", "npc", "jeongseok-gate", "jeongseok-guide", "jeongseok-interior"
        ])
            d.contextActions.set(key, null);
        d.transportActions.set("mount", null);
    }
    const suspended = (0, d.worldActionsSuspended)();
    d.contextActions.setSuspended(suspended);
    d.transportActions.setSuspended(suspended);
    d.contextActions.refresh();
    d.transportActions.refresh();
}
// Same local-body envelope the orbit uses before it hides the player's own mesh.
const PHOTO_SUBJECT_CLEARANCE = 0.6;
export function updateWorldFrameReadbacks(d, dt, pos, inside) {
    // One camera-transform owner per frame: the photo rig while Photo Mode is open, otherwise
    // the gameplay orbit and the scripted overrides layered on it.
    if (d.photoMode.active && d.photoMode.applyCamera(dt)) {
        // Keep the local body hidden only while the photo camera is still at the eye (entry
        // from first person shows the same frame); it reappears once the camera moves away.
        const eye = { x: pos.x, y: pos.y + d.character.eyeHeight, z: pos.z };
        d.character.setCameraOccluded(d.photoCamera.distanceTo(eye) < PHOTO_SUBJECT_CLEARANCE);
    }
    else {
        d.orbit.apply(pos, d.character.eyeHeight);
        d.character.setCameraOccluded(d.orbit.localVisualOccluded);
        if (!inside) {
            d.biryong?.applyCamera();
            d.backGateArrival?.applyCamera();
            if (!d.biryongRealm?.inBiryong && !d.backGateArrivalInput.active && !d.controller.mounted && !d.seats.isSeated)
                (0, d.applyDialogueShot)(pos);
            else
                d.clearDialogueShot();
        }
        else
            d.clearDialogueShot();
    }
    d.profile.update(d.controller.mounted, d.character.nameplateHeight, d.orbit.firstPerson);
    try {
        d.navigation?.update({ position: pos, yaw: d.orbit.yaw, spaceId: (0, d.navigationSpaceId)() });
    }
    catch (error) {
        console.warn("Navigation update failed:", error);
    }
    d.minimap?.update();
    d.fullMap?.update();
    d.questHud?.update();
    (0, d.renderNavigationHud)();
    // Own chat bubble above the local nameplate; hidden in first person (the feed shows it).
    const say = d.online?.chat.ownBubble() ?? null;
    const showBubble = !!say && !d.orbit.firstPerson && !d.nameplateEl.hidden;
    if (showBubble) {
        if (d.localBubble.textContent !== say)
            d.localBubble.textContent = say;
        d.localBubble.style.left = d.nameplateEl.style.left;
        d.localBubble.style.top = `calc(${d.nameplateEl.style.top} - 26px)`;
    }
    d.localBubble.hidden = !showBubble;
}
