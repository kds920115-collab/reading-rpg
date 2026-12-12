// 가운데 장면. 같은 크기의 그림 여러 장을 겹쳐서 한 장면을 만듭니다.
//
//   sky      창밖 하늘          시간대에 따라 바뀜
//   weather  창밖 날씨          구름, 비, 눈, 번개, 밤의 별빛(js/weatherfx.js). 도서관 그림 아래에 있어 창문으로만 보임
//   library  도서관 배경        시간대에 따라 바뀜(기본은 한 장을 같이 씀)
//   props    소품(쌓인 책)      레벨 구간에 따라 바뀜
//   char     캐릭터             그림 한 장마다 겹을 하나씩 두고, 지금 보여 줄 그림의 겹만 켬. 레벨 구간에 character 가 있으면 그 그림
//   tint     색감               시간대의 색을 도서관·소품·캐릭터에 곱함(하늘은 빼고)
//   glow     빛                 시간대에 따라 얹는 그림(밤의 독서등 불빛)
//   fx       머리 위 효과       졸 때 떠오르는 글자, 기뻐할 때의 말풍선
//
// 어떤 파일을 쓸지는 data/config.js 의 scene 에 있고, 캐릭터가 언제 어떤 그림을 보일지는 js/motion.js 가 정합니다.

import { createWeatherLayer, openArea } from "./weatherfx.js";

const LAYERS = ["sky", "library", "props", "tint", "glow"];

/** 지금 시각(0~23시)이 속한 시간대의 순번. 가장 이른 시간대보다 앞이면 마지막 시간대(밤)입니다. */
export function slotIndex(hour, slots) {
  let found = -1;
  let latest = 0;
  slots.forEach((slot, i) => {
    if (slot.from > slots[latest].from) latest = i;
    if (slot.from <= hour && (found < 0 || slot.from > slots[found].from)) found = i;
  });
  return found < 0 ? latest : found;
}

/** 레벨이 속한 구간의 순번(0부터). */
export function tierIndex(level, tiers) {
  let found = 0;
  tiers.forEach((tier, i) => {
    if (tier.from <= level && tier.from >= tiers[found].from) found = i;
  });
  return found;
}

const cssUrl = (path) => (path ? `url(${JSON.stringify(path)})` : "none");
const text = (value) => (typeof value === "string" && value ? value : "");
const positive = (value) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

/** 그림 파일의 이름에서 폴더와 확장자를 뺀 것. "assets/character/read_1.png" → "read_1" */
export function frameName(path) {
  return text(path).split("/").pop().replace(/\.[^.]*$/, "");
}

/** 캐릭터 한 벌을 쓰기 좋은 모양으로 고칩니다. 잘못 적힌 모션은 뺍니다. */
function characterSet(def, fallback) {
  const [readA, readB] = def.read;
  const motions = {};
  const listed = def.motions && typeof def.motions === "object" ? def.motions : {};
  for (const [name, steps] of Object.entries(listed)) {
    if (!Array.isArray(steps) || !steps.length) continue;
    const frames = steps.map((step) => (Array.isArray(step) ? { src: text(step[0]), sec: positive(step[1]) } : null));
    if (frames.every((frame) => frame && frame.src && frame.sec)) motions[name] = frames;
  }
  const head = def.head && typeof def.head === "object" ? def.head : {};
  return {
    rest: def.rest,
    read: [readA, readB ?? readA],
    readSec: positive(def.readSec) ?? positive(fallback.readSec) ?? 0.6,
    motions,
    happy: text(def.happy),
    doze: text(def.doze),
    head: { x: positive(head.x) ?? fallback.head?.x ?? 64, y: positive(head.y) ?? fallback.head?.y ?? 70 },
    zzz: text(def.zzz) || text(fallback.zzz) || "Z",
  };
}

/** 구간의 캐릭터 그림. 구간에 character 가 없거나 잘못 적혔으면 기본 캐릭터를 씁니다. */
export function tierCharacter(cfg, tier) {
  const base = cfg.character;
  const own = cfg.tiers[tier]?.character;
  const usable = own && typeof own.rest === "string" && Array.isArray(own.read) && own.read.length && own.read.every((p) => typeof p === "string");
  // 구간의 캐릭터는 제 모션 그림을 적은 것만 움직입니다(기본 캐릭터의 모션 그림을 빌려 쓰지 않습니다).
  return usable ? characterSet(own, base) : characterSet(base, {});
}

