// 기록을 브라우저의 localStorage에 JSON 한 덩어리로 저장합니다.
//
// 저장되는 모양:
// {
//   v: 1,
//   player:  { name },
//   totalMs: 누적 독서 시간(ms). 경험치와 레벨은 이 값에서 계산합니다.
//   level:   이미 레벨업 이벤트를 치른 레벨
//   levelAnchor: { level, into, at } 또는 null. 레벨 곡선을 바꾸기 전까지 오른 레벨과 그 시점(초). progress.js 참고
//   session: 진행 중인 독서 (timer.js 참고)
//   dex:     { [작품 id]: { count, foundAt, lastAt } }  문학 서고. count 는 보유 권수, lastAt 은 마지막으로 발견한 시각
//            (예전 몬스터 도감의 { level, caughtAt, meets, lastAt } 는 읽을 때 자동으로 바꿉니다: 같은 번호의 작품, 레벨 → 권수)
//   history: [{ start, end, ms }]  끝낸 독서 기록(최근 1000번)
//   days:    { "2026-12-10": ms }  날짜별 독서 시간. history 에서 밀려난 오래된 날도 여기에는 남습니다.
//   titles:  { earned: { [칭호 id]: 얻은 시각 }, current: 이름 위에 걸어 둔 칭호 id 또는 null(자동) }
//   books:   읽는 책과 내 책장 (books.js 참고)
//   lines:   { seen: { id: 처음 본 시각 } }  독서 중에 본 희귀·전설 문구(data/status.js 의 RARE, LEGEND)
//   meet:    { countedMs, streak }  작품 발견. countedMs 는 발견으로 이미 친 누적 시간, streak 은 이미 있는 작품이 연달아 나온 횟수
// }

import { blankBooks, repairBooks } from "./books.js";
import { blankMeet, repairMeet } from "./encounter.js";
import { repairLines } from "./lines.js";
import { dayKey } from "./format.js";
import { cleanAnchor, legacyAnchor } from "./progress.js";

export function blankState(name) {
  return {
    v: 1,
    player: { name },
    totalMs: 0,
    level: 1,
    levelAnchor: null,
    session: { status: "idle", startedAt: null, lastCreditAt: null, sessionMs: 0 },
    dex: {},
    history: [],
    days: {},
    titles: { earned: {}, current: null },
    books: blankBooks(0),
    meet: blankMeet(0),
    lines: { seen: {} },
  };
}

const num = (v, fallback) => (Number.isFinite(v) && v >= 0 ? v : fallback);

/** 저장된 내용을 읽을 때 빠지거나 깨진 값을 기본값으로 메웁니다. */
/**
 * 서고 기록 한 칸을 정리합니다. 예전 몬스터 도감의 칸({ level, caughtAt, meets })은 권수로 바꿉니다.
 * 번호는 그대로 둡니다(예전 1~151번 → 한국문학 1~151번).
 */
export function dexEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const whole = (value) => (Number.isInteger(value) && value >= 1 ? value : 0);
  const count = whole(entry.count) || whole(entry.level) || whole(entry.meets);
  if (!count) return null;
  const when = (value) => (Number.isFinite(value) ? value : null);
  return { count, foundAt: when(entry.foundAt) ?? when(entry.caughtAt), lastAt: when(entry.lastAt) };
}

