// JSL-B · Jeongseok interior evidence manifest (engine-free).
//
// Every space, module and anchor of the 1F/B1 blockout names one sourceClass and the evidence ids
// it relies on. The blockout is a GAME layout: observed finishes and props are reproduced with our
// own boxes and colours, but no photographed position relation is restored, so nothing here is a
// reality reproduction. Photos, school logos, book covers, exhibition images and real ID/QR codes
// are never copied into game assets.
//
// JSL-F adds the other floors. JEONGSEOK_FLOOR_LEDGER at the end of this file says, floor by floor,
// what is 확인 (read from a plan or photo), 추정 (inferred) and 모식 (schematic), and what is shut.
//
// Sources: JSL-R0 F02/F03 integration (Notion 3f727155213b8133b4c9f4457810a064, Drive
// 1ONepPdtvRoAhmcmX-YyFI7dQ1_eU-8NYYHTyNlkgGog) and the JSL-B spec (Notion
// 3f727155213b8129a27cfe56f2dd3e6b, Drive 1Jrk0A4bBYfPgLzl12tzQ6Niktkt0os6cqkwTEgZGeTw), 2026-10-12.

export const SOURCE_CLASS = Object.freeze({
  OBSERVED_MUSE: "OBSERVED_MUSE",
  OBSERVED_WORK: "OBSERVED_WORK",
  HISTORICAL: "HISTORICAL",
  INFERRED: "INFERRED",
  GAME_ADAPTATION: "GAME_ADAPTATION"
});
export const SOURCE_CLASSES = Object.freeze(Object.values(SOURCE_CLASS));

export const JEONGSEOK_INTERIOR_CLAIM = Object.freeze({
  realityReproduction: false,
  fidelity: "LIMITED_BLOCKOUT",
  heldUnknowns: Object.freeze([
    "2026 gate count, position and model",
    "real 1F <-> B1 stairs / elevator core",
    "Second Reading Room full plan and removed wall position",
    "physical relation of the graduate-only 54 reservation seats",
    "Creative Space study <-> lecture zone connection and outside doors",
    "positions of all eight group study rooms",
    "window orientation of B1 spaces",
    "served floors of the single lift beside stair 1",
    "1F room names on the plan: east/west position of Jungseok Lounge, Heritage Lounge and I-META",
    "2F/3F/4F stack rows, desk positions and shelf label colours",
    "B2 plan, rack count per aisle, locker and shower positions",
    "clear heights and stair step counts of every floor"
  ])
});

const ev = (id, fields) => Object.freeze({ id, ...fields });

