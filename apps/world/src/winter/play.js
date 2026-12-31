import { winterAdmissionClosed, winterPlayEnded } from '../ui/world-channels.js';
import { yawFromQuaternion } from '../online/pose-source.js';
import { CRYSTALS, crystalGuide, drawAlbum, festivalMenu, festivalNow } from './festival.js';
import { createFestivalModels } from './festival-models.js';
import { createPractice, practiceMenu } from './practice.js';
import { enterMatch, matchMenu } from './matches.js';
import { craftingMenu } from './crafting.js';
import { createSnowModels } from './snow-models.js';
import { bindCampusPlay } from './campus-play.js';

export function bindWinterPlay({ app, root, online, player, controller, inputFocus, doc, outside, available, orbit, conflict = () => '', getCameraYaw = () => 0 }) {
  if (!online?.switchChannel) return;
  let view, models, festivalModels, session, open = false, menuKey = '';
  let soloMenu, tab = 'craft', matchView, practice, lastTick, joining = false;
  let together = false, lastDenial, campus;
  function leave() {
    if (joining || (matchView && !practice && !matchView.watching)) online.transport?.sendWinter?.(session, { op: 'leave' });
    matchView?.destroy();
    matchView = practice = soloMenu = null;
    joining = false;
  }
  function button(label, action) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', action);
    return b;
  }
  function mount() {
    const css = doc.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('./play.css?v=8', import.meta.url).href;
    doc.head.append(css);
    const hud = doc.createElement('section');
    hud.id = 'winter-play';
    hud.setAttribute('aria-label', '겨울 놀이터');
    const toggle = button('❄ 눈놀이', () => { campus?.resetInput(); open = !open; });
    toggle.setAttribute('aria-controls', 'winter-panel');
    const panel = doc.createElement('div');
    panel.id = 'winter-panel';
    const tabs = doc.createElement('div');
    tabs.className = 'winter-tabs';
    for (const [key, label] of [['craft', '눈사람'], ['match', '눈싸움'], ['sled', '썰매'], ['festival', '축제']]) {
      const b = button(label, () => { tab = key; soloMenu = null; together = false; });
      b.dataset.tab = key;
      tabs.append(b);
    }
    const hint = doc.createElement('div');
    hint.setAttribute('role', 'status');
    const actions = doc.createElement('div');
    actions.className = 'winter-actions';
    const album = doc.createElement('div');
    album.className = 'winter-album';
    album.setAttribute('aria-label', '이 구역의 눈결정 도감');
    panel.append(tabs, hint, album, actions);
    const guide = button('', () => {
      if (!guide.hidden && session && session === online.transport?.winter && controller.grounded &&
          available() && outside() && !controller.mounted && !matchView && guide.dataset.id) {
        online.transport.sendWinter(session, { op: 'collect', id: guide.dataset.id });
      }
    });
    guide.className = 'winter-guide';
    guide.hidden = true;
    const strip = doc.createElement('div');
    strip.append(guide);
    hud.append(panel, strip, toggle);
    for (const event of ['pointerdown', 'touchstart', 'click', 'wheel']) {
      hud.addEventListener(event, e => e.stopPropagation());
    }
    doc.body.append(hud);
    if (orbit) campus = bindCampusPlay({ doc, online, app, root, orbit, controller, player, outside,
      available, conflict, menuOpen: () => open, closeMenu() { open = false; },
      busy: () => joining || !!matchView });
    return { hud, toggle, panel, tabs, hint, album, actions, guide, css };
  }

  function clear() {
    leave();
    tab = 'craft';
    together = false;
    lastDenial = null;
    models?.destroy();
    models = null;
    festivalModels?.destroy();
    festivalModels = null;
    open = false;
    menuKey = '';
    session = null;
    if (view) view.hud.hidden = true;
  }

  function update(dt) {
    if (online.channel !== 'winter' || !outside() || winterPlayEnded(doc)) {
      if (view && (session || !view.hud.hidden || controller.onSled)) {
        campus?.clear();
        clear();
      }
      return;
    }
    const transport = online.transport;
    const next = transport?.winter ?? null;
    if (session !== next) {
      // Keep the tab opened during the first handshake. Only a previous
      // session can own a match or actions that need to be torn down.
      if (session) clear();
      session = next;
    }
    const pos = player.getLocalPosition();
    const local = { x: pos.x, y: pos.y, z: pos.z, yaw: yawFromQuaternion(player.getLocalRotation()), sid: session?.sid };
    const scene = session?.scene;
    const now = Date.now();
    const objects = scene ? scene.objects.filter(o => o.expiresAt > scene.now + (now - session.received)) : [];
    if (objects.length && !models) models = createSnowModels({ app, root });
    models?.update(objects, dt, local);

    const festival = festivalNow(session, now);
    if (festival.giant && !festivalModels) festivalModels = createFestivalModels({ app, root });
    festivalModels?.update(festival.giant, festival.crystals, dt);

    view ??= mount();
    campus?.update(session, local, now);
    const denial = session?.denial;
    if (joining && denial?.join && denial !== lastDenial) joining = false;
    const error = denial && now - denial.at < 2200 ? denial.text : '';
    const startView = (watching, solo) => {
      campus?.stopFight();
      const target = session;
      if (solo) {
        practice = createPractice(solo, session.sid, online.userId);
        lastTick = doc.defaultView.performance.now();
      }
      view.hud.hidden = true;
      matchView = enterMatch({ app, doc, controller, inputFocus, mode: practice ? practice.tick(0).mode : session.match.mode, sid: session.sid, watching, exit: leave,
        together() {
          if (!practice || target !== online.transport?.winter) return;
          leave();
          tab = solo === 'ride' ? 'sled' : 'match';
          together = open = true;
        },
        send: practice?.send ?? (input => transport.sendWinter(target, input)) });
    };
    if (joining && session?.match?.players?.some(p => p.sid === session.sid)) {
      joining = false;
      if (available() && !controller.mounted) startView(false);
      else transport.sendWinter(session, { op: 'leave' });
    }
    if (matchView) {
      if (practice) {
        const tick = doc.defaultView.performance.now();
        const state = practice.tick(tick - lastTick);
        lastTick = tick;
        return matchView.update(state, dt, '', 0);
      }
      matchView.update(session.match, dt, error, now - session.matchReceived);
      return;
    }
    const blocked = conflict() || (controller.mounted && !controller.onSled ? '다른 탈것에서 먼저 내려 주세요.' : '');
    const show = available() || (blocked && inputFocus.can("WORLD_ACTION"));
    view.hud.hidden = !show;
    if (!show) return;
    view.panel.hidden = !open;
    view.toggle.setAttribute('aria-expanded', String(open));
    const exploring = tab === 'festival' && festival.giant && session?.album && session.album.kinds.length < 6;
    const yaw = exploring ? getCameraYaw() : 0;
    view.guide.parentElement.hidden = view.guide.hidden = open || !exploring;
    if (!open) {
      if (exploring) {
        const { hint, c, close } = crystalGuide(festival, session.album, local, yaw);
        const label = error || hint;
        if (view.guide.textContent !== label) view.guide.textContent = label;
        view.guide.disabled = !close || !controller.grounded;
        view.guide.dataset.id = close ? c.id : '';
      }
      return;
    }
    const book = tab === 'album';
    for (const b of view.tabs.children) b.setAttribute('aria-pressed',
      String(b.dataset.tab === (book ? 'festival' : tab)));
    view.album.hidden = !book;
    if (book) drawAlbum(doc, view.album, session?.album);
    const waiting = online.isGuest ? '로그인하면 눈놀이에 참여할 수 있어요.' :
      blocked || (!scene ? '겨울 채널 연결을 기다리고 있어요.' :
      !controller.grounded ? '땅에 내려오면 눈을 뭉칠 수 있어요.' : '');
    const held = objects.some(o => o.holder === session?.sid);
    let menu;
    const closed = winterAdmissionClosed(doc);
    if (waiting) menu = { hint: waiting, actions: [] };
    else if (joining) menu = { hint: '참여 요청 중…', actions: [['대기 취소', { op: 'leave' }]] };
    else if (controller.onSled) menu = { hint: '이동으로 밀고 방향 전환 · 제동은 길게 눌러요.\n눈을 던지거나 만들려면 내려 주세요.', actions: [] };
    else if (book || tab === 'festival') menu = festivalMenu(festival, session.album, held, book, local, yaw);
    else if (tab === 'match' || tab === 'sled') {
      menu = matchMenu(session.match, held, tab);
      if (closed) {
        menu.actions = menu.actions.filter(([, input]) => input.op === 'watch');
        menu.hint = '신규 참여가 마감됐어요. 진행 중인 경기는 종료 시각까지 계속돼요.';
      } else if (together) {
        menu.actions.push(['축제 기부', { op: 'festival' }], ['돌아가기', { op: 'back' }]);
      } else if (!held) {
        const solo = soloMenu ??= practiceMenu(tab, online.userId);
        menu.actions.unshift(...solo.actions);
        menu.hint = solo.hint + '\n' + menu.hint;
      }
    }
    else {
      menu = craftingMenu(objects, local, session.album?.claimed, session.album?.starlight);
      if (!closed && !held && menu.actions.length === 1) {
        menu.actions.push(...practiceMenu('sled').actions, ...practiceMenu('match').actions);
      }
    }
    if (campus && !waiting && !joining && !held && (!book && tab !== 'festival' || controller.onSled)) {
      const quick = campus.actions();
      if (quick.length) {
        // Keep the existing arena shortcuts, distinguishing them from boarding here.
        for (const action of menu.actions) {
          if (action[1].mode === 'ride') action[0] = '썰매 경주 연습';
          if (action[1].op === 'pack') action[0] = '눈사람용 눈 뭉치기';
        }
        menu.actions.unshift(...quick);
        if (!controller.onSled) {
          menu.hint = tab === 'craft' ? (menu.actions.some(([, input]) => input.op === 'take') ?
            menu.hint : '캠퍼스에서 바로 놀아요 · 눈싸움은 참여한 사람끼리만!') :
            tab === 'match' ? '캠퍼스에서는 눈을 눌러 뭉치고 끌어 조준해요.\n아래는 연습과 정식 경기예요.' :
              '캠퍼스에서는 이동으로 밀고 제동으로 멈춰요.\n아래는 연습과 정식 경기예요.';
        }
      } else if (!closed && scene.campus !== 1) menu.hint = '이 서버는 캠퍼스 눈놀이를 지원하지 않아요.';
    }
    const { hint, actions } = menu;
    const text = error || hint;
    if (view.hint.textContent !== text) view.hint.textContent = text;
    const key = JSON.stringify(actions);
    if (menuKey === key) return;
    menuKey = key;
    const target = session;
    view.actions.replaceChildren(...actions.map(([label, input, selected, crystal]) => {
      const b = button(label, () => {
        if (matchView || !open || !outside() || !available() ||
            target !== online.transport?.winter || key !== menuKey) return;
        if (input.op.startsWith('campus-')) return campus.act(input);
        if (controller.mounted || !controller.grounded) return;
        if (input.op === 'album' || input.op === 'festival') {
          together = false;
          tab = input.op;
          return;
        }
        if (input.op === 'back') {
          together = false;
          return;
        }
        if (input.op === 'leave') return leave();
        if (joining || (winterAdmissionClosed(doc) && (input.op === 'join' || input.op === 'practice'))) return;
        if (input.op === 'practice') {
          tab = input.mode === 'ride' ? 'sled' : 'match';
          startView(false, input.mode);
          return;
        }
        if (input.op === 'watch') {
          return startView(true);
        }
        if (input.op === 'join') {
          campus?.stopFight();
          lastDenial = target.denial;
          joining = transport.sendWinter(target, input);
          return;
        }
        transport.sendWinter(target, input);
      });
      b.dataset.op = input.op;
      if (crystal != null) {
        b.dataset.kind = String(crystal);
        b.style.setProperty('--crystal-color', CRYSTALS[crystal].color);
      }
      if (input.mode) b.dataset.mode = input.mode;
      if (input.style) {
        b.dataset.style = input.style;
        b.setAttribute('aria-pressed', String(selected));
      }
      return b;
    }));
  }
  app.on('update', update);
  app.once('destroy', () => {
    app.off('update', update);
    clear();
    campus?.destroy();
    view?.hud.remove();
    view?.css.remove();
  });
}
