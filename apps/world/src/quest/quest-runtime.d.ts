// Type contract for quest-runtime.js. Types only: the browser and Node keep loading the .js file.
// The runtime is a read-only, in-memory projection of server progress already read by the quest
// clients. It sends no request, stores nothing, and never advances a stage or grants a reward.
import type {
  LegacyQuestProgressId,
  QuestDefinition,
  QuestId,
  QuestObjective,
  QuestState,
  QuestType
} from './quest-registry.js';

export {
  QUEST_ID_MAIN_FIRST_CAMPUS,
  QUEST_ID_MAIN_NAVIGATION_INTRO,
  QUEST_STATE,
  QUEST_TYPE
} from './quest-registry.js';

export type Main2StatusState =
  | 'DISABLED'
  | 'SIGNED_OUT'
  | 'READY'
  | 'RETRY'
  | 'UNAVAILABLE'
  | 'LOADING';

/** The part of the Main 1 client's status() that the runtime reads. */
export interface Main1ProgressInput {
  readonly signedIn: boolean;
  /** True only after a server read for the current sign-in. */
  readonly ready: boolean;
  readonly stage: number;
}

/** The part of the Main 2 client's status() that the runtime reads. */
export interface Main2ProgressInput extends Main1ProgressInput {
  /** The server's unlock decision. Main 1 completion does not replace it. */
  readonly available: boolean;
  readonly enabled?: boolean | undefined;
  readonly statusState?: Main2StatusState | null | undefined;
}

/** Carries no account id: the caller must publish signed-out or not-ready input on a switch. */
export interface QuestProgressInput {
  readonly quest?: Main1ProgressInput | null | undefined;
  readonly main2Quest?: Main2ProgressInput | null | undefined;
}

export interface RuntimeQuest
  extends Pick<
    QuestDefinition,
    'type' | 'campaignId' | 'sequence' | 'title' | 'description' | 'tags' | 'rewardRefs'
  > {
  readonly questId: QuestId;
  readonly legacyProgressId: LegacyQuestProgressId;
  readonly state: QuestState;
  readonly stage: number;
  /** Non-null only while AVAILABLE or ACTIVE. */
  readonly currentObjective: QuestObjective | null;
  readonly progress: Readonly<{ completed: number; total: number }>;
  readonly tracked: boolean;
}

export interface QuestRuntimeSnapshot {
  readonly signedIn: boolean;
  /** Signed in and neither quest is ready yet. */
  readonly loading: boolean;
  /** Null unless Main 2 is enabled and signed in. */
  readonly main2StatusState: Main2StatusState | null;
  /** In memory only; it is not restored after a reload. */
  readonly trackedQuestId: QuestId | null;
  readonly quests: readonly RuntimeQuest[];
}

export interface QuestRuntime {
  /** Replaces the whole projection, notifies listeners, and returns the new snapshot. */
  update(progress?: QuestProgressInput | null): QuestRuntimeSnapshot;
  /** False, with no change, unless the quest is currently AVAILABLE or ACTIVE. */
  setTrackedQuestId(questId: string): boolean;
  readonly snapshot: QuestRuntimeSnapshot;
  readonly trackedQuestId: QuestId | null;
  /** Returns a new array on every call. */
  list(type?: QuestType | null): RuntimeQuest[];
  tracked(): RuntimeQuest | null;
  /** Does not call the listener immediately. Returns the unsubscribe function. */
  onChange(listener: (snapshot: QuestRuntimeSnapshot) => void): () => boolean;
  reset(): void;
}

export function createQuestRuntime(): QuestRuntime;
