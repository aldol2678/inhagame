import { publicCampusPlace } from './campus-explore.js';
import { verifiedArrival } from './campus-journal.js';

const LAKE = 'poi.inkyung-pond';
export const topics = [
  ['물빛이 가득하게', '오늘의 물빛은 무슨 색이었어? 나도 다음 공강에 보러 갈래.'],
  ['건물이 물가에 걸리게', '다음엔 반대편 건물에서 여기를 찾아볼까?']
];

export function lakePreview(host) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(host) ||
    /^(?!main\.)[a-z0-9-]+\.(?:inhagame-playcanvas-live|inha-world-playcanvas-qa)\.pages\.dev$/.test(host);
}

// Re-read the active map. On-site participation never emits an arrival, even
// when the player is standing on the exact approach point of a different walk.
export function lakeSite(ctx) {
  if (!ctx.enabled() || ctx.busy() || ctx.space() !== 'campus') return null;
  try {
    const poi = ctx.source()?.poiRegistry().get(LAKE), p = ctx.position();
    if (poi?.poiId !== LAKE || !publicCampusPlace(poi)) return null;
    const t = ctx.guide()?.poiTarget(poi, 'campus');
    if (t?.id !== 'poi:' + LAKE || t.source !== 'POI' || t.poiId !== LAKE || t.mapSourceId !== 'campus' ||
        ![t.x, t.z, t.approach?.x, t.approach?.z, t.arrivalRadius, p?.x, p?.z].every(Number.isFinite) ||
        t.arrivalRadius <= 0) return null;
    return { target: t, here: Math.hypot(t.approach.x-p.x, t.approach.z-p.z) <= t.arrivalRadius };
  } catch { return null; }
}

const sameSite = (a,b) => a && b && a.x === b.x && a.z === b.z &&
  a.approach.x === b.approach.x && a.approach.z === b.approach.z && a.arrivalRadius === b.arrivalRadius;

