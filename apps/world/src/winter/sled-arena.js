import * as pc from 'playcanvas';
import { both } from '../mounts/vehicle-shape.js';
import { createWinterStage, snowPine } from './arena.js';
import { COURSE, onIce } from './course.js';

const WHITE = '#fffcf6', INK = '#254567', GOLD = '#ffb22e', RED = '#ed4954';
const SMOOTH = { sides: 8, rows: 5 };
const JACKETS = ['#367de6', '#009787', '#9947b7', '#274e94', '#db4689', '#388649', '#b55e49'];

function stripe(s, x, y, z, width, length, tint) {
  const w = width / 2, l = length / 2;
  s.flat([[x - w, y, z - l], [x - w, y, z + l], [x + w, y, z + l], [x + w, y, z - l]], [0, 1, 0], tint);
}

function track(s) {
  const { halfWidth: w, finish } = COURSE;
  s.block([0, -.56, -finish / 2], [150, .44, finish + 160], '#a7cfe8');
  s.block([0, -.22, -finish / 2], [2 * w + 1, .44, finish + 26], '#e6f6ff');
  for (const [start, end] of COURSE.ice) {
    stripe(s, 0, .009, -(start + end) / 2, 2 * w, end - start, '#79d5ed');
    for (let i = 1; i < end - start; i += 2) {
      const x = (i * 2.6) % 7 - 3.5, z = -start - i;
      for (const d of [0, .31]) {
        s.flat([[x + d, .016, z], [x + d + 1, .016, z - .75], [x + d + .85, .016, z - .75], [x + d - .15, .016, z]],
          [0, 1, 0], '#b0f2ff');
      }
    }
  }
  both(side => {
    for (let i = -2; i < finish / 2 + 4; i++) {
      s.block([side * (w + .31), .14, -i * 2], [.53, .46, 2], i % 2 ? '#539ecb' : WHITE, .09);
      stripe(s, side * (w - .28), .021, -i * 2, .12, .78, onIce(i * 2) ? WHITE : '#92c8e5');
    }
  });
  stripe(s, 0, .013, 1, 2 * w, .19, INK);
  for (let i = 0; i < 20; i++) {
    for (let j = 0; j < 2; j++) {
      stripe(s, -w + (i + .5) * w / 10, .024, -finish + j * .5, w / 10, .5, (i + j) % 2 ? INK : WHITE);
    }
  }
  both(side => {
    const x = side * (w + .15);
    s.tube([[x, 0, -finish], [x, 3.42, -finish]], .102, RED);
    s.ball([x, 3.5, -finish], [.19, .19, .19], GOLD, SMOOTH);
  });
  for (let i = -7; i <= 7; i++) {
    const x = i * .68;
    s.flat([[x - .34, 3.25, -finish], [x, 2.7, -finish + .25], [x + .34, 3.25, -finish]], [0, .4, 1], i % 2 ? RED : GOLD);
  }
  s.tube([[-w - .15, 3.25, -finish], [w + .15, 3.25, -finish]], .045, INK);
}

function forest(s) {
  both(side => {
    for (let i = 0; i < 5; i++) {
      const z = i * 4 + side;
      snowPine(s, side * (i % 2 ? 7.25 : 8.4), z, i % 2 ? 1.3 : 1.7);
      snowPine(s, side * (10 + i % 3), z - 1.5, 1.9 + i % 3 * .34);
      snowPine(s, side * (15 + i % 2), z + .2, 2.4 + i % 3 * .45);
    }
  });
}

function gate(s, passed) {
  const flag = passed ? '#13a074' : '#ff713f', r = COURSE.gateRadius;
  stripe(s, 0, .035, 0, r * 2, .17, flag);
  both(side => {
    const x = side * r;
    s.tube([[x, 0, 0], [x, 1.97, 0]], .06, INK);
    s.tube([[x, .05, 0], [x, .59, 0]], [.16, .09], flag);
    s.ball([x, 1.97, 0], [.12, .12, .12], GOLD, SMOOTH);
    s.flat([[x, 1.88, 0], [x, 1.1, .24], [x + side * .87, 1.44, .1]], [0, .3, 1], flag);
    for (const z of [1.8, 2.8, 3.8]) {
      s.flat([[0, .03, z], [side * .67, .03, z + .44], [side * .67, .03, z + .65], [0, .03, z + .21]], [0, 1, 0], flag);
    }
  });
}

function sled(s, tint, mine) {
  s.ball([0, .055, .1], [.63, .044, 1], '#83b0d6', SMOOTH);
  both(side => {
    const x = side * .39;
    s.tube([[x, .13, .83], [x, .13, -.59], [x, .22, -.85], [x, .44, -.96]], .078, INK);
    s.tube([[x, .42, -.96], [x, .49, -.77]], .071, GOLD);
  });
  s.block([0, .23, .02], [1.03, .17, 1.5], mine ? GOLD : tint, .072);
  for (let i = -2; i <= 2; i++) s.block([0, .33, i * .28], [.93, .1, .23], '#b8734a', .03);
  s.ball([0, .67, .05], [.395, .36, .43], WHITE);
  s.tube([[0, .89, .02], [0, 1.05, .02]], .36, tint, 12);
  s.ball([0, 1.205, .045], [.36, .327, .36], WHITE);
  both(side => {
    s.ball([side * .377, .76, -.14], [.14, .13, .13], tint, SMOOTH);
    s.ball([side * .13, 1.28, .358], [.049, .058, .053], INK, SMOOTH);
  });
  s.tube([[0, 1.19, .38], [0, 1.27, .61]], [.065, .014], '#f37727');
  s.ball([0, 1.43, -.057], [.37, .205, .35], tint);
  s.ball([0, 1.63, -.08], [.115, .115, .115], mine ? GOLD : WHITE, SMOOTH);
  if (mine) s.tube([[0, 1.94, 0], [0, 2.3, 0]], [.02, .226], GOLD, 5);
}

