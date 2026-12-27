// Read-only campus feed. Deliberately separate from the game startup module.

// Public format and field validation.
var kst = (ms) => new Date(ms + 9 * 36e5).toISOString().slice(0, 19).replace("T", " ");

// Public format and field validation.
var noticeTypes = { info: "안내", maintenance: "점검", patch: "업데이트" };
var need = (b) => {
  if (!b) throw Error("Invalid desk data");
};
var exact = (v, s) => {
  const keys = s.split(" ");
  need(v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k)));
};
var named = (set, key) => typeof key === "string" && Object.hasOwn(set, key);
var time = (t) => typeof t === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(t) && Number.isFinite(Date.parse(t));
var plain = (v, n, m = 1, multi = false) => typeof v === "string" && [...v.trim()].length >= m && [...v].length <= n && !(multi ? /[\x00-\x09\x0b-\x1f\x7f]/ : /[\x00-\x1f\x7f]/).test(v) && !/[\ud800-\udfff]/u.test(v);
function notice(r) {
  need(named(noticeTypes, r.category) && plain(r.title, 60) && plain(r.body, 600, 1, true));
  need(time(r.starts) && time(r.ends));
  const length = Date.parse(r.ends) - Date.parse(r.starts);
  need(length > 0 && length <= 90 * 864e5);
}
function campusResult(d) {
  exact(d, "asOf items");
  need(time(d.asOf) && Array.isArray(d.items) && d.items.length <= 30);
  const ms = Date.parse(d.asOf);
  for (const r of d.items) {
    exact(r, "category title body starts ends");
    notice(r);
    need(Date.parse(r.starts) <= ms && ms < Date.parse(r.ends));
  }
  return d;
}

// campus.mjs
var node = (name, text) => {
  const el = document.createElement(name);
  if (text !== void 0) el.textContent = text;
  return el;
};
function renderCampus(root, data) {
  const valid = campusResult(data);
  root.replaceChildren();
  for (const r of valid.items) {
    const item = node("details"), summary = node("summary");
    const tag = node("span", noticeTypes[r.category]);
    tag.className = r.category;
    summary.append(tag, node("b", r.title));
    item.append(summary, node("p", r.body), node("small", kst(Date.parse(r.ends)).slice(0, 16) + "까지 · 한국 시간"));
    root.append(item);
  }
  if (!valid.items.length) root.append(node("p", "지금 표시할 공지가 없습니다."));
}
function mountCampus(root) {
  let timer, expire, controller, disposed = false;
  const clear = () => {
    clearTimeout(timer);
    clearTimeout(expire);
    controller?.abort();
    controller = null;
    root.replaceChildren();
  };
  async function read2() {
    if (disposed || document.hidden) return;
    const task = new AbortController();
    controller = task;
    const sent = performance.now();
    try {
      const res = await fetch("/api/world-notices", {
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.any([task.signal, AbortSignal.timeout(6e3)])
      });
      if (!res.ok) throw Error();
      const data = campusResult(await res.json());
      if (task !== controller) return;
      clearTimeout(expire);
      const show = () => {
        const now = Date.parse(data.asOf) + Math.ceil(performance.now() - sent);
        const items2 = data.items.filter((r) => Date.parse(r.ends) > now);
        const expanded = [...root.querySelectorAll("details[open]")].map((x) => x.textContent);
        renderCampus(root, { asOf: new Date(now).toISOString(), items: items2 });
        for (const el of root.querySelectorAll("details")) el.open = expanded.includes(el.textContent);
        if (items2.length) {
          const delay = Math.min(...items2.map((r) => Date.parse(r.ends) - now));
          if (delay <= 36e3) expire = setTimeout(show, Math.max(1, delay));
        }
      };
      show();
    } catch {
      if (task !== controller) return;
      clearTimeout(expire);
      root.textContent = "공지를 불러오지 못했습니다. 잠시 후 다시 확인합니다.";
    } finally {
      if (task === controller) timer = setTimeout(read2, 3e4);
    }
  }
  const sync = () => {
    clear();
    if (!document.hidden) void read2();
  };
  document.addEventListener("visibilitychange", sync);
  const resume = (e) => {
    if (e.persisted && !controller) sync();
  };
  window.addEventListener("pageshow", resume);
  window.addEventListener("pagehide", clear);
  sync();
  return () => {
    disposed = true;
    clear();
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("pageshow", resume);
    window.removeEventListener("pagehide", clear);
  };
}

