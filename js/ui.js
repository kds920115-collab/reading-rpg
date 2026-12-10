// 화면 그리기. 계산은 하지 않고, 받은 값을 요소에 채워 넣기만 합니다.

import { clockText, dateText, durationText, no3, remainText } from "./format.js";
import { isPlaceholderImage } from "./monsters.js";

const $ = (id) => document.getElementById(id);
const SVG_NS = "http://www.w3.org/2000/svg";

// ── 기본 그림 ───────────────────────────────────────────────
// monsters.json에 그림이 없거나 불러오지 못한 몬스터에 쓰는 임시 그림입니다.
// 10×10 칸에 찍은 점 그림 하나를 번호에 따라 색만 바꿔 씁니다. (X 몸, S 그늘, H 빛, E 눈)
const CRITTER = [
  "..........",
  "...XXXX...",
  "..XHXXXX..",
  ".XXXXXXXX.",
  ".XXEXXEXX.",
  ".XXEXXEXX.",
  ".XXXXXXXX.",
  ".SSSSSSSS.",
  "..SS..SS..",
  "..........",
];

// [몸, 그늘, 빛]
const TINTS = [
  ["#38b868", "#208048", "#a0e8b8"],
  ["#4898f8", "#2060c0", "#a8d0f8"],
  ["#e85848", "#a83028", "#f8b0a0"],
  ["#9860d8", "#6038a0", "#d0b0f0"],
  ["#f08830", "#b85810", "#f8c890"],
  ["#28b0b0", "#107878", "#98e0e0"],
];

function critter(id) {
  const [body, shade, shine] = TINTS[Math.abs(Number(id) || 0) % TINTS.length];
  const fills = { X: body, S: shade, H: shine, E: "#181018" };
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 10 10");
  svg.setAttribute("shape-rendering", "crispEdges");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("critter");
  CRITTER.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let width = 1;
      while (x + width < row.length && row[x + width] === ch) width += 1;
      if (fills[ch]) {
        const rect = document.createElementNS(SVG_NS, "rect");
        rect.setAttribute("x", String(x));
        rect.setAttribute("y", String(y));
        rect.setAttribute("width", String(width));
        rect.setAttribute("height", "1");
        rect.setAttribute("fill", fills[ch]);
        svg.append(rect);
      }
      x += width;
    }
  });
  return svg;
}

/**
 * 몬스터 그림 칸. monsters.json의 image를 불러오고, 임시 주소이거나 불러오지 못하면 기본 그림을 보여 줍니다.
 * @param small 작은 크기(도감 상세)
 * @param bare  테두리 없이 부모 칸을 가득 채움(도감 격자)
 */
export function portrait(monster, { small = false, bare = false } = {}) {
  const box = document.createElement("div");
  box.className = `portrait${small ? " small" : ""}${bare ? " bare" : ""}`;
  box.append(critter(monster.id));

  if (!isPlaceholderImage(monster.image)) {
    const img = new Image();
    img.alt = "";
    img.decoding = "async";
    img.addEventListener("load", () => box.classList.add("has-img"));
    img.addEventListener("error", () => img.remove());
    img.src = monster.image;
    box.append(img);
  }
  return box;
}

