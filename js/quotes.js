// data/quotes.js 의 글귀를 읽어 옵니다.
// 글귀 파일은 직접 고쳐 쓰는 파일이라, 쉼표나 따옴표가 빠져 읽을 수 없게 되어도 앱은 글귀 없이 계속 실행되게 합니다.

const DEFAULT_EVERY = 3;

/**
 * @param url 글귀 파일의 위치(이 파일 기준)
 * @returns { list: [{ text, by }], every, error }
 *   every 독서 문구가 바뀔 때 몇 번에 한 번 글귀를 보여 줄지. 0이면 보여 주지 않습니다.
 *   error 읽지 못했을 때의 이유. 잘 읽었으면 빈 문자열입니다.
 */
export async function loadQuotes(url = "../data/quotes.js") {
  try {
    const file = await import(url);
    return { list: cleanQuotes(file.QUOTES), every: cleanEvery(file.QUOTE_EVERY), error: "" };
  } catch (err) {
    return { list: [], every: 0, error: (err && err.message) || "알 수 없는 오류" };
  }
}

/** 글귀 목록에서 쓸 수 있는 것만 고릅니다. "문장"처럼 글자만 적은 줄도 받습니다. */
export function cleanQuotes(raw) {
  if (!Array.isArray(raw)) return [];
  const list = [];
  for (const item of raw) {
    const text = typeof item === "string" ? item : item && typeof item.text === "string" ? item.text : "";
    if (!text.trim()) continue;
    const by = item && typeof item.by === "string" ? item.by.trim() : "";
    list.push({ text: text.trim(), by });
  }
  return list;
}

function cleanEvery(value) {
  return Number.isInteger(value) && value >= 0 ? value : DEFAULT_EVERY;
}

/**
 * 독서 중 문구를 고르는 함수를 만듭니다. every 번에 한 번은 글귀를, 나머지는 평소 문구를 돌려줍니다.
 * 바로 앞에 나온 것과 같은 문구는 피합니다.
 * @param lines  평소 독서 문구(data/messages.js 의 reading)
 * @param quotes loadQuotes 의 결과
 * @param random 0 이상 1 미만의 수를 돌려주는 함수
 * @returns (instead, shown) => { text, note }  note 는 글귀의 출처(없으면 빈 문자열)
 *          instead 에 문구 목록을 주면 그 차례에는 평소 문구 대신 그 목록에서 고릅니다(읽는 책을 골라 둔 동안의 문구).
 *          shown 에 지금 대화창에 떠 있는 문구를 주면, 그 문구가 바로 이어서 또 나오지 않게 피합니다.
 */
export function createLinePicker(lines, quotes, random = Math.random) {
  let turn = 0;
  let last = "";
  const pick = (pool) => {
    const fresh = pool.filter((item) => item.text !== last);
    const from = fresh.length ? fresh : pool;
    return from[Math.floor(random() * from.length)];
  };
  const asLines = (list) => list.map((text) => ({ text, by: "" }));
  const plain = asLines(lines);

  return (instead = null, shown = null) => {
    turn += 1;
    if (typeof shown === "string") last = shown;
    const usual = Array.isArray(instead) && instead.length ? asLines(instead) : plain;
    const quoteTurn = quotes.every > 0 && quotes.list.length > 0 && turn % quotes.every === 0;
    const chosen = pick(quoteTurn || !usual.length ? quotes.list : usual) || { text: "", by: "" };
    last = chosen.text;
    return { text: chosen.text, note: chosen.by };
  };
}

// ── 독서 중 문구의 차례(data/status.js) ─────────────────────────

import { cleanSpecial } from "./lines.js";

const KINDS = ["reading", "quote", "small"];
export const STATUS_DEFAULTS = Object.freeze({
  everySec: 120,
  order: ["reading", "quote", "reading", "small"],
  reading: ["책을 읽고 있다."],
  small: [],
});

const textLines = (raw) => (Array.isArray(raw) ? raw.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim()) : []);

