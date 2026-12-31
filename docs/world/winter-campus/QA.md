# 인수 시험 · 한 캠퍼스에서 세 사람이 본 장면

[의뢰서](README.md) · [구현 메모](IMPLEMENTATION.md)

## 먼저 구분할 증거

- **원본에서 확인한 것** · #543 `a581cd89`에서 아래 지형 확인과 선별 Node 검사 220건, 실시간 서버 단위 검사 65건을 실행했다. 이 수치는 기존 기능의 비교 기준이다. 새 구현의 결과와 분리해 기록한다.
- **구현 후 새로 확인할 것** · 전체 캠퍼스를 실행한 서로 다른 합성 계정 세 개를 같은 겨울 구역에 둔다. 실제 클라이언트 입력, 위치 전파, 화면 변화로 판정한다. 한 브라우저의 독립 컨텍스트 세 개도 가능하다. 서로 다른 물리 기기 세 대로 표기하지 않는다.
- `live-worker/tests/runtime/winter-browser.mjs`는 `/fixture`에 시험 장면을 만든다. 이 검사, 별도 경기 결과, 좌표만 쏜 소켓 시험, 단일 스크린샷은 각각 보조 증거로 쓴다. 플레이 판정에는 전체 캠퍼스가 필요하다.

## 재현 가능한 야외 표본

저장소 루트에서 아래 Bash 블록을 실행한다. 단위는 게임 내부 좌표다. 중앙 잔디광장 `AREA_CENTRAL_LAWN`에서 x=6, z=-24 → -30은 내리막, z=-30 → -38은 평지다. 원본의 두 외형에서 0.25 간격으로 **각 57개** 지점을 조회했다. 반경 0.62의 보행 형태를 가정한 지면·수면·공간·구간 이동 검사다. 실제 썰매 크기나 속도, 카메라, 원격 동기화를 증명하지 않는다.

```bash
(
cd apps/world || exit 1
node --input-type=module <<'NODE'
import assert from 'node:assert/strict'
import { createSolids } from './src/anime-canal/solids.js'
import { roadviewGroundHeight as height } from './src/roadview-layout.js'
import { canOccupy, moveAroundObstacles } from './src/world-collision.js'
import { getPlaceZoneAt } from './src/place-zone-registry.js'
import { overPondWater } from './src/landmark-detail-layout.js'
import { WALK_SHAPE, PLAYER_ORIGIN_Y } from './src/player-dimensions.js'

const probe = { ...WALK_SHAPE, radius: 0.62 }
const pos = (x,z) => ({ x, z, y: PLAYER_ORIGIN_Y + height(x,z) })
let p = pos(6,-24)
const solids = createSolids({ hills: true, getPlayerPosition: () => p })
for (const look of ['today','anime']) {
  p = pos(6,-24)
  solids.setActive(look === 'anime')
  const h = []
  for (let i = 0; i <= 56; i++) {
    p = pos(6, -24-i/4)
    h.push(p.y-PLAYER_ORIGIN_Y)
    assert.equal(getPlaceZoneAt(p)?.id, 'AREA_CENTRAL_LAWN')
    assert.ok(!overPondWater(p.x,p.z) && canOccupy(p,probe))
    if (i < 56) {
      const q = moveAroundObstacles(p,0,-0.25,undefined,probe)
      assert.ok(Math.hypot(q.x-p.x,q.z-p.z+0.25) < 1e-5)
    }
  }
  assert.ok(h[0]-h[24] > 0.35)
  assert.ok(h.slice(1,25).every((v,i) => v < h[i]))
  assert.ok(h.slice(24).every(v => Math.abs(v-h[24]) < 1e-5))
  console.log(look, h.length, [0,12,24,56].map(i => h[i].toFixed(4)))
}
solids.destroy()
NODE
)
```

원본에서는 두 외형 모두 z=-24, -27, -30, -38에서 각각 `0.3857, 0.2124, 0.0000, 0.0000`이 나온다. 지형이 바뀌었다면 해당 버전에서 안전한 대체 표본을 재측정하고 증거를 남긴다. 이 좌표는 테스트에만 사용한다. 별도 월드 경사로를 만들거나 좌표별 보정을 하드코딩하지 않는다.

## 핵심 시연 순서

1. 실제 캠퍼스 빌드를 연다. A·B·C가 서로 보이는지, 세 계정이 같은 겨울 구역인지 확인한다. 자동화로 시작 위치를 맞춰도 이후 동작은 실제 입력으로 수행한다. A와 B만 눈싸움을 켠다. C는 걷기만 한다.
2. A가 (6, -24) 근처에서 탑승한다. B는 경로 옆에서 조준하고 C는 두 사람을 한 시야에 둔다. 출발 전·활주 중·하차 후 A 본체의 좌표와 B·C에 보이는 위치를 기록한다.
3. B가 A의 진행 방향으로 한 발 던진다. 빗나가면 피격이 없어야 한다. 다시 명중시키고 발사·착탄·한 번의 반응이 세 시점에서 일치하는지 확인한다. B가 C에게도 던져 C의 조작·카메라에 영향이 없는지 확인한다.
4. A는 제동하고 내린 뒤 같은 위치에서 걸어간다. C가 본 썰매도 사라진다. 이어서 B가 실제 엄폐물 너머로 던져 벽 앞에서 눈이 터지는지 확인한다.
5. 두 번째로 안전한 다른 야외 구역을 골라 탑승·하차와 자유 투척을 반복한다. 구역명·좌표와 실패 여부를 적는다.

