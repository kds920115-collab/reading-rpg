// 앱의 시작점. 다른 모듈을 묶어 타이머 → 경험치 → 레벨업, 읽은 시간에 따른 작품 발견의 흐름을 만듭니다.

import { CONFIG } from "../data/config.js";
import { MESSAGES } from "../data/messages.js";
import { backupFileName, backupText, copyText, readBackup, saveFile } from "./backup.js";
import { addBook, bookLine, cleanBookConfig, creditBooks, currentBook, editBook, finishBook, loadBookConfig, removeBook, selectBook, shelfTotals } from "./books.js";
import { Dialog } from "./dialog.js";
import { meetDue } from "./encounter.js";
import { dateText, durationText, spanText, timeText } from "./format.js";
import { fill } from "./josa.js";
import { loadLibrary, shelfCounts } from "./library.js";
import { createMotion } from "./motion.js";
import { askToPersist, isStandalone, startOffline, warmImages } from "./offline.js";
import { levelInfo } from "./progress.js";
import { cleanStatus, createRotation, fallbackOrder, loadQuotes, loadStatus } from "./quotes.js";
import { summarize } from "./records.js";
import { createScene, slotIndex, tierIndex } from "./scene.js";
import { createSound, loadSoundPref, saveSoundPref } from "./sound.js";
import { openStore } from "./store.js";
import * as timer from "./timer.js";
import { award, cleanTitles, currentTitle, describe, loadTitles, readingStats } from "./titles.js";
import { createUI } from "./ui.js";
import { cleanWeatherConfig, createWeather, isChoice, WEATHER_LABELS } from "./weather.js";
import { createWeatherClock } from "./weatherfx.js";
import { pickSpecial, seenCounts } from "./lines.js";

// index.html의 "시작하지 못했습니다" 안내를 끕니다.
document.documentElement.dataset.ready = "1";
document.getElementById("boot-note").hidden = true;

const ui = createUI();
const dialog = new Dialog(ui.dialog, {
  typeSpeedMs: CONFIG.typeSpeedMs,
  autoAdvanceSec: CONFIG.eventAutoAdvanceSec,
  onIdle: () => ui.hideEncounter(),
});

let speed = 1; // 1이면 실제 시간. [설정]에서 테스트 배속을 켜면 60 또는 600.
let store = openStore(slotKey(), CONFIG.defaultPlayerName);
let state = store.load();
let works = []; // 문학 서고의 작품 목록. data/books.json 을 읽어 오면 boot 에서 채웁니다.
let titles = cleanTitles(null); // 칭호 목록. data/titles.js 를 읽어 오면 boot 에서 바꿉니다.
let bookCfg = cleanBookConfig(null); // 읽는 책의 등록 한도와 문구. data/books.js 를 읽어 오면 boot 에서 바꿉니다.
let titleMark = -1; // 칭호 조건을 마지막으로 따져 본 시점(이번 독서의 분)
let asking = false; // 오래 자리를 비운 시간을 인정할지 묻는 동안 true
let lastSaveAt = 0;
let ambientMark = 0; // 독서 문구를 마지막으로 바꾼 시점(이번 독서 시간 기준, ms)
let status = cleanStatus(null); // 독서 중 문구의 간격과 차례. data/status.js 를 읽어 오면 boot 에서 바꿉니다.
let nextReadingLine = createRotation({ ...status, small: MESSAGES.reading }, { list: [] }); // 글귀를 읽어 오면 boot 에서 바꿉니다.
let wakeLock = null;
let resetArmed = null;
let ticker = null;
let pendingImport = null; // 불러오기 전에 확인을 기다리는 기록
let pendingSettings = null; // 그 기록과 함께 백업에 들어 있던 설정(창밖 날씨 선택)
let backupNote = "";

// 효과음: 켬/끔은 기록과 따로 저장합니다.
const prefsKey = `${CONFIG.storageKey}.prefs`;
const sound = createSound({ enabled: loadSoundPref(prefsKey, true) });

// 누르면 클릭음 대신 제 소리를 내는 단추
const OWN_SOUND = "#btn-start, #btn-pause, #btn-stop, #btn-confirm-yes, #sound-choice, #dialog-next";

// 장면: 가운데 화면과 [설정]의 미리보기가 같은 장면을 보여 줍니다.
// 가운데 장면에는 발견 카드가 위쪽을 가릴 때가 있어, 말풍선이 그 뒤에 숨지 않게 카드를 알려 줍니다.
const scenes = [
  createScene(ui.el.stage, CONFIG.scene, { cover: () => (ui.el.encounter.hidden ? null : ui.el.encounter) }),
  createScene(ui.el.scenePreview, CONFIG.scene, { zoom: 2 }),
];
const sceneTest = { slot: null, tier: null, motion: null }; // [설정]에서 고른 미리보기 값. null 이면 시각과 레벨, 타이머 상태를 따릅니다.

// 캐릭터의 움직임: 언제 어떤 그림을 보일지는 js/motion.js 가 정하고, 두 장면이 같은 모습을 보여 줍니다.
// 기기의 "동작 줄이기"가 켜져 있으면 저절로 나오는 모션은 빼고, 상태에 따른 그림만 바꿉니다.
const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const motion = createMotion({ timing: CONFIG.scene.motion, cast: () => scenes[0].cast(), calm });
const sheets = [...document.querySelectorAll(".sheet")]; // 화면 전체를 덮는 창(서고, 기록, 책, 설정)
const CHEER_KEEP_MS = 15000; // 창에 가려 보여 주지 못한 반응은 이 안에 창이 닫히면 보여 줍니다.
let motionTimer = null;
let motionStarted = false;
let pendingCheer = null;