export function createUI() {
  const el = {
    app: $("app"),
    status: $("status"),
    name: $("player-name"),
    level: $("player-level"),
    expBar: $("exp-bar"),
    expFill: $("exp-fill"),
    expText: $("exp-text"),
    expLeft: $("exp-left"),
    btnDex: $("btn-dex"),
    btnSettings: $("btn-settings"),
    testBadge: $("test-badge"),
    sceneBadge: $("scene-badge"),
    stage: $("stage"),
    scenePreview: $("scene-preview"),
    testSlot: $("test-slot"),
    testTier: $("test-tier"),
    clock: $("clock"),
    totalTime: $("total-time"),
    totalDex: $("total-dex"),
    encounter: $("encounter"),
    encounterTag: $("encounter-tag"),
    encounterPortrait: $("encounter-portrait"),
    encounterName: $("encounter-name"),
    btnStart: $("btn-start"),
    btnPause: $("btn-pause"),
    btnStop: $("btn-stop"),
    dex: $("dex"),
    dexCount: $("dex-count"),
    dexGrid: $("dex-grid"),
    dexDetailPortrait: $("dex-detail-portrait"),
    dexDetailTitle: $("dex-detail-title"),
    dexDetailLine1: $("dex-detail-line1"),
    dexDetailLine2: $("dex-detail-line2"),
    btnDexClose: $("btn-dex-close"),
    settings: $("settings"),
    inputName: $("input-name"),
    selectSpeed: $("select-speed"),
    btnReset: $("btn-reset"),
    btnExportFile: $("btn-export-file"),
    btnExportCopy: $("btn-export-copy"),
    backupText: $("backup-text"),
    btnImportText: $("btn-import-text"),
    btnImportFile: $("btn-import-file"),
    inputImportFile: $("input-import-file"),
    backupNote: $("backup-note"),
    importConfirm: $("import-confirm"),
    btnImportApply: $("btn-import-apply"),
    btnImportCancel: $("btn-import-cancel"),
    offlineNote: $("offline-note"),
    btnSettingsClose: $("btn-settings-close"),
  };

  let returnFocus = null;
  const openSheet = (sheet, focusTarget) => {
    returnFocus = document.activeElement;
    sheet.hidden = false;
    focusTarget.focus({ preventScroll: true });
  };
  const closeSheet = (sheet) => {
    sheet.hidden = true;
    if (returnFocus && returnFocus.focus) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  };

  // ── 도감 ──────────────────────────────────────────────────
  let dexView = { monsters: [], dex: {} };
  let pressed = null;

  function showDetail(monster) {
    const entry = monster ? dexView.dex[monster.id] : null;
    el.dexDetailPortrait.replaceChildren();
    if (!monster) {
      el.dexDetailTitle.textContent = "칸을 누르면 자세히 볼 수 있다.";
      el.dexDetailLine1.textContent = "";
      el.dexDetailLine2.textContent = "";
      return;
    }
    if (!entry) {
      el.dexDetailTitle.textContent = `No.${no3(monster.id)} ???`;
      el.dexDetailLine1.textContent = "아직 만나지 못했다.";
      el.dexDetailLine2.textContent = "";
      return;
    }
    el.dexDetailPortrait.append(portrait(monster, { small: true }));
    el.dexDetailTitle.textContent = `No.${no3(monster.id)} ${monster.name}`;
    el.dexDetailLine1.textContent = `Lv.${entry.level}, 지금까지 ${entry.meets}번 만났다.`;
    el.dexDetailLine2.textContent = entry.caughtAt ? `처음 만난 날 ${dateText(entry.caughtAt)}` : "";
  }

  function makeTile(monster, entry) {
    const item = document.createElement("li");
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = entry ? "tile owned" : "tile";
    tile.dataset.id = String(monster.id);
    tile.setAttribute("aria-pressed", "false");

    const no = document.createElement("span");
    no.className = "tile-no";
    no.textContent = no3(monster.id);

    if (entry) {
      // 만난 몬스터: 그림과 현재 레벨
      const lv = document.createElement("span");
      lv.className = "tile-lv";
      lv.textContent = `Lv.${entry.level}`;
      tile.append(portrait(monster, { bare: true }), no, lv);
      tile.setAttribute("aria-label", `${monster.id}번 ${monster.name}, 레벨 ${entry.level}`);
    } else {
      // 아직 못 만난 몬스터: 번호와 물음표만
      const mark = document.createElement("span");
      mark.className = "tile-q";
      mark.textContent = "?";
      tile.append(mark, no);
      tile.setAttribute("aria-label", `${monster.id}번, 아직 만나지 못함`);
    }
    item.append(tile);
    return item;
  }

  el.dexGrid.addEventListener("click", (event) => {
    const tile = event.target.closest(".tile");
    if (!tile) return;
    if (pressed) pressed.setAttribute("aria-pressed", "false");
    pressed = tile;
    tile.setAttribute("aria-pressed", "true");
    showDetail(dexView.monsters.find((m) => String(m.id) === tile.dataset.id));
  });

  return {
    el,

    /** 대화창 요소 묶음 (dialog.js 에 넘깁니다) */
    dialog: {
      box: $("dialog"),
      typed: $("dialog-typed"),
      rest: $("dialog-rest"),
      live: $("dialog-live"),
      next: $("dialog-next"),
      choices: $("dialog-choices"),
    },

    renderStatus({ name, level, into, need }) {
      el.name.textContent = name;
      el.level.textContent = `Lv.${level}`;
      const ratio = need > 0 ? Math.min(1, into / need) : 0;
      el.expFill.style.width = `${(ratio * 100).toFixed(1)}%`;
      el.expBar.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
      el.expText.textContent = `EXP ${Math.floor(into)}/${need}`;
      el.expLeft.textContent = `다음 레벨까지 ${remainText(need - into)}`;
    },

    renderClock(sessionMs) {
      el.clock.textContent = clockText(sessionMs);
    },

    renderTotals(totalMs, owned, all) {
      el.totalTime.textContent = `누적 ${durationText(totalMs)}`;
      el.totalDex.textContent = `도감 ${owned}/${all}`;
    },

    /** locked 는 대화창이 답을 기다리는 동안 버튼을 잠글 때 씁니다. */
    renderControls(status, locked = false) {
      el.app.dataset.status = status;
      el.btnStart.textContent = status === "paused" ? "계속" : "시작";
      el.btnStart.disabled = locked || status === "running";
      el.btnPause.disabled = locked || status !== "running";
      el.btnStop.disabled = locked || status === "idle";
    },

    renderTestBadge(speed) {
      el.testBadge.hidden = speed <= 1;
      el.testBadge.textContent = `테스트 ×${speed}`;
    },

    flashStatus() {
      el.status.classList.remove("flash");
      void el.status.offsetWidth; // 같은 애니메이션을 다시 시작시키기 위한 한 줄
      el.status.classList.add("flash");
    },

    /**
     * 장면에 몬스터 카드를 띄웁니다.
     * @param level 주면 이름 옆에 레벨을 붙입니다.
     * @param tag   "new" 새로 만남 · "up" 레벨이 오름 · 없으면 꼬리표 없음
     */
    showEncounter(monster, level = null, tag = null) {
      el.encounterPortrait.replaceChildren(portrait(monster));
      el.encounterName.textContent = level ? `${monster.name} Lv.${level}` : monster.name;
      el.encounterTag.hidden = !tag;
      el.encounterTag.className = tag || "";
      el.encounterTag.textContent = tag === "new" ? "새 친구" : tag === "up" ? "레벨 업" : "";
      el.encounter.hidden = false;
    },

    hideEncounter() {
      el.encounter.hidden = true;
      el.encounterPortrait.replaceChildren();
    },

    openDex(monsters, dex) {
      dexView = { monsters, dex };
      pressed = null;
      el.dexGrid.replaceChildren(...monsters.map((monster) => makeTile(monster, dex[monster.id])));
      el.dexCount.textContent = `${monsters.filter((m) => dex[m.id]).length}/${monsters.length}`;
      showDetail(null);
      openSheet(el.dex, el.btnDexClose);
      el.dexGrid.scrollTop = 0;
    },

    closeDex() {
      closeSheet(el.dex);
      el.dexGrid.replaceChildren();
      el.dexDetailPortrait.replaceChildren();
      dexView = { monsters: [], dex: {} };
      pressed = null;
    },

    /**
     * [설정]의 장면 미리보기 버튼을 config 값으로 만듭니다.
     * @param onPick (kind, value) — kind 는 "slot" 또는 "tier", value 가 null 이면 자동
     */
    buildSceneTest(sceneCfg, onPick) {
      const fill = (group, kind, options) => {
        const chips = [{ label: "자동", value: null }, ...options].map((option) => {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "chip";
          chip.textContent = option.label;
          chip.dataset.value = option.value === null ? "" : String(option.value);
          chip.setAttribute("aria-pressed", "false");
          chip.addEventListener("click", () => onPick(kind, option.value));
          return chip;
        });
        group.replaceChildren(...chips);
      };
      fill(el.testSlot, "slot", sceneCfg.slots.map((slot) => ({ label: slot.label, value: slot.id })));
      fill(el.testTier, "tier", sceneCfg.tiers.map((tier, i) => ({ label: `Lv.${tier.from}~`, value: i })));
    },

    /** 고른 미리보기 값을 버튼과 꼬리표에 표시합니다. null 이면 자동. */
    renderSceneTest({ slot, tier }) {
      const mark = (group, value) => {
        const wanted = value === null ? "" : String(value);
        for (const chip of group.children) chip.setAttribute("aria-pressed", String(chip.dataset.value === wanted));
      };
      mark(el.testSlot, slot);
      mark(el.testTier, tier);
      el.sceneBadge.hidden = slot === null && tier === null;
    },

    /** 기록 백업 줄의 안내 문구와 "이 기록으로 바꾸기" 확인 버튼 */
    renderBackup({ note, confirming = false, locked = false }) {
      el.backupNote.textContent = note;
      el.importConfirm.hidden = !confirming;
      for (const control of [el.btnExportFile, el.btnExportCopy, el.btnImportText, el.inputImportFile]) control.disabled = locked;
      el.btnImportFile.classList.toggle("off", locked);
    },

    renderOffline(text) {
      el.offlineNote.textContent = text;
    },

    openSettings({ name, speed }) {
      el.inputName.value = name;
      el.selectSpeed.value = String(speed);
      openSheet(el.settings, el.btnSettingsClose);
    },

    closeSettings() {
      closeSheet(el.settings);
    },

    /** 열려 있는 창(도감, 설정)이 있으면 닫고 true 를 돌려줍니다. */
    closeAnySheet() {
      if (!el.dex.hidden) {
        this.closeDex();
        return true;
      }
      if (!el.settings.hidden) {
        this.closeSettings();
        return true;
      }
      return false;
    },
  };
}
