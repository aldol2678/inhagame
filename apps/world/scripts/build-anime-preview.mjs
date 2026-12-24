// Build a phone preview of the anime look for an address of its own, never for the public site.
//   node scripts/build-anime-preview.mjs [new folder]   (default dist-anime-preview)
// It is the public site's campus, as build-cloudflare-live.mjs makes it, with the look's switch put
// back in. No login, database, chat or statistics can be reached from it. Nothing here changes a
// file of the game: every difference is made in the new folder.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NPC_WORLD_CYCLE_MS, NPC_WORLD_EPOCH_MS, NPC_WORLD_PERIOD_MS, worldScheduleAt } from '../npc-factory/npc-world-time-contract.mjs';
import { baseWeatherForWorldSchedule, rainEventForWorldSchedule } from '../src/environment/environment-world-cycle.js';

const world = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.argv[2] || join(world, 'dist-anime-preview'));
if (existsSync(output)) throw new Error('Choose a new build directory: ' + output);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// Cloudflare Pages takes folders of up to 1,000 files, 25 MiB each, dropped onto its page.
const MOST_FILES = 1000, MOST_BYTES = 25 * 1024 * 1024;

// The hub, the editors, the learning pages, the statistics and the data that is already inside the code.
const LEFT_OUT = [
  /^[^/]+\.(html|xml|txt)$/, /^SNAPSHOT-MANIFEST\.json$/, /^(src|npc-factory)\/.*\.md$/,
  /^(hub|hub-editorial|hub-friends|hub-messages|hub-telemetry|hub-world-sessions|game-catalog|game-entry|learn|learning)\.(css|js|mjs)$/,
  /^(achievements|arcade|editor|learn|profile|studio|tests)\//, /^assets\/hub\//, /^data\/(?!music\/)/,
  /^npc-factory\/(contract\.schema\.json|data\/(fixtures\/invalid\/|raw\/|qa-comparison\.csv))/,
  /^src\/(creature|learning|learning-web|studio|editor\/fixtures)\//, /^src\/music-editor\/(?!music-document\.js)/
];

// Where to look, in the order of a walk: x, z, and the point to face. `spawn` takes these names. All are on ground
// that the look leaves flat, because it arrives some seconds after the world, and nothing stands in the camera's way.
const PLACES = {
  gate: ['정문', [0, -98], [0, 0]],
  canal: ['중앙 수로와 본관', [9.6, -75.8], [41, -17]],
  library: ['정석학술정보관 앞', [-2, -13.5], [-24, -1]],
  behind: ['본관 뒤', [74, 15.5], [60, 24]],
  pond: ['인경호', [122.5, -5], [118, 30]],
  student: ['학생회관 앞', [127, -8], [150, 14]],
  avenue: ['후문 가로수길', [143, 101], [128, 70]],
  stadium: ['운동장', [-70, 30.5], [-92, 36]]
};
// The minute of the shared 75-minute day at which a visit begins.
const HOURS = { day: ['낮', 22], evening: ['해 질 녘', 54.5], night: ['밤', 60.5] };

/** The first day that stays clear and dry, so that every visit begins in the same weather. */
function clearDay() {
  for (let day = 0; day < 5000; day++) {
    const start = NPC_WORLD_EPOCH_MS + day * NPC_WORLD_CYCLE_MS;
    const parts = Array.from({ length: NPC_WORLD_CYCLE_MS / NPC_WORLD_PERIOD_MS }, (_, i) => worldScheduleAt(start + i * NPC_WORLD_PERIOD_MS));
    if (parts.every(part => baseWeatherForWorldSchedule(part) === 'CLEAR' && !rainEventForWorldSchedule(part).occurs)) return start;
  }
  throw new Error('No clear day found');
}

/** Those parts of the public build's patch that take the look's switch out of the game. */
function switchPatch(text) {
  const look = /anime-canal|campusObstacles|setRaisedGround/;
  return text.split(/^(?=--- a\/)/m).map(part => {
    const [head, ...hunks] = part.split(/^(?=@@ )/m);
    const kept = hunks.filter(hunk => hunk.split('\n').some(line => line.startsWith('-') && look.test(line)));
    return kept.length ? head + kept.join('') : '';
  }).join('');
}

const page = (title, body) => `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="robots" content="noindex">
  <meta name="theme-color" content="#2f7fc4">
  <title>${title}</title>
  <link rel="stylesheet" href="/preview/start.css">
</head>
<body>
${body}
</body>
</html>
`;

const choices = (name, title, options) => `    <fieldset>
      <legend>${title}</legend>
      <div class="choices">
${options.map(([value, label], i) => `        <label><input type="radio" name="${name}" value="${value}"${i ? '' : ' checked'}><span>${label}</span></label>`).join('\n')}
      </div>
    </fieldset>`;