// 테스트 배속 중에는 다른 칸에 저장해서 실제 기록을 건드리지 않습니다.
function slotKey() {
  return speed > 1 ? `${CONFIG.storageKey}.test` : CONFIG.storageKey;
}

function save() {
  creditBooks(state); // 지난번 저장 뒤로 늘어난 독서 시간을 지금 고른 책에 넣어 둡니다.
  store.save(state);
  lastSaveAt = Date.now();
}

function render() {
  const info = levelInfo(state.totalMs / 1000, CONFIG.level, state.levelAnchor);
  const title = currentTitle(state, titles.list);
  ui.renderStatus({ name: state.player.name, title: title ? title.name : "", level: info.level, into: info.into, need: info.need });
  ui.renderClock(state.session.sessionMs);
  ui.renderTotals(state.totalMs, works.filter((w) => state.dex[w.id]).length, works.length);
  ui.renderControls(state.session.status, asking);
  ui.renderTestBadge(speed);
  renderScene(info.level);
  syncMotion();
}

// ── 캐릭터의 움직임 ─────────────────────────────────────────

/** 지금 보여 줄 캐릭터의 모습을 두 장면에 그리고, 다음에 바뀔 때에 맞춰 다시 부릅니다. */
function runMotion() {
  clearTimeout(motionTimer);
  if (document.visibilityState === "hidden") return; // 화면이 다시 보이면 이어 갑니다.
  const { pose, wait } = motion.advance(Date.now());
  for (const scene of scenes) scene.pose(pose);
  if (Number.isFinite(wait)) motionTimer = setTimeout(runMotion, Math.max(20, wait));
}

/** 타이머 상태(읽는 중, 일시정지, 시작 전)가 바뀌었으면 캐릭터의 움직임도 거기에 맞춥니다. */
function syncMotion() {
  // 처음 맞출 때 이미 일시정지였다면(멈춰 둔 채 앱을 다시 연 경우) 한참 쉰 것으로 칩니다.
  if (motion.setStatus(state.session.status, Date.now(), { settled: !motionStarted })) runMotion();
  motionStarted = true;
}

const covered = () => sheets.some((sheet) => !sheet.hidden);

// ── 창밖 날씨 ───────────────────────────────────────────────
// 자동이면 지금 있는 곳의 날씨(js/weather.js), 아니면 [설정]에서 고른 날씨를 두 장면의 창밖에 그립니다(js/weatherfx.js).
const weatherCfg = cleanWeatherConfig(CONFIG.weather);
let weatherBusy = false;
const weatherClock = createWeatherClock(
  [
    { layer: scenes[0].weather, shown: () => document.visibilityState !== "hidden" && !covered() },
    { layer: scenes[1].weather, shown: () => document.visibilityState !== "hidden" && !ui.el.settings.hidden },
  ],
  { calm },
);
for (const scene of scenes) scene.onWeather(() => weatherClock.wake());
const weather = createWeather({ key: `${CONFIG.storageKey}.weather`, cfg: CONFIG.weather, onChange: showWeather });

/** 고른 날씨나 불러온 날씨를 장면과 꼬리표, [설정]의 날씨 칸에 보여 줍니다. */
function showWeather(view = weather.view()) {
  for (const scene of scenes) scene.setWeather(view.state);
  weatherClock.wake();
  const night = ui.el.stage.dataset.slot === "night";
  const label = WEATHER_LABELS[view.state];
  const fallback = WEATHER_LABELS[weatherCfg.fallback];
  let note = MESSAGES.weatherManual;
  if (view.mode === "auto") {
    if (weatherBusy && view.source === "default") note = MESSAGES.weatherLoading;
    else if (view.source === "live" || view.source === "saved") note = fill(view.source === "live" ? MESSAGES.weatherLive : MESSAGES.weatherSaved, { time: timeText(view.at), min: weatherCfg.cacheMin });
    else note = fill({ denied: MESSAGES.weatherDenied, nolocation: MESSAGES.weatherNoLocation, offline: MESSAGES.weatherOffline }[view.reason] || MESSAGES.weatherFailed, { fallback });
  }
  ui.renderWeather({
    text: `${view.mode === "auto" ? "자동" : "수동"}·${label}`,
    icon: view.state === "clear" && night ? "moon" : view.state,
    choice: view.choice,
    note,
    busy: weatherBusy,
  });
}

/** 자동이면 날씨를 불러옵니다(저장해 둔 날씨가 아직 쓸 만하면 그대로). force 는 [다시 확인]을 누른 경우 */
function refreshWeather(force = false) {
  if (weather.choice !== "auto") return;
  weatherBusy = true;
  showWeather();
  weather.refresh({ force }).finally(() => {
    weatherBusy = false;
    showWeather();
  });
}

/** 기쁜 일(found 작품 발견, levelup 레벨업, done 완독)에 캐릭터가 잠깐 기뻐합니다. 창이 장면을 덮고 있으면 닫힐 때 보여 줍니다. */
function cheer(kind) {
  if (covered()) {
    pendingCheer = { kind, at: Date.now() };
    return;
  }
  pendingCheer = null;
  if (motion.react(kind, Date.now())) runMotion();
}

