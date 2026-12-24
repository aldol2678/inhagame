// Daily features share the World member client and server reward authority.
// This composition owns presentation and readback ordering, never grant amounts,
// local balance arithmetic, time or account identity. The UI is resolved lazily
// because its existing construction occurs after these clients.
export interface DailyRewardEntry {
  readonly grantType: string;
  readonly targetId: string;
  readonly status: "GRANTED" | "SKIPPED";
  readonly granted: number;
  readonly requested?: number;
}
export interface DailyReward {
  readonly status: "SUCCESS" | "PARTIAL_SUCCESS";
  readonly replayed: boolean;
  readonly entries: readonly DailyRewardEntry[];
}
export interface DailyRewardUi {
  showReward(value: {status:"CLAIMED"|"ALREADY_CLAIMED";replayed:boolean;rewardResult:{status:DailyReward["status"];entries:readonly DailyRewardEntry[]}}): unknown;
  say(message: string, duration: number): unknown;
}
type Readback = { refresh(reason: "daily-reward-recovery" | "reward"): unknown };
// The existing cloud release overrides use a lazy guest-session provider instead
// of the repository member RPC client. Pass exactly that established transport
// option through; do not translate, invent, or read authentication material here.
export type DailyClientAccess<Client> =
  | { getClient(): Client | null; getSessionId?: never }
  | { getClient?: never; getSessionId(): string | null | Promise<string | null> };
type QuizOptions<Client> = DailyClientAccess<Client> & { onRecoveryReadback():void; onReward(reward: DailyReward):void };
type AttendanceOptions<Client> = DailyClientAccess<Client> & { onRecoveryReadback():void; onRewards(rewards: readonly DailyReward[]):void };

export interface WorldDailyClientOptions<Client,Quiz,Attendance> {
  clientAccess: DailyClientAccess<Client>;
  createDailyQuizClient(options: QuizOptions<Client>): Quiz;
  createAttendanceClient(options: AttendanceOptions<Client>): Attendance;
  progression: Readback;
  wallet: Readback;
  inventory: Readback;
  getRewardUi(): DailyRewardUi;
  rewardLine(entry: DailyRewardEntry): string | null | undefined;
}

export function createWorldDailyClients<Client,Quiz,Attendance>({
  clientAccess, createDailyQuizClient, createAttendanceClient, progression,
  wallet, inventory, getRewardUi, rewardLine
}: WorldDailyClientOptions<Client,Quiz,Attendance>) {
  // P1e: passed result is presented before re-reading authorities, never computed.
  const dailyQuiz = createDailyQuizClient({
    ...clientAccess,
    onRecoveryReadback: () => {
      void progression.refresh("daily-reward-recovery");
      void wallet.refresh("daily-reward-recovery");
    },
    onReward: reward => {
      getRewardUi().showReward({ status: reward.replayed ? "ALREADY_CLAIMED" : "CLAIMED", replayed: reward.replayed,
        rewardResult: { status: reward.status, entries: reward.entries } });
      void progression.refresh("reward");
      if (reward.entries.some(entry => entry.grantType === "CURRENCY")) void wallet.refresh("reward");
      if (reward.entries.some(entry => entry.grantType === "ITEM")) void inventory.refresh("reward");
    }
  });
  // P1f: only wallet readback; present daily reward first then each milestone.
  const attendance = createAttendanceClient({
    ...clientAccess,
    onRecoveryReadback: () => { void wallet.refresh("daily-reward-recovery"); },
    onRewards: (rewards) => {
      const [daily, ...milestones] = rewards;
      if (daily) getRewardUi().showReward({ status: "CLAIMED", replayed: false, rewardResult: { status: daily.status, entries: daily.entries } });
      for (const milestone of milestones) {
        const lines = milestone.entries.map(rewardLine).filter(Boolean);
        if (lines.length) getRewardUi().say(["누적 출석 보상", ...lines].join("\n"), 4500);
      }
      void wallet.refresh("reward");
    }
  });
  return { dailyQuiz, attendance };
}
