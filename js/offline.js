// 오프라인 준비: 서비스 워커(sw.js)를 등록하고, 필요한 그림을 미리 받아 두게 합니다.
// 서비스 워커를 쓸 수 없는 곳(파일을 직접 연 경우, 일부 미리보기 화면)에서는 아무 일도 하지 않습니다.

import { isPlaceholderImage } from "./monsters.js";

/** 홈 화면에 추가한 앱으로 열렸는지 */
export function isStandalone() {
  return Boolean(
    (typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches) || (typeof navigator !== "undefined" && navigator.standalone),
  );
}

/**
 * 서비스 워커를 등록합니다.
 * @param onStatus "unsupported" 쓸 수 없음 · "preparing" 준비 중 · "ready" 오프라인에서도 열림
 */
export async function startOffline(onStatus = () => {}) {
  const usable = typeof navigator !== "undefined" && "serviceWorker" in navigator && /^https?:$/.test(location.protocol);
  if (!usable) {
    onStatus("unsupported");
    return false;
  }
  try {
    onStatus("preparing");
    const ready = navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready);
    // 등록이 막힌 채 아무 답도 오지 않는 화면이 있어서, 한동안 기다려도 안 되면 못 쓰는 것으로 봅니다.
    const waited = await Promise.race([ready.then(() => true), new Promise((resolve) => setTimeout(() => resolve(false), 8000))]);
    if (!waited) {
      onStatus("unsupported");
      ready.then(() => onStatus("ready")).catch(() => {}); // 늦게라도 되면 다시 알립니다.
      return false;
    }
    onStatus("ready");
    return true;
  } catch {
    onStatus("unsupported");
    return false;
  }
}

/**
 * 오프라인에서도 보이도록 그림을 미리 받아 두게 합니다.
 * 앱 폴더 안의 그림은 모두, 바깥 주소의 그림은 이미 만난 몬스터의 것만 받습니다.
 * (바깥 그림은 저장 공간을 많이 차지하는 방식으로만 저장할 수 있어서 꼭 필요한 것만 받습니다.)
 */
export async function warmImages({ sceneCfg, monsters, dex }) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    if (!registration.active) return;

    const scene = [
      ...Object.values(sceneCfg.sky),
      ...Object.values(sceneCfg.library),
      ...Object.values(sceneCfg.glow),
      ...sceneCfg.tiers.map((tier) => tier.props),
      sceneCfg.character.rest,
      ...sceneCfg.character.read,
      ...sceneCfg.tiers.flatMap((tier) => (tier.character ? [tier.character.rest, ...(tier.character.read || [])] : [])),
    ];
    const same = new Set();
    const outside = new Set();
    const sort = (path, wanted) => {
      if (!path) return;
      const url = new URL(path, location.href);
      if (!/^https?:$/.test(url.protocol)) return;
      if (url.origin === location.origin) same.add(url.href);
      else if (wanted) outside.add(url.href);
    };
    scene.forEach((path) => sort(path, true));
    for (const monster of monsters) {
      if (!isPlaceholderImage(monster.image)) sort(monster.image, Boolean(dex[monster.id]));
    }
    registration.active.postMessage({ type: "warm", same: [...same], outside: [...outside] });
  } catch {
    /* 미리 받지 못해도 앱은 그대로 동작합니다. */
  }
}

/** 브라우저에 "이 사이트의 저장 내용을 알아서 지우지 말아 달라"고 요청합니다. 들어줄지는 브라우저가 정합니다. */
export async function askToPersist() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* 요청할 수 없는 환경 */
  }
  return false;
}
