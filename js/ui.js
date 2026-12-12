// 화면 그리기. 계산은 하지 않고, 받은 값을 요소에 채워 넣기만 합니다.

import { clockText, dateText, durationText, no3, remainText, spanText } from "./format.js";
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
 * @param small 작은 크기
 * @param large 큰 크기(도감의 자세히 보기)
 * @param bare  테두리 없이 부모 칸을 가득 채움(도감 격자)
 */
export function portrait(monster, { small = false, large = false, bare = false } = {}) {
  const box = document.createElement("div");
  box.className = `portrait${small ? " small" : ""}${large ? " large" : ""}${bare ? " bare" : ""}`;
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

/** 아직 만나지 못한 몬스터의 그림 칸: 물음표만 보여 줍니다. */
function unknownPortrait() {
  const box = document.createElement("div");
  box.className = "portrait large unknown";
  const mark = document.createElement("span");
  mark.textContent = "?";
  box.append(mark);
  return box;
}

/** 등급 꼬리표를 채웁니다. 맨 위 등급(흔함)이거나 등급을 나눠 쓰지 않으면 숨깁니다. */
function fillTier(tag, tier, ranked) {
  if (!tag) return;
  const show = Boolean(ranked && tier && tier.index > 0);
  tag.hidden = !show;
  tag.textContent = show ? tier.label : "";
  if (show) tag.dataset.tier = String(Math.min(tier.index, 3));
  else delete tag.dataset.tier;
}

export function createUI() {
  const el = {
    app: $("app"),
    status: $("status"),
    name: $("player-name"),
    title: $("player-title"),
    level: $("player-level"),
    expBar: $("exp-bar"),
    expFill: $("exp-fill"),
    expText: $("exp-text"),
    expLeft: $("exp-left"),
    btnDex: $("btn-dex"),
    btnRecords: $("btn-records"),
    records: $("records"),
    btnRecordsClose: $("btn-records-close"),
    statToday: $("stat-today"),
    statWeek: $("stat-week"),
    statTotal: $("stat-total"),
    statDays: $("stat-days"),
    weekChart: $("week-chart"),
    weekCaption: $("week-caption"),
    recordsBody: $("records-body"),
    recordsList: $("records-list"),
    recordsEmpty: $("records-empty"),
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
    encounterTier: $("encounter-tier"),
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
    dexDetail: $("dex-detail"),
    dexPage: $("dex-page"),
    dexPagePortrait: $("dex-page-portrait"),
    dexPageNo: $("dex-page-no"),
    dexPageName: $("dex-page-name"),
    dexPageLevel: $("dex-page-level"),
    dexPageTier: $("dex-page-tier"),
    dexPageDesc: $("dex-page-desc"),
    dexPageFacts: $("dex-page-facts"),
    dexNav: $("dex-nav"),
    btnDexPrev: $("btn-dex-prev"),
    btnDexList: $("btn-dex-list"),
    btnDexNext: $("btn-dex-next"),
    btnDexClose: $("btn-dex-close"),
    settings: $("settings"),
    inputName: $("input-name"),
    titleSection: $("title-section"),
    selectTitle: $("select-title"),
    titleCount: $("title-count"),
    titleList: $("title-list"),
    soundChoice: $("sound-choice"),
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
    btnBooks: $("btn-books"),
    books: $("books"),
    btnBooksClose: $("btn-books-close"),
    booksTabs: $("books-tabs"),
    tabReading: $("tab-reading"),
    tabShelf: $("tab-shelf"),
    booksReading: $("books-reading"),
    booksShelf: $("books-shelf"),
    readingNote: $("reading-note"),
    readingList: $("reading-list"),
    btnBookNone: $("btn-book-none"),
    btnBookAdd: $("btn-book-add"),
    readingFull: $("reading-full"),
    shelfSummary: $("shelf-summary"),
    shelfList: $("shelf-list"),
    shelfEmpty: $("shelf-empty"),
    bookForm: $("book-form"),
    bookFormTitle: $("book-form-title"),
    inputBookTitle: $("input-book-title"),
    inputBookAuthor: $("input-book-author"),
    bookFormNote: $("book-form-note"),
    btnBookSave: $("btn-book-save"),
    btnBookCancel: $("btn-book-cancel"),
    btnBookDelete: $("btn-book-delete"),
    bookFormHint: $("book-form-hint"),
    bookConfirm: $("book-confirm"),
    bookConfirmText: $("book-confirm-text"),
    bookConfirmSub: $("book-confirm-sub"),
    btnConfirmYes: $("btn-confirm-yes"),
    btnConfirmNo: $("btn-confirm-no"),
    confirmStars: $("confirm-stars"),
    inputConfirmReview: $("input-confirm-review"),
    bookFormReview: $("book-form-review"),
    formStars: $("form-stars"),
    inputBookReview: $("input-book-review"),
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
  // 목록(격자)과 한 마리 자세히 보기, 두 화면을 오갑니다.
  let dexView = { monsters: [], dex: {}, traits: null, order: new Map() };
  let pressed = null;
  let pageAt = -1; // 자세히 보고 있는 몬스터의 순번. 목록을 보는 중이면 -1
  const hasPage = Boolean(el.dexPage && el.dexNav); // 옛 index.html 에는 자세히 보기 화면이 없습니다.

  const tierOf = (monster) => (dexView.traits ? dexView.traits.tierOf(monster) : null);
  const ranked = () => Boolean(dexView.traits && dexView.traits.ranked);

  /** 목록 위의 안내 칸: 등급마다 몇 마리를 만났는지 */
  function showSummary() {
    el.dexDetailPortrait.replaceChildren();
    el.dexDetailTitle.textContent = "칸을 누르면 자세히 볼 수 있다.";
    el.dexDetailLine2.textContent = "";
    if (!ranked()) {
      el.dexDetailLine1.textContent = "";
      return;
    }
    const { monsters, dex, traits } = dexView;
    el.dexDetailLine1.textContent = traits.tiers
      .map((tier) => {
        const members = monsters.filter((monster) => traits.tierOf(monster) === tier);
        return members.length ? `${tier.label} ${members.filter((monster) => dex[monster.id]).length}/${members.length}` : "";
      })
      .filter(Boolean) // 몬스터가 하나도 없는 등급은 적지 않습니다.
      .join(", ");
  }

  /** 옛 index.html 에서 쓰는 간단한 안내: 누른 칸의 이름과 기록을 목록 위에 적습니다. */
  function showBrief(monster) {
    const entry = dexView.dex[monster.id];
    el.dexDetailPortrait.replaceChildren();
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

  function fact(label, value) {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    term.textContent = label;
    const data = document.createElement("dd");
    data.textContent = value;
    row.append(term, data);
    return row;
  }

  /** 한 마리 자세히 보기 */
  function showPage(index) {
    const monster = dexView.monsters[index];
    if (!monster) return;
    pageAt = index;
    const entry = dexView.dex[monster.id];
    const traits = dexView.traits;
    const tier = tierOf(monster);
    const time = traits ? traits.timeOf(monster) : null;

    el.dexPageNo.textContent = `No.${no3(monster.id)}`;
    el.dexPageName.textContent = entry ? monster.name : "???";
    el.dexPagePortrait.replaceChildren(entry ? portrait(monster, { large: true }) : unknownPortrait());
    el.dexPageLevel.hidden = !entry;
    el.dexPageLevel.textContent = entry ? `Lv.${entry.level}` : "";
    fillTier(el.dexPageTier, tier, ranked());

    const desc = entry ? monster.desc || "" : "아직 만나지 못했다.";
    el.dexPageDesc.textContent = desc;
    el.dexPageDesc.hidden = !desc;

    // 몬스터에 대한 것(직접 적은 내용, 등급, 나타나는 때)을 먼저, 그 아래에 내 기록을 적습니다.
    // 아직 만나지 못한 몬스터는 등급과 나타나는 때만 귀띔합니다.
    const facts = [];
    if (entry) for (const [label, value] of monster.info || []) facts.push(fact(label, value));
    if (ranked()) facts.push(fact("등급", tier.label));
    if (traits && traits.times.length) facts.push(fact("나타나는 때", time ? time.label : "언제나"));
    if (entry) {
      if (entry.caughtAt) facts.push(fact("처음 만난 날", dateText(entry.caughtAt)));
      if (entry.lastAt) facts.push(fact("마지막으로 만난 날", dateText(entry.lastAt)));
      facts.push(fact("만난 횟수", `${entry.meets}번`));
      if (dexView.order.has(monster.id)) facts.push(fact("만난 순서", `${dexView.order.get(monster.id)}번째`));
    }
    el.dexPageFacts.replaceChildren(...facts);

    el.btnDexPrev.disabled = index <= 0;
    el.btnDexNext.disabled = index >= dexView.monsters.length - 1;
    // 끝까지 넘겨서 누르던 버튼이 꺼지면 초점을 [목록]으로 옮깁니다.
    if (document.activeElement && document.activeElement.disabled) el.btnDexList.focus({ preventScroll: true });
    el.dexDetail.hidden = true;
    el.dexGrid.hidden = true;
    el.dexPage.hidden = false;
    el.dexNav.hidden = false;
    el.dexPage.scrollTop = 0;
  }

  /** 자세히 보기를 닫고 목록으로 돌아갑니다. 보고 있던 몬스터의 칸을 눌린 모양으로 표시합니다. */
  function showList() {
    const monster = dexView.monsters[pageAt];
    pageAt = -1;
    if (hasPage) {
      el.dexPage.hidden = true;
      el.dexNav.hidden = true;
      el.dexPagePortrait.replaceChildren();
    }
    el.dexDetail.hidden = false;
    el.dexGrid.hidden = false;
    if (pressed) pressed.setAttribute("aria-pressed", "false");
    pressed = monster ? el.dexGrid.querySelector(`.tile[data-id="${monster.id}"]`) : null;
    if (pressed) {
      pressed.setAttribute("aria-pressed", "true");
      pressed.scrollIntoView({ block: "nearest" });
      pressed.focus({ preventScroll: true });
    }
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
      // 만난 몬스터: 그림과 현재 레벨, 드문 등급이면 모서리 표시
      const lv = document.createElement("span");
      lv.className = "tile-lv";
      lv.textContent = `Lv.${entry.level}`;
      tile.append(portrait(monster, { bare: true }), no, lv);
      const tier = tierOf(monster);
      const marked = ranked() && tier.index > 0;
      if (marked) {
        const flag = document.createElement("span");
        flag.className = "tile-tier tier";
        flag.dataset.tier = String(Math.min(tier.index, 3));
        tile.append(flag);
      }
      tile.setAttribute("aria-label", `${monster.id}번 ${monster.name}, 레벨 ${entry.level}${marked ? `, ${tier.label}` : ""}`);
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
    const index = dexView.monsters.findIndex((m) => String(m.id) === tile.dataset.id);
    if (index < 0) return;
    if (hasPage) {
      showPage(index);
      el.btnDexList.focus({ preventScroll: true });
      return;
    }
    if (pressed) pressed.setAttribute("aria-pressed", "false");
    pressed = tile;
    tile.setAttribute("aria-pressed", "true");
    showBrief(dexView.monsters[index]);
  });

  if (hasPage) {
    el.btnDexPrev.addEventListener("click", () => showPage(pageAt - 1));
    el.btnDexNext.addEventListener("click", () => showPage(pageAt + 1));
    el.btnDexList.addEventListener("click", showList);
  }

  // ── 책: 읽는 중인 책과 내 책장 ─────────────────────────────
  // 목록(읽는 중, 내 책장)과 등록·고치기 칸, 완독 확인 창을 오갑니다.
  // 기록을 바꾸는 일은 main.js 가 onBooks 로 넘겨 준 함수가 하고, 여기서는 화면만 다룹니다.
  const hasBooks = Boolean(el.books && el.btnBooks && el.bookForm && el.bookConfirm); // 옛 index.html 에는 책 화면이 없습니다.
  let bookView = { limit: 3, reading: [], shelf: [], shelfMs: 0 };
  let bookActs = {};
  let bookTab = "reading";
  let formFor; // 등록하는 중이면 null, 고치는 중이면 그 책의 id, 목록을 보는 중이면 undefined
  let askingFor = null; // 완독 확인 창이 묻고 있는 책의 id
  let deleteArmed = null;
  // 별점과 한 줄 감상 칸(옛 index.html 에는 없습니다)
  const hasReview = Boolean(hasBooks && el.confirmStars && el.inputConfirmReview && el.bookFormReview && el.formStars && el.inputBookReview);

  /** 별 다섯 개를 만듭니다. 누른 별까지 채우고, 채워진 마지막 별을 다시 누르면 지웁니다. */
  function starPicker(box) {
    let value = 0;
    const stars = [1, 2, 3, 4, 5].map((n) => {
      const star = document.createElement("button");
      star.type = "button";
      star.className = "star";
      star.textContent = "★";
      star.dataset.star = String(n);
      star.setAttribute("aria-label", `별 ${n}개`);
      return star;
    });
    const text = document.createElement("span");
    text.className = "stars-text";
    const show = () => {
      stars.forEach((star, i) => star.setAttribute("aria-pressed", String(i < value)));
      text.textContent = value ? `${value}점` : "고르지 않음";
    };
    box.replaceChildren(...stars, text);
    box.addEventListener("click", (event) => {
      const n = Number(event.target.closest(".star")?.dataset.star);
      if (!n) return;
      value = value === n ? 0 : n;
      show();
    });
    show();
    return {
      get: () => value,
      set: (n) => {
        value = Number.isInteger(n) && n >= 1 && n <= 5 ? n : 0;
        show();
      },
    };
  }
  const confirmStars = hasReview ? starPicker(el.confirmStars) : null;
  const formStars = hasReview ? starPicker(el.formStars) : null;
  let formIsShelf = false; // 고치는 책이 내 책장의 책이면 별점과 한 줄 감상도 고칩니다.

  const disarmDelete = () => {
    clearTimeout(deleteArmed);
    deleteArmed = null;
    if (hasBooks) el.btnBookDelete.textContent = "이 책 지우기";
  };

  /** 목록, 등록·고치기 칸, 확인 창 가운데 지금 보여 줄 것만 보이게 합니다. */
  function showBookParts() {
    const form = formFor !== undefined;
    el.booksTabs.hidden = form;
    el.booksReading.hidden = form || bookTab !== "reading";
    el.booksShelf.hidden = form || bookTab !== "shelf";
    el.bookForm.hidden = !form;
    el.bookConfirm.hidden = askingFor === null;
    el.tabReading.setAttribute("aria-selected", String(bookTab === "reading"));
    el.tabShelf.setAttribute("aria-selected", String(bookTab === "shelf"));
  }

  const span = (className, text) => {
    const node = document.createElement("span");
    node.className = className;
    node.textContent = text;
    return node;
  };
  const actButton = (label, act, title) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.dataset.act = act;
    button.textContent = label;
    button.setAttribute("aria-label", `${title} ${label}`);
    return button;
  };

  function fillBooks() {
    const { reading, shelf, limit } = bookView;
    el.tabReading.textContent = `읽는 중 ${reading.length}/${limit}`;
    el.tabShelf.textContent = `내 책장 ${shelf.length}`;

    // 읽는 중: 책마다 고르는 버튼 하나와 [완독] [고치기]
    el.readingNote.textContent = reading.length
      ? "책을 누르면 지금 읽는 책으로 고르고 돌아간다. 읽은 시간은 고른 책에 쌓인다."
      : "지금 읽는 책을 등록해 두면 대화창에 책 이름이 나오고, 책마다 읽은 시간이 따로 쌓인다.";
    el.readingList.replaceChildren(
      ...reading.map((book) => {
        const item = document.createElement("li");
        item.className = "book";
        item.dataset.id = book.id;
        const pick = document.createElement("button");
        pick.type = "button";
        pick.className = "book-pick";
        pick.setAttribute("aria-pressed", String(book.selected));
        if (book.selected) pick.append(span("tag book-now", "지금 읽는 책"));
        pick.append(span("book-title", book.title), span("book-sub", [book.author, spanText(book.ms)].filter(Boolean).join(" · ")));
        const actions = document.createElement("div");
        actions.className = "book-actions";
        actions.append(actButton("완독", "finish", book.title), actButton("고치기", "edit", book.title));
        item.append(pick, actions);
        return item;
      }),
    );
    el.btnBookNone.hidden = reading.length === 0;
    el.btnBookNone.setAttribute("aria-pressed", String(!reading.some((book) => book.selected)));
    const full = reading.length >= limit;
    el.btnBookAdd.hidden = full;
    el.readingFull.hidden = !full;
    el.readingFull.textContent = full ? `읽는 중인 책은 ${limit}권까지 등록할 수 있다. 완독하거나 지우면 자리가 난다.` : "";

    // 내 책장: 제목, 작가, 완독한 날과 읽은 시간
    el.shelfList.replaceChildren(
      ...shelf.map((book) => {
        const item = document.createElement("li");
        item.className = "shelf-book";
        item.dataset.id = book.id;
        const text = document.createElement("div");
        text.className = "shelf-text";
        text.append(span("book-title", book.title));
        if (book.author) text.append(span("book-sub", book.author));
        text.append(span("book-sub", `${book.doneAt ? `${dateText(book.doneAt)} 완독` : "완독"} · 총 ${spanText(book.ms)}`));
        if (book.rating) {
          const stars = span("shelf-stars", "★".repeat(book.rating) + "☆".repeat(5 - book.rating));
          stars.setAttribute("aria-label", `별점 ${book.rating}점`);
          stars.setAttribute("role", "img");
          text.append(stars);
        }
        if (book.note) text.append(span("shelf-review", book.note));
        item.append(text, actButton("고치기", "edit", book.title));
        return item;
      }),
    );
    el.shelfEmpty.hidden = shelf.length > 0;
    el.shelfSummary.hidden = shelf.length === 0;
    el.shelfSummary.textContent = shelf.length ? `완독한 책 ${shelf.length}권 · 모두 ${spanText(bookView.shelfMs)}` : "";
  }

  /** 등록(book 이 없을 때) 또는 고치기 칸을 엽니다. */
  function openBookForm(book, shelf = false) {
    formFor = book ? book.id : null;
    formIsShelf = Boolean(book && shelf && hasReview);
    if (hasReview) {
      el.bookFormReview.hidden = !formIsShelf;
      formStars.set(formIsShelf ? book.rating : 0);
      el.inputBookReview.value = formIsShelf ? book.note || "" : "";
    }
    askingFor = null;
    disarmDelete();
    el.bookFormTitle.textContent = book ? "책 고치기" : "책 등록";
    el.btnBookSave.textContent = book ? "저장" : "등록";
    el.inputBookTitle.value = book ? book.title : "";
    el.inputBookAuthor.value = book ? book.author : "";
    el.bookFormNote.textContent = "";
    el.btnBookDelete.hidden = !book;
    el.bookFormHint.hidden = !book;
    el.bookFormHint.textContent = book ? "지우면 이 책에 쌓인 시간도 함께 사라집니다. 누적 독서 시간과 레벨은 그대로입니다." : "";
    showBookParts();
    el.bookForm.scrollTop = 0;
    el.inputBookTitle.focus({ preventScroll: true });
  }

  function closeBookForm() {
    formFor = undefined;
    disarmDelete();
    showBookParts();
    (bookTab === "reading" ? el.tabReading : el.tabShelf).focus({ preventScroll: true });
  }

  function closeBookConfirm() {
    askingFor = null;
    showBookParts();
    el.tabReading.focus({ preventScroll: true });
  }

  if (hasBooks) {
    el.tabReading.addEventListener("click", () => {
      bookTab = "reading";
      showBookParts();
    });
    el.tabShelf.addEventListener("click", () => {
      bookTab = "shelf";
      showBookParts();
    });

    el.readingList.addEventListener("click", (event) => {
      const item = event.target.closest(".book");
      const book = item && bookView.reading.find((row) => row.id === item.dataset.id);
      if (!book) return;
      const act = event.target.closest("[data-act]")?.dataset.act;
      if (act === "edit") {
        openBookForm(book);
      } else if (act === "finish") {
        // 실수로 눌렀을 때를 대비해 한 번 더 묻습니다. 처음에는 [아직이다]에 초점을 둡니다.
        askingFor = book.id;
        if (hasReview) {
          confirmStars.set(0);
          el.inputConfirmReview.value = "";
        }
        el.bookConfirmText.textContent = book.ask;
        el.bookConfirmSub.textContent = `완독하면 내 책장으로 옮겨진다. 지금까지 ${spanText(book.ms)} 읽었다.`;
        showBookParts();
        el.btnConfirmNo.focus({ preventScroll: true });
      } else if (event.target.closest(".book-pick") && bookActs.onSelect) {
        bookActs.onSelect(book.id);
      }
    });
    el.btnBookNone.addEventListener("click", () => bookActs.onSelect && bookActs.onSelect(null));
    el.btnBookAdd.addEventListener("click", () => openBookForm(null));

    el.shelfList.addEventListener("click", (event) => {
      const item = event.target.closest(".shelf-book");
      const book = item && bookView.shelf.find((row) => row.id === item.dataset.id);
      if (book && event.target.closest('[data-act="edit"]')) openBookForm(book, true);
    });

    // 제목 칸에서 줄바꿈 키를 누르면 작가 칸으로 넘어가고, 작가 칸에서 누르면 저장합니다.
    el.inputBookTitle.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.isComposing) return;
      event.preventDefault();
      el.inputBookAuthor.focus({ preventScroll: true });
    });
    el.bookForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (formFor === undefined || !bookActs.onSave) return;
      const fields = { title: el.inputBookTitle.value, author: el.inputBookAuthor.value };
      if (formIsShelf) Object.assign(fields, { rating: formStars.get(), note: el.inputBookReview.value });
      const result = bookActs.onSave(formFor, fields);
      if (result && result.ok) {
        closeBookForm();
        return;
      }
      const reason = result && result.reason;
      el.bookFormNote.textContent =
        reason === "full" ? `읽는 중인 책은 ${bookView.limit}권까지 등록할 수 있습니다.` : reason === "missing" ? "이 책을 찾지 못했습니다." : "제목을 적어 주세요.";
      el.inputBookTitle.focus({ preventScroll: true });
    });
    el.btnBookCancel.addEventListener("click", closeBookForm);
    el.btnBookDelete.addEventListener("click", () => {
      if (formFor == null) return;
      if (!deleteArmed) {
        el.btnBookDelete.textContent = "한 번 더 누르면 지워집니다";
        deleteArmed = setTimeout(disarmDelete, 4000);
        return;
      }
      const id = formFor;
      closeBookForm();
      if (bookActs.onRemove) bookActs.onRemove(id);
    });

    el.btnConfirmNo.addEventListener("click", closeBookConfirm);
    el.btnConfirmYes.addEventListener("click", () => {
      const id = askingFor;
      const extra = hasReview ? { rating: confirmStars.get(), note: el.inputConfirmReview.value } : {};
      askingFor = null;
      showBookParts();
      if (id !== null && bookActs.onFinish) bookActs.onFinish(id, extra);
    });
    el.bookConfirm.addEventListener("click", (event) => {
      if (event.target === el.bookConfirm) closeBookConfirm(); // 창 바깥의 어두운 자리를 누르면 닫습니다.
    });
  }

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
      note: $("dialog-note"),
    },

    /** @param title 이름 위에 보여 줄 칭호. 없으면 그 줄을 숨깁니다. */
    renderStatus({ name, title = "", level, into, need }) {
      el.name.textContent = name;
      if (el.title) {
        el.title.textContent = title;
        el.title.hidden = !title;
      }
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
     * @param tier  몬스터의 등급. 드문 등급이면 꼬리표 옆에 등급 이름을 붙입니다.
     */
    showEncounter(monster, level = null, tag = null, tier = null) {
      fillTier(el.encounterTier, tier, Boolean(tier));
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

    /** @param traits 등급과 나타나는 때(js/traits.js 의 createTraits). 없으면 등급 표시 없이 엽니다. */
    openDex(monsters, dex, traits = null) {
      // 몇 번째로 만난 몬스터인지: 처음 만난 시각 순서(같으면 번호 순서)
      const met = monsters.filter((monster) => dex[monster.id] && dex[monster.id].caughtAt);
      met.sort((a, b) => dex[a.id].caughtAt - dex[b.id].caughtAt || a.id - b.id);
      dexView = { monsters, dex, traits, order: new Map(met.map((monster, i) => [monster.id, i + 1])) };
      pressed = null;
      pageAt = -1;
      el.dexGrid.replaceChildren(...monsters.map((monster) => makeTile(monster, dex[monster.id])));
      el.dexCount.textContent = `${monsters.filter((m) => dex[m.id]).length}/${monsters.length}`;
      showList();
      showSummary();
      openSheet(el.dex, el.btnDexClose);
      el.dexGrid.scrollTop = 0;
    },

    closeDex() {
      closeSheet(el.dex);
      el.dexGrid.replaceChildren();
      el.dexDetailPortrait.replaceChildren();
      if (hasPage) el.dexPagePortrait.replaceChildren();
      dexView = { monsters: [], dex: {}, traits: null, order: new Map() };
      pressed = null;
      pageAt = -1;
    },

    /** 도감의 자세히 보기에서 방향키로 앞뒤 번호를 넘깁니다. 넘겼으면 true */
    turnDexPage(step) {
      if (!hasPage || pageAt < 0 || el.dex.hidden) return false;
      const next = pageAt + step;
      if (next < 0 || next >= dexView.monsters.length) return false;
      showPage(next);
      return true;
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

    /**
     * 독서 기록 화면. view 는 records.js 의 summarize 가 만든 값입니다.
     */
    openRecords(view) {
      el.statToday.textContent = spanText(view.todayMs);
      el.statWeek.textContent = spanText(view.weekMs);
      el.statTotal.textContent = spanText(view.totalMs);
      el.statDays.textContent = `${view.daysRead}일`;

      // 최근 7일 막대. 막대 높이는 그 주에서 가장 많이 읽은 날을 기준으로 한 비율입니다.
      const top = Math.max(...view.week.map((day) => day.ms), 1);
      const say = (day) => {
        el.weekCaption.textContent = `${day.label} ${spanText(day.ms)}`;
      };
      const columns = view.week.map((day) => {
        const column = document.createElement("button");
        column.type = "button";
        column.className = day.isToday ? "bar-col today" : "bar-col";
        column.setAttribute("aria-pressed", String(day.isToday));
        column.setAttribute("aria-label", `${day.label} ${spanText(day.ms)}`);

        const value = document.createElement("span");
        value.className = "bar-value";
        value.textContent = day.ms >= 60000 ? `${Math.floor(day.ms / 60000)}분` : ""; // 다른 칸의 시간 표시처럼 분 아래는 버립니다.

        const bar = document.createElement("span");
        bar.className = "bar";
        const height = day.ms > 0 ? Math.max(4, Math.round((day.ms / top) * 24) * 4) : 0;
        bar.style.height = `${height}px`;

        const name = document.createElement("span");
        name.className = "bar-day";
        name.textContent = day.weekday;

        column.append(value, bar, name);
        column.addEventListener("click", () => {
          for (const other of el.weekChart.children) other.setAttribute("aria-pressed", "false");
          column.setAttribute("aria-pressed", "true");
          say(day);
        });
        return column;
      });
      el.weekChart.replaceChildren(...columns);
      say(view.week[view.week.length - 1]);

      // 날짜별 기록: 달마다 묶고, 날짜마다 그날 읽은 시간과 한 번 한 번의 시작·종료 시각을 적습니다.
      const pair = (className, left, right) => {
        const row = document.createElement("div");
        row.className = className;
        const a = document.createElement("span");
        a.textContent = left;
        const b = document.createElement("span");
        b.textContent = right;
        row.append(a, b);
        return row;
      };
      const sessionText = (session) => {
        if (session.live) return `${session.from}부터 진행 중`;
        if (session.from && session.to) return `${session.from}~${session.to}`;
        return session.from ? `${session.from} 시작` : `${session.to} 종료`;
      };
      const months = view.months.map((month) => {
        const group = document.createElement("li");
        group.className = "month";
        group.append(pair("month-head", month.label, `${month.days.length}일 동안 ${spanText(month.ms)}`));

        const days = document.createElement("ol");
        days.className = "month-days";
        for (const day of month.days) {
          const item = document.createElement("li");
          item.className = "day";
          item.append(pair("day-head", day.label, spanText(day.ms)));
          for (const session of day.sessions) item.append(pair("day-session", sessionText(session), spanText(session.ms)));
          days.append(item);
        }
        group.append(days);
        return group;
      });
      el.recordsList.replaceChildren(...months);
      el.recordsEmpty.hidden = months.length > 0;
      openSheet(el.records, el.btnRecordsClose);
      el.recordsBody.scrollTop = 0; // 열 때마다 맨 위(요약)부터 보여 줍니다.
    },

    closeRecords() {
      closeSheet(el.records);
      el.recordsList.replaceChildren();
      el.weekChart.replaceChildren();
    },

    /** 책 기록을 바꾸는 함수를 받아 둡니다: { onSelect(id 또는 null), onSave(id 또는 null, { title, author }), onRemove(id), onFinish(id) } */
    onBooks(acts) {
      bookActs = acts || {};
    },

    /**
     * 책 화면을 엽니다. view 는 main.js 가 만든 값입니다.
     * { limit, reading: [{ id, title, author, ms, selected, ask }], shelf: [{ id, title, author, ms, doneAt, rating, note }], shelfMs }
     *   ask 는 완독 확인 창에 띄울 물음, shelf 는 최근에 완독한 책부터입니다.
     */
    openBooks(view) {
      if (!hasBooks) return;
      bookView = view;
      bookTab = "reading";
      formFor = undefined;
      askingFor = null;
      disarmDelete();
      fillBooks();
      showBookParts();
      openSheet(el.books, el.btnBooksClose);
      el.booksReading.scrollTop = 0;
      el.booksShelf.scrollTop = 0;
    },

    /** 열려 있는 책 화면의 내용을 새로 채웁니다. */
    renderBooks(view) {
      if (!hasBooks) return;
      bookView = view;
      if (!el.books.hidden) fillBooks();
    },

    closeBooks() {
      if (!hasBooks || el.books.hidden) return;
      formFor = undefined;
      askingFor = null;
      disarmDelete();
      showBookParts();
      closeSheet(el.books);
      el.readingList.replaceChildren();
      el.shelfList.replaceChildren();
    },

    openSettings({ name, speed }) {
      el.inputName.value = name;
      el.selectSpeed.value = String(speed);
      openSheet(el.settings, el.btnSettingsClose);
    },

    /**
     * [설정]의 칭호 칸.
     * @param rows    [{ id, name, how, earnedAt }] 칭호 전체. earnedAt 이 없으면 아직 얻지 못한 칭호
     * @param current 골라 둔 칭호 id. 자동이면 빈 값
     */
    renderTitles({ rows, current }) {
      if (!el.titleSection) return;
      el.titleSection.hidden = rows.length === 0;
      const earned = rows.filter((row) => row.earnedAt);
      el.selectTitle.replaceChildren(new Option("자동 (최근에 얻은 칭호)", ""), ...earned.map((row) => new Option(row.name, row.id)));
      el.selectTitle.value = earned.some((row) => row.id === current) ? current : "";
      el.titleCount.textContent = `칭호 목록 ${earned.length}/${rows.length}`;
      el.titleList.replaceChildren(
        ...rows.map((row) => {
          const item = document.createElement("li");
          item.className = row.earnedAt ? "earned" : "";
          const name = document.createElement("span");
          name.className = "title-name";
          name.textContent = row.name;
          const how = document.createElement("span");
          how.className = "title-how";
          how.textContent = row.earnedAt ? `${row.how}, 얻은 날 ${dateText(row.earnedAt)}` : row.how;
          const mark = document.createElement("span");
          mark.className = "title-mark";
          mark.textContent = row.earnedAt ? "얻음" : "";
          item.append(name, mark, how);
          return item;
        }),
      );
    },

    /** [설정]의 효과음 켬/끔 버튼 */
    renderSound(on) {
      if (!el.soundChoice) return;
      for (const chip of el.soundChoice.children) chip.setAttribute("aria-pressed", String((chip.dataset.value === "on") === on));
    },

    closeSettings() {
      closeSheet(el.settings);
    },

    /** 열려 있는 창(도감, 기록, 책, 설정)이 있으면 닫고 true 를 돌려줍니다. */
    closeAnySheet() {
      if (!el.dex.hidden) {
        // 자세히 보기 중이면 먼저 목록으로 돌아갑니다.
        if (pageAt >= 0) showList();
        else this.closeDex();
        return true;
      }
      if (el.records && !el.records.hidden) {
        this.closeRecords();
        return true;
      }
      if (hasBooks && !el.books.hidden) {
        // 확인 창이나 등록·고치기 칸이 떠 있으면 그것부터 닫습니다.
        if (askingFor !== null) closeBookConfirm();
        else if (formFor !== undefined) closeBookForm();
        else this.closeBooks();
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
