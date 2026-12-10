// 앱의 시작점. 다른 모듈을 묶어 타이머 → 경험치 → 레벨업 → 몬스터 등장의 흐름을 만듭니다.

import { CONFIG } from "../data/config.js";
import { MESSAGES } from "../data/messages.js";
import { backupFileName, backupText, copyText, readBackup, saveFile } from "./backup.js";
import { Dialog } from "./dialog.js";
import { rollEncounter } from "./encounter.js";
import { dateText, durationText } from "./format.js";
import { fill } from "./josa.js";
import { loadMonsters } from "./monsters.js";
import { askToPersist, isStandalone, startOffline, warmImages } from "./offline.js";
import { levelInfo } from "./progress.js";
import { createLinePicker, loadQuotes } from "./quotes.js";
import { summarize } from "./records.js";
import { createScene, slotIndex, tierIndex } from "./scene.js";
import { openStore } from "./store.js";
import * as timer from "./timer.js";
import { createUI } from "./ui.js";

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
let monsters = [];
let asking = false; // 오래 자리를 비운 시간을 인정할지 묻는 동안 true
let lastSaveAt = 0;
let ambientMark = 0; // 독서 문구를 마지막으로 바꾼 시점(이번 독서 시간 기준, ms)
let pickReadingLine = createLinePicker(MESSAGES.reading, { list: [], every: 0 }); // 글귀를 읽어 오면 boot 에서 바꿉니다.
let wakeLock = null;
let resetArmed = null;
let ticker = null;
let pendingImport = null; // 불러오기 전에 확인을 기다리는 기록
let backupNote = "";

// 장면: 가운데 화면과 [설정]의 미리보기가 같은 장면을 보여 줍니다.
const scenes = [createScene(ui.el.stage, CONFIG.scene), createScene(ui.el.scenePreview, CONFIG.scene, { zoom: 2 })];
const sceneTest = { slot: null, tier: null }; // [설정]에서 고른 미리보기 값. null 이면 시각과 레벨을 따릅니다.

// 테스트 배속 중에는 다른 칸에 저장해서 실제 기록을 건드리지 않습니다.
function slotKey() {
  return speed > 1 ? `${CONFIG.storageKey}.test` : CONFIG.storageKey;
}

function save() {
  store.save(state);
  lastSaveAt = Date.now();
}

function render() {
  const info = levelInfo(state.totalMs / 1000, CONFIG.level);
  ui.renderStatus({ name: state.player.name, level: info.level, into: info.into, need: info.need });
  ui.renderClock(state.session.sessionMs);
  ui.renderTotals(state.totalMs, monsters.filter((m) => state.dex[m.id]).length, monsters.length);
  ui.renderControls(state.session.status, asking);
  ui.renderTestBadge(speed);
  renderScene(info.level);
}

/** 시간대는 기기의 지금 시각으로, 레벨 구간은 현재 레벨로 정합니다. 미리보기 값이 있으면 그것을 씁니다. */
function renderScene(level) {
  const cfg = CONFIG.scene;
  const slot = sceneTest.slot ?? cfg.slots[slotIndex(new Date().getHours(), cfg.slots)].id;
  const tier = sceneTest.tier ?? tierIndex(level, cfg.tiers);
  for (const scene of scenes) scene.update({ slot, tier });
}

// ── 대화창의 대기 문구 ──────────────────────────────────────

/** 독서 중 문구를 바꿉니다. 몇 번에 한 번은 data/quotes.js 의 글귀가 나옵니다. */
function showReadingLine() {
  const line = pickReadingLine();
  dialog.setAmbient(line.text, line.note);
}

function syncAmbient() {
  const status = state.session.status;
  if (status === "running") showReadingLine();
  else dialog.setAmbient(status === "paused" ? MESSAGES.paused : MESSAGES.idle);
  ambientMark = state.session.sessionMs;
}

function rotateAmbient() {
  if (state.session.sessionMs - ambientMark < CONFIG.ambientIntervalSec * 1000) return;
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
        dialog.setAmbient(MESSAGES.idle);
      }
      save();
      render();
    },
  });
  render();
}

/** 누적 시간으로 계산한 레벨이 저장된 레벨보다 높으면, 오른 만큼 몬스터 등장을 치릅니다. */
function processLevelUps() {
  const target = levelInfo(state.totalMs / 1000, CONFIG.level).level;
  if (target <= state.level) return;
  const from = state.level;
  const results = [];
  while (state.level < target) {
    state.level += 1;
    const result = rollEncounter(monsters, state.dex, CONFIG.encounter);
    if (result) results.push(result);
  }
  announce(from, target, results);
  save();
  warmImages({ sceneCfg: CONFIG.scene, monsters, dex: state.dex });
}

