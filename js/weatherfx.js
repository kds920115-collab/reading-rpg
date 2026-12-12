// 창밖 날씨를 점 단위로 그립니다. 장면과 같은 128×128 캔버스를 하늘 그림 바로 위, 도서관 그림 바로 아래에 둡니다.
// 도서관 그림에서 비어 있는 곳은 창문뿐이라, 여기 그린 것은 창문으로만 보입니다(방 안, 캐릭터, 책 더미에는 겹치지 않습니다).
//
//   clear   그리지 않음. 밤이면 별 몇 개가 천천히 반짝임
//   cloudy  창밖을 조금 가라앉히고 구름이 천천히 흐름
//   rain    창밖을 어둡게 하고 빗줄기가 비스듬히 내림
//   snow    눈송이가 좌우로 살짝 흔들리며 천천히 내림
//   storm   rain 에 더해 8~15초에 한 번 창밖만 번쩍임
//
// 모든 점은 정수 좌표의 사각형으로만 그리고, 캔버스는 CSS 에서 image-rendering: pixelated 로 키웁니다.
// 움직임은 초당 12장까지만 그리고(구름은 6장, 별은 4장), 화면이 가려져 있거나 맑은 낮에는 그리지 않습니다.

const FPS = 12;
const STEP = 1000 / FPS;

// 구름 모양(# 은 밝은 점, + 는 그늘진 아래쪽 점)
const CLOUDS = [
  ["...###.....", "..#####.##.", ".##########", "###########", ".+++++++++."],
  ["..##....", ".####.#.", "########", ".++++++."],
  [".###..", "######", ".++++."],
];

const PALETTE = {
  day: { cloud: "#eef2f6", shade: "#c6cfd9", stormCloud: "#8d97a6", stormShade: "#6f7987", rain: "rgba(206, 222, 240, 0.7)", snow: "#ffffff" },
  dusk: { cloud: "#f3dfd6", shade: "#c9aeb0", stormCloud: "#7e7584", stormShade: "#655d6c", rain: "rgba(220, 210, 225, 0.65)", snow: "#fff6f0" },
  night: { cloud: "#6a7390", shade: "#4f5774", stormCloud: "#3c4258", stormShade: "#2e3346", rain: "rgba(150, 170, 205, 0.6)", snow: "#e8eef8" },
};

// 창밖을 가라앉히는 막의 색과 짙기(시간대에 따라 덜하거나 더함)
const VEIL = {
  cloudy: { color: "96, 106, 122", alpha: { day: 0.26, dusk: 0.24, night: 0.18 } },
  rain: { color: "38, 48, 68", alpha: { day: 0.42, dusk: 0.4, night: 0.3 } },
  storm: { color: "28, 32, 50", alpha: { day: 0.5, dusk: 0.48, night: 0.36 } },
  snow: { color: "196, 204, 218", alpha: { day: 0.2, dusk: 0.18, night: 0.1 } },
};

/** 0 이상 1 미만의 난수를 정해진 씨앗으로 만드는 함수(같은 날씨면 같은 자리에서 시작하게) */
function seeded(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** 그림에서 비어 있는(투명한) 곳을 감싸는 사각형. 읽지 못하면 null */
export function openArea(img) {
  try {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return null;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] < 128) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    // 도서관 그림이 장면보다 작게 그려졌을 수 있으니 장면의 점 좌표로 맞춥니다.
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, scaleW: w, scaleH: h };
  } catch {
    return null;
  }
}

/**
 * @param canvas 그릴 캔버스(크기는 장면 그림과 같게 맞춥니다)
 * @param size   { width, height } 장면 그림의 점 수
 */