## 회귀 및 실패 판정

| ID | 실행 | 합격 근거 |
| --- | --- | --- |
| W01 | 혼자 탑승·투척, 이어서 A/B/C 시연 | 본체 좌표가 이동하고 구경꾼 화면에 같은 동작이 나타난다. 경기장·대기열·장면 전환·복제 본체 없음 |
| W02 | 같은 초기 속도로 내리막·평지·오르막에 밀기 입력 없이 진입 | 같은 경과 시간에 내리막이 평지보다 빠르고 오르막은 더 느리다. 내리막에서 가속, 평지에서 최종 정지. 속도·위치 표본 첨부 |
| W03 | 경사와 건물 모서리, 물가, 계단 및 제동·하차를 낮은 FPS와 일반 FPS에서 비교 | 관통·급발진·낙하·부유·출발점 복귀가 없다. 하차 직후 보행과 원격 자세 정상 |
| W04 | 빈 바닥, 빗맞힘, 정면 명중, 얇은 장애물, 카메라만 벽 밖인 상태 | 첫 접촉에서 끝난다. 매 발의 착탄은 한 번, 피격은 최대 한 번. 사람 뒤로 날아간 눈이 자동으로 돌아오지 않는다. |
| W05 | 비참여, 동의 철회, 차단, 같은 계정 두 탭, 구역 불일치 | 비참여자와 차단 상대에 대한 피격 없음. 다른 구역·일반 채널에 누출 없음. 점수·재화·보상 변화 없음 |
| W06 | 출발 직후 늦은 입장, 새로고침, 소켓 교체, 중복/역순 이벤트, 종료 예행 | 최신 탑승 표시 복원 또는 안전한 해제. 유령·재발사·이전 방 명령·입력 잠금 잔류 없음 |
| W07 | PC 포인터 잠금/해제, 키보드 채팅, 모바일 양손 조작, 터치 취소·백그라운드 복귀 | 한 입력당 한 동작. 조준을 취소하면 발사되지 않는다. 걸음·카메라·버튼 입력이 서로 끊기지 않는다. 한국어 안내가 읽히고 가리지 않는다. |
| W08 | 눈사람 제작·축제·기존 경기, 기존 탈것, 일반 복귀, 후문 자동 이동, 인경호 촬영 및 앨범 저장 | 원래 경로를 끝까지 실행 가능. 사진·저장과 자동 이동 입력이 동작한다. 기존 사용자 데이터에 변화 없음 |
| W09 | 두 외형, 구버전 수신자, 연속 발사, 메뉴 반복, 여러 차례 일반↔겨울 | 썰매가 용으로 표시되지 않는다. 이벤트·효과·HUD 중복, 계속 증가하는 활성 객체, 콘솔 예외, 입력 제한 초과 없음. 동일한 환경의 전후 프레임 시간과 메시지 수 기록 |

W01–W04의 실제 캠퍼스 증거가 없으면 세계 내 플레이는 미확인이다. 하나라도 재현 가능한 오류가 있으면 해당 행은 실패로 남긴다. 화면만 그럴듯하거나 기존 경기에서 승리해도 대체할 수 없다.

## 실행 명령과 보고

저장소 루트, Bash, Node.js 22.12 이상에서 시작한다. 설치가 필요한 경우 각 프로젝트의 잠금 파일을 사용한다. 아래는 기존 검사와 정적 빌드 예시다. 새 자동 검사와 전체 캠퍼스 3인 실행 명령은 구현자가 PR에 추가한다.

```bash
node --test apps/world/tests/{winter-*,world-channels,online-live,online-protocol,campus-controls,mobility-*,photo-mounted,inkyung-photo-point,player-auto-move,world-auto-move}.test.mjs
(cd apps/world/live-worker && npm test)
# 설치가 필요하면 apps/world/live-worker와 apps/world/tests/browser에서 각각 npm ci
(cd apps/world/live-worker && npm run test:runtime)
(cd apps/world/live-worker && npm run test:winter)
node apps/world/scripts/build-cloudflare-live.mjs "$(mktemp -d)/site"
node apps/world/scripts/verify-cloudflare-live.mjs
```

- `live-worker/tools/local-stack.mjs`의 합성 로그인·로컬 workerd·공개 빌드를 우선 사용한다. 전체 장면을 여는 시험을 추가한다. QA 전용 우회나 고정 계정을 제품 코드에 넣지 않는다.
- 데스크톱과 터치 브라우저에서 각각 확인한다. 후속 웹 프리뷰 실기기 대상은 Galaxy S24·Galaxy A 시리즈 1종·iPhone 1종이다. 각 기기에서 탑승, 조향, 하차, 이동하며 조준, 투척, 취소와 상대 화면을 확인한다. 실행 권한이나 환경이 없으면 미실행으로 남긴다.
- 각 행에 `ID / 구현 SHA와 실행 빌드 / 기기·OS·브라우저 / 시각 / 조작 / 기대 / 관측 / 통과·실패·미확인 / 증거`를 기록한다. 시점별 짧은 녹화 또는 연속 캡처와 비식별 좌표·투척 사건 기록을 함께 남긴다. 접속 토큰·회원 정보·원문 로그는 PR에 넣지 않는다.