const startPage = commit => page('인하월드 새 모습 · 폰 미리보기', `  <main>
    <h1>인하월드 새 모습<br>폰 미리보기</h1>
    <p>정식 사이트가 아닌 시험용 주소예요. 로그인, 저장, 채팅은 연결돼 있지 않아요.</p>
    <form action="/campus/" method="get">
${choices('look', '모습', [['anime', '새 모습'], ['today', '지금 모습']])}
${choices('when', '시간', Object.entries(HOURS).map(([key, [label]]) => [key, label]))}
${choices('spawn', '시작할 곳', Object.entries(PLACES).map(([key, [label]]) => [key, label]))}
    <button>캠퍼스로 들어가기</button>
    </form>
    <h2>들어간 뒤</h2>
    <ul>
      <li>처음에는 지금 모습으로 열리고, 몇 초 뒤에 새 모습으로 바뀌어요.</li>
      <li>프레임은 메뉴 ☰ → 설정 → 화면 및 그래픽 → FPS 표시에서 볼 수 있어요.</li>
      <li>다른 곳은 이 화면으로 돌아와서 고르거나, 게임 속 지도에서 찾아가요.</li>
    </ul>
    <p class="small">하루는 75분이에요. 낮에서 시작하면 약 28분 뒤 해가 지기 시작해요. 빌드 ${commit}</p>
  </main>`);

const START_CSS = `:root { color-scheme: light; --sky: #2f7fc4; --ink: #17324a; --leaf: #86a944; --paper: #f6f9f1; }
* { box-sizing: border-box; }
body { margin: 0; background: linear-gradient(#cfe6f7, var(--paper) 22rem); color: var(--ink);
  font: 16px/1.6 system-ui, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif; word-break: keep-all; }
main { max-width: 34rem; margin: 0 auto; padding: calc(2rem + env(safe-area-inset-top)) 1.25rem calc(2.5rem + env(safe-area-inset-bottom)); }
h1 { margin: 0 0 .75rem; font-size: 1.75rem; line-height: 1.25; }
h2 { margin: 2rem 0 .5rem; font-size: 1.1rem; }
p { margin: 0 0 1rem; }
fieldset { margin: 1.5rem 0 0; padding: 0; border: 0; }
legend { padding: 0 0 .5rem; font-weight: 700; }
.choices { display: flex; flex-wrap: wrap; gap: .5rem; }
.choices label { position: relative; }
.choices input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; }
.choices span { display: block; padding: .6rem .9rem; border: 1px solid #a9c3d6; border-radius: .6rem; background: #fff; }
.choices input:checked + span { border-color: var(--sky); background: var(--sky); color: #fff; font-weight: 700; }
.choices input:focus-visible + span { outline: 3px solid var(--leaf); outline-offset: 2px; }
button { width: 100%; margin-top: 1.75rem; padding: 1rem; border: 0; border-radius: .75rem; background: var(--ink); color: #fff; font: inherit; font-weight: 700; }
button:focus-visible { outline: 3px solid var(--leaf); outline-offset: 2px; }
ul { margin: 0; padding-left: 1.2rem; }
li { margin: .25rem 0; }
.small { margin-top: 1.5rem; color: #4c6478; font-size: .875rem; }
`;

const clock = `// This address has no server. The shared clock starts at the hour chosen on the first page.
import { worldTimePayload } from '../npc-factory/npc-world-time-contract.mjs';
const MINUTES = ${JSON.stringify(Object.fromEntries(Object.entries(HOURS).map(([key, [, minute]]) => [key, minute])))};
const asked = new URLSearchParams(location.search).get('when');
const start = ${clearDay()} + (Object.hasOwn(MINUTES, asked) ? MINUTES[asked] : MINUTES.day) * 60_000 - performance.now();
export async function previewClock() {
  return { ok: true, json: async () => worldTimePayload(Math.round(start + performance.now())) };
}
`;

// The browser itself refuses every connection to another address.
const HEADERS = `/*
  X-Robots-Tag: noindex, nofollow
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' data: blob:; frame-src 'self'; form-action 'self'; base-uri 'self'; object-src 'none'
`;

