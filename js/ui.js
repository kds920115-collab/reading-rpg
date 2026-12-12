// 화면 그리기. 계산은 하지 않고, 받은 값을 요소에 채워 넣기만 합니다.

import { clockText, dateText, durationText, no3, remainText, spanText } from "./format.js";
import { CATEGORIES, iconFor, shelfCounts } from "./library.js";

const $ = (id) => document.getElementById(id);

/** 서고의 책 그림. unknown 이면 그 갈래의 일반 책을 어두운 실루엣으로 깔고 물음표를 얹습니다. */
export function bookIcon(work, { unknown = false } = {}) {
  const box = document.createElement("div");
  box.className = unknown ? "book-icon unknown" : "book-icon";
  const img = new Image();
  img.alt = "";
  img.decoding = "async";
  img.draggable = false;
  img.addEventListener("error", () => img.remove());
  img.src = unknown ? iconFor(work.category) : work.icon;
  box.append(img);
  if (unknown) {
    const mark = document.createElement("span");
    mark.className = "book-q";
    mark.textContent = "?";
    box.append(mark);
  }
  return box;
}

/** 등급 꼬리표를 채웁니다. always 가 아니면 일반 등급은 숨깁니다. */
function fillRarity(tag, work, always = false) {
  if (!tag) return;
  const show = Boolean(work && (always || work.rarity !== "common"));
  tag.hidden = !show;
  tag.textContent = show ? work.rarityLabel : "";
  if (show) tag.dataset.rarity = work.rarity;
  else delete tag.dataset.rarity;
}

// 창밖 날씨 꼬리표의 7×7 점 그림. 글자마다 색이 하나씩입니다.
const ICON_COLORS = { y: "#e8a020", m: "#d8b848", c: "#8a96a8", d: "#5c6678", b: "#3878d0", s: "#4aa0e0", l: "#f0c020" };
const ICONS = {
  clear: ["...y...", ".y...y.", "..yyy..", "y.yyy.y", "..yyy..", ".y...y.", "...y..."],
  moon: ["..mmm..", ".mm....", "mm.....", "mm.....", "mm.....", ".mm....", "..mmm.."],
  cloudy: [".......", "..cc...", ".cccc..", ".ccccc.", "ccccccc", ".......", "......."],
  rain: ["..dd...", ".dddd..", "ddddddd", ".......", ".b..b..", "b..b..b", "......."],
  snow: ["...s...", ".s.s.s.", "..sss..", "sss.sss", "..sss..", ".s.s.s.", "...s..."],
  storm: ["..dd...", ".dddd..", "ddddddd", "...l...", "..ll...", "...l...", "..l...."],
};

