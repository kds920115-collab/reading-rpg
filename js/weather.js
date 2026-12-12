// 창밖 날씨. 지금 있는 곳의 날씨를 Open-Meteo 에서 받아 다섯 가지(맑음, 흐림, 비, 눈, 번개)로 나눕니다.
//
//   자동   위치를 받아 날씨를 불러옵니다. 불러온 날씨는 기기에 저장해 두고 정해진 시간(기본 45분) 동안 다시 부르지 않습니다.
//          위치를 받지 못하거나 인터넷이 없으면 맑음으로 보여 줍니다.
//   수동   [설정]에서 고른 날씨를 그대로 보여 줍니다. 이때는 위치도 날씨도 묻지 않습니다.
//
// 기기에 저장하는 것(localStorage 의 "<storageKey>.weather" 한 칸):
//   { choice: "auto" | "clear" | ...,           [설정]에서 고른 것
//     now:    { state, code, at },               마지막으로 불러온 날씨와 그 시각
//     place:  { lat, lon, at },                  마지막으로 받은 위치(소수점 둘째 자리까지, 약 1km 단위)
//     deniedAt }                                  위치 권한을 거절당한 시각
// 위치는 이 기기에만 남고, 날씨를 물을 때 Open-Meteo 에만 보냅니다. 기록 백업에는 고른 것(choice)만 들어갑니다.

export const WEATHER_STATES = ["clear", "cloudy", "rain", "snow", "storm"];
export const WEATHER_LABELS = { auto: "자동", clear: "맑음", cloudy: "흐림", rain: "비", snow: "눈", storm: "번개" };

/** WMO 날씨 코드를 다섯 가지로 나눕니다. 모르는 코드는 null */
export function weatherFromCode(code) {
  if (!Number.isInteger(code)) return null;
  if (code === 0 || code === 1) return "clear";
  if (code === 2 || code === 3 || code === 45 || code === 48) return "cloudy";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code === 95 || code === 96 || code === 99) return "storm";
  return null;
}

/** 고른 것으로 쓸 수 있는 값인지 */
export const isChoice = (value) => value === "auto" || WEATHER_STATES.includes(value);

/** config 의 weather 를 쓰기 좋은 모양으로. 빠졌거나 잘못 적힌 값은 기본값으로 채웁니다. */
export function cleanWeatherConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const pos = (value, fallback) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback);
  return {
    api: typeof src.api === "string" && /^https:\/\//.test(src.api) ? src.api : "https://api.open-meteo.com/v1/forecast",
    cacheMin: Math.min(180, Math.max(5, pos(src.cacheMin, 45))),
    placeHours: pos(src.placeHours, 12),
    deniedHours: pos(src.deniedHours, 12),
    timeoutSec: pos(src.timeoutSec, 10),
    fallback: WEATHER_STATES.includes(src.fallback) ? src.fallback : "clear",
  };
}

/** 저장 칸을 읽어 쓸 수 있는 값만 남깁니다. */
export function cleanSaved(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const time = (value) => (Number.isFinite(value) && value > 0 ? value : null);
  const out = { choice: isChoice(src.choice) ? src.choice : "auto", now: null, place: null, deniedAt: time(src.deniedAt) };
  const now = src.now;
  if (now && WEATHER_STATES.includes(now.state) && time(now.at)) out.now = { state: now.state, code: Number.isInteger(now.code) ? now.code : null, at: now.at };
  const place = src.place;
  if (place && Number.isFinite(place.lat) && Number.isFinite(place.lon) && Math.abs(place.lat) <= 90 && Math.abs(place.lon) <= 180 && time(place.at)) {
    out.place = { lat: place.lat, lon: place.lon, at: place.at };
  }
  return out;
}

/** at 에 저장한 것이 now 기준으로 ms 안쪽인지. 기기 시계가 거꾸로 간 경우(앞날의 기록)는 오래된 것으로 칩니다. */
const within = (at, now, ms) => Number.isFinite(at) && at <= now + 60000 && now - at < ms;

const round2 = (value) => Math.round(value * 100) / 100;

/** 날씨를 묻는 주소. 위치는 소수점 둘째 자리(약 1km)까지만 보냅니다. */
export function weatherUrl(api, lat, lon) {
  return `${api}?latitude=${round2(lat).toFixed(2)}&longitude=${round2(lon).toFixed(2)}&current=weather_code`;
}

