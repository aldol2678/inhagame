// Strict consumer of the quest type contract. Compiled with tsc by quest-type-contract.test.mjs,
// never executed. `Exact` fails when a declared type is widened as well as when it is narrowed.
import type {
  LegacyQuestProgressId, QuestDefinition, QuestId, QuestObjective, QuestRequirement, QuestState, QuestType
} from '../../src/quest/quest-registry.js';
import {
  QUEST_CAMPAIGN_ONBOARDING, QUEST_DEFINITIONS,
  getQuestDefinition, getQuestDefinitionByLegacyId, listQuestDefinitions
} from '../../src/quest/quest-registry.js';
import type {
  Main1ProgressInput, Main2ProgressInput, Main2StatusState, QuestProgressInput,
  QuestRuntime, QuestRuntimeSnapshot, RuntimeQuest
} from '../../src/quest/quest-runtime.js';
import {
  QUEST_ID_MAIN_FIRST_CAMPUS, QUEST_ID_MAIN_NAVIGATION_INTRO, QUEST_STATE, QUEST_TYPE, createQuestRuntime
} from '../../src/quest/quest-runtime.js';

type Exact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Flat<T> = { [K in keyof T]: T[K] };
declare function exact<A, B>(same: Exact<A, B>): void;

// Closed sets.
exact<QuestType, 'MAIN' | 'SIDE'>(true);
exact<QuestState, 'LOCKED' | 'AVAILABLE' | 'ACTIVE' | 'COMPLETED' | 'CLAIMED' | 'EXPIRED' | 'COOLDOWN'>(true);
exact<QuestId, 'quest.main.first_campus' | 'quest.main.navigation_intro'>(true);
exact<LegacyQuestProgressId, 'campus_first_walk_v1' | 'campus_navigation_intro_v1'>(true);
exact<Main2StatusState, 'DISABLED' | 'SIGNED_OUT' | 'READY' | 'RETRY' | 'UNAVAILABLE' | 'LOADING'>(true);
exact<typeof QUEST_CAMPAIGN_ONBOARDING, 'campaign.onboarding'>(true);
exact<typeof QUEST_ID_MAIN_FIRST_CAMPUS, 'quest.main.first_campus'>(true);
exact<typeof QUEST_ID_MAIN_NAVIGATION_INTRO, 'quest.main.navigation_intro'>(true);
exact<typeof QUEST_TYPE, Readonly<{ MAIN: 'MAIN'; SIDE: 'SIDE' }>>(true);
exact<(typeof QUEST_STATE)['ACTIVE'], 'ACTIVE'>(true);

// Runtime input: what the quest clients must supply.
exact<Flat<Main1ProgressInput>, {
  readonly signedIn: boolean; readonly ready: boolean; readonly stage: number;
}>(true);
exact<Flat<Main2ProgressInput>, {
  readonly signedIn: boolean; readonly ready: boolean; readonly stage: number;
  readonly available: boolean; readonly enabled?: boolean | undefined;
  readonly statusState?: Main2StatusState | null | undefined;
}>(true);
exact<Flat<QuestProgressInput>, {
  readonly quest?: Main1ProgressInput | null | undefined;
  readonly main2Quest?: Main2ProgressInput | null | undefined;
}>(true);

// Registry content.
exact<Flat<QuestObjective>, {
  readonly id: string; readonly type: 'TALK' | 'VISIT' | 'INTERACT';
  readonly text: string; readonly navigationTarget: string;
}>(true);
exact<Flat<QuestRequirement>, { readonly type: 'QUEST_COMPLETED'; readonly questId: QuestId }>(true);
exact<Flat<QuestDefinition>, {
  readonly questId: QuestId; readonly legacyProgressId: LegacyQuestProgressId; readonly type: QuestType;
  readonly campaignId: 'campaign.onboarding'; readonly sequence: number; readonly title: string;
  readonly description: string; readonly tags: readonly string[];
  readonly requirements: readonly QuestRequirement[]; readonly objectives: readonly QuestObjective[];
  readonly rewardRefs: readonly string[]; readonly repeatPolicy: 'ONCE';
}>(true);
exact<typeof QUEST_DEFINITIONS, readonly QuestDefinition[]>(true);
exact<typeof getQuestDefinition, (questId: string | null | undefined) => QuestDefinition | null>(true);
exact<typeof getQuestDefinitionByLegacyId, (id: string | null | undefined) => QuestDefinition | null>(true);
exact<typeof listQuestDefinitions, (filter?: {
  readonly type?: QuestType | null | undefined; readonly campaignId?: string | null | undefined;
}) => QuestDefinition[]>(true);

// Runtime output.
exact<Flat<RuntimeQuest>, {
  readonly type: QuestType; readonly campaignId: 'campaign.onboarding'; readonly sequence: number;
  readonly title: string; readonly description: string; readonly tags: readonly string[];
  readonly rewardRefs: readonly string[]; readonly questId: QuestId;
  readonly legacyProgressId: LegacyQuestProgressId; readonly state: QuestState; readonly stage: number;
  readonly currentObjective: QuestObjective | null;
  readonly progress: Readonly<{ completed: number; total: number }>; readonly tracked: boolean;
}>(true);
exact<Flat<QuestRuntimeSnapshot>, {
  readonly signedIn: boolean; readonly loading: boolean; readonly main2StatusState: Main2StatusState | null;
  readonly trackedQuestId: QuestId | null; readonly quests: readonly RuntimeQuest[];
}>(true);
exact<Flat<QuestRuntime>, {
  update(progress?: QuestProgressInput | null): QuestRuntimeSnapshot;
  setTrackedQuestId(questId: string): boolean;
  readonly snapshot: QuestRuntimeSnapshot; readonly trackedQuestId: QuestId | null;
  list(type?: QuestType | null): RuntimeQuest[];
  tracked(): RuntimeQuest | null;
  onChange(listener: (snapshot: QuestRuntimeSnapshot) => void): () => boolean;
  reset(): void;
}>(true);
exact<typeof createQuestRuntime, () => QuestRuntime>(true);

// Ordinary use, and misuse that must stay an error.
export function use(main1: Main1ProgressInput, main2: Main2ProgressInput): number {
  const runtime = createQuestRuntime();
  runtime.update();
  runtime.update(null);
  const snapshot = runtime.update({ quest: main1, main2Quest: main2 });
  const off = runtime.onChange(next => { next.quests.map(quest => quest.stage + 1); });
  off();
  // @ts-expect-error the current objective is null unless AVAILABLE or ACTIVE
  runtime.tracked()?.currentObjective.text;
  // @ts-expect-error a lookup can miss
  getQuestDefinition('unknown').title;
  // @ts-expect-error snapshots are read-only
  snapshot.quests.push(snapshot.quests[0]!);
  // @ts-expect-error the runtime never advances a stage
  snapshot.quests[0]!.stage = 5;
  // @ts-expect-error Main 2 needs the server's unlock decision
  runtime.update({ main2Quest: { signedIn: true, ready: true, stage: 0 } });
  // @ts-expect-error stages are numbers
  runtime.update({ quest: { signedIn: true, ready: true, stage: '2' } });
  // @ts-expect-error the filter object itself cannot be null
  listQuestDefinitions(null);
  return snapshot.quests.length;
}