/** 점 그림을 SVG 로(흐려지지 않게 crispEdges) */
export function pixelIcon(name) {
  const rows = ICONS[name] || ICONS.clear;
  let rects = "";
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = ICON_COLORS[row[x]];
      if (color) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${color}"/>`;
    }
  });
  return `<svg viewBox="0 0 7 7" width="14" height="14" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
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
    weatherBadge: $("weather-badge"),
    weatherBadgeText: $("weather-badge-text"),
    weatherChoice: $("weather-choice"),
    weatherNote: $("weather-note"),
    btnWeatherRefresh: $("btn-weather-refresh"),
    stage: $("stage"),
    scenePreview: $("scene-preview"),
    testSlot: $("test-slot"),
    testTier: $("test-tier"),
    testMotion: $("test-motion"),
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
    dexTabs: $("dex-tabs"),
    dexSummary: $("dex-summary"),
    dexCard: $("dex-card"),
    dexCardIcon: $("dex-card-icon"),
    dexCardNo: $("dex-card-no"),
    dexCardTitle: $("dex-card-title"),
    dexCardAuthor: $("dex-card-author"),
    dexCardGenre: $("dex-card-genre"),
    dexCardMeta: $("dex-card-meta"),
    dexCardRarity: $("dex-card-rarity"),
    dexCardCount: $("dex-card-count"),
    dexCardDesc: $("dex-card-desc"),
    dexCardFound: $("dex-card-found"),
    btnDexPrev: $("btn-dex-prev"),
    btnDexBack: $("btn-dex-back"),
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

  // ── 문학 서고 ─────────────────────────────────────────────
  // 갈래(한국문학, 세계문학) 탭마다 번호 순서의 격자를 보여 주고, 칸을 누르면 작품 카드를 띄웁니다.
  let dexView = { works: [], dex: {} };
  let dexTab = CATEGORIES[0].id;
  let shown = []; // 지금 탭의 작품들
  let cardAt = -1; // 카드로 보고 있는 작품의 순번(shown 안에서). 카드가 닫혀 있으면 -1
  let pressed = null;
  const tabButtons = () => [...el.dexTabs.querySelectorAll("[data-category]")];

  /** 탭의 글자와 전체 수집률, 지금 탭의 등급별 현황 */
  function fillDexCounts() {
    const { works, dex } = dexView;
    const all = shelfCounts(works, dex);
    el.dexCount.textContent = `${all.owned}/${all.total}`;
    for (const button of tabButtons()) {
      const category = CATEGORIES.find((c) => c.id === button.dataset.category);
      const part = all.byCategory[category.id];
      const count = document.createElement("span");
      count.className = "small";
      count.textContent = `${part.owned}/${part.total}`;
      button.replaceChildren(category.label, count);
      button.setAttribute("aria-selected", String(category.id === dexTab));
    }
    const here = shelfCounts(shown, dex);
    el.dexSummary.textContent = shown.length
      ? `일반 ${here.byRarity.common.owned}/${here.byRarity.common.total} · 희귀 ${here.byRarity.rare.owned}/${here.byRarity.rare.total} · 전설 ${here.byRarity.legend.owned}/${here.byRarity.legend.total}`
      : "작품 목록이 비어 있다.";
  }

  function makeTile(work, entry) {
    const item = document.createElement("li");
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = entry ? "tile owned" : "tile";
    tile.dataset.id = String(work.id);
    tile.setAttribute("aria-pressed", "false");

    const no = document.createElement("span");
    no.className = "tile-no";
    no.textContent = `#${no3(work.number)}`;
    const title = document.createElement("span");
    title.className = "tile-title";
    title.textContent = entry ? work.title : "???";
    tile.append(bookIcon(work, { unknown: !entry }), no, title);
    if (entry && entry.count >= 2) {
      const badge = document.createElement("span");
      badge.className = "tile-count";
      badge.textContent = `×${entry.count}`;
      tile.append(badge);
    }
    tile.setAttribute("aria-label", entry ? `${work.number}번 ${work.title}, ${work.rarityLabel}, ${entry.count}권` : `${work.number}번, 아직 발견하지 못함`);
    item.append(tile);
    return item;
  }

  function showDexTab(category) {
    dexTab = category;
    shown = dexView.works.filter((work) => work.category === category);
    pressed = null;
    el.dexGrid.replaceChildren(...shown.map((work) => makeTile(work, dexView.dex[work.id])));
    el.dexGrid.scrollTop = 0;
    fillDexCounts();
  }

  /** 작품 카드를 띄웁니다. */
  function showCard(index) {
    const work = shown[index];
    if (!work) return;
    cardAt = index;
    const entry = dexView.dex[work.id];
    const category = CATEGORIES.find((c) => c.id === work.category);
    el.dexCardIcon.replaceChildren(bookIcon(work, { unknown: !entry }));
    el.dexCardNo.textContent = `${category.label} #${no3(work.number)}`;
    el.dexCardTitle.textContent = entry ? work.title : "???";
    el.dexCardAuthor.textContent = entry ? work.author : "";
    const tag = (node, text) => {
      node.hidden = !(entry && text);
      node.textContent = entry ? text : "";
    };
    tag(el.dexCardGenre, work.genre);
    tag(el.dexCardMeta, work.meta);
    fillRarity(el.dexCardRarity, entry ? work : null, true);
    el.dexCardCount.textContent = entry ? `보유 ${entry.count}권` : "아직 발견하지 못했다.";
    el.dexCardDesc.hidden = !(entry && work.desc);
    el.dexCardDesc.textContent = entry ? work.desc : "";
    const found = entry && entry.foundAt ? `처음 발견한 날 ${dateText(entry.foundAt)}` : "";
    el.dexCardFound.hidden = !found;
    el.dexCardFound.textContent = found;
    el.btnDexPrev.disabled = index <= 0;
    el.btnDexNext.disabled = index >= shown.length - 1;
    el.dexCard.hidden = false;
    if (document.activeElement && document.activeElement.disabled) el.btnDexBack.focus({ preventScroll: true });
  }

  /** 카드를 닫고, 보고 있던 작품의 칸을 눌린 모양으로 표시합니다. */
  function closeCard() {
    const work = shown[cardAt];
    cardAt = -1;
    el.dexCard.hidden = true;
    el.dexCardIcon.replaceChildren();
    if (pressed) pressed.setAttribute("aria-pressed", "false");
    pressed = work ? el.dexGrid.querySelector(`.tile[data-id="${work.id}"]`) : null;
    if (pressed) {
      pressed.setAttribute("aria-pressed", "true");
      pressed.scrollIntoView({ block: "nearest" });
      pressed.focus({ preventScroll: true });
    }
  }

  el.dexTabs.addEventListener("click", (event) => {
    const category = event.target.closest("[data-category]")?.dataset.category;
    if (category && category !== dexTab) showDexTab(category);
  });
  el.dexGrid.addEventListener("click", (event) => {
    const tile = event.target.closest(".tile");
    if (!tile) return;
    const index = shown.findIndex((work) => String(work.id) === tile.dataset.id);
    if (index < 0) return;
    showCard(index);
    el.btnDexBack.focus({ preventScroll: true });
  });
  el.btnDexPrev.addEventListener("click", () => showCard(cardAt - 1));
  el.btnDexNext.addEventListener("click", () => showCard(cardAt + 1));
  el.btnDexBack.addEventListener("click", closeCard);
  el.dexCard.addEventListener("click", (event) => {
    if (event.target === el.dexCard) closeCard(); // 창 바깥의 어두운 자리를 누르면 닫습니다.
  });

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
      el.totalDex.textContent = `서고 ${owned}/${all}`;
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
     * 장면에 발견한 작품의 카드를 띄웁니다.
     * @param count 주면 작품명 아래에 보유 권수를 붙입니다.
     * @param tag   "new" 새 작품 · "up" 한 권 더 · 없으면 꼬리표 없음
     */
    showEncounter(work, count = null, tag = null) {
      fillRarity(el.encounterTier, work);
      el.encounterPortrait.replaceChildren(bookIcon(work));
      el.encounterName.textContent = count && count >= 2 ? `${work.title} ×${count}` : work.title;
      el.encounterTag.hidden = !tag;
      el.encounterTag.className = tag || "";
      el.encounterTag.textContent = tag === "new" ? "새 작품" : tag === "up" ? "한 권 더" : "";
      el.encounter.hidden = false;
    },

    hideEncounter() {
      el.encounter.hidden = true;
      el.encounterPortrait.replaceChildren();
    },

    /** 서고를 엽니다. works 는 작품 목록, dex 는 서고 기록 { [id]: { count, foundAt, lastAt } } */
    openDex(works, dex) {
      dexView = { works, dex };
      cardAt = -1;
      el.dexCard.hidden = true;
      showDexTab(dexTab);
      openSheet(el.dex, el.btnDexClose);
    },

    closeDex() {
      closeSheet(el.dex);
      el.dexGrid.replaceChildren();
      el.dexCard.hidden = true;
      el.dexCardIcon.replaceChildren();
      dexView = { works: [], dex: {} };
      shown = [];
      pressed = null;
      cardAt = -1;
    },

    /** 작품 카드에서 방향키로 앞뒤 번호를 넘깁니다. 넘겼으면 true */
    turnDexPage(step) {
      if (cardAt < 0 || el.dex.hidden) return false;
      const next = cardAt + step;
      if (next < 0 || next >= shown.length) return false;
      showCard(next);
      return true;
    },

    /**
     * [설정]의 장면 미리보기 버튼을 config 값으로 만듭니다.
     * @param onPick (kind, value) — kind 는 "slot", "tier", "motion" 가운데 하나, value 가 null 이면 자동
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
      // 캐릭터 모션: 고른 것을 되풀이해서 보여 줍니다. 옛 index.html 이 남아 있는 동안에는 칸이 없으므로 건너뜁니다.
      if (el.testMotion) {
        const names = { glasses: "안경", coffee: "커피", stretch: "기지개" };
        const motions = Object.keys(sceneCfg.character.motions || {}).map((name) => ({ label: names[name] || name, value: name }));
        fill(el.testMotion, "motion", [{ label: "독서", value: "read" }, ...motions, { label: "기쁨", value: "happy" }, { label: "졸음", value: "doze" }]);
      }
    },

    /** 고른 미리보기 값을 버튼과 꼬리표에 표시합니다. null 이면 자동. */
    renderSceneTest({ slot, tier, motion = null }) {
      const mark = (group, value) => {
        const wanted = value === null ? "" : String(value);
        for (const chip of group.children) chip.setAttribute("aria-pressed", String(chip.dataset.value === wanted));
      };
      mark(el.testSlot, slot);
      mark(el.testTier, tier);
      if (el.testMotion) mark(el.testMotion, motion);
      el.sceneBadge.hidden = slot === null && tier === null && motion === null;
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

    /**
     * 창밖 날씨의 꼬리표와 [설정]의 날씨 칸. 옛 index.html 이 남아 있는 동안에는 칸이 없으므로 건너뜁니다.
     * @param text  꼬리표 글자(예: "자동·비")
     * @param icon  그림 이름(clear, moon, cloudy, rain, snow, storm)
     * @param choice 고른 것(auto, clear, ...)
     * @param note  [설정]의 안내 문장
     * @param busy  불러오는 중이면 true
     */
    renderWeather({ text, icon, choice, note, busy = false }) {
      if (el.weatherBadge) {
        el.weatherBadgeText.textContent = text;
        el.weatherBadge.setAttribute("aria-label", `창밖 날씨 ${text}`);
        const holder = el.weatherBadge.querySelector(".weather-icon");
        if (holder && holder.dataset.icon !== icon) {
          holder.dataset.icon = icon;
          holder.innerHTML = pixelIcon(icon);
        }
      }
      if (el.weatherChoice) {
        for (const chip of el.weatherChoice.children) chip.setAttribute("aria-pressed", String(chip.dataset.value === choice));
      }
      if (el.weatherNote) el.weatherNote.textContent = note;
      if (el.btnWeatherRefresh) {
        el.btnWeatherRefresh.parentElement.hidden = choice !== "auto"; // 고른 날씨면 [다시 확인] 줄을 통째로 숨깁니다.
        el.btnWeatherRefresh.disabled = busy;
      }
    },

    /** [설정]을 열고 날씨 칸이 보이게 내립니다. */
    showWeatherSettings() {
      const target = $("label-weather");
      if (target) target.scrollIntoView({ block: "start" });
    },

    /** 열려 있는 창(서고, 기록, 책, 설정)이 있으면 닫고 true 를 돌려줍니다. */
    closeAnySheet() {
      if (!el.dex.hidden) {
        // 작품 카드가 떠 있으면 그것부터 닫습니다.
        if (cardAt >= 0) closeCard();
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
