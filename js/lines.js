// 독서 중 "시덥지 않은 문구" 차례에 대신 나오는 특별한 문구: 상황에 맞는 문구, 희귀 문구(★), 전설 문구(◆).
// 문구와 확률은 data/status.js 에 있습니다. 화면은 건드리지 않고, 고르는 일만 합니다.

const textLines = (raw) => (Array.isArray(raw) ? raw.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim()) : []);
const rate = (value, fallback) => (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1 ? value : fallback);
const hour = (value) => (Number.isInteger(value) && value >= 0 && value <= 23 ? value : null);

/** 희귀·전설 문구 목록을 고칩니다. id 가 없거나 겹치는 줄은 뺍니다. */
function idLines(raw) {
  const out = [];
  const ids = new Set();
  for (const item of Array.isArray(raw) ? raw : []) {
    const id = item && typeof item.id === "string" ? item.id.trim() : "";
    const text = item && typeof item.text === "string" ? item.text.trim() : "";
    if (!id || !text || ids.has(id)) continue;
    ids.add(id);
    out.push({ id, text });
  }
  return out;
}

/** status.js 에서 읽은 값 가운데 특별한 문구에 쓰는 것만 고르고, 빠진 것은 기본값(문구 없음)으로 채웁니다. */
export function cleanSpecial(file) {
  const f = file || {};
  const weather = {};
  if (f.WEATHER_LINES && typeof f.WEATHER_LINES === "object") {
    for (const [key, lines] of Object.entries(f.WEATHER_LINES)) {
      const list = textLines(lines);
      if (list.length) weather[key] = list;
    }
  }
  const time = (Array.isArray(f.TIME_LINES) ? f.TIME_LINES : [])
    .map((t) => ({ from: hour(t && t.from), to: hour(t && t.to), lines: textLines(t && t.lines) }))
    .filter((t) => t.from !== null && t.to !== null && t.lines.length);
  const session = (Array.isArray(f.SESSION_LINES) ? f.SESSION_LINES : [])
    .map((t) => ({ min: t && Number.isFinite(t.min) && t.min > 0 ? t.min : null, lines: textLines(t && t.lines) }))
    .filter((t) => t.min !== null && t.lines.length)
    .sort((a, b) => a.min - b.min);
  return {
    contextRate: rate(f.CONTEXT_RATE, 0.5),
    weather,
    time,
    session,
    rareRate: rate(f.RARE_RATE, 0.05),
    legendRate: rate(f.LEGEND_RATE, 0.005),
    rare: idLines(f.RARE),
    legend: idLines(f.LEGEND),
  };
}

/** 시각(시)이 from~to 안인지. from 이 to 보다 크면 자정을 넘는 구간(22~2시처럼)으로 봅니다. */
const inSpan = (h, { from, to }) => (from <= to ? h >= from && h <= to : h >= from || h <= to);

/**
 * 지금 상황에 맞는 문구를 모두 모읍니다.
 * @param now { weather: "rain" 등, hour: 0~23, sessionMin: 이번 독서 분 }
 */
export function contextLines(special, { weather = "", hour: h = null, sessionMin = 0 } = {}) {
  const lines = [...(special.weather[weather] || [])];
  if (Number.isInteger(h)) for (const span of special.time) if (inSpan(h, span)) lines.push(...span.lines);
  const reached = special.session.filter((s) => sessionMin >= s.min).pop();
  if (reached) lines.push(...reached.lines);
  return lines;
}

/**
 * 시덥지 않은 문구 차례에 특별한 문구를 고릅니다. 고르지 않았으면 null(평소 문구를 씁니다).
 * @param seen   이미 본 희귀·전설 문구 { id: 처음 본 시각 }
 * @param avoid  바로 앞에 나온 문구(같은 말이 이어지지 않게)
 * @returns { tier: "legend" | "rare" | "context", id?, text } 또는 null
 */
export function pickSpecial(special, now, seen = {}, random = Math.random, avoid = "") {
  const roll = random();
  const choose = (list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  const fromTier = (tier, list) => {
    const fresh = list.filter((line) => !seen[line.id]); // 못 본 문구부터
    const line = choose(fresh.length ? fresh : list);
    return { tier, id: line.id, text: line.text };
  };
  if (special.legend.length && roll < special.legendRate) return fromTier("legend", special.legend);
  if (special.rare.length && roll < special.legendRate + special.rareRate) return fromTier("rare", special.rare);
  const lines = contextLines(special, now);
  if (!lines.length || random() >= special.contextRate) return null;
  const fresh = lines.filter((text) => text !== avoid);
  return { tier: "context", text: choose(fresh.length ? fresh : lines) };
}

/** 저장된 "본 문구" 기록을 고칩니다. { seen: { id: 시각 } } */
export function repairLines(raw) {
  const seen = {};
  const src = raw && typeof raw === "object" && raw.seen && typeof raw.seen === "object" ? raw.seen : {};
  for (const [id, at] of Object.entries(src)) if (id && Number.isFinite(at) && at > 0) seen[id] = at;
  return { seen };
}

/** 지금 목록 기준으로 본 희귀·전설 문구의 수 */
export function seenCounts(special, seen = {}) {
  const count = (list) => list.filter((line) => seen[line.id]).length;
  return { rare: count(special.rare), rareTotal: special.rare.length, legend: count(special.legend), legendTotal: special.legend.length };
}
