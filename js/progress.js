// 경험치와 레벨 계산. 경험치는 독서 1초에 1씩 쌓입니다.

/** level → level+1 에 필요한 경험치(초) */
export function needSecFor(level, cfg) {
  const first = Math.max(0.1, Number(cfg.firstMin) || 5);
  const step = Math.max(0, Number(cfg.stepMin) || 0);
  const cap = Math.max(first, Number(cfg.capMin) || first);
  const minutes = Math.min(first + step * (level - 1), cap);
  return Math.max(1, Math.round(minutes * 60));
}

/**
 * 누적 독서 시간(초)으로 현재 레벨을 구합니다.
 * 반환: { level, into, need } — into 는 현재 레벨에서 쌓인 경험치, need 는 다음 레벨까지 필요한 경험치
 */
export function levelInfo(totalSec, cfg) {
  let level = 1;
  let rest = Math.max(0, Number(totalSec) || 0);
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
