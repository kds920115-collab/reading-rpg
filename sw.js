// 서비스 워커: 앱 파일을 기기에 저장해 두어 인터넷 없이도 열리게 합니다.
//
//  · 앱 폴더의 파일   인터넷이 되면 항상 새 파일을 받아 저장해 두고, 안 되면 저장해 둔 것을 씁니다.
//                     그래서 books.json 이나 그림을 고쳐 올리면 다음에 열 때 바로 반영됩니다.
//  · 바깥 주소        손대지 않습니다. 앱은 바깥 주소의 파일을 쓰지 않습니다.
//                     (예전 버전이 저장해 둔 바깥 그림은 이 버전이 켜질 때 지웁니다.)

const VERSION = "v1";
const APP_CACHE = `reading-rpg-app-${VERSION}`;
const NETWORK_WAIT_MS = 4000; // 이 시간 안에 응답이 없으면 저장해 둔 파일로 먼저 엽니다.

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
  "js/library.js",
  "js/motion.js",
  "js/weather.js",
  "js/lines.js",
  "js/weatherfx.js",
  "js/offline.js",
  "js/progress.js",
  "js/quotes.js",
  "js/records.js",
  "js/scene.js",
  "js/sound.js",
  "js/store.js",
  "js/timer.js",
  "js/titles.js",
  "js/ui.js",
  "data/books.js",
  "data/books.json",
  "data/config.js",
  "data/messages.js",
  "data/quotes.js",
  "data/status.js",
  "data/titles.js",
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
  "assets/books/book_kr_common.png",
  "assets/books/book_kr_rare.png",
  "assets/books/book_kr_legend.png",
  "assets/books/book_wd_common.png",
  "assets/books/book_wd_rare.png",
  "assets/books/book_wd_legend.png",
  "assets/character/rest.png",
  "assets/character/read_1.png",
  "assets/character/read_2.png",
  "assets/character/glasses_1.png",
  "assets/character/glasses_2.png",
  "assets/character/coffee_1.png",
  "assets/character/coffee_2.png",
  "assets/character/stretch_1.png",
  "assets/character/stretch_2.png",
  "assets/character/react_happy.png",
  "assets/character/rest_doze.png",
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
        names.filter((name) => name.startsWith("reading-rpg-") && name !== APP_CACHE).map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) event.respondWith(appFile(event));
  // 바깥 요청은 손대지 않습니다.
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

// 앱이 "이 그림들을 미리 받아 둬" 하고 보내는 요청. same 은 앱 폴더의 그림(장면 그림, 책 그림)입니다.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "warm") return;
  event.waitUntil(warm(Array.isArray(data.same) ? data.same : []));
});

async function warm(same) {
  const app = await caches.open(APP_CACHE);
  const jobs = same.map((url) => async () => {
    if (await app.match(url)) return;
    const response = await fetch(url, { cache: "no-cache" });
    if (response.ok) await app.put(url, response);
  });
  // 한꺼번에 몰리지 않게 네 개씩 받습니다.
  const workers = Array.from({ length: 4 }, async () => {
    while (jobs.length) await jobs.shift()().catch(() => {});
  });
  await Promise.all(workers);
}
