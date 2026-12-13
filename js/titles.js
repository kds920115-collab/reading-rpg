// 칭호. 목록과 조건은 data/titles.js 에 있고, 여기서는 조건을 채웠는지 따져 얻은 칭호를 기록합니다.
// titles.js 는 직접 고쳐 쓰는 파일이라, 읽을 수 없게 되어도 앱은 칭호 없이 계속 실행되게 합니다.
//
// state.titles = { earned: { [칭호 id]: 얻은 시각(ms) }, current: 이름 위에 걸어 둔 칭호 id 또는 null(자동) }

import { dayKey } from "./format.js";
import { daysWithLive } from "./records.js";

const DAY_MS = 86400000;
const DEFAULT_HOURS = { night: [22, 4], dawn: [4, 7] };
const DEFAULT_LINES = { earned: "칭호 「{name}」{을/를} 얻었다!", many: "칭호 {count}개를 얻었다!" };

const text = (value, fallback = "") => (typeof value === "string" && value.trim() ? value.trim() : fallback);
const count = (value) => (Number.isFinite(value) && value > 0 ? value : 0);

/** data/titles.js 의 내용을 쓸 수 있는 모양으로 정리합니다. */
export function cleanTitles(file) {
  const list = [];
  for (const row of Array.isArray(file?.TITLES) ? file.TITLES : []) {
    const id = text(row?.id);
    const name = text(row?.name);
    if (!id || !name || list.some((title) => title.id === id)) continue;
    list.push({ id, name, when: row.when && typeof row.when === "object" ? row.when : {}, how: text(row.how) });
  }
  const span = (value, fallback) =>
    Array.isArray(value) && value.length === 2 && value.every((hour) => Number.isInteger(hour) && hour >= 0 && hour <= 24) ? value : fallback;
  return {
    list,
    hours: { night: span(file?.HOURS?.night, DEFAULT_HOURS.night), dawn: span(file?.HOURS?.dawn, DEFAULT_HOURS.dawn) },
    lines: { earned: text(file?.LINES?.earned, DEFAULT_LINES.earned), many: text(file?.LINES?.many, DEFAULT_LINES.many) },
  };
}

/**
 * data/titles.js 를 읽어 옵니다.
 * @returns { list, hours, lines, error } — 읽지 못하면 error 에 이유가 담기고 목록은 비어 있습니다.
 */
export async function loadTitles(url = "../data/titles.js") {
  try {
    return { ...cleanTitles(await import(url)), error: "" };
  } catch (err) {
    return { ...cleanTitles(null), error: (err && err.message) || "알 수 없는 오류" };
  }
}

/** 날짜 열쇠의 다음 날. 정오를 기준으로 하루를 더해 하루가 23·25시간인 날에도 어긋나지 않게 합니다. */
function nextDay(key) {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d, 12).getTime() + DAY_MS);
}

/** 하루도 빠지지 않고 이어서 읽은 날 수 가운데 가장 긴 것. days 는 { "2026-12-10": ms } */
export function longestStreak(days) {
  const keys = Object.keys(days)
    .filter((key) => days[key] > 0)
    .sort(); // 날짜 열쇠는 글자 순서가 곧 날짜 순서입니다.
  let best = 0;
  let run = 0;
  let previous = "";
  for (const key of keys) {
    run = previous && key === nextDay(previous) ? run + 1 : 1;
    best = Math.max(best, run);
    previous = key;
  }
  return best;
}

/** hour 시가 [from, to) 안에 드는지. from 이 to 보다 크면 자정을 넘는 구간입니다. */
function inHours(hour, [from, to]) {
  return from <= to ? hour >= from && hour < to : hour >= from || hour < to;
}

/**
 * 칭호 조건을 따질 때 쓰는 지금까지의 기록.
 * @param state    저장된 기록
 * @param ctx      { level, works, hours } — hours 는 cleanTitles 의 hours
 */
export function readingStats(state, { level = 1, works = [], hours = DEFAULT_HOURS, special = null } = {}) {
  const session = state.session || {};
  const live = session.status && session.status !== "idle";
  const days = daysWithLive(state);

  const starts = (state.history || []).map((record) => record.start).filter((start) => start != null);
  if (live && session.startedAt && session.sessionMs > 0) starts.push(session.startedAt);
  const startsIn = (range) => starts.filter((start) => inHours(new Date(start).getHours(), range)).length;

  const longest = Math.max(0, live ? session.sessionMs || 0 : 0, ...(state.history || []).map((record) => record.ms || 0));

  // 서고: 권수가 아니라 서로 다른 작품의 수로 셉니다.
  const owned = works.filter((work) => state.dex?.[work.id]);
  const rarity = {};
  const category = {};
  const categoryAll = {};
  for (const work of owned) {
    rarity[work.rarity] = (rarity[work.rarity] || 0) + 1;
    category[work.category] = (category[work.category] || 0) + 1;
  }
  for (const id of new Set(works.map((work) => work.category))) {
    categoryAll[id] = (category[id] || 0) >= works.filter((work) => work.category === id).length;
  }

  return {
    hours: (state.totalMs || 0) / 3600000,
    days: Object.keys(days).filter((key) => days[key] > 0).length,
    streak: longestStreak(days),
    session: longest / 60000,
    level,
    dex: owned.length,
    dexAll: works.length > 0 && owned.length >= works.length,
    kr: category.kr || 0,
    wd: category.wd || 0,
    krAll: Boolean(categoryAll.kr),
    wdAll: Boolean(categoryAll.wd),
    night: startsIn(hours.night),
    dawn: startsIn(hours.dawn),
    rarity,
    // 희귀·전설 문구: 지금 status.js 에 있는 문구 가운데 본 것의 수
    ...lineStats(special, state.lines?.seen || {}),
  };
}

