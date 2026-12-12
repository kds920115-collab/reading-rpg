// 읽는 책과 내 책장. 화면은 건드리지 않고 기록만 다룹니다.
// 값과 문구는 data/books.js 에 있습니다. 직접 고쳐 쓰는 파일이라, 읽을 수 없게 되어도 기본값으로 계속 실행되게 합니다.
//
// state.books = {
//   current:   [{ id, title, author, ms, addedAt }]          읽는 중인 책
//   reading:   지금 고른 책의 id. 고르지 않았으면 null
//   done:      [{ id, title, author, ms, addedAt, doneAt }]  내 책장: 완독한 책(완독한 순서)
//   countedMs: 누적 독서 시간(state.totalMs) 가운데 이미 책에 나눠 준 만큼.
//              그 뒤로 늘어난 시간이 지금 고른 책에 더해집니다(creditBooks).
//   seq:       책의 id 를 만들 때 쓰는 수
// }
//   ms 는 그 책을 읽은 시간, addedAt 은 등록한 시각, doneAt 은 완독한 시각입니다.

import { fill } from "./josa.js";

export const TITLE_MAX = 60; // 제목과 작가 이름의 길이 한도(글자 수)
export const AUTHOR_MAX = 40;
export const NOTE_MAX = 50; // 한 줄 감상의 길이 한도(글자 수)
const SHOWN_MAX = 20; // 대화창에서 보여 주는 제목의 길이. 넘으면 줄입니다.
const CURRENT_CAP = 12; // 저장된 기록을 읽을 때 받아 주는 한도(등록 한도는 data/books.js 의 LIMIT)
const DONE_CAP = 5000;

const DEFAULT_LIMIT = 3;
const DEFAULT_TEXT = {
  idle: "{title}{을/를} 펴고 [시작]을 눌러 보자.",
  reading: ["{title}{을/를} 읽고 있다."],
  paused: "{title}{을/를} 잠시 덮어 두었다.",
  total: "{title}{은/는} 지금까지 {time} 읽었다.",
  confirm: "{title}{을/를} 끝까지 읽었나?",
  finished: "{title}{을/를} 완독했다! (총 {time})",
};

/** 앞뒤 빈칸을 떼고, 줄바꿈과 이어진 빈칸을 한 칸으로 줄이고, 길이 한도에 맞춥니다. */
const clean = (value, max) => Array.from(String(value ?? "").replace(/\s+/g, " ").trim()).slice(0, max).join("");
const amount = (value) => (Number.isFinite(value) && value >= 0 ? value : 0);
const moment = (value) => (Number.isFinite(value) && value > 0 ? value : null);

/** data/books.js 의 내용을 쓸 수 있는 모양으로 정리합니다. 비워 둔 문구는 빈 채로 둡니다(그 문구를 쓰지 않는다는 뜻). */
export function cleanBookConfig(file) {
  const given = file?.TEXT && typeof file.TEXT === "object" ? file.TEXT : {};
  const line = (key) => (typeof given[key] === "string" ? given[key].trim() : DEFAULT_TEXT[key]);
  const reading = Object.hasOwn(given, "reading") ? (Array.isArray(given.reading) ? given.reading : [given.reading]) : DEFAULT_TEXT.reading;
  return {
    limit: Number.isInteger(file?.LIMIT) && file.LIMIT >= 1 && file.LIMIT <= CURRENT_CAP ? file.LIMIT : DEFAULT_LIMIT,
    text: {
      idle: line("idle"),
      reading: reading.filter((item) => typeof item === "string" && item.trim()).map((item) => item.trim()),
      paused: line("paused"),
      total: line("total"),
      confirm: line("confirm") || DEFAULT_TEXT.confirm, // 확인 창의 물음은 비울 수 없습니다.
      finished: line("finished") || DEFAULT_TEXT.finished,
    },
  };
}

/**
 * data/books.js 를 읽어 옵니다.
 * @returns { limit, text, error } — 읽지 못하면 error 에 이유가 담기고 기본값으로 채워집니다.
 */
export async function loadBookConfig(url = "../data/books.js") {
  try {
    return { ...cleanBookConfig(await import(url)), error: "" };
  } catch (err) {
    return { ...cleanBookConfig(null), error: (err && err.message) || "알 수 없는 오류" };
  }
}

