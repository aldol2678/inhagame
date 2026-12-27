// Shared by the lobby, the phone's campus tab and the classic menu.
// Install only when the live build supports separate rooms.
const controllers = new WeakMap();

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
  const summary = () => online.channel === 'winter'
    ? '겨울 · 사계절 내내 눈이 내려요' : '일반 · 계절과 시간에 따라 날씨가 바뀌어요';
  function present() {
    const winter = online.channel === 'winter';
    environmentWorldTime.setWinterChannel(winter);
    snowWeatherEffects.setWinterChannel(winter);
    doc.documentElement.dataset.worldChannel = online.channel;
    for (const b of doc.querySelectorAll('.world-channels button')) {
      b.setAttribute('aria-pressed', String(b.dataset.worldChannel === online.channel));
    }
    for (const s of doc.querySelectorAll('.world-channels small')) s.textContent = summary();
  }
  function select(channel) {
    if (channel === online.channel) return summary();
    const reason = unavailable();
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
  controllers.set(doc, { online, select, summary });
  const style = doc.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./world-channels.css?v=1', import.meta.url).href;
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
}
