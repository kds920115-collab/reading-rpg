// 숫자와 규칙을 모아 둔 파일입니다. 값을 바꾸고 새로고침하면 바로 반영됩니다.

export const CONFIG = {
  // ── 저장 ──────────────────────────────────────────────
  storageKey: "reading-rpg.save.v1",

  // ── 플레이어 ──────────────────────────────────────────
  defaultPlayerName: "다솔", // 앱 안의 [설정]에서 바꿀 수 있습니다.

  // ── 레벨 ──────────────────────────────────────────────
  // 경험치는 독서 1초에 1씩 쌓입니다.
  // Lv.1→2 에 firstMin 분, 그 뒤로 레벨마다 stepMin 분씩 늘고 capMin 분에서 멈춥니다.
  // 지금 값: Lv.14→15 는 31분, Lv.30→31 은 63분, Lv.59 부터는 2시간마다 한 레벨.
  // 2026-12-17 에 상한을 30분에서 120분으로 올렸습니다. 그 전에 오른 레벨은 그대로 두고, 그 뒤에 읽은 시간부터 이 값으로 셉니다.
  // (앞으로 값을 또 바꾸면 레벨은 전체 독서 시간으로 다시 계산되어 내려갈 수 있습니다.)
  level: { firstMin: 5, stepMin: 2, capMin: 120 },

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
      // 구간에 캐릭터를 따로 쓰고 싶으면 이렇게 적습니다. 그 캐릭터의 모션 그림(motions, happy, doze)도 아래 character 처럼 함께 적을 수 있고,
      // 적지 않으면 그 구간에서는 모션 없이 쉬는 그림과 읽는 그림만 나옵니다.
      // { from: 300, props: "assets/props/books_7.png", character: { rest: "assets/character/새_rest.png", read: ["assets/character/새_read_1.png", "assets/character/새_read_2.png"] } },
    ],

    // 캐릭터: 독서 중에는 read 의 두 그림을 번갈아 보여 주고, 그 밖에는 rest 를 보여 줍니다.
    character: {
      rest: "assets/character/rest.png",
      read: ["assets/character/read_1.png", "assets/character/read_2.png"],
      readSec: 0.6, // 독서 중 두 그림을 바꾸는 간격(초)

      // 모션: [그림, 보여 주는 시간(초)] 을 차례대로 적습니다. 그림 파일이 없는 모션은 건너뜁니다.
      motions: {
        // 안경 올리기
        glasses: [
          ["assets/character/glasses_1.png", 0.3],
          ["assets/character/glasses_2.png", 1.0],
          ["assets/character/glasses_1.png", 0.25],
        ],
        // 커피 마시기
        coffee: [
          ["assets/character/coffee_1.png", 0.4],
          ["assets/character/coffee_2.png", 1.2],
          ["assets/character/coffee_1.png", 0.35],
        ],
        // 기지개
        stretch: [
          ["assets/character/stretch_1.png", 0.4],
          ["assets/character/stretch_2.png", 1.5],
          ["assets/character/stretch_1.png", 0.3],
        ],
      },
      happy: "assets/character/react_happy.png", // 작품 발견·레벨업·완독 때 기뻐하는 그림. 없으면 하던 모습 그대로 통통 튑니다.
      doze: "assets/character/rest_doze.png", // 일시정지가 길어지면 조는 그림. 없으면 rest 를 씁니다.
      head: { x: 64, y: 70 }, // 머리 꼭대기 가운데의 자리(그림 왼쪽 위에서 센 점). 말풍선과 조는 글자가 이 위에 뜹니다.
      zzz: "Z", // 졸 때 머리 위로 떠오르는 글자
    },

    // 캐릭터가 움직이는 때. 0 으로 두면 그 움직임은 나오지 않습니다.
    motion: {
      idle: ["glasses", "coffee"], // 독서 중 번갈아 나오는 모션(위 motions 의 이름). 비우면 나오지 않습니다.
      idleEverySec: [45, 90], // 독서 중 모션 사이의 간격(초). 이 범위 안에서 그때그때 정합니다.
      longReadMin: 20, // 쉬지 않고 이만큼(분) 읽을 때마다 기지개 한 번
      pauseStretchSec: 5, // 일시정지하고 이만큼(초) 지나면 기지개 한 번
      dozeSec: 15, // 일시정지가 이만큼(초) 이어지면 좁니다
      happySec: 3, // 작품 발견·레벨업·완독 때 기뻐하는 시간(초)
      emotes: { found: "!", levelup: "UP!", done: "♪" }, // 그때 머리 위 말풍선의 글자
    },
  },

  // ── 창밖 날씨 ──────────────────────────────────────────
  // 자동이면 지금 있는 곳의 날씨를 Open-Meteo(open-meteo.com, 키 없이 쓰는 무료 날씨 정보)에서 받아 창밖에 보여 줍니다.
  // 위치는 이 기기에만 남고, 약 1km 단위로 줄여서 날씨를 물을 때만 보냅니다.
  weather: {
    api: "https://api.open-meteo.com/v1/forecast",
    cacheMin: 45, // 불러온 날씨를 다시 부르지 않고 쓰는 시간(분, 5~180)
    placeHours: 12, // 받은 위치를 다시 묻지 않고 쓰는 시간(시간). 아이폰이 위치 권한을 자주 묻지 않게 합니다.
    deniedHours: 12, // 위치 권한을 거절하면 이 시간 동안은 다시 묻지 않습니다([설정]의 "다시 확인"은 바로 묻습니다).
    timeoutSec: 10, // 위치와 날씨를 기다리는 시간(초)
    fallback: "clear", // 위치를 받지 못하거나 인터넷이 없을 때 보여 줄 날씨
  },

  // ── 타이머 ────────────────────────────────────────────
  saveEverySec: 10, // 독서 중 자동 저장 간격(초)
  awayConfirmMin: 120, // 이보다 오래 화면을 떠나 있었으면 그 시간을 인정할지 묻습니다.
  keepScreenOn: true, // 독서 중 화면 꺼짐 방지(지원하는 기기에서만)
};