export const JEONGSEOK_EVIDENCE = Object.freeze({
  "JSL-R0-F03-READING-2026": ev("JSL-R0-F03-READING-2026", {
    kind: "news-article+photo",
    date: "2026-08-30",
    url: "https://www.inhapress.com/news/articleView.html?idxno=21588",
    photoUrl: "https://cdn.inhapress.com/news/photo/202608/21588_11413_4343.jpg",
    observedBy: Object.freeze(["MUSE_F03", "WORK"]),
    facts: Object.freeze([
      "former 2-1 and 2-2 rooms merged over the summer break, wall removed",
      "article seat count 474 (open 320, partitioned 126, standing 20, carrel 6, accessible 2)",
      "entrance sign, wood-panel square columns, bright ceiling panels, white partitions"
    ]),
    limits: "seat counts are article figures, not a game seat requirement; removed wall position UNKNOWN"
  }),
  "JSL-R0-SEAT-SERVICE-20261012": ev("JSL-R0-SEAT-SERVICE-20261012", {
    kind: "reservation-service-listing",
    date: "2026-10-12",
    facts: Object.freeze(["Reading Room 2: 400", "Reading Room 2 (graduate only): 54"]),
    limits: "service categories, not walls; 474-20=454 is an INFERRED arithmetic hypothesis; CONFLICT with the August article"
  }),
  "JSL-R0-F03-CREATIVE-2024": ev("JSL-R0-F03-CREATIVE-2024", {
    kind: "official-introduction",
    date: "2024-11",
    url: "https://m.blog.naver.com/inhanuri/223676696310",
    observedBy: Object.freeze(["MUSE_F03", "WORK"]),
    facts: Object.freeze([
      "former Reading Room 3 converted to Creative Space (2024-11)",
      "study zone: floor-to-ceiling wood-slat round structural columns, dark grid ceiling, downlights, long tables, sofas, large windows, wood walls",
      "lecture zone: navy walls, large screen, stepped wooden seating, ring pendant / cylinder light fittings, carpet",
      "ceiling cylinder light fittings are NOT the structural columns",
      "glass group study room plates 3 and 4 visible"
    ]),
    limits: "zone connection order, eight-room layout and outside doors UNKNOWN"
  }),
  "JSL-R0-CREATIVE-FACILITY-GUIDE": ev("JSL-R0-CREATIVE-FACILITY-GUIDE", {
    kind: "official-facility-guide",
    facts: Object.freeze(["eight group study rooms", "small lecture hall"]),
    limits: "room positions not given"
  }),
  "JSL-R0-F03-LOBBY-2015": ev("JSL-R0-F03-LOBBY-2015", {
    kind: "historical-photo",
    date: "2015-07-29",
    url: "https://t1.daumcdn.net/cfile/tistory/251C6B4555B91CB812",
    observedBy: Object.freeze(["MUSE_F03", "WORK"]),
    facts: Object.freeze([
      "row of metal entry gates with overhead signage",
      "adjacent information furniture / counter",
      "indoor planting, polished stone tile floor, curtain wall, stair railing"
    ]),
    limits: "2026 gate count/position UNKNOWN; railing is not evidence of a B1 route"
  }),
  "JSL-R0-LOBBY-2013-2017": ev("JSL-R0-LOBBY-2013-2017", {
    kind: "historical-photo+official-use-description",
    facts: Object.freeze(["open central lobby frame", "light grey columns", "tall gridded glazing"]),
    limits: "finish and frame reference only (URLs kept in the Work report)"
  }),
  "JSL-EXTERIOR-BLDG-JUNGSEOK": ev("JSL-EXTERIOR-BLDG-JUNGSEOK", {
    kind: "repository-geometry",
    facts: Object.freeze([
      "bldg_jungseok exterior (jeongseok-candidate-renderer.js, interior NOT_INFERRED)",
      "LIBRARY_FRONT edge 6-7 and library_entry_canopy (basic-campus.js)",
      "LIBRARY_ENTRY_HEIGHT 1.65 is a game walk height, not a surveyed floor height"
    ])
  }),
  "JSL-PLAN-RF-2026": ev("JSL-PLAN-RF-2026", {
    kind: "official-floor-plan",
    date: "2026-11-09",
    url: "https://internet.inha.ac.kr/internet/18844/subview.do",
    observedBy: Object.freeze(["WORK"]),
    facts: Object.freeze([
      "B1 and 1F–6F plans with dimension lines, 1/200, published for the campus wireless map",
      "80 x 48 m above ground, 96 x 48 m in B1, 8 m column grid",
      "core on the north side: two double-flight stairs, 2 + 2 facing lifts, one single lift, toilets",
      "atrium marked OPEN on 2F–5F in the south centre, curved curtain wall in front",
      "2F–4F share one skeleton with four small rooms around each side stair",
      "6F fan-shaped hall 600 with its stage on the north side, lobby 601, room 622, two roof terraces",
      "room tags give 3,600 on 1F, 3,000 on B1 and 2F–6F, 2,400 in toilets"
    ]),
    limits: "room numbers only, no room names; furniture is drawn only in hall 600; licence unverified, so geometry is read, never copied"
  }),
  "JSL-PLAN-G2B-B1-2026": ev("JSL-PLAN-G2B-B1-2026", {
    kind: "public-tender-drawing",
    date: "2026-11",
    noticeIds: Object.freeze(["R26BK01843255", "R26BK01844121"]),
    observedBy: Object.freeze(["WORK"]),
    facts: Object.freeze([
      "B101 east, B102A/B centre, B103 west, corridor, shop and rest rooms B119/B129 on the north strip",
      "gate lines across the corridor near both ends, a windbreak vestibule at the east entrance",
      "B103 shows eight small rooms: two in a north curved block, two in an east curved block, four along the east wall",
      "a corridor and rest-room refit is drawn as 변경후; the work is planned for 2027-01/02"
    ]),
    limits: "the 변경후 sheets are NOT used: the game shows the end-of-2026 state before that work"
  }),
  "JSL-PHOTO-G2B-B1-2026": ev("JSL-PHOTO-G2B-B1-2026", {
    kind: "public-tender-site-photo",
    date: "2026-11",
    noticeIds: Object.freeze(["R26BK01843255"]),
    observedBy: Object.freeze(["WORK"]),
    facts: Object.freeze([
      "flap gates with blue light beside cream lockers and the shop / copy room door",
      "corridor: speckled ceiling, square light panels, polished tile, yellow floor patch, wall display",
      "shop: light wood tables on steel legs, green stools, high clerestory windows",
      "lift hall: two pairs of facing stainless doors, recessed light coffer, white over grey walls",
      "vestibule: dark metal slat ceiling, teal glass doors"
    ]),
    limits: "eight photos of B1 only; other floors' lift halls are not photographed"
  }),
  "JSL-MEDIA-CARD-20261106": ev("JSL-MEDIA-CARD-20261106", {
    kind: "official-social-card-news",
    date: "2026-11-06",
    url: "https://www.instagram.com/inha_instar/p/DfY4-51AS0r/",
    observedBy: Object.freeze(["WORK"]),
    facts: Object.freeze([
      "B1 reading rooms: long wood tables, black mesh chairs, wood-panel columns, linear and square ceiling lights",
      "Jungseok Lounge: white coffered ceiling, pale polished floor, long tables, patchwork chairs, grey sofas, piano room, study room",
      "Heritage Lounge: grey carpet, white tables and chairs, warm table lamps, grey sofas; labels for media studio and DVD seats",
      "I-META: dark room with a wrap-around media wall and dark chairs",
      "2F–4F: orange-wood shelf ends, grey shelving, grey carpet, linear lights, window tables and single desks",
      "5F: research space with white columns, light wood tables, orange stools, booth sofa, bean bags; medical library with a wood and cream counter and white security frames"
    ]),
    limits: "small pictures inside cards; positions, orientation and counts cannot be read"
  }),
  "JSL-MEDIA-TOUR-2022-2023": ev("JSL-MEDIA-TOUR-2022-2023", {
    kind: "video-tour",
    date: "2022-10 / 2023-07",
    url: "https://www.youtube.com/watch?v=lX0TYOR1Y0s",
    observedBy: Object.freeze(["MOA", "WORK"]),
    facts: Object.freeze([
      "atrium sides on the upper floors are teal glass walls with desks behind them, trees below",
      "I-META: three-sided screen, black high-back chairs, a glass wall towards the gate row",
      "2F natural science, 3F humanities, 4F social science; glass doors under a dark sign; blue subject header",
      "study rooms with a round table, whiteboard and monitor"
    ]),
    limits: "older than the 2025/2026 refits; used only for spaces those refits did not touch"
  }),
  "JSL-MEDIA-TOUR-2026": ev("JSL-MEDIA-TOUR-2026", {
    kind: "video-tour",
    date: "2026-03-05",
    url: "https://www.youtube.com/watch?v=Ac_I0l0Yiys",
    observedBy: Object.freeze(["MOA", "WORK"]),
    facts: Object.freeze([
      "Jungseok Lounge entrance: grey stone wall, dark name plate, open doors, two gates",
      "Heritage / I-META: a row of recliners facing the window, white tables with lamps, grey-blue screens"
    ]),
    limits: "blurred clips; one segment calls the reading rooms 4F, which conflicts with the official B1 location, so B1 is kept"
  }),
  "JSL-PHOTO-6F-2016": ev("JSL-PHOTO-6F-2016", {
    kind: "historical-photo",
    date: "2016",
    facts: Object.freeze(["hall 600: beige wall panels, long wood desks in rows, black chairs, front screen, ceiling spots"]),
    limits: "event photos; present finish unverified"
  }),
  "JSL-OFFICIAL-FLOORS-2026": ev("JSL-OFFICIAL-FLOORS-2026", {
    kind: "official-floor-guide",
    date: "2026",
    facts: Object.freeze([
      "B2 closed stacks with mobile racks, 724 lockers, showers",
      "B1 Reading Room 1 (378 seats), Reading Room 2, Creative Space",
      "1F Jungseok Lounge, Heritage Lounge, I-META; 2F natural science, 3F humanities, 4F social science",
      "5F research space, medical library; 6F international hall 600 (208 seats), conference rooms 622 and 624"
    ]),
    limits: "text only; no B2 plan exists in the collected material"
  }),
  "GA-JSL-B": ev("GA-JSL-B", {
    kind: "game-adaptation",
    facts: Object.freeze(["arrangement, dimensions, portals and anchors chosen for play and replaceable"])
  })
});

