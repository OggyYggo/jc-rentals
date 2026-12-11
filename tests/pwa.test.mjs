import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import sharp from "sharp";
import manifest from "../app/manifest.ts";

test("the install manifest points to real routes and correctly sized icons", async () => {
  const app = manifest();
  assert.equal(app.id, "/");
  assert.equal(app.start_url, "/?source=pwa");
  assert.equal(app.scope, "/");
  assert.equal(app.display, "standalone");
  assert.equal(app.theme_color, "#0A47B1");
  assert.deepEqual(app.icons.map(({ purpose, sizes }) => [purpose, sizes]), [
    ["any", "192x192"], ["any", "512x512"], ["maskable", "192x192"], ["maskable", "512x512"],
  ]);
  for (const icon of [...app.icons, { src: "/apple-touch-icon.png", sizes: "180x180" }]) {
    const { width, height, format, hasAlpha } = await sharp(`public${icon.src}`).metadata();
    assert.equal(format, "png");
    assert.equal(`${width}x${height}`, icon.sizes);
    assert.equal(hasAlpha, icon.purpose === "any");
  }
  assert.deepEqual(app.shortcuts.map(({ url }) => url), [
    "/cars?source=pwa", "/account/bookings?source=pwa", "/owner?source=pwa",
  ]);
  for (const { url } of app.shortcuts) {
    await access(`app${new URL(url, "https://example.com").pathname}/page.tsx`);
  }
});

test("the service worker only caches the public fallback and only handles same-origin GET navigations", async () => {
  const handlers = new Map();
  const fetches = [];
  const writes = [];
  const deletions = [];
  const offline = new Response("<h1>You are offline</h1>", { headers: { "Content-Type": "text/html" } });
  let activeCache;
  let skipped = false;
  let claimed = false;
  let network = new Response("from network", { status: 503 });
  const origin = "https://example.com";
  runInNewContext(await readFile("public/sw.js", "utf8"), {
    URL, Response,
    self: {
      location: { origin },
      addEventListener: (type, handler) => handlers.set(type, handler),
      skipWaiting: async () => { skipped = true; },
    },
    clients: { claim: async () => { claimed = true; } },
    fetch: async (request, options) => {
      fetches.push([request, options]);
      if (request === "/offline") return offline;
      if (!network) throw new Error("Network unavailable");
      return network;
    },
    caches: {
      open: async (name) => {
        activeCache = name;
        return { put: async (path, response) => { writes.push([path, response]); } };
      },
      keys: async () => [activeCache, "kb-old-cache", "other-app"],
      delete: async (name) => { deletions.push(name); },
      match: async (path, { cacheName }) => {
        assert.equal(cacheName, activeCache);
        return writes.find(([key]) => key === path)?.[1];
      },
    },
  });
  function lifecycle(type) {
    let work;
    handlers.get(type)({ waitUntil: (promise) => { work = promise; } });
    return work;
  }
  function dispatch(request) {
    let response;
    handlers.get("fetch")({ request, respondWith: (promise) => { response = promise; } });
    return response;
  }

  await lifecycle("install");
  assert.equal(skipped, true);
  assert.equal(fetches[0][0], "/offline");
  assert.equal(fetches[0][1].credentials, "omit");
  assert.equal(fetches[0][1].redirect, "error");
  assert.deepEqual(writes, [["/offline", offline]]);
  await lifecycle("activate");
  assert.equal(claimed, true);
  assert.deepEqual(deletions, ["kb-old-cache"]);
  const navigation = { url: `${origin}/account/bookings`, method: "GET", mode: "navigate" };
  assert.equal(dispatch({ ...navigation, mode: "cors" }), undefined);
  assert.equal(dispatch({ ...navigation, method: "POST" }), undefined);
  assert.equal(dispatch({ ...navigation, url: "https://another.example/cars" }), undefined);
  assert.equal(fetches.length, 1);
  assert.equal(await dispatch(navigation), network);
  network = null;
  assert.equal(await dispatch(navigation), offline);
  assert.deepEqual(writes, [["/offline", offline]]);
});
