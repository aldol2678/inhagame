// Press and hold on the shared F slot. The slot itself only knows single presses: it starts an action when
// F goes down or when its button is clicked. This module adds what a hold needs around that and leaves the
// slot as it is: when the key or the finger is let go, and that the click a finger leaves behind is never a
// press of its own, however late it comes. A keyboard or a screen reader that activates the button cannot
// hold it; for those the one activation counts as holding until the work is done or something else ends it.
export const HOLD_SOURCE = Object.freeze({ KEY: "KEY", POINTER: "POINTER", ASSIST: "ASSIST" });

export function createHoldInput({ windowRef = window, documentRef = document, button, isHoldAction, interact, onRelease }) {
  // `pointerId` holds right now. `pressHeld`: the last press on the button was a hold, whether it still is or not.
  let keyDown = false, pointerId = null, pressHeld = false;
  const listeners = [];
  const listen = (target, type, handler, options) => { target.addEventListener(type, handler, options); listeners.push(() => target.removeEventListener(type, handler, options)); };

  function releaseKey(reason) { if (!keyDown) return; keyDown = false; onRelease(HOLD_SOURCE.KEY, reason); }
  function releasePointer(reason) {
    if (pointerId === null) return;
    pointerId = null;
    onRelease(HOLD_SOURCE.POINTER, reason);
  }
  const releaseAll = reason => { releaseKey(reason); releasePointer(reason); onRelease(HOLD_SOURCE.ASSIST, reason); };

  // Capture on the window comes before the World's own F handler, which then asks for `source`.
  listen(windowRef, "keydown", event => { if (event.code === "KeyF" && !event.repeat) keyDown = true; }, true);
  listen(windowRef, "keyup", event => { if (event.code === "KeyF") releaseKey("RELEASED"); }, true);
  // Another control can be pressed and released between simulation frames. Interrupt here,
  // before it acts; a second finger on this same button still neither starts nor ends the hold.
  listen(windowRef, "pointerdown", event => {
    if (!button.contains(event.target)) releaseAll("OTHER_ACTION");
  }, true);
  listen(button, "pointerdown", event => {
    if (pointerId !== null || event.isPrimary === false && event.pointerType === "mouse" || event.button > 0) return;
    pressHeld = isHoldAction();
    if (!pressHeld) return;
    pointerId = event.pointerId;
    interact();
  });
  // The slot's button lets the browser scroll, as a tap may. A finger that slides a little while it holds would
  // then lose its press to that; like on RUN and JUMP, a touch that holds belongs to the page alone.
  listen(button, "touchstart", event => { if (pointerId !== null) event.preventDefault(); }, { passive: false });
  const letGo = reason => event => { if (event.pointerId === pointerId) releasePointer(reason); };
  // On the window: the button may be hidden or relabelled while the finger is still on it.
  listen(windowRef, "pointerup", letGo("RELEASED"), true);
  listen(windowRef, "pointercancel", letGo("POINTER_CANCELLED"), true);
  // A finger or a mouse counts its clicks in `detail`; a key and a screen reader leave it at 0. Such a click ends a
  // press that has held already, perhaps long ago, or one that began on another action: it starts nothing here.
  listen(documentRef, "click", event => {
    if (!(event.detail > 0) || !(pressHeld || isHoldAction()) || !button.contains(event.target)) return;
    event.preventDefault(); event.stopImmediatePropagation();
  }, true);
  // Enter kept down on the button would press it again and again: started, stopped, started.
  listen(button, "keydown", event => { if (event.repeat && event.key === "Enter" && isHoldAction()) event.preventDefault(); });
  // A long press must not open the browser's menu over the game.
  listen(button, "contextmenu", event => { if (pressHeld) event.preventDefault(); });
  listen(windowRef, "blur", () => releaseAll("WINDOW_BLUR"));
  listen(windowRef, "pagehide", () => releaseAll("PAGE_HIDDEN"));
  listen(windowRef, "orientationchange", () => releaseAll("SCREEN_TURNED"));
  listen(documentRef, "visibilitychange", () => { if (documentRef.hidden) releaseAll("PAGE_HIDDEN"); });

  return Object.freeze({
    /** What is pressing right now, asked by an action while it is being triggered. */
    get source() { return pointerId !== null ? HOLD_SOURCE.POINTER : keyDown ? HOLD_SOURCE.KEY : HOLD_SOURCE.ASSIST; },
    dispose() { for (const remove of listeners.splice(0)) remove(); keyDown = false; pointerId = null; }
  });
}
