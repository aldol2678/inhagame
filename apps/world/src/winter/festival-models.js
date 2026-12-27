import { VehicleShape, both } from '../mounts/vehicle-shape.js';
import { createSnowModels, createWinterShapes } from './snow-models.js';
import { CRYSTALS } from './festival.js';

const PEARL = '#fffcf1', GOLD = '#ffbd36';
const FACET = { sides: 6, rows: 4 };

function glint(shape, x, y, z, size, tint) {
  shape.tube([[x, y - size, z], [x, y, z], [x, y + size, z]], [.002, size * .29, .002], tint, 4);
  shape.tube([[x - size * .73, y, z], [x, y, z], [x + size * .73, y, z]], [.002, size * .23, .002], tint, 4);
}

// The collection's six silhouettes have six-fold symmetry. The deep centre
// and small satellite glints keep a crystal visible when it turns edge-on.
function crystal(kind) {
  const shape = new VehicleShape(), { color } = CRYSTALS[kind];
  shape.inside({ at: [0, .5, 0] }, () => {
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3, c = Math.cos(angle), s = Math.sin(angle);
      const at = (r, across = 0) => [r * s + across * c, r * c - across * s, 0];
      shape.tube([at(.027), at(.18), at(.24)], [.025, .019, .005], color, 6);
      if (kind === 0 || kind === 1) {
        for (const r of kind === 0 ? [.125] : [.074, .132]) {
          both(side => shape.tube([at(r), at(r + .045, .062 * side)], [.017, .007], color, 5));
        }
      } else if (kind === 2) {
        shape.tube([at(.061), at(.17), at(.268)], [.028, .063, .001], color, 4);
      } else if (kind === 3) {
        shape.ball(at(.208), [.044, .044, .044], color, FACET);
        shape.tube([at(.125), at(.0625, .108)], .014, color, 5);
      } else if (kind === 4) {
        shape.ball(at(.15), [.075, .075, .049], color, FACET);
        shape.ball(at(.146), [.029, .029, .058], PEARL, FACET);
      } else {
        both(side => shape.tube([at(.073), at(.146, .063 * side), at(.245)], [.016, .022, .009], color, 5));
      }
    }
    shape.ball([0, 0, 0], [.094, .094, .09], color, FACET);
    shape.ball([0, 0, 0], [.055, .055, .106], PEARL, FACET);
    glint(shape, .236, .177, .065, .051, PEARL);
    glint(shape, -.177, -.14, -.14, .035, color);
  });
  for (let i = 1; i < shape.positions.length; i += 3) shape.positions[i] -= .5;
  return shape;
}

function celebration() {
  const shape = new VehicleShape();
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    glint(shape, Math.sin(angle) * 1.17, 3.3 + .24 * Math.sin(3 * angle), Math.cos(angle) * 1.17,
      i % 2 ? .09 : .15, i % 2 ? GOLD : CRYSTALS[i / 2].color);
  }
  return shape;
}

// The caller supplies only live room objects. All motion below is cosmetic.
export function createFestivalModels({ app, root = app.root }) {
  const snow = createSnowModels({ app, root });
  const shapes = createWinterShapes(app, root, 'WinterFestival', .43);
  const floating = new Map();
  let time = 0, halo, burst, completedAt, destroyed = false;

  function update(giant, crystals, dt) {
    if (destroyed) return;
    time += dt;
    if (giant) {
      const complete = giant.count >= 6;
      const radius = .37 + .095 * giant.count;
      const style = complete ? 'aurora' : giant.count >= 3 ? 'sky' : null;
      snow.update([{ ...giant, id: 'festival', kind: 'snowman', radius, style }], dt);
      if (complete) {
        if (!halo) {
          completedAt = time;
          burst = shapes.add('FestivalStarburst', 'burst', celebration);
        }
        if (burst) {
          const u = Math.min(1, (time - completedAt) / 2.4);
          const spread = 1 + 2.3 * u;
          burst.setLocalPosition(giant.x, giant.y + 1.6 * Math.sin(u * Math.PI) - 3.3 * u, giant.z);
          burst.setLocalScale(spread, 1 - u, spread);
          burst.setLocalEulerAngles(0, -120 * u, 0);
          if (u >= 1) { burst.destroy(); burst = null; }
        }
        halo ??= shapes.add('FestivalCelebration', 'halo', celebration);
        halo.setLocalPosition(giant.x, giant.y + .045 * Math.sin(3 * time), giant.z);
        halo.setLocalScale(radius, radius, radius);
        halo.setLocalEulerAngles(0, time * 27, 0);
      }
    } else snow.update([], dt);
    if (halo && !(giant?.count >= 6)) {
      burst?.destroy();
      burst = null;
      halo.destroy();
      halo = null;
    }

    for (const { id, kind, x, y, z } of crystals) {
      if (!Number.isInteger(kind) || !CRYSTALS[kind]) continue;
      let model = floating.get(id);
      if (model?.kind !== kind) {
        model?.entity.destroy();
        const entity = shapes.add('winter-crystal-' + id, kind, () => crystal(kind));
        model = { entity, kind };
        floating.set(id, model);
      }
      model.seen = true;
      const phase = time * 2.6 + kind;
      model.entity.setLocalPosition(x, y + .59 + .073 * Math.sin(phase), z);
      model.entity.setLocalEulerAngles(12 * Math.sin(phase), time * 48 + kind * 13, 9 * Math.cos(phase));
      const size = 1 + .06 * Math.sin(phase * 2);
      model.entity.setLocalScale(size, size, size);
    }
    for (const [id, model] of floating) {
      if (model.seen) model.seen = false;
      else { model.entity.destroy(); floating.delete(id); }
    }
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    snow.destroy();
    shapes.destroy();
    floating.clear();
  }
  return { update, destroy };
}
