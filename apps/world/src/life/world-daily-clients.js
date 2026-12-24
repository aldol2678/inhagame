export function createWorldDailyClients({ clientAccess, createDailyQuizClient, createAttendanceClient, progression, wallet, inventory, getRewardUi, rewardLine }) {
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
            if (reward.entries.some(entry => entry.grantType === "CURRENCY"))
                void wallet.refresh("reward");
            if (reward.entries.some(entry => entry.grantType === "ITEM"))
                void inventory.refresh("reward");
        }
    });
    // P1f: only wallet readback; present daily reward first then each milestone.
    const attendance = createAttendanceClient({
        ...clientAccess,
        onRecoveryReadback: () => { void wallet.refresh("daily-reward-recovery"); },
        onRewards: (rewards) => {
            const [daily, ...milestones] = rewards;
            if (daily)
                getRewardUi().showReward({ status: "CLAIMED", replayed: false, rewardResult: { status: daily.status, entries: daily.entries } });
            for (const milestone of milestones) {
                const lines = milestone.entries.map(rewardLine).filter(Boolean);
                if (lines.length)
                    getRewardUi().say(["누적 출석 보상", ...lines].join("\n"), 4500);
            }
            void wallet.refresh("reward");
        }
    });
    return { dailyQuiz, attendance };
}
