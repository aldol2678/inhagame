import { readSettings, writeSettings, SETTINGS_STORAGE_KEY, LEGACY_SETTINGS_KEYS } from '../settings-registry.js';
import { INPUT_FOCUS_POLICY } from '../input/input-focus-manager.js';

const defaults = { side: 'left', buttons: 1, text: 1 };
const sideKey = LEGACY_SETTINGS_KEYS.campusControls;
const current = storage => readSettings(storage, { persistMigration: false });

export function readComfort(storage) {
  const s = current(storage);
  return { side: s.controls.joystickSide, buttons: s.hud.scale >= 1.2 ? 1.2 : 1,
    text: s.accessibility.textScale >= 1.2 ? 1.2 : 1 };
}

// Only an explicit change of hands should touch the original joystick preference.
// Re-read at commit time so another settings panel's edits are retained.
export function saveComfort(storage, before, draft) {
  const changed = Object.keys(defaults).filter(k => before[k] !== draft[k]);
  if (!changed.length) return true;
  if (!['right','left'].includes(draft.side) || ![1,1.2].includes(draft.buttons) ||
      ![1,1.2].includes(draft.text)) return false;
  const writes = [];
  try {
    const old = storage.getItem(SETTINGS_STORAGE_KEY);
    const settings = current(storage);
    if (changed.includes('side')) settings.controls.joystickSide = draft.side;
    if (changed.includes('buttons')) settings.hud.scale = draft.buttons;
    if (changed.includes('text')) settings.accessibility.textScale = draft.text;
    if (!writeSettings(storage, settings, { mirrorLegacyKeys: false })) return false;
    writes.push([SETTINGS_STORAGE_KEY, old]);
    if (changed.includes('side')) {
      const legacy = storage.getItem(sideKey);
      storage.setItem(sideKey, JSON.stringify({ ...JSON.parse(legacy || '{}'), side: draft.side }));
      writes.push([sideKey, legacy]);
    }
    const saved = readComfort(storage);
    if (changed.every(k => saved[k] === draft[k])) return true;
  } catch { /* Unavailable, invalid or full local storage. */ }
  for (const [key, value] of writes.reverse()) {
    try { if (value === null) storage.removeItem(key); else storage.setItem(key, value); }
    catch { /* A locked device can also refuse rollback. */ }
  }
  return false;
}

const pictures = {
  foot: [['action','상호작용'],['ride','탑승'],['run','달리기'],['jump','점프']],
  air: [['leave','내리기'],['rise','상승'],['boost','가속'],['descend','하강']]
};
const icon = name => new URL('../../assets/ui-icons/campus-v1/' + name + '.svg', import.meta.url).href;

export function createComfortEditor(doc, storage, apply) {
  const make = (tag, text) => {
    const el = doc.createElement(tag);
    if (tag === 'button') el.type = 'button';
    if (text) el.textContent = text;
    return el;
  };
  const root = make('section');
  root.id = 'walk-controls';
  root.setAttribute('aria-label','산책 조작 설정');
  const preview = make('div'), hand = make('img'), actions = make('div');
  preview.className = 'walk-sample';
  hand.src = icon('stick');
  hand.alt = '이동';
  preview.append(hand, actions);
  const caption = make('div'), flight = make('button','비행 보기');
  caption.className = 'walk-caption';
  caption.append(make('strong','배치 미리보기'), flight);
  root.append(caption, preview);
  const choices = [], notice = make('p');
  notice.setAttribute('role','status');
  let before, draft, air;
  function draw(message) {
    preview.dataset.side = draft.side;
    preview.style.setProperty('--sample-size', draft.buttons);
    preview.style.setProperty('--sample-text', draft.text);
    flight.setAttribute('aria-pressed', String(air));
    const labels = pictures[air ? 'air' : 'foot'];
    preview.dataset.flight = String(air);
    actions.replaceChildren(...labels.map(([name, label]) => {
      const item = make('span',label), img = make('img');
      img.alt = '';
      img.src = icon(name);
      item.prepend(img);
      return item;
    }));
    for (const [button, key, value] of choices) button.setAttribute('aria-pressed',String(draft[key] === value));
    if (message !== undefined) notice.textContent = message;
  }
  function reset(message = '적용하면 이 기기에만 저장돼요.') {
    before = readComfort(storage);
    draft = { ...before };
    air = false;
    draw(message);
  }
  flight.onclick = () => { air = !air; draw(); };
  for (const [key, label, items] of [
    ['side', '조이스틱', [['left','왼쪽'],['right','오른쪽']]],
    ['buttons','버튼', [[1,'기본'],[1.2,'크게']]],
    ['text','글씨', [[1,'기본'],[1.2,'120%']]]
  ]) {
    const group = make('div');
    group.className = 'walk-choice';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label',label);
    group.append(make('strong',label));
    for (const [value, title] of items) {
      const button = make('button',title);
      button.dataset.choice = key + '-' + value;
      button.onclick = () => { draft[key] = value; draw('미리 보는 중이에요. 적용을 눌러 주세요.'); };
      choices.push([button,key,value]);
      group.append(button);
    }
    root.append(group);
  }
  const footer = make('div'), restore = make('button','기본값'), cancel = make('button','취소'), save = make('button','적용');
  footer.className = 'walk-commit';
  restore.onclick = () => { draft = { ...defaults }; draw('기본값을 미리 보고 있어요.'); };
  cancel.onclick = () => reset('변경을 취소했어요.');
  save.onclick = () => {
    const ok = saveComfort(storage,before,draft);
    const saved = readComfort(storage);
    if (ok) {
      apply(saved);
      reset('이 기기에 적용했어요.');
    } else {
      before = { ...defaults, side: saved.side };
      draft = { ...before };
      apply(before);
      draw('저장할 수 없어 버튼과 글씨를 기본 크기로 돌렸어요.');
    }
  };
  footer.append(restore,cancel,save);
  root.append(footer,notice);
  reset();
  return { root, reset };
}

