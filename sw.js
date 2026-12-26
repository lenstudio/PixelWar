const CACHE_PREFIX = 'archer-duel-3d-assets-';
const CACHE_NAME = `${CACHE_PREFIX}live`;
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
  './assets/fonts/noto-sans-sc-hud.woff2',
  './assets/vendor/three/three.module.min.js',
  './assets/vendor/three/addons/controls/OrbitControls.js',
  ...['audio.js', 'balance-rules.js', 'commanders.css', 'commanders.js', 'commander-ai.js',
    'commander-avatars3d.js', 'commander-castles3d.js', 'commander-runtime.js', 'constants.js',
    'icons.js', 'main.js', 'models3d.js', 'scene3d.js',
    'simulation.js', 'ui.js', 'vfx3d.js', 'styles.css',
    'simulation/combat.js', 'simulation/dragon.js', 'simulation/economy.js', 'simulation/projectiles.js',
    'simulation/state.js', 'simulation/strategies.js', 'simulation/terrain.js', 'simulation/units.js',
    'simulation/weather.js', 'models3d/castle-base.js', 'models3d/castle-builder-kit.js', 'models3d/castle-profiles.js',
    'models3d/castle-themes-a.js', 'models3d/castle-themes-b.js', 'models3d/castle-update.js', 'models3d/dragon-boss.js',
    'models3d/palette-textures.js', 'models3d/projectiles.js', 'models3d/props-siege.js', 'models3d/unit-factory.js',
    'models3d/unit-update.js', 'models3d/units-melee.js', 'models3d/units-special.js', 'models3d/voxel-primitives.js',
    'scene3d/atmosphere.js', 'scene3d/camera.js', 'scene3d/constants.js', 'scene3d/entities.js',
    'scene3d/environment.js', 'scene3d/scenery-arena.js', 'scene3d/scenery-details.js', 'scene3d/scoreboard.js',
    'scene3d/textures.js', 'scene3d/world-life.js', 'vfx3d/atmosphere.js', 'vfx3d/dragon-vfx.js',
    'vfx3d/events.js', 'vfx3d/impacts.js', 'vfx3d/primitives.js', 'vfx3d/projectiles.js',
    'vfx3d/textures.js', 'commanders/ai-formations.js', 'commanders/ai-planner.js', 'commanders/ai-profiles-arcane.js',
    'commanders/ai-profiles-martial.js', 'commanders/ai-snapshot.js', 'commanders/roster-arcane.js', 'commanders/roster-martial.js',
    'commanders/hero-ai.js', 'commanders/runtime-events.js', 'commanders/runtime-helpers.js', 'commanders/runtime-modifiers.js', 'commanders/runtime-skills.js',
    'commanders/runtime-specs.js', 'commanders/svg.js', 'ui/codex.js', 'ui/commander-select.js', 'ui/dock.js',
    'ui/hud.js', 'ui/overlays.js', 'ui/shared.js'].map((file) => `./src/${file}`),
];

const OFFLINE_AUDIO = [
  'arrow_draw', 'arrow_release_1', 'arrow_release_2', 'arrow_release_3', 'arrow_release_4',
  'hit', 'headshot', 'shield_block_1', 'shield_block_2', 'shield_block_3', 'hoofbeat', 'charge_shout',
  'explosion_1', 'explosion_2', 'explosion_3', 'explosion_4',
  'crater_1', 'crater_2', 'crater_3', 'crater_4', 'thunder', 'lightning', 'heal',
  'ward', 'strategy', 'catapult_fire', 'dragon_fire', 'dragon_fire_2', 'unit_die_1', 'unit_die_2', 'unit_die_3', 'unit_die_4', 'unit_die_5', 'round_win',
  'game_over', 'volley_boost', 'gust_shift', 'gust_shift_1', 'gust_shift_2', 'rain_1', 'rain_2', 'magic_cast', 'element_impact', 'troll_attack', 'earth_rumble_1', 'earth_rumble_2', 'earth_rumble_3',
  'strategy_strong_bow', 'strategy_fire_arrow', 'strategy_iron_wall', 'strategy_iron_cavalry',
  'strategy_dragon_rage', 'strategy_air_control', 'strategy_recruit', 'strategy_fortify',
  'strategy_recover', 'strategy_all_attack', 'strategy_ice_arrow', 'strategy_poison_arrow',
  'strategy_summon_troll', 'strategy_repair', 'strategy_ambush', 'strategy_stakes',
  'strategy_dragon_harpoon', 'strategy_fire_wall', 'strategy_sky_punish',
  'cleanse', 'ice_thaw', 'dragon_grab', 'dragon_land', 'stand_land', 'dragon_fire_impact',
  'dragon_swoop', 'dragon_slayer', 'castle_hit', 'castle_fire_rain',
  'strategy_holy_heal', 'strategy_magic_shield', 'strategy_hurricane', 'strategy_arrow_rain',
  'strategy_thunder', 'strategy_rain_dance', 'strategy_earth_shift',
  'cmd_shield', 'cmd_sanctuary', 'cmd_fortify', 'cmd_awaken', 'cmd_snipe', 'cmd_fire_wall',
  'cmd_freeze', 'cmd_poison_cloud', 'cmd_charge', 'cmd_recruit', 'cmd_blitz', 'cmd_wind',
  'cmd_thunder', 'cmd_dragon_dive', 'cmd_star_circle', 'cmd_troll_frenzy', 'cmd_dice',
  'cmd_mirror', 'cmd_blood_rage', 'cmd_phalanx', 'cmd_arcane_curtain',
  'role_level_up_2', 'role_level_up_3',
  'weather_clear', 'weather_rain', 'weather_storm', 'weather_meteor',
  'weather_snow', 'weather_tornado', 'weather_dragon', 'weather_earthquake',
  'airdrop_incoming', 'airdrop_land', 'airdrop_captured', 'upgrade_done', 'recruit_start',
  'craftsman_repair', 'ice_freeze', 'poison_apply', 'troll_ram', 'cover_break', 'catapult_destroy',
  'boss_swoop_telegraph', 'boss_swoop_dive', 'boss_swoop_lift', 'boss_breath_windup', 'boss_death_roar',
  'tornado_spawn', 'tornado_lift', 'meteor_fall', 'stand_throw', 'troll_grab_throw', 'troll_slam',
  'earth_wall_rise', 'dragon_rider_dive', 'cavalry_impact', 'mage_shield_cast', 'priest_buff',
  'forest_sign_fly', 'forest_sign_break',
].map((name) => `./assets/sfx/${name}.mp3`);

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
  if (relative.startsWith('admin/')) return;
  if (request.mode === 'navigate' && (relative === '' || relative === 'index.html' || relative === 'commanders.html')) {
    const targetUrl = relative === 'commanders.html' ? request.url : INDEX;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(targetUrl, { cache: 'no-cache' });
        if (response.ok) await cache.put(targetUrl, response.clone());
        return response;
      } catch {
        return await cache.match(targetUrl) || Response.error();
      }
    })());
    return;
  }
  if (relative.startsWith('src/') || relative === 'manifest.webmanifest') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request.url, { cache: 'no-cache' });
        if (response.ok) await cache.put(request.url, response.clone());
        return response;
      } catch {
        return await cache.match(request.url) || Response.error();
      }
    })());
    return;
  }
  if (!relative.startsWith('assets/')) return;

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
