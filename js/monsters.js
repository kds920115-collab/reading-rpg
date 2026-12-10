// 몬스터 목록을 data/monsters.json에서 읽어 옵니다. 코드에는 몬스터 정보를 적어 두지 않습니다.
//
// monsters.json 한 줄의 모양: { "id": 1, "name": "몬스터 1", "image": "https://example.com/1.png" }
//   id     도감 번호. 기록이 이 번호에 연결됩니다.
//   name   화면에 나오는 이름
//   image  그림 주소. 인터넷 주소(https://...)나 index.html 기준 경로(assets/monsters/001.png)

import { CONFIG } from "../data/config.js";

/** 읽어 온 내용을 [{ id, name, image }] 로 정리합니다. 쓸 수 없는 항목은 건너뜁니다. */
export function normalize(data) {
  const rows = Array.isArray(data) ? data : Array.isArray(data?.monsters) ? data.monsters : null;
  if (!rows) throw new Error("목록이 [ ... ] 모양이 아닙니다");

  const seen = new Set();
  const list = [];
  let skipped = 0;
  for (const row of rows) {
    const id = Number(row?.id);
    if (!row || typeof row !== "object" || !Number.isInteger(id) || id < 1 || seen.has(id)) {
      skipped += 1;
      continue;
    }
    seen.add(id);
    const name = typeof row.name === "string" && row.name.trim() ? row.name.trim() : `몬스터 ${id}`;
    const image = typeof row.image === "string" ? row.image.trim() : "";
    list.push({ id, name, image });
  }
  list.sort((a, b) => a.id - b.id);
  return { list, skipped };
}

/** monsters.json을 읽지 못했을 때 쓰는 임시 목록 */
export function fallbackList(count) {
  return Array.from({ length: count }, (_, i) => ({ id: i + 1, name: `몬스터 ${i + 1}`, image: "" }));
}

/**
 * 몬스터 목록을 불러옵니다.
 * @returns { list, error } — 실패하면 error 에 이유가 담기고 list 는 임시 목록이 됩니다.
 */
export async function loadMonsters(url = CONFIG.monstersUrl) {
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
    if (skipped) console.warn(`monsters.json: id가 없거나 겹치는 항목 ${skipped}개를 건너뛰었습니다.`);
    return { list, error: null };
  } catch (err) {
    const reason = err?.name === "AbortError" ? "응답이 없습니다" : err?.message || String(err);
    return { list: fallbackList(CONFIG.fallbackCount), error: reason };
  } finally {
    clearTimeout(timeout);
  }
}

/** 임시 주소(example.com 등)나 빈 주소인지. 이런 주소는 불러오지 않고 빈 칸으로 표시합니다. */
export function isPlaceholderImage(src) {
  return !src || /^https?:\/\/([a-z0-9-]+\.)*example\.(com|net|org)(?=[/:?#]|$)/i.test(src);
}
