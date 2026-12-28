const scope = self.registration.scope;
const prefix = "hoshisaki-" + scope + "-";
const key = prefix + "16";
const files = [
  "index.html",
  "manifest.webmanifest",
  "style.css",
  "engine.js",
  "reading.js",
  "app.js",
  "figures.js",
  "questions.js",
  "assets/academy.webp",
  "assets/icon.png",
  "assets/icons.webp",
  "assets/manabi-ai.webp",
  "assets/clear-getter.webp",
  "assets/KleeOne-Regular.ttf",
  "assets/KleeOne-SemiBold.ttf",
  "assets/OFL.txt",
].map((path) => new URL(path, scope).href);

self.oninstall = (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(key);
      await cache.addAll(
        files.map((url) => new Request(url, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  );

self.onactivate = (event) =>
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      for (const id of await caches.keys())
        if (id.startsWith(prefix) && id !== key) await caches.delete(id);
    })(),
  );

// Prevent the browser from reusing a previous script or stylesheet in memory.
function forPage(request, response) {
  if (!["script", "style"].includes(request.destination)) return response;
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  return new Response(response.body, { headers });
}

async function latest(request, url) {
  const cache = await caches.open(key);
  let response;
  try {
    // Revalidate even if the browser considers the HTTP cache fresh.
    response = await fetch(request, { cache: "no-cache" });
  } catch (error) {
    const saved = await cache.match(url);
    if (!saved) throw error;
    return forPage(request, saved);
  }
  if (!response.ok) return (await cache.match(url)) || response;
  await cache.put(url, response.clone()).catch(() => {});
  return forPage(request, response);
}

self.onfetch = (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate") url.search = "";
  // The directory URL and index.html share one offline copy.
  const target =
    url.href === scope ? new URL("index.html", scope).href : url.href;
  if (files.includes(target)) event.respondWith(latest(request, target));
};
