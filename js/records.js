// 독서 기록 화면에 보여 줄 내용을 계산합니다. 화면은 건드리지 않고 값만 만듭니다.
//
//   state.days     날짜별 독서 시간 { "2026-12-10": ms }
//   state.history  끝낸 독서 하나하나 [{ start, end, ms }] (최근 1000번)

import { dayKey, dayLabel, dayShort, monthLabel, timeText, weekdayOf } from "./format.js";

const DAY_MS = 86400000;

/** 진행 중인 독서에서 지금까지 쌓인 시간(ms). 진행 중이 아니면 0 */
function liveMsOf(state) {
  const session = state.session || {};
  return session.status !== "idle" && session.startedAt ? Math.round(session.sessionMs || 0) : 0;
}

/** 날짜별 독서 시간에, 아직 끝내지 않은 독서를 시작한 날의 시간으로 더한 것 */
export function daysWithLive(state) {
  const days = { ...(state.days || {}) };
  const liveMs = liveMsOf(state);
  if (liveMs > 0) {
    const key = dayKey(state.session.startedAt);
    days[key] = (days[key] || 0) + liveMs;
  }
  return days;
}

/**
 * @param state 저장된 기록
 * @param now   지금 시각(ms)
 * @returns {
 *   todayMs, weekMs, totalMs, daysRead,
 *   week:   [{ key, weekday, label, ms, isToday }]   오래된 날부터 오늘까지 7일
 *   months: [{ key, label, ms, days: [{ key, label, ms, sessions }] }]   최근 달부터, 달 안에서는 최근 날짜부터
 *           sessions: [{ from, to, ms, live }]  그날 읽은 한 번 한 번. live 는 아직 끝내지 않은 독서
 * }
 */
export function summarize(state, now = Date.now()) {
  // 진행 중인 독서는 아직 끝나지 않았어도 시작한 날의 시간에 넣어 보여 줍니다.
  const days = daysWithLive(state);
  const session = state.session || {};
  const liveMs = liveMsOf(state);
  const today = dayKey(now);

  // 오늘을 끝으로 하는 7일. 날짜 계산은 정오를 기준으로 해서 하루가 23·25시간인 날에도 밀리지 않게 합니다.
  const noon = new Date(now);
  noon.setHours(12, 0, 0, 0);
  const week = [];
  for (let back = 6; back >= 0; back--) {
    const key = dayKey(noon.getTime() - back * DAY_MS);
    week.push({ key, weekday: weekdayOf(key), label: dayLabel(key), ms: days[key] || 0, isToday: key === today });
  }

  // 날짜별로 그날 읽은 한 번 한 번을 묶습니다.
  const byDay = new Map();
  const put = (key, entry) => {
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push(entry);
  };
  for (const record of state.history || []) {
    const at = record.start ?? record.end; // 시작 시각을 모르는 기록은 끝난 날에 넣습니다.
    if (at == null || !(record.ms > 0)) continue;
    put(dayKey(at), {
      from: record.start == null ? "" : timeText(record.start),
      to: record.end == null ? "" : timeText(record.end),
      ms: record.ms,
      live: false,
    });
  }
  if (liveMs > 0) put(dayKey(session.startedAt), { from: timeText(session.startedAt), to: "", ms: liveMs, live: true });

  // 달별로 묶습니다. 날짜 열쇠는 글자 순서가 곧 날짜 순서입니다.
  const months = [];
  let daysRead = 0;
  for (const key of Object.keys(days).sort().reverse()) {
    if (!(days[key] > 0)) continue;
    const monthKey = key.slice(0, 7);
    let month = months[months.length - 1];
    if (!month || month.key !== monthKey) {
      month = { key: monthKey, label: monthLabel(monthKey), ms: 0, days: [] };
      months.push(month);
    }
    month.ms += days[key];
    month.days.push({ key, label: dayShort(key), ms: days[key], sessions: byDay.get(key) || [] }); // 달은 묶음의 이름에 있으므로 날짜만 적습니다.
    daysRead += 1;
  }

  return {
    todayMs: days[today] || 0,
    weekMs: week.reduce((sum, day) => sum + day.ms, 0),
    totalMs: state.totalMs || 0,
    daysRead,
    week,
    months,
  };
}
