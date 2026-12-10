// 독서 타이머. 초를 하나씩 세지 않고, 마지막으로 정산한 시각과 지금 시각의 차이를 더합니다.
// 그래서 화면이 잠겨 앱이 멈춰 있었어도 다시 열면 그동안의 시간이 한꺼번에 반영됩니다.
//
// state.session = { status: "idle" | "running" | "paused", startedAt, lastCreditAt, sessionMs }
//   sessionMs    이번 독서에서 쌓인 시간
//   lastCreditAt 마지막으로 정산한 시각(달리는 중에만 값이 있음)

import { dayKey } from "./format.js";

const idleSession = () => ({ status: "idle", startedAt: null, lastCreditAt: null, sessionMs: 0 });

export function startSession(state, now) {
  if (state.session.status !== "idle") return false;
  state.session = { status: "running", startedAt: now, lastCreditAt: now, sessionMs: 0 };
  return true;
}

/** 지난 정산 이후 흐른 시간을 누적 시간과 이번 독서 시간에 더합니다. speed 는 테스트 배속. */
export function credit(state, now, speed = 1) {
  const s = state.session;
  if (s.status !== "running") return 0;
  const gap = now - s.lastCreditAt;
  s.lastCreditAt = now;
  if (!(gap > 0)) return 0; // 기기 시계가 뒤로 돌아간 경우는 더하지 않습니다.
  const add = gap * speed;
  state.totalMs += add;
  s.sessionMs += add;
  return add;
}

/** 마지막 정산 이후 아직 반영되지 않은 시간(ms) */
export function awayGapMs(state, now) {
  const s = state.session;
  return s.status === "running" ? Math.max(0, now - s.lastCreditAt) : 0;
}

/** 떠나 있던 시간을 인정하지 않고 버립니다. */
export function discardGap(state, now) {
  if (state.session.status === "running") state.session.lastCreditAt = now;
}

export function pauseSession(state, now, speed = 1) {
  if (state.session.status !== "running") return false;
  credit(state, now, speed);
  state.session.status = "paused";
  state.session.lastCreditAt = null;
  return true;
}

export function resumeSession(state, now) {
  if (state.session.status !== "paused") return false;
  state.session.status = "running";
  state.session.lastCreditAt = now;
  return true;
}

/** 독서를 끝내고 기록에 남깁니다. 반환: { start, end, ms } 또는 진행 중이 아니면 null */
export function stopSession(state, now, speed = 1, endedAt = now) {
  const s = state.session;
  if (s.status === "idle") return null;
  credit(state, now, speed);
  const record = { start: s.startedAt, end: endedAt, ms: Math.round(s.sessionMs) };
  if (record.ms > 0) {
    state.history.push(record);
    if (state.history.length > 1000) state.history.splice(0, state.history.length - 1000);
    // 날짜별 시간에도 더합니다. 자정을 넘긴 독서는 시작한 날의 기록으로 칩니다.
    if (!state.days) state.days = {};
    const key = dayKey(record.start ?? record.end);
    state.days[key] = (state.days[key] || 0) + record.ms;
  }
  state.session = idleSession();
  return record;
}

/** 기록을 남기지 않고 진행 중인 독서를 없앱니다. */
export function abandonSession(state) {
  state.session = idleSession();
}
