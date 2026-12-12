// 캐릭터의 움직임을 정합니다: 지금 어떤 그림을 보여 줄지, 다음에 언제 다시 물어볼지.
// 화면은 건드리지 않고 시각(ms)만 받아 계산합니다. 그리는 일은 js/scene.js 가 합니다.
//
//   읽는 중    read 두 그림을 번갈아. 가끔 안경·커피 모션, 쉬지 않고 오래 읽으면 기지개
//   일시정지   쉬는 그림 → 조금 뒤 기지개 한 번 → 더 지나면 존다
//   시작 전    쉬는 그림
//   반응       작품 발견·레벨업·완독 때 잠깐 기뻐한다(어느 상태에서든 먼저 보여 줍니다)
//
// 간격과 시간은 data/config.js 의 scene.motion, 그림과 한 장면의 길이는 scene.character 에 있습니다.

/** 기뻐할 때 머리 위 말풍선에 넣는 글자 */
export const EMOTES = { found: "!", levelup: "UP!", done: "♪" };

const LATE_MS = 3000; // 차례가 이보다 늦게 돌아왔으면 화면이 꺼져 있었던 것으로 봅니다.
const RETURN_SEC = [1.5, 4]; // 그럴 때는 화면이 다시 보이고 이만큼 뒤에 모션을 보여 줍니다.
const PREVIEW_GAP_MS = 900; // 미리보기에서 모션을 되풀이할 때 사이에 쉬는 시간

/** config 의 scene.motion 을 쓰기 좋은 모양으로 고칩니다. 빠졌거나 잘못 적힌 값은 기본값으로 채웁니다. */
export function cleanMotion(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const sec = (value, fallback) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback);
  const pair = Array.isArray(src.idleEverySec) ? src.idleEverySec : [src.idleEverySec, src.idleEverySec];
  let lo = sec(pair[0], 45);
  let hi = sec(pair[1], Math.max(lo, 90));
  if (hi < lo) [lo, hi] = [hi, lo];
  const emotes = { ...EMOTES };
  if (src.emotes && typeof src.emotes === "object") {
    for (const key of Object.keys(EMOTES)) if (typeof src.emotes[key] === "string") emotes[key] = src.emotes[key];
  }
  return {
    idleEverySec: [Math.max(1, lo), Math.max(1, hi)],
    idle: Array.isArray(src.idle) ? src.idle.filter((name) => typeof name === "string" && name) : ["glasses", "coffee"],
    pauseStretchSec: sec(src.pauseStretchSec, 5),
    dozeSec: sec(src.dozeSec, 15),
    longReadMin: sec(src.longReadMin, 20),
    happySec: sec(src.happySec, 3),
    emotes,
  };
}

/** 모션을 시작하고 elapsed(ms)가 지났을 때의 단계와, 그 단계가 끝날 때까지 남은 시간. 다 끝났으면 null */
export function stepAt(steps, elapsed) {
  let end = 0;
  for (let i = 0; i < steps.length; i++) {
    end += steps[i] * 1000;
    if (elapsed < end) return { step: i, left: end - elapsed };
  }
  return null;
}

const totalMs = (steps) => steps.reduce((sum, s) => sum + s, 0) * 1000;

/**
 * @param timing config 의 scene.motion
 * @param cast   () => { readSec, motions: { 이름: [단계별 초, ...] } } — 지금 쓸 수 있는 모션(그림을 다 읽어 온 것만)
 * @param rng    0 이상 1 미만의 난수
 * @param calm   true 면 저절로 움직이는 모션을 뺍니다(기기의 "동작 줄이기"). 상태에 따른 그림은 그대로 바뀝니다.
 */
