import { shownTower } from '../biryong/biryong-layout.js';
import { FULL_MAP_VIEW, projectFullMapPoint } from '../minimap/full-map-controller.js';
import { AIRCRAFT } from './aircraft.js';
import { atlasAround, atlasGeometry, atlasLayers, atlasSteps, atlasStyle } from './atlas.js';
import { ATLAS_BOUNDS } from './atlas-shapes.js';
import { guideSteps } from './guide.js';
import { HOUSE_MIDDLE } from './library-frame.js';
import { fittingNames, mapNames } from './map-names.js';

// Both maps on the screen show the corrected campus while the look is on. They stay the game's own maps with their own
// markers, routes and buttons: this part hands them another drawing of the land, a guide who knows its streets, and names to
// write on it, and gives everything back when it is turned off.

const CAMPUS = 'campus';
const REACH = 110, STRAY = 32;         // the small map is drawn this far around a place, and anew when the player is this far from it: it shows 78 units at most

// The land at dusk, so that the markers of the game stay the brightest things on it.
const FILL = Object.freeze({
  land: '#2b3145', school: '#363d55', green: '#3f6f58', trees: '#4f8f68', square: '#6b7288', brick: '#8f6f6a', lot: '#565e78', water: '#3e9bcf', house: '#59617b', hall: '#ece4d2',
  sand: '#75694f', rose: '#92737a', track: '#b5716a', turf: '#4d8c5f', teal: '#4f9d97', sage: '#5f8a78', lime: '#6fa062', blue: '#4478c0', height: 'rgba(255, 255, 255, .022)'
});
const EDGE = Object.freeze({ height: ['rgba(255, 255, 255, .1)', .3], water: ['#7cc6ea', .4], house: ['#6e7793', .25], hall: ['#fff9ea', .3] });
const LINE = Object.freeze({ walk: '#8a90a6', promenade: '#a87f74', lane: '#7a829c', road: '#8d95ae', main: '#a5acc2', express: '#6a7086' });

const SHADE = '0 1px 3px #0a0d14, 1px 0 1px #0a0d14, -1px 0 1px #0a0d14, 0 -1px 1px #0a0d14, 0 0 2px #0a0d14, 0 0 4px #0a0d14';
const NAMES = `
.anime-map-names { position: absolute; inset: 0; pointer-events: none; }
.anime-map-names[hidden], .anime-map-credit[hidden] { display: none; }
.anime-map-name { position: absolute; translate: -50% -50%; scale: var(--full-map-inverse-zoom, 1); white-space: nowrap; visibility: hidden; color: #fff3dc; font: 700 11px/1 Inter, Pretendard, system-ui, sans-serif; text-shadow: ${SHADE}; }
.anime-map-name[data-shown="true"] { visibility: visible; }
.anime-map-name[data-kind="place"] { color: #cdeed6; }
.anime-map-name[data-kind="town"] { color: #c3cce4; }
.anime-map-name[data-kind="street"] { color: #dfe5f4; font-weight: 600; font-size: 10px; }
.anime-map-credit { position: absolute; top: 5px; right: 7px; z-index: 6; max-width: calc(100% - 26px); padding: 2px 6px; border-radius: 6px; background: rgba(16, 23, 38, .72); color: #c6cee4; font: 500 8.5px/1.35 Inter, Pretendard, system-ui, sans-serif; text-align: right; pointer-events: none; }
`;
const SIZE = Object.freeze({ street: 10 }), LETTERS = 11;
const CREDIT = '지도 자료 © OpenStreetMap contributors · Shi et al. (CC BY 4.0) · Copernicus Sentinel 2026, WorldDEM-30';

