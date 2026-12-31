// Keeps this page on the device: with a signal the newest copy opens, without one the copy that was kept.
// A bad line is worse than none: requests go out and no answer comes. So the kept copy does not wait for long.
// The build writes the name and the list of files.
const SHELF = "driver-app-2bed45ea44b4";
const FILES = ["./","./air.css","./app-2bed45ea44b4b494c40350a5adb37f18.js","./base.css","./fonts/overpass.woff2","./icon.svg","./office-parts.css","./office.css","./stage.css","./text.css"];
const PATIENCE = 2500; // milliseconds for the first request that gets no answer
const BAD_LINE = 20_000; // after that nothing waits for so long
let badUntil = 0;

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(SHELF).then((shelf) => shelf.addAll(FILES)));
});

self.addEventListener("activate", (event) => {
  const old = (name) => name.startsWith("driver-app-") && name !== SHELF;
  const tidy = caches.keys().then((names) => Promise.all(names.filter(old).map((name) => caches.delete(name))));
  event.waitUntil(Promise.all([tidy, self.clients.claim()]));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method === "GET" && request.url.startsWith(self.registration.scope)) event.respondWith(newest(request));
});

async function newest(request) {
  const shelf = await caches.open(SHELF);
  const kept = await shelf.match(request, { ignoreSearch: true });
  if (kept && (!navigator.onLine || Date.now() < badUntil)) return kept;
  let silent = true;
  const heard = () => void (silent = false);
  const reply = fetch(request);
  reply.then(heard, heard);
  const fresh = reply.then(async (answer) => {
    if (answer.ok && !new URL(request.url).search) await shelf.put(request, answer.clone());
    return answer;
  });
  if (!kept) return fresh;
  const tooLong = new Promise((resolve) => setTimeout(resolve, PATIENCE)).then(() => {
    if (silent) badUntil = Date.now() + BAD_LINE;
    return kept;
  });
  return Promise.race([fresh, tooLong]).catch(() => kept);
}
