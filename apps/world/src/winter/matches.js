import { winterAdmissionClosed } from '../ui/world-channels.js';
import { INPUT_FOCUS_POLICY } from '../input/input-focus-manager.js';
import { COURSE, onIce } from './course.js';
import { createSledArena } from './sled-arena.js';
import { createArena } from './arena.js';

const OWNER = 'winter-match';
const modes = { solo: '개인전', team: '팀전', sled: '썰매 경주' };
const padPolicy = { ...INPUT_FOCUS_POLICY.BLOCKING_UI, movement: true, priority: 55 };
const live = match => match && match.phase !== 'idle';

export function matchMenu(match, holding, tab = 'match') {
  if (holding) return { hint: '눈덩이를 내려놓은 뒤 경기에 참여하세요.', actions: [] };
  const invite = mode => [modes[mode] + ' 참가 동의', { op: 'join', mode }];
  if (!live(match) && tab === 'sled') return {
    hint: '2인 이상 · 좌우로 깃발 사이를 지나세요. 앞은 가속, 뒤는 제동이에요.',
    actions: [invite('sled')]
  };
  if (!live(match)) return {
    hint: '눈싸움 · 2인 이상, 60초 동안 먼저 5점! 경기장 안에서만 맞아요.',
    actions: ['solo', 'team'].map(invite)
  };
  if ((match.mode === 'sled') !== (tab === 'sled')) return {
    hint: modes[match.mode] + ' 진행 중 · 다른 경기가 끝나면 참여할 수 있어요.', actions: []
  };
  const actions = [['관전', { op: 'watch' }]];
  if (match.phase === 'waiting') actions.unshift(invite(match.mode));
  else if (match.phase !== 'result' && match.players.some(p => p.offlineUntil > match.now)) {
    actions.push(['다시 참가 동의', { op: 'join', mode: match.mode }]);
  }
  return { hint: match.result || (modes[match.mode] + ' · ' + match.players.length + '명 · ' +
    (match.phase === 'waiting' ? '참가자 모집 중' : '경기 중')), actions };
}

export function readDirection({ keys, touchVector }) {
  const held = (key, arrow) => Number(keys.has(key) || keys.has(arrow));
  const x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + touchVector.x;
  const z = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') - touchVector.y;
  const norm = Math.max(1, Math.hypot(x, z));
  return { x: x / norm, z: z / norm };
}

export function raceHint(player) {
  if (!player) return '';
  if (player.finishMs != null) return player.rank + '위 · ' + (player.finishMs / 1000).toFixed(2) + '초';
  const next = COURSE.gates[player.checkpoint];
  const dx = next ? next.x - player.x : 0;
  const surface = onIce(player.z) ? '빙판 · 미리 꺾어요' : '눈길';
  const direction = !next ? '결승까지 직진' : Math.abs(dx) <= COURSE.gateRadius ? '↑ 직진' :
    dx < 0 ? '← 왼쪽 깃발로' : '오른쪽 깃발로 →';
  return surface + ' · ' + direction;
}

// A quick tap just after dragging the joystick can deliver touchend without
// a click. Keep native click for keyboards and mice, and exit exactly once.
export function bindMatchExit(button, exit) {
  let done = false;
  const leave = () => {
    if (done || !button.isConnected) return;
    done = true;
    exit();
  };
  button.addEventListener('click', leave);
  button.addEventListener('touchend', event => {
    const { left, right, top, bottom } = button.getBoundingClientRect();
    for (const touch of event.changedTouches) {
      const { clientX: x, clientY: y } = touch;
      if (touch.target !== button || x < left || x > right || y < top || y > bottom) continue;
      event.preventDefault();
      leave();
      return;
    }
  }, { passive: false });
}

