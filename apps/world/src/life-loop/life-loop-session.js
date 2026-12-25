// The life loop is a localStorage rehearsal, not a transactional multi-tab inventory.
// Keep one writer per browser origin using the browser's inter-context exclusive lock.
// The callback stays pending for the session; navigation/termination releases the lock
// even if a storage event was never delivered. A second window may still use the World,
// but must not create this rehearsal's store or action handlers. Never fake a lock with
// a timestamp, localStorage flag or lease timeout (a stalled tab could wake and write).
export const LIFE_LOOP_SESSION_LOCK = "inhagame.world.life-loop.local.v1.session";

export const LIFE_LOOP_SESSION_NOTICE = Object.freeze({
  BUSY: "다른 탭에서 생활 실습을 진행 중이에요. 그 탭을 닫고 이 화면을 새로고침해 주세요.",
  UNAVAILABLE: "이 브라우저에서 저장 충돌을 막을 수 없어 생활 실습만 열지 않았어요. 일반 캠퍼스는 이용할 수 있어요.",
  RETURNED: "저장 충돌을 막기 위해 생활 실습을 종료했어요. 다시 하려면 새로고침해 주세요."
});

/** No queuing: a hidden/second window must not silently take over when the owner closes. */
export function claimLifeLoopSession(locks = globalThis.navigator?.locks) {
  if (typeof locks?.request !== "function") return Promise.resolve({ ok: false, code: "UNAVAILABLE" });
  return new Promise(resolve => {
    try {
      const request = locks.request(LIFE_LOOP_SESSION_LOCK, { mode: "exclusive", ifAvailable: true }, lock => {
        if (!lock) { resolve({ ok: false, code: "BUSY" }); return; }
        let releaseLock, released = false;
        const held = new Promise(end => { releaseLock = end; });
        resolve(Object.freeze({ ok: true, release() {
          if (released) return false;
          released = true;
          releaseLock();
          return true;
        } }));
        return held;
      });
      // An unavailable/forbidden lock is not permission to write without a lock.
      Promise.resolve(request).catch(() => resolve({ ok: false, code: "UNAVAILABLE" }));
    } catch { resolve({ ok: false, code: "UNAVAILABLE" }); }
  });
}