function lineStats(special, seen) {
  const rare = special ? special.rare : [];
  const legend = special ? special.legend : [];
  const count = (list) => list.filter((line) => seen[line.id]).length;
  return { rareLines: count(rare), rareLinesAll: rare.length > 0 && count(rare) >= rare.length, legendLines: count(legend), legendLinesAll: legend.length > 0 && count(legend) >= legend.length };
}

/** 칭호 하나의 조건을 모두 채웠는지. 모르는 조건이 섞여 있으면 얻을 수 없는 칭호로 봅니다. */
export function meets(when, stats) {
  for (const [key, want] of Object.entries(when || {})) {
    if (key === "count") continue; // rarity 와 함께 쓰는 값
    if (["dex", "kr", "wd", "rareLines", "legendLines"].includes(key) && want === "all") {
      if (!stats[`${key}All`]) return false;
    } else if (key === "rarity") {
      if ((stats.rarity[want] || 0) < (count(when.count) || 1)) return false;
    } else if (["hours", "days", "streak", "session", "level", "dex", "kr", "wd", "night", "dawn", "rareLines", "legendLines"].includes(key)) {
      if (!(Number.isFinite(want) && stats[key] >= want)) return false;
    } else {
      return false;
    }
  }
  return true;
}

/** 조건을 한 줄로 풀어 씁니다. tierLabel 은 등급 id 를 화면 이름으로 바꾸는 함수입니다. */
export function describe(title, { hours = DEFAULT_HOURS, tierLabel = (id) => id } = {}) {
  if (title.how) return title.how;
  const when = title.when || {};
  const span = ([from, to]) => `${from}~${to}시`;
  const parts = [];
  for (const [key, want] of Object.entries(when)) {
    if (key === "hours") parts.push(`누적 ${want}시간`);
    else if (key === "days") parts.push(`읽은 날 ${want}일`);
    else if (key === "streak") parts.push(`${want}일 연속`);
    else if (key === "session") parts.push(want % 60 === 0 ? `한 번에 ${want / 60}시간` : `한 번에 ${want}분`);
    else if (key === "level") parts.push(`Lv.${want}`);
    else if (key === "dex") parts.push(want === "all" ? "서고의 작품 전부" : `서고의 작품 ${want}편`);
    else if (key === "kr") parts.push(want === "all" ? "한국문학 전부" : `한국문학 ${want}편`);
    else if (key === "wd") parts.push(want === "all" ? "세계문학 전부" : `세계문학 ${want}편`);
    else if (key === "night") parts.push(`밤(${span(hours.night)})에 시작한 독서 ${want}번`);
    else if (key === "dawn") parts.push(`새벽(${span(hours.dawn)})에 시작한 독서 ${want}번`);
    else if (key === "rarity") parts.push(`${tierLabel(want)} 등급 작품 ${count(when.count) || 1}편`);
    else if (key === "rareLines") parts.push(want === "all" ? "희귀 문구 전부 발견" : `희귀 문구 ${want}종 발견`);
    else if (key === "legendLines") parts.push(want === "all" ? "전설 문구 전부 발견" : `전설 문구 ${want}종 발견`);
  }
  return parts.length ? parts.join(", ") : "처음부터";
}

/**
 * 새로 조건을 채운 칭호를 기록에 적고, 그 칭호들을 돌려줍니다.
 * @returns 새로 얻은 칭호 목록(목록에 적힌 순서)
 */
export function award(state, titles, stats, now = Date.now()) {
  if (!state.titles) state.titles = { earned: {}, current: null };
  const fresh = [];
  for (const title of titles) {
    if (state.titles.earned[title.id] || !meets(title.when, stats)) continue;
    state.titles.earned[title.id] = now;
    fresh.push(title);
  }
  return fresh;
}

/**
 * 이름 위에 보여 줄 칭호. 고른 칭호가 있으면 그것을, 없으면(자동) 가장 최근에 얻은 칭호를 돌려줍니다.
 * 같은 때에 얻은 칭호가 여럿이면 목록에서 더 아래에 있는 쪽을 고릅니다.
 */
export function currentTitle(state, titles) {
  const earned = state.titles?.earned || {};
  const mine = titles.filter((title) => earned[title.id]);
  if (!mine.length) return null;
  const chosen = mine.find((title) => title.id === state.titles.current);
  if (chosen) return chosen;
  return mine.reduce((best, title) => (earned[title.id] >= earned[best.id] ? title : best));
}
