import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GROUPS} from './group-filter.mjs';
import {parseJobs,describeChecks} from './suite-contract.mjs';
import {
  currentWorkflowFiles,readWorkflow,readComposite,loadJobControlBaseline,
  assertWorkflowControl,assertCompositeControl,projectWorkflow
} from './suite-job-control.mjs';

const baseline = loadJobControlBaseline();
const phone = 'world-phone-photo-browser.yml';
// Any standalone workflow with its own inline setup will do: whichever one is still there.
const standalone = Object.values(GROUPS).flatMap(group=>Object.values(group.legacy)).find(file=>{
  const text=readWorkflow(file);
  return ['timeout-minutes: 20','    runs-on: ubuntu-latest','npm ci --ignore-scripts --no-audit --no-fund',"node-version: '24.19.0'"].every(anchor=>text.includes(anchor));
});
const reusable = 'reusable-browser-qa.yml';
const replace = (text,from,to)=>{
  assert.ok(text.includes(from),'mutation anchor missing: '+from);
  const result=text.replace(from,to);
  assert.notEqual(result,text,'mutation must actually change input');
  return result;
};
const job = (text,id,change)=>{
  const start=text.indexOf('\n  '+id+':\n');
  assert.ok(start>=0,id+' missing');
  const rest=text.slice(start+1);
  const end=rest.slice(1).search(/\n {2}[a-z0-9-]+:\n/);
  const len=end<0?rest.length:end+1;
  return text.slice(0,start+1)+change(rest.slice(0,len))+rest.slice(len);
};
const changePhone = (text,from,to)=>job(text,'phone',part=>replace(part,from,to));
const mayFail = (label,fn)=>assert.throws(fn,/job control\/setup differs|reusable QA input controls changed|shared browser setup action controls changed|duplicate|unsupported|expected block/,label);

test('all current groups, legacy suites, reusable QA and shared browser setup preserve reviewed controls',()=>{
  // A retired legacy workflow may leave its historical baseline here, but the
  // existing suite-contract test requires it to be removed together with legacy.
  // New jobs/files still require explicit reviewed data; nothing blesses itself.
  const files=currentWorkflowFiles();
  assert.ok(files.length>=8,'all seven groups plus reusable QA must exist');
  for(const file of files)assertWorkflowControl(file,readWorkflow(file),baseline);
  assertCompositeControl(readComposite(),baseline);
});

test('job-control regression mutations are rejected before they can suppress checks',()=>{
  const text=readWorkflow(phone);
  const cases=[
    ['job if:false',t=>changePhone(t,"if: ${{ !cancelled() && needs.select.outputs.phone != 'false' }}","if: false")],
    ['remove dependency',t=>changePhone(t,'    needs: select\n','')],
    ['continue-on-error:true',t=>changePhone(t,'    timeout-minutes: 20\n','    timeout-minutes: 20\n    continue-on-error: true\n')],
    ['timeout 1 minute',t=>changePhone(t,'timeout-minutes: 20','timeout-minutes: 1')],
    ['remove browser setup',t=>changePhone(t,'      - uses: ./.github/actions/setup-world-browser\n','')],
    ['selector polarity',t=>changePhone(t,"needs.select.outputs.phone != 'false'","needs.select.outputs.phone == 'false'")],
    ['selector output miswired',t=>replace(t,'phone: ${{ steps.filter.outputs.phone }}','phone: ${{ steps.filter.outputs.photo_mode }}')],
    ['selector filter id',t=>replace(t,'id: filter','id: other')],
    ['selector group argument',t=>replace(t,'group-filter.mjs phone-photo','group-filter.mjs wrong-group')],
    ['selector skips regression command',t=>replace(t,'      - name: Test suite selection\n        run: node --test .github/ci/group-filter.test.mjs','      - name: Test suite selection\n        if: false\n        run: node --test .github/ci/group-filter.test.mjs')],
    ['selector checkout shallow',t=>replace(t,'fetch-depth: 0','fetch-depth: 1')],
    ['selector head wrong',t=>replace(t,'CI_HEAD_SHA: ${{ github.event.pull_request.head.sha }}','CI_HEAD_SHA: ${{ github.event.pull_request.base.sha }}')],
    ['checkout target changed',t=>changePhone(t,'ref: ${{ github.event.pull_request.head.sha }}','ref: main')],
    ['setup if:false',t=>changePhone(t,'      - uses: ./.github/actions/setup-world-browser\n','      - uses: ./.github/actions/setup-world-browser\n        if: false\n')],
    ['font install removed',t=>changePhone(t,'          bash "$GITHUB_WORKSPACE/.github/actions/setup-world-browser/install-fonts-noto-cjk.sh" --no-install-recommends\n','')],
    ['setup moved after checks',t=>changePhone(t,
      '      - uses: ./.github/actions/setup-world-browser\n      - name: Verify Phone ownership, account isolation and persistence\n        run: node --test apps/world/tests/phone-*.test.mjs\n',
      '      - name: Verify Phone ownership, account isolation and persistence\n        run: node --test apps/world/tests/phone-*.test.mjs\n      - uses: ./.github/actions/setup-world-browser\n')],
    ['matrix shard removed',t=>job(t,'photo-mode',part=>replace(part,
      '          - shard: png\n            timeout: 10\n            smoke: photo-mode-png-smoke.mjs\n            smoke-seconds: 240\n            output-variable: PHOTO_PNG_QA_OUTPUT\n',''))],
    ['job env added',t=>changePhone(t,'    timeout-minutes: 20\n','    timeout-minutes: 20\n    env:\n      WORLD_SMOKE_BROWSER: wrong\n')],
    ['duplicate job control last wins',t=>changePhone(t,'    timeout-minutes: 20\n','    timeout-minutes: 20\n    timeout-minutes: 1\n')],
    ['duplicate setup condition last wins',t=>changePhone(t,'      - uses: ./.github/actions/setup-world-browser\n','      - uses: ./.github/actions/setup-world-browser\n        if: true\n        if: false\n')]
  ];
  for(const [label,mutate] of cases)mayFail(label,()=>assertWorkflowControl(phone,mutate(text),baseline));
});