function cheerIfUncovered() {
  if (!pendingCheer || covered()) return;
  const { kind, at } = pendingCheer;
  pendingCheer = null;
  if (Date.now() - at <= CHEER_KEEP_MS) cheer(kind);
}

/** 기기의 지금 시각이 속한 시간대의 id */
function slotNow() {
  const slots = CONFIG.scene.slots;
  return slots[slotIndex(new Date().getHours(), slots)].id;
}

/** 시간대는 기기의 지금 시각으로, 레벨 구간은 현재 레벨로 정합니다. 미리보기 값이 있으면 그것을 씁니다. */
function renderScene(level) {
  const cfg = CONFIG.scene;
  const slot = sceneTest.slot ?? slotNow();
  const tier = sceneTest.tier ?? tierIndex(level, cfg.tiers);
  const before = ui.el.stage.dataset.slot;
  for (const scene of scenes) scene.update({ slot, tier });
  if (ui.el.stage.dataset.slot !== before) showWeather(); // 밤이 되면 별빛과 꼬리표의 달
}

// ── 대화창의 대기 문구 ──────────────────────────────────────
// 읽는 책을 골라 두었으면 책 이름이 들어간 문구를, 아니면 평소 문구를 보여 줍니다.

/** 고른 책이 있고 그 문구가 비어 있지 않으면 책 이름을 넣은 문구를, 아니면 빈 문자열을 돌려줍니다. */
function bookText(key, values) {
  const book = currentBook(state);
  const template = bookCfg.text[key];
  return book && template ? bookLine(template, book, values) : "";
}

const idleLine = () => bookText("idle") || MESSAGES.idle;
const pausedLine = () => bookText("paused") || MESSAGES.paused;

/** 고른 책의 "읽고 있다" 문구들. 고른 책이 없으면 빈 목록 */
function bookReadingLines() {
  const book = currentBook(state);
  return book ? bookCfg.text.reading.map((template) => bookLine(template, book)) : [];
}

/**
 * 독서 중 문구를 data/status.js 의 차례(읽는 상태, 명언, 시덥지 않은 문구)대로 바꿉니다.
 * 시덥지 않은 문구 차례에는 가끔 상황에 맞는 문구, 희귀 문구(★), 전설 문구(◆)가 대신 나옵니다(js/lines.js).
 */
function showReadingLine() {
  const line = nextReadingLine(bookReadingLines(), dialog.ambient);
  if (line.kind === "small") {
    const now = { weather: weather.view().state, hour: new Date().getHours(), sessionMin: state.session.sessionMs / 60000 };
    const special = pickSpecial(status.special, now, state.lines.seen, Math.random, lastContextLine);
    if (special) {
      showSpecialLine(special);
      return;
    }
  }
  dialog.setAmbient(line.text, line.note);
}

const LINE_TITLE_DELAY_MS = 4000;
let lastContextLine = "";
let titleHoldUntil = 0;

/** 상황에 맞는 문구는 평소처럼, 희귀·전설 문구는 표시와 소리를 붙여 보여 주고, 처음 본 것은 기록합니다. */
function showSpecialLine(special) {
  if (special.tier === "context") {
    lastContextLine = special.text; // 다음 상황 문구 차례에는 다른 문구를 고릅니다.
    dialog.setAmbient(special.text);
    return;
  }
  const legend = special.tier === "legend";
  const counts = seenCounts(status.special, state.lines.seen);
  const isNew = !state.lines.seen[special.id];
  const have = (legend ? counts.legend : counts.rare) + (isNew ? 1 : 0);
  const total = legend ? counts.legendTotal : counts.rareTotal;
  const note = `${legend ? "전설" : "희귀"} 문구 ${have}/${total}${isNew ? " · 처음 봤다" : ""}`;
  dialog.setAmbient(`${legend ? "◆" : "★"} ${special.text}`, note, {
    tone: special.tier,
    onShow: () => {
      sound.play(legend ? "lineLegend" : "lineRare");
      if (state.lines.seen[special.id]) return;
      state.lines.seen[special.id] = Date.now(); // 화면에 실제로 나온 때 기록합니다.
      save();
      // 문구를 읽을 틈을 두고 칭호를 알립니다(그동안은 매초 하는 칭호 확인도 쉽니다).
      titleHoldUntil = Date.now() + LINE_TITLE_DELAY_MS;
      setTimeout(grantTitles, LINE_TITLE_DELAY_MS + 50);
    },
  });
}

/** 지금 상태(읽는 중, 일시정지, 시작 전)와 고른 책에 맞는 대기 문구로 맞춥니다. */
function syncAmbient() {
  const status = state.session.status;
  if (status === "running") {
    nextReadingLine.restart(); // 다시 보일 때(새로고침, 책 바꾸기)는 읽는 상태부터 보여 줍니다.
    showReadingLine();
  } else {
    dialog.setAmbient(status === "paused" ? pausedLine() : idleLine());
  }
  ambientMark = state.session.sessionMs;
}

function rotateAmbient() {
  if (state.session.sessionMs - ambientMark < status.everySec * 1000) return;
  ambientMark = state.session.sessionMs;
  showReadingLine();
}

// ── 시간 정산과 레벨업 ──────────────────────────────────────

/**
 * 마지막 정산 이후 흐른 시간을 반영합니다.
 * 너무 오래 떠나 있었으면 반영을 미루고 먼저 물어봅니다. 반영했으면 true.
 */
