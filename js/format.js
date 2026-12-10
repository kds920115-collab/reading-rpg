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
