import { appendChannelPicker } from './world-channels.js';
import { createJournalView } from './campus-journal-view.js';
import { createCampusFind } from './campus-find-view.js';
import { createExploreView } from './campus-explore-view.js';
import { connectCommunity } from './campus-community.js';
import { MODES, campusUiMode, updateCampusEntry } from './campus-mode.js';
export { campusUiMode } from './campus-mode.js';

// Each entry refers either to a registered app or to an existing action button.
const TABS = [
  ['내 활동', [
    ['open-quest-journal', '퀘스트', 'quest'], ['open-inventory', '가방', 'inventory'],
    ['open-wardrobe', '옷장', 'wardrobe'], ['open-mobility-book', '탈것', 'mobility'],
    ['camera', '카메라', 'camera'], ['album', '앨범', 'album'],
    ['open-life-skills', '생활 스킬', 'collection']
  ]],
  ['캠퍼스', [
    ['ann-menu', '공지', 'notification'],
    ['maps', '지도', 'map'], ['attendance', '출석부', 'attendance'],
    ['daily-quiz', '오늘의 퀴즈', 'quiz'], ['learning', '인덕캠퍼스', 'profile'],
    ['induck-store', '인덕스토어', 'shop'], ['toggle-first-person', '시점 변경', 'camera'],
    ['open-keyboard-help', '조작 도움말', 'help']
  ]],
  ['소통', [
    ['messages', '메시지', 'messages'], ['notifications', '알림센터', 'notification'],
    ['open-friends', '친구', 'friends'], ['nearby-toggle', '주변', 'nearby'],
    ['emote-toggle', '감정표현', 'profile'], ['chat-toggle', '근처 채팅', 'chat']
  ]]
];

// Shared release files run on both the public site and Pages previews.
// Recovery URLs select a mode independently and never unlock the controls.
export function campusComparisonEnabled(hostname) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname) ||
    /^(?!main\.)[a-z0-9-]+\.inhagame-playcanvas-live\.pages\.dev$/.test(hostname);
}

