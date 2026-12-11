// 기록을 브라우저의 localStorage에 JSON 한 덩어리로 저장합니다.
//
// 저장되는 모양:
// {
//   v: 1,
//   player:  { name },
//   totalMs: 누적 독서 시간(ms). 경험치와 레벨은 이 값에서 계산합니다.
//   level:   이미 레벨업 이벤트를 치른 레벨
//   session: 진행 중인 독서 (timer.js 참고)
//   dex:     { [몬스터 id]: { level, caughtAt, meets, lastAt } }  lastAt 은 마지막으로 만난 시각
//   history: [{ start, end, ms }]  끝낸 독서 기록(최근 1000번)
//   days:    { "2026-12-10": ms }  날짜별 독서 시간. history 에서 밀려난 오래된 날도 여기에는 남습니다.
//   titles:  { earned: { [칭호 id]: 얻은 시각 }, current: 이름 위에 걸어 둔 칭호 id 또는 null(자동) }
//   books:   읽는 책과 내 책장 (books.js 참고)
//   meet:    { countedMs, streak }  몬스터 만남. countedMs 는 만남으로 이미 친 누적 시간, streak 은 이미 만난 몬스터가 연달아 나온 횟수
// }

import { blankBooks, repairBooks } from "./books.js";
import { blankMeet, repairMeet } from "./encounter.js";
import { dayKey } from "./format.js";

export function blankState(name) {
  return {
    v: 1,
    player: { name },
    totalMs: 0,
    level: 1,
    session: { status: "idle", startedAt: null, lastCreditAt: null, sessionMs: 0 },
    dex: {},
    history: [],
    days: {},
    titles: { earned: {}, current: null },
    books: blankBooks(0),
    meet: blankMeet(0),
  };
}

const num = (v, fallback) => (Number.isFinite(v) && v >= 0 ? v : fallback);

/** 저장된 내용을 읽을 때 빠지거나 깨진 값을 기본값으로 메웁니다. */
export function repair(data, name) {
  const s = blankState(name);
  if (!data || typeof data !== "object") return s;

  if (typeof data.player?.name === "string" && data.player.name.trim()) s.player.name = data.player.name.trim();
  s.totalMs = num(data.totalMs, 0);
  if (Number.isInteger(data.level) && data.level >= 1) s.level = data.level;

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
      if (!entry || !Number.isInteger(entry.level) || entry.level < 1) continue;
      s.dex[id] = {
        level: entry.level,
        caughtAt: num(entry.caughtAt, null),
        meets: Number.isInteger(entry.meets) && entry.meets >= 1 ? entry.meets : entry.level,
        lastAt: num(entry.lastAt, null), // 이 값을 적기 전에 만난 몬스터는 비어 있습니다.
      };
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
  // 만남 정보가 없는 옛 기록은 지금부터 세기 시작합니다(지난 시간으로 몬스터가 한꺼번에 쏟아지지 않게).
  s.meet = repairMeet(data.meet, s.totalMs);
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