/** 캐릭터 한 벌에 들어 있는 그림 파일 모두(겹치는 것은 한 번만) */
function characterFiles(set) {
  const files = [set.rest, ...set.read, ...Object.values(set.motions).flatMap((frames) => frames.map((frame) => frame.src)), set.happy, set.doze];
  return [...new Set(files.filter(Boolean))];
}

/** 장면에 쓰이는 캐릭터 그림 모두(기본 캐릭터와 구간마다의 캐릭터). 오프라인용으로 미리 받아 둘 때 씁니다. */
export function characterImages(cfg) {
  const files = cfg.tiers.flatMap((_, tier) => characterFiles(tierCharacter(cfg, tier)));
  return [...new Set([...characterFiles(characterSet(cfg.character, {})), ...files])];
}

/**
 * root 안에 장면의 겹을 만들고, 장면을 바꾸는 update 와 캐릭터의 모습을 바꾸는 pose 를 돌려줍니다.
 * @param cfg   CONFIG.scene
 * @param zoom  주면 그 배율로 고정합니다. 없으면 root 크기에 맞춰 정수배로 정합니다.
 * @param cover () => 지금 장면의 위쪽을 가리고 있는 요소(발견 카드) 또는 null. 말풍선이 그 뒤에 숨지 않게 자리를 잡는 데 씁니다.
 */