export function createCampusUi({ doc, win, shell, registry, launch, redraw, btn, el,
  root, content, title, home, getName, mapSource, unread, campusWalk, mapHistory, hiddenApps }) {
  let mode = campusUiMode(win?.location?.search, doc?.documentElement?.dataset?.campusDefault);
  if (!mode) return null;
  const byId = id => doc.getElementById(id);
  const menu = byId('hud-menu'), phone = byId('phone-toggle');
  const social = doc.querySelector('.social-cluster');
  if (!menu || !phone || !social) return null;
  const originalLabel = phone.getAttribute('aria-label');
  const originalIcon = phone.textContent;
  const style = el('link');
  style.rel = 'stylesheet';
  style.href = new URL('./campus-ui.css?v=34', import.meta.url).href;
  const controls = el('link');
  controls.rel = 'stylesheet';
  controls.href = new URL('./campus-controls.css?v=21', import.meta.url).href;
  const apps = el('link');
  apps.rel = 'stylesheet';
  apps.href = new URL('./campus-apps.css?v=8', import.meta.url).href;
  const activities = el('link');
  activities.rel = 'stylesheet';
  activities.href = new URL('./campus-activities.css?v=15', import.meta.url).href;
  doc.head.append(style, controls, apps, activities);
  const listeners = new win.AbortController();
  const listen = (node, type, fn, capture = false) =>
    node.addEventListener(type, fn, { signal: listeners.signal, capture });
  const community = connectCommunity({doc, win, el, btn, listen});
  let tab = 0, personal = false, last = '', pendingPanel = null;
  const integrated = () => mode === 'phone';
  function remember() {
    const destination = campusWalk?.find?.navigation?.destination;
    if (destination?.mapSourceId === 'campus') mapHistory.remember(destination,'campus');
  }
  const journal = campusWalk?.journal ? createJournalView({
    doc, win, content, title, btn, el, shell, redraw, service: campusWalk.journal
  }) : null;
  const explore = campusWalk?.explore ? createExploreView({
    doc, win, root, content, title, btn, el, shell, redraw, remember, service: campusWalk.explore
  }) : null;
  const finder = campusWalk?.find ? createCampusFind({
    doc, win, root, content, title, el, btn, shell, registry, launch, redraw, hiddenApps,
    history:mapHistory, ctx:campusWalk.find
  }) : null;
  function fold(open) {
    expand.setAttribute('aria-expanded', String(open));
    expand.setAttribute('aria-label', open ? '주변과 감정표현 닫기' : '주변과 감정표현 열기');
    expand.textContent = open ? '×' : '소통';
  }
  const expand = btn('', () => fold(expand.getAttribute('aria-expanded') !== 'true'));
  expand.id = 'campus-social';
  expand.setAttribute('aria-controls', 'nearby-toggle emote-toggle');
  social.prepend(expand);
  listen(doc, 'pointerdown', e => { if (!social.contains(e.target) && expand.getAttribute('aria-expanded') === 'true') fold(false); }, true);
  listen(doc, 'keydown', e => {
    if (e.key === 'Escape' && expand.getAttribute('aria-expanded') === 'true') {
      fold(false);
      expand.focus({ preventScroll: true });
    }
  });
  listen(social, 'click', e => {
    if (e.target.closest('button') !== expand && mode !== 'classic') fold(false);
  });
  function apply() {
    fold(false);
    if (mode === 'classic') delete doc.body.dataset.campusUi;
    else doc.body.dataset.campusUi = mode;
    updateCampusEntry(doc, mode);
    campusWalk?.comfort?.syncMode();
    phone.textContent = integrated() ? '인하폰' : originalIcon;
    phone.setAttribute('aria-label', integrated() ? '인하폰 열기 (N)' : originalLabel);
    expand.hidden = mode === 'classic';
    for (const b of menuModes?.children ?? []) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  }
  function switchMode(next) {
    if (shell.ownsInput) shell.close();
    if (!menu.hidden) {
      // Closing via the regular toggle click would immediately capture the PC
      // cursor again. A comparison is UI navigation, not a return to mouselook.
      const toggle = byId('hud-menu-toggle');
      toggle.addEventListener('click', event => event.stopPropagation(), {once:true});
      toggle.click();
    }
    mode = next;
    reset();
    apply();
    phone.focus({ preventScroll: true });
    const url = new URL(win.location.href);
    url.searchParams.set('campusUi', mode);
    win.history.replaceState(win.history.state, '', url);
  }
  function comparison() {
    const buttons = el('div', 'campus-compare');
    buttons.setAttribute('role', 'group');
    buttons.setAttribute('aria-label', '화면 선택');
    for (const [key, label] of MODES) {
      const b = btn(label, event => {
        event.stopPropagation();
        switchMode(key);
      });
      b.dataset.mode = key;
      b.setAttribute('aria-pressed', String(mode === key));
      buttons.append(b);
    }
    return buttons;
  }
  const menuModes = campusComparisonEnabled(win.location.hostname) ? comparison() : null;
  if (menuModes) menu.querySelector('.hud-menu-title').after(menuModes);
  apply();

  // Only a direct dismiss returns to the launcher. Starting a route, opening a
  // different owner, switching accounts and leaving the page must not resurrect it.
  function returnOnDismiss(e) {
    const panel = pendingPanel;
    if (panel?.hidden) pendingPanel = null;
    if (!panel || panel.hidden || (e.type === 'keydown' ? e.key !== 'Escape' :
      !panel.contains(e.target) || !e.target.closest('.profile-close,[data-focus-key="close"]'))) return;
    // A browser may drain microtasks between capture and the target handler.
    win.setTimeout(() => {
      if (pendingPanel !== panel || !panel.hidden) return;
      pendingPanel = null;
      if (!listeners.signal.aborted && integrated() && !doc.hidden && shell.state === 'CLOSED') shell.open();
    }, 0);
  }
  listen(doc, 'click', returnOnDismiss, true);
  listen(win, 'keydown', returnOnDismiss, true);
  function reset() {
    finder?.clear(); explore?.clear(); journal?.clear();
    tab = 0; last = ''; personal = false; pendingPanel = null;
  }
  listen(win, 'pagehide', reset);
  listen(doc, 'visibilitychange', () => { if (doc.hidden) reset(); });

  function action([id, label, icon]) {
    const app = registry.find(item => item.id === id);
    const target = app ? null : byId(id);
    if (app ? !app.available() : !target || target.hidden) return null;
    if (id === 'open-keyboard-help' && win.matchMedia('(pointer: coarse)').matches) return null;
    const b = btn('', () => {
      last = id;
      if (app) { launch(id); return; }
      if (target.disabled || target.hidden) return;
      shell.close();
      target.click();
      const panelId = target.getAttribute('aria-controls');
      const panel = panelId && byId(panelId);
      if (panel?.matches('.profile-panel,.keyboard-shortcuts-panel') && !panel.hidden) pendingPanel = panel;
    }, label);
    b.dataset.campusAction = id;
    if (target?.disabled) b.disabled = true;
    const img = el('img');
    img.src = new URL('../../assets/ui-icons/campus-apps/' + icon + '.svg', import.meta.url).href;
    img.alt = ''; img.draggable = false;
    b.append(img, el('span', '', label));
    if (id === 'messages' || id === 'notifications') {
      const badge = el('b', 'campus-count');
      badge.dataset.counter = id;
      b.append(badge);
    }
    return b;
  }
  function syncCounts() {
    const counts = unread();
    for (const node of root.querySelectorAll('[data-counter]')) {
      const count = counts[node.dataset.counter] || 0;
      node.hidden = !count;
      node.textContent = count > 99 ? '99+' : String(count);
      node.setAttribute('aria-label', '읽지 않음 ' + count + '건');
      const button = node.closest('button');
      button.setAttribute('aria-label', button.querySelector('span').textContent + (count ? ', 읽지 않음 ' + count + '건' : ''));
    }
  }
  function renderLauncher() {
    title.textContent = '인하폰';
    const card = action(['student-id', '학생증', 'student-id']);
    card.className = 'campus-id';
    const text = el('span');
    text.append(el('small', '', 'INHA WORLD   ·   CAMPUS PASS'), el('strong', '', getName()));
    card.replaceChildren(card.firstChild, text, el('span', '', '학생증 ›'));
    const tabs = el('div', 'campus-tabs'), grid = el('div', 'campus-grid');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', '인하폰 메뉴');
    TABS.forEach(([name], index) => {
      const b = btn('', () => {
        tab = index; last = ''; redraw();
        content.querySelectorAll('.campus-tabs button')[index].focus();
      }, name);
      b.append(el('span', '', name));
      b.setAttribute('aria-pressed', String(index === tab));
      if (index === 2) {
        const count = el('b', 'campus-count');
        count.dataset.counter = 'total';
        b.append(count);
      }
      tabs.append(b);
    });
    if (tab === 1) appendChannelPicker(grid);
    for (const item of TABS[tab][1]) {
      const b = action(item);
      if (b) grid.append(b);
    }
    if (tab === 0 && campusWalk?.lakeWalk && mapSource() === 'campus') {
      const tile = btn('', () => {
        if (shell.state !== 'HOME' || !tile.isConnected || !integrated()) return;
        shell.close();
        campusWalk.lakeWalk.start();
      }, '공강 한 컷 · 인경호 사진 산책');
      tile.className = 'lake-tile';
      const lake = el('img');
      lake.src = new URL('../../assets/hub/renewal/place-lake.webp',import.meta.url).href;
      lake.alt = '';
      tile.append(lake,el('span','','공강 한 컷'));
      grid.append(tile);
    }
    if (tab === 0) journal?.addTile(grid);
    const tools = el('div', 'campus-tools');
    const apps = btn('내 앱', () => { personal = true; redraw(); content.scrollTop = 0; }, '내 앱과 홈 편집');
    const hub = el('a', '', '메인허브');
    hub.href = doc.querySelector('.campus-topbar .return-home').href;
    tools.append(apps, action(['settings', '설정', 'settings']), hub);
    const walk = tab === 0 ? campusWalk?.read() : null;
    const suggestion = !walk && tab === 0 ? explore?.shortcut(false) : null;
    if (suggestion) {
      const stack = el('div', 'campus-walk-stack');
      stack.append(card, suggestion);
      content.append(stack);
    } else if (walk) {
      const route = btn('', () => {
        if (shell.state !== 'HOME' || !integrated() || !route.isConnected) return;
        if (campusWalk.open(walk)) {
          if (walk.kind !== 'return') remember();
          shell.close();
        }
        else redraw();
      }, walk.label + ' · ' + walk.name + (walk.kind === 'return' ? ' 안내로 돌아가기' : ' 길 안내'));
      route.className = 'campus-walk-link';
      route.dataset.walk = walk.kind;
      const icon = el('img');
      icon.alt = '';
      icon.src = new URL('../../assets/ui-icons/campus-apps/compass.svg', import.meta.url).href;
      const label = el('span');
      label.append(el('small', '', walk.label),
        el('strong', '', walk.name + (walk.kind === 'return' ? ' 안내로 돌아가기' : ' 길 안내')));
      route.append(icon, label, el('span', '', '→'));
      const stack = el('div', 'campus-walk-stack');
      stack.append(card, route);
      content.append(stack);
    } else content.append(card);
    content.append(tabs, grid);
    if (tab === 1 && explore && campusWalk.read()?.kind === 'return') {
      const alternate = explore.shortcut(true);
      if (alternate) content.append(alternate);
    }
    if (tab === 2) {
      // Navigation only. Reading and writing remain proximity and account gated at the stand.
      const atCampus = mapSource() === 'campus';
      const guide = btn('', () => {
        if (mapSource() !== 'campus') return;
        last = 'guestbook-guide';
        launch('maps', {mapSourceId:'campus', point:{poiId:'poi.main-gate'}});
      }, atCampus ? '방명록 안내 · 지도에서 정문 보기' : '방명록 안내 · 캠퍼스에서 이용 가능');
      guide.dataset.campusAction = 'guestbook-guide';
      guide.className = 'campus-book-guide';
      guide.disabled = !atCampus;
      const copy = el('span');
      copy.append(el('strong','','정문 방명록'), el('small','', atCampus ?
        '정문 안 방명록에서 로그인 후 글을 남겨요.' : '캠퍼스로 돌아와 정문을 찾아가세요.'));
      guide.append(copy,el('span','',atCampus ? '지도 보기' : '실외 전용'));
      content.append(guide);
    }
    content.append(tools);
    if (menuModes) content.append(comparison());
    syncCounts();
  }
  function prepare(state) {
    const direct = integrated() && state === 'HOME' && !personal;
    root.classList.toggle('campus-launcher', direct);
    if (state === 'CLOSED') personal = false;
    if (state !== 'CLOSED') pendingPanel = null;
    home.textContent = integrated() && personal ? '인하폰으로' : '홈';
    root.querySelector('.smartphone-header button')?.setAttribute('aria-label', direct ? '캠퍼스로 돌아가기' : '뒤로');
    if (!direct) { explore?.clear(); journal?.clear(); }
    const reading = direct && !finder?.active && journal?.render();
    const exploring = direct && !reading && !finder?.active && explore?.render();
    if (finder?.prepare(direct,state,!exploring && !reading)) return true;
    if (exploring || reading) {
      root.querySelector('.smartphone-header button')?.setAttribute('aria-label', '뒤로');
    } else if (direct) renderLauncher();
    return direct;
  }
  function backToLauncher() {
    if (journal?.back() || finder?.back()) return true;
    if (explore?.back()) return true;
    if (!integrated() || !personal || shell.state !== 'HOME') return false;
    personal = false;
    redraw();
    return true;
  }
  return {
    prepare, syncCounts, reset, backToLauncher, studentCard:community.studentCard,
    composing: event => finder?.composing(event),
    goHome() { journal?.clear(); finder?.clear(); personal = false; explore?.clear(); },
    focusTarget() {
      if (!last || !root.classList.contains('campus-launcher')) return null;
      return content.querySelector('[data-campus-action="' + last + '"]');
    },
    destroy() {
      journal?.clear(); finder?.destroy(); explore?.destroy(); listeners.abort(); community.destroy();
      mode = 'classic'; apply();
      expand.remove(); menuModes?.remove(); activities.remove(); apps.remove(); controls.remove(); style.remove();
    }
  };
}