export const isSourceClass = value => SOURCE_CLASSES.includes(value);
export const isEvidenceId = id => typeof id === "string" && Object.hasOwn(JEONGSEOK_EVIDENCE, id);

/** Tag a layout element with its provenance. Throws on unknown classes or evidence ids. */
export function traced(sourceClass, evidence, note = null) {
  if (!isSourceClass(sourceClass)) throw new RangeError(`Unknown sourceClass ${sourceClass}`);
  const ids = Object.freeze([...evidence]);
  for (const id of ids) if (!isEvidenceId(id)) throw new RangeError(`Unknown evidence id ${id}`);
  if (!ids.length) throw new RangeError("Every traced element needs at least one evidence id");
  return Object.freeze({ sourceClass, evidence: ids, ...(note ? { note } : {}) });
}

export const GAME_ADAPTATION = (note = null) => traced(SOURCE_CLASS.GAME_ADAPTATION, ["GA-JSL-B"], note);

// ------------------------------------------------------------------ JSL-F floor ledger
/** How each source class reads in the floor ledger, the docs and the PR table. */
export const EVIDENCE_STATUS = Object.freeze({
  [SOURCE_CLASS.OBSERVED_MUSE]: "확인",
  [SOURCE_CLASS.OBSERVED_WORK]: "확인",
  [SOURCE_CLASS.HISTORICAL]: "확인",
  [SOURCE_CLASS.INFERRED]: "추정",
  [SOURCE_CLASS.GAME_ADAPTATION]: "모식"
});
const row = (space, status, basis) => Object.freeze({ space, status, basis });
const floorEntry = (rows, blocked) => Object.freeze({ rows: Object.freeze(rows), blocked: Object.freeze(blocked) });

