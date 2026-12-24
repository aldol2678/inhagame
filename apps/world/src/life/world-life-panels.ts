// World-side modal coordination only. Keep the legacy ordering (including
// nested onOpenChange calls) and resolve peers lazily: several initialize later.
type Panel = { setOpen(open: boolean): unknown };
type Focus = { acquire(): unknown; release(): unknown };
type Phone = { dailyPanelClosed(panel: "daily-quiz" | "attendance"): unknown };
type Button = Pick<HTMLElement, "setAttribute"> | null;
export interface WorldLifePanelOptions {
  document: Pick<Document, "getElementById">;
  lobbyDailyLoop(): { setPanelOpen(panel: "quiz" | "attendance", open: boolean): unknown };
  dailyQuizInput: Focus;
  attendanceInput: Focus;
  lifeSkillBookInput: Focus;
  questJournal(): Panel | null | undefined;
  attendancePanel(): Panel;
  dailyQuizPanel(): Panel;
  lifeSkillBookPanel(): Panel | null | undefined;
  fishingPanel(): Panel | null | undefined;
  shopPanel(): Panel;
  inventoryPanel(): Panel;
  mobilityBook(): Panel;
  wardrobePanel(): Panel;
  emoteMenu(): Panel;
  chatPanel(): { setOpen(open: boolean, options: { focus: false }): unknown };
  playerCard(): { close(): unknown };
  guestbookPanel(): Panel;
  smartphone(): Phone | null | undefined;
}

export function createWorldLifePanelBindings(d: WorldLifePanelOptions) {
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
    quiz(button: Button, open: boolean) {
      button?.setAttribute("aria-expanded", String(open));
      d.lobbyDailyLoop().setPanelOpen("quiz", open);
      if (open) {
        // A hosted panel leaves blocking focus to the smartphone.
        if (d.document.getElementById("daily-quiz-panel")?.dataset.phoneHosted !== "true") d.dailyQuizInput.acquire();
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
    attendance(button: Button, open: boolean) {
      button?.setAttribute("aria-expanded", String(open));
      d.lobbyDailyLoop().setPanelOpen("attendance", open);
      if (open) {
        if (d.document.getElementById("attendance-panel")?.dataset.phoneHosted !== "true") d.attendanceInput.acquire();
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
    lifeSkillBook(button: Button, open: boolean) {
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