export function createMotion({ timing, cast, rng = Math.random, calm = false }) {
  const t = cleanMotion(timing);
  const between = ([lo, hi]) => (lo + (hi - lo) * rng()) * 1000;
  const stretchMs = t.pauseStretchSec * 1000;
  const dozeMs = t.dozeSec * 1000;
  const longReadMs = t.longReadMin * 60000;
  const happyMs = t.happySec * 1000;

  let started = false;
  let status = "idle";
  let since = 0; // 지금 상태가 시작된 시각
  let readFrom = 0; // 읽는 그림 두 장을 번갈아 보여 주는 기준 시각(여기서 read 의 첫 그림부터)
  let act = null; // 진행 중인 모션 { name, at, steps }
  let nextIdleAt = Infinity; // 다음 안경·커피 모션의 시각
  let lastIdle = ""; // 지난번에 나온 안경·커피 모션
  let stretchAt = Infinity; // 쉬지 않고 읽은 시간이 다음으로 기지개 간격을 채우는 시각
  let stretchDue = false; // 기지개를 켤 차례
  let pauseStretched = false; // 이번 일시정지에서 기지개를 이미 켰는지
  let happy = null; // 기뻐하는 중 { until, emote, seq }
  let seq = 0;
  let forced = null; // [설정]의 모션 미리보기로 고른 것. null 이면 실제 상태를 따릅니다.
  let forcedAt = 0;

  const show = (pose, wait) => ({ pose, wait });

  /** 타이머 상태가 바뀌었으면 알립니다. 바뀌었으면 true. settled 는 이미 멈춰 있던 독서를 다시 연 경우입니다. */
  function setStatus(next, now, { settled = false } = {}) {
    if (started && next === status) return false;
    started = true;
    status = next;
    since = now;
    act = null;
    stretchDue = false;
    pauseStretched = false;
    nextIdleAt = Infinity;
    stretchAt = Infinity;
    if (next === "running") {
      readFrom = now; // 다시 읽기 시작하면 곧바로 read 의 첫 그림입니다.
      nextIdleAt = now + between(t.idleEverySec);
      stretchAt = longReadMs > 0 ? now + longReadMs : Infinity;
    }
    if (next === "paused" && settled) {
      since = now - dozeMs; // 멈춘 지 오래된 독서: 기지개 없이 바로 좁니다.
      pauseStretched = true;
    }
    return true;
  }

  /** 기쁜 일(found 작품 발견, levelup 레벨업, done 완독)이 생겼습니다. 반응을 보여 줄 거면 true */
  function react(kind, now) {
    if (happyMs <= 0) return false;
    happy = { until: now + happyMs, emote: t.emotes[kind] ?? "", seq: ++seq };
    act = null; // 하던 모션은 그만둡니다.
    return true;
  }

  /** 미리보기: name 을 되풀이해서 보여 줍니다(read, happy, doze, 또는 모션 이름). null 이면 실제 상태로 돌아갑니다. */
  function force(name, now) {
    forced = name || null;
    forcedAt = now;
    act = null;
    if (!forced && status === "running") readFrom = now;
  }

  function endHappy() {
    const ended = happy.until;
    happy = null;
    if (status === "running") {
      readFrom = ended; // 다시 read 의 첫 그림부터
      if (nextIdleAt <= ended) nextIdleAt = ended + between(t.idleEverySec);
    }
    if (status === "paused") since = ended; // 기뻐한 뒤에는 쉬는 시간을 처음부터 다시 셉니다.
  }

  /** 다음에 보여 줄 안경·커피 모션. 기지개 차례이면 기지개. 쓸 수 있는 것이 없으면 빈 문자열 */
  function pickIdle(info) {
    if (stretchDue && info.motions.stretch) {
      stretchDue = false;
      return "stretch";
    }
    const names = t.idle.filter((name) => info.motions[name]);
    if (!names.length) return "";
    const at = names.indexOf(lastIdle);
    // 처음에는 아무거나, 그다음부터는 번갈아
    lastIdle = at < 0 ? names[Math.min(names.length - 1, Math.floor(rng() * names.length))] : names[(at + 1) % names.length];
    return lastIdle;
  }

  function reading(now) {
    const info = cast();
    if (calm) return show({ kind: "read", step: 0 }, Infinity);
    while (now >= stretchAt) {
      stretchDue = true;
      stretchAt += longReadMs;
    }
    if (act) {
      const at = stepAt(act.steps, now - act.at);
      if (at) return show({ kind: "motion", name: act.name, step: at.step }, at.left);
      readFrom = act.at + totalMs(act.steps); // 모션이 끝나면 read 의 첫 그림으로 돌아옵니다.
      nextIdleAt = readFrom + between(t.idleEverySec);
      act = null;
    }
    if (now >= nextIdleAt) {
      if (now - nextIdleAt > LATE_MS) {
        nextIdleAt = now + between(RETURN_SEC);
      } else {
        const name = pickIdle(info);
        if (name) {
          act = { name, at: now, steps: info.motions[name] };
          return show({ kind: "motion", name, step: 0 }, act.steps[0] * 1000);
        }
        nextIdleAt = now + between(t.idleEverySec);
      }
    }
    const frame = Math.max(0.1, info.readSec) * 1000;
    const turn = Math.max(0, Math.floor((now - readFrom) / frame));
    const flip = readFrom + (turn + 1) * frame - now;
    return show({ kind: "read", step: turn % 2 }, Math.min(flip, nextIdleAt - now));
  }

  function resting(now) {
    if (act) {
      const at = stepAt(act.steps, now - act.at);
      if (at) return show({ kind: "motion", name: act.name, step: at.step }, at.left);
      act = null;
    }
    const elapsed = now - since;
    if (dozeMs > 0 && elapsed >= dozeMs) return show({ kind: "doze" }, Infinity);
    const stretchLeft = !calm && stretchMs > 0 && !pauseStretched && (dozeMs <= 0 || stretchMs < dozeMs);
    if (stretchLeft && elapsed >= stretchMs) {
      pauseStretched = true;
      const steps = cast().motions.stretch;
      if (steps && elapsed - stretchMs <= LATE_MS) {
        act = { name: "stretch", at: now, steps };
        return show({ kind: "motion", name: "stretch", step: 0 }, steps[0] * 1000);
      }
    }
    const next = stretchLeft && !pauseStretched ? stretchMs : dozeMs > 0 ? dozeMs : Infinity;
    return show({ kind: "rest" }, since + next - now);
  }

  function preview(now) {
    const info = cast();
    const elapsed = now - forcedAt;
    if (forced === "doze") return show({ kind: "doze" }, Infinity);
    if (forced === "read") {
      const frame = Math.max(0.1, info.readSec) * 1000;
      const turn = Math.floor(elapsed / frame);
      return show({ kind: "read", step: turn % 2 }, (turn + 1) * frame - elapsed);
    }
    if (forced === "happy") {
      const length = happyMs > 0 ? happyMs : 3000;
      const cycle = length + PREVIEW_GAP_MS;
      const round = Math.floor(elapsed / cycle);
      const into = elapsed - round * cycle;
      const marks = Object.values(t.emotes); // 세 가지 말풍선을 돌아가며 보여 줍니다.
      if (into < length) return show({ kind: "happy", base: "rest", emote: marks[round % marks.length], seq: `preview-${forcedAt}-${round}` }, length - into);
      return show({ kind: "rest" }, cycle - into);
    }
    const base = forced === "stretch" ? { kind: "rest" } : { kind: "read", step: 0 };
    const steps = info.motions[forced];
    if (!steps) return show(base, 1000); // 그림을 아직 읽어 오지 못했거나 없는 모션: 조금 뒤에 다시 봅니다.
    const cycle = totalMs(steps) + PREVIEW_GAP_MS;
    const into = elapsed % cycle;
    const at = stepAt(steps, into);
    return at ? show({ kind: "motion", name: forced, step: at.step }, at.left) : show(base, cycle - into);
  }

  /**
   * 지금(now) 보여 줄 모습과, 다음에 다시 물어볼 때까지의 시간(ms)을 돌려줍니다.
   * 모습은 { kind: "rest" | "read" | "motion" | "happy" | "doze", step, name, emote, seq, base } 입니다.
   */
  function advance(now) {
    if (forced) return preview(now);
    if (happy) {
      if (now < happy.until) {
        return show({ kind: "happy", base: status === "running" ? "read" : "rest", emote: happy.emote, seq: happy.seq }, happy.until - now);
      }
      endHappy();
    }
    if (status === "running") return reading(now);
    if (status === "paused") return resting(now);
    return show({ kind: "rest" }, Infinity);
  }

  return { setStatus, react, force, advance };
}