/** The style sheet for all layers on both maps. Widths are true: a street is as wide on the map as in the world. */
export function mapStyles(layers = atlasLayers()) {
  const { size, padding } = FULL_MAP_VIEW, large = (size - padding * 2) / (ATLAS_BOUNDS.maxX - ATLAS_BOUNDS.minX), rules = new Map();
  for (const { name, wide } of layers) {
    const style = atlasStyle({ name, wide }), [stroke, thick] = EDGE[name] ?? [];
    const rule = (map, unit, edged) => `.${map} [data-map-style="${style}"][data-map-kind] { ${wide
      ? `fill: none; stroke: ${LINE[name]}; stroke-width: ${+(wide * unit).toFixed(3)}; stroke-linejoin: round; stroke-linecap: round; vector-effect: none;`
      : `fill: ${FILL[name]}; ${edged && stroke ? `stroke: ${stroke}; stroke-width: ${+(thick * unit).toFixed(3)}; vector-effect: none;` : 'stroke: none;'}`} }`;
    rules.set(style, `${rule('minimap-geometry', 1, name === 'water')}\n${rule('full-map-geometry', large, true)}`);
  }
  return [...rules.values()].join('\n') + NAMES;
}

/** The markers of the game, with those of 우남호, 비룡탑 and 정석 where the look shows them. */
function movedPois(source, hills) {
  const shown = { 'poi.woonam-aircraft': () => AIRCRAFT, 'poi.biryong-tower': shownTower, 'poi.jungseok': () => hills && HOUSE_MIDDLE }, own = source.poiRegistry();
  const move = poi => { const place = shown[poi?.poiId]?.(); return place ? Object.freeze({ ...poi, x: place.x, z: place.z }) : poi; };
  const registry = Object.freeze({ ...own, get: (...asked) => move(own.get(...asked)), list: options => own.list(options).map(move) });
  return { poiRegistry: () => registry, refreshState: context => source.refreshState(context).map(move) };
}

/** Everything the maps need, made while the world runs. `screenMaps` is the game's: { get(), set({ minimap, source, guide }) }. */
export function* mapViewSteps({ screenMaps, getPlayerPosition, extraGuideSolids = [], hills = true, documentLike = globalThis.document }) {
  yield* atlasSteps();
  const guide = yield* guideSteps({extraSolids:extraGuideSolids, hills});
  yield;
  const names = mapNames(), styles = mapStyles();
  yield;
  return createMapView({ screenMaps, getPlayerPosition, documentLike, guide, names, styles, hills });
}

