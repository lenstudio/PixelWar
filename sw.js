// Keep this version in sync with the versioned stylesheet/module URLs in index.html.
const CACHE_PREFIX = 'archer-duel-3d-assets-';
const APP_VERSION = '202612231350';
const CACHE_NAME = `${CACHE_PREFIX}v${APP_VERSION}`;
const AUDIO_VERSION = '202612221811';
const SCOPE = self.registration.scope;
const INDEX = new URL('./index.html', SCOPE).href;

const CORE_SHELL = [
  './index.html',
  './manifest.webmanifest',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/fonts/silkscreen-400.woff2',
  './assets/fonts/silkscreen-700.woff2',
  './assets/fonts/dseg7-classic-700.woff2',
  './assets/fonts/noto-sans-sc-400-1.woff2',
  './assets/fonts/noto-sans-sc-400-2.woff2',
  './assets/fonts/noto-sans-sc-400-3.woff2',
  './assets/fonts/noto-sans-sc-700-1.woff2',
  './assets/fonts/noto-sans-sc-700-2.woff2',
  './assets/fonts/noto-sans-sc-700-3.woff2',
  './assets/vendor/three/three.module.min.js',
  './assets/vendor/three/addons/controls/OrbitControls.js',
  ...['audio.js', 'constants.js', 'icons.js', 'main.js', 'models3d.js', 'scene3d.js',
    'simulation.js', 'ui.js', 'vfx3d.js', 'styles.css'].map((file) => `./src/${file}?v=${APP_VERSION}`),
];

const OFFLINE_AUDIO = [
  'arrow_draw', 'arrow_release_1', 'arrow_release_2', 'arrow_release_3', 'arrow_release_4',
  'hit', 'headshot', 'shield_block', 'hoofbeat', 'charge_shout',
  'explosion_1', 'explosion_2', 'explosion_3', 'explosion_4',
  'crater_1', 'crater_2', 'crater_3', 'crater_4', 'thunder', 'lightning', 'heal',
  'ward', 'strategy', 'catapult_fire', 'dragon_fire', 'unit_die', 'round_win',
  'game_over', 'volley_boost', 'gust_shift',
].map((name) => `./assets/sfx/${name}.mp3?v=${AUDIO_VERSION}`);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_SHELL.map((path) => new Request(new URL(path, SCOPE), { cache: 'reload' })));
    // The game remains installable if an optional audio asset is temporarily unavailable.
    await Promise.allSettled(OFFLINE_AUDIO.map(async (path) => {
      const request = new Request(new URL(path, SCOPE), { cache: 'reload' });
      await cache.add(request);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function rangeResponse(response, range) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return null;
  const content = await response.blob();
  const size = content.size;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  headers.delete('Content-Encoding');
  if (start > end || start >= size) {
    headers.set('Content-Range', `bytes */${size}`);
    headers.set('Content-Length', '0');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(content.slice(start, end + 1), { status: 206, headers });
}

async function storeResponse(cache, request, response) {
  if (response.status === 200) {
    await cache.put(request.url, response);
  } else if (response.status === 206) {
    // A single open-ended media request commonly returns the complete file as 206.
    // Cache it as a full response so later offline requests can read any byte range.
    const range = /^bytes 0-(\d+)\/(\d+)$/.exec(response.headers.get('Content-Range') || '');
    if (!range || Number(range[1]) + 1 !== Number(range[2])) return;
    const body = await response.blob();
    if (body.size !== Number(range[2])) return;
    const headers = new Headers(response.headers);
    headers.delete('Content-Range');
    headers.delete('Content-Encoding');
    headers.set('Content-Length', String(body.size));
    await cache.put(request.url, new Response(body, { status: 200, headers }));
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;
  const url = new URL(request.url);
  const relative = url.pathname.slice(new URL(SCOPE).pathname.length);
  if (request.mode === 'navigate' && (relative === '' || relative === 'index.html')) {
    // The HTML and versioned code are installed together, including on offline launches.
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) =>
      await cache.match(INDEX) || fetch(request)));
    return;
  }
  if (!(relative.startsWith('assets/') || relative.startsWith('src/') || relative === 'manifest.webmanifest')) return;

  const cacheWork = [];
  const responsePromise = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const range = request.headers.get('Range');
    const cached = await cache.match(request.url);
    if (cached) {
      if (!range) return cached;
      const partial = await rangeResponse(cached, range);
      if (partial) return partial;
    }
    const response = await fetch(request);
    if (response.status === 200 || response.status === 206) {
      cacheWork.push(storeResponse(cache, request, response.clone()).catch(() => {}));
    }
    return response;
  })();
  event.respondWith(responsePromise);
  event.waitUntil(responsePromise.then(() => Promise.all(cacheWork)).catch(() => {}));
});