export function repair(data, name) {
  const s = blankState(name);
  if (!data || typeof data !== "object") return s;

  if (typeof data.player?.name === "string" && data.player.name.trim()) s.player.name = data.player.name.trim();
  s.totalMs = num(data.totalMs, 0);
  if (Number.isInteger(data.level) && data.level >= 1) s.level = data.level;
  // 레벨 곡선이 바뀌기 전의 기록(levelAnchor 가 없는 기록)은 그때까지 오른 레벨을 옛 곡선으로 계산해 지켜 둡니다.
  s.levelAnchor = "levelAnchor" in data ? cleanAnchor(data.levelAnchor) : legacyAnchor(s.totalMs / 1000);
  if (s.levelAnchor && s.levelAnchor.at > s.totalMs / 1000) s.levelAnchor = legacyAnchor(s.totalMs / 1000);

  const ses = data.session;
  if (ses && (ses.status === "running" || ses.status === "paused")) {
    const running = ses.status === "running";
    if (!running || Number.isFinite(ses.lastCreditAt)) {
      s.session = {
        status: ses.status,
        startedAt: num(ses.startedAt, null),
        lastCreditAt: running ? ses.lastCreditAt : null,
        sessionMs: num(ses.sessionMs, 0),
      };
    }
  }

  if (data.dex && typeof data.dex === "object") {
    for (const [id, entry] of Object.entries(data.dex)) {
      const converted = dexEntry(entry);
      if (converted) s.dex[id] = converted;
    }
  }

  if (Array.isArray(data.history)) {
    s.history = data.history
      .filter((r) => r && Number.isFinite(r.ms) && r.ms > 0)
      .map((r) => ({ start: num(r.start, null), end: num(r.end, null), ms: r.ms }))
      .slice(-1000);
  }

  if (data.days && typeof data.days === "object") {
    for (const [key, ms] of Object.entries(data.days)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && Number.isFinite(ms) && ms > 0) s.days[key] = ms;
    }
  }
  // 날짜별 기록이 생기기 전에 저장된 기록이면, 끝낸 독서 기록에서 날짜별 시간을 만들어 둡니다.
  if (!Object.keys(s.days).length) {
    for (const record of s.history) {
      const at = record.start ?? record.end; // 시작 시각을 모르면 끝난 날로 칩니다.
      if (at === null) continue;
      const key = dayKey(at);
      s.days[key] = (s.days[key] || 0) + record.ms;
    }
  }

  if (data.titles && typeof data.titles === "object") {
    for (const [id, at] of Object.entries(data.titles.earned || {})) {
      if (Number.isFinite(at) && at > 0) s.titles.earned[id] = at;
    }
    if (typeof data.titles.current === "string" && s.titles.earned[data.titles.current]) s.titles.current = data.titles.current;
  }

  // 책 정보가 없는 옛 기록은 빈 책장으로 시작하고, 그때까지 읽은 시간은 어느 책에도 넣지 않습니다.
  s.books = repairBooks(data.books, s.totalMs);
  // 만남 정보가 없는 옛 기록은 지금부터 세기 시작합니다(지난 시간으로 작품이 한꺼번에 쏟아지지 않게).
  s.meet = repairMeet(data.meet, s.totalMs);
  // 본 희귀·전설 문구(옛 기록에는 없으니 빈 칸으로 시작합니다)
  s.lines = repairLines(data.lines);
  return s;
}

/** key 이름의 저장 칸을 엽니다. localStorage를 쓸 수 없으면 창을 닫을 때까지만 기억합니다. */
export function openStore(key, defaultName) {
  let persistent = true;
  let memory = null;

  try {
    localStorage.setItem(`${key}.probe`, "1");
    localStorage.removeItem(`${key}.probe`);
  } catch {
    persistent = false;
  }

  const read = () => {
    if (!persistent) return memory;
    try {
      return localStorage.getItem(key);
    } catch {
      persistent = false;
      return memory;
    }
  };

  const write = (text) => {
    memory = text;
    if (!persistent) return false;
    try {
      localStorage.setItem(key, text);
      return true;
    } catch {
      persistent = false;
      return false;
    }
  };

  return {
    get persistent() {
      return persistent;
    },
    load() {
      const raw = read();
      if (!raw) return blankState(defaultName);
      try {
        return repair(JSON.parse(raw), defaultName);
      } catch {
        // 읽을 수 없는 기록은 지우지 않고 따로 보관해 둡니다.
        try {
          localStorage.setItem(`${key}.broken`, raw);
        } catch {
          /* 보관하지 못해도 앱은 계속 실행합니다. */
        }
        return blankState(defaultName);
      }
    },
    save(state) {
      return write(JSON.stringify(state));
    },
    reset() {
      const fresh = blankState(defaultName);
      write(JSON.stringify(fresh));
      return fresh;
    },
  };
}
