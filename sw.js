// 서비스 워커: 앱 파일을 기기에 저장해 두어 인터넷 없이도 열리게 합니다.
//
//  · 앱 폴더의 파일   인터넷이 되면 항상 새 파일을 받아 저장해 두고, 안 되면 저장해 둔 것을 씁니다.
//                     그래서 monsters.json 이나 그림을 고쳐 올리면 다음에 열 때 바로 반영됩니다.
//  · 바깥 주소의 그림 한 번 불러온 것을 저장해 두었다가 먼저 보여 주고, 인터넷이 되면 뒤에서 새로 받아 둡니다.
//                     저장해 둔 것이 없는데 인터넷도 안 되면 실패로 끝나고, 화면에는 기본 그림이 나옵니다.

const VERSION = "v1";
const APP_CACHE = `reading-rpg-app-${VERSION}`;
const IMG_CACHE = `reading-rpg-img-${VERSION}`;
const NETWORK_WAIT_MS = 4000; // 이 시간 안에 응답이 없으면 저장해 둔 파일로 먼저 엽니다.
const IMG_LIMIT = 120; // 바깥 그림은 저장 공간을 많이 차지하므로 최근 것만 남깁니다.

// 설치할 때 미리 받아 두는 파일. 여기에 없는 파일도 한 번 화면에 나오면 저장됩니다.
const APP_FILES = [
  "./",
  "index.html",
  "style.css",
  "manifest.json",
  "js/main.js",
  "js/backup.js",
  "js/books.js",
  "js/dialog.js",
  "js/encounter.js",
  "js/format.js",
  "js/josa.js",
  "js/monsters.js",
  "js/offline.js",
  "js/progress.js",
  "js/quotes.js",
  "js/records.js",
  "js/scene.js",
  "js/sound.js",
  "js/store.js",
  "js/timer.js",
  "js/titles.js",
  "js/traits.js",
  "js/ui.js",
  "data/books.js",
  "data/config.js",
  "data/messages.js",
  "data/monsters.json",
  "data/quotes.js",
  "data/status.js",
  "data/titles.js",
  "data/traits.js",
  "assets/fonts/Galmuri11.woff2",
  "assets/fonts/Galmuri11-Bold.woff2",
  "assets/icons/icon-180.png",
  "assets/icons/icon-192.png",
  "assets/background/library.png",
  "assets/background/sky_day.png",
  "assets/background/sky_dusk.png",
  "assets/background/sky_night.png",
  "assets/background/lamp_glow.png",
  "assets/props/books_1.png",
  "assets/props/books_2.png",
  "assets/props/books_3.png",
  "assets/props/books_4.png",
  "assets/character/rest.png",
  "assets/character/read_1.png",
  "assets/character/read_2.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(APP_CACHE);
      // 파일 하나가 없어도 나머지는 저장되도록 하나씩 받습니다.
      await Promise.allSettled(APP_FILES.map((file) => cache.add(new Request(file, { cache: "reload" }))));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((name) => name.startsWith("reading-rpg-") && name !== APP_CACHE && name !== IMG_CACHE).map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    event.respondWith(appFile(event));
  } else if (request.destination === "image") {
    event.respondWith(outsideImage(event));
  }
  // 그 밖의 바깥 요청은 손대지 않습니다.
});

/** 앱 폴더의 파일: 새 파일 우선, 안 되면 저장해 둔 파일 */
async function appFile(event) {
  const request = event.request;
  const cache = await caches.open(APP_CACHE);
  const cached = (await cache.match(request.url)) || (request.mode === "navigate" ? await cache.match("index.html") : undefined);

  const network = fetch(request.url, { cache: "no-cache" }).then(async (response) => {
    if (response.ok) {
      await cache.put(request.url, response.clone()).catch(() => {});
      return response;
    }
    if (response.status === 404) await cache.delete(request.url); // 지운 파일은 저장해 둔 것도 지웁니다.
    return response.status >= 500 && cached ? cached : response;
  });

  if (!cached) return network;
  event.waitUntil(network.catch(() => {})); // 먼저 답하더라도 새 파일 저장은 끝까지 합니다.
  return Promise.race([network.catch(() => cached), new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_WAIT_MS))]);
}

/** 바깥 주소의 그림: 저장해 둔 것 우선, 뒤에서 새로 받아 둠 */
async function outsideImage(event) {
  const request = event.request;
  const cache = await caches.open(IMG_CACHE);
  const cached = await cache.match(request.url);
  const network = fetch(request).then(async (response) => {
    await keepImage(cache, request.url, response);
    return response;
  });
  if (!cached) return network; // 인터넷이 안 되면 실패로 끝나고, 화면은 기본 그림을 보여 줍니다.
  event.waitUntil(network.catch(() => {}));
  return cached;
}

/** 다른 사이트의 그림은 내용을 들여다볼 수 없는 응답(opaque)으로 오는데, 그것도 그대로 저장합니다. */
async function keepImage(cache, url, response) {
  if (!response.ok && response.type !== "opaque") return;
  try {
    await cache.put(url, response.clone());
    const keys = await cache.keys();
    for (const old of keys.slice(0, Math.max(0, keys.length - IMG_LIMIT))) await cache.delete(old);
  } catch {
    /* 저장 공간이 모자라면 저장하지 않고 넘어갑니다. */
  }
}

// 앱이 "이 그림들을 미리 받아 둬" 하고 보내는 요청.
//   same    앱 폴더의 그림(장면 그림, monsters.json의 폴더 안 그림)
//   outside 바깥 주소의 그림(이미 만난 몬스터의 것만)
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "warm") return;
  event.waitUntil(warm(Array.isArray(data.same) ? data.same : [], Array.isArray(data.outside) ? data.outside : []));
});

async function warm(same, outside) {
  const app = await caches.open(APP_CACHE);
  const img = await caches.open(IMG_CACHE);
  const jobs = [
    ...same.map((url) => async () => {
      if (await app.match(url)) return;
      const response = await fetch(url, { cache: "no-cache" });
      if (response.ok) await app.put(url, response);
    }),
    ...outside.slice(0, IMG_LIMIT).map((url) => async () => {
      if (await img.match(url)) return;
      await keepImage(img, url, await fetch(url, { mode: "no-cors" }));
    }),
  ];
  // 한꺼번에 몰리지 않게 네 개씩 받습니다.
  const workers = Array.from({ length: 4 }, async () => {
    while (jobs.length) await jobs.shift()().catch(() => {});
  });
  await Promise.all(workers);
}