// entry.mjs
var byId = (id) => document.getElementById(id);
var lobby = byId("world-lobby");
var hud = byId("hud-menu");
var phone = byId("phone-toggle");
var wrap = document.createElement("div");
wrap.innerHTML = `<dialog id="campus-announcements" aria-labelledby="ann-title">
 <header><div><small>INHA WORLD</small><h2 id="ann-title">캠퍼스 공지</h2></div>
 <button type="button" autofocus aria-label="공지 닫기" id="ann-close">×</button></header>
 <div class="ann-info"><span id="ann-info" role="status">공지를 확인하고 있어요.</span><button type="button" id="ann-check">새로고침</button></div>
 <div id="ann-items" aria-live="polite"></div>
 <footer>공지 시간은 한국 시간 기준입니다.</footer>
</dialog>`;
var panel = wrap.firstElementChild;
document.body.append(panel);
var items = byId("ann-items");
var info = byId("ann-info");
var reload = byId("ann-check");
var buttons = [];
var release;
var prev;
var lock = false;
function read() {
  if (lock) return;
  lock = true;
  reload.disabled = true;
  release?.();
  release = mountCampus(items);
  setTimeout(() => {
    lock = false;
    reload.disabled = false;
  }, 1800);
}
function open() {
  if (panel.open) return;
  prev = document.activeElement;
  if (document.pointerLockElement) document.exitPointerLock?.();
  panel.showModal();
  if (items.querySelectorAll("details").length === 1) items.querySelector("details").open = true;
  if (!release || !items.textContent) read();
}
function trigger(target, id, label, slot) {
  const button = document.createElement("button");
  button.type = "button";
  button.id = id;
  button.className = "ann-open";
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-controls", panel.id);
  button.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h5l10-5v15L9 14H4zM9 9v5m-4 0 2 6h4l-2-6m13-5v5"/></svg><span>' + label + "</span><b hidden></b>";
  button.addEventListener("click", (e) => {
    e.stopPropagation();
    open();
  });
  target.insertAdjacentElement(slot, button);
  buttons.push(button);
}
trigger(byId("lobby-menu-toggle"), "ann-lobby", "공지", "beforebegin");
trigger(phone, "ann-hud", "공지", "beforebegin");
trigger(hud.querySelector(".hud-menu-grid"), "ann-menu", "캠퍼스 공지", "afterbegin");
function update() {
  const count = items.querySelectorAll("details").length;
  for (const b of buttons) {
    const chip = b.querySelector("b");
    chip.textContent = String(count);
    chip.hidden = !count;
    b.setAttribute("aria-label", "캠퍼스 공지 열기" + (count ? " · " + count + "건" : ""));
  }
  info.textContent = items.textContent ? count ? "게시 중 " + count + "건 · 한국 시간" : items.querySelector("p") ? "게시 중인 공지 없음" : "연결 확인 필요" : "공지를 확인하고 있어요.";
  if (panel.open && count === 1) items.querySelector("details").open = true;
}
new MutationObserver(update).observe(items, { childList: true });
byId("ann-close").onclick = () => panel.close();
reload.onclick = read;
panel.addEventListener("close", () => prev?.isConnected && prev.focus({ preventScroll: true }));
panel.addEventListener("click", (e) => {
  if (e.target !== panel) return;
  const r = panel.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) panel.close();
});
for (const type of ["keydown", "keyup", "keypress"]) {
  window.addEventListener(type, (e) => {
    if (!panel.open) return;
    e.stopImmediatePropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      if (type === "keydown") panel.close();
    }
  }, true);
}
for (const type of ["pointerdown", "pointerup", "touchstart", "touchend", "wheel", "click"]) {
  panel.addEventListener(type, (e) => e.stopPropagation());
}
var loading = byId("world-loading");
var ready = new MutationObserver(() => {
  if ((lobby.hidden || lobby.inert) && !loading.hidden) return;
  ready.disconnect();
  if (!release) read();
});
ready.observe(lobby, { attributes: true, attributeFilter: ["hidden", "inert"] });
ready.observe(loading, { attributes: true, attributeFilter: ["hidden"] });
if (loading.hidden || !lobby.hidden && !lobby.inert) {
  ready.disconnect();
  read();
}
window.addEventListener("pagehide", () => {
  if (panel.open) panel.close();
});
