// Type contract for quest-registry.js. Types only: the browser and Node keep loading the .js file.
// The registry is static content. It never holds progress, an account, or a granted reward.

export const QUEST_TYPE: Readonly<{ MAIN: 'MAIN'; SIDE: 'SIDE' }>;
export type QuestType = (typeof QUEST_TYPE)[keyof typeof QUEST_TYPE];

export const QUEST_STATE: Readonly<{
  LOCKED: 'LOCKED';
  AVAILABLE: 'AVAILABLE';
  ACTIVE: 'ACTIVE';
  COMPLETED: 'COMPLETED';
  CLAIMED: 'CLAIMED';
  EXPIRED: 'EXPIRED';
  COOLDOWN: 'COOLDOWN';
}>;
export type QuestState = (typeof QUEST_STATE)[keyof typeof QUEST_STATE];

export const QUEST_ID_MAIN_FIRST_CAMPUS: 'quest.main.first_campus';
export const QUEST_ID_MAIN_NAVIGATION_INTRO: 'quest.main.navigation_intro';
export const QUEST_CAMPAIGN_ONBOARDING: 'campaign.onboarding';

export type QuestId =
  | typeof QUEST_ID_MAIN_FIRST_CAMPUS
  | typeof QUEST_ID_MAIN_NAVIGATION_INTRO;

/** The id the server stores progress under. Never send a QuestId to the server in its place. */
export type LegacyQuestProgressId = 'campus_first_walk_v1' | 'campus_navigation_intro_v1';

export interface QuestObjective {
  readonly id: string;
  readonly type: 'TALK' | 'VISIT' | 'INTERACT';
  readonly text: string;
  /** Canonical POI id, never a coordinate. */
  readonly navigationTarget: string;
}

/** Descriptive only: the server's `available` decides whether a quest is unlocked. */
export interface QuestRequirement {
  readonly type: 'QUEST_COMPLETED';
  readonly questId: QuestId;
}

export interface QuestDefinition {
  readonly questId: QuestId;
  readonly legacyProgressId: LegacyQuestProgressId;
  readonly type: QuestType;
  readonly campaignId: typeof QUEST_CAMPAIGN_ONBOARDING;
  readonly sequence: number;
  readonly title: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly requirements: readonly QuestRequirement[];
  readonly objectives: readonly QuestObjective[];
  /** Reward ids for reference. Amounts and grants belong to the server. */
  readonly rewardRefs: readonly string[];
  readonly repeatPolicy: 'ONCE';
}

export const QUEST_DEFINITIONS: readonly QuestDefinition[];

/** Unknown ids return null. */
export function getQuestDefinition(questId: string | null | undefined): QuestDefinition | null;
/** Unknown ids return null. */
export function getQuestDefinitionByLegacyId(
  legacyProgressId: string | null | undefined
): QuestDefinition | null;
/** Returns a new array on every call; the definitions inside it are frozen. */
export function listQuestDefinitions(filter?: {
  readonly type?: QuestType | null | undefined;
  readonly campaignId?: string | null | undefined;
}): QuestDefinition[];
