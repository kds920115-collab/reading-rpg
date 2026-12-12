// 기록 백업과 복원. 기록 전체를 JSON 텍스트 하나로 내보내고, 그 텍스트를 다시 읽어 들입니다.

import { repair } from "./store.js";

const APP_TAG = "reading-rpg";

/**
 * 내보낼 텍스트를 만듭니다. 진행 중이던 독서는 빼고, 쌓인 기록만 담습니다.
 * settings 는 기록과 함께 옮길 설정입니다(지금은 창밖 날씨 선택 { weather }). 위치나 불러온 날씨는 담지 않습니다.
 */
export function backupText(state, now = Date.now(), settings = null) {
  const copy = JSON.parse(JSON.stringify(state));
  copy.session = { status: "idle", startedAt: null, lastCreditAt: null, sessionMs: 0 };
  const out = { app: APP_TAG, version: 1, exportedAt: new Date(now).toISOString(), state: copy };
  if (settings && typeof settings === "object") out.settings = settings;
  return JSON.stringify(out, null, 2);
}

/** 내보내는 파일 이름: reading-rpg-backup-2026-12-10.json */
export function backupFileName(now = Date.now()) {
  const d = new Date(now);
  const two = (n) => String(n).padStart(2, "0");
  return `${APP_TAG}-backup-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json`;
}

/**
 * 백업 텍스트를 읽습니다.
 * @returns { ok: true, state, settings } 또는 { ok: false, reason }. settings 는 함께 담긴 설정(없으면 빈 객체)
 */
export function readBackup(text, defaultName) {
  const raw = String(text ?? "").trim();
  if (!raw) return { ok: false, reason: "텍스트가 비어 있다." };
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "읽을 수 없는 텍스트다. 내보낸 내용을 처음부터 끝까지 그대로 붙여 넣어야 한다." };
  }
  const saved = data && data.app === APP_TAG && data.state ? data.state : data;
  const looksRight = saved && typeof saved === "object" && Number.isFinite(saved.totalMs) && saved.dex && typeof saved.dex === "object";
  if (!looksRight) return { ok: false, reason: "이 앱에서 내보낸 기록이 아니다." };
  const state = repair(saved, defaultName);
  state.session = { status: "idle", startedAt: null, lastCreditAt: null, sessionMs: 0 };
  const settings = data && data.app === APP_TAG && data.settings && typeof data.settings === "object" ? data.settings : {};
  return { ok: true, state, settings };
}

/**
 * 텍스트를 파일로 건넵니다.
 * 아이폰에서는 공유 창을 띄워 "파일에 저장"을 고르게 하고, 컴퓨터에서는 바로 내려받습니다.
 * @returns "shared" | "downloaded" | "cancelled" | "unavailable"
 */
export async function saveFile(text, name, { standalone = false } = {}) {
  const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  if ((touch || standalone) && typeof File === "function" && navigator.canShare) {
    for (const [fileName, type] of [[name, "application/json"], [name.replace(/\.json$/, ".txt"), "text/plain"]]) {
      const file = new File([text], fileName, { type });
      if (!navigator.canShare({ files: [file] })) continue;
      try {
        await navigator.share({ files: [file] });
        return "shared";
      } catch (err) {
        if (err && err.name === "AbortError") return "cancelled";
      }
    }
  }
  // 홈 화면 앱에서는 내려받기가 제대로 동작하지 않는 경우가 있어 시도하지 않습니다.
  if (standalone) return "unavailable";
  try {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return "downloaded";
  } catch {
    return "unavailable";
  }
}

/** 텍스트를 클립보드에 복사합니다. 버튼을 누른 순간에만 불러야 합니다. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