function settle() {
  if (state.session.status !== "running" || asking) return false;
  const now = Date.now();
  const gap = timer.awayGapMs(state, now);
  if (gap > CONFIG.awayConfirmMin * 60000) {
    askAway(gap);
    return false;
  }
  timer.credit(state, now, speed);
  processLevelUps();
  return true;
}

function askAway(gap) {
  asking = true;
  const lastSeen = state.session.lastCreditAt;
  dialog.say(fill(MESSAGES.awayAsk, { time: durationText(gap) }), {
    choices: [
      { label: MESSAGES.awayYes, value: true },
      { label: MESSAGES.awayNo, value: false },
    ],
    onChoice: (kept) => {
      asking = false;
      const now = Date.now();
      if (kept) {
        timer.credit(state, now, speed);
        dialog.say(MESSAGES.awayKept);
        processLevelUps();
      } else {
        timer.discardGap(state, now);
        timer.stopSession(state, now, speed, lastSeen);
        keepAwake(false);
        dialog.say(MESSAGES.awayDropped);
        dialog.setAmbient(idleLine());
      }
      save();
      render();
    },
  });
  render();
}

/**
 * 누적 시간으로 계산한 레벨이 저장된 레벨보다 높으면 레벨업을 알리고,
 * 그와 따로 읽은 시간이 발견 간격(config.js 의 encounter.everyMin)을 채울 때마다 서고의 작품을 하나 발견하게 합니다.
 */
function processLevelUps() {
  const target = levelInfo(state.totalMs / 1000, CONFIG.level, state.levelAnchor).level;
  const from = state.level;
  if (target > from) state.level = target;
  const results = meetDue(state, works, CONFIG.encounter, { now: Date.now() });
  if (target <= from && !results.length) return;
  announce(from, Math.max(from, target), results);
  grantTitles();
  save();
}

function announce(from, to, results) {
  const flash = {
    onShow: () => {
      ui.flashStatus();
      sound.play("levelup");
      cheer("levelup");
    },
  };
  // 등급이 높은 작품을 처음 발견하면 덧붙는 한 줄(messages.js 의 foundRare, foundLegend). 문구가 있는 등급은 소리도 다릅니다.
  const extra = (work) => ({ rare: MESSAGES.foundRare, legend: MESSAGES.foundLegend })[work.rarity] || "";
  const line = (template, work, values) => bookLine(template, work, values);

  // 레벨업은 문구와 소리로만 알립니다.
  if (to - from === 1) dialog.say(fill(MESSAGES.levelUp, { level: to }), flash);
  else if (to - from > 1) dialog.say(fill(MESSAGES.levelUpMany, { from, to }), flash);
  if (!results.length) return;
  const shelf = shelfCounts(works, state.dex);

  // 한 편을 발견한 경우
  if (results.length === 1) {
    const { work, isNew, count } = results[0];
    if (!isNew) {
      dialog.say(line(MESSAGES.again, work, { count }), {
        onShow: () => {
          ui.showEncounter(work, count, "up");
          sound.play("grow");
          cheer("found");
        },
      });
      return;
    }
    dialog.say(line(MESSAGES.found, work), {
      onShow: () => {
        ui.showEncounter(work, null, "new");
        sound.play(extra(work) ? "rare" : "encounter");
        cheer("found");
      },
    });
    if (extra(work)) dialog.say(extra(work), { onShow: () => ui.showEncounter(work, null, "new") });
    dialog.say(fill(MESSAGES.shelved, { owned: shelf.owned, total: shelf.total }), {
      onShow: () => {
        ui.showEncounter(work, null, "new");
        sound.play("catch");
      },
    });
    return;
  }

  // 화면을 꺼 둔 사이 여러 번 발견한 경우: 한 편에 한 줄, 너무 많으면 요약 한 줄.
  dialog.say(fill(MESSAGES.foundMany, { count: results.length }), { onShow: () => cheer("found") });
  const short = ({ work, isNew, count }) => {
    dialog.say(line(isNew ? MESSAGES.foundShort : MESSAGES.againShort, work, { count }), {
      onShow: () => {
        ui.showEncounter(work, isNew ? null : count, isNew ? "new" : "up");
        sound.play(isNew && extra(work) ? "rare" : isNew ? "catch" : "grow");
        cheer("found");
      },
    });
  };
  if (results.length > CONFIG.summaryOver) {
    const fresh = results.filter((r) => r.isNew).length;
    const grown = new Set(results.filter((r) => !r.isNew).map((r) => r.work.id)).size;
    dialog.say(fill(MESSAGES.summary, { fresh, grown }));
    // 요약에 묻히지 않게, 새로 발견한 전설 등급의 작품은 따로 한 줄씩(세 편까지) 알립니다.
    results.filter((r) => r.isNew && extra(r.work)).slice(0, 3).forEach(short);
    return;
  }
  results.forEach(short);
}

// ── 칭호 ────────────────────────────────────────────────────

/** 칭호 조건을 따져 새로 얻은 칭호를 기록하고 알립니다. 조건이 없는 칭호는 알리지 않고 줍니다. */
function grantTitles() {
  if (!titles.list.length || Date.now() < titleHoldUntil) return;
  const level = levelInfo(state.totalMs / 1000, CONFIG.level, state.levelAnchor).level;
  const stats = readingStats(state, { level, works, hours: titles.hours, special: status.special });
  const fresh = award(state, titles.list, stats, Date.now()).filter((title) => Object.keys(title.when).length > 0);
  if (!fresh.length) return;
  const cheer = { onShow: () => sound.play("title") };
  if (fresh.length > 2) dialog.say(fill(titles.lines.many, { count: fresh.length }), cheer);
  else for (const title of fresh) dialog.say(fill(titles.lines.earned, { name: title.name }), cheer);
}

