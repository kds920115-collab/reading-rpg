// 몬스터가 등장하는 규칙입니다. 레벨과 상관없이 읽은 시간으로 일정하게(기본 20분마다) 한 번씩 만납니다.
// 처음 만난 몬스터는 도감에 Lv.1로 등록하고, 이미 있는 몬스터는 레벨을 1 올립니다.

const DEFAULT_EVERY_MIN = 20;
const DEFAULT_PITY = 3;

/** 만남 간격(ms). config 의 encounter.everyMin 이 없거나 잘못되었으면 20분 */
export function meetEveryMs(cfg) {
  const min = Number(cfg && cfg.everyMin);
  return Math.round((Number.isFinite(min) && min >= 0.5 ? min : DEFAULT_EVERY_MIN) * 60000);
}

/** 이미 만난 몬스터가 몇 번 연달아 나오면 다음에 새 몬스터를 보장할지. 0이면 보장하지 않습니다. */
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

/** 다음 만남까지 남은 독서 시간(ms) */
export function nextMeetInMs(state, cfg) {
  const every = meetEveryMs(cfg);
  return Math.max(0, every - (state.totalMs - state.meet.countedMs));
}

/**
 * 지난번 뒤로 쌓인 독서 시간만큼 몬스터를 만나게 하고, 만난 결과를 돌려줍니다.
 * state.meet 과 state.dex 를 직접 고칩니다.
 */
export function meetDue(state, monsters, cfg, { rng = Math.random, now = Date.now(), traits = null, slot = null } = {}) {
  const every = meetEveryMs(cfg);
  const pity = pityAfter(cfg);
  const results = [];
  while (state.totalMs - state.meet.countedMs >= every) {
    state.meet.countedMs += every;
    const forceNew = pity > 0 && state.meet.streak >= pity;
    const result = rollEncounter(monsters, state.dex, cfg, rng, now, { traits, slot, forceNew });
    if (!result) continue;
    state.meet.streak = result.isNew ? 0 : state.meet.streak + 1;
    results.push(result);
  }
  return results;
}

/**
 * 몬스터 한 마리를 뽑아 도감(dex)에 반영합니다.
 * @param monsters  monsters.json에서 읽은 목록 [{ id, name, image }]
 * @param dex       저장된 도감 { [id]: { level, caughtAt, meets, lastAt } } — 이 함수가 직접 고칩니다.
 * @param cfg       CONFIG.encounter
 * @param rng       0 이상 1 미만의 난수를 돌려주는 함수(테스트용으로 바꿔 끼울 수 있음)
 * @param now       만난 시각(ms)
 * @param opts.traits 등급과 나타나는 때(js/traits.js 의 createTraits). 없으면 모두 같은 확률로 언제나 나옵니다.
 *                    등급 확률은 새 몬스터를 고를 때(mode "fixed")에만 씁니다.
 * @param opts.slot   지금의 시간대 id. 주면 그 시간대에 나타나는 몬스터만 후보가 됩니다.
 * @param opts.forceNew true 면 아직 못 만난 몬스터가 남아 있는 한 꼭 새 몬스터가 나옵니다.
 * @returns { monster, isNew, level } 또는 목록이 비어 있으면 null
 */
export function rollEncounter(monsters, dex, cfg, rng = Math.random, now = Date.now(), { traits = null, slot = null, forceNew = false } = {}) {
  if (!monsters.length) return null;
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

  /** 등급을 먼저 확률대로 정하고 그 등급 안에서 고릅니다. 후보에 없는 등급은 빼고 비율을 다시 나눕니다. */
  const pickByTier = (list) => {
    if (!traits) return pick(list);
    const groups = new Map();
    for (const monster of list) {
      const tier = traits.tierOf(monster);
      if (!groups.has(tier)) groups.set(tier, []);
      groups.get(tier).push(monster);
    }
    const total = [...groups.keys()].reduce((sum, tier) => sum + tier.chance, 0);
    if (groups.size < 2 || !(total > 0)) return pick(list);
    let roll = rng() * total;
    for (const [tier, members] of groups) {
      roll -= tier.chance;
      if (roll < 0) return pick(members);
    }
    return pick(list);
  };

  // 지금 시간대에 나타나는 몬스터만 후보로 삼습니다. 그런 몬스터가 하나도 없으면 전체에서 고릅니다.
  let pool = monsters;
  if (traits && slot) {
    const around = monsters.filter((monster) => traits.appearsIn(monster, slot));
    if (around.length) pool = around;
  }

  let monster;
  let isNew;
  if (forceNew && pool.some((m) => !dex[m.id])) {
    monster = pickByTier(pool.filter((m) => !dex[m.id]));
    isNew = true;
  } else if (cfg.mode === "uniform") {
    // 완전 랜덤 방식: 등급 확률을 쓰지 않고, 지금 나타나는 몬스터 가운데 아무나 같은 확률로 나옵니다.
    monster = pick(pool);
    isNew = !dex[monster.id];
  } else {
    const fresh = pool.filter((m) => !dex[m.id]);
    const owned = pool.filter((m) => dex[m.id]);
    isNew = fresh.length > 0 && (owned.length === 0 || rng() < cfg.newRate);
    monster = isNew ? pickByTier(fresh) : pick(owned);
  }

  if (isNew) {
    dex[monster.id] = { level: 1, caughtAt: now, meets: 1, lastAt: now };
  } else {
    const entry = dex[monster.id];
    entry.level += 1;
    entry.meets = (entry.meets || 1) + 1;
    entry.lastAt = now;
  }
  return { monster, isNew, level: dex[monster.id].level };
}
