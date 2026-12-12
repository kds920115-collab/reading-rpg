// 서고의 작품을 발견하는 규칙입니다. 레벨과 상관없이 읽은 시간으로 일정하게(기본 20분마다) 한 번씩 발견합니다.
// 처음 발견한 작품은 서고에 1권으로 꽂히고, 이미 있는 작품을 다시 발견하면 보유 권수가 1 늘어납니다.

const DEFAULT_EVERY_MIN = 20;
const DEFAULT_PITY = 3;

/** 만남 간격(ms). config 의 encounter.everyMin 이 없거나 잘못되었으면 20분 */
export function meetEveryMs(cfg) {
  const min = Number(cfg && cfg.everyMin);
  return Math.round((Number.isFinite(min) && min >= 0.5 ? min : DEFAULT_EVERY_MIN) * 60000);
}

/** 이미 있는 작품이 몇 번 연달아 나오면 다음에 새 작품을 보장할지. 0이면 보장하지 않습니다. */
export function pityAfter(cfg) {
  const n = cfg && cfg.pityAfter;
  return Number.isInteger(n) && n >= 0 ? n : DEFAULT_PITY;
}

export function blankMeet(totalMs) {
  return { countedMs: totalMs, streak: 0 };
}

export function repairMeet(raw, totalMs) {
  if (!raw || typeof raw !== "object" || !Number.isFinite(raw.countedMs) || raw.countedMs < 0) return blankMeet(totalMs);
  return {
    countedMs: Math.min(raw.countedMs, totalMs),
    streak: Number.isInteger(raw.streak) && raw.streak >= 0 ? raw.streak : 0,
  };
}

/** 다음 발견까지 남은 독서 시간(ms) */
export function nextMeetInMs(state, cfg) {
  const every = meetEveryMs(cfg);
  return Math.max(0, every - (state.totalMs - state.meet.countedMs));
}

const DEFAULT_RARITY = { common: 70, rare: 25, legend: 5 };

/** 등급별 발견 확률(비율). config 의 encounter.rarity 에 없는 등급은 기본값을 씁니다. */
export function rarityWeights(cfg) {
  const given = cfg && cfg.rarity && typeof cfg.rarity === "object" ? cfg.rarity : {};
  const out = {};
  for (const [id, base] of Object.entries(DEFAULT_RARITY)) out[id] = Number.isFinite(given[id]) && given[id] >= 0 ? given[id] : base;
  return out;
}

/**
 * 지난번 뒤로 쌓인 독서 시간만큼 작품을 발견하게 하고, 그 결과를 돌려줍니다.
 * state.meet 과 state.dex 를 직접 고칩니다.
 */
export function meetDue(state, works, cfg, { rng = Math.random, now = Date.now() } = {}) {
  const every = meetEveryMs(cfg);
  const pity = pityAfter(cfg);
  const results = [];
  while (state.totalMs - state.meet.countedMs >= every) {
    state.meet.countedMs += every;
    const forceNew = pity > 0 && state.meet.streak >= pity;
    const result = rollEncounter(works, state.dex, cfg, rng, now, { forceNew });
    if (!result) continue;
    state.meet.streak = result.isNew ? 0 : state.meet.streak + 1;
    results.push(result);
  }
  return results;
}

/**
 * 작품 하나를 발견합니다. dex(서고 기록)를 직접 고칩니다.
 * @param works     작품 목록(js/library.js)
 * @param dex       서고 기록 { [id]: { count, foundAt, lastAt } }
 * @param cfg       CONFIG.encounter
 *                  mode "fixed"   : newRate 확률로 아직 없는 작품, 나머지는 이미 있는 작품을 한 권 더
 *                  mode "uniform" : 전체에서 완전 랜덤
 *                  새 작품은 등급을 먼저 확률(rarity)대로 정하고 그 등급 안에서 고릅니다.
 * @param rng       0 이상 1 미만의 난수를 돌려주는 함수(테스트용으로 바꿔 끼울 수 있음)
 * @param now       발견한 시각(ms)
 * @param opts.forceNew true 면 아직 없는 작품이 남아 있는 한 꼭 새 작품이 나옵니다.
 * @returns { work, isNew, count } 또는 목록이 비어 있으면 null
 */
export function rollEncounter(works, dex, cfg, rng = Math.random, now = Date.now(), { forceNew = false } = {}) {
  if (!works.length) return null;
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  const weights = rarityWeights(cfg);

  /** 등급을 먼저 확률대로 정하고 그 등급 안에서 고릅니다. 후보에 없는 등급은 빼고 비율을 다시 나눕니다. */
  const pickByRarity = (list) => {
    const groups = new Map();
    for (const work of list) {
      if (!groups.has(work.rarity)) groups.set(work.rarity, []);
      groups.get(work.rarity).push(work);
    }
    const total = [...groups.keys()].reduce((sum, id) => sum + (weights[id] || 0), 0);
    if (groups.size < 2 || !(total > 0)) return pick(list);
    let roll = rng() * total;
    for (const [id, members] of groups) {
      roll -= weights[id] || 0;
      if (roll < 0) return pick(members);
    }
    return pick(list);
  };

  const fresh = works.filter((w) => !dex[w.id]);
  const owned = works.filter((w) => dex[w.id]);
  let work;
  let isNew;
  if (forceNew && fresh.length) {
    work = pickByRarity(fresh);
    isNew = true;
  } else if (cfg.mode === "uniform") {
    work = pick(works);
    isNew = !dex[work.id];
  } else {
    isNew = fresh.length > 0 && (owned.length === 0 || rng() < cfg.newRate);
    work = isNew ? pickByRarity(fresh) : pick(owned);
  }

  if (isNew) {
    dex[work.id] = { count: 1, foundAt: now, lastAt: now };
  } else {
    const entry = dex[work.id];
    entry.count += 1;
    entry.lastAt = now;
  }
  return { work, isNew, count: dex[work.id].count };
}
