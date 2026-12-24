// Hosted-only actual WebGL2 evidence. No browser installation or credentials here.
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {startSmoke} from './harness.mjs';
import {LOOK_LIMITS,compareLook} from './hall-library-look.mjs';
import {photoLandmarkView} from './hall-library-hosted-views.js';

const BASELINE = '316c8ff95f7a12618ec8db61342d153f3cbb29ea';
const CURRENT_MAIN = '1c6f43b36962f65f75cddd55b8661bb3aa4a268d';
const PREVIOUS = '68d64e7466a2971256485b74e76c89a31e91547a';
const PRE_EXTERIOR = '2b9a09615f7986e3d5e5b93d731fba21f33afbdd';
const PRE_EXTERIOR_TREE = '96155632b0301631744bae69b9dd6f02e9d990b5';
const SOURCES = {
  '/__hall_library_pre_exterior__/':{commit:PRE_EXTERIOR},
  '/__hall_library_baseline__/':{commit:BASELINE},
  '/__hall_library_current_main__/':{commit:CURRENT_MAIN},
  '/__hall_library_previous__/':{commit:PREVIOUS},
  '/__hall_library_baseline_current_materials__/':{commit:BASELINE,materialCommit:CURRENT_MAIN},
  '/__hall_library_previous_current_materials__/':{commit:PREVIOUS,materialCommit:CURRENT_MAIN}
};
function comparisonSource(relative,source) {
  return source.materialCommit&&['src/campus-render-kit.js','src/campus-material-profile.js'].includes(relative)?source.materialCommit:source.commit;
}
// Every change checks the current buildings: geometry health, framing, lifecycle, the
// real campus and preview route, and the recorded current look. The comparison with
// historical sources is run by hand (compare): both landmarks were intentionally
// redesigned after them, so it records those differences instead of failing on them.
const historyMode=process.env.WORLD_HALL_LIBRARY_HISTORY||'';
assert.ok(['','compare'].includes(historyMode),'WORLD_HALL_LIBRARY_HISTORY must be empty or compare');
const comparing=historyMode==='compare';
const presentations=comparing?['currentmain','baseline108','previous144','baseline108materials','previous144materials','preexterior','candidate']:['candidate'];
const LOOK_PARTS={
  bldg_01:['bldg_01_windows','bldg_01_roof','hall_facade','hall_grand_stair','hall_candidate_entry','hall_stone_foundation'],
  bldg_jungseok:['bldg_jungseok_windows','bldg_jungseok_roof','library_photo_base','library_canonical_approaches','library_upper_pavilion']
};
// What the 2026-11-29 redesigns changed on purpose since PRE_EXTERIOR. A comparison ends
// with EXPECTED_DIFFERENCES when only these differ and fails on any other difference.
const INTENDED_CHANGE={bldg_01:'Main Hall remains exactly equal to pre-exterior main',bldg_jungseok:'Jeongseok RGB pixels outside entrance/stair ROI remain exact'};
// The west facade was not redesigned: there, only up to 4 edge pixels may differ, and only
// by a shade nobody can see (the comparison's own threshold for a significant change).
const intendedDifference=(view,rule,exterior)=>rule===INTENDED_CHANGE[/bldg_(01|jungseok)/.exec(view)[0]]&&
  (!view.includes('-west-')||(exterior.outsideExactChanged<=4&&exterior.outsidePixelDiagnostics.significant===0));