function trail(s, ice) {
  both(side => {
    const x = side * .39;
    stripe(s, x, .06, .59, ice ? .055 : .094, .96, ice ? WHITE : '#add4ed');
    if (!ice) {
      for (let i = 0; i < 4; i++) {
        s.ball([x * (1.26 + .37 * i), .1 + i % 2 * .11, .35 + i * .12], [.077, .077, .042], WHITE, SMOOTH);
      }
    }
  });
}

// Perspective preserves a view of the next gate without requiring a separate
// minimap. Pull back on narrow screens to keep both edges in steering range.
function follow(stage, device, z) {
  const aspect = device.width / Math.max(1, device.height);
  const portrait = aspect < .83;
  const h = portrait ? Math.max(12, 8.72 / aspect) : 11;
  stage.camera.camera.fov = portrait ? 64 : 52;
  stage.camera.setLocalEulerAngles(portrait ? -47 : -35, 0, 0);
  stage.camera.setLocalPosition(0, h, h * (portrait ? .704 : .95) - z);
}

export function createSledArena({ app }) {
  const stage = createWinterStage({ app, name: 'WinterSled' });
  stage.camera.camera.projection = pc.PROJECTION_PERSPECTIVE;
  stage.camera.camera.farClip = 100;
  stage.add('SledTrack', 'track', track);
  for (let i = 0; i < COURSE.finish + 60; i += 20) {
    stage.add('Forest' + i, 'forest', forest).setLocalPosition(0, 0, -i - 8);
  }
  const gates = COURSE.gates.map(({ x, z }, i) => [false, true].map(passed => {
    const model = stage.add('Gate' + i + (passed ? 'Passed' : ''), 'gate' + passed, s => gate(s, passed));
    model.setLocalPosition(x, 0, -z);
    return model;
  }));
  const riders = new Map();
  let ended = false;

  function update(match, dt, sid) {
    if (ended) return;
    const blend = match.phase === 'playing' ? 1 - Math.exp(-21 * dt) : 1;
    let leader, me;
    for (const p of match.players) {
      const mine = p.sid === sid;
      if (mine) me = p;
      if (!p.offlineUntil && (!leader || p.z > leader.z)) leader = p;
      let rider = riders.get(p.sid);
      const fresh = !rider || rider.mine !== mine;
      if (fresh) {
        rider?.body.destroy();
        rider?.spray.destroy();
        const tint = mine ? RED : JACKETS[riders.size % JACKETS.length];
        rider = { mine, body: stage.add('sled-' + p.sid, tint, s => sled(s, tint, mine)) };
        riders.set(p.sid, rider);
      }
      const { body } = rider, prev = body.getLocalPosition();
      const t = fresh || Math.abs(prev.z + p.z) > 5 ? 1 : blend;
      const x = prev.x + (p.x - prev.x) * t, z = -prev.z + (p.z + prev.z) * t;
      const ice = onIce(z), vx = p.vx || 0, vz = p.vz || 0;
      const yaw = Math.atan2(-vx, Math.max(4, vz)) * 180 / Math.PI;
      body.setLocalPosition(x, 0, -z);
      body.setLocalEulerAngles(0, yaw * (ice ? .55 : 1), -vx * .78);
      if (rider.ice !== ice) {
        rider.spray?.destroy();
        rider.spray = stage.add('trail-' + p.sid, 'spray' + ice, s => trail(s, ice));
        rider.ice = ice;
      }
      rider.spray.enabled = vz > 1 && !p.offlineUntil && p.finishMs == null;
      rider.spray.setLocalPosition(x, 0, -z);
      rider.spray.setLocalEulerAngles(0, yaw, 0);
      rider.spray.setLocalScale(1, 1, Math.min(3.6, 1 + Math.abs(vz) * .18));
      rider.seen = true;
    }
    for (const [id, rider] of riders) {
      if (rider.seen) rider.seen = false;
      else { rider.body.destroy(); rider.spray.destroy(); riders.delete(id); }
    }
    const target = me ?? leader;
    const z = target ? -riders.get(target.sid).body.getLocalPosition().z : 0;
    follow(stage, app.graphicsDevice, z);
    gates.forEach(([open, passed], i) => {
      passed.enabled = (target?.checkpoint ?? 0) > i;
      open.enabled = !passed.enabled;
    });
  }
  return { update, destroy() { ended = true; riders.clear(); stage.destroy(); } };
}
