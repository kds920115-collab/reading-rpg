// 칭호 목록입니다. 조건을 채우면 얻고, [설정]에서 이름 위에 걸 칭호를 고릅니다.
// 자유롭게 고치거나 늘려도 됩니다. id 는 얻은 기록이 연결되는 이름이라, 한번 정하면 바꾸지 않는 편이 좋습니다.
//
// 한 줄이 칭호 하나입니다: { id: "이름표", name: "화면에 보이는 칭호", when: { 조건 } }
// when 에 적은 조건을 모두 채워야 얻습니다. 비워 두면 처음부터 가지고 있습니다. 쓸 수 있는 조건:
//   hours    누적 독서 시간(시간)
//   days     책을 읽은 날 수
//   streak   하루도 빠지지 않고 이어서 읽은 날 수(지금까지 가장 길었던 기록)
//   session  한 번에 읽은 시간(분)
//   level    레벨
//   dex      문학 서고에 모은 작품 수(같은 작품을 여러 권 가져도 한 편). "all" 이면 전부
//   kr, wd   한국문학, 세계문학에서 모은 작품 수. "all" 이면 그 갈래 전부
//   night    밤에 시작한 독서 횟수   (시간은 아래 HOURS 의 night)
//   dawn     새벽에 시작한 독서 횟수 (시간은 아래 HOURS 의 dawn)
//   rarity   그 등급의 작품을 모은 수. 등급은 "common"(일반), "rare"(희귀), "legend"(전설)
//            { rarity: "legend" } 는 한 편, { rarity: "rare", count: 5 } 는 다섯 편
// 조건 설명은 자동으로 만들어집니다. 직접 쓰고 싶으면 how: "설명" 을 덧붙이면 됩니다.

export const TITLES = [
  { id: "open", name: "책을 편 사람", when: {} },

  // 누적 독서 시간
  { id: "hours-1", name: "첫 장을 넘긴 사람", when: { hours: 1 } },
  { id: "hours-10", name: "책벌레", when: { hours: 10 } },
  { id: "hours-30", name: "서재의 단골", when: { hours: 30 } },
  { id: "hours-100", name: "백 시간의 독서가", when: { hours: 100 } },
  { id: "hours-300", name: "서재의 주인", when: { hours: 300 } },

  // 이어서 읽은 날
  { id: "streak-4", name: "작심삼일을 넘긴 사람", when: { streak: 4 } },
  { id: "streak-7", name: "일주일 개근", when: { streak: 7 } },
  { id: "streak-30", name: "한 달 개근", when: { streak: 30 } },
  { id: "streak-100", name: "백일 독서", when: { streak: 100 } },

  // 한 번에 읽은 시간
  { id: "session-60", name: "한 시간 몰입", when: { session: 60 } },
  { id: "session-120", name: "시간을 잊은 사람", when: { session: 120 } },

  // 읽는 시간대
  { id: "night-10", name: "올빼미 독서가", when: { night: 10 } },
  { id: "dawn-10", name: "새벽 독서가", when: { dawn: 10 } },

  // 문학 서고 (id 는 예전 도감 칭호의 것을 그대로 써서, 이미 얻은 칭호가 이어집니다)
  { id: "dex-10", name: "수집의 시작", when: { dex: 10 } },
  { id: "dex-50", name: "서고지기", when: { dex: 50 } },
  { id: "dex-100", name: "백 권의 벗", when: { dex: 100 } },
  { id: "dex-200", name: "이백 권의 서가", when: { dex: 200 } },
  { id: "dex-all", name: "서고를 완성한 사람", when: { dex: "all" } },
  { id: "kr-all", name: "한국문학 전집", when: { kr: "all" } },
  { id: "wd-all", name: "세계문학 전집", when: { wd: "all" } },
  { id: "legend", name: "전설을 찾은 사람", when: { rarity: "legend" } },

  // 독서 중 희귀 문구(★)와 전설 문구(◆). 개수는 data/status.js 의 RARE, LEGEND 에서 처음 본 문구의 수입니다.
  { id: "rare-line-1", name: "서재의 목격자", when: { rareLines: 1 } },
  { id: "rare-line-5", name: "행간을 읽는 자", when: { rareLines: 5 } },
  { id: "rare-line-all", name: "서고의 비밀 수집가", when: { rareLines: "all" } },
  { id: "legend-line-1", name: "활자가 선택한 독서가", when: { legendLines: 1 } },
];

// night·dawn 조건에서 말하는 시간. [몇 시부터, 몇 시 전까지]
export const HOURS = {
  night: [22, 4],
  dawn: [4, 7],
};

// 칭호를 얻었을 때 대화창에 나오는 문구. {name} 에 칭호가, {count} 에 개수가 들어갑니다.
export const LINES = {
  earned: "칭호 「{name}」{을/를} 얻었다!",
  many: "칭호 {count}개를 얻었다! [설정]에서 확인해 보자.",
};