export function createWeatherLayer(canvas, size) {
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  let weather = "clear";
  let slot = "day";
  let area = { x: 0, y: 0, w: size.width, h: size.height }; // 창문 자리(모르면 장면 전체)
  let parts = []; // 지금 날씨의 입자
  let clouds = [];
  let stars = [];
  let flash = { next: 0, at: -1 };
  let painted = ""; // 움직임이 없는 그림을 이미 그렸으면 그 열쇠
  let rng = seeded(1);

  const tone = () => PALETTE[slot] || PALETTE.day;
  const pick = (lo, hi) => lo + (hi - lo) * rng();

  function setup(now) {
    rng = seeded(`${weather}|${area.x},${area.y}`.split("").reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    const { w, h } = area;
    parts = [];
    clouds = [];
    stars = [];
    if (weather === "rain" || weather === "storm") {
      const count = Math.round((w * h) / (weather === "storm" ? 34 : 44));
      for (let i = 0; i < count; i++) parts.push({ x: pick(0, w + h / 2), y: pick(-h, h), v: pick(2.4, 3.2), len: rng() < 0.3 ? 4 : 3 });
    }
    if (weather === "snow") {
      const count = Math.round((w * h) / 46);
      for (let i = 0; i < count; i++) parts.push({ x: pick(0, w), y: pick(-4, h), v: pick(0.25, 0.45), phase: pick(0, Math.PI * 2), sway: pick(0.6, 1.2), big: rng() < 0.18 });
    }
    if (weather === "cloudy" || weather === "rain" || weather === "storm" || weather === "snow") {
      const n = weather === "cloudy" ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const shape = CLOUDS[i % CLOUDS.length];
        clouds.push({ shape, x: pick(-shape[0].length, w), y: Math.round(pick(0, Math.max(1, h * (weather === "cloudy" ? 0.55 : 0.25)))), v: pick(0.05, 0.11) });
      }
    }
    if (weather === "clear" && slot === "night") {
      for (let i = 0; i < 6; i++) stars.push({ x: Math.floor(pick(1, w - 1)), y: Math.floor(pick(1, h * 0.6)), period: pick(2200, 4200), phase: pick(0, 4200) });
    }
    flash = { next: now + pick(8000, 15000), at: -1 };
  }

  /** 지금 날씨가 움직이는지(다시 그릴 필요가 있는지) */
  const moving = () => weather !== "clear" || slot === "night";

  function drawCloud(cloud, dark) {
    const t = tone();
    const light = dark ? t.stormCloud : t.cloud;
    const shade = dark ? t.stormShade : t.shade;
    const ox = area.x + Math.round(cloud.x);
    const oy = area.y + cloud.y;
    cloud.shape.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = row[x];
        if (c === ".") continue;
        const px = ox + x;
        const py = oy + y;
        if (px < area.x || px >= area.x + area.w || py < area.y || py >= area.y + area.h) continue; // 창문 밖은 그리지 않습니다.
        ctx.fillStyle = c === "#" ? light : shade;
        ctx.fillRect(px, py, 1, 1);
      }
    });
  }

  /** now(ms)의 모습을 그립니다. dt 는 지난번 그린 뒤로 흐른 장 수(1 이면 한 장). */
  function draw(now, dt) {
    const { x: ax, y: ay, w, h } = area;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const veil = VEIL[weather];
    if (veil) {
      ctx.fillStyle = `rgba(${veil.color}, ${veil.alpha[slot] ?? veil.alpha.day})`;
      ctx.fillRect(ax, ay, w, h);
    }
    const dark = weather === "rain" || weather === "storm";
    for (const cloud of clouds) {
      cloud.x += cloud.v * dt;
      if (cloud.x > w) cloud.x = -cloud.shape[0].length;
      drawCloud(cloud, dark);
    }
    if (weather === "rain" || weather === "storm") {
      ctx.fillStyle = tone().rain;
      for (const p of parts) {
        p.y += p.v * dt;
        p.x -= (p.v / 2) * dt;
        if (p.y > h || p.x < -2) {
          p.y = pick(-6, 0);
          p.x = pick(0, w + h / 2);
        }
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        // 빗줄기: 두 점마다 한 칸씩 왼쪽으로 비스듬히
        for (let i = 0; i < p.len; i++) {
          const yy = py + i;
          const xx = px - Math.floor((i + 1) / 2);
          if (yy >= 0 && yy < h && xx >= 0 && xx < w) ctx.fillRect(ax + xx, ay + yy, 1, 1);
        }
      }
    }
    if (weather === "snow") {
      ctx.fillStyle = tone().snow;
      for (const p of parts) {
        p.y += p.v * dt;
        if (p.y > h) {
          p.y = pick(-3, 0);
          p.x = pick(0, w);
        }
        const xx = Math.round(p.x + Math.sin(now / 900 + p.phase) * p.sway);
        const yy = Math.floor(p.y);
        const s = p.big ? 2 : 1;
        if (yy >= 0 && yy + s <= h && xx >= 0 && xx + s <= w) ctx.fillRect(ax + xx, ay + yy, s, s);
      }
    }
    if (stars.length) {
      for (const star of stars) {
        const k = 0.5 + 0.5 * Math.sin(((now + star.phase) / star.period) * Math.PI * 2);
        ctx.fillStyle = `rgba(255, 248, 210, ${(0.25 + 0.6 * k).toFixed(2)})`;
        ctx.fillRect(ax + star.x, ay + star.y, 1, 1);
      }
    }
    if (weather === "storm") {
      // 번개: 한 번 크게, 잠깐 쉬고, 한 번 작게 번쩍입니다(모두 0.3초 안).
      if (flash.at < 0 && now >= flash.next) flash.at = now;
      if (flash.at >= 0) {
        const t = now - flash.at;
        const glow = t < 90 ? 0.55 : t < 160 ? 0 : t < 260 ? 0.3 : -1;
        if (glow < 0) {
          flash = { next: now + pick(8000, 15000), at: -1 };
        } else if (glow > 0) {
          ctx.fillStyle = `rgba(236, 240, 255, ${glow})`;
          ctx.fillRect(ax, ay, w, h);
        }
      }
    }
  }

  let last = 0;
  return {
    canvas,
    /** 날씨, 시간대, 창문 자리를 맞춥니다. 바뀐 것이 있으면 처음부터 다시 그립니다. */
    set({ weather: nextWeather = weather, slot: nextSlot = slot, area: nextArea } = {}, now = performance.now()) {
      const a = nextArea || area;
      const changed = nextWeather !== weather || nextSlot !== slot || a.x !== area.x || a.y !== area.y || a.w !== area.w || a.h !== area.h;
      weather = nextWeather;
      slot = nextSlot;
      area = { x: a.x, y: a.y, w: a.w, h: a.h };
      if (changed) {
        setup(now);
        painted = "";
        last = 0;
      }
      canvas.dataset.weather = weather;
    },
    moving,
    /** 다음 장을 그립니다. calm 이면 움직임 없이 한 장만 그려 둡니다. */
    frame(now, calm = false) {
      if (calm || !moving()) {
        const key = `${weather}|${slot}|${area.x},${area.y},${area.w},${area.h}`;
        if (painted === key) return;
        painted = key;
        if (!calm && weather === "clear") {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          return;
        }
        draw(now, 0);
        return;
      }
      painted = "";
      // 구름과 별은 거의 움직이지 않으므로 덜 자주 그립니다(구름 초당 6장, 별 초당 4장).
      const gap = weather === "clear" ? 250 : weather === "cloudy" ? STEP * 2 : STEP;
      if (last && now - last < gap - 4) return;
      const dt = last ? Math.min(6, (now - last) / STEP) : 1;
      last = now;
      draw(now, dt);
    },
  };
}

/**
 * 여러 날씨 겹을 한 박자로 돌립니다(초당 12장). shown() 이 거짓인 겹은 건너뛰고, 모두 쉬면 멈춥니다.
 * @param entries [{ layer, shown: () => boolean }]
 */
export function createWeatherClock(entries, { calm = false } = {}) {
  let handle = 0;
  const raf = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (fn) => setTimeout(() => fn(performance.now()), STEP);
  const caf = typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : clearTimeout;
  const tick = (now) => {
    handle = 0;
    let any = false;
    for (const { layer, shown } of entries) {
      if (!shown()) continue;
      layer.frame(now, calm);
      if (!calm && layer.moving()) any = true;
    }
    if (any) handle = raf(tick);
  };
  return {
    /** 날씨나 화면이 바뀌었을 때 부릅니다. 돌고 있지 않으면 다시 돌립니다. */
    wake() {
      if (handle) return;
      handle = raf(tick);
    },
    stop() {
      if (handle) caf(handle);
      handle = 0;
    },
  };
}
