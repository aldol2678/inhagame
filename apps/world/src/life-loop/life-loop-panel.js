// The one panel of the life loop: at the side of a wide screen and at the foot of a phone, so that the
// workbench or the model behind it stays in sight. It owns the input while it is open and shows one view.
//
// An account's answer can arrive after the window was closed or while another one stands open. So the tools a
// view gets belong to one opening: later they close nothing any more, and their words go to `onLate`.
import { domKit } from "./life-loop-dom.js";

export const LIFE_PANEL_OWNER_ID = "life-loop-panel";

export function createLifeLoopPanel({ doc = document, focus, views, onOpenChange = () => {}, onLate = () => {} }) {
  const kit = domKit(doc), panel = kit.el("section", "profile-panel shop-panel life-panel");
  panel.id = "life-loop-panel"; panel.hidden = true; panel.tabIndex = -1;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "life-loop-panel-title");
  doc.body.append(panel);
  let view = null, name = null, before = null, message = "", refused = false, opening = 0;

  function toolsOf(mine) {
    const here = () => view !== null && mine === opening;
    return { ...kit,
      refresh: render, // whatever stands open now only shows what is true
      say(text, focusKey) { if (here()) say(text, focusKey); else if (text) onLate(text); },
      /** The same for what did not happen: it must not look like a success. */
      refuse(text) { if (here()) say(text, null, true); else onLate(text); },
      close(options) { return here() && close(options); } };
  }
  function render() {
    if (!view) return;
    const tools = toolsOf(opening);
    const key = panel.contains(doc.activeElement) ? doc.activeElement.dataset.focus : null, scroll = panel.querySelector(".shop-panel-body")?.scrollTop ?? 0;
    const head = kit.el("header", "shop-panel-head"), titles = kit.el("div", "shop-panel-titles"), title = kit.el("h2", "", view.title), body = kit.el("div", "shop-panel-body");
    title.id = "life-loop-panel-title";
    titles.append(title, kit.el("p", "life-panel-note", view.note));
    head.append(titles, kit.button("profile-close", "×", () => close(), { key: "close", label: "닫기" }));
    const status = kit.el("p", "life-panel-status", message);
    status.setAttribute("role", "status"); status.hidden = !message; status.classList.toggle("is-refused", refused);
    body.append(...view.render(tools));
    panel.replaceChildren(head, status, body, ...(view.actions?.(tools) ?? []));
    body.scrollTop = scroll;
    if (key) (panel.querySelector(`[data-focus="${key}"]:not(:disabled)`) ?? panel).focus({ preventScroll: true });
  }
  function say(text, focusKey = null, no = false) {
    message = text; refused = no;
    render();
    if (focusKey && view) {
      panel.querySelector(".shop-panel-body").scrollTop = 0;
      panel.querySelector(`[data-focus="${focusKey}"]`)?.focus({ preventScroll: true });
    }
  }
  function open(next) {
    if (view || !views[next] || !focus.acquire()) return false;
    view = views[next]; name = next; message = ""; refused = false; opening++; before = doc.activeElement;
    view.onOpen?.();
    panel.hidden = false; panel.dataset.view = next;
    onOpenChange(true, next);
    render();
    (panel.querySelector("[data-first]") ?? panel).focus({ preventScroll: true });
    return true;
  }
  function close({ restoreFocus = true } = {}) {
    if (!view) return false;
    const closed = view;
    view = null; name = null; panel.hidden = true; panel.replaceChildren();
    try { closed.onClose?.(); } finally { focus.release(); }
    onOpenChange(false, null);
    if (restoreFocus && before?.isConnected) before.focus?.({ preventScroll: true });
    before = null;
    return true;
  }
  panel.addEventListener("pointerdown", event => event.stopPropagation());
  // On the document: these keys also have to work when a tap on the scene took the focus away. F is the key
  // of the World's one action, so here it presses the main button, as in the fishing panel.
  const onKey = event => {
    if (!view || event.isComposing || event.target?.closest?.("input, textarea, select, [contenteditable]")) return;
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); if (!view.back?.(say)) close(); return; }
    if (event.code === "KeyF" && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); event.stopPropagation(); panel.querySelector(".life-confirm:not(:disabled)")?.click(); return; }
    if (event.key !== "Tab") return;
    const stops = [...panel.querySelectorAll("button:not(:disabled)")], first = stops[0], last = stops.at(-1), at = doc.activeElement;
    if (!first || panel.contains(at) && at !== panel && at !== (event.shiftKey ? first : last)) return;
    event.preventDefault(); (event.shiftKey ? last : first).focus();
  };
  doc.addEventListener("keydown", onKey, true);
  return Object.freeze({
    open, close, render,
    get view() { return name; },
    dispose() { close({ restoreFocus: false }); doc.removeEventListener("keydown", onKey, true); panel.remove(); }
  });
}
