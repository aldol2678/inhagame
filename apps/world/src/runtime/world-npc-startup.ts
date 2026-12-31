type Maybe<T> = T | null | undefined;
type Flag = "ENABLED" | "DISABLED" | "UNAVAILABLE";
type Progress = { quest?: Maybe<{ enabled?: boolean; signedIn?: boolean; ready?: boolean; stage: number }>; main2Quest?: unknown };
type Reward = { rewardId: string; status: string; replayed?: boolean; entries: readonly { grantType: string }[] };
type AutoMoveSnapshot = { active: boolean };
type QuestReadback = { quest?: unknown; main2Quest?: unknown };
type Runtime = {
  getQuestStatus?(): Maybe<QuestReadback>;
  getStatus?(): Maybe<QuestReadback>;
  setAiSignedIn?(signedIn: boolean): unknown;
  setQuestEnabled(enabled: boolean): unknown;
  setRelationshipEnabled(enabled: boolean): unknown;
  observeNavigation?(snapshot: unknown): unknown;
  observeAutoMove?(snapshot: AutoMoveSnapshot, reason: "ready" | "sync"): unknown;
};
type RuntimeOptions = {
  app: unknown; campusRoot: unknown; player: unknown; orbit: unknown;
  studentCenterVendors: false; sharedSchedulePreview: boolean; worldClock: unknown;
  sharedAuthorityEnabled: boolean; sharedAuthorityEndpoint: string;
  getSharedAuthorityPlaceZoneId(): string | null; recastRuntimeShadowEnabled: boolean;
  isSimulationHeld(): boolean; onNpcTalk(id: string, now: number): unknown; getBusyNpcIds(now: number): unknown;
  production: boolean; socialEnabled: boolean; socialPreview: boolean; socialBehaviorPreview: boolean;
  observedConversationEnabled: boolean; isObservedConversationBlocked(): boolean; externalContextAction: true;
  aiPilot: boolean; aiEndpoint: string; jevEnabled: boolean; jevEndpoint: string;
  relationshipEnabled: boolean; relationshipEndpoint: string; questEnabled: boolean; questEndpoint: string;
  sideEvent: unknown; tmlShadowEnabled: true;
  getTmlShadowEconomicState(): { walletBalance: unknown; totalExp: unknown };
  getDialogueWorldContext(): { weather: unknown; environmentTime: unknown; placeZoneId: Maybe<string> };
  onQuestStateChange(progress: Maybe<Progress>): void;
  onQuestReward(reward: Reward): void;
  getAiSession(): Promise<string | null>;
  getNpcAiSessionId?(): string | null;
  onConversationOpen(): void; onConversationClose(): void;
};
type RuntimeModule = { createNpcDevRuntime(options: RuntimeOptions): Promise<Runtime> };
export interface WorldNpcStartupDeps {
  npcEnabled: boolean;
  npcAiPilotMode: boolean;
  npcSharedAuthorityPreviewMode: boolean;
  npcTestMode: boolean;
  npcPreviewMode: boolean;
  startupParams: { get(key: string): string | null };
  npcProductionMode: boolean;
  probeFeatureFlag(url: string): Promise<Flag>;
  FLAG_ENABLED: "ENABLED";
  FLAG_UNAVAILABLE: "UNAVAILABLE";
  loadRuntimeModule(): Promise<RuntimeModule>;
  app: unknown;
  campusRoot: unknown;
  player: unknown;
  orbit: unknown;
  npcSharedScheduleMode: boolean;
  worldClock: unknown;
  places: { getCurrentPlaceZone(): Maybe<{ id: string }> };
  npcRecastRuntimeShadowMode: boolean;
  lobbyWorld: { active: boolean };
  online: Maybe<{ userId?: Maybe<string>; network?: Maybe<{ setNpcTalk(id: string, now: number): unknown; remotes: { inZone(placeId: Maybe<string>): unknown }; placeZoneId?: Maybe<string> }> }>;
  busyNpcIds(remotes: unknown, now: number): unknown;
  npcRosterPreviewMode: boolean;
  npcSocialPreviewMode: boolean;
  npcObservedConversationMode: boolean;
  npcSocialMode: boolean;
  npcSocialBehaviorPreviewMode: boolean;
  inputFocus: { can(action: "WORLD_ACTION"): boolean };
  hudContext: { snapshot(): { mode: string } };
  lobbyTransition: { active: boolean };
  rooms: Maybe<{ insideRoom: boolean }>;
  mcmEventUi: { openState: boolean; showReward(result: { status: "CLAIMED" | "ALREADY_CLAIMED"; replayed?: boolean; rewardResult: { status: string; entries: Reward["entries"] } }, options?: { onShown(): unknown }): unknown };
  mcmEventRuntime: { isDialogueOpen(): boolean };
  fullMap: Maybe<{ openState: boolean }>;
  inkyungSideEvent: unknown;
  wallet: { balance(): unknown; refresh(reason: string): unknown };
  progression: { snapshot?: Maybe<{ totalExp: unknown }>; refresh(reason: string): unknown };
  environment: { status(): { targetWeather: unknown; targetTime: unknown } };
  nextDiscovery: Maybe<{ syncProgress(progress: Maybe<Progress>): unknown }>;
  core15Funnel: Maybe<{ firstGoalSeen(): unknown; questStarted(): unknown; nextGoalSeen(): unknown; firstReward(): unknown; rewardSeen(): unknown; coreLoopComplete(): unknown }>;
  FIRST_CAMPUS_REWARD_ID: string;
  inventory: { refresh(reason: string): unknown };
  getAiSession(): Promise<string | null>;
  getNpcAiSessionId?(): string | null;
  npcDialogueInput: { acquire(): unknown; release(): unknown };
  emoteMenu: { setOpen(open: boolean): unknown };
  accompany: Maybe<{ active: boolean; session: { inviteeId: string }; end(reason: string): unknown }>;
  publishRuntime(runtime: Runtime): void;
  questRuntime: { update(status: Maybe<QuestReadback>): unknown };
  inkyungLivingMoment: Maybe<{ setNpcAvailable(available: boolean): unknown }>;
  npcTest: Maybe<Runtime>;
  npcAiSignedIn: boolean;
  retryFeatureFlag(url: string, options: { onResolved(enabled: boolean): void }): unknown;
  navigation: Maybe<{ getSnapshot?(): unknown }>;
  playerAutoMove: Maybe<{ snapshot?(): Maybe<AutoMoveSnapshot> }>;
  lobbyQuestHighlight: { update(): unknown };
  backGateLock: { refresh(): unknown };
}

