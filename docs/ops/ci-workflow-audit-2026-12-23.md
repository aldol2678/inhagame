# 인하월드 CI workflow 감사 (2026-12-23, 아테나 몫)

기준은 `main` `9d28dcd`입니다. 읽기 전용 감사와 설계만 했고, workflow·테스트·필터 코드는 바꾸지 않았습니다.
실행 시간 비용, required check, 타입 검사 통합은 이온 몫이라 여기서 다루지 않습니다.

표기: **[확인]** 은 코드를 읽거나 실행해서 본 것, **[추측]** 은 근거는 있으나 직접 확인하지 않은 것입니다.

## 1. 결론

1. **[확인]** 그룹 7개는 단독 workflow 40개의 suite를 모두 갖고 있습니다. 저장소 파일 2,776개를 하나씩 넣어 비교했을 때, 단독은 도는데 그룹은 안 도는 경우가 0건입니다(단독 YAML 자신을 고친 경우는 제외).
2. **[확인]** 명령도 같습니다. 다른 것은 `north-walkway` 하나로, 그룹은 World 전체 테스트 대신 관련 테스트만 돌립니다. #471 본문에 적힌 의도된 축소입니다.
3. **[확인]** 최근 PR #480~#483의 마지막 커밋에서 단독·그룹이 함께 돈 55쌍 중 54쌍은 결론과 실패한 단계가 같습니다. 나머지 1쌍은 #483 `mounted-photo-maps`로, 단독의 한 viewport가 15분 제한에 걸려 취소됐고 그룹은 통과했습니다.
4. **[확인]** 그래도 단독 40개를 지금 지우면 안 됩니다. 격리 사본에서 지워 보니 `.github/ci` 테스트 18건과 World 테스트 35건(27개 파일)이 새로 깨집니다. 브라우저 smoke 3개도 단독 YAML을 증거 목록에 넣고, 그중 요리 smoke는 파일이 없으면 실패합니다.
5. **[확인]** "그룹이 2주 초록불이면 삭제"라는 #471의 기준은 지금 충족할 수 없습니다. PR 내용과 무관하게 막히는 suite가 있기 때문입니다(5장). "단독과 그룹의 결론이 같다"를 기준으로 쓰는 편이 맞습니다.

## 2. 56개 workflow의 책임과 판단

구성: 단독 40 + 그룹 7 + 그 밖 9 = 56.

판단의 뜻
- **그룹으로**: 검사는 유지하고, 단독 파일의 자동 실행만 없앨 대상
- **수동 후보**: 그룹으로 옮긴 뒤 자동 실행에서 빼는 것을 검토할 대상(결정은 알돌)
- **G**: `phone-surface-scope.mjs`가 단독 YAML의 `paths`를 실행 중에 읽는 11개

### 2.1 단독 40개