/** [설정]의 칭호 칸에 보여 줄 내용 */
function showTitles() {
  const earned = state.titles?.earned || {};
  const tierLabel = (id) => ({ common: "일반", rare: "희귀", legend: "전설" })[id] || id;
  ui.renderTitles({
    rows: titles.list.map((title) => ({
      id: title.id,
      name: title.name,
      how: describe(title, { hours: titles.hours, tierLabel }),
      earnedAt: earned[title.id] || 0,
    })),
    current: state.titles?.current || "",
  });
}

// ── 읽는 책과 내 책장 ───────────────────────────────────────

/** 책 화면에 보여 줄 내용 */
function booksView() {
  const books = state.books;
  const totals = shelfTotals(state);
  return {
    limit: bookCfg.limit,
    reading: books.current.map((book) => ({
      id: book.id,
      title: book.title,
      author: book.author,
      ms: book.ms,
      selected: book.id === books.reading,
      ask: bookLine(bookCfg.text.confirm, book),
    })),
    shelf: [...books.done].reverse().map((book) => ({ id: book.id, title: book.title, author: book.author, ms: book.ms, doneAt: book.doneAt, rating: book.rating, note: book.note })), // 최근에 완독한 책부터
    shelfMs: totals.ms,
  };
}

/** 방금까지 읽은 시간을, 읽는 책이 바뀌기 전에 지금 고른 책에 넣어 둡니다. */
function settleBooks() {
  if (state.session.status === "running") settle();
  creditBooks(state);
}

/** 책 기록을 바꾼 뒤: 저장하고, 대화창과 책 화면을 새 내용으로 맞춥니다. */
function afterBookChange() {
  save();
  syncAmbient();
  ui.renderBooks(booksView());
  render();
}

function openBooks() {
  settleBooks();
  ui.openBooks(booksView());
}

/** 지금 읽을 책을 고릅니다. id 가 null 이면 책을 고르지 않고 읽습니다. 고르면 책 화면을 닫아, 대화창에서 바로 확인할 수 있게 합니다. */
function onBookSelect(id) {
  settleBooks();
  if (!selectBook(state, id)) return;
  ui.closeBooks();
  afterBookChange();
}

/** 책을 등록하거나(id 가 null) 제목과 작가를 고칩니다. 내 책장의 책은 별점과 한 줄 감상도 고칩니다. 결과 { ok, reason } 를 돌려줍니다. */
function onBookSave(id, fields) {
  settleBooks();
  let result;
  if (id == null) {
    result = addBook(state, fields, { limit: bookCfg.limit, now: Date.now() });
    // 고른 책이 없을 때 등록한 책은 바로 지금 읽는 책이 됩니다.
    if (result.ok && !currentBook(state)) selectBook(state, result.book.id);
  } else {
    result = editBook(state, id, fields);
  }
  if (result.ok) afterBookChange();
  return { ok: result.ok, reason: result.reason || "" };
}

function onBookRemove(id) {
  settleBooks();
  if (removeBook(state, id)) afterBookChange();
}

/** 완독: 별점과 한 줄 감상을 함께 남겨 책을 내 책장으로 옮기고, 책 화면을 닫은 뒤 대화창에서 알립니다. */
function onBookFinish(id, extra = {}) {
  settleBooks();
  const done = finishBook(state, id, Date.now(), extra);
  if (!done) return;
  ui.closeBooks();
  dialog.say(bookLine(bookCfg.text.finished, done, { time: spanText(done.ms) }), {
    onShow: () => {
      ui.flashStatus();
      sound.play("finish");
      cheer("done");
    },
  });
  afterBookChange();
}

// ── 화면 꺼짐 방지 ──────────────────────────────────────────

async function keepAwake(on) {
  if (!CONFIG.keepScreenOn || !("wakeLock" in navigator)) return;
  try {
    if (!on) {
      const lock = wakeLock;
      wakeLock = null;
      if (lock) await lock.release();
      return;
    }
    if (wakeLock || document.visibilityState !== "visible") return;
    const lock = await navigator.wakeLock.request("screen");
    if (state.session.status !== "running") {
      await lock.release();
      return;
    }
    wakeLock = lock;
    lock.addEventListener("release", () => {
      if (wakeLock === lock) wakeLock = null;
    });
  } catch {
    wakeLock = null; // 지원하지 않거나 거절되면 화면 꺼짐 방지 없이 계속합니다.
  }
}

// ── 버튼 동작 ───────────────────────────────────────────────

function doStart() {
  if (asking) return;
  const now = Date.now();
  // 읽는 책을 골라 두었으면 시작하자마자 그 책을 읽고 있다고 보여 줍니다.
  const [reading] = bookReadingLines();
  if (timer.startSession(state, now)) dialog.setAmbient(reading || MESSAGES.start);
  else if (timer.resumeSession(state, now)) dialog.setAmbient(reading || MESSAGES.resumed);
  else return;
  nextReadingLine.skipFirst(reading); // 시작 문구를 첫 차례(읽는 상태)로 치고, 2분 뒤에는 다음 차례로 넘어갑니다.
  ambientMark = state.session.sessionMs;
  restartTicker(); // 누른 순간부터 1초 간격으로 맞춥니다.
  keepAwake(true);
  sound.play("start");
  save();
  render();
}