/** 책이 하나도 없는 처음 상태. totalMs 는 지금까지의 누적 독서 시간(이미 읽은 시간은 책에 나눠 주지 않습니다). */
export function blankBooks(totalMs = 0) {
  return { current: [], reading: null, done: [], countedMs: amount(totalMs), seq: 0 };
}

/** 저장된 내용을 읽을 때 빠지거나 깨진 값을 메웁니다. 책 정보가 없는 옛 기록은 빈 책장으로 시작합니다. */
export function repairBooks(data, totalMs = 0) {
  const s = blankBooks(totalMs);
  if (!data || typeof data !== "object") return s;
  s.seq = Number.isInteger(data.seq) && data.seq >= 0 ? data.seq : 0;

  const seen = new Set();
  const read = (rows, cap, done) => {
    const list = [];
    for (const row of Array.isArray(rows) ? rows : []) {
      const title = clean(row?.title, TITLE_MAX);
      if (!row || typeof row !== "object" || !title || list.length >= cap) continue;
      const book = { id: typeof row.id === "string" && row.id && !seen.has(row.id) ? row.id : "", title, author: clean(row.author, AUTHOR_MAX), ms: amount(row.ms), addedAt: moment(row.addedAt) };
      if (done) Object.assign(book, { doneAt: moment(row.doneAt), ...review(row) });
      seen.add(book.id);
      list.push(book);
    }
    return list;
  };
  s.current = read(data.current, CURRENT_CAP, false);
  s.done = read(data.done, DONE_CAP, true);
  // id 가 없거나 겹친 책에는 새 id 를 붙입니다.
  for (const book of [...s.current, ...s.done]) {
    if (book.id) continue;
    do s.seq += 1;
    while (seen.has(`b${s.seq}`));
    book.id = `b${s.seq}`;
    seen.add(book.id);
  }
  if (typeof data.reading === "string" && s.current.some((book) => book.id === data.reading)) s.reading = data.reading;
  if (Number.isFinite(data.countedMs) && data.countedMs >= 0 && data.countedMs <= s.countedMs) s.countedMs = data.countedMs;
  return s;
}

function booksOf(state) {
  if (!state.books) state.books = blankBooks(state.totalMs);
  return state.books;
}

/** 지금 고른 책. 고르지 않았으면 null */
export function currentBook(state) {
  const books = state.books;
  if (!books || books.reading == null) return null;
  return books.current.find((book) => book.id === books.reading) || null;
}

/**
 * 지난번에 나눠 준 뒤로 늘어난 독서 시간을 지금 고른 책에 더합니다. 고른 책이 없으면 어느 책에도 더하지 않습니다.
 * 읽는 책을 바꾸거나 완독하기 전에, 그리고 기록을 저장할 때마다 부릅니다.
 * @returns 이번에 책에 더한 시간(ms)
 */
export function creditBooks(state) {
  const books = booksOf(state);
  const total = amount(state.totalMs);
  const add = total - books.countedMs;
  books.countedMs = total;
  const book = currentBook(state);
  if (!(add > 0) || !book) return 0;
  book.ms += add;
  return add;
}

/**
 * 읽는 중인 책을 등록합니다.
 * @returns { ok: true, book } 또는 { ok: false, reason } — reason 은 "title"(제목이 비었음) 또는 "full"(한도를 채웠음)
 */
export function addBook(state, { title, author } = {}, { limit = DEFAULT_LIMIT, now = Date.now() } = {}) {
  const books = booksOf(state);
  const name = clean(title, TITLE_MAX);
  if (!name) return { ok: false, reason: "title" };
  if (books.current.length >= limit) return { ok: false, reason: "full" };
  const taken = new Set([...books.current, ...books.done].map((book) => book.id));
  do books.seq += 1;
  while (taken.has(`b${books.seq}`));
  const book = { id: `b${books.seq}`, title: name, author: clean(author, AUTHOR_MAX), ms: 0, addedAt: now };
  books.current.push(book);
  return { ok: true, book };
}

/** 지금 읽을 책을 고릅니다. id 가 null 이면 책을 고르지 않고 읽습니다. 그 전에 creditBooks 를 불러 두어야 합니다. */
export function selectBook(state, id) {
  const books = booksOf(state);
  if (id != null && !books.current.some((book) => book.id === id)) return false;
  books.reading = id ?? null;
  return true;
}

