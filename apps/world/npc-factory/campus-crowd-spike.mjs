// Production crowd profile and isolated A/B stress-test settings.
export function isNpcCrowdPreviewHost(hostname) {
  return hostname === 'ion-npc50-mid-preview.inhagame-playcanvas-live.pages.dev';
}
export function isNpcCrowdLiveHost(hostname) {
  return hostname === 'inhagame.app' || hostname === 'inhagame-playcanvas-live.pages.dev';
}
export function crowdOptions(loc = globalThis.location) {
  if (isNpcCrowdLiveHost(loc?.hostname)) {
    return { expanded:true, chunked:true, mid:true, sticky:true, fixture:false, live:true, mode:'50-chunk' };
  }
  const branchPreview = isNpcCrowdPreviewHost(loc?.hostname);
  if (!branchPreview && !['localhost', '127.0.0.1'].includes(loc?.hostname)) return null;
  const q = new URLSearchParams(loc.search);
  const mode = q.get('npcCrowd') ?? (branchPreview ? '50-chunk' : null);
  if (!['baseline', '50-full', '50-chunk'].includes(mode)) return null;
  return { expanded: mode !== 'baseline', chunked: mode === '50-chunk',
    mid: mode === '50-chunk' && (q.get('npcCrowdModel') ?? (branchPreview ? 'mid' : '')) === 'mid',
    sticky: mode === '50-chunk' && (q.get('npcCrowdDetail') ?? (branchPreview ? 'sticky' : '')) === 'sticky', fixture: q.get('npcCrowdFixture') === '1', mode };
}
const size = 12;
const padding = 2;
export function inCrowdNeighborhood(position, focus, previouslyNear = false) {
  if (!position) return false;
  const range = size * (previouslyNear ? 3 : 2) + padding;
  function gap(value, focusValue) {
    const lo = Math.floor(value / size) * size;
    return Math.max(lo - focusValue, focusValue - lo - size, 0);
  }
  return Math.hypot(gap(position.x, focus.x), gap(position.z, focus.z)) <= range;
}
export const EXTRA_CROWD_VISUALS = Object.freeze({
  'INKYUNG-NPC-049': 'BR_NPC_001.glb',
  'INKYUNG-NPC-050': 'BR_NPC_002.glb'
});

export function crowdPlazaSlots(anchor, walkable) {
  const candidates = [];
  for (let row=0; row<10; row++) for (const column of [0,-1,1,-2,2,-3,3]) {
    const a = {x:anchor.x+column*1.15, z:anchor.z+1.7+row*1.15};
    const b = {x:a.x+.32,z:a.z};
    const mid = {x:(a.x+b.x)/2,z:a.z};
    if (walkable(a) && walkable(b) && walkable(mid)) candidates.push({a,b});
  }
  if (candidates.length<20) throw new Error('Student Center stress fixture needs 20 walkable slots');
  return candidates.slice(0,20);
}

// Eligible rows have already passed the original 11/16-unit distance and visibility gates.
export function rankCrowdDetails(rows, count, margin) {
  const retained = record => Boolean(record.node || record.pending);
  const score = ([dist, record]) => dist - (retained(record) ? margin : 0);
  return [...rows].sort((a,b) => score(a)-score(b)
    || Number(retained(b[1]))-Number(retained(a[1]))
    || (a[1].id < b[1].id ? -1 : a[1].id === b[1].id ? 0 : 1)).slice(0,count);
}

export function crowdMidEligible({visible, detail, speaking, sitting, distance, wasMid}) {
  return visible && !detail && !speaking && !sitting && distance >= (wasMid ? 3.5 : 4.5);
}

export function crowdMidPart(name) {
  return !/^(Nose$|Mouth$|Eye_|Brow_|FaceMark$|Ear_|BookSpine$|IdentityMarker$|SelectedMarker$|HoodCord_|PackStrap_)/.test(name);
}