export async function loadWorldNpcRuntime(d: WorldNpcStartupDeps): Promise<Runtime | null> {
  if (!d.npcEnabled) return null;
  let npcAiEnabled = d.npcAiPilotMode;
  let npcJevEnabled = false;
  let npcRelationshipEnabled = false;
  let npcSharedAuthorityEnabled = d.npcSharedAuthorityPreviewMode;
  let npcQuestEnabled = d.npcTestMode || (d.npcPreviewMode && d.startupParams.get('backGateArrival') === 'preview');
  // CORE-15: each flag probe is bounded, so a slow AI flag never holds the NPCs or the first quest.
  // A transient quest-flag failure starts the NPCs with the quest off and turns it on once it resolves.
  let questFlagPending = false;
  let relationshipFlagPending = false;
  if (d.npcProductionMode) {
    const [aiResult, questResult, jevResult, sharedAuthorityResult, relationshipResult] = await Promise.all([
      (0, d.probeFeatureFlag)('/api/npc-ai'),
      (0, d.probeFeatureFlag)('/api/world-quest'),
      (0, d.probeFeatureFlag)('/api/npc-dialogue-route'),
      (0, d.probeFeatureFlag)('/api/npc-shared-state'),
      (0, d.probeFeatureFlag)('/api/npc-relationship')
    ]);
    npcAiEnabled = aiResult === d.FLAG_ENABLED;
    npcJevEnabled = jevResult === d.FLAG_ENABLED;
    npcRelationshipEnabled = relationshipResult === d.FLAG_ENABLED;
    npcSharedAuthorityEnabled = sharedAuthorityResult === d.FLAG_ENABLED;
    npcQuestEnabled = questResult === d.FLAG_ENABLED;
    questFlagPending = questResult === d.FLAG_UNAVAILABLE;
    relationshipFlagPending = relationshipResult === d.FLAG_UNAVAILABLE;
  }
  try {
    const module = await d.loadRuntimeModule();
    const runtime = await module.createNpcDevRuntime({
      app: d.app, campusRoot: d.campusRoot, player: d.player, orbit: d.orbit,
      studentCenterVendors: false,
      sharedSchedulePreview: d.npcSharedScheduleMode,
      worldClock: d.worldClock,
      sharedAuthorityEnabled: npcSharedAuthorityEnabled,
      sharedAuthorityEndpoint: '/api/npc-shared-state',
      getSharedAuthorityPlaceZoneId: () => d.places.getCurrentPlaceZone()?.id ?? null,
      recastRuntimeShadowEnabled: d.npcRecastRuntimeShadowMode,
      // The lobby keeps quest/status readbacks only; NPC simulation and route compilation wait for START.
      isSimulationHeld: () => d.lobbyWorld.active,
      onNpcTalk: (id, now) => d.online?.network?.setNpcTalk(id, now),
      getBusyNpcIds: now => (0, d.busyNpcIds)(d.online?.network?.remotes.inZone(d.online!.network!.placeZoneId) ?? [], now),
      production: d.npcSharedScheduleMode || d.npcProductionMode || d.npcPreviewMode || d.npcRosterPreviewMode || d.npcSocialPreviewMode || d.npcObservedConversationMode,
      socialEnabled: d.npcSocialMode,
      socialPreview: d.npcSocialPreviewMode,
      socialBehaviorPreview: d.npcSocialBehaviorPreviewMode,
      observedConversationEnabled: d.npcObservedConversationMode,
      isObservedConversationBlocked: () => !d.inputFocus.can('WORLD_ACTION') ||
        d.hudContext.snapshot().mode === 'COMBAT' || d.lobbyWorld.active || d.lobbyTransition.active ||
        d.rooms?.insideRoom === true || d.mcmEventUi.openState || d.mcmEventRuntime.isDialogueOpen() ||
        d.fullMap?.openState === true,
      externalContextAction: true,
      aiPilot: npcAiEnabled,
      aiEndpoint: d.npcAiPilotMode ? '/npc-ai/decide' : '/api/npc-ai',
      jevEnabled: npcJevEnabled,
      jevEndpoint: '/api/npc-dialogue-route',
      relationshipEnabled: npcRelationshipEnabled,
      relationshipEndpoint: '/api/npc-relationship',
      questEnabled: npcQuestEnabled,
      questEndpoint: d.npcTestMode ? '/npc-quest' : '/api/world-quest',
      sideEvent: d.inkyungSideEvent,
      // P9: TML observes accepted Main 2 server results and existing Wallet/Progression readbacks only.
      // It sends no request, owns no write and cannot block the legacy quest path.
      tmlShadowEnabled: true,
      getTmlShadowEconomicState: () => ({
        walletBalance: d.wallet.balance(),
        totalExp: d.progression.snapshot?.totalExp ?? null
      }),
      getDialogueWorldContext: () => {
        const env = d.environment.status();
        return {
          weather: env.targetWeather,
          environmentTime: env.targetTime,
          placeZoneId: d.online?.network?.placeZoneId ?? null
        };
      },
      // P1c / P1d: First Campus (badge + EXP) and Main2 (coin + EXP) completions carry the server Reward
      // result. Shown through the existing reward toast lane, then the authorities the entries touched
      // are re-read (never computed here); LEVEL UP follows the toast.
      onQuestStateChange: progress => {
        const next = d.nextDiscovery?.syncProgress(progress) ?? null;
        const main1 = progress?.quest ?? null;
        if (main1?.enabled === true && main1.signedIn === true && main1.ready === true &&
            Number.isInteger(main1.stage) && main1.stage >= 0 && main1.stage < 5) {
          d.core15Funnel?.firstGoalSeen();
          if (main1.stage > 0) d.core15Funnel?.questStarted();
        }
        if (next) d.core15Funnel?.nextGoalSeen();
      },
      onQuestReward: reward => {
        const firstCampusReward = reward.rewardId === d.FIRST_CAMPUS_REWARD_ID;
        const freshFirstCampusReward = firstCampusReward && reward.status === "SUCCESS" && reward.replayed !== true;
        if (firstCampusReward) d.core15Funnel?.firstReward();
        d.mcmEventUi.showReward(
          { status: reward.replayed ? "ALREADY_CLAIMED" : "CLAIMED", replayed: reward.replayed,
            rewardResult: { status: reward.status, entries: reward.entries } },
          freshFirstCampusReward ? { onShown: () => d.core15Funnel?.rewardSeen() } : undefined
        );
        void d.progression.refresh(freshFirstCampusReward ? "core15-first-campus-reward" : "reward");
        if (reward.entries.some(entry => entry.grantType === "CURRENCY")) void d.wallet.refresh("reward");
        if (reward.entries.some(entry => entry.grantType === "ITEM")) void d.inventory.refresh("reward");
        // Historical metric remains at settlement for continuity. Product CORE-15 completion is
        // emitted by core15-funnel-telemetry only after reward + growth + next-goal presentation.
        if (freshFirstCampusReward) d.core15Funnel?.coreLoopComplete();
      },
      getAiSession: d.getAiSession,
      getNpcAiSessionId: d.npcProductionMode && npcAiEnabled ? d.getNpcAiSessionId : undefined,
      onConversationOpen: () => {
        d.npcDialogueInput.acquire();
        d.emoteMenu.setOpen(false);
        if (d.accompany?.active && d.accompany.session.inviteeId === d.online?.userId) void d.accompany.end("npc_dialogue");
      },
      onConversationClose: () => { d.npcDialogueInput.release(); }
    });
    d.publishRuntime(runtime);
    const initialQuestStatus = runtime.getQuestStatus?.() ?? runtime.getStatus?.() ?? null;
    d.questRuntime.update(initialQuestStatus ? {
      quest: initialQuestStatus.quest,
      main2Quest: initialQuestStatus.main2Quest
    } : null);
    d.inkyungLivingMoment?.setNpcAvailable(true);
    d.npcTest?.setAiSignedIn?.(d.npcAiSignedIn);
    if (questFlagPending) {
      (0, d.retryFeatureFlag)('/api/world-quest', {
        onResolved: enabled => { if (enabled && d.npcTest === runtime) void runtime.setQuestEnabled(true); }
      });
    }
    if (relationshipFlagPending) {
      (0, d.retryFeatureFlag)('/api/npc-relationship', {
        onResolved: enabled => { if (enabled && d.npcTest === runtime) runtime.setRelationshipEnabled(true); }
      });
    }
    d.npcTest?.observeNavigation?.(d.navigation?.getSnapshot?.() ?? null);
    const autoMoveSnapshot = d.playerAutoMove?.snapshot?.();
    if (autoMoveSnapshot) d.npcTest?.observeAutoMove?.(autoMoveSnapshot, autoMoveSnapshot.active ? 'ready' : 'sync');
    d.lobbyQuestHighlight.update();
    d.backGateLock.refresh();
    return runtime;
  } catch (error) {
    d.inkyungLivingMoment?.setNpcAvailable(false);
    console.warn('Campus NPC unavailable; continuing without NPCs:', error);
    return null;
  }
}