function doPause() {
  if (state.session.status !== "running" || !settle()) return;
  timer.pauseSession(state, Date.now(), speed);
  dialog.setAmbient(pausedLine());
  keepAwake(false);
  sound.play("pause");
  save();
  render();
}

function doStop() {
  const status = state.session.status;
  if (status === "idle" || asking) return;
  if (status === "running" && !settle()) return;
  const record = timer.stopSession(state, Date.now(), speed);
  creditBooks(state); // 이번 독서의 시간이 고른 책에 모두 더해지게 합니다.
  processLevelUps();
  keepAwake(false);
  sound.play("stop");
  dialog.say(record.ms >= 1000 ? fill(MESSAGES.stopped, { time: durationText(record.ms) }) : MESSAGES.stoppedShort);
  // 읽는 책을 골라 두었으면 그 책을 지금까지 읽은 시간을 덧붙입니다.
  const book = currentBook(state);
  const bookTotal = book && record.ms >= 1000 ? bookText("total", { time: spanText(book.ms) }) : "";
  if (bookTotal) dialog.say(bookTotal);
  grantTitles(); // 끝낸 독서로 채운 조건(읽은 날, 이어서 읽은 날 등)을 따집니다.
  dialog.setAmbient(idleLine());
  save();
  render();
}

// ── 설정: 이름, 테스트 배속, 초기화 ─────────────────────────

function switchSpeed(next) {
  if (next === speed) return;
  // 진행 중이던 독서는 지금까지의 시간으로 마무리하고 저장 칸을 바꿉니다.
  const now = Date.now();
  if (asking) timer.discardGap(state, now);
  if (state.session.status !== "idle") {
    timer.stopSession(state, now, speed);
    processLevelUps();
  }
  keepAwake(false);
  save();

  speed = next;
  store = openStore(slotKey(), CONFIG.defaultPlayerName);
  state = store.load();
  if (speed > 1) timer.abandonSession(state); // 지난 테스트의 진행 상태는 이어받지 않습니다.
  asking = false;
  ui.hideEncounter();
  dialog.clear(idleLine());
  dialog.say(speed > 1 ? fill(MESSAGES.testOn, { speed }) : MESSAGES.testOff);
  grantTitles();
  showTitles();
  syncAmbient();
  pendingImport = null;
  showBackup(speed > 1 ? MESSAGES.backupNeedsReal : lastExportNote());
  render();
}

// ── 설정: 기록 백업과 복원 ──────────────────────────────────

const exportedKey = `${CONFIG.storageKey}.exported`;

function lastExportNote() {
  try {
    const at = Number(localStorage.getItem(exportedKey));
    return at ? fill(MESSAGES.exportedOn, { date: dateText(at) }) : "";
  } catch {
    return "";
  }
}

function showBackup(note) {
  backupNote = note;
  ui.renderBackup({ note, confirming: Boolean(pendingImport), locked: speed > 1 });
}

/** 지금까지의 기록을 텍스트로 만들어 아래 칸에 채웁니다. */
function prepareExport() {
  if (state.session.status === "running") settle();
  save();
  const text = backupText(state, Date.now(), { weather: weather.choice });
  ui.el.backupText.value = text;
  try {
    localStorage.setItem(exportedKey, String(Date.now()));
  } catch {
    /* 날짜를 적어 두지 못해도 내보내기는 계속합니다. */
  }
  return text;
}

async function exportToFile() {
  const text = prepareExport();
  const result = await saveFile(text, backupFileName(), { standalone: isStandalone() });
  if (result === "cancelled") return;
  showBackup({ shared: MESSAGES.exportShared, downloaded: MESSAGES.exportDownloaded, unavailable: MESSAGES.exportUnavailable }[result]);
}

async function exportToClipboard() {
  const text = prepareExport();
  const copied = await copyText(text);
  if (!copied) ui.el.backupText.select();
  showBackup(copied ? MESSAGES.exportCopied : MESSAGES.exportCopyFailed);
}

/** 읽어 온 텍스트를 확인하고, 바꾸기 전에 한 번 더 묻습니다. */
function offerImport(text) {
  const result = readBackup(text, CONFIG.defaultPlayerName);
  if (!result.ok) {
    pendingImport = null;
    pendingSettings = null;
    showBackup(result.reason);
    return;
  }
  pendingImport = result.state;
  pendingSettings = result.settings;
  const count = Object.keys(result.state.dex).length;
  const level = levelInfo(result.state.totalMs / 1000, CONFIG.level, result.state.levelAnchor).level;
  showBackup(fill(MESSAGES.importFound, { level, time: durationText(result.state.totalMs), count }));
}

function applyImport() {
  if (!pendingImport || speed > 1) return;
  try {
    localStorage.setItem(`${CONFIG.storageKey}.before-import`, JSON.stringify(state)); // 바꾸기 전 기록을 따로 남겨 둡니다.
  } catch {
    /* 남겨 두지 못해도 불러오기는 계속합니다. */
  }
  keepAwake(false);
  state = pendingImport;
  pendingImport = null;
  if (pendingSettings && isChoice(pendingSettings.weather)) {
    weather.setChoice(pendingSettings.weather); // 백업에 들어 있던 창밖 날씨 선택
    refreshWeather();
  }
  pendingSettings = null;
  asking = false;
  save();
  ui.hideEncounter();
  ui.closeSettings();
  dialog.clear(idleLine());
  dialog.say(MESSAGES.imported);
  grantTitles();
  save();
  ui.el.backupText.value = "";
  showBackup(lastExportNote());
  render();
  warmImages({ sceneCfg: CONFIG.scene, works });
}