/** 위치를 한 번 받습니다. 결과: { lat, lon } 또는 { error: "denied" | "nolocation" } */
function locate(geo, timeoutMs) {
  return new Promise((resolve) => {
    if (!geo || typeof geo.getCurrentPosition !== "function") {
      resolve({ error: "nolocation" });
      return;
    }
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(value);
    };
    // 아이폰에서 권한 창이 떠 있는 동안은 시간을 재지 않으므로, 넉넉히 기다린 뒤에는 따로 끊습니다.
    const timer = setTimeout(() => finish({ error: "nolocation" }), timeoutMs + 20000);
    try {
      geo.getCurrentPosition(
        (pos) => finish({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        (err) => finish({ error: err && err.code === 1 ? "denied" : "nolocation" }),
        { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 30 * 60000 },
      );
    } catch {
      finish({ error: "nolocation" });
    }
  });
}

/**
 * @param key      저장 칸 이름
 * @param cfg      config 의 weather
 * @param fetchFn  fetch (시험에서는 바꿔 끼웁니다)
 * @param geo      navigator.geolocation
 * @param online   () => 인터넷에 이어져 있는지
 * @param onChange (view) => 보여 줄 날씨가 바뀌었을 때
 */
export function createWeather({ key, cfg: raw, fetchFn = globalThis.fetch?.bind(globalThis), geo = globalThis.navigator?.geolocation, online = () => globalThis.navigator?.onLine !== false, clock = Date.now, onChange = () => {} }) {
  const cfg = cleanWeatherConfig(raw);
  let saved = cleanSaved(readRaw());
  let live = null; // 이번에 쓰는 자동 날씨 { state, at, source: "live" | "saved" } 또는 null
  let reason = ""; // 자동인데 맑음(기본값)으로 보여 주는 까닭: denied, nolocation, offline, failed
  let busy = null;
  let shown = "";

  function readRaw() {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  }
  function write() {
    try {
      localStorage.setItem(key, JSON.stringify(saved));
    } catch {
      /* 저장하지 못해도 이번에 받은 날씨는 화면을 닫을 때까지 씁니다. */
    }
  }

  /** 지금 보여 줄 날씨 { choice, state, mode: "auto" | "manual", source: "live" | "saved" | "default" | "manual", at, reason } */
  function view() {
    if (saved.choice !== "auto") return { choice: saved.choice, state: saved.choice, mode: "manual", source: "manual", at: null, reason: "" };
    if (live) return { choice: "auto", state: live.state, mode: "auto", source: live.source, at: live.at, reason: "" };
    return { choice: "auto", state: cfg.fallback, mode: "auto", source: "default", at: null, reason };
  }
  function announce() {
    const v = view();
    const key = `${v.choice}|${v.state}|${v.source}|${v.at}|${v.reason}`;
    if (key === shown) return;
    shown = key;
    onChange(v);
  }

  /** 저장해 둔 날씨가 아직 쓸 만하면 씁니다. */
  function useSaved(now) {
    if (saved.now && within(saved.now.at, now, cfg.cacheMin * 60000)) {
      live = { state: saved.now.state, at: saved.now.at, source: "saved" };
      reason = "";
      return true;
    }
    return false;
  }

  async function load({ force }) {
    const now = clock();
    if (!force && useSaved(now)) return;
    if (!online()) {
      if (!useSaved(now)) [live, reason] = [null, "offline"];
      return;
    }
    let place = saved.place && within(saved.place.at, now, cfg.placeHours * 3600000) ? saved.place : null;
    if (!place) {
      if (!force && saved.deniedAt && within(saved.deniedAt, now, cfg.deniedHours * 3600000)) {
        [live, reason] = [null, "denied"];
        return;
      }
      const found = await locate(geo, cfg.timeoutSec * 1000);
      if (found.error) {
        if (found.error === "denied") saved.deniedAt = clock();
        write();
        [live, reason] = [null, found.error];
        return;
      }
      place = { lat: round2(found.lat), lon: round2(found.lon), at: clock() };
      saved.place = place;
      saved.deniedAt = null;
      write();
    }
    let code = null;
    try {
      const stop = typeof AbortController === "function" ? new AbortController() : null;
      const timer = setTimeout(() => stop?.abort(), cfg.timeoutSec * 1000);
      try {
        const response = await fetchFn(weatherUrl(cfg.api, place.lat, place.lon), { signal: stop?.signal, cache: "no-store" });
        if (response.ok) code = (await response.json())?.current?.weather_code;
      } finally {
        clearTimeout(timer);
      }
    } catch {
      code = null;
    }
    const state = weatherFromCode(code);
    if (!state) {
      [live, reason] = [null, online() ? "failed" : "offline"];
      return;
    }
    saved.now = { state, code, at: clock() };
    write();
    live = { state, at: saved.now.at, source: "live" };
    reason = "";
  }

  const api = {
    get choice() {
      return saved.choice;
    },
    view,

    /**
     * 자동이면 날씨를 불러옵니다. 저장해 둔 날씨가 아직 쓸 만하면 다시 부르지 않습니다.
     * force 는 [설정]의 "다시 확인"처럼 사람이 누른 경우: 저장해 둔 것과 거절 기록을 무시하고 새로 묻습니다.
     */
    refresh({ force = false } = {}) {
      if (saved.choice !== "auto") {
        announce();
        return Promise.resolve(view());
      }
      if (!force && live && within(live.at, clock(), cfg.cacheMin * 60000)) {
        announce();
        return Promise.resolve(view());
      }
      if (busy) return busy;
      if (force) saved.place = null; // 다시 확인할 때는 위치도 새로 받습니다.
      busy = load({ force })
        .catch(() => {
          [live, reason] = [null, "failed"];
        })
        .then(() => {
          busy = null;
          announce();
          return view();
        });
      return busy;
    },

    /** [설정]에서 고른 것을 바꿉니다. 자동으로 돌아오면 날씨를 불러옵니다. */
    setChoice(choice) {
      if (!isChoice(choice)) return view();
      saved.choice = choice;
      write();
      announce();
      if (choice === "auto") api.refresh();
      return view();
    },
  };
  return api;
}