/** Floor by floor: 확인 / 추정 / 모식 rows, and the connections that are deliberately shut. */
export const JEONGSEOK_FLOOR_LEDGER = Object.freeze({
  B2: floorEntry([
    row("보존서고 모빌랙·사물함이 있다는 사실", "확인", "공식 층 안내 문구"),
    row("벽·서가·사물함 배치 전부", "모식", "평면 없음")
  ], ["보존서고 전체", "사물함 구역 전체", "승강기(계단으로만 도착)"]),
  B1: floorEntry([
    row("복도, 코어, 제1열람실, 매점·휴게실 윤곽과 기둥 8m 간격", "확인", "2026-11 나라장터 평면과 RF 평면"),
    row("승강기홀·복도·매점 마감", "확인", "2026-11 현장사진"),
    row("매점 계산대와 복사실의 방 안 위치", "추정", "같은 문을 쓰는 표지와 사진 방향"),
    row("제1열람실 책상 줄 배치", "모식", "가구 도면 없음, 378석을 대표 배치로 축소")
  ], ["동쪽 방풍실 바깥문", "서쪽 테라스 출입구", "방재실 B125", "공조실 B115", "화장실", "제1열람실 안 비상계단"]),
  "1F": floorEntry([
    row("코어, 방 구획, 기둥, 홀 양쪽 문 위치", "확인", "RF 평면"),
    row("정석라운지 = 동쪽 큰 방(131)", "추정", "로비 오른쪽이라는 2차 자료와 방 크기"),
    row("헤리티지라운지 = 서쪽 L자 방(108)", "추정", "남은 큰 방과 영상의 이동 순서"),
    row("I-META = 남서쪽 방(101)", "추정", "유리벽 너머로 게이트가 보이는 방향과 22m 미디어월 길이"),
    row("라운지 가구 종류와 색", "확인", "2026-11 카드뉴스, 2026-03 영상"),
    row("가구 위치, 작은 방 다섯 곳의 용도 순서", "모식", "위치 자료 없음")
  ], ["중앙 홀 쪽 유리벽(로비는 별도 장면)", "남동쪽 사무 구역", "105·106호", "화장실"]),
  "2F": floorEntry([
    row("외곽, 코어, 아트리움, 스터디룸 8실 위치", "확인", "RF 평면"),
    row("서가 재질, 창가 책상, 유리벽", "확인", "2026-11 카드뉴스, 2023 영상"),
    row("서가 줄과 책상 배치, 안내데스크 위치", "모식", "가구 도면 없음"),
    row("자연과학 라벨 색 노랑", "추정", "2차 자료")
  ], ["스터디룸 8실(예약 기능 없음)", "양쪽 비상계단", "화장실"]),
  "3F": floorEntry([
    row("외곽, 코어, 아트리움, 스터디룸 8실 위치", "확인", "RF 평면"),
    row("서가 방향과 열람 배치", "모식", "2F와 구분하려고 바꾼 게임 배치"),
    row("인문과학 라벨 색 청록", "모식", "자료 없음")
  ], ["스터디룸 8실(예약 기능 없음)", "양쪽 비상계단", "화장실"]),
  "4F": floorEntry([
    row("외곽, 코어, 아트리움, 스터디룸 8실 위치", "확인", "RF 평면"),
    row("파란 주제 표지", "확인", "2023 영상"),
    row("서가와 큰 책상 배치", "모식", "가구 도면 없음"),
    row("사회과학 라벨 색 흰색", "추정", "2차 자료")
  ], ["스터디룸 8실(예약 기능 없음)", "양쪽 비상계단", "화장실"]),
  "5F": floorEntry([
    row("방 구획, 곡면 벽, 아트리움", "확인", "RF 평면"),
    row("리서치 스페이스 = 서쪽 큰 방(529)", "추정", "방 크기와 RF 측정점, 옛 멀티미디어센터 자리"),
    row("의학정보실 = 동쪽 곡면 벽 구역(520·522)", "추정", "남은 큰 공용 구역과 복도 표지 방향"),
    row("가구 종류와 색", "확인", "2026-11 카드뉴스"),
    row("가구 위치", "모식", "가구 도면 없음")
  ], ["상담센터(521)", "인권센터(519)", "용도를 모르는 523·525·537호", "남서쪽 531~534호", "화장실"]),
  "6F": floorEntry([
    row("부채꼴 회의장, 북쪽 무대, 두 구역 좌석, 로비 601, 622호", "확인", "RF 평면"),
    row("회의장 마감", "확인", "2016년 사진(현재와 다를 수 있음)"),
    row("좌석 208석", "모식", "두 구역은 지키고 줄 수를 줄임"),
    row("대회의실(622) 가구", "모식", "사진 없음")
  ], ["옥상 테라스 양쪽", "소회의실 624호", "귀빈실·연구원 구역", "화장실"])
});
