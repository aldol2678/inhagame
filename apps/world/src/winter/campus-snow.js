import { createWinterShapes, snowball } from './snow-models.js';
import { VehicleShape } from '../mounts/vehicle-shape.js';
import { FLIGHT_MS, handPosition, snowPosition } from './campus-ballistics.js';

// Start at the hand immediately. Leave one relay sweep (40 ms) plus a small
// jitter allowance for the impact packet before drawing beyond a thin wall.
const LIMIT = 16, PUFF_MS = 540, BUFFER_MS = 60;
function spray() {
  // One painted mesh for the whole puff, including the rim of ice crystals.
  const shape = new VehicleShape();
  for (let i = 0; i < 18; i++) {
    const theta = i * 2.4, r = .32 + (i % 5) * .1, s = .065 + (i % 3) * .036;
    shape.ball([Math.cos(theta)*r, .08 + (i%7)*.12, Math.sin(theta)*r], [s,s,s],
      i%3 ? '#ffffff' : '#7cddff', { sides: 5, rows: 3 });
  }
  return shape;
}

// Only room-approved shots animate. Keep tombstones even for impact-first
// delivery, and use local arrival times so wall-clock skew can't prolong a shot.
export function createCampusSnow({ app, root, react }) {
  const flights = new Map(), finished = new Set(), bursts = new Set();
  let shapes, grip;
  const add = (key, draw) => (shapes ??= createWinterShapes(app, root, 'CampusSnow', .26))
    .add('campus-' + key, key, draw);
  function place(entity, p, size) {
    entity.setLocalPosition(p.x, p.y, p.z);
    entity.setLocalScale(size, size, size);
  }
  function finish(id) {
    flights.get(id)?.entity.destroy();
    flights.delete(id);
    finished.add(id);
    if (finished.size > 128) finished.delete(finished.values().next().value);
  }
  function receive(event, now) {
    if (finished.has(event.id)) return;
    if (event.t === 'campus-shot') {
      if (flights.has(event.id)) return;
      if (now - event.received >= FLIGHT_MS || flights.size >= LIMIT) return finish(event.id);
      flights.set(event.id, { shot: event, entity: add('snowball', snowball) });
    } else {
      const flight = flights.get(event.id);
      // A slow frame can outlast the whole puff. Complete a flight already
      // shown on this client, but never replay a stale pair or revive an old shot.
      const inFlight = flight?.shown && now - flight.shot.received < FLIGHT_MS;
      if (!flight || (!inFlight && now - event.received > PUFF_MS)) return finish(event.id);
      flight.impact ??= event;
    }
  }
  function update(events, now, holding, local) {
    if (events?.length) {
      for (const event of events) receive(event, now);
      events.length = 0;
    }
    if (holding) {
      grip ??= add('snowball', snowball);
      grip.enabled = true;
      place(grip, handPosition(local), .035 + holding * .075);
    } else if (grip) grip.enabled = false;
    for (const [id, flight] of flights) {
      const { shot, entity, impact } = flight;
      const age = Math.max(0, now - shot.received - BUFFER_MS);
      if (impact && age >= Math.min(FLIGHT_MS, impact.now - shot.now)) {
        finish(id);
        if (bursts.size < LIMIT) bursts.add({ entity: add('puff', spray), impact, start: now });
        if (impact.hit) react(impact);
      } else if (age >= FLIGHT_MS + 300) finish(id);
      else if (age >= FLIGHT_MS) entity.enabled = false;
      else {
        place(entity, snowPosition(shot, age), .11);
        flight.shown = true;
      }
    }
    for (const puff of bursts) {
      const { entity, impact, start } = puff;
      const t = (now - start) / PUFF_MS;
      if (t >= 1) {
        entity.destroy();
        bursts.delete(puff);
      } else {
        const { x, y, z } = impact.at;
        place(entity, { x, y: y + (impact.hit ? .18 : .08)*Math.sin(Math.PI*t) - .26*t*t, z },
          (.2 + .64*Math.sin(Math.PI*t)) * (impact.hit ? 1.35 : .8));
        entity.setLocalEulerAngles(0, 85*t, 0);
      }
    }
  }
  return { update, active: () => flights.size || bursts.size || grip?.enabled,
    destroy() { shapes?.destroy(); } };
}
