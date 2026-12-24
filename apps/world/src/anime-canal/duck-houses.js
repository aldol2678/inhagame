import * as pc from 'playcanvas';
import { distanceToInkyungPondShore, INKYUNG_DUCK_ROSTER, isInsideInkyungPond, MECHANICAL_DUCK_ID } from '../ambient-ducks-state.js';
import { PlantMesh } from './plant-mesh.js';
import { DUCK_HOUSES, POND_WATER_Y } from './pond-frame.js';
import { createCulledDraw, instanceRows } from './trees.js';

// Three rafts for the ducks of 인경호. They are only drawn: nothing in the game
// knows them. So that no boat or duck ever goes through one, whatever swims near
// pushes them aside, and they drift back slowly.

const BOAT = 1.75, DUCK = .95;                     // how close a boat or a duck may come
const SWIMMERS = new Map([['Rider_DuckBoat', BOAT], ['Parked_DuckBoat', BOAT], [MECHANICAL_DUCK_ID, DUCK], ...INKYUNG_DUCK_ROSTER.map(({ id }) => [id, DUCK])]);
const SEEN = 95, WANDER = 3.4, SHORE = 1, SEARCH = 1;    // campus units, and seconds between two searches

const WOOD = ['#c4b596', '#b5a486'], SIDE = '#77695a', WHITE = '#efeadd', ROOF = '#d3d8d6', DOOR = '#4d463d';

function deck(mesh, boards) {
  mesh.slab([-.60, .60], [-.06, .045], [-.29, .29], SIDE);
  for (let i = 0; i < 5; i++) mesh.slab([-.63, .63], [.03, .07], [-.32 + i * .128, -.32 + i * .128 + .118], boards[i % 2]);
}

/** Two small huts and an arch between them. */
export function roofedRaft() {
  const mesh = new PlantMesh();
  deck(mesh, WOOD);
  for (const x of [-.40, .40]) {
    const [x0, x1, z0, z1, wall, ridge] = [x - .15, x + .15, -.17, .17, .29, .43];
    mesh.slab([x0, x1], [.07, wall], [z0, z1], WHITE);
    for (const [z, side] of [[z0, -1], [z1, 1]]) {
      mesh.plane([[x0, wall, z], [x1, wall, z], [x, ridge, z]], [0, 0, side], { color: WHITE });
      mesh.plane([[x - .06, .07, z + side * .004], [x + .06, .07, z + side * .004], [x + .06, .24, z + side * .004], [x - .06, .24, z + side * .004]], [0, 0, side], { color: DOOR });
    }
    for (const side of [-1, 1]) mesh.plane([[x, ridge + .03, z0 - .04], [x, ridge + .03, z1 + .04], [x + side * .20, wall - .015, z1 + .04], [x + side * .20, wall - .015, z0 - .04]], [side, 1, 0], { color: ROOF });
  }
  for (const x of [-.17, .17]) mesh.slab([x - .016, x + .016], [.07, .31], [-.016, .016], WHITE);
  for (const side of [-1, 1]) mesh.plane([[0, .44, 0], [0, .405, 0], [side * .20, .285, 0], [side * .20, .32, 0]], [0, 0, 1], { color: WHITE });
  mesh.slab([-.25, .25], [.16, .185], [-.012, .012], WHITE);
  return mesh;
}

/** A bare raft with a low rim. */
export function flatRaft() {
  const mesh = new PlantMesh(), rim = '#a08670';
  deck(mesh, ['#c9a88c', '#ba987d']);
  for (const z of [-.32, .29]) mesh.slab([-.63, .63], [.07, .115], [z, z + .03], rim);
  for (const x of [-.63, .60]) mesh.slab([x, x + .03], [.07, .115], [-.29, .29], rim);
  return mesh;
}

const SLIP = .8, afloat = place => isInsideInkyungPond(place) && distanceToInkyungPondShore(place) > SHORE;   // radians off the straight way out

