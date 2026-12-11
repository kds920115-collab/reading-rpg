// 몬스터의 등급(희귀도)과 나타나는 때.
// 값은 data/traits.js 에서 읽고, monsters.json 의 그 몬스터 줄에 rarity·time 이 있으면 그쪽을 먼저 씁니다.
// traits.js 는 직접 고쳐 쓰는 파일이라, 읽을 수 없게 되어도 앱은 등급 없이 계속 실행되게 합니다.

/** "1-10, 15, 20-25" 나 [1, "5-9"] 를 번호 묶음(Set)으로 바꿉니다. 알아볼 수 없는 부분은 건너뜁니다. */
export function parseIds(value) {
  const ids = new Set();
  const parts = Array.isArray(value) ? value : [value];
  for (const part of parts) {
    if (Number.isInteger(part) && part >= 1) {
      ids.add(part);
      continue;
    }
    if (typeof part !== "string") continue;
    // "1 - 10"처럼 줄표 둘레에 빈칸을 넣어 적어도 한 덩어리로 읽습니다.
    for (const piece of part.replace(/\s*([-~])\s*/g, "$1").split(/[,\s]+/)) {
      const range = /^(\d+)[-~](\d+)$/.exec(piece);
      if (range) {
        const from = Math.min(Number(range[1]), Number(range[2]));
        const to = Math.min(Math.max(Number(range[1]), Number(range[2])), from + 9999); // 잘못 적은 큰 범위에 멈추지 않도록
        for (let id = Math.max(1, from); id <= to; id++) ids.add(id);
      } else if (/^\d+$/.test(piece) && Number(piece) >= 1) {
        ids.add(Number(piece));
      }
    }
  }
  return ids;
}

const text = (value, fallback = "") => (typeof value === "string" && value.trim() ? value.trim() : fallback);

/** data/traits.js 의 내용을 쓸 수 있는 모양으로 정리합니다. */
export function cleanTraits(file) {
  const tiers = [];
  for (const row of Array.isArray(file?.RARITY) ? file.RARITY : []) {
    const id = text(row?.id);
    if (!id || tiers.some((tier) => tier.id === id)) continue;
    const chance = Number(row.chance);
    tiers.push({
      id,
      label: text(row.label, id),
      chance: Number.isFinite(chance) && chance > 0 ? chance : 0,
      line: text(row.line),
      ids: parseIds(row.ids),
    });
  }
  const times = [];
  for (const row of Array.isArray(file?.TIMES) ? file.TIMES : []) {
    const id = text(row?.id);
    const slots = (Array.isArray(row?.slots) ? row.slots : []).filter((slot) => typeof slot === "string" && slot);
    if (!id || !slots.length || times.some((time) => time.id === id)) continue;
    times.push({ id, label: text(row.label, id), slots, ids: parseIds(row.ids) });
  }
  return { tiers, times };
}

/**
 * data/traits.js 를 읽어 옵니다.
 * @returns { tiers, times, error } — 읽지 못하면 error 에 이유가 담기고 등급과 때는 비어 있습니다.
 */
export async function loadTraits(url = "../data/traits.js") {
  try {
    return { ...cleanTraits(await import(url)), error: "" };
  } catch (err) {
    return { tiers: [], times: [], error: (err && err.message) || "알 수 없는 오류" };
  }
}

/**
 * 몬스터마다 등급과 나타나는 때를 찾아 주는 도구를 만듭니다.
 * @param raw      loadTraits 또는 cleanTraits 의 결과. 없으면 모든 몬스터가 등급 없이 언제나 나타납니다.
 * @param monsters 몬스터 목록. 항목에 rarity·time 이 적혀 있으면 traits.js 의 번호보다 먼저 씁니다.
 */
export function createTraits(raw, monsters = []) {
  const tiers = (raw?.tiers?.length ? raw.tiers : [{ id: "common", label: "", chance: 1, line: "", ids: new Set() }]).map((tier, index) => ({
    id: tier.id,
    label: tier.label,
    chance: tier.chance,
    line: tier.line,
    index,
  }));
  const times = (raw?.times || []).map((time) => ({ id: time.id, label: time.label, slots: time.slots }));

  const tierById = new Map();
  const timeById = new Map();
  for (const monster of monsters) {
    // 등급: monsters.json 에 적힌 값 → traits.js 의 번호(희귀한 쪽이 먼저) → 맨 위 등급
    let tier = tiers.find((t) => t.id === monster.rarity);
    if (!tier && raw?.tiers) {
      for (let i = raw.tiers.length - 1; i >= 1 && !tier; i--) if (raw.tiers[i].ids.has(monster.id)) tier = tiers[i];
    }
    tierById.set(monster.id, tier || tiers[0]);

    // 때: monsters.json 에 적힌 값("any" 는 언제나) → traits.js 의 번호 → 언제나
    let time = times.find((t) => t.id === monster.time) || null;
    if (!time && monster.time !== "any" && raw?.times) {
      const found = raw.times.findIndex((t) => t.ids.has(monster.id));
      if (found >= 0) time = times[found];
    }
    timeById.set(monster.id, time);
  }

  return {
    tiers,
    times,
    /** 등급을 나눠 쓰는지(둘 이상인지). 하나뿐이면 화면에 등급을 표시하지 않습니다. */
    ranked: tiers.length > 1,
    /** 몬스터의 등급 { id, label, chance, line, index } */
    tierOf: (monster) => tierById.get(monster.id) || tiers[0],
    /** 몬스터가 나타나는 때 { id, label, slots }. 언제나 나타나면 null */
    timeOf: (monster) => timeById.get(monster.id) || null,
    /** 그 시간대(config 의 scene.slots id)에 나타나는 몬스터인지 */
    appearsIn(monster, slot) {
      const time = timeById.get(monster.id);
      return !time || time.slots.includes(slot);
    },
  };
}
