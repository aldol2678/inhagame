// 5호관 내부 프로토타입 조립기.
// 에셋(GLB·도트)과 Three.js 번들은 저장소에 없다. Drive 인계 팩의 게임 v02.8 HTML에서 꺼내 쓴다.
//   node build.mjs <5ho-gwan-game-v02.8.html 경로> [출력 폴더=dist]
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EDITS, floorPart, gamePart } from './src/building-v01.edits.mjs';
import { horrorPart } from './src/horror-v05.0.edits.mjs';
import { tempPart } from './src/temp-zones-v01.edits.mjs';
import { gatePart } from './src/horror-gates-v05.4.edits.mjs';
import { fixPart } from './src/horror-fixes-v05.5.edits.mjs';
import { camcorderPart } from './src/horror-camcorder-v05.6.edits.mjs';
import { expandH45 } from './src/h45.edits.mjs';
import { expandH123 } from './src/h123.edits.mjs';
import { hudPart } from './src/horror-hud-v05.7.edits.mjs';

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
  { name: '5ho-gwan-game-v03.0', shell: 'shell-v03.0.html', main: 'game-v03.0.js', modules: ['kit.js', 'room532-v03.0.js', 'courtyard.js'] },
  { name: '5ho-gwan-game-v03.1', shell: 'shell-v03.1.html', main: 'game-v03.1.js', modules: ['kit.js', 'room532-v03.0.js', 'courtyard.js'] },
  { name: '5ho-gwan-game-v04.0', shell: 'shell-v04.0.html', main: 'game-v04.0.js', modules: ['kit.js', 'floor5f-v04.0.js', 'room532-v04.0.js', 'courtyard-v04.0.js'] },
  { name: '5ho-gwan-game-v04.1', shell: 'shell-v04.1.html', main: 'game-v04.1.js', modules: ['kit.js', 'floor5f-v04.1.js', 'room532-v04.0.js', 'courtyard-v04.0.js'] },
  {
    name: '5ho-gwan-b1-world-v01', shell: 'shell-world.html', main: 'b1.js', modules: ['kit.js', 'world-core.js'], title: '5호관 B1: 중앙계단에서 소강당 125호 문 앞까지',
    intro: '현장 사진 43~51번과 B1 피난계획도를 맞춰 만든 미리보기입니다. 게임과는 아직 연결하지 않았습니다. 방 안쪽은 미확인이라 문을 닫아 두었고, 높이와 물건 크기는 모식입니다.',
  },
  {
    name: '5ho-gwan-1f-atrium-v01', shell: 'shell-world.html', main: 'atrium.js', modules: ['kit.js', 'world-core.js'], title: '5남관 1층 아트리움',
    intro: '현장 사진 52~55번으로 만든 미리보기입니다. 156호 쪽과 163~167호 쪽은 안내판에서 서로 반대 방향이라 두 구역으로 나눴습니다. 두 곳을 잇는 길, 방위, 층수는 미확인이고 길이와 높이는 모식입니다.',
  },
  {
    name: '5ho-gwan-1f-world-v01', shell: 'shell-world.html', main: 'floor-1f.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts.js'], title: '5호관 1층: 5남 · 5동 · 5북',
    intro: '1층 피난계획도 세 장과 현장 사진 52~64, 70~73번을 맞춰 만든 미리보기입니다. 5서 1층은 도면이 없어 막아 두었습니다. 방 안쪽은 미확인이라 문을 닫아 두었고, 높이와 단 수는 모식입니다.',
  },
  {
    name: '5ho-gwan-2f-world-v01', shell: 'shell-world.html', main: 'floor-2f.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts.js'], title: '5호관 2층: 5서 · 5남 · 사범대 연결통로',
    intro: '2층 피난계획도 두 장과 현장 사진 74~84번을 맞춰 만든 미리보기입니다. 5동과 5북은 도면에 있는 앞부분까지만 만들었습니다. 방 안쪽은 미확인이라 문을 닫아 두었고, 높이와 단 수는 모식입니다.',
  },
  {
    name: '5ho-gwan-3f-world-v01', shell: 'shell-world.html', main: 'floor-3f.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts.js'], title: '5호관 3층: 5남',
    intro: '5남 3층 피난계획도로 만든 미리보기입니다. 3층 사진은 없어서 벽과 문, 난간 모양은 1·2층의 같은 자리 사진을 따른 모식입니다. 방 안쪽은 미확인이라 문을 닫아 두었습니다.',
  },
  {
    name: '5ho-gwan-4f-world-v01', shell: 'shell-world.html', main: 'floor-4f.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts.js'], title: '5호관 4층: 5남',
    intro: '5남 4층 피난계획도로 만든 미리보기입니다. 4층 사진은 없어서 벽과 문, 난간 모양은 1·2층의 같은 자리 사진을 따른 모식입니다. 방 안쪽은 미확인이라 문을 닫아 두었습니다.',
  },
  {
    name: '5ho-gwan-b1-world-v02', shell: 'shell-world.html', main: 'b1-v02.js', modules: ['kit.js', 'world-core.js'], title: '5호관 B1: 중앙계단에서 소강당 125호 문 앞까지',
    intro: '현장 사진 43~51번과 B1 피난계획도를 맞춰 만든 미리보기입니다. v02에서 025호 문패와 소강당 표지를 넣었습니다. 방 안쪽은 미확인이라 문을 닫아 두었고, 높이와 물건 크기는 모식입니다.',
  },
  {
    name: '5ho-gwan-1f-world-v02', shell: 'shell-world.html', main: 'floor-1f-v02.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v02.js'], title: '5호관 1층: 5남 · 5동 · 5북',
    intro: '1층 피난계획도 세 장과 현장 사진 52~64, 70~73번을 맞춰 만든 미리보기입니다. v02에서 5남 서쪽의 잘못된 승강기를 남자화장실 문으로 고치고, 서쪽 복도 폭을 도면에 맞췄습니다. 5서 1층은 도면이 없어 막아 두었습니다. 방 안쪽은 미확인이고, 높이와 단 수는 모식입니다.',
  },
  {
    name: '5ho-gwan-2f-world-v02', shell: 'shell-world.html', main: 'floor-2f-v02.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v02.js'], title: '5호관 2층: 5서 · 5남 · 사범대 연결통로',
    intro: '2층 피난계획도 두 장과 현장 사진 74~84번을 맞춰 만든 미리보기입니다. v02에서 잘못된 승강기를 화장실 문으로 고치고, 서쪽 끝 배치와 복도 폭을 3층 도면의 같은 자리에 맞췄습니다. 5동과 5북은 앞부분까지만 만들었습니다. 방 안쪽은 미확인이고, 높이와 단 수는 모식입니다.',
  },
  {
    name: '5ho-gwan-3f-world-v02', shell: 'shell-world.html', main: 'floor-3f-v02.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v02.js'], title: '5호관 3층: 5남',
    intro: '5남 3층 피난계획도와 공사도면, 5서 3층 평면도로 만든 미리보기입니다. v02에서 잘못된 승강기를 화장실 문으로 고치고, 서쪽 끝 배치와 복도 폭을 도면에 맞췄습니다. 3층 사진은 없어서 벽과 문, 난간 모양은 1·2층을 따른 모식입니다.',
  },
  {
    name: '5ho-gwan-4f-world-v02', shell: 'shell-world.html', main: 'floor-4f-v02.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v02.js'], title: '5호관 4층: 5남',
    intro: '5남 4층 피난계획도로 만든 미리보기입니다. v02에서 잘못된 승강기를 없애고, 서쪽 끝 배치와 복도 폭을 3층 도면의 같은 자리에 맞췄습니다. 4층 사진은 없어서 벽과 문, 난간 모양은 1·2층을 따른 모식입니다.',
  },
  {
    name: '5ho-gwan-1f-world-v03', shell: 'shell-world.html', main: 'floor-1f-v03.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v02.js'], title: '5호관 1층: 5남 · 5동 · 5북',
    intro: '1층 피난계획도 세 장과 현장 사진 52~64, 70~73번을 맞춰 만든 미리보기입니다. v03에서 5동 남쪽 방의 칸막이와 문 자리를 도면에 맞추고, 화학 전공 유리벽 끝의 문을 넣었습니다. 5서 1층은 도면이 없어 막아 두었습니다. 방 안쪽은 미확인이고, 높이와 단 수는 모식입니다.',
  },
  {
    name: '5ho-gwan-2f-world-v03', shell: 'shell-world.html', main: 'floor-2f-v03.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js'], title: '5호관 2층: 5서 · 5남 · 사범대 연결통로',
    intro: '2층 피난계획도 두 장과 현장 사진 74~84번을 맞춰 만든 미리보기입니다. v03에서 도면에 있던 두 짝 문 세 곳을 넣고, 5동 201호 묶음과 205A를 도면대로 나눴습니다. 5동과 5북은 앞부분까지만 만들었습니다. 방 안쪽은 미확인이고, 높이와 단 수는 모식입니다.',
  },
  {
    name: '5ho-gwan-3f-world-v03', shell: 'shell-world.html', main: 'floor-3f-v03.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js'], title: '5호관 3층: 5남 · 5서',
    intro: '5남 3층 피난계획도와 공사도면, 5서 3층 평면도(2005년)로 만든 미리보기입니다. v03에서 5서 3층을 북쪽 끝까지 넓혔습니다. 5서는 2005년 도면이라 지금과 다를 수 있습니다. 3층 사진은 없어서 벽과 문, 난간 모양은 1·2층을 따른 모식입니다.',
  },
  {
    name: '5ho-gwan-4f-world-v03', shell: 'shell-world.html', main: 'floor-4f-v03.js', modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js'], title: '5호관 4층: 5남',
    intro: '5남 4층 피난계획도로 만든 미리보기입니다. v03에서 5서 복도 입구의 방화문과 서쪽 계단 앞 문을 넣었습니다. 4층 사진은 없어서 벽과 문, 난간 모양은 1·2층을 따른 모식입니다.',
  },
  {
    name: '5ho-gwan-building-v01', shell: 'shell-building-v01.html', main: 'building-v01.js', title: '5호관 통합: 1층부터 5층까지',
    modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js', 'building-stairs-v01.js', 'floor-1f-v03.js', 'floor-2f-v03.js', 'floor-3f-v03.js', 'floor-4f-v03.js', 'floor5f-v04.0.js', 'room532-v04.0.js', 'floor-5f-b01.js'],
    part: (f, text) => EDITS[f] ? floorPart(f, text) : /^(floor5f|room532)-/.test(f) ? gamePart(f, text) : text,
    intro: '따로 있던 1~4층 월드와 게임의 5층을 계단으로 이은 미리보기입니다. 이은 계단에는 확인·추정을 표시했고, 이어지는지 모르는 계단은 막아 두었습니다. 5층은 남서쪽만 있습니다. 층 높이와 단 높이는 모식이고, 지하 1층은 따로 있습니다.',
  },
  { // 통합판 위에서 도는 공포 게임. 규칙은 게임 v04.1, 자리와 숫자는 horror-data-v05.0.js
    name: '5ho-gwan-horror-v05.0', shell: 'shell-horror-v05.0.html', main: 'horror-v05.0.js', title: '5호관: 없는 복도 v05.0 (1층부터 5층까지)',
    modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js', 'building-stairs-v01.js', 'floor-1f-v03.js', 'floor-2f-v03.js', 'floor-3f-v03.js', 'floor-4f-v03.js', 'floor5f-v04.0.js', 'room532-v04.0.js', 'floor-5f-b01.js', 'building-v01.js', 'horror-data-v05.0.js'],
    part: horrorPart,
    intro: '건물은 도면과 현장 사진을 보고 만든 모식입니다. 이어지는지 확인하지 못한 계단은 막아 두었고, 5층은 남서쪽만 있으며, 532호 말고는 방 안에 들어갈 수 없습니다.',
  },
  { // v05.0에 콘텐츠 기획의 첫 묶음 「건물 한 바퀴」를 얹은 것
    name: '5ho-gwan-horror-v05.1', shell: 'shell-horror-v05.1.html', main: 'horror-v05.1.js', title: '5호관: 없는 복도 v05.1 (건물 한 바퀴)',
    modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js', 'building-stairs-v01.js', 'floor-1f-v03.js', 'floor-2f-v03.js', 'floor-3f-v03.js', 'floor-4f-v03.js', 'floor5f-v04.0.js', 'room532-v04.0.js', 'floor-5f-b01.js', 'building-v01.js', 'horror-data-v05.1.js'],
    part: horrorPart,
    intro: '이 이야기는 지어낸 것이며 실제 인물, 사건과 관계가 없습니다. 건물은 도면과 현장 사진을 보고 만든 모식이고, 이어지는지 확인하지 못한 계단은 막아 두었습니다. 532호 말고는 방 안에 들어갈 수 없습니다.',
  },  { // v05.1에 묶음 2(불빛잡이, 마지막 줄)를 얹은 것
    name: '5ho-gwan-horror-v05.2', shell: 'shell-horror-v05.2.html', main: 'horror-v05.2.js', title: '5호관: 없는 복도 v05.2 (불빛과 뒷줄)',
    modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js', 'building-stairs-v01.js', 'floor-1f-v03.js', 'floor-2f-v03.js', 'floor-3f-v03.js', 'floor-4f-v03.js', 'floor5f-v04.0.js', 'room532-v04.0.js', 'floor-5f-b01.js', 'building-v01.js', 'horror-data-v05.2.js', 'ghost-art-v05.2.js', 'ghost-sound-v05.2.js'],
    part: horrorPart,
    intro: '이 이야기는 지어낸 것이며 실제 인물, 사건과 관계가 없습니다. 건물은 도면과 현장 사진을 보고 만든 모식이고, 이어지는지 확인하지 못한 계단은 막아 두었습니다. 532호 말고는 방 안에 들어갈 수 없습니다.',
  },
  { // v05.2에 임시 구역(근거 없음)을 끼운 것. 본체와 셸은 v05.2의 것을 그대로 읽고 temp-zones-v01.edits.mjs의 줄만 바꾼다
    name: '5ho-gwan-horror-v05.3', shell: 'shell-horror-v05.2.html', main: 'horror-v05.2.js', title: '5호관: 없는 복도 v05.3 (임시 구역)', whole: true,
    modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js', 'building-stairs-v01.js', 'floor-1f-v03.js', 'floor-2f-v03.js', 'floor-3f-v03.js', 'floor-4f-v03.js', 'floor5f-v04.0.js', 'room532-v04.0.js', 'floor-5f-b01.js', 'building-v01.js', 'horror-data-v05.2.js', 'ghost-art-v05.2.js', 'ghost-sound-v05.2.js', 'b1-v02.js', 'temp-zones-v01.js'],
    part: tempPart,
    intro: '이 이야기는 지어낸 것이며 실제 인물, 사건과 관계가 없습니다. 건물은 도면과 현장 사진을 보고 만든 모식입니다. 이름에 "임시"가 붙은 곳은 자료가 없어 지어낸 구조라 실제와 다릅니다. 532호와 소강당 말고는 방 안에 들어갈 수 없습니다.',
  },
  { // v05.3의 계단을 모두 잇고(맵: stairs-open-v01), 게임 쪽에서 기믹으로 막은 것(horror-gates-v05.4)
    name: '5ho-gwan-horror-v05.4', shell: 'shell-horror-v05.2.html', main: 'horror-v05.2.js', title: '5호관: 없는 복도 v05.4 (막힌 계단)', whole: true,
    modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js', 'building-stairs-v01.js', 'floor-1f-v03.js', 'floor-2f-v03.js', 'floor-3f-v03.js', 'floor-4f-v03.js', 'floor5f-v04.0.js', 'room532-v04.0.js', 'floor-5f-b01.js', 'building-v01.js', 'horror-data-v05.2.js', 'ghost-art-v05.2.js', 'ghost-sound-v05.2.js', 'b1-v02.js', 'temp-zones-v01.js', 'stairs-open-v01.js', 'sogang-hall-v01.js', 'horror-gates-v05.4.js'],
    part: gatePart,
    intro: '이 이야기는 지어낸 것이며 실제 인물, 사건과 관계가 없습니다. 건물은 도면과 사진을 보고 만든 모식입니다. 이름에 "임시"가 붙은 곳은 지어낸 구조라 실제와 다르고, 막힌 계단은 게임의 설정입니다. 방은 532호와 소강당만 들어갈 수 있습니다.',
  },
  { // v05.4에 검수에서 나온 세 가지를 고친 것(horror-fixes-v05.5)
    name: '5ho-gwan-horror-v05.5', shell: 'shell-horror-v05.2.html', main: 'horror-v05.2.js', title: '5호관: 없는 복도 v05.5 (막힌 계단)', whole: true,
    modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js', 'building-stairs-v01.js', 'floor-1f-v03.js', 'floor-2f-v03.js', 'floor-3f-v03.js', 'floor-4f-v03.js', 'floor5f-v04.0.js', 'room532-v04.0.js', 'floor-5f-b01.js', 'building-v01.js', 'horror-data-v05.2.js', 'ghost-art-v05.2.js', 'ghost-sound-v05.2.js', 'b1-v02.js', 'temp-zones-v01.js', 'stairs-open-v01.js', 'sogang-hall-v01.js', 'horror-gates-v05.4.js', 'horror-fixes-v05.5.js'],
    part: fixPart,
    intro: '이 이야기는 지어낸 것이며 실제 인물, 사건과 관계가 없습니다. 건물은 도면과 사진을 보고 만든 모식입니다. 이름에 "임시"가 붙은 곳은 지어낸 구조라 실제와 다르고, 막힌 계단은 게임의 설정입니다. 방은 532호와 소강당만 들어갈 수 있습니다.',
  },
  { // v05.6: camera HUD, same v05.5 gameplay
    name: '5ho-gwan-horror-v05.6', shell: 'shell-horror-v05.2.html', main: 'horror-v05.2.js', title: '5호관: 없는 복도 v05.6 (캠코더 HUD)', whole: true,
    modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js', 'building-stairs-v01.js', 'floor-1f-v03.js', 'floor-2f-v03.js', 'floor-3f-v03.js', 'floor-4f-v03.js', 'floor5f-v04.0.js', 'room532-v04.0.js', 'floor-5f-b01.js', 'building-v01.js', 'horror-data-v05.2.js', 'ghost-art-v05.2.js', 'ghost-sound-v05.2.js', 'b1-v02.js', 'temp-zones-v01.js', 'stairs-open-v01.js', 'sogang-hall-v01.js', 'horror-gates-v05.4.js', 'horror-fixes-v05.5.js'],
    part: camcorderPart,
    intro: '이 이야기는 지어낸 것이며 실제 인물, 사건과 관계가 없습니다. 건물은 도면과 사진을 보고 만든 모식입니다. 이름에 "임시"가 붙은 곳은 지어낸 구조라 실제와 다르고, 막힌 계단은 게임의 설정입니다. 방은 532호와 소강당만 들어갈 수 있습니다.',
  },
  { // v05.6에서 서로 가리던 글, 지도, 신호의 자리를 나눈 것(horror-hud-v05.7)
    name: '5ho-gwan-horror-v05.7', shell: 'shell-horror-v05.2.html', main: 'horror-v05.2.js', title: '5호관: 없는 복도 v05.7 (캠코더 HUD)', whole: true,
    modules: ['kit.js', 'world-core.js', 'floor-kit.js', 'floor-parts-v03.js', 'building-stairs-v01.js', 'floor-1f-v03.js', 'floor-2f-v03.js', 'floor-3f-v03.js', 'floor-4f-v03.js', 'floor5f-v04.0.js', 'room532-v04.0.js', 'floor-5f-b01.js', 'building-v01.js', 'horror-data-v05.2.js', 'ghost-art-v05.2.js', 'ghost-sound-v05.2.js', 'b1-v02.js', 'temp-zones-v01.js', 'stairs-open-v01.js', 'sogang-hall-v01.js', 'horror-gates-v05.4.js', 'horror-fixes-v05.5.js'],
    part: hudPart,
    intro: '이 이야기는 지어낸 것이며 실제 인물, 사건과 관계가 없습니다. 건물은 도면과 사진을 보고 만든 모식입니다. 이름에 "임시"가 붙은 곳은 지어낸 구조라 실제와 다르고, 막힌 계단은 게임의 설정입니다. 방은 532호와 소강당만 들어갈 수 있습니다.',
  },
];
const h123 = { ...targets.at(-1), name: '5ho-gwan-horror-v05.8', title: '5호관: 없는 복도 v05.8 — 야간 순찰', h123: true };
const h45 = { ...h123, name: '5ho-gwan-horror-v05.9', title: '5호관: 없는 복도 v05.9 — 먼저 도착한 나', h45: true };
for (const t of process.argv.includes('--h45') ? [h45] : process.argv.includes('--h123') ? [h123] : [...targets, h123, h45]) {
  const expand = t.h45 ? expandH45 : expandH123;
  const read = (f) => t.whole ? t.part(f, src(f)) : src(f); // whole: 본체와 셸에도 바꿔 끼우는 줄이 있다
  const raw = read(t.main).replace('%%MODULES%%', () => t.modules.map((f) => t.part ? t.part(f, src(f)) : src(f)).join('\n\n'));
  const game = (t.h123 ? expand('game', raw) : fill(raw)) + '\n';
  const page = (t.h123 ? expand('shell', read(t.shell)) : read(t.shell)).replaceAll('%%TITLE%%', t.title || '').replace('%%INTRO%%', t.intro || '').replace('%%VENDOR%%', () => vendor).replace('%%GAME%%', () => game) + '\n';
  if (/%%(TITLE|INTRO|VENDOR|GAME|MODULES)%%/.test(page)) throw new Error('채우지 않은 자리표시자가 남았습니다');
  if (/%%\w+/.test(page.slice(page.indexOf(game)))) throw new Error('채우지 않은 자리표시자가 남았습니다');
  writeFileSync(join(out, `${t.name}.game.js`), game);
  writeFileSync(join(out, `${t.name}.html`), page);
  console.log(`${t.name}.html ${Buffer.byteLength(page)} bytes  sha256 ${createHash('sha256').update(page).digest('hex').slice(0, 16)}`);
}
