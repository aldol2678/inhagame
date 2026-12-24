export function createWorldDebugStatus(d) {
    /* Readback only: callers still own all runtime state and lifecycle. */
    return () => ({
        renderer: d.rendererName,
        graphics: d.graphics.status(),
        editorWorld: d.editorWorldStatus && {
            state: d.editorWorldStatus.state,
            worldId: d.editorWorldStatus.worldId ?? null,
            entities: d.editorWorldStatus.entities ?? 0,
            diagnostics: d.editorWorldStatus.diagnostics ?? [],
            error: d.editorWorldStatus.error ?? null
        },
        loading: d.worldLoading?.status?.() ?? null,
        bootRecovery: d.bootRecovery?.status() ?? null,
        lobby: d.lobbyWorld.status(),
        resume: d.resumeStore.read(),
        backGateLock: { open: d.backGateLock.open, ...d.backGateLock.definition },
        lobbyTransition: d.lobbyTransition.status(),
        lobbyMenuOpen: d.lobbyMenu.open,
        lobbyPlayer: d.lobbyPlayerSummary.status(),
        lobbyPresence: d.lobbyPresenceSummary.status(),
        lobbyQuest: d.lobbyQuestHighlight.status(),
        lobbyDailyLoop: d.lobbyDailyLoop.status(),
        lobbyReadiness: {
            state: d.lobbyPresenceSummary.status().degraded || d.lobbyQuestHighlight.health().degraded
                ? "DEGRADED_READY" : "READY",
            presenceDegraded: d.lobbyPresenceSummary.status().degraded,
            questDegraded: d.lobbyQuestHighlight.health().degraded
        },
        lobbySpawns: d.lobbySpawnRegistry.status((0, d.spawnProgressContext)()),
        activeZone: (d.biryongRealm?.inBiryong
            ? (0, d.getBiryongRealmPlaceZone)(d.player.getLocalPosition()) : d.places.getCurrentPlaceZone())?.id ?? null,
        placeZone: (d.biryongRealm?.inBiryong
            ? (0, d.getBiryongRealmPlaceZone)(d.player.getLocalPosition()) : d.places.getCurrentPlaceZone())?.id ?? null,
        audio: d.worldAudio?.status() ?? { context: "unavailable", degraded: true },
        renderChunks: d.streaming.snapshot(),
        streamingMetrics: d.streaming.getMetrics(),
        viewDistance: d.viewSettings.current.id,
        minimap: (() => { try {
            return d.minimap?.status() ?? null;
        }
        catch {
            return null;
        } })(),
        fullMap: (() => { try {
            return d.fullMap?.status() ?? null;
        }
        catch {
            return null;
        } })(),
        navigation: (() => {
            try {
                const s = d.navigation?.getSnapshot();
                return s ? {
                    status: s.status, destinationId: s.destination?.id ?? null, title: s.destination?.title ?? null,
                    mapSourceId: s.destination?.mapSourceId ?? null, routeMode: s.routeMode, routeVersion: s.routeVersion,
                    waypointIndex: s.waypointIndex, waypointCount: s.waypointCount, remainingDistance: s.remainingDistance,
                    guidanceBearing: s.guidanceBearing, offRoute: s.offRoute, rerouteCount: s.rerouteCount,
                    hudVisible: d.navigationHud?.visible ?? false
                } : null;
            }
            catch {
                return null;
            }
        })(),
        online: (() => { try {
            return d.online?.status() ?? null;
        }
        catch {
            return null;
        } })(),
        populationHeartbeat: (() => { try {
            return d.populationHeartbeat?.status() ?? null;
        }
        catch {
            return null;
        } })(),
        populationCount: (() => { try {
            return d.populationCount?.status() ?? null;
        }
        catch {
            return null;
        } })(),
        emote: d.emotes.active,
        photoMode: { active: d.photoMode.active, blocked: d.photoMode.blockedReason(), camera: d.photoCamera.snapshot(),
            input: d.photoInput.status(), panel: d.photoModePanel.status() },
        cinematic: d.cinematic.status(),
        seat: d.seats.seated?.id ?? null,
        follow: d.follow.status(),
        space: d.rooms.currentSpace,
        contextAction: d.contextActions.active?.id ?? null,
        transportAction: d.transportActions.active?.id ?? null,
        guestbook: {
            nearby: d.guestbookInteraction?.nearby ?? false,
            open: d.guestbookPanel.open,
            available: d.guestbook.available
        },
        personalRoom: d.rooms.currentSpace === "ROOM_PERSONAL_BASIC"
            ? { active: true, session: d.roomSession?.status() ?? null, sessionStats: d.roomSession?.stats ?? null, furniture: d.roomFurniture?.state() ?? null }
            : { active: false, sessionStats: d.roomSession?.stats ?? null },
        mcm2026: {
            preview: d.mcmEventPreviewMode,
            client: d.mcmEvent.status(),
            runtime: d.mcmEventRuntime.status(),
            minigame: d.mcmMinigame.status()
        },
        movementHud: d.controller.hudState ?? null,
        progression: d.progression.status(),
        shop: { ...d.shop.status(), ...d.shopPanel.status() },
        backgateTransit: { ...d.backgateTransit.status(), ...d.backgateTransitPanel.status() },
        worldRegion: d.biryongRealm?.status() ?? { regionId: d.WORLD_REGION_ID.CAMPUS },
        biryongStationTransit: d.biryongStationTransit?.status() ?? null,
        biryongVillageNpcs: d.biryongVillageNpcs?.status() ?? null,
        biryongVillageDialogue: d.biryongVillageDialogue?.status() ?? null,
        biryongRelationships: d.biryongRelationships.status(),
        combat: d.combatRuntime.snapshot(),
        combatMotion: d.combatWorldMotion.status(),
        combatFeedback: d.combatFeedback.status(),
        building5Combat: d.building5Combat.status(),
        wallet: d.wallet.status(),
        inventory: { ...d.inventory.status(), ...d.inventoryPanel.status() },
        dailyQuiz: { ...d.dailyQuiz.status(), panel: d.dailyQuizPanel.status() },
        attendance: { ...d.attendance.status(), panel: d.attendancePanel.status() },
        lifeSkillBook: { ...d.lifeSkillBook.status(), panel: d.lifeSkillBookPanel?.status() ?? null },
        fishing: { ...d.fishing.status(), panel: d.fishingPanel?.status() ?? null, visuals: d.fishingVisuals.status() },
        wardrobe: { ...d.loadout.status(), ...d.wardrobePanel.status() },
        equipment: d.equipmentProjection.status(),
        hudMenuOpen: d.hudMenu.open,
        keyboardHelpOpen: d.keyboardHelp?.open ?? false,
        pointerLock: d.pointerLock.status(),
        pointerLockHint: d.pointerLockHint.status(),
        cameraInput: d.cameraInputSettings.current,
        inputFocus: {
            ...d.inputFocus.snapshot(),
            owners: {
                chat: d.chatFocusClaim != null,
                hudMenu: d.hudMenuInput.active,
                keyboardHelp: d.keyboardHelpInput.active,
                fullMap: d.fullMapInput.active,
                shop: d.shopInput.active,
                backgateTransit: d.backgateTransitInput.active,
                biryongRegionTransition: d.biryongRegionTransitionInput.active,
                inventory: d.inventoryInput.active,
                wardrobe: d.wardrobeInput.active,
                cooking: d.cookingInput.active,
                dailyQuiz: d.dailyQuizInput.active,
                attendance: d.attendanceInput.active,
                lifeSkillBook: d.lifeSkillBookInput.active,
                fishing: d.fishingInput.active,
                npcDialogue: d.npcDialogueInput.active,
                mcmDialogue: d.mcmDialogueInput.active,
                biryongScripted: d.biryongScriptedInput.active,
                lobbyWorld: d.lobbyWorldInput.active,
                lobbyTransition: d.lobbyTransitionInput.active,
                profile: d.profileInput.active,
                viewSettings: d.viewSettingsInput.active,
                friendPanel: d.friendPanelInput.active,
                nearbyPanel: d.nearbyPanelInput.active,
                playerCard: d.playerCardInput.active,
                guestbook: d.guestbookInput.active,
                roomTransition: d.roomTransitionInput.active,
                backGateArrival: d.backGateArrivalInput.active,
                mcmEventInfo: d.mcmEventInfoInput.active
            }
        },
        position: d.player.getLocalPosition().toString(),
        nickname: d.profile.nickname,
        mounted: d.controller.mounted,
        characterModel: d.character.modelState,
        assetProductionCanary: {
            ...d.assetProductionCanary.status(),
            remote: d.assetCanaryRemoteControl.status(),
            remoteState: d.assetCanaryRemoteStateCurrent,
            telemetry: d.assetCanaryTelemetry.status(),
            character: d.character.assetCanary ?? null
        },
        landing: d.controller.landing,
        tourStage: d.tour.stage,
        npcTest: (() => { try {
            return d.npcTest?.getStatus?.() ?? null;
        }
        catch {
            return null;
        } })(),
        campusLife: d.campusLife?.getStatus?.() ?? null,
        landmarks: d.LANDMARKS,
        camera: { yaw: d.orbit.yaw, pitch: d.orbit.pitch, distance: d.orbit.distance, firstPerson: d.orbit.firstPerson, zoomLimits: d.orbit.zoomLimits }
    });
}
