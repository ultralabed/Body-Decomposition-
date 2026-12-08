// Service worker: lets the app open without a network connection after the
// first visit. The page, code, styles and text are asked from the network first
// (so a returning visitor sees today's version, not the one before), and the
// cached copy answers when the network is down or slower than 3 seconds. The
// large model files answer from the cache at once and are refreshed behind.

const CACHE = 'body-decomposition-v28';
const SHELL = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icons/icon.svg',
  'js/main.js', 'js/core.js', 'js/ui.js', 'js/catalog.js', 'js/motion.js', 'js/attach.js', 'js/quiz.js', 'js/i18n.js',
  'vendor/three.module.min.js', 'vendor/OrbitControls.js', 'vendor/GLTFLoader.js', 'vendor/BufferGeometryUtils.js', 'vendor/meshopt_decoder.module.js', 'vendor/meshopt_decoder_reference.js',
  'data/anatomy.json', 'data/text-zh.json', 'data/text-en.json', 'data/guides.json', 'data/stretches.json', 'data/landmarks.json', 'models/manifest.json', 'models/skeleton.glb', 'models/muscles.glb', 'models/other.glb', 'models/extra.glb',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

const FRESH_FIRST = /(\/|\.html|\.js|\.css|\.json|\.webmanifest)$/;

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (FRESH_FIRST.test(url.pathname)) {
    e.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(req, { ignoreSearch: true });
        // 'no-cache': ask the server whether the file changed (a short "not modified" when it did
        // not), instead of taking the browser's own copy, which may be minutes old.
        const net = fetch(url.href, { cache: 'no-cache' }).then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        });
        if (!cached) return net;
        // a server error (or no network) gets the cached copy too
        return Promise.race([net.then((res) => (res.ok ? res : cached)).catch(() => cached), new Promise((r) => setTimeout(() => r(cached), 3000))]);
      }),
    );
    return;
  }
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const fresh = fetch(req).then((res) => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => cached);
      return cached || fresh;
    }),
  );
});
