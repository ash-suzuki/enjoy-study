const key = "hoshisaki-" + self.registration.scope + "-5";
const files = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "style.css",
  "engine.js",
  "app.js",
  "figures.js",
  "questions.js",
  "assets/academy.webp",
  "assets/icon.png",
  "assets/icons.webp",
  "assets/KleeOne-Regular.ttf",
  "assets/KleeOne-SemiBold.ttf",
  "assets/OFL.txt",
];
self.oninstall = (e) =>
  e.waitUntil(caches.open(key).then((c) => c.addAll(files)));
self.onfetch = (e) => {
  if (e.request.method === "GET")
    e.respondWith(
      caches
        .open(key)
        .then((c) => c.match(e.request))
        .then((r) => r || fetch(e.request)),
    );
};
// Activate the next revision only when all clients of the previous one close.
self.onactivate = (event) =>
  event.waitUntil(
    (async () => {
      const prefix = "hoshisaki-" + self.registration.scope + "-";
      for (const id of await caches.keys())
        if (id.startsWith(prefix) && id !== key) await caches.delete(id);
    })(),
  );
