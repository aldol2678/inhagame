// 5호관 내부 프로토타입 조립기.
// 에셋(GLB·도트)과 Three.js 번들은 저장소에 없다. Drive 인계 팩의 게임 v02.8 HTML에서 꺼내 쓴다.
//   node build.mjs <5ho-gwan-game-v02.8.html 경로> [출력 폴더=dist]
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_SHA256 = '774be74bec0fb78312c9086cb3f729ccfff652c529b0c8ba04a8d4e76d8e82a6';
const here = dirname(fileURLToPath(import.meta.url));
const [basePath, outArg] = process.argv.slice(2);
if (!basePath) { console.error('사용법: node build.mjs <5ho-gwan-game-v02.8.html> [출력 폴더]'); process.exit(2); }
const base = readFileSync(resolve(basePath));
const sha = createHash('sha256').update(base).digest('hex');
if (!sha.startsWith(BASE_SHA256)) { console.error(`원본 해시가 다릅니다: ${sha}`); process.exit(2); }
const html = base.toString('utf8');

const open = '<script type="module">\n';
const gameStart = html.indexOf('// 5호관: 없는 복도 — 게임 v02.8');
const vendor = html.slice(html.indexOf(open) + open.length, gameStart).trimEnd();
const b64 = (name) => {
  const m = html.slice(gameStart).match(new RegExp(`(?:\\b${name}: |const ${name} = )'([^']{800,})'`));
  if (!m) throw new Error(`에셋을 찾지 못했습니다: ${name}`);
  return m[1];
};
const src = (f) => readFileSync(join(here, 'src', f), 'utf8').trimEnd();
const fill = (text) => text.replace(/%%B64:(\w+)%%/g, (_, n) => b64(n));

const out = resolve(outArg || join(here, 'dist'));
mkdirSync(out, { recursive: true });
const targets = [
  { name: '5ho-gwan-game-v02.9', shell: 'shell-v02.9.html', main: 'game-v02.9.js', modules: ['kit.js', 'room532.js', 'courtyard.js'] },
];
for (const t of targets) {
  const game = fill(src(t.main).replace('%%MODULES%%', () => t.modules.map(src).join('\n\n'))) + '\n';
  const page = src(t.shell).replace('%%VENDOR%%', () => vendor).replace('%%GAME%%', () => game) + '\n';
  if (/%%\w+/.test(page.slice(page.indexOf(game)))) throw new Error('채우지 않은 자리표시자가 남았습니다');
  writeFileSync(join(out, `${t.name}.game.js`), game);
  writeFileSync(join(out, `${t.name}.html`), page);
  console.log(`${t.name}.html ${Buffer.byteLength(page)} bytes  sha256 ${createHash('sha256').update(page).digest('hex').slice(0, 16)}`);
}