// The existing controller still reads WASD and the configured touch pad. Lock
// its avatar in place only for the person who chose to enter the arena.
export function enterMatch({ app, doc, controller, inputFocus, send, sid, watching, exit, together, mode }) {
  const race = mode === 'sled';
  const arena = race ? createSledArena({ app }) : createArena({ app });
  controller.setGroundMovementLock(OWNER, true);
  controller.setTransportLock(OWNER, true);
  const token = inputFocus.claim(OWNER, padPolicy);
  const win = doc.defaultView;
  const hud = doc.createElement('section');
  hud.id = 'winter-match';
  function element(tag, name, parent, label, callback) {
    const el = doc.createElement(tag);
    el.className = 'match-' + name;
    if (label) el.textContent = label;
    if (tag === 'button') {
      el.type = 'button';
      el.dataset.op = name;
      if (callback) el.addEventListener('click', callback);
    }
    parent.append(el);
    return el;
  }
  let lastMove = -Infinity, moving = false;
  const bar = element('div', 'header', hud);
  const title = element('strong', 'title', bar);
  const back = element('button', 'leave', bar, '나가기');
  bindMatchExit(back, exit);
  const scores = element('div', 'scores', hud);
  const footer = element('div', 'footer', hud);
  const status = element('div', 'status', footer);
  status.setAttribute('role', 'status');
  const start = element('button', 'start', footer, '경기 시작', () => {
    if (hud.isConnected && !winterAdmissionClosed(doc)) send({ op: 'start' });
  });
  const playTogether = element('button', 'together', footer, '함께 놀기', () => {
    if (hud.isConnected && !playTogether.hidden && !winterAdmissionClosed(doc)) together();
  });
  playTogether.hidden = true;
  const fire = element('button', 'throw', hud, '던지기', () => send({ op: 'throw' }));
  start.hidden = fire.hidden = true;
  const keydown = event => {
    if (event.code !== 'Space' && event.code !== 'Escape') return;
    event.stopImmediatePropagation();
    event.preventDefault();
    if (event.repeat) return;
    if (event.code === 'Escape') exit();
    else if (!fire.hidden && !fire.disabled) fire.click();
  };
  win.addEventListener('keydown', keydown, true);
  doc.body.append(hud);
  doc.body.dataset.winterMatch = watching ? 'watch' : 'play';
  const write = (node, value) => { if (node.textContent !== value) node.textContent = value; };

  function update(match, dt, denial, elapsed) {
    if (!live(match) || (match.mode === 'sled') !== race) return exit();
    const { phase, mode, players, now, until } = match;
    const me = players.find(p => p.sid === sid);
    if (!watching && !me && phase !== 'result') return exit();
    const active = !watching && phase === 'playing' && me;
    const remaining = Math.max(0, Math.ceil((until - now - elapsed) / 1000));
    const ready = players.filter(p => !p.offlineUntil).length;
    const step = { waiting: '대기실', countdown: '곧 시작', playing: '남은 시간', result: '경기 결과' }[phase];
    const teams = mode === 'team' ? ' · 빨강 ' + match.teamScores.red + ' / 파랑 ' + match.teamScores.blue : '';
    const clock = match.practice && phase === 'result' ? '결과' :
      match.practice && race && active ? ((now - match.startedAt) / 1000).toFixed(1) + '초' :
        step + ' ' + remaining + '초';
    write(title, (match.practice || modes[mode]) + ' · ' + clock + teams);
    if (race && match.practice && me.finishMs != null) {
      write(scores, '★ 관문 ' + me.checkpoint + '/' + COURSE.gates.length + ' 통과');
    } else if (race) {
      write(scores, players.map(p => (p.sid === sid ? '★ ' : '') + p.name + ' ' +
        (p.finishMs != null ? p.rank + '위 ' + (p.finishMs / 1000).toFixed(2) + '초' :
          p.checkpoint + '/' + COURSE.gates.length + ' 관문')).join('   ·   '));
    } else write(scores, players.map(p => (p.sid === sid ? '★ ' : '') +
      (p.team === 'red' ? '🔴 ' : p.team === 'blue' ? '🔵 ' : '') + p.name + ' ' + p.score).join('   ·   '));
    const hint = phase === 'waiting' ? '2명부터 시작 · 현재 ' + ready + '명' :
      phase === 'countdown' ? '준비! ' + remaining :
      watching ? '관전 중' : race ? raceHint(me) : me?.hitUntil > now ? '피격 · 잠시 보호 중' : '이동 · 가까운 상대 자동 조준';
    write(status, denial || match.result || hint);
    const replay = match.practice && phase === 'result';
    const closed = winterAdmissionClosed(doc);
    playTogether.hidden = !replay || closed;
    write(back, replay ? '돌아가기' : phase === 'waiting' && !watching ? '대기 취소' : '나가기');
    start.hidden = closed || (!replay && (watching || phase !== 'waiting'));
    start.disabled = !replay && (ready < 2 || ready !== players.length);
    write(start, replay ? '다시 하기' : '경기 시작');
    fire.hidden = !active || race;
    fire.disabled = !active || me.throwAt > now;
    if (active && me.finishMs == null) {
      const t = win.performance.now();
      const dir = readDirection(controller);
      const steering = Math.hypot(dir.x, dir.z) > .03;
      if ((match.practice || t - lastMove >= 170) && (steering || moving)) {
        send({ op: 'move', ...dir });
        lastMove = t;
        moving = steering;
      }
    }
    arena.update(match, dt, sid);
  }

  function destroy() {
    win.removeEventListener('keydown', keydown, true);
    delete doc.body.dataset.winterMatch;
    hud.remove();
    arena.destroy();
    controller.setGroundMovementLock(OWNER, false);
    controller.setTransportLock(OWNER, false);
    // A key or finger still held when the result closes must not walk the
    // campus character out of this zone.
    controller.setInputEnabled(false);
    inputFocus.release(token);
    controller.setInputEnabled(inputFocus.can('MOVE'));
  }
  return { update, destroy, watching };
}