/** id 로 책을 찾습니다(읽는 중, 내 책장 모두에서). */
export function findBook(state, id) {
  const books = booksOf(state);
  return books.current.find((book) => book.id === id) || books.done.find((book) => book.id === id) || null;
}

/**
 * 제목과 작가를 고칩니다(읽는 중, 내 책장 모두).
 * @returns { ok: true, book } 또는 { ok: false, reason } — reason 은 "title" 또는 "missing"(그런 책이 없음)
 */
export function editBook(state, id, fields = {}) {
  const { title, author } = fields;
  const book = findBook(state, id);
  if (!book) return { ok: false, reason: "missing" };
  const name = clean(title, TITLE_MAX);
  if (!name) return { ok: false, reason: "title" };
  book.title = name;
  book.author = clean(author, AUTHOR_MAX);
  // 내 책장의 책은 별점과 한 줄 감상도 고칠 수 있습니다(값을 넘겼을 때만).
  if ("doneAt" in book) {
    if ("rating" in fields) book.rating = cleanRating(fields.rating);
    if ("note" in fields) book.note = clean(fields.note, NOTE_MAX);
  }
  return { ok: true, book };
}

/** 책을 지웁니다(읽는 중, 내 책장 모두). 그 책에 쌓인 시간도 함께 지워지지만 누적 독서 시간은 그대로입니다. 지운 책을 돌려줍니다. */
export function removeBook(state, id) {
  const books = booksOf(state);
  for (const list of [books.current, books.done]) {
    const at = list.findIndex((book) => book.id === id);
    if (at < 0) continue;
    const [gone] = list.splice(at, 1);
    if (books.reading === id) books.reading = null;
    return gone;
  }
  return null;
}

/** 별점: 1~5점, 고르지 않았으면 0 */
export function cleanRating(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : 0;
}

/** 완독한 책의 별점과 한 줄 감상. 옛 기록처럼 없으면 별점 0, 감상 빈칸 */
function review(row) {
  return { rating: cleanRating(row?.rating), note: typeof row?.note === "string" ? clean(row.note, NOTE_MAX) : "" };
}

/**
 * 읽는 중인 책을 완독으로 표시하고 내 책장으로 옮깁니다. 그 전에 creditBooks 를 불러 두어야 합니다.
 * extra 의 rating(1~5, 0 은 고르지 않음)과 note(한 줄 감상)를 함께 남깁니다.
 * @returns 책장에 꽂힌 책 { id, title, author, ms, addedAt, doneAt, rating, note }, 그런 책이 없으면 null
 */
export function finishBook(state, id, now = Date.now(), extra = {}) {
  const books = booksOf(state);
  const at = books.current.findIndex((book) => book.id === id);
  if (at < 0) return null;
  const [book] = books.current.splice(at, 1);
  if (books.reading === id) books.reading = null;
  const done = { ...book, ms: Math.round(book.ms), doneAt: now, ...review(extra) };
  books.done.push(done);
  if (books.done.length > DONE_CAP) books.done.splice(0, books.done.length - DONE_CAP);
  return done;
}

/** 내 책장의 책 수와 그 책들을 읽은 시간의 합 */
export function shelfTotals(state) {
  const done = state.books?.done || [];
  return { count: done.length, ms: done.reduce((sum, book) => sum + amount(book.ms), 0) };
}

/** 문구에 넣는 제목: 『제목』. 길면 앞부분만 보여 줍니다. */
export function bookLabel(title, max = SHOWN_MAX) {
  const chars = Array.from(String(title ?? ""));
  return `『${chars.length > max ? `${chars.slice(0, max).join("").trimEnd()}…` : chars.join("")}』`;
}

const NBSP = "\u00a0";
/** 빈칸에서 줄이 바뀌지 않게 붙여 둡니다("3시간 20분"이 두 줄로 갈라지지 않게). */
const glue = (value) => String(value).replace(/ /g, NBSP);

/**
 * 문구 틀의 {title} 에 『제목』을 넣습니다. 뒤따르는 조사는 줄이기 전의 제목 전체를 보고 정합니다.
 * 시간처럼 함께 넣는 값과 틀의 괄호 안("(총 {time})")은 줄이 바뀌어도 갈라지지 않게 붙여 둡니다.
 */
export function bookLine(template, book, values = {}) {
  const glued = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, glue(value)]));
  const frame = String(template).replace(/\([^()]*\)/g, glue);
  return fill(frame, { ...glued, title: bookLabel(book.title) }, { title: book.title });
}