const lookPath=fileURLToPath(new URL('../fixtures/hall-library-current-look.json',import.meta.url));
const recordingLook=process.env.WORLD_HALL_LIBRARY_RECORD_LOOK==='1';
assert.ok(!(recordingLook&&(process.env.GITHUB_ACTIONS||comparing)),'the current look is recorded locally and reviewed as a diff, never in CI');
const output = process.env.WORLD_HALL_LIBRARY_QA_OUTPUT || 'test-results/hall-library-candidate';
const repo = fileURLToPath(new URL('../../../../', import.meta.url));
const run = promisify(execFile);
const began = Date.now();
await mkdir(output, {recursive:true});
const reportPath = path.join(output,'report.json');
const report = {
  status:'RUNNING', mode:comparing?'historical comparison':'current landmarks', startedAt:new Date().toISOString(), baselineCommit:BASELINE,currentMainCommit:CURRENT_MAIN,previousCandidateCommit:PREVIOUS,preExteriorCommit:PRE_EXTERIOR,preExteriorTree:PRE_EXTERIOR_TREE,
  scope:'Current-main integration, literal #108/#144 history plus separately labeled current-material geometry controls, actual chunk lifecycle and actual music editor PlaceScenePreview route. No interior or measured floor-count claim.',
  approximation:'Main Hall retains illustrative four-row/nine-pier estimates; Jeongseok retains the #108 upper/west exterior with a bounded historical-reference entrance and existing canonical stair surfaces; basement location is not inferred.',
  entranceRepair:{previousCoplanarCrossings:4,currentCrossings:0,clipU:[-1.75,1.75],belowY:2.85},
  limits:{operationMs:12000,pixelFrameMs:6000,overallMs:420000,cleanupMs:8000},
  comparisonSources:comparing?SOURCES:{},look:{limits:LOOK_LIMITS,recording:recordingLook,views:[]},historyDifferences:[],resolvedSources:[],baselineFiles:[], requests:{unexpectedRequests:[],api:[],offOrigin:[]}, cases:[], closeups:[], screenshots:[], diagnosticScreenshots:[], progress:[]
};
const flush = () => writeFile(reportPath,JSON.stringify(report,null,2)+'\n');
const progress = async label => {
  const item={at:new Date().toISOString(),elapsedMs:Date.now()-began,label};
  report.progress.push(item); console.log(`[${item.at}] ${label}`); await flush();
};
async function withDeadline(label, operation, milliseconds=12000) {
  let timer;
  try { return await Promise.race([Promise.resolve().then(operation),new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(new Error(`${label}: deadline ${milliseconds}ms exceeded`)),milliseconds);
  })]); } finally { clearTimeout(timer); }
}
// Last-resort process watchdog also bounds a stuck GPU/Playwright cleanup.
const watchdog=setTimeout(()=>{
  report.status='FAIL'; report.error='Overall hosted QA deadline exceeded';
  report.elapsedMs=Date.now()-began;
  writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n'); process.exit(1);
},420000);
let smoke, page, fatal;
const baselineCache=new Map(),sourceObjects=new Map();
function isBaselinePath(relative) {
  // The pinned renderer's transitive main-gate-production dependency reads this
  // one public editor document. Do not permit arbitrary editor or repository data.
  const scoped = /^(src\/[A-Za-z0-9_./-]+\.js|data\/reality\/[A-Za-z0-9_./-]+\.json)$/.test(relative)
    || relative === 'data/editor/main-gate.world.json';
  return scoped && !relative.split('/').some(part=>part==='.'||part==='..');
}
async function sourceAtBaseline(relative,commit=BASELINE) {
  if (!isBaselinePath(relative)) throw new Error('Unscoped baseline path: '+relative);
  const key=commit+':'+relative;
  if (!baselineCache.has(key)) {
    const {stdout}=await run('git',['show',`${sourceObjects.get(commit)||commit}:apps/world/${relative}`],{cwd:repo,timeout:5000,maxBuffer:10*1024*1024,encoding:'buffer'});
    baselineCache.set(key,stdout);
    report.baselineFiles.push({commit,sourceObject:sourceObjects.get(commit)||commit,path:`apps/world/${relative}`,sha256:createHash('sha256').update(stdout).digest('hex')});
  }
  return baselineCache.get(key);
}
const checkPixels = pixels => {
  assert.equal(pixels.glError,0,'no GL error'); assert.equal(pixels.contextLost,false);
  assert.ok(pixels.foreground>100,'actual building pixels are present');
};
const checkStats = stats => {
  assert.equal(stats.device,'webgl2'); assert.equal(stats.activePresentations,1,'only one visible presentation');
  assert.equal(stats.scaleSign,stats.reflected?-1:1);
  assert.equal(stats.canvas.width,stats.canvas.cssWidth); assert.equal(stats.canvas.height,stats.canvas.cssHeight);
  assert.equal(stats.captionOverflows,false,'the complete two-line caption fits the viewport');
  assert.equal(stats.owners.length,3);
  for (const owner of stats.owners) {
    assert.equal(owner.owners,1,`${owner.tier}: exactly one owner`);
    assert.equal(owner.finite,true,`${owner.tier}: finite vertices and bounds`);
    if (owner.tier==='BASE') assert.ok(owner.meshes>0 && owner.vertices>0);
    // Jeongseok NEAR is legitimately empty; never require every tier to draw.
  }
};
const checkBounds = frame => {
  assert.ok(frame.points>0 && frame.minDepth>0);
  assert.ok(frame.minX>=.06 && frame.maxX<=.94 && frame.minY>=.06 && frame.maxY<=.94,JSON.stringify(frame));
};
const checkFrame = frame => { checkBounds(frame);assert.equal(frame.captionOverlapsCanvas,false); };
function checkEntranceCrop(pixels) {
  const roi=pixels.entryBounds;
  assert.ok(roi && Object.values(roi).every(Number.isFinite)
    && roi.minX>=0 && roi.maxX<=pixels.width && roi.maxX>roi.minX
    && roi.minY>=0 && roi.maxY<=pixels.height && roi.maxY>roi.minY,
  'entry ROI is finite, nonempty and entirely within the framebuffer');
  assert.ok(pixels.entryChanged>10,'central doorway sill pixels actually changed');
  // Crops use the same calibrated clear-color reference as all hosted views;
  // only the fitted full-view gate proves preservation of the whole silhouette.
}
function checkMainHallHistory(pixels,cell) {
  assert.equal(pixels.exactChanged,0,'Main Hall remains exactly equal to pre-exterior main');
  assert.equal(pixels.hash,cell.preexterior.pixels.hash,'Main Hall full RGB preservation');
  assert.equal(pixels.maskChanged,0,'entry repair preserves the pre-fix Main Hall silhouette');
  assert.notEqual(pixels.hash,cell.currentmain.pixels.hash,'activated Main Hall changes current-main pixels');
}
function checkJeongseokExterior(pixels,options={}) {
  const exterior=pixels.exterior;
  assert.ok(exterior?.compared,'exterior comparison requires the same actual camera, reflection, detail and viewport');
  assert.equal(exterior.padding,2,'only a two-pixel rasterization boundary is allowed');
  assert.ok(exterior.roiPixels>0&&exterior.outsidePixels>0,'both approved and preserved pixels must be sampled');
  assert.equal(exterior.outsideExactChanged,0,'Jeongseok RGB pixels outside entrance/stair ROI remain exact');
  assert.equal(exterior.outsideMaskChanged,0,'Jeongseok silhouette outside entrance/stair ROI remains exact');
  assert.equal(exterior.insideExactChanged,pixels.exactChanged,'every changed pixel belongs to an approved exterior surface');
  for(const region of [...exterior.regions,...exterior.protected]){
    assert.ok(region.polygon.length>=3&&region.polygon.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))&&region.minDepth>0,'finite renderer-state projected ROI');
  }
  for(const region of exterior.protected)assert.equal(region.exactChanged,0,region.name+' is preserved');
  if(options.requireChanges)assert.ok(exterior.insideSignificantChanged>10,'approved entrance/stair pixels actually change');
  if(options.protectedRegion){
    const region=exterior.protected.find(region=>region.name===options.protectedRegion);
    assert.ok(region?.foreground>10,options.protectedRegion+' has visible preserved foreground evidence');
  }
}
// What holds for today's building on its own, without any historical source.
function checkJeongseokRegions(pixels,options={}) {
  const exterior=pixels.exterior;
  assert.ok(exterior,'the exterior regions are projected from the actual camera');
  assert.equal(exterior.padding,2,'only a two-pixel rasterization boundary is allowed');
  assert.ok(exterior.roiPixels>0&&exterior.outsidePixels>0,'both entrance and upper-building pixels must be sampled');
  for(const region of [...exterior.regions,...exterior.protected]){
    assert.ok(region.polygon.length>=3&&region.polygon.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))&&region.minDepth>0,'finite renderer-state projected ROI');
  }
  if(options.protectedRegion){
    const region=exterior.protected.find(region=>region.name===options.protectedRegion);
    assert.ok(region?.foreground>10,options.protectedRegion+' has visible foreground evidence');
  }
}
function checkJeongseokCloseupCamera(pixels,expected){
  assert.ok(expected.entryCamera,'entrance camera has an explicit eye-height contract');
  assert.ok(Math.abs(pixels.camera.position[1]-expected.position[1])<1e-4,'actual camera keeps its fitted ground-relative eye height');
  for(let axis=0;axis<3;axis++)assert.ok(Math.abs(pixels.camera.position[axis]-(axis===2&&pixels.camera.reflected?-expected.position[axis]:expected.position[axis]))<1e-4,'actual camera follows the exact entrance view');
  assert.ok(Math.abs(expected.position[1]-expected.entryCamera.groundHeight-expected.entryCamera.eyeHeight)<1e-9,'fitting never lifts the eye');
  const frame=expected.entryCamera.framing;
  assert.ok(frame.minDepth>0&&frame.minX>=.079&&frame.maxX<=.921&&frame.minY>=.079&&frame.maxY<=.921,'bounded entrance, columns and canopy fit the closeup');
}
function hallIntegrationScopePaths(manifest,extension) {
  if(extension && !['surroundings','graphics','walkway','release-2026-10-13'].includes(extension))throw Error('Unsupported hall integration scope extension');
  const surroundings=['campus-grounds.js','main-hall-walkway-layout.js','main-hall-walkway-geometry.js',
    'pond-surroundings-geometry.js','minimap/minimap-data.js','navigation/campus-navigation.js'];
  const contactPilot=['main.js','campus-contact-shading.js','campus-contact-shading-layout.js','campus-contact-shading-geometry.js'];
  // PR #301's four reviewed workstreams. No shared material producer, landmark
  // geometry, unrelated realm logic or directory-wide exception is permitted.
  // Environment/settings affect campus consumers, so their contracts run before
  // the unchanged geometry, material, silhouette and real-consumer pixel gates.
  const graphics=[
    'biryong/biryong-atmosphere-policy.js','biryong/biryong-atmosphere.js',
    'biryong/biryong-environment-density-policy.js','biryong/biryong-environment-density.js',
    'biryong/biryong-performance-budget.js','biryong/biryong-performance-monitor.js',
    'biryong/biryong-night-visibility-policy.js',
    'biryong/biryong-realm-renderer.js','biryong/biryong-visual-lighting-policy.js',
    'biryong/biryong-visual-lighting.js','biryong/biryong-visual-material-policy.js',
    'biryong/biryong-visual-materials.js','environment/environment-director.js',
    'environment/environment-presets.js','environment/environment-world-time.js',
    'graphics-presets.js','view-distance-settings.js'
  ];
  // The walkway mission changes only these shared campus presentation owners.
  // All historical hall/library pixel/material/collision gates still run.
  const walkway=[
    'campus-material-profile.js','minimap/minimap-data.js','navigation/campus-navigation.js',
    'north-campus-geometry.js','north-campus-photo-geometry.js','north-walkway-geometry.js',
    'north-walkway-layout.js','north-walkway-surface.js','render-chunk-registry.js','north-landmark-massing.js','north-campus-layout.js'
  ];
  // This one release admits only the exact runtime/data paths reviewed in
  // #365 remaining after diagnostics/photo shipped in main. No broad exemption.
  if(extension==='release-2026-10-13')return [
    ...walkway.map(p=>'apps/world/src/'+p),
    'apps/world/data/reality/north-walkway.provenance.json',
    'apps/world/data/reality/north-landmark-restoration.provenance.json',
    'apps/world/src/campus-road-blockout.js',
    'apps/world/src/north-walkway-batching.js',
    'apps/world/src/north-walkway-renderer.js','apps/world/src/north-walkway-indexing.js'
  ];
  return [...manifest.allowedRuntimeChanges,...manifest.allowedMetadataChanges,...contactPilot.map(p=>'apps/world/src/'+p),
    ...(extension==='surroundings'?surroundings.map(p=>'apps/world/src/'+p):[]),
    ...(extension==='graphics'?graphics.map(p=>'apps/world/src/'+p):[]),
    ...(extension==='walkway'?[...walkway.map(p=>'apps/world/src/'+p),'apps/world/data/reality/north-walkway.provenance.json','apps/world/data/reality/north-landmark-restoration.provenance.json']:[])];
}
function validateReviewedReleaseScope(changedPaths,allowed,scopeBase,releaseManifest) {
  assert.equal(scopeBase,'2ceb251c11538c80dcfc020c4af4b91948e2caf2','release scope uses its reviewed immutable base');
  assert.deepEqual([...changedPaths].sort(),[...allowed].sort(),'release runtime/data diff exactly matches its reviewed paths');
  for(const sha of [scopeBase,'d436d8f5db161875930db53b7c589c1dab91fc7d','1dcd85d9370b82a32ea29a0992c45618e5a82f5e','912a6d354464e6536029b631a587ab5f64c0ac5c','8f00074c8736a100bd229a1bd29a74e8bfd9698d']){
    assert.ok(releaseManifest.includes('`'+sha+'`'),'release manifest records exact reviewed source '+sha);
  }
}
try {
  const {stdout:head}=await run('git',['rev-parse','HEAD'],{cwd:repo,timeout:5000,encoding:'utf8'});
  report.candidateCommit=head.trim(); assert.match(report.candidateCommit,/^[0-9a-f]{40}$/);
  if (process.env.EXPECTED_HALL_HEAD) assert.equal(report.candidateCommit,process.env.EXPECTED_HALL_HEAD,'exact pull request head');
  const {stdout:worktree}=await run('git',['status','--porcelain'],{cwd:repo,timeout:5000,encoding:'utf8'});
  report.worktreeDirty=!!worktree.trim();
  if(process.env.EXPECTED_HALL_HEAD)assert.equal(report.worktreeDirty,false,'exact-head CI source must have a clean worktree');
  if (process.env.GITHUB_RUN_ID) report.githubRunId=process.env.GITHUB_RUN_ID;
  const manifest=JSON.parse(await readFile(new URL('../fixtures/hall-library-candidate-source-manifest.json',import.meta.url),'utf8'));
  // Historical SHA controls remain immutable. Change scope belongs to this PR,
  // not all unrelated additions to main since the original landmark adoption.
  const scopeBase=process.env.WORLD_HALL_LIBRARY_SCOPE_BASE||CURRENT_MAIN;
  assert.match(scopeBase,/^[0-9a-f]{40}$/,'scope base is an immutable commit');
  const {stdout:mergeBase}=await run('git',['merge-base',scopeBase,'HEAD'],{cwd:repo,timeout:5000,encoding:'utf8'});
  const {stdout:diff}=await run('git',['diff','--name-only',`${scopeBase}...HEAD`,'--','apps/world/src','apps/world/data'],{cwd:repo,timeout:5000,encoding:'utf8'});
  const changedPaths=diff.trim().split('\n').filter(Boolean);
  const allowed=hallIntegrationScopePaths(manifest,process.env.WORLD_HALL_LIBRARY_SCOPE_EXTENSION||'');
  const outsideScope=changedPaths.filter(changed=>!allowed.includes(changed));
  // Only the reviewed branches carry a path list. Elsewhere the recorded current look
  // decides whether a change reached these buildings, so other paths are just listed.
  if(process.env.WORLD_HALL_LIBRARY_SCOPE_EXTENSION)for(const changed of outsideScope)assert.fail(changed+' outside approved integration scope');
  if(process.env.WORLD_HALL_LIBRARY_SCOPE_EXTENSION==='release-2026-10-13'){
    const releaseManifest=await readFile(new URL('../../../../docs/ops/releases/2026-10-13-ci-runtime-diagnostics.md',import.meta.url),'utf8');
    validateReviewedReleaseScope(changedPaths,allowed,scopeBase,releaseManifest);
    for(const sha of ['d436d8f5db161875930db53b7c589c1dab91fc7d','1dcd85d9370b82a32ea29a0992c45618e5a82f5e','912a6d354464e6536029b631a587ab5f64c0ac5c','8f00074c8736a100bd229a1bd29a74e8bfd9698d']){
      await run('git',['merge-base','--is-ancestor',sha,'HEAD'],{cwd:repo,timeout:5000});
    }
  }

  report.preservation={baseline:mergeBase.trim(),requestedBase:scopeBase,historicalComparison:CURRENT_MAIN,extension:process.env.WORLD_HALL_LIBRARY_SCOPE_EXTENSION||'',changedPaths,outsideScope,status:process.env.WORLD_HALL_LIBRARY_SCOPE_EXTENSION?'PASS':'RECORDED'};
  if(comparing){
    // CI fetches the immutable commit. A local source snapshot may possess its exact
    // Git tree before commit history arrives; record that fallback, never invent a SHA.
    let exteriorObject=PRE_EXTERIOR;
    try { await run('git',['cat-file','-e',PRE_EXTERIOR+'^{commit}'],{cwd:repo,timeout:5000}); }
    catch { exteriorObject=PRE_EXTERIOR_TREE; }
    const {stdout:exteriorTree}=await run('git',['rev-parse',exteriorObject+'^{tree}'],{cwd:repo,timeout:5000,encoding:'utf8'});
    assert.equal(exteriorTree.trim(),PRE_EXTERIOR_TREE,'immutable pre-exterior tree matches its declared commit snapshot');
    sourceObjects.set(PRE_EXTERIOR,exteriorObject);
    report.preExteriorSource={commit:PRE_EXTERIOR,tree:PRE_EXTERIOR_TREE,sourceObject:exteriorObject,localTreeFallback:exteriorObject!==PRE_EXTERIOR};
    if(process.env.GITHUB_RUN_ID)assert.equal(exteriorObject,PRE_EXTERIOR,'CI must resolve the fetched immutable commit');
    for(const commit of new Set(Object.values(SOURCES).map(source=>source.commit))) await sourceAtBaseline('src/main-hall-blockout.js',commit);
  }
  await progress('Start offline real-engine browser');
  smoke=await withDeadline('browser startup',()=>startSmoke({viewport:{width:1280,height:720},contextOptions:{deviceScaleFactor:1}}),30000);
  const html=await readFile(new URL('./hall-library-hosted-harness.html',import.meta.url),'utf8');
  const engineUrl=html.match(/"playcanvas":"([^"]+)"/)[1];
  smoke.context.on('request',request=>{
    const url=new URL(request.url());
    if (url.origin===smoke.origin && url.pathname.startsWith('/api/')) report.requests.api.push(url.pathname);
    if (url.origin!==smoke.origin && url.href!==engineUrl) report.requests.offOrigin.push(url.origin+url.pathname);
    if ((url.origin===smoke.origin && url.pathname.startsWith('/api/')) || (url.origin!==smoke.origin && url.href!==engineUrl)) report.requests.unexpectedRequests.push(url.origin+url.pathname);
  });
  for(const [PREFIX,source] of Object.entries(comparing?SOURCES:{})) await smoke.context.route(`**${PREFIX}**`,async route=>{
    try {
      const url=new URL(route.request().url());
      assert.equal(url.origin,smoke.origin);
      const relative=url.pathname.slice(PREFIX.length);
      const commit=comparisonSource(relative,source),body=await sourceAtBaseline(relative,commit);
      report.resolvedSources.push({namespace:PREFIX,path:relative,historicalCommit:source.commit,resolvedCommit:commit,sourceObject:sourceObjects.get(commit)||commit,sha256:createHash('sha256').update(body).digest('hex')});
      await route.fulfill({status:200,contentType:relative.endsWith('.json')?'application/json':'text/javascript; charset=utf-8',body});
    } catch(error) {
      const pathname=new URL(route.request().url()).pathname;
      report.requests.unexpectedRequests.push(`baseline route ${pathname}: ${String(error.message)}`);
      await route.abort('failed');
    }
  });
  page=await smoke.context.newPage(); fatal=smoke.watch(page);
  const evaluate = (label, fn, args) => withDeadline(label,()=>Promise.race([page.evaluate(fn,args),fatal]));
  const capture = () => evaluate('actual framebuffer read',()=>window.__HALL_LIBRARY_HOSTED_QA__.pixels());
  const view = options => evaluate('select presentation',options=>window.__HALL_LIBRARY_HOSTED_QA__.view(options),options);
  const shot = async (name,selector=null) => {
    await withDeadline('screenshot '+name,()=>(selector?page.locator(selector):page).screenshot({path:path.join(output,name+'.png'),timeout:10000}));
    report.screenshots.push(name+'.png');
  };
  // The strict preservation rules still run in a comparison. A rule that today's
  // redesigned building no longer meets is written down with its reason, and only the
  // intended ones are accepted at the end.
  const recordHistory=(view,rule,exterior)=>{
    try{rule();report.historyDifferences.push({view,since:PRE_EXTERIOR,preserved:true});}
    catch(error){
      if(error.code!=='ERR_ASSERTION')throw error;
      report.historyDifferences.push({view,since:PRE_EXTERIOR,preserved:false,rule:error.message.split('\n')[0],intended:intendedDifference(view,error.message.split('\n')[0],exterior)});
    }
  };
  const recordedLook=comparing||recordingLook?null:JSON.parse(await readFile(lookPath,'utf8')).views;
  const looks={};
  // Call right after capture(): the grid is read from that same framebuffer.
  const checkLook=async key=>{
    if(comparing)return;
    const grid=looks[key]=await evaluate('look grid '+key,()=>window.__HALL_LIBRARY_HOSTED_QA__.look());
    if(recordingLook)return;
    assert.ok(recordedLook[key],key+' has a recorded current look');
    const result=compareLook(recordedLook[key],grid);report.look.views.push({key,...result});
    if(!result.matches)console.log(`Look changed: ${key} ${JSON.stringify(result)}`);
  };
  const checkLookNotices=async(key,what)=>{
    if(comparing)return;
    const result=compareLook(looks[key],await evaluate('look grid control',()=>window.__HALL_LIBRARY_HOSTED_QA__.look()));
    report.look.views.push({key,control:what,...result});
    assert.equal(result.matches,false,`the look check must notice ${what}`);
  };

  async function verifyPreviewRoute() {
    await withDeadline('music route navigation',()=>Promise.race([page.goto(`${smoke.origin}/editor/music/`,{waitUntil:'domcontentloaded',timeout:30000}),fatal]),32000);
    await withDeadline('music route controls',()=>Promise.race([page.waitForFunction(()=>document.getElementById('music-place-preview-toggle')?.disabled===false,null,{timeout:30000}),fatal]),32000);
    // Capture the route-created instance without adding any production debug API.
    await evaluate('capture real preview instance',async()=>{
      const {PlaceScenePreview}=await import('/src/preview/place-scene-preview.js');
      const openPlace=PlaceScenePreview.prototype.openPlace;
      PlaceScenePreview.prototype.openPlace=function(place){window.__QA_REAL_PREVIEW__=this;return openPlace.call(this,place);};
    });
    const open = async()=>{
      await withDeadline('open preview control',()=>page.locator('#music-place-preview-toggle').click());
      await withDeadline('preview ready',()=>Promise.race([page.waitForFunction(()=>['ready','degraded'].includes(document.getElementById('music-place-preview-state')?.textContent),null,{timeout:22000}),fatal]),24000);
      assert.equal(await page.locator('#music-place-preview-state').textContent(),'ready');
    };
    const previewPixels=()=>evaluate('actual preview framebuffer',()=>new Promise((resolve,reject)=>{
      const app=window.__QA_REAL_PREVIEW__.app,timer=setTimeout(()=>reject(Error('Preview frame timeout')),6000);
      app.once('postrender',()=>{
        clearTimeout(timer);const gl=app.graphicsDevice.gl,w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,data=new Uint8Array(w*h*4),old=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
        try{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);}finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,old);}
        const previous=window.__QA_PREVIEW_PIXELS__;let foreground=0,changed=0,hash=2166136261;
        for(let i=0;i<data.length;i+=4){
          if(Math.abs(data[i]-data[0])+Math.abs(data[i+1]-data[1])+Math.abs(data[i+2]-data[2])>15)foreground++;
          if(previous?.length===data.length&&Math.abs(data[i]-previous[i])+Math.abs(data[i+1]-previous[i+1])+Math.abs(data[i+2]-previous[i+2])>15)changed++;
          for(let k=0;k<3;k++)hash=Math.imul((hash^data[i+k])>>>0,16777619);
        }
        window.__QA_PREVIEW_PIXELS__=data;resolve({width:w,height:h,foreground,changed,hash:hash>>>0,glError:gl.getError(),contextLost:gl.isContextLost()});
      });app.renderNextFrame=true;
    }));
    await open();
    report.preview={route:'/editor/music/',defaultTarget:await page.locator('#music-place-preview-status').textContent(),targets:[]};
    assert.match(report.preview.defaultTarget,/PLACE_BIRYONG_TOWER/);
    for(const id of ['bldg_01','bldg_jungseok']){
      const receipt=await evaluate('real preview target '+id,async id=>{
        const {BUILDINGS}=await import('/src/basic-campus.js');
        const b=BUILDINGS.find(b=>b.id===id),position={x:b.vertices.reduce((s,p)=>s+p.x,0)/b.vertices.length,z:b.vertices.reduce((s,p)=>s+p.z,0)/b.vertices.length};
        const preview=window.__QA_REAL_PREVIEW__,old=preview.placeRoot;
        const status=preview.openPlace({id,label:id,position,previewRadius:0});
        const all=root=>[root,...root.children.flatMap(all)];
        const selected=['BASE','NEAR','DETAIL'].map(tier=>all(preview.placeRoot).filter(e=>e.name===`${id}_presentation_${tier}`));
        const owners=selected.map(list=>list.map(e=>({name:e.name,reflection:e.worldScaleSign})));
        window.__QA_PREVIEW_OWNERS__=selected.flat();window.__QA_PREVIEW_PIXELS__=null;
        const {photoLandmarkView,waitForDiagnosticFrame}=await import('/tests/browser/hall-library-hosted-views.js'),pc=await import('playcanvas');
        const points=selected.flat().flatMap(root=>root.findComponents('render').flatMap(c=>c.meshInstances)).flatMap(m=>{
          const min=m.aabb.getMin(),max=m.aabb.getMax();
          return [min.x,max.x].flatMap(x=>[min.y,max.y].flatMap(y=>[min.z,max.z].map(z=>[x,y,-z])));
        });
        const defaultCamera=preview.camera.getPosition().toArray();
        preview.camera.camera.fov=48;
        const fit=photoLandmarkView(id,preview.canvas.width/preview.canvas.height,{points});
        preview.camera.setPosition(fit.position[0],fit.position[1],-fit.position[2]);preview.camera.lookAt(fit.target[0],fit.target[1],-fit.target[2]);
        await waitForDiagnosticFrame(preview.app);
        const projected=points.map(([x,y,z])=>preview.camera.camera.worldToScreen(new pc.Vec3(x,y,-z))),width=preview.canvas.width,height=preview.canvas.height;
        const framing={points:points.length,minDepth:Math.min(...projected.map(p=>p.z)),minX:Math.min(...projected.map(p=>p.x/width)),maxX:Math.max(...projected.map(p=>p.x/width)),minY:Math.min(...projected.map(p=>p.y/height)),maxY:Math.max(...projected.map(p=>p.y/height))};
        return {status,owners,oldDetached:old.parent===null,device:preview.app.graphicsDevice.deviceType,framing,defaultCamera,cameraScope:'Public openPlace target; diagnostic camera fitted to actual target mesh bounds'};
      },id);
      assert.equal(receipt.device,'webgl2');assert.equal(receipt.status.placeId,id);assert.equal(receipt.oldDetached,true);
      for(const owners of receipt.owners){assert.equal(owners.length,1);assert.equal(owners[0].reflection,-1);}
      checkBounds(receipt.framing);
      receipt.visible=await previewPixels();checkPixels(receipt.visible);
      await evaluate('hide real preview landmark',()=>window.__QA_PREVIEW_OWNERS__.forEach(e=>{e.enabled=false;}));
      receipt.hidden=await previewPixels();assert.ok(receipt.hidden.changed>10,id+' real-preview targeted visibility delta');
      await evaluate('restore real preview landmark',()=>window.__QA_PREVIEW_OWNERS__.forEach(e=>{e.enabled=true;}));
      receipt.restored=await previewPixels();checkPixels(receipt.restored);assert.equal(receipt.restored.hash,receipt.visible.hash,'static preview target pixels exactly restore');
      report.preview.targets.push(receipt);
      await shot('desktop-real-preview-'+id,'#music-place-preview-shell');
    }
    await withDeadline('mobile real preview viewport',()=>page.setViewportSize({width:390,height:844}));
    report.preview.mobile=await evaluate('mobile actual preview sizing',async()=>{
      const preview=window.__QA_REAL_PREVIEW__;preview.resize();
      const canvas=preview.canvas,{photoLandmarkView}=await import('/tests/browser/hall-library-hosted-views.js');
      const points=window.__QA_PREVIEW_OWNERS__.flatMap(root=>root.findComponents('render').flatMap(c=>c.meshInstances)).flatMap(m=>{const min=m.aabb.getMin(),max=m.aabb.getMax();return [min.x,max.x].flatMap(x=>[min.y,max.y].flatMap(y=>[min.z,max.z].map(z=>[x,y,-z])));});
      const fit=photoLandmarkView(preview.status().placeId,canvas.width/canvas.height,{points});preview.camera.setPosition(fit.position[0],fit.position[1],-fit.position[2]);preview.camera.lookAt(fit.target[0],fit.target[1],-fit.target[2]);
      return {placeId:preview.status().placeId,width:canvas.width,height:canvas.height,cssWidth:canvas.clientWidth,cssHeight:canvas.clientHeight,device:preview.app.graphicsDevice.deviceType};
    });
    assert.equal(report.preview.mobile.device,'webgl2');assert.ok(report.preview.mobile.width>0&&report.preview.mobile.height>0);
    assert.equal(report.preview.mobile.width,report.preview.mobile.cssWidth);assert.equal(report.preview.mobile.height,report.preview.mobile.cssHeight);
    report.preview.mobile.pixels=await previewPixels();checkPixels(report.preview.mobile.pixels);
    await shot('portrait-real-preview-library','#music-place-preview-shell');
    await withDeadline('close preview control',()=>page.locator('#music-place-preview-toggle').click());
    await withDeadline('preview closed',()=>page.waitForFunction(()=>document.getElementById('music-place-preview-state')?.textContent==='idle'));
    assert.equal(await evaluate('preview disposed',()=>window.__QA_REAL_PREVIEW__.closed&&window.__QA_REAL_PREVIEW__.app===null),true);
    await open();
    report.preview.reopened=await evaluate('fresh reopened instance',()=>({closed:window.__QA_REAL_PREVIEW__.closed,state:window.__QA_REAL_PREVIEW__.status().state,placeId:window.__QA_REAL_PREVIEW__.status().placeId}));
    assert.equal(report.preview.reopened.closed,false);assert.equal(report.preview.reopened.state,'ready');assert.equal(report.preview.reopened.placeId,'PLACE_BIRYONG_TOWER');
    await withDeadline('final preview close',()=>page.locator('#music-place-preview-toggle').click());
    await flush();
  }

  await withDeadline('fixture navigation',()=>Promise.race([page.goto(`${smoke.origin}/tests/browser/hall-library-hosted-harness.html${comparing?'?history=compare':''}`,{waitUntil:'domcontentloaded',timeout:20000}),fatal]),22000);
  await withDeadline('fixture readiness',()=>Promise.race([page.waitForFunction(()=>window.__HALL_LIBRARY_HOSTED_QA__?.ready||window.__HALL_LIBRARY_HOSTED_QA__?.error,null,{timeout:20000}),fatal]),22000);
  assert.equal(await evaluate('fixture error',()=>window.__HALL_LIBRARY_HOSTED_QA__.error),undefined);
  report.look.device=await evaluate('renderer',()=>window.__HALL_LIBRARY_HOSTED_QA__.renderer());
  await progress(`Renderer: ${JSON.stringify(report.look.device)}`);
  for (const [name,viewport] of [['desktop',{width:1280,height:720}],['portrait',{width:390,height:844}],['landscape',{width:844,height:390}]]) {
    await withDeadline('viewport resize',()=>page.setViewportSize(viewport));
    for (const id of ['bldg_01','bldg_jungseok']) for (const reflected of [true,false]) {
      const cell={name,viewport,id,reflected,status:'RUNNING'}; report.cases.push(cell);
      await progress(`${name} ${id} ${reflected?'reflected':'control'}: ${presentations.join(' / ')}`);
      for (const presentation of presentations) {
        const stats=await view({id,presentation,reflected,detail:'all',mode:'full'}); checkStats(stats);
        const pixels=await capture(); checkPixels(pixels); cell[presentation]={stats,pixels};
        assert.equal(pixels.width,viewport.width,'drawing buffer follows each viewport');
        assert.equal(pixels.width,stats.canvas.cssWidth); assert.equal(pixels.height,stats.canvas.cssHeight);
        assert.equal(pixels.height,viewport.height-(name==='portrait'?148:85),'the drawing buffer has the recorded height on every machine');
        assert.equal(pixels.width<pixels.height,name==='portrait','actual framebuffer orientation');
        assert.ok(pixels.height>viewport.height*.65 && pixels.height<viewport.height,'caption remains outside canvas');
        if(presentation==='previous144'&&id==='bldg_jungseok')assert.equal(pixels.hash,cell.baseline108.pixels.hash,'literal historical Jeongseok parity remains exact');
        if(presentation==='previous144materials'&&id==='bldg_jungseok')assert.equal(pixels.hash,cell.baseline108materials.pixels.hash,'controlled historical Jeongseok parity remains exact');
        if(presentation==='preexterior'&&id==='bldg_01')assert.equal(pixels.maskChanged,0,'pre-exterior main retains the #144 Main Hall silhouette');
        if(presentation==='preexterior'&&id==='bldg_jungseok')assert.equal(pixels.hash,cell.baseline108materials.pixels.hash,'pre-exterior upper/west source retains the recovered geometry and unchanged material producer');
        if (presentation==='candidate') {
          if (id==='bldg_jungseok') checkJeongseokRegions(pixels,{protectedRegion:'upper-building'});
          if (comparing) recordHistory(`${name}-${id}-${reflected?'reflected':'control'}`,()=>id==='bldg_jungseok'
            ?checkJeongseokExterior(pixels,{requireChanges:true,protectedRegion:'upper-building'}):checkMainHallHistory(pixels,cell));
          if(reflected)await checkLook(`${name}-${id}`);
        }
        if (reflected && ((name==='desktop' && ['currentmain','candidate'].includes(presentation)) || (name!=='desktop' && presentation==='candidate'))) await shot(`${name}-${id}-${presentation}-reflected`);
      }
      cell.framing=await evaluate('full silhouette framing',()=>window.__HALL_LIBRARY_HOSTED_QA__.framing()); checkFrame(cell.framing);
      cell.stable=await capture(); checkPixels(cell.stable);
      assert.equal(cell.stable.exactChanged,0,'stationary exact pixels'); assert.equal(cell.stable.hash,cell.candidate.pixels.hash);
      if (name==='desktop' && reflected) {
        cell.lifecycle=await evaluate('detach, remount, destroy, rebuild',()=>window.__HALL_LIBRARY_HOSTED_QA__.lifecycle()); checkStats(cell.lifecycle.stats);
        for (const r of cell.lifecycle.receipt) { for (const key of ['repeated','detached','remounted','rebuilt']) assert.equal(r[key],true,`${r.tier} ${key}`); assert.equal(r.meshesBefore,r.meshesAfter); }
        cell.rebuilt=await capture(); checkPixels(cell.rebuilt); assert.equal(cell.rebuilt.exactChanged,0,'lifecycle rebuild preserves pixels');
        const baseStats=await view({detail:'base'}); checkStats(baseStats); cell.baseOnly=await capture(); checkPixels(cell.baseOnly);
        await checkLookNotices(`${name}-${id}`,'missing near and detail geometry');
        assert.ok(cell.baseOnly.changed>10,'detail visibility actually changes pixels');
        await view({detail:'all'}); cell.reattached=await capture(); checkPixels(cell.reattached); assert.equal(cell.reattached.hash,cell.candidate.pixels.hash,'tier re-enable restores pixels');
        // Every important part, alone, must be enough to fail the look check.
        const partCall=(method,name,value)=>evaluate(`${method} ${name}`,([method,name,value])=>window.__HALL_LIBRARY_HOSTED_QA__[method](name,value),[method,name,value]);
        for(const name of LOOK_PARTS[id]){
          assert.ok(await partCall('partVisibility',name,false)>0);await capture();await checkLookNotices(`desktop-${id}`,'missing '+name);
          await partCall('partVisibility',name,true);
        }
        const windows=id+'_windows';
        await partCall('partShift',windows,.5);await capture();await checkLookNotices(`desktop-${id}`,`${windows} moved by 0.5 m`);await partCall('partShift',windows,-.5);
        cell.partsRestored=await capture();
        if(!comparing)assert.equal(compareLook(looks[`desktop-${id}`],await evaluate('look after the part controls',()=>window.__HALL_LIBRARY_HOSTED_QA__.look())).maxCell,0,'the parts restore the look');
      }
      cell.status='PASS'; await flush();
      assert.deepEqual(smoke.problems,[]); assert.deepEqual(report.requests.unexpectedRequests,[]);
    }
  }
  // Adjacent pre-fix/fixed captures prove actual changed entrance pixels and stable frames.
  await withDeadline('closeup viewport',()=>page.setViewportSize({width:1280,height:720}));
  for (const reflected of [true,false]) for (const presentation of comparing?['previous144','previous144materials','candidate']:['candidate']) {
    await progress(`Main Hall entrance oblique closeup: ${presentation} ${reflected?'reflected':'control'}`);
    checkStats(await view({id:'bldg_01',presentation,reflected,detail:'all',mode:'entry'}));
    const pixels=await capture(), stable=await capture(); checkPixels(pixels); checkPixels(stable);
    assert.equal(stable.exactChanged,0); assert.equal(stable.hash,pixels.hash);
    if(comparing&&presentation==='candidate') {
      checkEntranceCrop(pixels);
    }
    if(reflected)await checkLook('desktop-bldg_01-entry');
    report.closeups.push({id:'bldg_01',presentation,reflected,mode:'entry',scope:presentation==='previous144'?'Literal historical #144 entrance crop':'Entrance crop under the current-main material producer, not full-building framing',maskInterpretation:'Calibrated-background diagnostic only; full-building silhouette is checked in fitted views',pixels,stable});
    await shot(`desktop-bldg_01-${presentation}-entrance-${reflected?'reflected':'control'}`); await flush();
  }
  // Independent eye-level entrance, underside and stadium-facing views retain
  // the same source comparison and state-projected preservation mask.
  for(const reflected of [true,false])for(const mode of ['entry-front','entry-left45','entry-right45','entry-walk','canopy','west']){
    const cell={id:'bldg_jungseok',mode,reflected,source:PRE_EXTERIOR};
    await progress(`Jeongseok ${mode}: ${comparing?'pre-exterior / ':''}candidate ${reflected?'reflected':'control'}`);
    for(const presentation of comparing?['preexterior','candidate']:['candidate']){
      checkStats(await view({id:'bldg_jungseok',presentation,reflected,detail:'all',mode}));
      const pixels=await capture();checkPixels(pixels);cell[presentation]=pixels;
      if(mode.startsWith('entry-')){
        const expected=photoLandmarkView('bldg_jungseok',pixels.width/pixels.height,{mode});
        checkJeongseokCloseupCamera({...pixels,camera:{...pixels.camera,reflected}},expected);cell.entryCamera=expected.entryCamera;
      }
      if(presentation==='candidate'){
        checkJeongseokRegions(pixels,{protectedRegion:mode==='west'?'west-facade':null});
        if(comparing)recordHistory(`desktop-bldg_jungseok-${mode}-${reflected?'reflected':'control'}`,
          ()=>checkJeongseokExterior(pixels,{requireChanges:mode!=='west',protectedRegion:mode==='west'?'west-facade':null}),pixels.exterior);
        if(reflected)await checkLook('desktop-bldg_jungseok-'+mode);
        const stable=await capture();checkPixels(stable);assert.equal(stable.exactChanged,0,'Jeongseok closeup stationary pixels');cell.stable=stable;
      }
      await shot(`desktop-bldg_jungseok-${presentation}-${mode}-${reflected?'reflected':'control'}`);
    }
    report.closeups.push(cell);await flush();
  }
  await progress('Actual CampusChunkRenderer: ACTIVE / FAR / ACTIVE ownership and pixels');
  report.campus=await evaluate('actual campus lifecycle',()=>window.__HALL_LIBRARY_HOSTED_QA__.campusLifecycle());
  for(const cell of report.campus.receipt)for(const key of ['hidden','reused','restored','reflection'])assert.equal(cell[key],true,`${cell.id} campus ${key}`);
  report.campus.targets=[];
  for(const id of ['bldg_01','bldg_jungseok']) {
    const frame=await evaluate('actual target framing '+id,id=>window.__HALL_LIBRARY_HOSTED_QA__.campusView(id),id);checkFrame(frame);
    const visible=await capture();checkPixels(visible);
    await evaluate('hide actual target '+id,id=>window.__HALL_LIBRARY_HOSTED_QA__.campusVisibility(id,false),id);
    const hidden=await capture();assert.ok(hidden.changed>10,id+' actual-campus targeted visibility delta');
    await evaluate('restore actual target '+id,id=>window.__HALL_LIBRARY_HOSTED_QA__.campusVisibility(id,true),id);
    const restored=await capture();checkPixels(restored);
    // Water elsewhere in the actual campus animates, so global exact hashes are intentionally not asserted.
    assert.ok(restored.changed>10,id+' actual-campus target returns');
    report.campus.targets.push({id,frame,visible,hidden,restored});
    await shot('desktop-actual-campus-'+id);
  }
  await withDeadline('mobile actual campus viewport',()=>page.setViewportSize({width:390,height:844}));
  report.campus.mobile=await evaluate('mobile actual campus camera',()=>window.__HALL_LIBRARY_HOSTED_QA__.campusView('bldg_01'));
  assert.equal(report.campus.mobile.width,390);assert.equal(report.campus.mobile.reflection,-1);checkFrame(report.campus.mobile);
  report.campus.mobile.pixels=await capture();checkPixels(report.campus.mobile.pixels);
  await shot('portrait-actual-campus-integrated');
  await withDeadline('restore desktop for actual music route',()=>page.setViewportSize({width:1280,height:720}));
  report.campus.destroy=await evaluate('campus cleanup',()=>window.__HALL_LIBRARY_HOSTED_QA__.disposeCampus());
  assert.equal(report.campus.destroy.fadesAfterDestroy,0);
  await progress('Actual /editor/music/ route: open, landmark public targets, close and reopen');
  await verifyPreviewRoute();
  assert.deepEqual(smoke.problems,[]); assert.deepEqual(report.requests.unexpectedRequests,[]);
  assert.equal(report.cases.length,12); assert.equal(report.screenshots.length,comparing?44:26);
  if(!comparing){
    assert.equal(Object.keys(looks).length,13);
    const changed=report.look.views.filter(v=>!v.control&&!v.matches).map(v=>v.key);
    // The whole set, so a reviewed change can be recorded from the renderer CI uses.
    if(changed.length)console.log(`Current look on ${JSON.stringify(report.look.device)}\n${JSON.stringify(looks)}`);
    assert.deepEqual(changed,[],'these views no longer look like the recorded buildings. If the change is intended, record the look again and review the images');
    if(recordingLook)await writeFile(lookPath,JSON.stringify({note:'Recorded with WORLD_HALL_LIBRARY_RECORD_LOOK=1; review the screenshots with every change.',views:looks},null,1)+'\n');
    else assert.deepEqual(Object.keys(recordedLook).sort(),Object.keys(looks).sort(),'every recorded view is still checked');
  }
  const unexpected=report.historyDifferences.filter(d=>!d.preserved&&!d.intended);
  assert.deepEqual(unexpected,[],'only the intended redesigns may differ from the older version');
  const differing=report.historyDifferences.filter(d=>!d.preserved).length;
  if(comparing)console.log(`Compared with ${PRE_EXTERIOR}: ${differing} of ${report.historyDifferences.length} views differ, as expected; ${report.preservation.changedPaths.length} world files changed since ${report.preservation.requestedBase}`);
  report.status=differing?'EXPECTED_DIFFERENCES':'PASS'; await progress(`12 ${comparing?'comparison':'current'} cells, real campus lifecycle, real preview route, and ${report.screenshots.length} screenshots complete`);
} catch(error) {
  report.status='FAIL'; report.error=String(error.stack||error); process.exitCode=1;
  console.error(report.error);
  // Preserve the already-read source frame pair even when an assertion aborts
  // before normal screenshots. Diagnostic files never count toward the 44-shot gate.
  if(page){
    try{
      const evidence=await withDeadline('failure framebuffer diagnostics',()=>page.evaluate(()=>window.__HALL_LIBRARY_HOSTED_QA__?.diagnosticEvidence?.()),12000);
      if(evidence){
        const {images,...metadata}=evidence;report.failureEvidence={...metadata,files:[]};
        for(const image of images){
          const filename=`failure-frame-${image.kind}.png`;
          await writeFile(path.join(output,filename),Buffer.from(image.bytes));
          report.diagnosticScreenshots.push(filename);report.failureEvidence.files.push({kind:image.kind,path:filename});
        }
      }
    }catch(diagnosticError){report.diagnosticError=String(diagnosticError.stack||diagnosticError);}
  }
} finally {
  report.problems=smoke?.problems || []; report.finishedAt=new Date().toISOString(); report.elapsedMs=Date.now()-began;
  await flush();
  try { if(smoke) await withDeadline('browser cleanup',()=>smoke.close(),8000); }
  catch(error) { report.status='FAIL'; report.cleanupError=String(error); process.exitCode=1; }
  await flush(); clearTimeout(watchdog);
  // startSmoke can fail after spawning its server but before returning handles.
  // A failed run must still exit after persisting evidence, even with orphan pipes.
  if (!['PASS','EXPECTED_DIFFERENCES'].includes(report.status)) setTimeout(()=>process.exit(1),1000);
}