| 단독 파일 | 검사하는 것 | 그룹 / job | 판단 |
|---|---|---|---|
| `backgate-shopfront-browser.yml` | 후문 상가 외관, 고정 커밋과 같은 카메라로 전후 비교 | places | 그룹으로, 전후 비교는 수동 후보 |
| `backgate-restoration-browser.yml` | 후문 골목·도로 복원 형상, 고정 커밋과 전후 비교 | places | 그룹으로, 전후 비교는 수동 후보 |
| `jeongseok-interior-browser.yml` | 정석 내부 배치·출입, 데스크톱·모바일 왕복 | places | 그룹으로 |
| `north-landmark-browser.yml` | 북쪽 건물·아고라 형상, 고정 커밋과 전후 비교 | places | 그룹으로, 전후 비교는 수동 후보 |
| `north-walkway-browser.yml` | 북쪽 보행로 24개 화면, 12개 자동 이동, 성능·픽셀 비교 | places | 그룹으로, ablation 단계는 수동 후보 |
| `housing-browser.yml` | 가구 저장, 계정 분리, 방 렌더링, 체험 방 | housing | 그룹으로 |
| `life-housing-browser.yml` | 좌석·가구 기록·트로피·낚시 효과 등 smoke 9개 | housing | 그룹으로 |
| `life-skill-tree-recovery-browser.yml` | 생활 기술 읽기 실패와 재시도 | housing | 그룹으로 |
| `room-transition-recovery-browser.yml` | 방 이동 실패와 복구 | housing (G) | 그룹으로 |
| `wardrobe-inventory-retry-browser.yml` | 옷장·인벤토리 재시도, 초점, 계정 | housing | 그룹으로 |
| `phone-browser.yml` | 스마트폰 소유권·저장, 앨범, 메시지, 의뢰 | phone-photo | 그룹으로, **우선** |
| `photo-mode-browser.yml` | 사진 모드 조작·PNG·캠퍼스, iPad WebKit 부팅 | phone-photo | 그룹으로, **우선** |
| `campus-terrain-browser.yml` | 지형 형상, 예전 결함의 재현과 수정 비교 | campus-map | 그룹으로, 재현 단계는 수동 후보 |
| `campus-visual-parity-browser.yml` | 정원·연못·숲·매칭트리 형상과 보행 | campus-map | 그룹으로 |
| `full-map-readability-browser.yml` | 전체 지도 검색·입력·정문 연출 | campus-map | 그룹으로 |
| `mounted-photo-maps-browser.yml` | 탑승 중 사진과 지도, viewport 3개 | campus-map | 그룹으로, **우선** |
| `student-center-campus-browser.yml` | 학생회관 형상, 양방향 보행 | campus-map (G) | 그룹으로 |
| `biryong-cloud-sync-browser.yml` | 비룡 클라우드 저장 복구 | biryong (G) | 그룹으로 |
| `biryong-main-control-browser.yml` | 고정된 옛 main과 저사양 성능 비교 | biryong | 그룹으로, **수동 후보 1순위** |
| `biryong-map-guidance-browser.yml` | 비룡 지도·NPC 안내, 마지막 위치 복원 | biryong (G) | 그룹으로 |
| `npc-c04-living-browser.yml` | C04 NPC 사진·벤치 동작, viewport 3개 | npc-shop | 그룹으로 |
| `npc-shop-routing-browser.yml` | NPC 상점 진입, 가구 인계 | npc-shop (G) | 그룹으로 |
| `shop-panel-focus-browser.yml` | 상점 초점·스크롤, 가구 3D 전시 | npc-shop | 그룹으로 |
| `asset-runtime-browser.yml` | 낚시·생활 소품 WebGL2 픽셀과 수명 | browser (G) | 그룹으로 |
| `character-model-smoke.yml` | 캐릭터 GLB 재현성, 로딩 실패, 안뇽이 비행 | browser | 그룹으로 |
| `collection-book-browser.yml` | 도감, 계정 보호, 아이콘 | browser | 그룹으로 |
| `combat-input-browser.yml` | 전투 HUD 입력 | browser | 그룹으로 |
| `cooking-candidate-browser.yml` | 기본 닫힘 상태인 요리 기능 | browser (G) | 그룹으로, 기능 계획에 따라 수동 후보 |
| `daily-panel-focus-browser.yml` | 출석·퀴즈 패널 초점 | browser | 그룹으로 |
| `graphics-integration-browser.yml` | 그래픽 설정 통합, 인경호 물길 | browser (G) | 그룹으로 |
| `guestbook-load-retry-browser.yml` | 방명록 재시도(재사용 workflow 호출) | browser | 그룹으로 |
| `hall-library-candidate-browser.yml` | 본관·도서관 후보를 과거 커밋 4개와 비교 | browser | 그룹으로, **수동 후보 2순위** |
| `player-activity-audio-browser.yml` | 활동 소리 Web Audio | browser (G) | 그룹으로 |
| `quest-journal-controls-browser.yml` | 퀘스트 일지 키보드·터치 | browser (G) | 그룹으로 |
| `runtime-diagnostics-browser.yml` | 진단 정보, 개인정보, HUD, 로비 배치 | browser | 그룹으로 |
| `ui-icons-runtime-browser.yml` | UI 아이콘 | browser | 그룹으로 |
| `world-boot-recovery-browser.yml` | 부팅 실패·느린 로딩·미지원 기기 | browser | 그룹으로 |
| `world-main2-recovery.yml` | 메인 퀘스트 2 상태 복구 | browser (G) | 그룹으로 |
| `world-population-bfcache.yml` | 뒤로 가기 캐시와 접속 신호 | browser | 그룹으로 |
| `world-stability-browser.yml` | 상점·보상·계정 읽기 순서 안정성 | browser | **은퇴**, 그룹만 실행 |

### 2.2 그룹 7개: 모두 유지

`world-places-browser.yml`(5), `world-housing-browser.yml`(5), `world-phone-photo-browser.yml`(2),
`world-campus-map-browser.yml`(5), `world-biryong-browser.yml`(3), `world-npc-shop-browser.yml`(3),
`world-browser-qa.yml`(17). 괄호는 suite 수이고 합계 40입니다.

### 2.3 그 밖 9개

| 파일 | 하는 일 | 판단 |
|---|---|---|
| `public-ci.yml` | World·게임·Supabase 단위 검사, 포털 배치, `verify` 집계 | 유지 |
| `world-ipad-entry.yml` | 배포용으로 묶은 캠퍼스를 WebKit으로 진입, main push 뒤 운영 파일 대조 | 유지 |
| `world-asset-optimizer.yml` | 에셋 최적화, 전환 안전장치, 재질·겨울·그림자 smoke | 유지, 무관한 그래픽 smoke 분리 검토 |
| `private-character-acceptance.yml` | 운영 에셋을 받아 안뇽이 얼굴·비행 검수, 최대 60분 | 경로 축소, 그다음 수동 검토 |
| `worldforge-schema-ci.yml` | WorldForge 스키마 생성물 대조 | 유지 |
| `pr-metadata-labels.yml` | PR 라벨 자동 분류 | 유지 |
| `pr-labels-contract.yml` | 라벨 분류기 계약 | 유지 |
| `biryong-visual-performance-diagnostics.yml` | 비룡 시각 효과 성능 측정 | 이미 수동 전용, 유지 |
| `reusable-browser-qa.yml` | 재사용 틀. 방명록 단독 파일만 호출 | 방명록 단독을 없앨 때 함께 정리 |

