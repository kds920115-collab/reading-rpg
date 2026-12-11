// 가운데 장면. 같은 크기의 그림 여러 장을 겹쳐서 한 장면을 만듭니다.
//
//   sky      창밖 하늘          시간대에 따라 바뀜
//   library  도서관 배경        시간대에 따라 바뀜(기본은 한 장을 같이 씀)
//   props    소품(쌓인 책)      레벨 구간에 따라 바뀜
//   char     캐릭터             독서 중에는 두 그림을 번갈아, 그 밖에는 쉬는 그림. 레벨 구간에 character 가 있으면 그 그림
//   tint     색감               시간대의 색을 도서관·소품·캐릭터에 곱함(하늘은 빼고)
//   glow     빛                 시간대에 따라 얹는 그림(밤의 독서등 불빛)
//
// 어떤 파일을 쓸지는 data/config.js 의 scene 에 있습니다.

const LAYERS = ["sky", "library", "props", "char-rest", "char-a", "char-b", "tint", "glow"];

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

/** 구간의 캐릭터 그림. 구간에 character 가 없거나 잘못 적혔으면 기본 캐릭터를 씁니다. */
export function tierCharacter(cfg, tier) {
  const own = cfg.tiers[tier]?.character;
  const usable = own && typeof own.rest === "string" && Array.isArray(own.read) && own.read.length && own.read.every((p) => typeof p === "string");
  const pick = usable ? own : cfg.character;
  const [readA, readB] = pick.read;
  return { rest: pick.rest, readA, readB: readB ?? readA };
}

/**
 * root 안에 장면의 겹을 만들고, 장면을 바꾸는 update 를 돌려줍니다.
 * @param cfg  CONFIG.scene
 * @param zoom 주면 그 배율로 고정합니다. 없으면 root 크기에 맞춰 정수배로 정합니다.
 */
export function createScene(root, cfg, { zoom = null } = {}) {
  const layer = {};
  const made = LAYERS.map((name) => {
    const el = document.createElement("div");
    el.className = `layer layer-${name}`;
    el.setAttribute("aria-hidden", "true");
    layer[name] = el;
    return el;
  });
  root.prepend(...made); // 꼬리표나 등장 카드처럼 이미 있는 요소는 그림 위에 남습니다.
  root.classList.add("stage");
  root.style.setProperty("--canvas-w", String(cfg.canvas.width));
  root.style.setProperty("--canvas-h", String(cfg.canvas.height));
  root.style.setProperty("--read-cycle", `${cfg.character.cycleSec}s`);

  // 그림이 화면을 덮을 때까지 정수배로만 키웁니다. 정수배여야 점이 고르게 보입니다.
  const fit = () => {
    const need = Math.max(root.clientWidth / cfg.canvas.width, root.clientHeight / cfg.canvas.height);
    const value = zoom ?? Math.max(cfg.minZoom, Math.ceil(need || 0));
    root.style.setProperty("--zoom", String(value));
  };
  fit();
  if (!zoom && typeof ResizeObserver === "function") new ResizeObserver(fit).observe(root);

  let shown = "";
  return {
    /** @param slot 시간대 id("day" 등)  @param tier 레벨 구간 순번(0부터) */
    update({ slot, tier }) {
      const key = `${slot}|${tier}`;
      if (key === shown) return;
      shown = key;
      const library = cfg.library[slot];
      layer.sky.style.backgroundImage = cssUrl(cfg.sky[slot]);
      layer.library.style.backgroundImage = cssUrl(library);
      layer.props.style.backgroundImage = cssUrl(cfg.tiers[tier]?.props);
      const character = tierCharacter(cfg, tier);
      layer["char-rest"].style.backgroundImage = cssUrl(character.rest);
      layer["char-a"].style.backgroundImage = cssUrl(character.readA);
      layer["char-b"].style.backgroundImage = cssUrl(character.readB);
      layer.glow.style.backgroundImage = cssUrl(cfg.glow[slot]);
      // 색감은 도서관 그림이 칠해진 자리에만 입혀서, 창밖 하늘은 물들지 않게 합니다.
      layer.tint.style.backgroundColor = cfg.tint[slot] || "transparent";
      layer.tint.style.setProperty("-webkit-mask-image", cssUrl(library));
      layer.tint.style.setProperty("mask-image", cssUrl(library));
      root.dataset.slot = slot;
      root.dataset.tier = String(tier + 1);
    },
  };
}