/** One step for one raft: back towards its place, and round `swimmers` ({ x, z, reach }) on the side nearer to it. */
export function drift(raft, home, swimmers, dt) {
  const back = 1 - Math.exp(-dt * .3), fromHome = place => Math.hypot(place.x - home.x, place.z - home.z);
  let next = { x: raft.x + (home.x - raft.x) * back, z: raft.z + (home.z - raft.z) * back, side: raft.side ?? 1 };
  for (const { x, z, reach } of swimmers) {
    const dx = next.x - x, dz = next.z - z, d = Math.hypot(dx, dz);
    if (d >= reach) continue;
    const out = d < 1e-3 ? 0 : Math.atan2(dz, dx), push = (reach - d) * Math.min(1, dt * 12), ways = [next.side, -next.side].map(side => ({
      x: next.x + Math.cos(out + SLIP * side) * push, z: next.z + Math.sin(out + SLIP * side) * push, side
    }));
    const cost = way => fromHome(way) + (afloat(way) ? 0 : 9) + (way.side === next.side ? 0 : .02);
    next = cost(ways[1]) < cost(ways[0]) ? ways[1] : ways[0];
  }
  const away = fromHome(next);
  if (away > WANDER) next = { x: home.x + (next.x - home.x) * WANDER / away, z: home.z + (next.z - home.z) * WANDER / away, side: next.side };
  return afloat(next) ? next : { ...raft };
}

export function createDuckHouses({ app, material, groundAt = () => 0 }) {
  const device = app.graphicsDevice, root = new pc.Entity('AnimeCanalDuckHouses');
  app.root.addChild(root);
  root.enabled = false;
  const places = DUCK_HOUSES.map((_, i) => device.scope.resolve(`uAcFloat${i}`));
  const rafts = DUCK_HOUSES.map(({ x, z }) => ({ x, z })), row = i => {
    const { yaw } = DUCK_HOUSES[i], { x, z } = rafts[i];
    return instanceRows([{ x, y: POND_WATER_Y + Math.sin(time * 1.1 + i * 2) * .010, z, yaw: yaw + Math.sin(time * .23 + i) * .06, extra: [1, 0, 0, groundAt(x, z)] }]);
  };
  let time = 0, wait = 0, swimmers = [], shown = false;
  const rows = new Float32Array(DUCK_HOUSES.length * 16), built = [true, false].map(roofed => {
    const mesh = (roofed ? roofedRaft() : flatRaft()).build(device), own = DUCK_HOUSES.flatMap((house, i) => house.roofed === roofed ? [i] : []);
    return { mesh, own, draw: createCulledDraw({ device, root, name: `anime_canal_raft_${roofed ? 'house' : 'flat'}`, mesh, material, rows }) };
  });
  const show = near => { for (const { draw, own } of built) draw.show(near ? own : []); shown = near; };
  const publish = () => rafts.forEach(({ x, z }, i) => { rows.set(row(i), i * 16); places[i].setValue([x, z, 0, 0]); });
  publish();
  return {
    rafts,
    follow({ eye }, dt = 0) {
      const near = Math.hypot(eye.x - DUCK_HOUSES[1].x, -eye.z - DUCK_HOUSES[1].z) < SEEN;
      if (!near) { if (shown) show(false); return; }
      time = (time + dt) % 3600;
      if ((wait -= dt) <= 0) { wait = SEARCH; swimmers = app.root.find(node => SWIMMERS.has(node.name)); }
      const close = swimmers.filter(node => node.enabled).map(node => { const p = node.getPosition(); return { x: p.x, z: -p.z, reach: SWIMMERS.get(node.name) }; });
      rafts.forEach((raft, i) => Object.assign(raft, drift(raft, DUCK_HOUSES[i], close, dt)));
      publish();
      show(true);
    },
    setActive(active) { root.enabled = active; if (!active) { swimmers = []; wait = 0; } },
    destroy() { for (const { draw, mesh } of built) { draw.destroy(); mesh.destroy(); } root.destroy(); }
  };
}
