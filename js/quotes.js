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
