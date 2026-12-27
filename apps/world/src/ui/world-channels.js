import { SCHEDULE_PATH, winterNotice, winterPhase, winterSchedule } from '../winter/rehearsal.js';

// Shared by the lobby, the phone's campus tab and the classic menu.
// Install only when the live build supports separate rooms.
const controllers = new WeakMap();

export function winterAdmissionClosed(doc) {
  return controllers.get(doc)?.closed() ?? false;
}

export function winterPlayEnded(doc) {
  return controllers.get(doc)?.phase() === 'ended';
}

export function appendChannelPicker(parent) {
  const doc = parent.ownerDocument;
  const api = controllers.get(doc);
  if (!api) return;
  const box = doc.createElement('div');
  box.className = 'world-channels';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', '캠퍼스 채널 선택');
  const note = doc.createElement('small');
  note.setAttribute('role', 'status');
  for (const [key, label] of [['normal', '일반 채널'], ['winter', '겨울 채널']]) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.dataset.worldChannel = key;
    button.setAttribute('aria-pressed', String(api.online.channel === key));
    button.disabled = key === 'winter' && api.closed();
    button.textContent = label;
    button.addEventListener('click', event => {
      event.stopPropagation();
      note.textContent = api.select(key);
    });
    box.append(button);
  }
  note.textContent = api.summary();
  box.append(note);
  parent.append(box);
}

export function bindWorldChannels({ doc, win, online, environmentWorldTime, snowWeatherEffects,
  unavailable, clearSocial }) {
  if (!online?.switchChannel || controllers.has(doc)) return;
  let schedule, offset = 0, notice, timer;
  const now = () => Date.now() + offset;
  const phase = () => winterPhase(schedule, now());
  const closed = () => !!schedule && now() >= schedule.cutoff;
  const summary = () => winterNotice(schedule, phase()) || (online.channel === 'winter'
    ? '겨울 · 사계절 내내 눈이 내려요' : '일반 · 계절과 시간에 따라 날씨가 바뀌어요');
  function present() {
    const winter = online.channel === 'winter';
    if (notice) {
      notice.textContent = winterNotice(schedule, phase());
      notice.hidden = !notice.textContent || (!winter && phase() !== 'ended');
    }
    environmentWorldTime.setWinterChannel(winter);
    snowWeatherEffects.setWinterChannel(winter);
    doc.documentElement.dataset.worldChannel = online.channel;
    for (const b of doc.querySelectorAll('.world-channels button')) {
      b.disabled = b.dataset.worldChannel === 'winter' && closed();
      b.setAttribute('aria-pressed', String(b.dataset.worldChannel === online.channel));
    }
    for (const s of doc.querySelectorAll('.world-channels small')) s.textContent = summary();
  }
  function select(channel, expired = false) {
    if (channel === 'winter' && closed()) return summary();
    if (channel === online.channel) return summary();
    const reason = !expired && unavailable();
    if (reason) return reason;
    if (!online.switchChannel(channel)) return '지금은 채널을 옮길 수 없어요.';
    present();
    clearSocial();
    // No shared storage: two tabs can explore different campuses. Replacing
    // the address keeps refresh, copied links and browser history consistent.
    try {
      const url = new URL(win.location.href);
      if (channel === 'winter') url.searchParams.set('channel', channel);
      else url.searchParams.delete('channel');
      win.history.replaceState(win.history.state, '', url);
    } catch {
      return '채널을 옮겼어요. 새로고침하면 이전 채널로 돌아가요.';
    }
    return summary();
  }
  controllers.set(doc, { online, select, summary, closed, phase });
  const style = doc.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./world-channels.css?v=2', import.meta.url).href;
  doc.head.append(style);
  present();
  for (const anchor of ['.world-lobby-entry-slot', '#hud-menu']) {
    const parent = doc.querySelector(anchor);
    if (!parent) continue;
    const slot = doc.createDocumentFragment();
    appendChannelPicker(slot);
    const title = parent.querySelector('.hud-menu-title');
    if (title) title.after(slot);
    else parent.prepend(slot);
  }

  // Preview only. The relay owns the schedule. Keep ticking during an outage
  // and re-evaluate the clock on BFCache restore before accepting new input.
  if (!/^(localhost|127\.0\.0\.1|.+\.(workers|pages)\.dev)$/.test(win.location.hostname)) return;
  function refresh() {
    if (!schedule) return;
    win.clearTimeout(timer);
    if (phase() === 'ended' && online.channel === 'winter') select('normal', true);
    present();
    const next = [schedule.announce, schedule.cutoff, schedule.end].find(time => time > now());
    if (next || (online.channel === 'winter' && phase() === 'ended')) {
      timer = win.setTimeout(refresh, next ? Math.max(1, Math.min(2e9, next - now())) : 1000);
    }
  }
  async function sync() {
    try {
      const response = await win.fetch(SCHEDULE_PATH, { cache: 'no-store' });
      if (!response.ok) return;
      const data = await response.json();
      if (!Number.isSafeInteger(data.now)) return;
      const next = winterSchedule(data.schedule);
      if (!next) {
        if (schedule && data.schedule === null) {
          win.clearTimeout(timer);
          schedule = null;
          notice.remove();
          notice = null;
          present();
        }
        return;
      }
      offset = data.now - Date.now();
      if (!schedule) {
        notice = doc.createElement('div');
        notice.id = 'winter-notice';
        notice.setAttribute('role', 'status');
        doc.body.append(notice);
        win.addEventListener('pageshow', refresh);
        doc.addEventListener('visibilitychange', refresh);
      }
      schedule = next;
      // Loading a copied winter link after cutoff is a new admission.
      if (closed() && online.channel === 'winter' && !online.transport?.winter) select('normal', true);
      refresh();
    } catch { /* No rehearsal endpoint on a static or offline site. */ }
  }
  win.addEventListener('inhaworld-winter-closed', () => {
    if (online.channel === 'winter') select('normal', true);
    void sync();
  });
  win.addEventListener('online', sync);
  void sync();
}
