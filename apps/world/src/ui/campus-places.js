// Presentation hints for known public landmarks only. The map still owns
// point validity, route selection and the ability to auto-move.
import { formatGuidanceDistance } from '../navigation/navigation-state.js';
const landmarks = new Map([
  ['poi.main-gate', ['정문','첫 탐방의 출발점이자 돌아오는 곳이에요.','place-gate']],
  ['poi.main-hall', ['본관','정문에서 인경호로 가는 첫 탐방의 경유지예요.','place-mainhall']],
  ['poi.inkyung-pond', ['인경호','첫 탐방에서 호숫가를 둘러보고 대화를 이어가요.','place-lake']],
  ['poi.jungseok', ['정석학술정보관','입구에서 1층 공개 로비로 들어갈 수 있어요.']],
  ['poi.building-5', ['5호관','5호관으로 가는 길을 지도에 표시할 수 있어요.','place-bldg5']],
  ['poi.back-gate', ['후문','첫 캠퍼스 탐방을 완료하면 로비의 시작 지점으로 열려요.']],
  ['poi.biryong-tower', ['비룡탑','비룡탑 주변의 울림돌을 찾아보세요.','place-biryong']]
]);
export function landmark(id) {
  const entry = landmarks.get(id);
  if (!entry) return null;
  const [name, note, scene] = entry;
  return {name, note, image: scene ? new URL('../../assets/hub/renewal/' + scene + '.webp', import.meta.url).href : null};
}

export function distanceLabel(point, origin) {
  if (![point?.x, point?.z, origin?.x, origin?.z].every(Number.isFinite)) return '';
  const range = Math.hypot(point.x - origin.x, point.z - origin.z);
  return range < .25 ? '현재 위치' : '직선 ' + formatGuidanceDistance(range);
}

export function presentSelection(doc, info, poi, point, source, allowed) {
  const kicker = info.querySelector('.full-map-info-kicker');
  const detail = poi && allowed && source === 'campus' && !poi.mapPoint ? landmark(poi.poiId) : null;
  const distance = allowed && source === 'campus' ? distanceLabel(poi,point) : '';
  if (kicker) kicker.textContent = distance ? '선택한 장소  ·  ' + distance : '선택한 장소';
  const previous = info.querySelector('.campus-landmark');
  if (detail && previous?.dataset.place === poi.poiId) return;
  previous?.remove();
  if (!detail) return;
  const note = doc.createElement('div');
  note.className = 'campus-landmark';
  note.dataset.place = poi.poiId;
  if (detail.image) {
    const thumb = doc.createElement('img');
    thumb.src = detail.image; thumb.alt = '';
    note.append(thumb);
  }
  const text = doc.createElement('span');
  text.textContent = detail.note;
  note.append(text);
  info.querySelector('.full-map-info-actions').before(note);
}
