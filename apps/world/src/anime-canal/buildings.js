import * as pc from 'playcanvas';
import { BUILDING_CHUNKS } from './building-shader.js';
import { drawHouse, houseOf, ON_FLAT, ON_HILLS, PLANNED } from './building-plans.js';
import { stylePixels, STYLES, STYLE_TEXELS } from './building-styles.js';
import { LIFT_HOUSES } from './lift-data.js';
import { OLD_SPORTS, sportsSteps } from './houses-sports.js';
import { neighbourSteps, OLD_QUARTER } from './neighbours.js';
import { addChunks } from './shader-common.js';
import { finish } from './steps.js';
import { streetSteps } from './street-things.js';

function meshOf(device, { count, position, normal, color, cell, span, index }) {
  const mesh = new pc.Mesh(device);
  mesh.setVertexStream(pc.SEMANTIC_POSITION, position, 3, count);
  mesh.setVertexStream(pc.SEMANTIC_NORMAL, normal, 4, count, pc.TYPE_INT8, true);
  mesh.setColors32(color, 4, count);
  mesh.setVertexStream(pc.SEMANTIC_ATTR11, cell, 4, count);
  mesh.setVertexStream(pc.SEMANTIC_ATTR12, span, 4, count);
  mesh.setIndices(index);
  mesh.update();
  return mesh;
}

/**
 * The houses of the campus, one mesh each, and those around it, a few meshes for
 * all. Today's shells stay where they are and only leave the picture while the
 * look runs; walls to bump into, doors and signs are theirs. `hills` tells whether
 * the ground rises and falls, `heightAt(x, z)` by how much.
 */
