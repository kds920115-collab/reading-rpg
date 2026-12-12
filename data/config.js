// 숫자와 규칙을 모아 둔 파일입니다. 값을 바꾸고 새로고침하면 바로 반영됩니다.

export const CONFIG = {
  // ── 저장 ──────────────────────────────────────────────
  storageKey: "reading-rpg.save.v1",

  // ── 플레이어 ──────────────────────────────────────────
  defaultPlayerName: "다솔", // 앱 안의 [설정]에서 바꿀 수 있습니다.

  // ── 레벨 ──────────────────────────────────────────────
  // 경험치는 독서 1초에 1씩 쌓입니다.
  // Lv.1→2 에 firstMin 분, 그 뒤로 레벨마다 stepMin 분씩 늘고 capMin 분에서 멈춥니다.
  level: { firstMin: 5, stepMin: 2, capMin: 30 },

  // ── 작품 발견 ─────────────────────────────────────────
  // 레벨과 상관없이 읽은 시간 everyMin 분마다 한 편씩 발견합니다(일시정지한 동안은 세지 않습니다).
  //   mode "fixed"   : newRate 확률로 아직 없는 작품, 나머지는 이미 있는 작품을 한 권 더(보유 권수 +1)
  //   mode "uniform" : 전체에서 완전 랜덤. 이미 있는 작품이 나오면 보유 권수 +1
  //   pityAfter      : 이미 있는 작품이 이만큼 연달아 나오면 다음에는 꼭 새 작품. 0이면 끕니다.
  //   rarity         : 새 작품을 고를 때의 등급별 확률(비율). 일반 > 희귀 > 전설
  encounter: { everyMin: 20, mode: "fixed", newRate: 0.7, pityAfter: 3, rarity: { common: 70, rare: 25, legend: 5 } },

  // ── 서고 데이터 ───────────────────────────────────────
  libraryUrl: "data/books.json", // 문학 서고의 작품 목록(한국문학 151편, 세계문학 151편)

  // ── 대화창 ────────────────────────────────────────────
  ambientIntervalSec: 150, // 독서 중 문구가 바뀌는 간격(초)
  eventAutoAdvanceSec: 6, // 이벤트 문구가 저절로 넘어가는 시간(초). 0이면 눌러야 넘어갑니다.
  typeSpeedMs: 30, // 한 글자씩 찍히는 간격(ms). 0이면 한 번에 표시합니다.
  summaryOver: 4, // 화면을 꺼 둔 사이 이보다 많이 작품을 발견했으면 한 줄 요약으로 알립니다.

  // ── 장면 ──────────────────────────────────────────────
  // 장면의 그림은 모두 같은 크기(canvas)의 투명 PNG이고, 같은 자리에 겹쳐 놓습니다.
  // 아래에서부터 sky → library → props → character → (tint 색감) → glow 순서입니다.
  // 같은 이름의 파일을 덮어쓰면 그림이 바뀌고, 다른 파일을 쓰려면 여기의 경로만 고치면 됩니다.
  scene: {
    canvas: { width: 128, height: 128 }, // 그림 한 장의 크기(px)
    minZoom: 4, // 화면에 맞춰 정수배로만 확대합니다. 이 값이 최소 배율입니다.

    // 시간대: from 시부터 그 시간대입니다. (낮 06~17시, 노을 17~20시, 밤 20~06시)
    slots: [
      { id: "day", label: "낮", from: 6 },
      { id: "dusk", label: "노을", from: 17 },
      { id: "night", label: "밤", from: 20 },
    ],
    // 창밖 하늘
    sky: {
      day: "assets/background/sky_day.png",
      dusk: "assets/background/sky_dusk.png",
      night: "assets/background/sky_night.png",
    },
    // 도서관. 창문 유리 자리는 투명하게 비워 두어 하늘이 비칩니다.
    // 시간대마다 다른 그림을 쓰고 싶으면 경로를 따로 적으면 됩니다.
    library: {
      day: "assets/background/library.png",
      dusk: "assets/background/library.png",
      night: "assets/background/library.png",
    },
    // 도서관, 소품, 캐릭터 전체에 곱해지는 색. 비워 두면 그림 그대로 보입니다.
    tint: { day: "", dusk: "#f8d8b8", night: "#7888c0" },
    // 맨 위에 얹는 빛(독서등 불빛 등). 비워 두면 없습니다.
    glow: { day: "", dusk: "", night: "assets/background/lamp_glow.png" },

    // 레벨 구간: from 레벨부터 그 구간의 소품(쌓인 책)을 보여 줍니다.
    // character 를 적은 구간은 그 캐릭터 그림을, 적지 않은 구간은 아래 기본 character 를 씁니다.
    // 그림은 모두 장면과 같은 정사각형이어야 합니다(128×128, 또는 256×256처럼 같은 비율로 키운 것).
    tiers: [
      { from: 1, props: "assets/props/books_1.png" },
      { from: 5, props: "assets/props/books_2.png" },
      { from: 15, props: "assets/props/books_3.png" },
      { from: 30, props: "assets/props/books_4.png" },
      { from: 50, props: "assets/props/books_5.png" },
      { from: 75, props: "assets/props/books_6.png" },
      { from: 200, props: "assets/props/books_7.png" },
      // 구간에 캐릭터를 따로 쓰고 싶으면 이렇게 적습니다.
      // { from: 300, props: "assets/props/books_7.png", character: { rest: "assets/character/새_rest.png", read: ["assets/character/새_read_1.png", "assets/character/새_read_2.png"] } },
    ],

    // 캐릭터: 독서 중에는 read 의 두 그림을 번갈아 보여 주고, 그 밖에는 rest 를 보여 줍니다.
    character: {
      rest: "assets/character/rest.png",
      read: ["assets/character/read_1.png", "assets/character/read_2.png"],
      cycleSec: 2.4, // 두 그림을 한 바퀴 도는 시간(초). 앞 그림이 3/4, 뒤 그림이 1/4 동안 보입니다.
    },
  },

  // ── 타이머 ────────────────────────────────────────────
  saveEverySec: 10, // 독서 중 자동 저장 간격(초)
  awayConfirmMin: 120, // 이보다 오래 화면을 떠나 있었으면 그 시간을 인정할지 묻습니다.
  keepScreenOn: true, // 독서 중 화면 꺼짐 방지(지원하는 기기에서만)
};