## 3. 중복

- **[확인]** 단독·그룹 중복은 40쌍 전부입니다. `apps/world/src/main.js` 하나만 바꿔도 19개 suite가 두 번 돌고 workflow 30개가 뜹니다. `styles.css`는 17개 suite, 25개 workflow입니다.
- **[확인]** 경로 규칙만으로 계산한 workflow 수가 이온의 실제 기록과 일치합니다: #480 13, #481 35, #482 15, #483 30. 함께 도는 suite는 각각 5, 24, 7, 19개입니다.
- **[확인]** 단독을 없애도 남는, suite 사이의 중복이 있습니다.

| 같은 스크립트 | 도는 곳 |
|---|---|
| `character-model-loading-smoke`, `annyongi-capture`, `annyongi-flight-pose-capture`, `annyongi-campus-smoke` | character-model, private-character |
| `hall-library-integration-null-smoke` | campus-visual-parity, north-landmark, hall-library |
| `material-profile-smoke` | hall-library, asset-optimizer |
| `loading-render-smoke` | world-boot-recovery, asset-optimizer |
| `north-landmark-null-smoke` | north-landmark, north-walkway |

이 표는 입력 에셋이나 환경변수가 다를 수 있어 바로 지울 근거는 아닙니다.

## 4. 경로 필터

### 4.1 빠뜨린 곳

| 순위 | 내용 | 근거 |
|---|---|---|
| 1 | `harness.mjs`가 import하는 `housing-sofa-cancellation-policy.mjs`는 1개, `harness-source.mjs`는 9개 suite만 깨웁니다. `harness.mjs`를 쓰는 suite는 33개입니다. | `tests/browser/harness.mjs:15-16`, `group-filter.mjs`의 `SHARED_PATHS` |
| 2 | 단독 YAML만 고치면 `group-filter.test.mjs`가 어디서도 돌지 않습니다. 단독과 그룹이 어긋나도 그 PR에서는 모릅니다. | 이 테스트는 그룹 7개의 `select`에서만 실행. `public-ci.yml`의 scope 단계 목록에 없음 |
| 3 | `.github/ci/npc-factory-tests.sh`를 부르는 workflow가 없습니다. `tests*.mjs` 22개 중 4개만 `qa.mjs`와 photo-mode에서 돕니다. | `.github`, `scripts` 전체 검색. 로컬 실행은 모두 통과 |
| 4 | suite가 직접 실행하는 테스트인데 경로에 없는 것이 있습니다. 예: `photo-mode`의 `npc-factory/tests-dev-runtime.mjs`, `campus-visual-parity`·`north-landmark`의 `hall-library-integration-null-smoke.mjs`, `runtime-diagnostics`의 `input-focus-*`·`hud-*` | 각 YAML의 `run`과 `paths` 대조 |
| 5 | 전투(`combat-runtime-v03.js` 등), `network/`, `social/`, `mounts/` 일부, `learning/`은 전용 브라우저 suite가 없습니다. `src`에서 단독 suite가 하나도 걸리지 않는 파일은 262개입니다. | 경로 계산. Public·iPad·private-character만 해당 |

4번의 단위 테스트는 Public local checks에서도 돌아 위험이 낮습니다. 5번은 필터 오류라기보다 검사 범위의 빈틈입니다.
1번 이외의 공용 소스(`world-scale.js`, `campus-facilities.js` 등)를 import하는 suite까지 모두 넓히는 것은 권하지 않습니다. 거의 모든 PR이 전체 실행이 됩니다.

### 4.2 지나치게 넓은 곳

| 순위 | 내용 | 제안 |
|---|---|---|
| 1 | `private-character-acceptance.yml`은 `src/**`와 `tests/**`를 걸어 `apps/world` 파일 2,113개 중 1,523개에 반응합니다. 제한 시간이 60분이고 `concurrency`가 없어 새 커밋이 와도 이전 실행이 취소되지 않습니다. | 캐릭터·탑승·에셋 경로로 축소, `concurrency` 추가 |
| 2 | `main.js` 하나에 19개 suite, `styles.css`에 17개, `campus/index.html`에 13개가 걸립니다. | 지금은 유지. 중복 제거 뒤 실제 실패 이력을 보고 조정 |
| 3 | `world-ipad-entry.yml`은 1,133개에 반응합니다. | 유지. 묶인 결과물을 검사하므로 넓은 것이 맞고 제한도 10분 |
| 4 | `package*.json`, `harness.mjs`, `group-filter*.mjs`, `phone-surface-scope.mjs`, `setup-world-browser/**`는 40개 suite를 전부 돌립니다. | 유지. 안전 쪽 설계 |
| 5 | #479에서 Supabase 작업은 없앴지만 `cooking-candidate`에 `supabase/migrations/*cooking*`이 남아 있습니다. | 정리 후보, 급하지 않음 |

## 5. 기존 그룹 필터와 테스트의 보존 여부

