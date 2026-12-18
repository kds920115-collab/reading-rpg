// 경험치와 레벨 계산. 경험치는 독서 1초에 1씩 쌓입니다.

/** level → level+1 에 필요한 경험치(초) */
export function needSecFor(level, cfg) {
  const first = Math.max(0.1, Number(cfg.firstMin) || 5);
  const step = Math.max(0, Number(cfg.stepMin) || 0);
  const cap = Math.max(first, Number(cfg.capMin) || first);
  const minutes = Math.min(first + step * (level - 1), cap);
  return Math.max(1, Math.round(minutes * 60));
}

/** 2026-12-17 까지 쓰던 레벨 곡선. 그때까지 오른 레벨을 그대로 지키는 데만 씁니다. */
export const LEGACY_LEVEL = { firstMin: 5, stepMin: 2, capMin: 30 };

/**
 * 누적 독서 시간(초)으로 현재 레벨을 구합니다.
 * anchor({ level, into, at }, 모두 초)가 있으면 그 레벨과 경험치에서 출발해, at 이후에 읽은 시간만 지금 곡선으로 계산합니다.
 * (곡선을 바꿔도 이미 오른 레벨이 내려가지 않게 하려는 것입니다.)
 * 반환: { level, into, need } — into 는 현재 레벨에서 쌓인 경험치, need 는 다음 레벨까지 필요한 경험치
 */
export function levelInfo(totalSec, cfg, anchor = null) {
  const total = Math.max(0, Number(totalSec) || 0);
  let level = 1;
  let rest = total;
  if (anchor) {
    level = anchor.level;
    rest = anchor.into + Math.max(0, total - anchor.at);
  }
  for (;;) {
    const need = needSecFor(level, cfg);
    if (rest < need) return { level, into: rest, need };
    if (need === needSecFor(level + 1, cfg)) {
      // 필요 경험치가 더 늘지 않는 구간에 들어서면 남은 레벨을 한 번에 계산합니다.
      const jump = Math.floor(rest / need);
      return { level: level + jump, into: rest - jump * need, need };
    }
    rest -= need;
    level += 1;
  }
}

/** 옛 곡선으로 오른 기록의 출발점을 만듭니다. 읽은 시간이 없으면 null(처음부터 지금 곡선). */
export function legacyAnchor(totalSec) {
  const total = Math.max(0, Number(totalSec) || 0);
  if (!total) return null;
  const info = levelInfo(total, LEGACY_LEVEL);
  return { level: info.level, into: info.into, at: total };
}

/** 저장된 출발점을 검사합니다. 깨졌으면 null. */
export function cleanAnchor(raw) {
  if (!raw || typeof raw !== "object") return null;
  const ok = Number.isInteger(raw.level) && raw.level >= 1 && Number.isFinite(raw.into) && raw.into >= 0 && Number.isFinite(raw.at) && raw.at >= 0;
  return ok ? { level: raw.level, into: raw.into, at: raw.at } : null;
}