function disarmReset() {
  clearTimeout(resetArmed);
  resetArmed = null;
  ui.el.btnReset.textContent = "기록 초기화";
}

function onResetClick() {
  if (!resetArmed) {
    ui.el.btnReset.textContent = "한 번 더 누르면 지워집니다";
    resetArmed = setTimeout(disarmReset, 4000);
    return;
  }
  disarmReset();
  keepAwake(false);
  state = store.reset();
  asking = false;
  ui.hideEncounter();
  ui.closeSettings();
  dialog.clear(idleLine());
  dialog.say(MESSAGES.reset);
  grantTitles();
  save();
  render();
}

// ── 시작 ────────────────────────────────────────────────────

function tick() {
  if (settle()) {
    rotateAmbient();
    // 읽는 동안 채워지는 조건(누적 시간, 한 번에 읽은 시간)은 1분에 한 번 따집니다.
    const minute = Math.floor(state.session.sessionMs / 60000);
    if (minute !== titleMark) {
      titleMark = minute;
      grantTitles();
    }
    if (Date.now() - lastSaveAt >= CONFIG.saveEverySec * 1000) save();
  }
  render();
}

function restartTicker() {
  clearInterval(ticker);
  ticker = setInterval(tick, 1000);
}

function bind() {
  ui.el.btnStart.addEventListener("click", doStart);
  ui.el.btnPause.addEventListener("click", doPause);
  ui.el.btnStop.addEventListener("click", doStop);
  ui.dialog.box.addEventListener("click", () => dialog.tap());

  ui.el.btnDex.addEventListener("click", () => ui.openDex(works, state.dex));
  // 기록 화면. 파일을 나눠 올리는 동안 옛 index.html 이 남아 있어도 앱이 멈추지 않게, 버튼이 있을 때만 연결합니다.
  if (ui.el.btnRecords && ui.el.records) {
    ui.el.btnRecords.addEventListener("click", () => {
      if (state.session.status === "running") settle(); // 방금까지 읽은 시간도 넣어서 보여 줍니다.
      ui.openRecords(summarize(state, Date.now()));
    });
    ui.el.btnRecordsClose.addEventListener("click", () => ui.closeRecords());
  }
  ui.el.btnDexClose.addEventListener("click", () => ui.closeDex());

  // 책 화면. 옛 index.html 이 남아 있는 동안에는 버튼이 없으므로 연결하지 않습니다.
  if (ui.el.btnBooks && ui.el.books) {
    ui.onBooks({ onSelect: onBookSelect, onSave: onBookSave, onRemove: onBookRemove, onFinish: onBookFinish });
    ui.el.btnBooks.addEventListener("click", openBooks);
    ui.el.btnBooksClose.addEventListener("click", () => ui.closeBooks());
  }

  ui.el.btnSettings.addEventListener("click", () => {
    showTitles();
    ui.renderSound(sound.enabled);
    ui.openSettings({ name: state.player.name, speed });
  });
  // 칭호와 효과음 칸. 파일을 나눠 올리는 동안 옛 index.html 이 남아 있어도 앱이 멈추지 않게, 칸이 있을 때만 연결합니다.
  if (ui.el.selectTitle) {
    ui.el.selectTitle.addEventListener("change", () => {
      state.titles.current = ui.el.selectTitle.value || null;
      save();
      render();
    });
  }
  if (ui.el.soundChoice) {
    ui.el.soundChoice.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-value]");
      if (!chip) return;
      const on = chip.dataset.value === "on";
      sound.setEnabled(on);
      saveSoundPref(prefsKey, on);
      ui.renderSound(on);
      if (on) {
        sound.unlock();
        sound.play("levelup"); // 켜면 어떤 소리인지 한 번 들려줍니다.
      }
    });
  }
  // 창밖 날씨: 고르기, 다시 확인, 장면의 꼬리표
  if (ui.el.weatherChoice) {
    ui.el.weatherChoice.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-value]");
      if (!chip || !isChoice(chip.dataset.value)) return;
      weather.setChoice(chip.dataset.value);
      refreshWeather();
      showWeather();
    });
    ui.el.btnWeatherRefresh.addEventListener("click", () => refreshWeather(true));
  }
  if (ui.el.weatherBadge) {
    ui.el.weatherBadge.addEventListener("click", () => {
      ui.el.btnSettings.click();
      ui.showWeatherSettings();
    });
  }
  // 브라우저는 화면을 누르기 전에는 소리를 막으므로, 누를 때마다 소리 장치를 깨워 둡니다.
  for (const type of ["click", "touchend", "keydown"]) document.addEventListener(type, () => sound.unlock(), { capture: true, passive: true });
  // 단추를 누르면 짧은 클릭음. 제 소리가 따로 있는 단추(시작·일시정지·종료, 완독, 효과음 켜기)와 대화창 넘기기는 뺍니다.
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest("button, .chip, summary") : null;
    if (!target || target.closest(OWN_SOUND)) return;
    sound.play("click");
  });
  ui.el.btnSettingsClose.addEventListener("click", () => {
    disarmReset();
    if (pendingImport) {
      pendingImport = null;
      showBackup(lastExportNote());
    }
    ui.closeSettings();
  });
  ui.el.inputName.addEventListener("input", () => {
    state.player.name = ui.el.inputName.value.trim() || CONFIG.defaultPlayerName;
    save();
    render();
  });
  ui.el.selectSpeed.addEventListener("change", () => switchSpeed(Number(ui.el.selectSpeed.value) || 1));
  ui.buildSceneTest(CONFIG.scene, (kind, value) => {
    sceneTest[kind] = value;
    ui.renderSceneTest(sceneTest);
    if (kind === "motion") {
      motion.force(value, Date.now());
      runMotion();
    }
    render();
  });
  ui.renderSceneTest(sceneTest);
  ui.el.btnReset.addEventListener("click", onResetClick);

  ui.el.btnExportFile.addEventListener("click", exportToFile);
  ui.el.btnExportCopy.addEventListener("click", exportToClipboard);
  ui.el.btnImportText.addEventListener("click", () => offerImport(ui.el.backupText.value));
  ui.el.inputImportFile.addEventListener("change", async () => {
    const file = ui.el.inputImportFile.files[0];
    ui.el.inputImportFile.value = ""; // 같은 파일을 다시 골라도 반응하도록 비웁니다.
    if (file) offerImport(await file.text());
  });
  ui.el.btnImportApply.addEventListener("click", applyImport);
  ui.el.btnImportCancel.addEventListener("click", () => {
    pendingImport = null;
    showBackup(MESSAGES.importCancelled);
  });
  showBackup(lastExportNote());

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && ui.closeAnySheet()) disarmReset();
    if (event.key === "ArrowLeft") ui.turnDexPage(-1);
    if (event.key === "ArrowRight") ui.turnDexPage(1);
  });

  // 화면이 가려지기 직전에 정산하고 저장해 둡니다. 다시 보이면 그동안의 시간을 반영합니다.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      settle();
      save();
    } else {
      tick();
      if (state.session.status === "running") keepAwake(true);
      runMotion(); // 가려져 있던 동안 멈춘 캐릭터의 움직임을 이어 갑니다.
      weatherClock.wake();
      refreshWeather(); // 오래 떠나 있었으면 날씨를 새로 불러옵니다.
    }
  });
  // 창이 닫혀 장면이 다시 보이면, 가려져 있어 보여 주지 못한 반응을 보여 줍니다.
  if (typeof MutationObserver === "function") {
    const watcher = new MutationObserver(() => {
      cheerIfUncovered();
      weatherClock.wake(); // 창이 닫히거나 열리면 날씨를 그릴 장면이 바뀝니다.
    });
    for (const sheet of sheets) watcher.observe(sheet, { attributes: true, attributeFilter: ["hidden"] });
  }
  window.addEventListener("pagehide", () => {
    settle();
    save();
  });
}