보장되는 것 **[확인]**
- 단독 `paths`의 모든 패턴이 그룹의 같은 suite에 있습니다(`group-filter.test.mjs`의 "no original trigger was dropped").
- 그룹 YAML의 `paths`와 필터 데이터가 정확히 같습니다.
- `select`가 실패하거나 결과가 비면 suite를 건너뛰지 않고 실행합니다.
- 현재 `.github/ci` 테스트 115건은 모두 통과합니다.

보장되지 않는 것 **[확인]**
- **명령이 같은지는 테스트하지 않습니다.** 이번에는 별도로 40쌍의 단계·환경변수·조건·제한 시간·아티팩트를 비교했습니다. 앞으로 어긋나도 자동으로 잡히지 않습니다.
- **주석의 삭제 절차가 실제로는 실패합니다.** 주석은 "workflow 파일과 함께 `legacy` 항목을 지우라"고 하지만, 테스트가 `legacy` 목록과 전체 suite 목록이 같을 것을 요구합니다. `combat-input` 하나로 해 보니 1건 실패했습니다.

단독 40개를 지웠을 때 **[확인]**
- `phone-surface-scope.mjs`는 YAML을 못 읽으면 건너뛰기를 포기하고 전체를 돌립니다. 검사가 빠지지는 않지만 절약 효과가 사라집니다.
- 반면 계약 테스트 18건이 실패해 그룹의 `select`와 Public의 `scope`가 빨간불이 됩니다. Public은 이어서 `verify`까지 실패합니다.
- World 테스트 전체를 지우기 전후로 돌려 실패가 27건에서 62건이 됐습니다. 늘어난 35건은 단독 YAML을 직접 읽는 27개 파일에서 나옵니다.
- smoke 3개도 자기 단독 YAML을 증거 목록에 넣습니다. 코드상 `cooking-candidate-smoke.mjs`는 파일을 직접 읽어 실패하고, `biryong-map-guidance-smoke.mjs`와 `student-center-campus-smoke.mjs`는 `git ls-files` 결과만 읽어 실패 없이 증거에서 빠집니다. 브라우저로 실행해 보지는 않았습니다.

PR 내용과 무관하게 막히는 suite
- **[확인]** 로컬(Node 22)에서 World 테스트 5,218건 중 27건이 실패합니다. 이온의 26건과 1건 차이이고, #468은 의자 GLB 테스트가 Node 22에서만 실패한다고 적었습니다. `qa.mjs`도 상점 진입점 단언에서 멈춥니다.
- **[확인]** 실패하는 파일이나 `qa.mjs`를 단위 단계에서 부르는 suite: `campus-visual-parity`, `north-landmark`, `north-walkway`, `npc-shop-routing`, `runtime-diagnostics`, `wardrobe-inventory-retry`, `world-boot-recovery`. 단위 단계가 실패하면 뒤의 브라우저 검사는 대부분 돌지 않습니다.
- **[확인]** 실제 기록에서도 `north-walkway`를 뺀 6개가 #480~#483 중 자기가 돈 PR에서 그 단위 단계로 실패했습니다. `north-walkway`는 이 네 PR에서 돌지 않았습니다.
- **[확인]** `biryong-map-guidance`와 `world-main2-recovery`는 #481~#483에서, `biryong-cloud-sync`는 #481·#483에서 매번 브라우저 단계로 실패했습니다. **[추측]** main에 이미 있던 실패로 보이지만 원인은 보지 않았습니다.

## 6. 유지할 검수와 수동 전환 후보

자동으로 유지: 부팅·iPad 진입, 방 이동, 저장·계정 분리(housing, wardrobe, stability, collection), 폰·사진, 상점·퀘스트, 비룡 저장, Public.

수동 전환 후보(그룹으로 옮긴 뒤, 알돌 승인 후)

| 후보 | 이유 |
|---|---|
| `biryong-main-control` | 고정된 옛 커밋 `e49419c`와의 저사양 비교입니다. 소프트웨어 렌더링 결과가 예산을 넘으면 "판단 불가"로 통과시키므로 회귀를 막는 힘이 약합니다. 수동 실행도 이미 있습니다. |
| `hall-library-candidate`의 과거 비교 | 날짜가 붙은 특정 브랜치 4개의 이름이 조건에 박혀 있습니다. 코드상 다른 PR은 `src`·`data` 변경이 허용 목록을 벗어나면 내용과 상관없이 실패합니다(`hall-library-hosted-smoke.mjs:203`). 일반 회귀 검사가 아니라 당시 PR의 승인 관문입니다. |
| `backgate-shopfront`·`backgate-restoration`·`north-landmark`의 전후 비교 | 복원 당시의 고정 커밋과 비교합니다. 형상·보행 검사는 자동으로 남깁니다. |
| `campus-terrain`의 결함 재현, `north-walkway`의 ablation | 이름과 설명이 진단용입니다. |
| `private-character-acceptance` | 캐릭터를 바꾸는 PR과 출시 전에만 필요한 검수로 보입니다. 먼저 경로를 줄입니다. |
| `cooking-candidate` | 기능이 기본 닫힘입니다. 공개 계획이 있으면 자동으로 유지합니다. |

`north-walkway`는 이름이 `release/`로 시작하는 브랜치를 검토된 하나만 빼고 거부합니다(`north-walkway-baseline.mjs`). 출시 브랜치에서 이 경로를 건드리면 막힙니다.