export function createLakeWalk(ctx) {
  const { navigation, mode, view, warn } = ctx;
  const counts = ctx.preview ? { started:0, guided:0, onsite:0, captured:0, finished:0, cancelled:0,
    pngCancelled:0, albumSaved:0, albumFailed:0, albumRetry:0, retake:0 } : null;
  const count = key => { if (counts) counts[key]++; };
  let run = null;
  function clear(completed = false) {
    const old = run;
    run = null;
    view.close();
    if (old?.stage === 'camera') mode.close('lifecycle');
    if (old && old.stage !== 'confirm') count(completed ? 'finished' : 'cancelled');
  }
  function valid(s) {
    if (!s || s !== run || s.owner !== ctx.account() || !ctx.enabled() || ctx.busy() ||
        ctx.space() !== 'campus' || s.destination !== navigation.destination || !view.valid()) return false;
    if (s.stage === 'guiding') return true;
    const site = lakeSite(ctx);
    return sameSite(s.target, site?.target) && (s.stage === 'confirm' ? !site.here : site.here);
  }
  function sync() { if (run && !valid(run)) clear(); }
  function show(s, options) {
    if (!valid(s)) return clear();
    const actions = options.actions.map(([id, label, act]) => [id, label, () => {
      if (valid(s)) act();
      else if (s === run) clear();
    }]);
    if (!view.show({...options, actions, cancel: () => { if (s === run) clear(); }})) clear();
  }
  function note(s) {
    s.stage = 'note';
    show(s, { title:'가유담의 쪽지', text:'같은 호수도 어디를 보느냐에 따라 달라져. 오늘은 어느 쪽이야?',
      actions: [...topics.map(([label], i) => ['topic-'+i, label, () => {
        view.close();
        s.stage = 'camera';
        s.topic = i;
        // Aim along open water, clear of the willow at the approach.
        // Both points remain inside the pond. Leave navigation's target intact.
        const lakeView = { x:s.target.x, z:s.target.z - (i === 0 ? 4.5 : 2.1), skyline:i === 1 };
        if (!mode.open({ origin:'LAKE_WALK', lakeView })) {
          clear();
          warn('지금은 사진을 찍을 수 없어요. 인하폰에서 다시 열어 주세요.');
        }
      }]), ['later','나중에 할래', () => clear()]] });
  }
  function start() {
    sync();
    if (run?.stage === 'arrived') return note(run);
    if (run && run.stage !== 'guiding') return;
    const site = lakeSite(ctx);
    if (!site) return warn('지금은 인경호를 찾을 수 없어요. 다른 산책을 골라 주세요.');
    if (run?.stage === 'guiding') return warn('인경호에 도착하면 공강 한 컷을 열어 주세요.');
    const s = run = { owner:ctx.account(), destination:navigation.destination, target:site.target, stage:'confirm' };
    if (site.here) {
      count('started'); count('onsite');
      return note(s);
    }
    function guide() {
      view.close();
      // requireNetwork checks the new path before touching any previous route.
      const route = navigation.setDestination(s.target, { position:ctx.position(), spaceId:'campus', requireNetwork:true });
      if (route.status !== 'GUIDING' || route.destination === s.destination || route.destination?.poiId !== LAKE) {
        clear();
        return warn('인경호까지 이어지는 길이 없어요. 다른 산책을 골라 주세요.');
      }
      s.destination = route.destination;
      s.stage = 'guiding';
      count('started');
    }
    if (!s.destination) return guide();
    show(s, { title:'인경호로 안내를 바꿀까요?', text:'길 안내만 바뀌어요. 자동이동은 직접 눌러 시작해 주세요.',
      actions:[['guide','안내 바꾸기',guide],['keep','그대로 두기',() => clear()]] });
  }

  const offRoute = navigation.onChange((route, event) => {
    const s = run;
    if (!s || s.stage === 'confirm') return;
    if (event === 'arrived-dismiss' && s.stage !== 'guiding') s.destination = null;
    if (!valid(s)) return clear();
    if (s.stage !== 'guiding' || event !== 'arrived') return;
    try {
      if (route.destination !== s.destination || !verifiedArrival(route, ctx)) return clear();
    } catch { return clear(); }
    s.stage = 'arrived';
    s.guided = true;
    s.arrival = route.destination;
    count('guided');
  });
  const offCamera = mode.subscribe(({active}) => {
    if (!active && run?.stage === 'camera') clear();
  });

  function resultCard(s, shot, saved, requested, saving = false) {
    const actions = [];
    if (!saved && !saving) actions.push(['retry','앨범 저장 다시 시도',async () => {
      count('albumRetry');
      resultCard(s,shot,false,requested,true);
      let stored;
      try { stored = await ctx.save(shot.result, shot.context); } catch { /* Keep the original PNG. */ }
      if (!valid(s) || s.shot !== shot) return;
      count(stored ? 'albumSaved' : 'albumFailed');
      resultCard(s,shot,Boolean(stored),requested);
    }]);
    if (view.manualDownload) actions.push(['download','PNG 받기',()=>view.download()]);
    actions.push(['retake','다른 구도 찍기',() => {
      count('retake');
      s.shot = null;
      note(s);
    }], ['finish','산책 마치기',() => {
      clear(true);
      if (s.guided) {
        if (s.destination && navigation.destination === s.destination) navigation.clearDestination('walk-finish');
        if (!navigation.destination) ctx.finish?.();
      }
    }]);
    const album = saving ? '앨범 저장 중…' : saved ? '앨범에 저장했어요.' :
      '앨범에 저장하지 못했어요. 사진을 길게 누르거나 우클릭해 직접 저장할 수 있어요.';
    show(s, { title:topics[s.topic][0], text:topics[s.topic][1], blob:shot.result.blob, actions,
      status:view.manualDownload ? album : (requested ? 'PNG 다운로드를 요청했어요. ' : 'PNG 다운로드를 요청하지 못했어요. ') + album });
  }

  // A capability for this shutter press only. Closing the camera, another
  // press, or an account/space change invalidates both asynchronous steps.
  function beginCapture(context) {
    const s = run;
    if (!valid(s) || s.stage !== 'camera' || !mode.active) return null;
    const shot = s.shot = { context };
    const current = () => valid(s) && s.stage === 'camera' && mode.active && s.shot === shot;
    return {
      manualDownload: view.manualDownload,
      cancel() {
        if (!current() || shot.result) return;
        count('pngCancelled');
        s.shot = null;
      },
      png(result) {
        if (!current() || shot.result || !result?.blob?.size || result.blob.type !== 'image/png') return;
        shot.result = result;
        if (!s.captured) { s.captured = true; count('captured'); }
      },
      // The PNG already exists. Hand off from the camera before awaiting
      // thumbnail generation and the IndexedDB transaction/readback.
      saving(requested) {
        if (!current() || !shot.result) return false;
        s.stage = 'result';
        mode.close('lake-result');
        resultCard(s, shot, false, requested, true);
        return true;
      },
      album(stored, requested) {
        if (shot.settled || !shot.result || s.shot !== shot || !valid(s)) return;
        if (s.stage === 'camera' && mode.active) {
          s.stage = 'result';
          mode.close('lake-result');
        } else if (s.stage !== 'result') return;
        shot.settled = true;
        count(stored ? 'albumSaved' : 'albumFailed');
        resultCard(s, shot, Boolean(stored), requested);
      }
    };
  }
  return {
    start, sync, beginCapture, clear:() => clear(),
    ready: destination => run?.stage === 'arrived' && run.arrival === destination && valid(run),
    status: () => ({stage:run?.stage ?? 'idle', counts:counts && {...counts}}),
    destroy() { offRoute(); offCamera(); clear(); }
  };
}