function announce(from, to, results) {
  const flash = { onShow: () => ui.flashStatus() };

  // 한 번 오른 경우: 레벨업 → 등장 → 결과 순서로 보여 줍니다.
  if (to - from === 1) {
    dialog.say(fill(MESSAGES.levelUp, { level: to }), flash);
    const result = results[0];
    if (!result) return;
    const { monster, isNew, level } = result;
    dialog.say(fill(MESSAGES.appear, { name: monster.name }), { onShow: () => ui.showEncounter(monster) });
    dialog.say(fill(isNew ? MESSAGES.joined : MESSAGES.grew, { name: monster.name, level }), {
      onShow: () => ui.showEncounter(monster, level, isNew ? "new" : "up"),
    });
    return;
  }

  // 화면을 꺼 둔 사이 여러 번 오른 경우: 한 마리에 한 줄, 너무 많으면 요약 한 줄.
  dialog.say(fill(MESSAGES.levelUpMany, { from, to }), flash);
  if (results.length > CONFIG.summaryOver) {
    const fresh = results.filter((r) => r.isNew).length;
    const grown = new Set(results.filter((r) => !r.isNew).map((r) => r.monster.id)).size;
    dialog.say(fill(MESSAGES.summary, { fresh, grown }));
    return;
  }
  for (const { monster, isNew, level } of results) {
    dialog.say(fill(isNew ? MESSAGES.joinedShort : MESSAGES.grewShort, { name: monster.name, level }), {
      onShow: () => ui.showEncounter(monster, level, isNew ? "new" : "up"),
    });
  }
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
  if (timer.startSession(state, now)) dialog.setAmbient(MESSAGES.start);
  else if (timer.resumeSession(state, now)) dialog.setAmbient(MESSAGES.resumed);
  else return;
  ambientMark = state.session.sessionMs;
  restartTicker(); // 누른 순간부터 1초 간격으로 맞춥니다.
  keepAwake(true);
  save();
  render();
}

function doPause() {
  if (state.session.status !== "running" || !settle()) return;
  timer.pauseSession(state, Date.now(), speed);
  dialog.setAmbient(MESSAGES.paused);
  keepAwake(false);
  save();
  render();
}

function doStop() {
  const status = state.session.status;
  if (status === "idle" || asking) return;
  if (status === "running" && !settle()) return;
  const record = timer.stopSession(state, Date.now(), speed);
  processLevelUps();
  keepAwake(false);
  dialog.say(record.ms >= 1000 ? fill(MESSAGES.stopped, { time: durationText(record.ms) }) : MESSAGES.stoppedShort);
  dialog.setAmbient(MESSAGES.idle);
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
  dialog.clear(MESSAGES.idle);
  dialog.say(speed > 1 ? fill(MESSAGES.testOn, { speed }) : MESSAGES.testOff);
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
  const text = backupText(state, Date.now());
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
    showBackup(result.reason);
    return;
  }
  pendingImport = result.state;
  const count = Object.keys(result.state.dex).length;
  const level = levelInfo(result.state.totalMs / 1000, CONFIG.level).level;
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
  asking = false;
  save();
  ui.hideEncounter();
  ui.closeSettings();
  dialog.clear(MESSAGES.idle);
  dialog.say(MESSAGES.imported);
  ui.el.backupText.value = "";
  showBackup(lastExportNote());
  render();
  warmImages({ sceneCfg: CONFIG.scene, monsters, dex: state.dex });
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
  dialog.clear(MESSAGES.idle);
  dialog.say(MESSAGES.reset);
  render();
}

// ── 시작 ────────────────────────────────────────────────────

function tick() {
  if (settle()) {
    rotateAmbient();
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

  ui.el.btnDex.addEventListener("click", () => ui.openDex(monsters, state.dex));
  // 기록 화면. 파일을 나눠 올리는 동안 옛 index.html 이 남아 있어도 앱이 멈추지 않게, 버튼이 있을 때만 연결합니다.
  if (ui.el.btnRecords && ui.el.records) {
    ui.el.btnRecords.addEventListener("click", () => {
      if (state.session.status === "running") settle(); // 방금까지 읽은 시간도 넣어서 보여 줍니다.
      ui.openRecords(summarize(state, Date.now()));
    });
    ui.el.btnRecordsClose.addEventListener("click", () => ui.closeRecords());
  }
  ui.el.btnDexClose.addEventListener("click", () => ui.closeDex());

  ui.el.btnSettings.addEventListener("click", () => ui.openSettings({ name: state.player.name, speed }));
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
  });

  // 화면이 가려지기 직전에 정산하고 저장해 둡니다. 다시 보이면 그동안의 시간을 반영합니다.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      settle();
      save();
    } else {
      tick();
      if (state.session.status === "running") keepAwake(true);
    }
  });
  window.addEventListener("pagehide", () => {
    settle();
    save();
  });
}

async function boot() {
  const [loaded, quotes] = await Promise.all([loadMonsters(), loadQuotes()]);
  monsters = loaded.list;
  pickReadingLine = createLinePicker(MESSAGES.reading, quotes);
  bind();
  if (loaded.error) dialog.say(fill(MESSAGES.loadFailed, { reason: loaded.error }));
  if (quotes.error) dialog.say(`quotes.js를 읽지 못했다. (${quotes.error}) 글귀 없이 진행한다.`);
  if (!store.persistent) dialog.say(MESSAGES.noStorage);
  processLevelUps();
  syncAmbient();
  if (state.session.status === "running") keepAwake(true);
  tick();
  restartTicker();

  // 오프라인 준비: 앱 파일을 기기에 저장하고, 그림을 미리 받아 두고, 기록을 지우지 말아 달라고 요청합니다.
  const offlineText = { ready: MESSAGES.offlineReady, preparing: MESSAGES.offlinePreparing, unsupported: MESSAGES.offlineUnsupported };
  startOffline((status) => ui.renderOffline(offlineText[status])).then((ready) => {
    if (ready) warmImages({ sceneCfg: CONFIG.scene, monsters, dex: state.dex });
  });
  askToPersist();
}

boot();
