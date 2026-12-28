import { advanceRace, arrangeRace } from './sled-race.js';
import { advanceFight, arrangeFight, fightResult, throwSnowball } from './snowball-fight.js';

const names = { ride: '1인 자유 썰매', bot: 'AI 눈싸움', target: '표적 연습' };
const seconds = ms => (ms / 1000).toFixed(3) + '초';
const recordKey = user => 'winter.sled.v1.' + user;

export function bestRide(user, storage) {
  if (!user) return null;
  try {
    const n = Number((storage ?? globalThis.localStorage).getItem(recordKey(user)));
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  } catch { return null; }
}

export function practiceMenu(tab, user) {
  const sled = tab === 'sled';
  const best = sled && bestRide(user);
  return {
    hint: sled ? (best ? '이 브라우저 최고 ' + seconds(best) : '혼자 시간 제한 없이 완주해 보세요.') :
      '혼자서도 가능 · 표적은 반격하지 않아요.',
    actions: (sled ? ['ride'] : ['bot', 'target']).map(mode => [names[mode], { op: 'practice', mode }])
  };
}

function finishRide(user, storage, ms) {
  const best = bestRide(user, storage);
  const result = '완주 ' + seconds(ms);
  if (best && best <= ms) return result + ' · 최고 ' + seconds(best);
  if (user) {
    try {
      (storage ?? globalThis.localStorage).setItem(recordKey(user), String(ms));
      return result + ' · 개인 최고!';
    } catch { /* Disabled storage must not prevent a replay. */ }
  }
  return result + ' · 저장 안 됨';
}

// Deliberately disconnected from the room. The client can never publish a
// practice score, join a public lobby, or consume a festival reward here.
export function createPractice(mode, sid, user, storage) {
  if (!Object.hasOwn(names, mode)) throw new Error('Unknown practice mode');
  const race = mode === 'ride';
  let state, me, rival, shot = 0, turn, fire, direction;
  const player = (id, name) => ({ sid: id, name, throwAt: 0, hitUntil: 0, score: 0 });
  function reset() {
    me = player(sid, '나');
    rival = player(sid + '-practice', mode === 'bot' ? '눈송이 AI' : '표적');
    state = {
      mode: race ? 'sled' : 'solo', practice: names[mode], phase: 'countdown',
      now: 0, until: 2000, startedAt: 2000, players: race ? [me] : [me, rival],
      shots: [], teamScores: {}, randomId: () => ++shot
    };
    (race ? arrangeRace : arrangeFight)(state);
    turn = state.startedAt + 650;
    fire = state.startedAt + 1400;
    direction = 1;
  }
  reset();

  function decide(t) {
    // Alternate short strafes and exposed pauses. Aim only on launch, just
    // like the player. Lateral movement can dodge the incoming snowball.
    if (t >= turn) {
      if (Math.abs(rival.z) > 2.5) direction = -Math.sign(rival.z);
      const chase = Math.max(-.55, Math.min(.55, (me.x + 4 - rival.x) * .24));
      rival.input = { x: chase, z: direction * .78, until: t + 770 };
      direction *= -1;
      turn = t + 1780;
    }
    if (t >= fire) {
      throwSnowball(state, rival, t);
      fire = t + 1860;
    }
  }
  function send(input) {
    if (state.phase === 'result' && input.op === 'start') return reset();
    if (state.phase !== 'playing') return;
    if (input.op === 'move') me.input = { x: input.x, z: input.z, until: state.now + 400 };
    if (input.op === 'throw' && !race) throwSnowball(state, me, state.now);
  }
  function tick(deltaMs) {
    if (state.phase === 'result') return state;
    const next = state.now + Math.max(0, deltaMs);
    if (state.phase === 'countdown') {
      state.now = Math.min(next, state.startedAt);
      if (next < state.startedAt) return state;
      state.phase = 'playing';
      state.until = race ? Infinity : state.startedAt + (mode === 'target' ? 30000 : 60000);
    }
    const end = Math.min(next, state.until);
    let done = false;
    // A suspended tab must not cause unbounded simulation work. On a long
    // pause the sled's input expires and it stops at the next missed gate.
    if (race) {
      done = advanceRace(state, state.now, Math.min(end, state.now + 30000));
      state.now = end;
    } else {
      while (state.now < end && !done) {
        if (mode === 'bot') decide(state.now);
        const to = Math.min(state.now + 20, end);
        done = advanceFight(state, state.now, to);
        state.now = to;
      }
    }
    if (done || state.now >= state.until) {
      state.phase = 'result';
      state.result = race ? finishRide(user, storage, me.finishMs) :
        mode === 'target' ? '명중 ' + me.score + '/5 · ' + seconds(Math.round(state.now - state.startedAt)) :
          fightResult(state);
    }
    return state;
  }
  return { tick, send };
}
