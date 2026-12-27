import { publicCampusPlace, walkingPath } from './campus-explore.js';
import { distanceLabel, landmark } from './campus-places.js';
import { formatGuidanceDistance } from '../navigation/navigation-state.js';

// Only catalog labels and current public map names are searchable. Never use
// a saved display name as a substitute for a place that no longer resolves.
const aliases = new Map([
  ['camera',['사진','촬영']], ['album',['사진','사진첩']], ['maps',['맵','길 안내']],
  ['messages',['쪽지']], ['notifications',['알림']], ['student-id',['학생증']],
  ['daily-quiz',['퀴즈']], ['poi.jungseok',['정석','도서관']], ['poi.building-5',['5호관 앞']],
  ['poi.main-hall',['본관 앞']], ['poi.dorm-1',['기숙사']]
]);
export const normalizeFind = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ko').replace(/\s+/gu,'');

function ranked(items, query) {
  if (!query) return items;
  const score = item => Math.min(...[item.name,...(item.aliases || []),...(aliases.get(item.id) || [])]
    .map(normalizeFind).map(s=>s===query ? 0 : s.startsWith(query) ? 1 : s.includes(query) ? 2 : 3));
  return items.map(item=>({item,score:score(item)})).filter(x=>x.score<3)
    .sort((a,b)=>a.score-b.score).map(x=>x.item);
}

export function findResults({ registry, hidden, source, history, query='', section='all' }) {
  const term = normalizeFind(query);
  const apps = section === 'all' ? registry.filter(a=>!hidden.includes(a.id) && a.name && a.available())
    .map(a=>({id:a.id,name:a.name,kind:'app'})) : [];
  const places = new Map();
  for (const p of source?.poiRegistry().list({surface:'FULL_MAP'}) ?? []) {
    if (publicCampusPlace(p)) places.set(p.poiId,{id:p.poiId,name:p.title,kind:'place',poi:p,aliases:p.searchAliases});
  }
  const saved = rows => rows.flatMap(r=>{
    if (r.mapSourceId !== 'campus') return [];
    if (r.poiId) return places.has(r.poiId) ? [places.get(r.poiId)] : [];
    // Unnamed map pins are intentionally separate from discovered POIs.
    if (!Number.isFinite(r.x) || !Number.isFinite(r.z) || r.id !== 'campus:'+r.x+':'+r.z) return [];
    return [{id:r.id,name:'지도에서 고른 위치',kind:'place',poi:{mapPoint:true,x:r.x,z:r.z,title:'지도에서 고른 위치'}}];
  });
  const picks = section==='favorites' ? saved(history.favorites) : section==='recent' ? saved(history.recent) : [...places.values()];
  return {apps:ranked(apps,term),places:ranked(picks,term)};
}

function resolveTarget(ctx, poi) {
  const guide = ctx.guide();
  if (poi.mapPoint) return guide?.mapPointTarget(poi,'campus')?.target ?? null;
  const target = guide?.poiTarget(poi,'campus');
  return target?.poiId === poi.poiId ? target : null;
}

export function describePlace(ctx, item) {
  const poi=item.poi, outdoor=ctx.space()==='campus';
  const position=outdoor ? ctx.position() : null;
  const direct=outdoor ? distanceLabel(poi,position) : '';
  let target=null, path=null;
  if (outdoor && !ctx.busy()) {
    try {
      target=resolveTarget(ctx,poi);
      path=walkingPath(ctx.guide(),position,target);
    } catch { /* A map point without a solved route is still readable. */ }
  }
  const near=target && Math.hypot(position.x-target.approach.x,position.z-target.approach.z)<=target.arrivalRadius;
  return {item, target, path, direct, outdoor, source:ctx.source(), current:ctx.navigation?.destination,
    x:position?.x,z:position?.z, route:path ? '안내 경로 '+formatGuidanceDistance(path.distance) :
      !outdoor ? '실내에서는 장소 정보만 볼 수 있어요.' : near ? '도착 지점 근처예요.' : '지금은 길 안내를 이용할 수 없어요.',
    note:landmark(poi.poiId)?.note || (poi.mapPoint ? '지도에서 직접 고른 지점이에요.' : '캠퍼스 지도에 등록된 장소예요.')};
}

export function samePlace(a,b) {
  return Boolean(a && b && a.id===b.id && a.name===b.name && a.poi.x===b.poi.x && a.poi.z===b.poi.z);
}

export function startFindRoute(ctx, previous, item, replacing) {
  if (!previous?.path || !samePlace(previous.item,item) || !ctx.enabled() || ctx.busy() ||
      ctx.space()!=='campus' || !ctx.navigation || previous.source!==ctx.source() ||
      previous.current!==ctx.navigation.destination || Boolean(previous.current)!==replacing) return null;
  const next=describePlace(ctx,item);
  if (!next.path || next.target.id!==previous.target.id || next.current?.id===next.target.id ||
      next.target.approach.x!==previous.target.approach.x || next.target.approach.z!==previous.target.approach.z ||
      Math.hypot(previous.x-next.x,previous.z-next.z)>=1 || next.route!==previous.route) return null;
  const result=ctx.navigation.setDestination(next.target,{position:ctx.position(),spaceId:'campus',requireNetwork:true});
  return result.status==='GUIDING' && result.destination?.id===next.target.id &&
    result.destination!==previous.current ? result.destination : null;
}
