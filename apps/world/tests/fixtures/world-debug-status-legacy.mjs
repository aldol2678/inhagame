// Frozen pre-M13 readback expression from 0e99c38; no application import.
export const legacyExpression = `() => ({
    renderer: rendererName,
    graphics: graphics.status(),
    editorWorld: editorWorldStatus && {
      state: editorWorldStatus.state,
      worldId: editorWorldStatus.worldId ?? null,
      entities: editorWorldStatus.entities ?? 0,
      diagnostics: editorWorldStatus.diagnostics ?? [],
      error: editorWorldStatus.error ?? null
    },
    loading: worldLoading?.status?.() ?? null,
    bootRecovery: globalThis.__INHA_WORLD_BOOT_RECOVERY__?.status() ?? null,
    lobby: lobbyWorld.status(),
    resume: resumeStore.read(),
    backGateLock: { open: backGateLock.open, ...backGateLock.definition },
    lobbyTransition: lobbyTransition.status(),
    lobbyMenuOpen: lobbyMenu.open,
    lobbyPlayer: lobbyPlayerSummary.status(),
    lobbyPresence: lobbyPresenceSummary.status(),
    lobbyQuest: lobbyQuestHighlight.status(),
    lobbyDailyLoop: lobbyDailyLoop.status(),
    lobbyReadiness: {
      state: lobbyPresenceSummary.status().degraded || lobbyQuestHighlight.health().degraded
        ? "DEGRADED_READY" : "READY",
      presenceDegraded: lobbyPresenceSummary.status().degraded,
      questDegraded: lobbyQuestHighlight.health().degraded
    },
    lobbySpawns: lobbySpawnRegistry.status(spawnProgressContext()),
    activeZone: (biryongRealm?.inBiryong
      ? getBiryongRealmPlaceZone(player.getLocalPosition()) : places.getCurrentPlaceZone())?.id ?? null,
    placeZone: (biryongRealm?.inBiryong
      ? getBiryongRealmPlaceZone(player.getLocalPosition()) : places.getCurrentPlaceZone())?.id ?? null,
    audio: worldAudio?.status() ?? { context: "unavailable", degraded: true },
    renderChunks: streaming.snapshot(),
    streamingMetrics: streaming.getMetrics(),
    viewDistance: viewSettings.current.id,
    minimap: (() => { try { return minimap?.status() ?? null; } catch { return null; } })(),
    fullMap: (() => { try { return fullMap?.status() ?? null; } catch { return null; } })(),
    navigation: (() => {
      try {
        const s = navigation?.getSnapshot();
        return s ? {
          status: s.status, destinationId: s.destination?.id ?? null, title: s.destination?.title ?? null,
          mapSourceId: s.destination?.mapSourceId ?? null, routeMode: s.routeMode, routeVersion: s.routeVersion,
          waypointIndex: s.waypointIndex, waypointCount: s.waypointCount, remainingDistance: s.remainingDistance,
          guidanceBearing: s.guidanceBearing, offRoute: s.offRoute, rerouteCount: s.rerouteCount,
          hudVisible: navigationHud?.visible ?? false
        } : null;
      } catch { return null; }
    })(),
    online: (() => { try { return online?.status() ?? null; } catch { return null; } })(),
    populationHeartbeat: (() => { try { return populationHeartbeat?.status() ?? null; } catch { return null; } })(),
    populationCount: (() => { try { return populationCount?.status() ?? null; } catch { return null; } })(),
    emote: emotes.active,
    photoMode: { active: photoMode.active, blocked: photoMode.blockedReason(), camera: photoCamera.snapshot(),
      input: photoInput.status(), panel: photoModePanel.status() },
    cinematic: cinematic.status(),
    seat: seats.seated?.id ?? null,
    follow: follow.status(),
    space: rooms.currentSpace,
    contextAction: contextActions.active?.id ?? null,
    transportAction: transportActions.active?.id ?? null,
    guestbook: {
      nearby: guestbookInteraction?.nearby ?? false,
      open: guestbookPanel.open,
      available: guestbook.available
    },
    personalRoom: rooms.currentSpace === "ROOM_PERSONAL_BASIC"
      ? { active: true, session: roomSession?.status() ?? null, sessionStats: roomSession?.stats ?? null, furniture: roomFurniture?.state() ?? null }
      : { active: false, sessionStats: roomSession?.stats ?? null },
    mcm2026: {
      preview: mcmEventPreviewMode,
      client: mcmEvent.status(),
      runtime: mcmEventRuntime.status(),
      minigame: mcmMinigame.status()
    },
    movementHud: controller.hudState ?? null,
    progression: progression.status(),
    shop: { ...shop.status(), ...shopPanel.status() },
    backgateTransit: { ...backgateTransit.status(), ...backgateTransitPanel.status() },
    worldRegion: biryongRealm?.status() ?? { regionId: WORLD_REGION_ID.CAMPUS },
    biryongStationTransit: biryongStationTransit?.status() ?? null,
    biryongVillageNpcs: biryongVillageNpcs?.status() ?? null,
    biryongVillageDialogue: biryongVillageDialogue?.status() ?? null,
    biryongRelationships: biryongRelationships.status(),
    combat: combatRuntime.snapshot(),
    combatMotion: combatWorldMotion.status(),
    combatFeedback: combatFeedback.status(),
    building5Combat: building5Combat.status(),
    wallet: wallet.status(),
    inventory: { ...inventory.status(), ...inventoryPanel.status() },
    dailyQuiz: { ...dailyQuiz.status(), panel: dailyQuizPanel.status() },
    attendance: { ...attendance.status(), panel: attendancePanel.status() },
    lifeSkillBook: { ...lifeSkillBook.status(), panel: lifeSkillBookPanel?.status() ?? null },
    fishing: { ...fishing.status(), panel: fishingPanel?.status() ?? null, visuals: fishingVisuals.status() },
    wardrobe: { ...loadout.status(), ...wardrobePanel.status() },
    equipment: equipmentProjection.status(),
    hudMenuOpen: hudMenu.open,
    keyboardHelpOpen: keyboardHelp?.open ?? false,
    pointerLock: pointerLock.status(),
    pointerLockHint: pointerLockHint.status(),
    cameraInput: cameraInputSettings.current,
    inputFocus: {
      ...inputFocus.snapshot(),
      owners: {
        chat: chatFocusClaim != null,
        hudMenu: hudMenuInput.active,
        keyboardHelp: keyboardHelpInput.active,
        fullMap: fullMapInput.active,
        shop: shopInput.active,
        backgateTransit: backgateTransitInput.active,
        biryongRegionTransition: biryongRegionTransitionInput.active,
        inventory: inventoryInput.active,
        wardrobe: wardrobeInput.active,
        cooking: cookingInput.active,
        dailyQuiz: dailyQuizInput.active,
        attendance: attendanceInput.active,
        lifeSkillBook: lifeSkillBookInput.active,
        fishing: fishingInput.active,
        npcDialogue: npcDialogueInput.active,
        mcmDialogue: mcmDialogueInput.active,
        biryongScripted: biryongScriptedInput.active,
        lobbyWorld: lobbyWorldInput.active,
        lobbyTransition: lobbyTransitionInput.active,
        profile: profileInput.active,
        viewSettings: viewSettingsInput.active,
        friendPanel: friendPanelInput.active,
        nearbyPanel: nearbyPanelInput.active,
        playerCard: playerCardInput.active,
        guestbook: guestbookInput.active,
        roomTransition: roomTransitionInput.active,
        backGateArrival: backGateArrivalInput.active,
        mcmEventInfo: mcmEventInfoInput.active
      }
    },
    position: player.getLocalPosition().toString(),
    nickname: profile.nickname,
    mounted: controller.mounted,
    characterModel: character.modelState,
    assetProductionCanary: {
      ...assetProductionCanary.status(),
      remote: assetCanaryRemoteControl.status(),
      remoteState: assetCanaryRemoteStateCurrent,
      telemetry: assetCanaryTelemetry.status(),
      character: character.assetCanary ?? null
    },
    landing: controller.landing,
    tourStage: tour.stage,
    npcTest: (() => { try { return npcTest?.getStatus?.() ?? null; } catch { return null; } })(),
    campusLife: window.__CAMPUS_LIFE_P0A__?.getStatus?.() ?? null,
    landmarks: LANDMARKS,
    camera: { yaw: orbit.yaw, pitch: orbit.pitch, distance: orbit.distance, firstPerson: orbit.firstPerson, zoomLimits: orbit.zoomLimits }
  })`;
