// 문학 서고의 작품 목록을 data/books.json 에서 읽어 옵니다. 코드에는 작품 정보를 적어 두지 않습니다.
// (읽는 책과 내 책장은 js/books.js, 그 문구는 data/books.js 입니다. 이름이 비슷하지만 다른 기능입니다.)
//
// books.json 한 줄의 모양:
//   { "id": 1, "category": "kr", "number": 1, "title": "삼국유사", "author": "일연", "genre": "고전", "meta": "고려",
//     "rarity": "legend", "rarityLabel": "전설", "icon": "assets/books/book_kr_legend.png", "desc": "한 줄 소개" }
//   id        서고 번호. 기록이 이 번호에 연결됩니다.
//   category  "kr" 한국문학, "wd" 세계문학
//   number    그 갈래 안의 번호(#001)
//   rarity    "common" 일반, "rare" 희귀, "legend" 전설. 발견 확률은 data/config.js 의 encounter.rarity

import { CONFIG } from "../data/config.js";

export const CATEGORIES = [
  { id: "kr", label: "한국문학" },
  { id: "wd", label: "세계문학" },
];
export const RARITIES = [
  { id: "common", label: "일반" },
  { id: "rare", label: "희귀" },
  { id: "legend", label: "전설" },
];

/** 그 갈래·등급의 책 그림 */
export const iconFor = (category, rarity = "common") => `assets/books/book_${category}_${rarity}.png`;

/** 읽어 온 내용을 [{ id, category, number, title, author, genre, meta, rarity, rarityLabel, icon, desc }] 로 정리합니다. 쓸 수 없는 항목은 건너뜁니다. */
export function normalize(data) {
  const rows = Array.isArray(data) ? data : Array.isArray(data?.books) ? data.books : null;
  if (!rows) throw new Error("목록이 [ ... ] 모양이 아닙니다");

  const word = (value) => (typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "");
  const seen = new Set();
  const counters = {};
  const list = [];
  let skipped = 0;
  for (const row of rows) {
    const id = Number(row?.id);
    const title = word(row?.title);
    if (!row || typeof row !== "object" || !Number.isInteger(id) || id < 1 || seen.has(id) || !title) {
      skipped += 1;
      continue;
    }
    seen.add(id);
    const category = CATEGORIES.some((c) => c.id === row.category) ? row.category : CATEGORIES[0].id;
    const rarity = RARITIES.find((r) => r.id === row.rarity) || RARITIES[0];
    counters[category] = (counters[category] || 0) + 1;
    const number = Number.isInteger(row.number) && row.number >= 1 ? row.number : counters[category];
    list.push({
      id,
      category,
      number,
      title,
      author: word(row.author),
      genre: word(row.genre),
      meta: word(row.meta),
      rarity: rarity.id,
      rarityLabel: word(row.rarityLabel) || rarity.label,
      icon: word(row.icon) || iconFor(category, rarity.id),
      desc: word(row.desc),
    });
  }
  list.sort((a, b) => a.id - b.id);
  return { list, skipped };
}

/**
 * 작품 목록을 불러옵니다.
 * @returns { list, error } — 실패하면 error 에 이유가 담기고 list 는 빈 목록이 됩니다(기록은 그대로 남습니다).
 */
export async function loadLibrary(url = CONFIG.libraryUrl) {
  const giveUp = new AbortController();
  const timeout = setTimeout(() => giveUp.abort(), 8000);
  try {
    // no-cache: 파일을 고친 뒤 새로고침하면 바로 반영되도록 매번 서버에 확인합니다.
    const res = await fetch(url, { cache: "no-cache", signal: giveUp.signal });
    if (!res.ok) throw new Error(`파일을 찾지 못했습니다, HTTP ${res.status}`);
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new Error(`JSON 형식 오류: ${err.message}`);
    }
    const { list, skipped } = normalize(data);
    if (!list.length) throw new Error("쓸 수 있는 항목이 없습니다");
    if (skipped) console.warn(`books.json: id나 제목이 없거나 겹치는 항목 ${skipped}개를 건너뛰었습니다.`);
    return { list, error: null };
  } catch (err) {
    const reason = err?.name === "AbortError" ? "응답이 없습니다" : err?.message || String(err);
    return { list: [], error: reason };
  } finally {
    clearTimeout(timeout);
  }
}

/** 서고에 있는 작품 수: 전체와 갈래별 { owned, total, byCategory: { kr: { owned, total }, ... }, byRarity: { common: { owned, total }, ... } } */
export function shelfCounts(works, dex) {
  const out = { owned: 0, total: works.length, byCategory: {}, byRarity: {} };
  for (const c of CATEGORIES) out.byCategory[c.id] = { owned: 0, total: 0 };
  for (const r of RARITIES) out.byRarity[r.id] = { owned: 0, total: 0 };
  for (const work of works) {
    const has = Boolean(dex && dex[work.id]);
    if (has) out.owned += 1;
    out.byCategory[work.category].total += 1;
    out.byRarity[work.rarity].total += 1;
    if (has) {
      out.byCategory[work.category].owned += 1;
      out.byRarity[work.rarity].owned += 1;
    }
  }
  return out;
}
