// 레벨이 오를 때 몬스터가 등장하는 규칙입니다.
// 처음 만난 몬스터는 도감에 Lv.1로 등록하고, 이미 있는 몬스터는 레벨을 1 올립니다.

/**
 * 몬스터 한 마리를 뽑아 도감(dex)에 반영합니다.
 * @param monsters  monsters.json에서 읽은 목록 [{ id, name, image }]
 * @param dex       저장된 도감 { [id]: { level, caughtAt, meets } } — 이 함수가 직접 고칩니다.
 * @param cfg       CONFIG.encounter
 * @param rng       0 이상 1 미만의 난수를 돌려주는 함수(테스트용으로 바꿔 끼울 수 있음)
 * @returns { monster, isNew, level } 또는 목록이 비어 있으면 null
 */
export function rollEncounter(monsters, dex, cfg, rng = Math.random, now = Date.now()) {
  if (!monsters.length) return null;
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

  let monster;
  let isNew;
  if (cfg.mode === "uniform") {
    monster = pick(monsters);
    isNew = !dex[monster.id];
  } else {
    const fresh = monsters.filter((m) => !dex[m.id]);
    const owned = monsters.filter((m) => dex[m.id]);
    isNew = fresh.length > 0 && (owned.length === 0 || rng() < cfg.newRate);
    monster = pick(isNew ? fresh : owned);
  }

  if (isNew) {
    dex[monster.id] = { level: 1, caughtAt: now, meets: 1 };
  } else {
    dex[monster.id].level += 1;
    dex[monster.id].meets = (dex[monster.id].meets || 1) + 1;
  }
  return { monster, isNew, level: dex[monster.id].level };
}
