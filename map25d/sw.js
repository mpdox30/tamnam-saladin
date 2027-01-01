// Offline support for the 2.5D prototype.
// Own files: network first (the prototype changes often), cached copy when offline. Query strings (?v=) are ignored for the cache key.
// Fonts: cached after first use. Imagery (Esri), radar (RainViewer) and live station data (Supabase) are never cached here: they need the network.
const VER = 's25three-v9';
const SHELL = ["./", "index.html", "app.js", "engine.js", "ground.js","perf.js","reflect.js","grass.js", "lib/three/addons/math/SimplexNoise.js", "lib/three/addons/objects/Sky.js", "lib/three/addons/postprocessing/EffectComposer.js", "lib/three/addons/postprocessing/GTAOPass.js", "lib/three/addons/postprocessing/MaskPass.js", "lib/three/addons/postprocessing/OutputPass.js", "lib/three/addons/postprocessing/Pass.js", "lib/three/addons/postprocessing/RenderPass.js", "lib/three/addons/postprocessing/SMAAPass.js", "lib/three/addons/postprocessing/ShaderPass.js", "lib/three/addons/shaders/CopyShader.js", "lib/three/addons/shaders/GTAOShader.js", "lib/three/addons/shaders/OutputShader.js", "lib/three/addons/shaders/PoissonDenoiseShader.js", "lib/three/addons/shaders/SMAAShader.js", "lib/three/addons/utils/BufferGeometryUtils.js", "content.js", "scene3d.js", "models.js", "gauge.js", "extras.js", "trees.js", "houses.js", "dryer.js", "museum.js", "boat.js", "greenhouse.js", "piers.js", "life.js", "life_models.js", "lotus.js", "wanna.js", "atmos.js", "ambient.js", "manifest.webmanifest", "lib/three/three.module.min.js", "lib/three/three.core.min.js", "data/buildings.geojson", "data/landcover.geojson", "data/landmarks.json", "data/life.json", "data/env.json","data/ground_holes.json", "data/lines.geojson", "data/rail.geojson", "data/roads.geojson", "data/royal_land.geojson", "data/trees.json", "data/water.geojson", "photos/aerator.jpg", "photos/canal_boat.jpg", "photos/canal_east.jpg", "photos/canal_market.jpg", "photos/canal_west.jpg", "photos/dredge.jpg", "photos/lily_sala.jpg", "photos/lotus_bloom.jpg", "photos/lotus_field.jpg", "photos/lotus_sala.jpg", "photos/market_shed.jpg", "photos/sala_red.jpg", "photos/telemetry.jpg", "photos/victoria.jpg", "photos/wanna_aerial.jpg", "photos/wanna_channel.jpg", "photos/wanna_lemongrass.jpg", "photos/wanna_noni.jpg", "photos/wanna_pipes.jpg", "photos/wanna_rice.jpg", "photos/wanna_visit.jpg", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png"];
self.addEventListener('install', e => { e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !k.startsWith(VER)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === self.location.origin) {
    const key = u.origin + u.pathname;
    e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(VER).then(c => c.put(key, cp)); } return res; })
      .catch(() => caches.match(key).then(m => m || caches.match(r, {ignoreSearch: true})).then(m => m || (r.mode === 'navigate' ? caches.match(self.location.origin + self.location.pathname.replace(/sw\.js$/, 'index.html')) : Response.error()))));
  } else if (FONTS.test(r.url)) {
    e.respondWith(caches.open(VER + '-fonts').then(c => c.match(r).then(m => m || fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }))));
  }
});
