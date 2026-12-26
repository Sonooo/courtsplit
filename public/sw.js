// Cache only the public, static app shell. Sessions stay in localStorage.
const root = new URL(self.registration.scope).pathname;
const prefix = "courtsplit-shell-" + root + "-";
const cacheName = prefix + new URL(self.location.href).searchParams.get("v");
const assets = [
  "/brand.svg",
  "/play.svg",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/maskable.png",
  "/apple-icon.png",
  "/icon.svg",
].map((path) => root + path.slice(1));

async function prepare() {
  const cache = await caches.open(cacheName);
  const page = await fetch(root, { cache: "reload" });
  if (!page.ok || page.redirected) throw new Error("App shell unavailable");

  // Next emits content-hashed chunks. Use the same build as the cached HTML.
  const html = await page.clone().text();
  const paths = new Set(assets);
  for (const match of html.matchAll(
    /(?:src|href)="(\/[^"]*?_next\/static\/[^"]+)"/g,
  )) {
    if (match[1].startsWith(root + "_next/static/"))
      paths.add(match[1].replaceAll("&amp;", "&"));
  }
  if (paths.size === assets.length) throw new Error("Missing Next.js assets");
  await cache.addAll(
    [...paths].map((path) => new Request(path, { cache: "reload" })),
  );
  // The initial font requests can finish before the worker controls the page.
  const fonts = new Set();
  for (const path of paths) {
    if (!path.split("?")[0].endsWith(".css")) continue;
    const sheet = await cache.match(path);
    const css = await sheet.text();
    for (const match of css.matchAll(
      /url\(["']?([^"')]+\.woff2(?:\?[^"')]*)?)["']?\)/g,
    )) {
      const font = new URL(match[1], sheet.url);
      if (font.origin === self.location.origin) fonts.add(font.href);
    }
  }
  if (fonts.size) await cache.addAll([...fonts]);
  await cache.put(root, page);
}

self.addEventListener("install", (event) => {
  event.waitUntil(prepare());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== cacheName)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

// GitHub Pages can be temporarily unavailable during a rollout. Keep
// serving the last complete shell while the connection recovers.
async function navigate(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(request, {
      cache: "no-cache",
      signal: controller.signal,
    });
    if (response.status < 500) return response;
    return (await caches.match(root, { cacheName })) || response;
  } catch {
    const saved = await caches.match(root, { cacheName });
    if (saved) return saved;
    return new Response(
      "CourtSplit is offline. Reconnect and reload to finish setup.",
      {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      },
    );
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate" && url.pathname === root) {
    // Online visits discover new builds. Offline visits use a complete snapshot.
    event.respondWith(navigate(request));
  } else if (
    url.pathname.startsWith(root + "_next/static/") ||
    assets.includes(url.pathname)
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName);
        const saved = await cache.match(request, { ignoreSearch: true });
        if (saved) return saved;
        return fetch(request);
      })(),
    );
  }
});