async function boot() {
  const [loaded, quotes, titlesFile, booksFile, statusFile] = await Promise.all([loadLibrary(), loadQuotes(), loadTitles(), loadBookConfig(), loadStatus()]);
  works = loaded.list;
  titles = titlesFile;
  bookCfg = booksFile;
  status = statusFile.missing
    ? // status.js 를 읽지 못하면 예전처럼 config.js 의 간격과 quotes.js 의 QUOTE_EVERY 를 따릅니다.
      { ...statusFile, everySec: CONFIG.ambientIntervalSec, order: fallbackOrder(quotes.every), reading: MESSAGES.reading }
    : statusFile;
  // 시덥지 않은 문구를 모두 지웠으면 예전 독서 문구(messages.js)로 채웁니다.
  nextReadingLine = createRotation({ ...status, small: status.small.length ? status.small : MESSAGES.reading }, quotes);
  bind();
  if (loaded.error) dialog.say(fill(MESSAGES.loadFailed, { reason: loaded.error }));
  if (quotes.error) dialog.say(`quotes.js를 읽지 못했다. (${quotes.error}) 글귀 없이 진행한다.`);
  if (titlesFile.error) dialog.say(`titles.js를 읽지 못했다. (${titlesFile.error}) 칭호 없이 진행한다.`);
  if (statusFile.error) dialog.say(`status.js를 읽지 못했다. (${statusFile.error}) 예전 순서로 진행한다.`);
  if (booksFile.error) dialog.say(`books.js를 읽지 못했다. (${booksFile.error}) 기본 문구로 진행한다.`);
  if (!store.persistent) dialog.say(MESSAGES.noStorage);
  processLevelUps();
  grantTitles(); // 이미 쌓인 기록으로 얻을 수 있는 칭호를 줍니다.
  save();
  syncAmbient();
  if (state.session.status === "running") keepAwake(true);
  tick();
  restartTicker();

  // 오프라인 준비: 앱 파일을 기기에 저장하고, 그림을 미리 받아 두고, 기록을 지우지 말아 달라고 요청합니다.
  const offlineText = { ready: MESSAGES.offlineReady, preparing: MESSAGES.offlinePreparing, unsupported: MESSAGES.offlineUnsupported };
  startOffline((status) => ui.renderOffline(offlineText[status])).then((ready) => {
    if (ready) warmImages({ sceneCfg: CONFIG.scene, works });
  });
  askToPersist();

  // 창밖 날씨: 저장해 둔 날씨가 있으면 바로 쓰고, 없거나 오래됐으면 불러옵니다. 앱을 켜 두는 동안에는 5분마다 확인합니다.
  showWeather();
  refreshWeather();
  setInterval(() => {
    if (document.visibilityState !== "hidden") refreshWeather();
  }, 5 * 60000);
}

boot();
