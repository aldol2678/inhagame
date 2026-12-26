import { celebrateGrant } from "../ui/campus-prompts.js";
// INHA WORLD · 캠퍼스 출석부 panel (P1f). Presentation only: the month, today, the attended dates, the
// count and the milestones all come from the server status. The calendar is laid out from the server
// month (plain date arithmetic on that string, never the device clock). Only the explicit button claims.

import { ATTENDANCE_STATE } from "./attendance-client.js";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** "2026-09" → "2026년 9월". */
export function monthLabel(month) {
  const [year, value] = month.split("-").map(Number);
  return `${year}년 ${value}월`;
}

/** Calendar cells for the server month: leading blanks, then 1..N with attended / today / future flags. */
export function calendarCells(snapshot) {
  const [year, month] = snapshot.month.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const attended = new Set(snapshot.attendedDates.map((d) => Number(d.slice(8, 10))));
  const today = Number(snapshot.rewardDate.slice(8, 10));
  const cells = Array.from({ length: first }, () => null);
  for (let day = 1; day <= days; day += 1) {
    cells.push(Object.freeze({ day, attended: attended.has(day), today: day === today, future: day > today }));
  }
  return cells;
}

export const ATTENDANCE_TEXT = Object.freeze({
  title: "📅 캠퍼스 출석부",
  claim: "오늘 출석하기",
  claiming: "출석하는 중…",
  done: "✅ 오늘 출석 완료",
  signedOut: "로그인한 INHAGAME 계정만 출석부를 사용할 수 있어요.",
  loading: "출석부를 불러오는 중…",
  unavailable: "출석부를 불러오지 못했어요.",
  retry: "다시 시도",
  failed: "출석을 저장하지 못했어요. 다시 시도해 주세요.",
  allDone: "이번 달 누적 보상을 모두 받았어요"
});

export function attendanceReadNotice({state, readIssue, usesGuestSession}) {
  if (state === ATTENDANCE_STATE.SIGNED_OUT) {
    return usesGuestSession
      ? { text: "접속 정보가 없어요. 메인허브에서 캠퍼스에 다시 입장해 주세요." }
      : { text: ATTENDANCE_TEXT.signedOut };
  }
  if (readIssue === "MEMBER") return { text: "회원 전용 출석부예요. 메인허브에서 로그인한 뒤 다시 열어 주세요." };
  if (readIssue === "SESSION") return {
    text: "접속 정보를 확인할 수 없어요. 다시 확인해도 열리지 않으면 캠퍼스에 다시 입장해 주세요.",
    action: "접속 다시 확인"
  };
  return { text: "출석부를 불러오지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.", action: "다시 조회" };
}

