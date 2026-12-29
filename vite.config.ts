import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const pkg = JSON.parse(
  fs.readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

function offlineServiceWorkerPlugin(): Plugin {
  let outDir = "dist";

  return {
    name: "offline-service-worker",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const precache = new Set<string>(["/", "/index.html"]);
      const hash = crypto.createHash("sha256");

      const addFileToHash = (relPath: string) => {
        const full = path.join(outDir, relPath);
        if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return;
        const urlPath = `/${relPath.replace(/\\/g, "/")}`;
        hash.update(urlPath);
        hash.update(fs.readFileSync(full));
      };

      const walkDir = (dir: string, onFile: (relPath: string) => void) => {
        if (!fs.existsSync(dir)) return;
        const entries = fs
          .readdirSync(dir, { withFileTypes: true })
          .sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of entries) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walkDir(full, onFile);
          } else if (entry.isFile()) {
            onFile(path.relative(outDir, full));
          }
        }
      };

      const addFileIfPresent = (relPath: string) => {
        const full = path.join(outDir, relPath);
        if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return;
        const urlPath = `/${relPath.replace(/\\/g, "/")}`;
        precache.add(urlPath);
        hash.update(urlPath);
        hash.update(fs.readFileSync(full));
      };

      addFileIfPresent("index.html");
      addFileIfPresent("manifest.webmanifest");
      addFileIfPresent("favicon.ico");
      addFileIfPresent("favicon-16x16.png");
      addFileIfPresent("favicon-32x32.png");
      addFileIfPresent("icon.svg");
      addFileIfPresent("icon-192.png");
      addFileIfPresent("icon-512.png");

      walkDir(path.join(outDir, "assets"), addFileIfPresent);
      // Include guide files in cache version hash so guide edits invalidate old SW caches
      walkDir(path.join(outDir, "guides"), addFileToHash);

      const version = hash.digest("hex").slice(0, 12);
      const urls = [...precache].sort();

      const swCode = `const CACHE_PREFIX = 'chess-notebook-';
const CACHE_NAME = 'chess-notebook-${version}';
const PRECACHE_URLS = ${JSON.stringify(urls, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isHtmlResponse = (res) =>
    (res.headers.get('content-type') || '').toLowerCase().includes('text/html');

  // SPA navigation: network-first so deployments update quickly, fallback to cached index.html offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok && isHtmlResponse(res)) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(() =>
          caches
            .match('/index.html')
            .then((cached) => cached || caches.match('/')),
        ),
    );
    return;
  }

  // Hashed Vite assets: cache-first, never cache or serve SPA HTML fallbacks
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached && !isHtmlResponse(cached)) return cached;
        if (cached && isHtmlResponse(cached)) {
          caches.open(CACHE_NAME).then((cache) => cache.delete(request));
        }
        return fetch(request).then((res) => {
          if (res.ok && !isHtmlResponse(res)) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            return res;
          }
          if (res.ok && isHtmlResponse(res)) {
            return new Response('', { status: 404, statusText: 'Not Found' });
          }
          return res;
        });
      }),
    );
    return;
  }

  // Guide files: network-first so deployed GUIDE.md updates show immediately, fallback to cache offline
  if (url.pathname.startsWith('/guides/')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok && !isHtmlResponse(res)) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request)),
    );
    return;
  }

  // Other same-origin static files (icons, manifest, optional pack files): stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          if (res.ok && !isHtmlResponse(res)) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    }),
  );
});
`;

      fs.writeFileSync(path.join(outDir, "sw.js"), swCode, "utf8");
    },
  };
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [react(), offlineServiceWorkerPlugin()],
});