/** status.js 에서 읽은 값 가운데 쓸 수 있는 것만 고르고, 나머지는 기본값으로 채웁니다. */
export function cleanStatus(file) {
  const sec = file && Number(file.EVERY_SEC);
  const order = file && Array.isArray(file.ORDER) ? file.ORDER.filter((k) => KINDS.includes(k)) : [];
  const reading = textLines(file && file.READING);
  return {
    everySec: Number.isFinite(sec) && sec >= 5 ? sec : STATUS_DEFAULTS.everySec,
    order: order.length ? order : [...STATUS_DEFAULTS.order],
    reading: reading.length ? reading : [...STATUS_DEFAULTS.reading],
    small: textLines(file && file.SMALL),
    special: cleanSpecial(file), // 상황에 맞는 문구, 희귀 문구, 전설 문구(js/lines.js)
    error: "",
  };
}

/**
 * data/status.js 를 읽어 옵니다. 읽지 못하면 error 에 이유를 담고, 예전처럼 quotes.js 의 QUOTE_EVERY 로 차례를 정하게 합니다.
 * @returns { everySec, order, reading, small, error, missing }
 */
export async function loadStatus(url = "../data/status.js") {
  try {
    return cleanStatus(await import(url));
  } catch (err) {
    return { ...cleanStatus(null), error: (err && err.message) || "알 수 없는 오류", missing: true };
  }
}

/** status.js 를 읽지 못했을 때의 차례(예전 방식): 글귀가 every 번에 한 번, 나머지는 읽는 상태 */
export function fallbackOrder(every) {
  if (!(every > 0)) return ["reading"];
  return [...Array(every - 1).fill("reading"), "quote"];
}

/**
 * 독서 중 문구를 차례대로 고르는 함수를 만듭니다.
 * @param cfg    { order, reading, small }  small 에는 messages.js 의 reading 도 섞어 넣어 줍니다.
 * @param quotes loadQuotes 의 결과({ list })
 * @returns next(bookLines, shown) => { text, note, kind }
 *          bookLines 고른 책의 "읽고 있다" 문구들. 있으면 reading 차례에 이것을 씁니다.
 *          shown 지금 떠 있는 문구. 같은 문구가 바로 이어 나오지 않게 피합니다.
 *          next.restart() 다음 차례를 ORDER 의 처음으로 되돌립니다.
 *          next.skipFirst(text) 처음 차례를 이미 보여 준 것으로 칩니다(시작할 때 읽는 상태를 바로 띄운 경우).
 *          같은 종류의 문구는 바로 앞에 그 종류로 나온 것을 피해서, 명언이나 책 문구가 여럿이면 번갈아 나옵니다.
 */
export function createRotation(cfg, quotes, random = Math.random) {
  const order = cfg.order.length ? cfg.order : STATUS_DEFAULTS.order;
  const asLines = (list) => list.map((text) => ({ text, by: "" }));
  const pools = { reading: asLines(cfg.reading), small: asLines(cfg.small), quote: quotes.list || [] };
  let turn = 0;
  let last = "";
  const lastOf = {}; // 종류마다 바로 앞에 나온 문구
  const pick = (pool, kind) => {
    const fresh = pool.filter((item) => item.text !== last && item.text !== lastOf[kind]);
    const from = fresh.length ? fresh : pool;
    return from[Math.floor(random() * from.length)];
  };
  const next = (bookLines = null, shown = null) => {
    if (typeof shown === "string") last = shown;
    const kind = order[turn % order.length];
    turn += 1;
    const book = Array.isArray(bookLines) && bookLines.length ? asLines(bookLines) : null;
    const want = {
      reading: book || pools.reading,
      quote: pools.quote,
      small: pools.small,
    };
    // 그 차례의 문구가 비어 있으면 다른 문구로 채웁니다.
    const tryOrder = { reading: ["reading", "small", "quote"], quote: ["quote", "small", "reading"], small: ["small", "reading", "quote"] }[kind];
    const used = tryOrder.find((k) => want[k].length) || kind;
    const chosen = pick(want[used] || [], used) || { text: "", by: "" };
    last = chosen.text;
    lastOf[used] = chosen.text;
    return { text: chosen.text, note: chosen.by, kind: used };
  };
  next.restart = () => { turn = 0; };
  next.skipFirst = (text = "") => {
    turn = 1;
    if (text) lastOf[order[0]] = text;
  };
  return next;
}