mkdirSync(dirname(output), { recursive: true });
const room = mkdtempSync(output + '.tmp-'), stage = join(room, 'site');
try {
  execFileSync(process.execPath, [join(world, 'scripts/build-cloudflare-live.mjs'), stage], { stdio: ['ignore', 'ignore', 'inherit'] });
  const list = (folder = '') => readdirSync(join(stage, folder), { withFileTypes: true })
    .flatMap(entry => entry.isDirectory() ? list(folder + entry.name + '/') : [folder + entry.name]).sort();
  for (const name of list()) if (LEFT_OUT.some(rule => rule.test(name))) rmSync(join(stage, name));
  const prune = folder => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) if (entry.isDirectory()) prune(join(folder, entry.name));
    if (!readdirSync(folder).length) rmdirSync(folder);
  };
  prune(stage);

  const text = name => readFileSync(join(stage, name), 'utf8');
  const put = (name, value) => { mkdirSync(dirname(join(stage, name)), { recursive: true }); writeFileSync(join(stage, name), value); };
  const swap = (name, from, to, times = 1) => {
    const parts = text(name).split(from);
    assert.equal(parts.length - 1, times, `${name}: ${from}`);
    put(name, parts.join(to));
  };

  // The look: its files, its two switches in main.js and what it adds to collisions and ground heights.
  const files = execFileSync('git', ['ls-files', 'src/anime-canal', 'assets/anime-canal'], { cwd: world, encoding: 'utf8' }).trim().split('\n');
  assert.ok(files.length > 100, 'The look is missing');
  for (const name of files) { mkdirSync(dirname(join(stage, name)), { recursive: true }); copyFileSync(join(world, name), join(stage, name)); }
  const patch = join(room, 'switch.patch');
  writeFileSync(patch, switchPatch(readFileSync(join(world, 'release/cloudflare-live/campus.patch'), 'utf8')));
  execFileSync('git', ['apply', '--no-index', '--whitespace=nowarn', '-R', patch], {
    cwd: stage, env: { ...process.env, GIT_CEILING_DIRECTORIES: room }, stdio: 'inherit'
  });
  for (const name of ['src/player-controller.js', 'src/world-collision.js', 'src/roadview-layout.js']) {
    assert.equal(text(name), readFileSync(join(world, name), 'utf8'), 'Not as in the game: ' + name);
  }
  swap('src/main.js', "if (previewHost && startupParams.get('look') === 'anime') {", "if (startupParams.get('look') === 'anime') {", 2);

  // As on the public site: its crowd, and a running clock.
  swap('npc-factory/campus-crowd-spike.mjs', "return hostname === 'inhagame.app' || hostname === 'inhagame-playcanvas-live.pages.dev';", 'return true;');
  put('preview/clock.mjs', clock);
  swap('npc-factory/npc-world-clock.mjs', 'fetcher = globalThis.fetch', 'fetcher = previewClock');
  put('npc-factory/npc-world-clock.mjs', "import { previewClock } from '../preview/clock.mjs';\n" + text('npc-factory/npc-world-clock.mjs'));

  const spots = Object.fromEntries(Object.entries(PLACES).map(([key, [, [x, z], to]]) =>
    [key, { x, z, yaw: Math.atan2(x - to[0], to[1] - z) }]));
  swap('src/campus-spawn.js', 'export function campusSpawn(', `const PREVIEW_SPOTS=${JSON.stringify(spots)};\nexport function campusSpawn(`);
  swap('src/campus-spawn.js', "const requested=new URLSearchParams(search).get('spawn');",
    "const requested=new URLSearchParams(search).get('spawn');\n  if(Object.hasOwn(PREVIEW_SPOTS,requested))return {...PREVIEW_SPOTS[requested],y:PLAYER_ORIGIN_Y};");

  // The pages.
  const entry = 'campus/index.html';
  swap(entry, '<script defer src="/hub-telemetry.js"></script>', '');
  swap(entry, '<script defer src="/game-entry.js" data-game="campus"></script>', '');
  let html = text(entry);
  for (const [from, to] of [
    [/<title>[^<]*<\/title>/, '<title>인하월드 새 모습 · 폰 미리보기</title>'],
    [/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex">'],
    [/\s*<link rel="canonical" href="[^"]*">/, '']
  ]) {
    assert.equal([...html.matchAll(new RegExp(from, 'g'))].length, 1, 'Campus page: ' + from);
    html = html.replace(from, to);
  }
  // Files changed above keep the address the page asks for, but with their new revision.
  html = html.replace(/"\/((?:src|npc-factory)\/[^"?]+)\?v=[0-9a-f]{12}"/g, (_, name) => `"/${name}?v=${digest(readFileSync(join(stage, name))).slice(0, 12)}"`);
  put(entry, html);
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: world, encoding: 'utf8' }).trim();
  put('index.html', startPage(commit));
  put('404.html', page('없는 주소예요 · 인하월드 미리보기', '  <main>\n    <h1>없는 주소예요</h1>\n    <p><a href="/">첫 화면으로 돌아가기</a></p>\n  </main>'));
  put('preview/start.css', START_CSS);
  put('robots.txt', 'User-agent: *\nDisallow: /\n');
  put('_headers', HEADERS);

  const all = list(), sizes = all.map(name => statSync(join(stage, name)).size);
  assert.ok(all.length <= MOST_FILES, 'Too many files for one upload: ' + all.length);
  assert.ok(Math.max(...sizes) <= MOST_BYTES, 'A file is too large for Cloudflare Pages');
  const whole = digest(all.map(name => digest(readFileSync(join(stage, name))) + '  ' + name + '\n').join(''));
  renameSync(stage, output);
  console.log(`Built ${all.length} files, ${sizes.reduce((sum, size) => sum + size, 0)} bytes at ${output}\nsha256 of the list of files: ${whole}`);
} finally {
  rmSync(room, { recursive: true, force: true });
}
