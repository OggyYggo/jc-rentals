// Bump this version when the self-contained offline document or its logo changes.
const CACHE_VERSION = "kb-offline-v1";
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const offline = await fetch(OFFLINE_URL, {
      cache: "reload",
      credentials: "omit",
      redirect: "error",
    });
    if (!offline.ok || !offline.headers.get("content-type")?.startsWith("text/html")) {
      throw new Error("Could not load the offline document");
    }
    const cache = await caches.open(CACHE_VERSION);
    await cache.put(OFFLINE_URL, offline);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith("kb-") && name !== CACHE_VERSION)
      .map((name) => caches.delete(name)));
    await clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.mode !== "navigate" || request.method !== "GET" ||
      new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(fetch(request).catch(async () =>
    (await caches.match(OFFLINE_URL, { cacheName: CACHE_VERSION })) ?? Response.error()
  ));
});

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  event.waitUntil(self.registration.showNotification(data.title || "Kuyog Bohol", {
    body: data.body || "",
    icon: "/favicon.ico",
    tag: data.tag || undefined,
    data: { url: data.url || "/notifications" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/notifications", self.location.origin).href;
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
    for (const windowClient of windows) {
      if (new URL(windowClient.url).origin === self.location.origin) {
        if ("navigate" in windowClient) windowClient.navigate(target);
        return windowClient.focus();
      }
    }
    return clients.openWindow(target);
  }));
});