export function createAttendancePanel({ panel, attendance, onOpenChange = () => {}, doc = globalThis.document } = {}) {
  if (!panel || !attendance) throw new Error("Attendance panel requires its panel and attendance client");

  const el = (tag, className, text) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  let open = false;
  let closeButton = null;
  let bodyElement = null;
  let opener = null;
  let renderedAccount = attendance.accountId;
  let renderedView = null;
  const focusTargets = new Map();
  let notice = null;
  let noticeEpoch = 0;
  let accountId = attendance.accountId;

  // Pending controls remain disabled. A temporary, non-Tab-stop anchor preserves their
  // semantic identity until the same action is available again (as in the wardrobe panel).
  function trackAction(control, key, anchor = control) {
    control.dataset.focusKey = key;
    if (anchor !== control) anchor.tabIndex = -1;
    focusTargets.set(key, { control, anchor });
    return control;
  }

  function renderSnapshot(body, s) {
    const summary = el("div", "inventory-item attendance-summary");
    if (s.claimedToday) {
      summary.append(el("strong", "inventory-item-name attendance-done", doc.body?.dataset?.campusUi ? "오늘 출석 완료" : ATTENDANCE_TEXT.done));
      summary.append(el("p", "inventory-item-description", s.nextMilestone
        ? `다음 보상: ${s.nextMilestone.days}일 출석까지 ${s.nextMilestone.days - s.attendedDays}일`
        : ATTENDANCE_TEXT.allDone));
    } else {
      const rewards = el("ul", "attendance-rewards");
      const addReward = (label, amount) => {
        const item = el("li", "", label);
        if (doc.body?.dataset?.campusUi) item.append(el("strong", "", `인덕코인 +${amount}`));
        else item.textContent += ` 🪙 +${amount}`;
        rewards.append(item);
      };
      addReward("오늘 출석", s.dailyCoin);
      if (s.nextMilestone) addReward(`누적 ${s.nextMilestone.days}일`, s.nextMilestone.bonusCoin);
      const button = el("button", "shop-offer-buy attendance-claim", attendance.pending ? ATTENDANCE_TEXT.claiming : ATTENDANCE_TEXT.claim);
      button.type = "button";
      button.disabled = attendance.pending;
      button.addEventListener("click", async () => {
        if (button.disabled) return;
        notice = null;
        const epoch = ++noticeEpoch;
        const rewardDate = s.rewardDate;
        const result = await attendance.claim();
        if (!open || epoch !== noticeEpoch) return;
        if (result.outcome === "FAILED" || result.outcome === "REFUSED") notice = { text: ATTENDANCE_TEXT.failed, rewardDate };
        render();
        if (result.outcome === "CLAIMED" && attendance.snapshot?.claimedToday && attendance.snapshot.rewardDate === rewardDate)
          celebrateGrant(panel,result.rewards);
      });
      summary.append(rewards, trackAction(button, `claim:${s.rewardDate}`, summary));
    }
    body.append(summary);

    const steps = el("ul", "attendance-milestones");
    for (const m of s.milestones) {
      const row = el("li", `attendance-milestone${m.claimed ? " attendance-milestone-claimed" : ""}`);
      row.dataset.days = String(m.days);
      row.append(el("span", "", `${m.days}일`), el("span", "", m.claimed ? "✓" : "○"), el("span", "", `+${m.bonusCoin}`));
      steps.append(row);
    }
    if (doc.body?.dataset?.campusUi && s.nextMilestone) {
      const meter = el("progress","campus-attendance-meter");
      meter.max = s.nextMilestone.days;
      meter.value = s.attendedDays;
      meter.setAttribute("aria-label", "누적 출석 " + s.attendedDays + "일, 다음 보상 " + s.nextMilestone.days + "일");
      body.append(meter);
    }
    body.append(steps);

    const grid = el("div", "attendance-calendar");
    grid.setAttribute("role", "grid");
    grid.setAttribute("aria-label", `${monthLabel(s.month)} 출석 달력`);
    for (const w of WEEKDAYS) grid.append(el("span", "attendance-weekday", w));
    for (const cell of calendarCells(s)) {
      if (!cell) { grid.append(el("span", "attendance-day attendance-blank", "")); continue; }
      const classes = ["attendance-day"];
      if (cell.attended) classes.push("attendance-stamped");
      if (cell.today) classes.push("attendance-today");
      if (cell.future) classes.push("attendance-future");
      const node = el("span", classes.join(" "), cell.attended ? "🐥" : String(cell.day));
      node.dataset.day = String(cell.day);
      if (doc.body?.dataset?.campusUi && cell.today) node.setAttribute("aria-current","date");
      node.setAttribute("aria-label", `${cell.day}일${cell.attended ? " 출석" : ""}`);
      grid.append(node);
    }
    body.append(grid);
  }

  function render() {
    if (!open) return;
    const snapshot = attendance.state === ATTENDANCE_STATE.READY ? attendance.snapshot : null;
    const hadFocus = panel.contains?.(doc.activeElement) ?? false;
    const accountChanged = renderedAccount !== attendance.accountId;
    const focusKey = !accountChanged && hadFocus ? doc.activeElement?.dataset?.focusKey : null;
    const view = snapshot?.rewardDate ?? null;
    const resetScroll = accountChanged || view !== renderedView;
    const scrollTop = resetScroll ? 0 : bodyElement?.scrollTop ?? 0;
    const scrollLeft = resetScroll ? 0 : bodyElement?.scrollLeft ?? 0;
    const panelScrollTop = resetScroll ? 0 : panel.scrollTop ?? 0;
    const panelScrollLeft = resetScroll ? 0 : panel.scrollLeft ?? 0;
    renderedAccount = attendance.accountId;
    renderedView = view;
    focusTargets.clear();
    // Recovery can finish before the awaited claim result reaches this panel.
    // Reconcile here too, and only against the same server day as the failed write.
    if (notice?.text === ATTENDANCE_TEXT.failed && snapshot?.claimedToday && snapshot.rewardDate === notice.rewardDate) notice = null;
    const head = el("div", "shop-panel-head");
    const titles = el("div", "shop-panel-titles");
    const title = el("h2", "", doc.body?.dataset?.campusUi ? "캠퍼스 출석부" : ATTENDANCE_TEXT.title);
    title.id = "attendance-panel-title";
    titles.append(title);
    if (snapshot) {
      titles.append(el("p", "shop-panel-level", monthLabel(snapshot.month)),
        el("p", "shop-panel-wallet attendance-count", `이번 달 ${snapshot.attendedDays}일 출석`));
    }
    closeButton = el("button", "profile-close", "×");
    closeButton.type = "button";
    trackAction(closeButton, "close");
    closeButton.setAttribute("aria-label", "출석부 닫기");
    closeButton.addEventListener("click", () => setOpen(false));
    head.append(titles, closeButton);

    const body = el("div", "shop-panel-body attendance-body");
    const walk = doc.documentElement?.dataset?.campusWalk === "1";
    if (walk && !snapshot && attendance.state !== ATTENDANCE_STATE.LOADING) {
      const issue = attendanceReadNotice(attendance);
      const message = el("p", "shop-empty", issue.text);
      message.setAttribute("role", "status");
      body.append(message);
      if (issue.action) {
        const retry = trackAction(el("button", "shop-retry", issue.action), "retry");
        retry.type = "button";
        retry.addEventListener("click", () => void attendance.refresh("retry"));
        body.append(retry);
      }
    } else if (attendance.state === ATTENDANCE_STATE.SIGNED_OUT) body.append(el("p", "shop-empty", ATTENDANCE_TEXT.signedOut));
    else if (attendance.state === ATTENDANCE_STATE.LOADING) body.append(el("p", "shop-empty", ATTENDANCE_TEXT.loading));
    else if (!snapshot) {
      const retry = el("button", "shop-retry", ATTENDANCE_TEXT.retry);
      retry.type = "button";
      trackAction(retry, "retry");
      retry.addEventListener("click", () => void attendance.refresh("retry"));
      body.append(el("p", "shop-empty", doc.body?.dataset?.campusUi
        ? "출석 정보를 받지 못했어요. 잠시 후 다시 시도해 주세요." : ATTENDANCE_TEXT.unavailable), retry);
    } else renderSnapshot(body, snapshot);
    if (notice) body.append(el("p", "shop-hint", notice.text));
    panel.dataset.state = attendance.state;
    panel.dataset.claimed = snapshot ? String(snapshot.claimedToday) : "";
    panel.replaceChildren(head, body);
    bodyElement = body;
    // Only restore focus owned by this panel at render time. A new question/day/account or a
    // removed control falls back to Close, never to an unrelated answer with the same index.
    if (hadFocus) {
      const action = focusTargets.get(focusKey);
      const target = action ? (action.control.disabled ? action.anchor : action.control) : closeButton;
      if (action) target.dataset.focusKey = focusKey;
      target.focus?.({ preventScroll: true });
    }
    body.scrollTop = scrollTop;
    body.scrollLeft = scrollLeft;
    panel.scrollTop = panelScrollTop;
    panel.scrollLeft = panelScrollLeft;
  }

  function setOpen(next) {
    const value = Boolean(next);
    if (value === open) return open;
    const focused = doc.activeElement;
    const restoreOpener = !value && (panel.contains?.(focused) ?? false);
    if (value) opener = focused;
    noticeEpoch += 1;
    open = value;
    panel.hidden = !open;
    if (!open) {
      notice = null;
      panel.replaceChildren();
      bodyElement = null;
      panel.scrollTop = 0;
      panel.scrollLeft = 0;
      focusTargets.clear();
      onOpenChange(false);
      // Respect an explicit focus handoff performed by the close callback.
      if (restoreOpener && (!doc.activeElement || doc.activeElement === doc.body || doc.activeElement === focused)
        && opener?.isConnected !== false && !opener?.disabled && !opener?.closest?.("[hidden], [inert]")) {
        opener?.focus?.({ preventScroll: true });
      }
      opener = null;
      return false;
    }
    render();
    onOpenChange(true);
    closeButton?.focus?.();
    // Opening re-reads the status; it never claims.
    if (attendance.accountId) void attendance.refresh("open");
    return true;
  }

  attendance.onChange(() => {
    if (accountId !== attendance.accountId) {
      accountId = attendance.accountId;
      noticeEpoch += 1;
      notice = null;
    }
    render();
  });
  panel.addEventListener("pointerdown", (event) => event.stopPropagation());
  doc.addEventListener("keydown", (event) => {
    if (open && event.code === "Escape") setOpen(false);
  });

  return {
    setOpen,
    render,
    get open() { return open; },
    status() { return { open, state: attendance.state, claimedToday: attendance.snapshot?.claimedToday ?? null }; }
  };
}