## 7. 안전한 개편 순서

각 단계는 별도 PR입니다. 앞 단계가 확인되기 전에는 다음으로 가지 않습니다.

1. **전제 확인(이온).** required check 이름과, 기존 실패 26건의 처리 방향(#468이 열려 있음)을 정합니다.
2. **경로 계약을 데이터로 분리.** `GROUPS`의 경로를 독립 파일로 옮기고 `phone-surface-scope.mjs`도 그 파일을 읽게 합니다. 단독 YAML은 그대로 둡니다.
   - 미리 비교한 결과, 11개 workflow의 YAML 경로와 `GROUPS` 데이터는 대상 파일 193개에서 판단이 모두 같습니다.
   - `legacy`가 전체 suite와 같아야 한다는 단언을 풀고, `group-filter.test.mjs`를 Public의 scope 단계에 넣습니다.
   - 40쌍의 명령 비교를 테스트로 추가합니다. `north-walkway` 축소만 예외로 적습니다.
   - 이 PR은 `group-filter.mjs`를 고치므로 그룹 suite 40개가 모두 돕니다. 최근 PR에서 쌍으로 확인하지 못한 13개의 그룹 실행 기록을 여기서 얻습니다.
3. **단독 YAML을 읽는 테스트를 그룹으로 옮김.** World 테스트 27개 파일, smoke 3개, 관련 문서입니다. 단언은 약하게 만들지 않습니다.
4. **공용 경로 보완.** `harness.mjs`가 import하는 두 파일을 `SHARED_PATHS`에 넣습니다.
5. **1차로 단독 4개의 자동 실행 제거:** `phone`, `photo-mode`, `mounted-photo-maps`, `world-stability`. 최근 PR에서 단독과 비교했고 이온의 측정에서 비용이 컸습니다.
6. **2차:** 쌍으로 확인된 나머지 23개. **3차:** 확인 기록이 없던 13개. 방명록과 함께 `reusable-browser-qa.yml`도 정리합니다.
7. **그다음에** private-character 경로 축소와 수동 전환을 따로 진행합니다. 중복 제거와 섞으면 검사가 줄어든 원인을 구분하기 어렵습니다.

5·6단계의 통과 기준: 단독 파일을 건드리는 PR을 다시 돌렸을 때 그룹 suite의 결론과 실패 단계가 직전 단독 결과와 같을 것. 다르면 그 파일만 되돌립니다.

단독 파일에서 `pull_request`만 빼고 `workflow_dispatch`로 남기는 방식은 권하지 않습니다. 대부분 `github.event.pull_request.head.sha`를 기대해 수동 실행에서는 커밋 확인이 어긋날 수 있습니다. 되돌리기는 git 이력으로 충분합니다.

쌍으로 확인하지 못한 13개: `backgate-shopfront`, `backgate-restoration`, `north-walkway`, `life-skill-tree-recovery`, `campus-terrain`, `biryong-main-control`, `shop-panel-focus`, `collection-book`, `combat-input`, `daily-panel-focus`, `guestbook-load-retry`, `hall-library-candidate`, `world-population-bfcache`.

## 8. 확인 방법과 한계

- 단독·그룹의 job을 YAML로 읽어 단계별로 비교했고, 경로는 `group-filter.mjs`와 따로 만든 glob 판정기로 대조했습니다.
- 삭제 실험은 저장소 밖 사본에서만 했습니다.
- 브라우저 smoke는 로컬에서 돌리지 않았습니다. 브라우저 결과는 PR #480~#483의 마지막 커밋 기록만 봤습니다.
- 로컬은 Node 22.24, CI는 Node 24.19입니다.
- 한 번에 파일 하나씩 넣어 비교했습니다. 필터가 파일별 결과의 합집합이라 여러 파일이어도 suite가 줄지는 않습니다.

## 9. 감사 뒤 진행 (2026-12-23)

위 1~8장은 `9d28dcd` 기준의 감사 기록이라 그대로 둡니다.

알돌의 결정
- 옛 버전 비교 검사(비룡 옛 main, 본관·도서관 과거 비교, 후문·북쪽 건물 복원 전후)는 수동으로 바꿉니다. 후문과 본관·도서관에만 적용했습니다(이 장의 마지막 항목).
- private-character 검수는 캐릭터 변경과 출시 전에만 돌립니다. 아직 적용하지 않았습니다.
- #468을 먼저 처리합니다. 같은 날 main에 병합됐습니다(`491a312`). `.github`는 바뀌지 않아 아래 계약은 그대로 맞습니다.
- 요리 검사는 답이 없어 지금처럼 자동으로 둡니다.

7장 2단계의 후보
- `.github/ci/suite-contract.json`에 40개 suite의 원래 경로와 검사 명령(환경변수·조건 포함)을 데이터로 적었습니다. workflow YAML은 하나도 바꾸지 않았습니다.
- `phone-surface-scope.mjs`는 이제 단독 YAML 대신 이 파일을 읽습니다. 읽지 못하면 전처럼 전체를 돌립니다. 저장소 파일 전체와 11개 workflow, 모르는 이름 1개로 35,628번 비교했고 판단이 달라진 경우는 0건입니다.
- `suite-contract.test.mjs`가 단독 YAML, 그룹 필터, 그룹 YAML을 모두 이 파일과 대조합니다. 모든 PR에서 도는 Public의 scope 단계에서도 실행되므로 4.1의 2번이 해결됩니다.
- 명령이 다른 suite는 3개이고 이유를 파일에 적었습니다: `north-walkway`(의도된 축소), `photo-mode`(3개 job을 matrix로 합침), `guestbook-load-retry`(재사용 workflow를 풀어 씀).
- 단독 파일과 `legacy` 줄을 함께 지우면 이 계약 테스트는 통과합니다. 한쪽만 지우면 실패합니다. 단독 YAML을 직접 읽는 World 테스트 27개 파일과 G 대상 11개·핵심 workflow의 계약 테스트는 3단계에서 옮겨야 합니다.

빈틈 보강 (#485 병합 뒤, main `8787f10` 기준)
- 이온이 #485에서 재현한 빈틈입니다. job의 `if`, `needs`, `continue-on-error`, 제한 시간, 브라우저 설치를 바꿔도 계약 검사가 통과했습니다.
- `suite-contract.json`에 suite마다 `execution`을 더했습니다. job의 조건·의존 관계·제한 시간·runner, Node·브라우저·글꼴 설치, checkout 대상, 증거 업로드가 들어 있습니다. 그룹이 다르게 실행하는 3개(`life-housing`, `photo-mode`, `guestbook-load-retry`)는 `groupExecution`과 이유를 적었습니다.
- 그룹의 선택 job과 각 job의 선택 조건은 정해진 형태와 글자까지 같아야 합니다. workflow의 trigger, 권한, 동시 실행 설정도 봅니다.
- YAML을 읽는 코드는 모르는 키를 만나면 넘기지 않고 실패합니다. 나중에 누가 새 설정을 넣으면 계약에 적어야 통과합니다.
- 검사 하나를 건너뛰거나 실패를 숨기는 변경 18종을 47개 workflow의 가능한 자리마다 하나씩 넣는 테스트를 더했습니다. 3,012가지를 모두 잡습니다. 보강 전 코드는 같은 변경 중 927가지를 잡았습니다.
- 공용 harness가 불러오는 `harness-source.mjs`와 `housing-sofa-cancellation-policy.mjs`를 공용 경로에 넣었습니다. 전에는 이 파일만 바꾸면 40개 suite 중 9개와 1개만 돌았습니다.
- suite의 스모크가 불러오는데 경로에 없던 파일 13쌍(파일 10개)을 `groupPaths`로 이었습니다. 두 가지 모두 빠지면 실패하는 테스트가 있습니다.
- 여기까지가 첫 후보 `08cd287`입니다. 저장소 파일 2,792개를 하나씩 바꿨다고 보고 main과 비교하면 빠진 suite는 0건, 늘어난 선택은 83건입니다.

이온의 후보와 통합 (`435ec79f`, tree `2b31c092`)
- 이온이 `08cd287`에서 잡히지 않는 변경 3종을 찾았습니다: 공용 설치 action의 Node 설정 변경, `npm ci`를 `echo npm ci`로 바꾸기, 설치 단계를 검사 뒤로 옮기기. 다시 넣어 보니 실제로 통과했습니다.
- `suite-job-control.json`이 job 설정, 설치 순서, 공용 설치 action, `reusable-browser-qa.yml`을 고정합니다. 위 3종을 포함해 이온이 시험한 8종을 모두 잡습니다.
- `world-path-contract.mjs`가 추가 경로의 목록입니다. 그룹과 단독 workflow가 이 목록을 함께 씁니다. `sync-world-paths.mjs --write`가 workflow의 `paths`를 채우고, 빠지면 테스트가 실패합니다.
- `main.js`에서 떼어 낼 TS 37개와 생성 JS 37개를 미리 이었습니다. 지금 `main.js`가 고르는 19개 suite가 그대로 돕니다. 이 가운데 69개는 아직 main에 없습니다. 목록에 없는 모듈이 `tsconfig.json`에 들어오면 테스트가 실패합니다.
- 공용 harness를 쓰는 33개 suite의 단독 workflow에도 harness 경로를 넣었습니다.
- workflow에서 바뀐 것은 `paths` 줄 추가뿐입니다. `08cd287`과 비교해 빠진 선택은 0건입니다.

남은 한계
- 단독 workflow의 경로도 늘어서, 중복을 빼기 전까지는 실행이 늘어납니다. `furniture-visual-assets.js`만 바꿔도 그룹 29개와 단독 29개가 새로 돕니다.
- job 설정이 `suite-contract.json`과 `suite-job-control.json` 두 곳에 있어 둘 다 고쳐야 합니다. 단독 workflow를 뺄 때 합치는 것이 좋습니다.
- 정적 `import`만 따라가므로 HTML이나 문자열로 여는 파일은 경로 테스트가 보지 못합니다.
- 위 목록에 없는 `src/` 제품 코드가 어느 suite에도 연결되지 않은 경우는 검사하지 않습니다.
- 계약과 workflow를 같은 PR에서 함께 고치면 통과합니다. 그 변경이 맞는지는 사람이 검토해야 합니다.
- 단독과 그룹의 실제 실행 결과가 같은지는 아직 재지 않았습니다. 단독 workflow의 자동 실행을 빼기 전에 해야 합니다.

단독 workflow를 빼기 위한 준비 (#486 병합 뒤, main `804b7e9` 기준)
- 단독 workflow의 상태는 둘뿐입니다. 파일과 `legacy` 줄이 모두 있으면 "운영 중"입니다. 둘 다 없고 `suite-contract.json`에 `retired`(날짜와 이유)가 있으면 "은퇴"입니다. 그 사이의 상태는 테스트가 실패합니다.
- 은퇴한 suite의 계약은 그대로 남습니다. 그룹 job의 경로, 조건, 명령, 설치, 제한 시간, 증거 업로드를 계속 대조합니다. 은퇴 목록은 `suite-contract.test.mjs`의 `RETIRED`에도 손으로 적어야 합니다.
- 증거 업로드를 지우거나 이름, 위치, 보존 기간을 바꾸는 변경 4종을 변경 시험에 더했습니다.
- 글꼴 설치는 `install-fonts-noto-cjk.sh` 하나로 모았습니다. 다운로드를 60초마다 끊고 이어받으며(최대 8번, 다른 오류는 패키지 목록을 갱신한 뒤 한 번만 더), 한글이 실제로 들어 있는지 확인하지 못하면 실패합니다.
- 근거: 12월 20일 이후 글꼴 설치가 든 단계 485건 중 470건은 60초 안에 끝났고 15건은 3~20분 걸렸습니다. 같은 job에서 134kB/s였던 다음 연결이 31MB/s로 나온 예가 있어 다시 연결하는 방식을 골랐습니다.
- #487의 실행 두 번에서 확인한 것: `westcentralus` 지역 runner에서는 글꼴을 받은 4개 job이 모두 끊겼고, 끝내 실패한 것도 모두 이 지역입니다. 같은 job에서 Chrome은 몇 초 만에 받았으므로 인터넷 전체가 아니라 Azure Ubuntu 미러가 느린 것입니다. 8번을 이어받아도 끝나지 않은 job이 있어, 이제 한 번 시간 초과가 나면 runner 이미지에 이미 등록된 예비 미러 `archive.ubuntu.com`을 먼저 씁니다.
- `playwright install --with-deps`가 받는 패키지(Chromium 약 22MB, WebKit 약 140MB)에도 같은 문제가 있었습니다. #487의 실행 세 번 중 두 번에서 job 하나가 이 다운로드에 시간을 다 써서 취소됐습니다. 이제 `prefetch-playwright-deps.sh`가 바로 앞에서 같은 패키지를 60초 제한으로 미리 받고, 시간 초과가 나면 예비 미러로 바꿉니다. 미리 받기 전체는 150초를 넘지 않습니다. 첫 실행(`8cfe46b`)에서는 63개 job 중 8개가 시간 초과 뒤 예비 미러에서 이어받았고, 63개 모두 Playwright가 새로 받은 양은 0B였습니다. 설치는 그대로 Playwright가 합니다. 미리 받기가 실패하면 경고만 남기고 기존 방식대로 진행합니다.

첫 은퇴: `world-stability`
- 단독 파일을 지우고 이를 읽던 World 테스트 2개를 그룹의 `world-stability` job으로 옮겼습니다. 검사와 증거 이름, 보존 기간(14일)은 그대로입니다.
- 되돌리려면 이 커밋 하나만 revert합니다. 단독 파일, `legacy` 줄, 계약, 테스트가 함께 돌아옵니다.

실패하던 브라우저 검사 21개 (#487·#488 병합 뒤, main `ff7c203` 기준)
- 낡은 검사 12개는 지금 게임에 맞췄습니다. 게임 코드는 바꾸지 않았습니다. 없앤 학생회관 상점과 캠퍼스 전투 버튼 판은 "계속 없어야 한다"를 검사합니다.
- 옛 버전 비교 가운데 후문 2개와 본관·도서관 1개에 위의 결정을 적용했습니다. 자동 검사는 현재 모양, 표시, 걷기를 봅니다. 전후 비교는 `world-history-comparison.yml`을 손으로 돌립니다. 비룡 옛 main과 `north-landmark`는 아직 그대로입니다.
- 후문 두 검사를 막던 것은 10월 복원 PR의 파일 목록이었습니다. 그 뒤에 바뀐 파일이 하나라도 있으면 실패했습니다. 이제 비교할 때 목록 밖의 변경을 기록만 합니다. 본관·도서관 검사의 같은 목록도, 목록이 지정된 옛 브랜치에서만 막습니다.
- 본관과 정석학술정보관은 11월에 일부러 바꾼 모습을 기준으로 새로 검사합니다. 13개 장면을 32×18칸의 평균 색으로 `tests/fixtures/hall-library-current-look.json`에 적었습니다. 한 칸이 8, 전체 평균이 1(255 기준)을 넘게 달라지면 실패합니다. 본관 대계단을 빼거나 가까운 모델을 빼면 실제로 알아채는지도 매번 확인합니다.
- 두 건물의 모습을 일부러 바꿀 때는 `WORLD_HALL_LIBRARY_RECORD_LOOK=1`로 로컬에서 다시 기록하고 화면을 함께 검토합니다. CI에서는 기록할 수 없습니다.
- 앞의 실패에 가려져 있던 `campus-visual-parity`의 매칭나무 검사도 고쳤습니다. 10월 14일부터 초점이 있는 버튼이 스페이스 키를 받으므로, 휴대폰 화면에서는 실제 점프 버튼을 누릅니다.

알돌의 결정 (2026-12-24, "검사 세 가지 추천대로")
- 비룡 저장이 실패했을 때와 그 재시도가 도는 동안에만 안내와 `다시 저장` 버튼을 보여줍니다. 평소의 저장과 퀘스트 안내는 계속 숨깁니다.
- Main 2 퀘스트를 끝내 불러오지 못했을 때와 그 재시도가 도는 동안에만 재시도 카드를 보여줍니다. 불러온 뒤의 퀘스트 안내는 계속 숨깁니다.
- 북쪽 보행로 성능은 PR이 갈라져 나온 main과 비교합니다. 한도는 그대로입니다. 10월 기준(`2b9a0961`)부터 쌓인 그리기 횟수와 삼각형 수는 같은 검사가 매번 따로 출력하고 실패로 치지 않습니다. 시간까지 재는 비교는 `world-history-comparison.yml`의 `north-walkway`로 돌립니다.
- **[확인]** 같은 비교가 실행마다 흔들리던 원인 두 가지를 없앴습니다. 한도는 그대로입니다. 8% 확률로 나타나는 로봇 오리는 양쪽 모두 숨기고 잽니다(나오면 그리기가 10~20회 늘었습니다). 메모리는 GitHub의 브라우저가 어림한 값 하나를 8개 화면에 똑같이 돌려주고 있어서 `Runtime.getHeapUsage`로 바꿨고, 정리되지 않은 쓰레기까지 세던 값 대신, 화면을 다 잰 뒤 정리하고 남은 값을 비교합니다. 같은 코드를 네 번 재면 차이가 0.1%이고, 20MB를 일부러 늘리면 모든 화면에서 한도를 넘습니다. 쓰레기가 얼마나 생기는지는 이제 보고서에만 남고 실패로 치지 않습니다.
- **[확인]** 프레임 간격은 주사율 제한을 끄고 콜백이 시작된 시각으로 잽니다. 전에는 16.7ms 단위로만 뛰어서, 그리는 시간이 같아도(68.5→68.1ms) 간격이 66.8→83.3ms로 나와 실패했습니다. 한도 15%는 그대로입니다.

세로 화면 CAM-C가 느려진 원인 (로컬 Chromium, 소프트웨어 렌더링. 실제 폰의 FPS가 아닙니다)
- 그리기 횟수가 280회에서 363회로 늘었습니다. GitHub와 같은 +83회입니다.
- 커밋별로는 11월 29일 정석학술정보관 앞마당·계단이 +42회로 절반입니다. 북쪽 보행로 자체와 10월 14일 통합이 +17회, 지형과 본관 기념물이 +16회, 하이테크 타워가 +7회, 하와이 공원이 +5회입니다. 중간에 줄어든 것도 있습니다.
- 이 장면에서 정석 앞마당·계단은 38회를 그리지만 화면의 0.05%만 바꿉니다. 하와이 공원(14회)과 지형·기념물(11회)은 화면을 전혀 바꾸지 않습니다. 멀거나 건물에 가려져도 전부 그리기 때문입니다.
- 게임은 아직 바꾸지 않았습니다. 멀리서 세부를 숨기거나 색 조각을 합치는 방법이 있고, 알돌이 정합니다.

이온의 검수 반영 (2026-12-24)
- 외관 격자가 GitHub에서만 달랐던 원인은 3D 화면의 높이입니다. 위에 있는 설명 글의 높이가 글꼴에 따라 달라져 로컬은 633px, GitHub는 635px였습니다. 렌더러와 Chrome 버전은 같았고, 로컬에서 높이만 635px로 맞추자 시험한 네 장면의 차이가 0이 됐습니다. 그래서 설명 글의 높이를 고정했고 허용 오차는 그대로 둡니다.
- 칸마다 평균색에 더해 명암의 퍼짐도 비교합니다. 평균이 같은 무늬 변화도 잡습니다. 창, 지붕, 외벽, 계단, 입구, 기단을 하나씩 숨기거나 창을 0.5m 옮겼을 때 모두 실패하는지 매번 확인합니다.
- 이 검사가 여는 페이지의 import를 따라가, 읽는 파일 하나만 바뀌어도 단독과 그룹 검사가 모두 시작되는지 단위 검사가 확인합니다.
- 수동 비교는 11월 29일에 일부러 바꾼 차이만 있으면 `EXPECTED_DIFFERENCES`로 끝나고, 다른 차이가 있으면 실패합니다. 바뀐 파일 목록은 고정된 10월 커밋과 비교합니다.