export function createCampusComfort({ doc, win, inputFocus, controller, orbit, navigation, pause }) {
  const html = doc.documentElement;
  const active = () => html.dataset.campusWalk === '1';
  const byId = id => doc.getElementById(id);
  const panel = byId('view-settings'), page = byId('settings-page-controls');
  const chip = doc.querySelector('.campus-topbar .location-chip');
  const viewport = doc.querySelector('meta[name=viewport]'), original = viewport.content;
  const label = chip.getAttribute('aria-label');
  let storage;
  try { storage = win.localStorage; } catch { /* Private mode. */ }
  const sheet = doc.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = new URL('./campus-comfort.css?v=24',import.meta.url).href;
  doc.head.append(sheet);
  function apply(s) {
    doc.body.classList.toggle('joystick-right', s.side === 'right');
    html.toggleAttribute('data-walk-large', s.buttons > 1);
    html.toggleAttribute('data-walk-text', s.text > 1);
  }
  const editor = createComfortEditor(doc,storage,apply);
  const exit = doc.createElement('button');
  exit.id = 'walk-browser-zoom';
  exit.type = 'button';
  exit.textContent = '전체 화면 나가기 · 브라우저 확대';
  function syncFullscreen() {
    exit.hidden = !(doc.fullscreenElement || doc.webkitFullscreenElement);
  }
  for (const event of ['fullscreenchange','webkitfullscreenchange']) doc.addEventListener(event,syncFullscreen);
  exit.onclick = async () => {
    try {
      await (doc.exitFullscreen ?? doc.webkitExitFullscreen).call(doc);
      syncFullscreen();
    } catch {
      editor.root.querySelector('[role=status]').textContent = '브라우저 메뉴에서 전체 화면을 꺼 주세요.';
    }
  };
  editor.root.append(exit);
  syncFullscreen();
  const inControls = () => active() && !panel.hidden && !page.hidden;
  const watch = new win.MutationObserver(() => { if (inControls()) editor.reset(); });
  for (const el of [panel,page]) watch.observe(el,{ attributes: true, attributeFilter: ['hidden'] });

  let modal;
  function details() {
    if (!active() || modal || !inputFocus.can('WORLD_ACTION')) return;
    const dialog = doc.createElement('dialog');
    dialog.className = 'walk-place';
    dialog.setAttribute('aria-label','위치 상세');
    const line = (label, value) => {
      const caption = doc.createElement('small'), text = doc.createElement('strong');
      caption.textContent = label;
      text.textContent = value;
      dialog.append(caption,text);
    };
    line('현재 위치',byId('zone').textContent);
    const route = navigation?.getSnapshot();
    if (route?.active && route.destination?.title) line('목적지',route.destination.title);
    const time = byId('world-time-chip');
    if (!time.hidden && time.textContent) line('월드 시간', time.textContent);
    const close = doc.createElement('button');
    close.type = 'button';
    close.textContent = '닫기';
    dialog.append(close);
    doc.body.append(dialog);
    const origin = doc.activeElement;
    const claim = inputFocus.claim('walk-place', INPUT_FOCUS_POLICY.BLOCKING_UI);
    pause();
    function finish() {
      if (modal !== dialog) return;
      modal = null;
      dialog.remove();
      inputFocus.release(claim);
      if (active()) origin?.focus?.({preventScroll:true});
    }
    modal = dialog;
    close.onclick = () => dialog.close();
    dialog.onclose = finish;
    try { dialog.showModal(); } catch { finish(); }
  }
  chip.addEventListener('click',details);
  win.addEventListener('keydown', e => {
    if (!active()) return;
    // Do not cancel the IME's default handling of composition keys.
    if (e.isComposing || e.keyCode === 229) {
      if (/^(Key[A-Z]|Digit[0-9]|Space|Enter|Escape|Arrow.+)$/.test(e.code)) e.stopImmediatePropagation();
      return;
    }
    if (e.key === 'Escape' && inControls()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      byId('settings-section-back').click();
      return;
    }
    if (modal) { e.stopImmediatePropagation(); return; }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target === chip) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) details();
    } else if (e.target.closest?.('#walk-controls, #nav-guidance, #auto-move-hud')) {
      e.stopPropagation();
    }
  },true);

  let wide = win.innerWidth > win.innerHeight;
  function release() {
    if (!active()) return;
    // Drop both pointer owners. Never unlock input held by another UI.
    for (const device of [controller,orbit]) {
      if (!device.inputEnabled) continue;
      device.setInputEnabled(false);
      device.setInputEnabled(true);
    }
  }
  win.addEventListener('orientationchange', release);
  win.screen?.orientation?.addEventListener?.('change', release);
  win.addEventListener('resize', () => {
    const next = win.innerWidth > win.innerHeight;
    if (wide !== next) release();
    wide = next;
  });
  return {
    syncMode() {
      if (active()) page.querySelector('.settings2-intro').before(editor.root);
      else editor.root.remove();
      viewport.content = active() ? original : original + ',user-scalable=no';
      if (active()) {
        apply(readComfort(storage));
        chip.setAttribute('role','button');
        chip.tabIndex = 0;
        chip.setAttribute('aria-label','현재 위치와 목적지 자세히 보기');
      } else {
        modal?.close();
        html.removeAttribute('data-walk-large');
        html.removeAttribute('data-walk-text');
        chip.removeAttribute('role');
        chip.removeAttribute('tabindex');
        chip.setAttribute('aria-label',label);
      }
    }
  };
}