function createMapView({ screenMaps, getPlayerPosition, documentLike, guide, names, styles, hills }) {
  let today = null, large = null, small = null, middle = null, writing = null, written = '';

  const element = (tag, className, parent) => { const made = documentLike.createElement(tag); if (className) made.className = className; parent.appendChild(made); return made; };
  /** Gives both maps a drawing, but not while they show a room or another land: the game asks again when they come back. */
  function show(forSmall, forLarge) {
    if (today.minimap?.status().mapSourceId === CAMPUS) today.minimap.setDataSource(forSmall, { id: CAMPUS, indoor: false });
    const map = today.fullMap?.status();
    if (map?.mapSourceId === CAMPUS) today.fullMap.setDataSource(forLarge, { id: CAMPUS, label: map.mapLabel });
  }

  function enter() {
    today = screenMaps.get();
    const { minimap, source } = today;
    if (!source) { today = null; return; }
    const pois = movedPois(source, hills);
    large = Object.freeze({ ...source, ...pois, bounds: ATLAS_BOUNDS, geometry: atlasGeometry });
    small = Object.freeze({ ...source, ...pois, bounds: ATLAS_BOUNDS, geometry() { const { x, z } = getPlayerPosition(); middle = { x, z }; return atlasAround(middle, REACH); } });
    // The game hands one drawing to both maps; the small one gets its own.
    const handed = minimap && Object.create(minimap, { setDataSource: { value: (next, options) => minimap.setDataSource(next === large ? small : next, options) } });
    writing = { sheet: element('style', '', documentLike.head), rows: [] };
    writing.sheet.textContent = styles;
    const layer = documentLike.getElementById('full-map-marker-layer'), surface = documentLike.getElementById('full-map-surface');
    if (layer && surface) {
      writing.surface = surface;
      writing.names = element('div', 'anime-map-names', layer);
      layer.insertBefore(writing.names, layer.firstChild);
      writing.names.setAttribute('aria-hidden', 'true');
      writing.credit = element('p', 'anime-map-credit', surface);
      writing.credit.style.margin = '0';
      writing.credit.textContent = CREDIT;
      writing.rows = names.map(name => {
        const { x, y } = projectFullMapPoint(name, ATLAS_BOUNDS), node = element('span', 'anime-map-name', writing.names);
        node.textContent = name.text;
        node.dataset.kind = name.kind;
        node.style.left = `${x / FULL_MAP_VIEW.size * 100}%`;
        node.style.top = `${y / FULL_MAP_VIEW.size * 100}%`;
        if (name.turn) node.style.rotate = `${name.turn.toFixed(1)}deg`;
        return { ...name, node, u: x / FULL_MAP_VIEW.size, v: y / FULL_MAP_VIEW.size, size: SIZE[name.kind] ?? LETTERS };
      });
    }
    screenMaps.set({ minimap: handed, source: large, guide });
    show(small, large);
  }

  function leave() {
    if (!today) return;
    const { minimap, source, guide: own } = today;
    for (const node of [writing?.sheet, writing?.names, writing?.credit]) node?.remove();
    screenMaps.set({ minimap, source, guide: own });
    show(source, source);
    today = large = small = middle = writing = null;
    written = '';
  }

  /** Writes the names that find room between the markers. */
  function write() {
    const map = today.fullMap;
    if (!map?.openState || !writing.surface) return;
    const { mapSourceId, zoom, panX, panY, selectedPoiId, destinationId } = map.status(), here = mapSourceId === CAMPUS, wide = writing.surface.clientWidth, high = writing.surface.clientHeight;
    const state = [here, zoom, panX, panY, wide, selectedPoiId, destinationId].join(' ');
    if (state === written) return;
    written = state;
    writing.names.hidden = writing.credit.hidden = !here;
    if (!here) return;
    const frame = writing.surface.getBoundingClientRect(), markers = writing.names.parentNode.querySelectorAll('.full-map-poi-icon, .full-map-poi[data-label-visible="true"] .full-map-poi-label, .full-map-player');
    const taken = [...markers, writing.credit, ...writing.surface.parentNode.querySelectorAll('.full-map-controls')].map(node => {
      const box = node.getBoundingClientRect();
      return { left: box.left - frame.left, top: box.top - frame.top, width: box.width, height: box.height };
    });
    const spots = writing.rows.map(row => ({ ...row, x: row.u * wide * zoom + panX, y: row.v * high * zoom + panY }));
    const shown = new Set(fittingNames(spots, { width: wide, height: high, detail: wide * zoom * (1 - FULL_MAP_VIEW.padding * 2 / FULL_MAP_VIEW.size) / (ATLAS_BOUNDS.maxX - ATLAS_BOUNDS.minX), taken }));
    writing.rows.forEach(({ node }, i) => { node.dataset.shown = shown.has(i) ? 'true' : 'false'; });
  }

  return Object.freeze({
    setActive(value) { if (value) { if (!today) enter(); } else leave(); },
    follow() {
      if (!today) return;
      const { x, z } = getPlayerPosition();
      if (middle && Math.hypot(x - middle.x, z - middle.z) > STRAY && today.minimap?.status().mapSourceId === CAMPUS) today.minimap.setDataSource(small, { id: CAMPUS, indoor: false });
      write();
    },
    status: () => Object.freeze({ active: !!today, around: middle && { ...middle }, names: writing?.rows.filter(({ node }) => node.dataset.shown === 'true').length ?? 0 }),
    destroy: leave
  });
}
