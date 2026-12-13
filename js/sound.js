// 효과음. 소리 파일 없이 브라우저의 Web Audio 로 짧은 네모파 음을 만들어 냅니다.
//
// 브라우저는 화면을 한 번 누르기 전에는 소리를 내지 못하게 막으므로, 첫 누름에서 unlock() 을 불러 풀어 둡니다.
// 소리를 낼 수 없는 상황(지원하지 않는 브라우저, 막힌 상태)에서는 조용히 아무것도 하지 않습니다.

// 음 높이(Hz)
const G4 = 392;
const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1046.5;
const E6 = 1318.51;
const G6 = 1567.98;
const C7 = 2093;

// 효과음마다 [음 높이, 길이(ms)]를 차례로 적습니다.
export const TUNES = {
  click: [[C6, 30], [G6, 40]], // 단추를 누름 (시작·일시정지·종료처럼 제 소리가 있는 단추는 빼고)
  start: [[C5, 70], [G5, 110]], // 독서 시작, 다시 시작
  pause: [[G5, 70], [C5, 110]], // 일시정지
  stop: [[G5, 80], [E5, 80], [C5, 160]], // 종료
  levelup: [[C5, 90], [E5, 90], [G5, 90], [C6, 240]], // 레벨이 오름
  encounter: [[G4, 60], [G5, 60], [G4, 60], [G5, 140]], // 작품을 발견함
  catch: [[E5, 80], [G5, 80], [C6, 80], [E6, 260]], // 새 작품이 서고에 꽂힘
  grow: [[G5, 80], [C6, 180]], // 이미 있는 작품을 한 권 더 소장함
  rare: [[E6, 70], [G6, 70], [E6, 70], [G6, 70], [C7, 280]], // 전설 등급의 작품을 발견함
  title: [[C5, 80], [G5, 80], [C6, 80], [G5, 80], [C6, 80], [E6, 280]], // 칭호를 얻음
  finish: [[C5, 80], [E5, 80], [G5, 80], [C6, 80], [E6, 80], [G6, 80], [C7, 320]], // 책 한 권을 완독함
  lineRare: [[E6, 60], [C7, 160]], // 독서 중 희귀 문구(★)가 나옴
  lineLegend: [[C6, 90], [G6, 90], [E6, 90], [C7, 90], [G6, 90], [C7, 320]], // 독서 중 전설 문구(◆)가 나옴
};

const VOLUME = 0.09; // 네모파는 같은 값에서도 크게 들려 작게 잡습니다.
const SOFT = { click: 0.55, lineRare: 0.6, lineLegend: 0.8 }; // 자주 나는 소리와 독서 중에 나는 소리는 더 작게

/**
 * @param opts.enabled 처음에 켜 둘지
 * @param opts.AudioContextClass 테스트에서 바꿔 끼우는 용도. 없으면 브라우저의 것을 씁니다.
 * @returns { play(name), unlock(), setEnabled(on), enabled }
 */
export function createSound({ enabled = true, AudioContextClass } = {}) {
  const Ctx = AudioContextClass || (typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null);
  let on = Boolean(enabled);
  let ctx = null;

  /** 화면을 누른 순간에 불러야 합니다. 소리 장치를 만들고 깨웁니다. */
  function unlock() {
    if (!on || !Ctx) return;
    try {
      if (!ctx) {
        ctx = new Ctx();
        // 아이폰: 듣고 있던 음악을 끊지 않고 함께 들리게 하고, 무음 스위치를 따르게 합니다.
        if (typeof navigator !== "undefined" && navigator.audioSession) navigator.audioSession.type = "ambient";
      }
      if (ctx.state !== "running" && ctx.resume) Promise.resolve(ctx.resume()).catch(() => {});
    } catch {
      ctx = null; // 만들지 못하면 소리 없이 계속합니다.
    }
  }

  function schedule(tune, volume = VOLUME) {
    try {
      let at = ctx.currentTime + 0.01;
      for (const [frequency, ms] of tune) {
        const length = ms / 1000;
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = "square";
        oscillator.frequency.setValueAtTime(frequency, at);
        // 음마다 끝을 짧게 줄여, 음과 음이 또렷이 나뉘고 뚝 끊기는 잡음이 나지 않게 합니다.
        gain.gain.setValueAtTime(volume, at);
        gain.gain.setValueAtTime(volume, at + length * 0.7);
        gain.gain.linearRampToValueAtTime(0, at + length);
        oscillator.connect(gain);
        gain.connect(ctx.destination);
        oscillator.start(at);
        oscillator.stop(at + length);
        at += length;
      }
      return true;
    } catch {
      return false;
    }
  }

  /** 효과음 하나를 냅니다. 바로 소리를 예약했으면 true */
  function play(name) {
    const tune = TUNES[name];
    const volume = VOLUME * (SOFT[name] ?? 1);
    if (!on || !tune || !ctx) return false;
    if (ctx.state === "running") return schedule(tune, volume);
    // 막 눌러서 깨우는 중이면 깨어난 직후에 냅니다. 한참 뒤에야 깨어나면 때를 놓친 소리이므로 내지 않습니다.
    if (!ctx.resume) return false;
    const device = ctx;
    const asked = Date.now();
    Promise.resolve()
      .then(() => device.resume())
      .then(() => {
        if (on && ctx === device && device.state === "running" && Date.now() - asked < 400) schedule(tune, volume);
      })
      .catch(() => {});
    return false;
  }

  return {
    play,
    unlock,
    /** 끄면 소리 장치를 닫아 두고, 다시 켠 뒤 화면을 누를 때 새로 만듭니다. */
    setEnabled(next) {
      on = Boolean(next);
      if (!on && ctx) {
        const device = ctx;
        ctx = null;
        if (device.close) Promise.resolve(device.close()).catch(() => {});
      }
    },
    get enabled() {
      return on;
    },
  };
}

/** 효과음을 켤지 끌지의 저장. 기록(레벨, 서고)과 따로 두어 테스트 배속이나 기록 초기화와 상관없이 남습니다. */
export function loadSoundPref(key, fallback = true) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "null");
    return raw && typeof raw.sound === "boolean" ? raw.sound : fallback;
  } catch {
    return fallback;
  }
}

export function saveSoundPref(key, on) {
  try {
    localStorage.setItem(key, JSON.stringify({ sound: Boolean(on) }));
  } catch {
    /* 저장하지 못해도 이번에 고른 값은 화면을 닫을 때까지 씁니다. */
  }
}