export function createScene(root, cfg, { zoom = null, cover = null } = {}) {
  const layer = {};
  const made = LAYERS.map((name) => {
    const el = document.createElement("div");
    el.className = `layer layer-${name}`;
    el.setAttribute("aria-hidden", "true");
    layer[name] = el;
    return el;
  });

  // 머리 위 효과: 그림과 같은 크기의 틀 안에 놓아, 그림의 점 좌표로 자리를 잡습니다.
  const fx = document.createElement("div");
  fx.className = "scene-fx";
  fx.setAttribute("aria-hidden", "true");
  const zzz = document.createElement("span");
  zzz.className = "fx-zzz";
  zzz.hidden = true;
  const emote = document.createElement("span");
  emote.className = "fx-emote";
  emote.hidden = true;
  const emoteText = document.createElement("b");
  emote.append(emoteText);
  fx.append(zzz, emote);

  // 창밖 날씨: 하늘 바로 위, 도서관 그림 바로 아래
  const weatherCanvas = document.createElement("canvas");
  weatherCanvas.className = "layer-weather";
  weatherCanvas.setAttribute("aria-hidden", "true");
  const weather = createWeatherLayer(weatherCanvas, cfg.canvas);
  made.splice(1, 0, weatherCanvas);

  root.prepend(...made, fx); // 꼬리표나 발견 카드처럼 이미 있는 요소는 그림 위에 남습니다.
  root.classList.add("stage");
  root.style.setProperty("--canvas-w", String(cfg.canvas.width));
  root.style.setProperty("--canvas-h", String(cfg.canvas.height));

  // 그림이 화면을 덮을 때까지 정수배로만 키웁니다. 정수배여야 점이 고르게 보입니다.
  const fit = () => {
    const need = Math.max(root.clientWidth / cfg.canvas.width, root.clientHeight / cfg.canvas.height);
    const value = zoom ?? Math.max(cfg.minZoom, Math.ceil(need || 0));
    root.style.setProperty("--zoom", String(value));
  };
  fit();
  if (!zoom && typeof ResizeObserver === "function") new ResizeObserver(fit).observe(root);

  // 그림을 미리 읽어 둡니다. 읽지 못한 그림(없는 파일)이 든 모션은 건너뜁니다.
  const images = new Map(); // 경로 → "wait" | "ok" | "missing"
  const ready = (src) => images.get(src) === "ok";
  const preload = (src) => {
    if (images.has(src)) return;
    images.set(src, "wait");
    const img = new Image();
    img.onload = () => {
      images.set(src, "ok");
      draw(); // 졸거나 기뻐하는 중에 그 그림이 도착했으면 바로 바꿉니다.
    };
    img.onerror = () => images.set(src, "missing");
    img.src = src;
  };

  let character = null; // 지금 구간의 캐릭터 한 벌
  let frames = new Map(); // 그림 경로 → 그 그림의 겹
  let files = "";
  let pose = { kind: "rest" };
  let drawn = "";
  let happySeq = null;

  const setCharacter = (set) => {
    const list = characterFiles(set);
    character = set;
    root.style.setProperty("--head-x", String(set.head.x));
    root.style.setProperty("--head-y", String(set.head.y));
    zzz.textContent = set.zzz;
    if (list.join("\n") === files) return;
    files = list.join("\n");
    for (const el of frames.values()) el.remove();
    frames = new Map();
    for (const src of list) {
      const el = document.createElement("div");
      el.className = "layer layer-char";
      el.setAttribute("aria-hidden", "true");
      el.dataset.frame = frameName(src);
      el.style.backgroundImage = cssUrl(src);
      el.style.visibility = "hidden"; // 켜고 끄는 것을 style.css 에만 맡기지 않습니다(옛 style.css 가 남아 있어도 한 장만 보이게).
      layer.tint.before(el);
      frames.set(src, el);
      preload(src);
    }
  };

  /**
   * 말풍선을 놓을 자리. 평소에는 머리 위입니다.
   * 발견 카드가 머리 위까지 내려와 있으면 그 뒤에 숨으므로, 카드 바로 아래 얼굴 옆에 놓습니다(side). top 은 그림의 점 좌표.
   */
  function emotePlace() {
    const box = typeof cover === "function" ? cover() : null;
    if (!box) return { side: false };
    // 화면을 돌려 세로로 고정해 둔 동안에도 맞도록, 화면 좌표가 아니라 장면 안에서의 자리(offset)로 셉니다.
    if (box.offsetParent !== fx.offsetParent) return { side: false };
    const unit = fx.offsetHeight / cfg.canvas.height; // 그림의 점 하나가 화면에서 차지하는 크기
    if (!(unit > 0)) return { side: false };
    const bottom = (box.offsetTop + box.offsetHeight - fx.offsetTop) / unit; // 카드의 아래 끝(그림의 점 좌표)
    if (bottom <= character.head.y - 13) return { side: false }; // 머리 위 말풍선(꼬리와 테두리까지 13점)이 들어갈 자리가 남아 있다
    return { side: true, top: Math.max(character.head.y + 6, Math.ceil(bottom) + 4) }; // 카드의 테두리와 그림자(3점) 아래로
  }

  /** 지금 모습(pose)에 맞는 그림의 겹을 켜고, 머리 위 효과를 맞춥니다. */
  function draw() {
    if (!character) return;
    let src = character.rest;
    let doze = false;
    let happy = false;
    let mark = "";
    if (pose.kind === "read") {
      src = character.read[pose.step] ?? character.read[0];
    } else if (pose.kind === "motion") {
      const frame = character.motions[pose.name]?.[pose.step];
      if (frame && ready(frame.src)) src = frame.src;
    } else if (pose.kind === "happy") {
      happy = true;
      mark = text(pose.emote);
      // 기뻐하는 그림이 없으면 하던 모습 그대로 통통 튑니다.
      src = ready(character.happy) ? character.happy : pose.base === "read" ? character.read[0] : character.rest;
    } else if (pose.kind === "doze") {
      doze = true;
      src = ready(character.doze) ? character.doze : character.rest; // 조는 그림이 없으면 쉬는 그림으로
    }
    const key = [src, doze, happy ? pose.seq : "", mark].join("|");
    if (key === drawn) return;
    drawn = key;
    for (const [path, el] of frames) {
      el.classList.toggle("on", path === src);
      el.style.visibility = path === src ? "visible" : "hidden";
    }
    root.dataset.pose = pose.kind === "motion" ? pose.name : pose.kind;
    root.dataset.frame = frameName(src);
    root.classList.toggle("is-doze", doze);
    if (!happy) {
      root.classList.remove("is-happy");
      happySeq = null;
    } else if (pose.seq !== happySeq) {
      // 기쁜 일이 새로 생길 때마다 튀는 움직임을 처음부터 다시 보여 줍니다.
      happySeq = pose.seq;
      root.classList.remove("is-happy");
      void root.offsetWidth;
      root.classList.add("is-happy");
    }
    zzz.hidden = !doze;
    emote.hidden = !mark;
    emoteText.textContent = mark;
    if (mark) {
      const place = emotePlace();
      emote.classList.toggle("side", place.side);
      emote.style.top = place.side ? `calc(${place.top} * var(--u))` : "";
    }
  }

  // 창문 자리: 도서관 그림에서 비어 있는 곳. 그림을 바꾸면 자리도 저절로 따라갑니다.
  const windows = new Map(); // 그림 경로 → 자리 또는 null
  let windowFor = "";
  function findWindow(src) {
    windowFor = src || "";
    const full = { x: 0, y: 0, w: cfg.canvas.width, h: cfg.canvas.height };
    const apply = (found) => {
      if (windowFor !== (src || "")) return; // 그사이 다른 그림으로 바뀌었다
      if (!found) {
        weather.set({ area: full });
        return;
      }
      // 그림이 장면보다 크거나 작게 그려졌으면 장면의 점 좌표로 맞춥니다(그림은 가운데 아래에 맞춰 놓입니다).
      const kx = cfg.canvas.width / found.scaleW;
      const ky = cfg.canvas.height / found.scaleH;
      weather.set({ area: { x: Math.floor(found.x * kx), y: Math.floor(found.y * ky), w: Math.ceil(found.w * kx), h: Math.ceil(found.h * ky) } });
    };
    if (!src) return apply(null);
    if (windows.has(src)) return apply(windows.get(src));
    const img = new Image();
    img.onload = () => {
      const found = openArea(img);
      windows.set(src, found);
      apply(found);
      onWeatherChange();
    };
    img.onerror = () => {
      windows.set(src, null);
      apply(null);
    };
    img.src = src;
  }
  let onWeatherChange = () => {};

  let shown = "";
  return {
    /** 창밖 날씨 겹(js/weatherfx.js). 그리는 박자는 바깥에서 맞춥니다. */
    weather,
    /** 날씨를 바꿉니다. */
    setWeather(state) {
      weather.set({ weather: state });
      root.dataset.weather = state;
    },
    /** 창문 자리를 새로 찾았을 때 부를 함수(다시 그리게) */
    onWeather(fn) {
      onWeatherChange = fn;
    },
    /** @param slot 시간대 id("day" 등)  @param tier 레벨 구간 순번(0부터) */
    update({ slot, tier }) {
      const key = `${slot}|${tier}`;
      if (key === shown) return;
      shown = key;
      const library = cfg.library[slot];
      layer.sky.style.backgroundImage = cssUrl(cfg.sky[slot]);
      layer.library.style.backgroundImage = cssUrl(library);
      layer.props.style.backgroundImage = cssUrl(cfg.tiers[tier]?.props);
      setCharacter(tierCharacter(cfg, tier));
      layer.glow.style.backgroundImage = cssUrl(cfg.glow[slot]);
      // 색감은 도서관 그림이 칠해진 자리에만 입혀서, 창밖 하늘은 물들지 않게 합니다.
      layer.tint.style.backgroundColor = cfg.tint[slot] || "transparent";
      layer.tint.style.setProperty("-webkit-mask-image", cssUrl(library));
      layer.tint.style.setProperty("mask-image", cssUrl(library));
      root.dataset.slot = slot;
      root.dataset.tier = String(tier + 1);
      weather.set({ slot });
      findWindow(library);
      drawn = "";
      draw();
    },

    /** 캐릭터의 모습을 바꿉니다. next 는 js/motion.js 의 advance 가 돌려준 모습입니다. */
    pose(next) {
      pose = next;
      draw();
    },

    /** 지금 캐릭터로 보여 줄 수 있는 모션(그림을 모두 읽어 온 것)과 단계별 시간(초) */
    cast() {
      const motions = {};
      if (character) {
        for (const [name, steps] of Object.entries(character.motions)) {
          if (steps.every((frame) => ready(frame.src))) motions[name] = steps.map((frame) => frame.sec);
        }
      }
      return { readSec: character ? character.readSec : 0.6, motions };
    },
  };
}