test('standalone and reused setup still reject their own controls and dependency regressions',()=>{
  assert.ok(standalone,'no standalone workflow left with inline setup: drop its cases below');
  const text=readWorkflow(standalone);
  for(const [label,from,to] of [
    ['standalone timeout','timeout-minutes: 20','timeout-minutes: 1'],
    ['standalone disable','    runs-on: ubuntu-latest','    if: false\n    runs-on: ubuntu-latest'],
    ['standalone npm command','npm ci --ignore-scripts --no-audit --no-fund','npm install'],
    ['standalone setup Node','node-version: \'24.19.0\'','node-version: \'18\'']
  ])mayFail(label,()=>assertWorkflowControl(standalone,replace(text,from,to),baseline));
  mayFail('reusable timeout override',()=>assertWorkflowControl(reusable,replace(readWorkflow(reusable),'timeout-minutes: ${{ inputs.timeout }}','timeout-minutes: 1'),baseline));
  mayFail('reusable browser default removed',()=>assertWorkflowControl(reusable,replace(readWorkflow(reusable),'default: chromium',"default: ''"),baseline));
  const caller='guestbook-load-retry-browser.yml';
  mayFail('reusable caller timeout changed',()=>assertWorkflowControl(caller,replace(readWorkflow(caller),'timeout: 10','timeout: 1'),baseline));
  mayFail('reusable caller install selector changed',()=>assertWorkflowControl(caller,replace(readWorkflow(caller),'playwright-browser: chromium','playwright-browser: webkit'),baseline));
  const shared=readComposite();
  mayFail('shared Node setup omitted',()=>assertCompositeControl(replace(shared,
    '    - uses: actions/setup-node@v4\n      with:\n        node-version: ${{ inputs.node-version }}\n        cache: npm\n        cache-dependency-path: apps/world/tests/browser/package-lock.json\n',''),baseline));
  mayFail('shared Playwright setup disabled',()=>assertCompositeControl(replace(shared,"if: inputs.playwright-browser != ''",'if: false'),baseline));
  mayFail('shared pinned browser dependency command removed',()=>assertCompositeControl(replace(shared,'npm ci --ignore-scripts --no-audit --no-fund','npm install'),baseline));
  mayFail('shared setup default altered',()=>assertCompositeControl(replace(shared,"default: '24.19.0'","default: '18'"),baseline));
});

test('ordinary test-step failures remain covered by the existing suite command contract',()=>{
  const text=readWorkflow(phone);
  const mutant=changePhone(text,'      - name: Verify Phone ownership, account isolation and persistence\n',
    '      - name: Verify Phone ownership, account isolation and persistence\n        if: false\n');
  // The new projection intentionally checks controls and setup, not ordinary
  // commands. Existing suite-contract.test.mjs compares describeChecks for these.
  assertWorkflowControl(phone,mutant,baseline);
  assert.throws(()=>assert.deepEqual(describeChecks([parseJobs(mutant).phone]),
    describeChecks([parseJobs(text).phone])),/Expected values to be strictly deep-equal/);
});

test('display names, path lists, comments and unrelated artifact metadata are not job controls',()=>{
  let text=readWorkflow(phone);
  text=replace(text,'name: World phone and photo browser QA','name: Better display name');
  text=replace(text,'      - name: Install readable Korean glyphs','      # explanatory note\n      - name: Install CJK');
  text=replace(text,"      - 'apps/world/src/phone/**'","      - 'other/path/**'");
  text=replace(text,'retention-days: 7','retention-days: 14');
  assertWorkflowControl(phone,text,baseline);
  assertWorkflowControl(reusable,replace(readWorkflow(reusable),'default: 7','default: 14'),baseline);
});

test('reader refuses duplicate mapping keys instead of ignoring later control declarations',()=>{
  const fixture='name: Example\njobs:\n  test:\n    runs-on: ubuntu-latest\n    timeout-minutes: 9\n    steps:\n      - uses: actions/checkout@v4\n';
  assert.equal(projectWorkflow(fixture).test['timeout-minutes'],'9');
  assert.throws(()=>projectWorkflow(replace(fixture,'    timeout-minutes: 9','    timeout-minutes: 9\n    timeout-minutes: 1')),/duplicate timeout-minutes/);
});
