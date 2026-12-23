import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, readdirSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {KOREAN_FONT_INSTALLER_PATH, KOREAN_FONT_SUITES} from './world-path-contract.mjs';
import {loadContract} from './suite-contract.mjs';
import {GROUPS, select} from './group-filter.mjs';
import {declaredPaths, matchPath} from './phone-surface-scope.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const script = join(root,KOREAN_FONT_INSTALLER_PATH);

// As written by actions/runner-images configure-apt-sources.sh.
const RUNNER_MIRRORS='http://azure.archive.ubuntu.com/ubuntu/\tpriority:1\nhttps://archive.ubuntu.com/ubuntu/\tpriority:2\nhttps://security.ubuntu.com/ubuntu/\tpriority:3\n';

function exercise(t, scenario, args=[]) {
  const dir = mkdtempSync(join(tmpdir(),'world-font-setup-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const bin=join(dir,'bin');
  mkdirSync(bin);
  writeFileSync(join(dir,'NotoSansCJK-Regular.ttc'),'fixture only');
  writeFileSync(join(dir,'fallback.ttc'),'fixture only');
  writeFileSync(join(dir,'trace'),'');
  writeFileSync(join(dir,'installed'),['preinstalled','broken-installed','wrong-family'].includes(scenario)?'1':'0');
  writeFileSync(join(dir,'download-count'),'0');
  const mirrors=join(dir,'apt-mirrors.txt');
  if(scenario!=='no-mirror-list') writeFileSync(mirrors,RUNNER_MIRRORS);
  // Real apt is never invoked by this test; simulate its observable outcomes.
  const helper = String.raw`#!/usr/bin/env bash
set -eu
case "$(basename "$0")" in
sudo) exec "$@" ;;
timeout) printf 'timeout %s\n' "$*" >> "$FIXTURE/trace"; shift 2; exec "$@" ;;
dpkg-query)
  if [[ "$*" == *'-L'* ]]; then echo "$FIXTURE/NotoSansCJK-Regular.ttc";
  elif [[ "$(cat "$FIXTURE/installed")" == 1 ]]; then printf 'install ok installed'; else exit 1; fi ;;
fc-list)
  if [[ "$(cat "$FIXTURE/installed")" != 1 ]]; then exit 0; fi
  case "$SCENARIO" in
    missing-glyphs) exit 0 ;;
    fallback) printf 'DejaVu Sans\t%s/fallback.ttc\n' "$FIXTURE" ;;
    wrong-family) printf 'DejaVu Sans\t%s/NotoSansCJK-Regular.ttc\n' "$FIXTURE" ;;
    unowned-font) printf 'Noto Sans CJK KR\t%s/fallback.ttc\n' "$FIXTURE" ;;
    broken-installed) if [[ ! -f "$FIXTURE/repaired" ]]; then exit 0; fi; printf 'Noto Sans CJK KR\t%s/NotoSansCJK-Regular.ttc\n' "$FIXTURE" ;;
    *) printf 'Noto Sans CJK KR\t%s/NotoSansCJK-Regular.ttc\n' "$FIXTURE" ;;
  esac ;;
apt-get)
  printf 'apt %s\n' "$*" >> "$FIXTURE/trace"
  case "$*" in
    *--download-only*)
      count=$(cat "$FIXTURE/download-count"); count=$((count+1)); echo "$count" > "$FIXTURE/download-count"
      case "$SCENARIO:$count" in
        broken-download:*|refresh-failure:*|retry:1) exit 100 ;;
        retry-exhausted:*|slow-runner:[1-7]|no-mirror-list:1) exit 124 ;;
      esac ;;
    *update*) [[ "$SCENARIO" != refresh-failure ]] || exit 100 ;;
    *--no-download*) [[ "$SCENARIO" != install-failure ]] || exit 100; echo 1 > "$FIXTURE/installed"; touch "$FIXTURE/repaired" ;;
    *) exit 99 ;;
  esac ;;
*) exit 98 ;;
esac
`;
  for(const name of ['sudo','timeout','dpkg-query','fc-list','apt-get'])
    writeFileSync(join(bin,name),helper,{mode:0o755});
  const run=spawnSync('bash',[script,...args], {encoding:'utf8',env:{...process.env,PATH:bin+':'+process.env.PATH,FIXTURE:dir,SCENARIO:scenario,APT_MIRRORS_FILE:mirrors}});
  return {status:run.status,output:run.stdout+run.stderr,trace:readFileSync(join(dir,'trace'),'utf8'),mirrors:existsSync(mirrors)?readFileSync(mirrors,'utf8'):null};
}
test('verified preinstalled exact package and Korean face use no network',t=>{
  const r=exercise(t,'preinstalled');assert.equal(r.status,0,r.output);assert.equal(r.trace,'');assert.match(r.output,/reused/);
});
test('cached apt metadata downloads once; install cannot fetch more packages',t=>{
  const r=exercise(t,'normal',['--no-install-recommends']);assert.equal(r.status,0,r.output);
  assert.match(r.trace,/timeout --kill-after=5s 60s apt-get/);
  assert.equal((r.trace.match(/^apt /gm)||[]).length,2);
  assert.match(r.trace,/--download-only --no-install-recommends install fonts-noto-cjk/);
  assert.match(r.trace,/--no-download --no-install-recommends install fonts-noto-cjk/);
  assert.doesNotMatch(r.trace,/update -qq/);
});
test('a download error refreshes metadata once and retries successfully',t=>{
  const r=exercise(t,'retry');assert.equal(r.status,0,r.output);
  assert.equal((r.trace.match(/^apt .*--download-only/gm)||[]).length,2);
  assert.equal((r.trace.match(/^apt .*update -qq/gm)||[]).length,1);
  assert.match(r.trace,/timeout --kill-after=5s 45s apt-get/);
  assert.match(r.trace,/APT::Update::Error-Mode=any/);
});
test('a slow runner keeps resuming timed-out downloads without refetching metadata',t=>{
  const r=exercise(t,'slow-runner');assert.equal(r.status,0,r.output);
  assert.equal((r.trace.match(/^apt .*--download-only/gm)||[]).length,8);
  assert.doesNotMatch(r.trace,/update -qq/);
});
test('only a timed-out download moves the Azure mirror behind the others',t=>{
  const moved=RUNNER_MIRRORS.replace('priority:1','priority:9');
  assert.equal(exercise(t,'slow-runner').mirrors,moved);
  for(const scenario of ['normal','retry','broken-download']) assert.equal(exercise(t,scenario).mirrors,RUNNER_MIRRORS,scenario);
  const r=exercise(t,'no-mirror-list');assert.equal(r.status,0,r.output);assert.equal(r.mirrors,null);
});
test('a download error that survives fresh metadata is final',t=>{
  const r=exercise(t,'broken-download');assert.equal(r.status,1);assert.match(r.output,/::error::.*after 2 attempts \(exit 100\)/);
  assert.equal((r.trace.match(/^apt .*--download-only/gm)||[]).length,2);assert.doesNotMatch(r.trace,/--no-download/);
});
for (const [scenario,message] of [
  ['retry-exhausted',/download failed after 8 attempts \(exit 124\)/],
  ['refresh-failure',/metadata refresh failed or timed out/],
  ['install-failure',/installation failed/],
  ['missing-glyphs',/Hangul coverage not found/],
  ['fallback',/Hangul coverage not found/],
  ['wrong-family',/Hangul coverage not found/],
  ['unowned-font',/Hangul coverage not found/]
]) test(scenario+' fails closed',t=>{
  const r=exercise(t,scenario);assert.notEqual(r.status,0);assert.match(r.output,message);assert.match(r.output,/::error::/);
  if(scenario==='retry-exhausted')assert.doesNotMatch(r.trace,/--no-download/);
});
test('an installed package without glyphs is repaired, then reverified',t=>{
  const r=exercise(t,'broken-installed');assert.equal(r.status,0,r.output);assert.match(r.trace,/--download-only --reinstall install fonts-noto-cjk/);
});
test('unsupported installer options do not execute apt',t=>{
  const r=exercise(t,'normal',['--allow-unauthenticated']);assert.equal(r.status,2);assert.equal(r.trace,'');
});
test('all 23 Korean font suites select actual installer edits and retain legacy triggers',()=>{
  const c=loadContract();
  const consumers=Object.entries(c.suites).filter(([,entry])=>[...entry.execution,...(entry.groupExecution??[])].some(job=>job.setup?.koreanFonts)).map(([id])=>id);
  assert.deepEqual([...KOREAN_FONT_SUITES].sort(),consumers.sort());
  for(const id of KOREAN_FONT_SUITES){
    const e=c.suites[id]; assert.equal(select(e.group,[KOREAN_FONT_INSTALLER_PATH]).suites[id],true,id);
    if(GROUPS[e.group].legacy[id]){
      const yaml=readFileSync(join(root,'.github/workflows',e.workflow),'utf8').replace(/^\s*#.*\n/gm,'');
      assert.ok(declaredPaths(yaml,e.name).some(p=>matchPath(p,KOREAN_FONT_INSTALLER_PATH)),id);
    }
  }
});
test('every workflow font installer is the reviewed helper; no old direct apt path remains',()=>{
  for(const file of readdirSync(join(root,'.github/workflows')).filter(x=>x.endsWith('.yml'))){
    const yaml=readFileSync(join(root,'.github/workflows',file),'utf8');
    assert.doesNotMatch(yaml,/sudo apt-get install -y(?: --no-install-recommends)? fonts-noto-cjk/,file);
  }
});
