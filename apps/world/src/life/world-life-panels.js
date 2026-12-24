export function createWorldLifePanelBindings(d) {
    function closeCommonPeers() {
        d.shopPanel().setOpen(false);
        d.inventoryPanel().setOpen(false);
        d.mobilityBook().setOpen(false);
        d.wardrobePanel().setOpen(false);
        d.emoteMenu().setOpen(false);
        d.chatPanel().setOpen(false, { focus: false });
        d.playerCard().close();
        void d.guestbookPanel().setOpen(false);
    }
    return {
        quiz(button, open) {
            button?.setAttribute("aria-expanded", String(open));
            d.lobbyDailyLoop().setPanelOpen("quiz", open);
            if (open) {
                // A hosted panel leaves blocking focus to the smartphone.
                if (d.document.getElementById("daily-quiz-panel")?.dataset.phoneHosted !== "true")
                    d.dailyQuizInput.acquire();
                d.questJournal()?.setOpen(false);
                d.attendancePanel().setOpen(false);
                d.lifeSkillBookPanel()?.setOpen(false);
                d.fishingPanel()?.setOpen(false);
                closeCommonPeers();
                return;
            }
            d.dailyQuizInput.release();
            d.smartphone()?.dailyPanelClosed("daily-quiz");
        },
        attendance(button, open) {
            button?.setAttribute("aria-expanded", String(open));
            d.lobbyDailyLoop().setPanelOpen("attendance", open);
            if (open) {
                if (d.document.getElementById("attendance-panel")?.dataset.phoneHosted !== "true")
                    d.attendanceInput.acquire();
                d.lifeSkillBookPanel()?.setOpen(false);
                d.fishingPanel()?.setOpen(false);
                d.questJournal()?.setOpen(false);
                d.dailyQuizPanel().setOpen(false);
                closeCommonPeers();
                return;
            }
            d.attendanceInput.release();
            d.smartphone()?.dailyPanelClosed("attendance");
        },
        lifeSkillBook(button, open) {
            button?.setAttribute("aria-expanded", String(open));
            if (open) {
                d.lifeSkillBookInput.acquire();
                d.fishingPanel()?.setOpen(false);
                d.attendancePanel().setOpen(false);
                d.questJournal()?.setOpen(false);
                d.dailyQuizPanel().setOpen(false);
                closeCommonPeers();
                return;
            }
            d.lifeSkillBookInput.release();
        }
    };
}