export function* animeBuildingSteps({ app, hills = true, heightAt = null }) {
  const device = app.graphicsDevice, shells = [];
  for (const id of hills ? PLANNED : [...PLANNED, ...ON_FLAT]) {
    const follow = ON_HILLS.includes(id);
    if (follow && !hills) continue;
    const shell = drawHouse(id);
    yield;
    const streams = shell.finish(), { position } = streams;
    // Stairs and terraces on the hills: heights from the ground under every corner, so shade falls where they stand.
    if (follow) for (let i = 0; i < position.length; i += 3) position[i + 1] -= heightAt(position[i], -position[i + 2]);
    shells.push({ id, shell, streams, level: LIFT_HOUSES[houseOf(id)] ?? 0, follow });
    yield;
  }
  const quarter = yield* neighbourSteps(heightAt);
  const sports = yield* sportsSteps(heightAt);
  // Their heights count from the ground already; the aircraft stands stiff on the ground under its wheels.
  const street = (yield* streetSteps()).map(({ at, ...one }) => at ? { ...one, level: heightAt?.(at.x, at.z) ?? 0, follow: false } : { ...one, level: 0, follow: hills });
  for (const { id, shell, level, follow } of [...sports, ...quarter, ...street]) { shells.push({ id, shell, streams: shell.finish(), level, follow }); yield; }
  const root = new pc.Entity('AnimeBuildings'), material = new pc.StandardMaterial();
  root.enabled = false;
  app.root.addChild(root);
  const styles = new pc.Texture(device, {
    name: 'anime-building-styles', width: STYLE_TEXELS, height: Object.keys(STYLES).length, format: pc.PIXELFORMAT_RGBA32F, mipmaps: false,
    minFilter: pc.FILTER_NEAREST, magFilter: pc.FILTER_NEAREST, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [stylePixels()]
  });
  device.scope.resolve('uAcStyles').setValue(styles);
  material.name = 'anime-buildings';
  material.specular.set(0, 0, 0);
  material.gloss = 0;
  material.diffuseVertexColor = true;
  material.vertexColorGamma = true;
  material.setAttribute('aAcCell', pc.SEMANTIC_ATTR11);
  material.setAttribute('aAcSpan', pc.SEMANTIC_ATTR12);
  addChunks(material, BUILDING_CHUNKS);
  material.update();
  let triangles = 0;
  const blocks = {};
  const meshes = shells.map(({ id, shell, streams, level, follow = false }) => {
    const mesh = meshOf(device, streams), entity = new pc.Entity(`anime_${id}`), instance = new pc.MeshInstance(mesh, material);
    triangles += shell.triangles;
    blocks[id] = shell.blocks;
    instance.setParameter('uAcLevel', level);
    instance.setParameter('uAcFollow', follow ? 1 : 0);
    entity.addComponent('render', { type: 'asset', castShadows: true, receiveShadows: true, meshInstances: [instance] });
    root.addChild(entity);
    return mesh;
  });

  // Today's shells: bodies, roofs, towers and the window boxes that stream in. The
  // permanent small parts of a house are steps and paths, except for the tower windows of 하이테크센터. 5호관 and
  // 60주년기념관 have steps of their own here.
  // The lettering of its tower goes with the tower, which stands elsewhere here.
  // 본관, 정석 and 학생회관 are drawn by code of their own today, with names of their own. The lettering of the
  // third stays. Today's lit windows hang before today's walls. The stairs of the first two lie on the hills here.
  // The gardens beside 정석 have plinths, walls and benches of their own; of today's park only the stone with its name stays. The stand north of
  // the stadium is higher here and longer, and in the east its floor has no wall.
  const stairs = hills ? /^hall_(stone_foundation$|grand_stair_)|^library_(canonical_approaches|gate_route|garden_base|garden_detail)_|^lmk_hawaii_park_details_(?!8c8b83|666d69)|^lmk_biryong_tower_|^stadium_stands|^campus_terrain_sports_sides$/ : /^$/;
  const own = /^bldg_(01|jungseok)(_roof|_windows_.*)?$|^hall_(candidate_.*|facade_[0-9a-f]{6})$|^library_(upper_pavilion|(photo|west)_.*)$|^student_connected_|^environment_night_windows_/;
  const parts = PLANNED.map(id => ({ shell: new RegExp(`^${id}_(body|roof)_|^${id}_(tower|clock_core)$`), boxes: `${id}_details_`, permanent: ['bldg_hitech', 'bldg_05', 'bldg_60th'].includes(id) ? null : id }));
  const lettering = 'hitech_vertical_wordmark', aircraft = 'lmk_woonam_aircraft_details_', pavilion = 'lmk_pond_gazebo_';
  // The booth, both walls with their letters and the island of the main gate stand elsewhere here; its kerb lines are read as ground.
  const gate = /^gate_roadview_(?!d5bc65)|^main_gate_(editor_walls_|stone_paving_booth_detail_|names)/;
  // The yard between 6호관 and 9호관 keeps its floor, stairs and guards; how it looks is drawn here.
  const yard = /^fac_agora_courtyard_|^agora_photo_rails_/;
  // The back gate and its crossing stand farther east here, and with them the lights and the rail of the street.
  const north = /^back_(gate_structure|street_signals)_/;
  return {
    /** The bodies of every house, for the shade on the ground. */
    blocks,
    status: () => ({ houses: meshes.length - quarter.length - sports.length - street.length, sports: sports.length, quarter: quarter.length, street: street.length, triangles }),
    /** Whether a part of today's campus is drawn here instead, streamed parts too. */
    replaces: ({ name, parent }) => name.startsWith(lettering) || name.startsWith(aircraft) || name.startsWith(pavilion) || own.test(name) || OLD_QUARTER.test(name) || OLD_SPORTS.test(name) || gate.test(name) || north.test(name) || yard.test(name) || stairs.test(name) || parts.some(({ shell, boxes, permanent }) => shell.test(name) || (name.startsWith(boxes) && parent?.name !== permanent)),
    setPolicy({ lite }) {
      if (material.getDefine('AC_LITE') === lite) return;
      material.setDefine('AC_LITE', lite);
      material.update();
    },
    setActive(active) { root.enabled = active; },
    destroy() { root.destroy(); for (const mesh of meshes) mesh.destroy(); material.destroy(); styles.destroy(); }
  };
}
export const createAnimeBuildings = options => finish(animeBuildingSteps(options));
