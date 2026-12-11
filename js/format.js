// 숫자와 시간을 화면용 글자로 바꾸는 작은 함수들입니다.

export const pad = (n, width = 2) => String(n).padStart(width, "0");

/** 도감 번호: 7 → "007" */
export const no3 = (id) => pad(id, 3);

/** 타이머 표시: 3725000 → "01:02:05" */
export function clockText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** 남은 시간: "1시간 5분", "4분 59초", "5분", "40초" — 초는 올림해서 0초가 보이지 않게 합니다. */
export function remainText(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h) return m ? `${h}시간 ${m}분` : `${h}시간`;
  if (m) return r ? `${m}분 ${r}초` : `${m}분`;
  return `${r}초`;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** 날짜 열쇠: "2026-12-10" (기기의 현지 시각 기준). 날짜별 기록을 모을 때 씁니다. */
export function dayKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 날짜 열쇠를 읽기 좋게: "2026-12-10" → "12월 10일 (목)" */
export function dayLabel(key) {
  return `${Number(key.split("-")[1])}월 ${dayShort(key)}`;
}

/** 달 이름 아래에 적는 짧은 날짜: "2026-12-10" → "10일 (목)" */
export function dayShort(key) {
  return `${Number(key.split("-")[2])}일 (${weekdayOf(key)})`;
}

/** 달 이름: "2026-12" 또는 "2026-12-10" → "2026년 12월" */
export function monthLabel(key) {
  const [y, m] = key.split("-").map(Number);
  return `${y}년 ${m}월`;
}

/** 요일 한 글자: "목" */
export function weekdayOf(key) {
  const [y, m, d] = key.split("-").map(Number);
  return WEEKDAYS[new Date(y, m - 1, d).getDay()];
}

/** 시각: "14:05" */
export function timeText(ms) {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 날짜: 2026.12.10 (기기의 현지 시각 기준) */
export function dateText(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

/** 문장용 시간: "1시간 5분", "25분", "40초" */
export function durationText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return m ? `${h}시간 ${m}분` : `${h}시간`;
  if (m) return `${m}분`;
  return `${s}초`;
}

/** 기록 화면의 시간 표시: 아무것도 없으면 "0분", 1분이 안 되면 초로, 100시간부터는 시간만 적습니다. */
export function spanText(ms) {
  if (!(ms >= 1000)) return "0분";
  const hours = Math.floor(ms / 3600000);
  return hours >= 100 ? `${hours}시간` : durationText(ms);
}
