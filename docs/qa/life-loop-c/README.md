# 생활 실습 C 검수 기록

[개발 패킷 #547](https://github.com/aldol2678/inhagame/pull/547) · [구현 초안 #548](https://github.com/aldol2678/inhagame/pull/548)

기준은 `origin/main`의 `04656e0563ad101818d9d3d29d5d77c2983cc450`, 최초 구현은 `b74b832d477d11bde17ae54afcb4d8025c6a84f8`이다. 최종 검사 SHA는 구현 PR 본문에 기록한다. 패킷 브랜치를 가져와 병합하지 않았다.

## 플레이와 검사 환경

저장소 루트에서 `node apps/world/dev-server.mjs`로 로컬 서버를 시작하고 [생활 실습](http://127.0.0.1:8080/campus/?life=loop&look=anime)에 들어간다. 일반 캠퍼스에서는 생활 실습을 켜지 않는다. 실습 가방과 방 배치는 이 브라우저에만 저장된다. 같은 원점에서는 한 탭만 쓸 수 있다.

1. 정문에서 상단 목표의 화살표를 따라 중앙 잔디광장으로 간다. 섬유풀에서 F 또는 화면 채집 버튼을 길게 누른다. 4개를 모아 작업대에서 직물 2개와 쿠션 1개를 만든다.
2. 제1생활관 로비에서 내 방으로 들어가 쿠션을 놓는다. 가까이서 다시 선택하고 X로 회수한다. B 또는 상단 목표를 누르고 가방에서 탁상 액자 만들기를 고른다.
3. 실습용 통나무와 철광석에서 각각 1.8초씩 채집한다. 각 지점은 60초 후 재생된다. 목재와 철물 하나씩을 작업대에서 빈 액자 한 개로 바꾼다.
4. 방 오른쪽 책상 앞에서 액자를 선택한다. Z로 자리를 바꾸고 R로 돌린 뒤 F로 놓는다. 전시물 목록에서 액자를 고르고 캠퍼스 그림을 누른다. 그림만 빼거나 X로 빈 액자를 가방에 넣을 수 있다.

### 재현

Node 24.22.3과 저장소에 고정된 Playwright를 사용했다. 브라우저 검사는 저장소의 로컬 서버를 임의의 루프백 포트에서 실행한다. 낮·맑음으로 고정하고 외부 연결을 차단한다. 계정 검사는 합성 응답을 사용한다.

```bash
node --test --test-concurrency=2 apps/world/tests/life-loop-*.test.mjs \
  apps/world/tests/{campus-journal,campus-lake,furniture-layout}.test.mjs
(cd apps/world/tests/browser && npm ci && npx playwright install chromium)

export WORLD_SMOKE_DISABLE_WEBGPU=1 WORLD_SMOKE_TIMEOUT_MS=300000
b=apps/world/tests/browser
LIFE_LOOP_REPEAT=1 node "$b/life-loop-smoke.mjs" pc frame
node "$b/life-loop-smoke.mjs" phone frame
node "$b/life-loop-smoke.mjs" pc frame classic

node "$b/life-loop-smoke.mjs" pc
node "$b/life-loop-smoke.mjs" phone
node "$b/life-loop-smoke.mjs" account
node "$b/life-loop-windows-smoke.mjs"
node "$b/life-loop-two-tabs-harvest-smoke.mjs"
node "$b/life-loop-regression-smoke.mjs"
```

- `pc frame`과 `phone frame`은 각각 새 프로필에서 시작한다. Playwright가 W 키와 마우스 또는 터치 조이스틱과 화면 버튼을 조작한다. 카메라는 표시된 화살표 또는 다음 지점에 맞춰 회전한다. 플레이어 위치와 재료, 장부를 설정하지 않는다. 사람의 첫 사용자 관찰과 실기기 측정은 하지 않았다.
- `classic`은 기본 외형에서 두 채집 지점만 확인한다. `account`의 합성 재료, `windows`의 직접 채집 처리, `two-tabs`의 식물 옆 시작은 별개의 경계 검사다.
- 결과는 저장소 루트의 `test-results/life-loop/{pc-frame,phone-frame,pc-classic,pc,phone,account}`, 두 탭 및 회귀 검사는 `apps/world/test-results/life-loop/{windows,two-tabs,regression}`에 남는다. 실행 명령과 통과 여부는 구분한다.

### 느린 소프트웨어 렌더러에서 재현하기

GPU가 없는 Linux에서 Playwright의 Chromium headless shell과 Mesa llvmpipe를 사용했다. 위 명령을 실행하기 전에 필요에 따라 다음을 적용한다.

```bash
export LIFE_LOOP_MESA=1 LIFE_LOOP_LOW=timer LP_NUM_THREADS=3
export LIBGL_ALWAYS_SOFTWARE=1 EGL_PLATFORM=surfaceless
# 비교용 기준 커밋을 별도 작업 트리에 둔 경우
LIFE_LOOP_BEFORE=/path/to/baseline/apps/world node apps/world/tests/browser/life-loop-smoke.mjs pc frame
# 지정한 단계에서만 캡처하되 플레이와 검사는 모두 실행
LIFE_LOOP_SHOTS='^(placed|ore-hold|log-hold|desk-preview|pond-picker|reload|returned)$' \
  node apps/world/tests/browser/life-loop-smoke.mjs phone frame
```

- `LIFE_LOOP_LOW=timer`는 그래픽 품질을 매우 낮음, 시야를 짧게 설정한다. PlayCanvas의 업데이트는 현재 시각을 사용해 40ms 타이머로 요청한다. 이동 중의 3D 그리기 횟수를 줄이고 캡처 시 다시 그린다. 캐릭터 이동, 지형 충돌, 채집 시간, 재생과 장부는 그대로 실행한다. 1.5초 이상 멈춰 게임이 채집을 취소하면 재고와 영수증이 그대로인지 확인하고 버튼을 놓았다가 다시 누른다. 이 측정값으로 일반 기기의 프레임률이나 사람의 소요 시간을 추정할 수 없다.
- 실습을 끈 검사에서도 수백 개의 초기 리소스를 불러오는 동안 `GET /api/world-time`이 3초 안에 완료되지 않아 Chromium의 `ERR_ABORTED`가 기록됐다. 초기 터치 완주도 이 요청 한 건으로 명령이 실패했다. 소프트웨어 타이머 모드에서는 이 GET에 한해 로컬 서버의 `worldTimePayload` 규격과 실제 `Date.now()` 값을 페이지 안에서 돌려준다. 일반 실행과 `LIFE_LOOP_HTTP_CLOCK=1`은 로컬 HTTP를 사용한다. 요청 실패 검사와 게임의 제한 시간은 변경하지 않았다.
- 전체 캠퍼스 플레이의 캐릭터는 모두 정문에서 출발한다. 조작 자동화가 카메라 방향을 정하며, 장소를 직접 지정해 걷는 구간과 화살표만 따라 걷는 구간을 구분했다. 커밋한 화면은 브라우저 캡처를 JPEG로 변환한 것이다. 그림 도안은 기존 공개 풍경을 사용한다.

## 주요 발견과 수정

| 발견 | 조치와 재검사 |
| --- | --- |
| 정문에서 섬유풀 화살표를 따라가면 이름표만 보이고 채집 버튼이 없었다. | [기준 화면](pc-stop-before.jpg)에서 약 (27.3, −82.5)에 멈췄다. 첫 섬유풀까지 약 4.3m로 채집 반경 1.25m 밖이었다. [구현 화면](pc-stop-after.jpg)은 약 (30.3, −81.3)에서 ‘섬유 채집 (길게)’가 표시된다. 안내 완료 판정에 실제 조작 반경을 적용하고 건물과 실습 시설을 우회한다. |
| 작업대와 섬유풀의 범위가 겹치면 F가 채집을 먼저 선택하는데 작업대 화살표는 사라졌다. | `387dc61`에서 (35.82, −77.24)의 풀이 준비된 경우와 재생 중인 경우를 각각 검증했다. 직물과 액자 제작 단계 모두 F가 작업대를 가리켜야 안내가 끝난다. |
| 입력창과 IME 조합 중에도 제작 단축키가 동작할 수 있었다. | `5688ca3`에서 입력 중 F·Esc를 패널이 가져가지 않도록 수정했다. 이전 방의 버튼으로 방문한 방을 바꿀 수 없는지도 검사했다. |
| 액자 재료를 갖춘 상태에서 직물을 하나 짰는데 직물 두 개가 모였다는 메시지가 떴다. | `387dc61`에서 실제 수량과 추천 레시피를 함께 확인한다. 수정 전 실패한 패널 회귀 검사는 수정 후 통과했다. |
| 마우스 잠금 안내가 책상 앞 F 버튼과 겹쳤다. | `387dc61`에서 PC 안내를 탑승 버튼 위로 옮겼다. 캡처 시 두 영역의 교차를 검사한다. |

## 수량 대조

PC 1280×720에서 가방이 빈 상태로 시작해 두 번 제작했다. 첫 쿠션은 이동·회수한 뒤 계속 가방에 1개였다. 아래는 실제 플레이의 상태와 각 단계에서 확인한 수량이다.

| 단계 | 목재 | 철물 | 가방 액자 | 방 액자 | 연결된 그림 |
| --- | ---: | ---: | ---: | ---: | --- |
| [직물 두 개](pc-woven.jpg) → [쿠션 회수](pc-cushion-bag.jpg) | 0 | 0 | 0 | 0 | 없음 |
| [철물 부족](pc-missing.jpg)과 채광 취소 | 1 | 0 | 0 | 0 | 없음 |
| [작업대 미리보기](pc-recipe.jpg) 취소 | 1 | 1 | 0 | 0 | 없음 |
| [제작 확정](pc-crafted.jpg), 책상에서 먼 위치 거절 | 0 | 0 | 1 | 0 | 없음 |
| 빈 액자 배치 | 0 | 0 | 0 | 1 | 없음 |
| 인경호 전시 → 방 왕복 → [새로고침](pc-reload.jpg) | 0 | 0 | 0 | 1 | 인경호 |
| [본관으로 교체](pc-hall-picker.jpg) → [회전·이동](pc-hall-moved.jpg) | 0 | 0 | 0 | 1 | 본관 |
| 그림만 빼기 | 0 | 0 | 0 | 1 | 없음 |
| 정문 → 5호관 앞, 자원 재생 뒤 다시 제작 | 0 | 0 | 1 | 1 | 5호관 앞 |
| 두 번째 액자 [첫 배치](pc-pair-1.jpg)와 [20번째 전시](pc-pair-20.jpg) | 0 | 0 | 0 | 2 | 5호관 앞, 인경호 |
| 매번 두 번째 액자만 회수 | 0 | 0 | 1 | 1 | 5호관 앞 |
| [마지막 액자 회수](pc-pair-return.jpg) | 0 | 0 | 2 | 0 | 없음 |

모든 반복에서 `가방 + 방 = 누적 제작 수`였고 매번 회수된 ID의 그림 연결이 없어졌다. 방에 머무르는 동안 두 번째 액자를 반복 전시해도 재사용한 그림 수는 2개였다. 방을 나갈 때 캐시가 비워지는지 별도로 검사했다. 20회째 화면은 메뉴로 두 그림의 연결을 확인한 장면이다.

## 플레이 화면

| PC 1280×720 | 터치 에뮬레이션 390×844 |
| --- | --- |
| 키보드 W·F와 마우스, B로 가방 열기 | 터치 조이스틱, 상단 목표, 화면 액션 버튼 |
| [직물과 작업대](pc-woven.jpg) · [첫 쿠션 회수](pc-cushion-bag.jpg) | [첫 쿠션 배치](phone-cushion.jpg) |
| [제작 전](pc-recipe.jpg) · [제작 후](pc-crafted.jpg) | [채광](phone-ore.jpg) · [벌목](phone-log.jpg) · [긴 프레임으로 중단](phone-interrupted.jpg) |
| [인경호 재로딩](pc-reload.jpg) · [본관으로 교체](pc-hall-picker.jpg) | [책상 미리보기](phone-preview.jpg) · [인경호 선택](phone-pond.jpg) · [회수](phone-bag.jpg) |

PC의 [두 액자 반복 기록](pc-twenty.json)에는 경로, 중단별 수량, 단계별 가방·배치·그림 수만 추렸다. 브라우저 저장소와 요청 ID는 포함하지 않았다.

### C03 채집 중단별 확인

| 입력 | 벌목과 채광 각각의 결과 |
| --- | --- |
| PC에서 짧게 떼기, W 이동, V 시점 전환 | 매번 획득 0, 재생 예약 0, 새 영수증 0 |
| 터치에서 짧게 떼기, touchCancel, 두 번째 손가락 점프 | 매번 획득 0, 재생 예약 0, 새 영수증 0 |
| 양쪽에서 blur, visibilitychange 이벤트 전달 | 매번 획득 0, 재생 예약 0, 새 영수증 0. OS 앱 전환은 모사했다. |
| 1.8초 채집 완료, 계속 누르기, 재생 대기 중 재입력 | 최초 완료만 재료 1, 영수증 1, 해당 노드 60초 대기. 추가 지급 0 |
| 실제 시간 경과 뒤 PC로 두 번째 방문 | 목재와 철물 각각 1개씩 다시 받아 두 번째 액자 1개 제작 |

PC에서 첫 벌목 직전 영수증은 10건이었다. 벌목 성공 뒤 11건, 채광 성공 뒤 12건, 제작 확정 뒤 13건이었다. 터치는 새 프로필에서 채광부터 시작해 같은 10 → 11 → 12 → 13을 확인했다. PC 재방문 시 20 → 21 → 22가 됐다.

### PC 기준 경로 비교

같은 1280×720의 정문 시작과 낮·맑음 조건을 사용했다. 기준 커밋을 별도 작업 트리로 불러온 [비교 실행](pc-before.json)에서 [첫 섬유풀](pc-before-retest.jpg)은 (28.0, −82.3), [제1생활관 앞](pc-before-dorm.jpg)은 (21.6, −127.9)에서 화살표가 사라졌다. 두 곳 모두 F 표시가 없어 목표 쪽으로 더 걸었다. 이후 [쿠션을 배치](pc-cushion-before.jpg)하고 옮긴 뒤 회수했다. 구현본의 20회 반복 실행에서는 같은 구간이 각각 (30.6, −81.2), (21.4, −130.5)에서 끝나고 바로 F를 사용할 수 있었다.

게임의 첫 배치 기록은 기준 208초, PC 20회 검사 때 159초였다. 첫 플레이어가 이해하는 속도나 성능 개선율을 나타내는 값은 아니다. 로딩과 동시 실행 부하, 캡처 횟수가 일정하지 않다.
