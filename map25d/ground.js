// Ground for the Three.js scene: one mesh at height 0 with real holes where the canal, ponds and ditches are (the water and its banks sit below),
// textured through three nested "clipmap" canvases around the view: fine near the camera, coarse far away.
// Two sources: 'sat' = Esri World Imagery tiles loaded live (never stored on the device, as before), 'map' = the project's own layers drawn like the flat map.
// An optional second imagery set (Esri Wayback, old photos) blends over the current imagery.
import * as THREE from 'three';

const N = 2048;                                        // canvas size of each level
const LEVELS = [{size: 420, tz: 19}, {size: 1700, tz: 18}, {size: 7000, tz: 15}];
const SAT_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const lon2t = (lon, z) => (lon + 180) / 360 * 2 ** z;
const lat2t = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
const t2lon = (x, z) => x / 2 ** z * 360 - 180;
const t2lat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / 2 ** z; return 180 / Math.PI * Math.atan(.5 * (Math.exp(n) - Math.exp(-n))); };

/* ---------- tile cache shared by both imagery sets ---------- */
const CACHE = new Map();   // url -> {img, ok, waiters}
function loadTile(url, cb) {
  let e = CACHE.get(url);
  if (e) { if (e.ok) cb(e.img); else if (e.waiters) e.waiters.push(cb); return; }
  e = {img: new Image(), ok: false, waiters: [cb]}; CACHE.set(url, e); e.img.crossOrigin = 'anonymous'; e.img.decoding = 'async';
  e.img.onload = () => { e.ok = true; const w = e.waiters; e.waiters = null; w.forEach(f => f(e.img)); if (CACHE.size > 900) { for (const k of CACHE.keys()) { if (CACHE.size < 700) break; if (CACHE.get(k).ok) CACHE.delete(k); } } };
  e.img.onerror = () => { e.waiters = null; CACHE.delete(url); GROUND_ERR.n++; GROUND_ERR.cb && GROUND_ERR.cb(url); };
  e.img.src = url;
}
export const GROUND_ERR = {n: 0, cb: null};

export function createGround({engine, env, holes = null, toLocal, LL, draw}) {
  const {scene} = engine;
  /* ---------- geometry: a 7 km square with the water cut out (islands inside ponds come back as their own shapes) ---------- */
  const B = 3600, outer = new THREE.Shape([new THREE.Vector2(-B, -B), new THREE.Vector2(B, -B), new THREE.Vector2(B, B), new THREE.Vector2(-B, B)]);
  const islands = [];
  // holes = the union of all water shapes (data/ground_holes.json, prepared offline): the canal, ponds and the farm ditch touch each other, and overlapping
  // holes made the triangulation fail, leaving solid ground over part of the water (Khun Wanna's house pond, Jan 2027)
  for (const w of holes || env.water) { outer.holes.push(new THREE.Path(w.o.map(q => new THREE.Vector2(q[0], q[1])))); for (const h of w.h || []) islands.push(new THREE.Shape(h.map(q => new THREE.Vector2(q[0], q[1])))); }
  const geo = new THREE.ShapeGeometry([outer, ...islands], 1); geo.rotateX(-Math.PI / 2); geo.computeVertexNormals();

  /* ---------- clipmap levels ---------- */
  const mkLevel = (L, overlay) => { const cv = document.createElement('canvas'); cv.width = cv.height = N; const ctx = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = engine.renderer.capabilities.getMaxAnisotropy(); tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
    return {...L, cv, ctx, tex, x0: 0, y0: 0, gen: 0, overlay, dirtyAt: 0, pending: false}; };
  const base = LEVELS.map(L => mkLevel(L, false)), over = LEVELS.map(L => mkLevel(L, true));
  const U = {uTex: {value: base.map(l => l.tex)}, uRect: {value: base.map(() => new THREE.Vector4(0, 0, 1, 1))},
    uWb: {value: over.map(l => l.tex)}, uWbRect: {value: over.map(() => new THREE.Vector4(0, 0, 1, 1))}, uWbOp: {value: 0}, uTint: {value: new THREE.Vector3(1, 1, 1)}, uSat: {value: 1}};
  // The aerial photo already contains the sun's light and shadows, so the ground is not lit again: it shows the photo (or the drawn map) as it is,
  // darkened only where the 3D models cast their real sun shadows (same shadow map as the models), plus the distance haze.
  U.uShadowK = {value: .52}; U.uCloud = {value: null}; U.uCloudOff = {value: new THREE.Vector2()}; U.uCloudK = {value: 0}; U.uCloudTile = {value: 1400};
  const SL = THREE.ShaderLib.shadow;
  const mat = new THREE.ShaderMaterial({name: 'GroundClipmap', lights: true, fog: true, side: THREE.DoubleSide,   // both sides: in the water's mirror the ground must still hide the sky behind the banks
    uniforms: THREE.UniformsUtils.merge([SL.uniforms]),
    vertexShader: 'varying vec3 vGW;\n' + SL.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGW = (modelMatrix * vec4(transformed, 1.0)).xyz;'),
    fragmentShader: `varying vec3 vGW; uniform sampler2D uTex[3]; uniform vec4 uRect[3]; uniform sampler2D uWb[3]; uniform vec4 uWbRect[3]; uniform float uWbOp, uSat, uShadowK, uCloudK, uCloudTile; uniform vec3 uTint; uniform sampler2D uCloud; uniform vec2 uCloudOff;
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <logdepthbuf_pars_fragment>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      float inL(vec2 uv) { vec2 e = min(uv, 1.0 - uv); return clamp(min(e.x, e.y) * 14.0, 0.0, 1.0); }
      vec4 pick(vec2 p, sampler2D t0, sampler2D t1, sampler2D t2, vec4 r0, vec4 r1, vec4 r2) {
        vec2 u0 = (p - r0.xy) / r0.zw, u1 = (p - r1.xy) / r1.zw, u2 = (p - r2.xy) / r2.zw;
        vec4 c = texture2D(t2, u2);
        float k1 = inL(u1); if (k1 > 0.0) c = mix(c, texture2D(t1, u1), k1);
        float k0 = inL(u0); if (k0 > 0.0) c = mix(c, texture2D(t0, u0), k0);
        return c; }
      void main() {
        #include <logdepthbuf_fragment>
        vec2 gp = vec2(vGW.x, -vGW.z);
        vec4 gc = pick(gp, uTex[0], uTex[1], uTex[2], uRect[0], uRect[1], uRect[2]);
        if (uWbOp > 0.0) { vec4 wc = pick(gp, uWb[0], uWb[1], uWb[2], uWbRect[0], uWbRect[1], uWbRect[2]); gc.rgb = mix(gc.rgb, wc.rgb, wc.a * uWbOp); }
        float lum = dot(gc.rgb, vec3(.2126, .7152, .0722)); vec3 c = mix(vec3(lum), gc.rgb, uSat) * uTint;
        float sh = getShadowMask(); if (uCloudK > 0.0) sh = min(sh, 1.0 - uCloudK * texture2D(uCloud, gp / uCloudTile + uCloudOff).r / (1.0 - uShadowK));
        c *= mix(uShadowK, 1.0, clamp(sh, 0.0, 1.0));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`});
  Object.assign(mat.uniforms, U);
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'ground'; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = -10; scene.add(mesh);

  /* ---------- drawing ---------- */
  let mode = 'sat', wbUrl = null, gen = 0;
  const toCanvas = (l, x, y) => [(x - l.x0) / l.size * N, (l.y0 + l.size - y) / l.size * N];
  function flush(l) { const now = performance.now(); if (now - l.dirtyAt > 140) { l.dirtyAt = now; l.tex.needsUpdate = true; engine.triggerRepaint(); } else if (!l.pending) { l.pending = true; setTimeout(() => { l.pending = false; l.dirtyAt = performance.now(); l.tex.needsUpdate = true; engine.triggerRepaint(); }, 160); } }
  function drawTileInto(l, img, z, tx, ty) {   // affine: tile pixels -> canvas pixels (the local frame is a fitted UTM, a hair rotated from web mercator)
    const nw = toLocal(t2lon(tx, z), t2lat(ty, z)), ne = toLocal(t2lon(tx + 1, z), t2lat(ty, z)), sw = toLocal(t2lon(tx, z), t2lat(ty + 1, z));
    const a = toCanvas(l, ...nw), b = toCanvas(l, ...ne), c = toCanvas(l, ...sw), k = 1 / 256, ov = .6 / 256;  // tiny overlap hides hairline seams
    l.ctx.setTransform((b[0] - a[0]) * k, (b[1] - a[1]) * k, (c[0] - a[0]) * k, (c[1] - a[1]) * k, a[0], a[1]);
    l.ctx.drawImage(img, -ov * 256 * .5, -ov * 256 * .5, 256 * (1 + ov), 256 * (1 + ov)); l.ctx.setTransform(1, 0, 0, 1, 0, 0); }
  function fillTiles(l, url, coarser) {
    const g = l.gen, z = l.tz;
    const corners = [[l.x0, l.y0], [l.x0 + l.size, l.y0], [l.x0, l.y0 + l.size], [l.x0 + l.size, l.y0 + l.size]].map(([x, y]) => LL(x, y));
    const xs = corners.map(c => lon2t(c[0], z)), ys = corners.map(c => lat2t(c[1], z));
    const x0 = Math.floor(Math.min(...xs)), x1 = Math.floor(Math.max(...xs)), y0 = Math.floor(Math.min(...ys)), y1 = Math.floor(Math.max(...ys));
    // nearest tiles first
    const cxT = (x0 + x1) / 2, cyT = (y0 + y1) / 2, list = [];
    for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) list.push([tx, ty, (tx - cxT) ** 2 + (ty - cyT) ** 2]);
    list.sort((a, b) => a[2] - b[2]);
    for (const [tx, ty] of list) loadTile(url.replace('{z}', z).replace('{x}', tx).replace('{y}', ty), img => { if (l.gen !== g) return; drawTileInto(l, img, z, tx, ty); flush(l); });
  }
  function redraw(l, i, arr) {
    l.gen = ++gen; const ctx = l.ctx; ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (l.overlay) ctx.clearRect(0, 0, N, N);
    else if (mode === 'sat') { ctx.fillStyle = '#5b6b4c'; ctx.fillRect(0, 0, N, N);
      const c = arr[i + 1]; if (c && c.gen) { const a = toCanvas(l, c.x0, c.y0 + c.size), sz = c.size / l.size * N; ctx.drawImage(c.cv, a[0], a[1], sz, sz); } }   // start from the coarser level: no blank squares while tiles arrive
    else draw(ctx, (x, y) => toCanvas(l, x, y), N / l.size);
    (l.overlay ? U.uWbRect : U.uRect).value[i].set(l.x0, l.y0, l.size, l.size); l.tex.needsUpdate = true;
    if (l.overlay) { if (wbUrl) fillTiles(l, wbUrl); } else if (mode === 'sat') fillTiles(l, SAT_URL);
    engine.triggerRepaint();
  }
  // keep each level centred on what the camera looks at (a point a little below the screen centre: the near half of the view needs the detail)
  function recentre(force = false) {
    const W = engine.width, H = engine.height, f = engine.groundAt(W / 2, H * .62) || engine.getLocal();
    [base, over].forEach((arr, k) => { if (k === 1 && !wbUrl) return;
      for (let i = arr.length - 1; i >= 0; i--) { const l = arr[i], step = i === 2 ? 900 : l.size / 8;
        const nx = Math.round((f[0] - l.size / 2) / step) * step, ny = Math.round((f[1] - l.size / 2) / step) * step;
        const moved = Math.abs(nx - l.x0) > (i === 2 ? 0 : l.size * .2) || Math.abs(ny - l.y0) > (i === 2 ? 0 : l.size * .2);
        if (force || moved || !l.gen) { l.x0 = nx; l.y0 = ny; redraw(l, i, arr); } } });
  }
  let rT = 0;
  engine.on('move', () => { const t = performance.now(); if (t - rT > 300) { rT = t; recentre(); } });
  engine.on('moveend', () => recentre());

  return {mesh, U,
    setMode(m) { mode = m; recentre(true); },
    get mode() { return mode; },
    setWayback(url, op = 1) { wbUrl = url; U.uWbOp.value = url ? op : 0; if (url) { over.forEach(l => l.gen = 0); recentre(); } engine.triggerRepaint(); },
    setWaybackOpacity(op) { if (wbUrl) U.uWbOp.value = op; engine.triggerRepaint(); },
    setLook({tint = [1, 1, 1], sat = 1} = {}) { U.uTint.value.set(...tint); U.uSat.value = sat; engine.triggerRepaint(); },
    refresh: () => recentre(true), recentre};
}

/* ---------- map mode: the project's own layers, drawn like the flat map (patterns at real-world scale) ---------- */
export function makeMapDrawer({layers, patterns, toLocal}) {
  for (const fc of Object.values(layers)) for (const f of fc.features) { const g = f.geometry; if (!g) continue; const cv = c => typeof c[0] === 'number' ? toLocal(c[0], c[1]) : c.map(cv); g.coordinates = cv(g.coordinates); }
  const patCanvas = {};
  for (const [k, im] of Object.entries(patterns)) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); patCanvas[k] = c; }
  const PAT_M = {bg: 9, field: 9, garden: 9, dyke: 9, land: 9, rice: 6, lotusPat: 10, pondPat: 10};   // metres covered by one pattern tile
  return function draw(ctx, P, ppm) {
    const pat = k => { const c = patCanvas[k]; if (!c) return '#e3e9da'; const p = ctx.createPattern(c, 'repeat'); const s = PAT_M[k] * ppm / c.width; p.setTransform(new DOMMatrix([s, 0, 0, s, 0, 0])); return p; };
    const path = rings => { ctx.beginPath(); for (const r of rings) r.forEach((q, i) => { const [x, y] = P(q[0], q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); };
    const polys = g => g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    const lines = g => g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = pat('bg'); ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const fillK = (fc, test, style, stroke) => { for (const f of fc.features) { if (!test(f.properties)) continue; for (const rings of polys(f.geometry)) { path(rings); ctx.fillStyle = typeof style === 'function' ? style(f.properties) : style; ctx.fill('evenodd'); if (stroke) { ctx.strokeStyle = stroke[0]; ctx.lineWidth = stroke[1]; ctx.stroke(); } } } };
    const LC = {plaza: '#c97a68', promenade: '#c98a72'};
    fillK(layers.lc, p => p.k in LC || !['field', 'garden', 'dyke', 'land', 'rice'].includes(p.k), p => LC[p.k] || '#e8edde');
    fillK(layers.lc, p => ['field', 'garden', 'dyke', 'land'].includes(p.k), p => pat(p.k));
    fillK(layers.lc, p => p.k === 'rice', () => pat('rice'));
    fillK(layers.water, p => p.k === 'lotus', () => pat('lotusPat')); fillK(layers.water, p => p.k === 'lotusOrn', () => pat('pondPat'));
    fillK(layers.roads, () => true, p => p.k === 'maj' ? '#ffffff' : '#fbf8f0', ['#d4ccba', Math.max(1, .25 * ppm)]);
    const stroke = (fc, test, col, wm, dash, cap = 'butt') => { for (const f of fc.features) { if (!test(f.properties)) continue; for (const l of lines(f.geometry)) { ctx.beginPath(); l.forEach((q, i) => { const [x, y] = P(q[0], q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, wm * ppm); ctx.lineCap = cap; ctx.lineJoin = 'round'; ctx.setLineDash(dash ? dash.map(d => d * wm * ppm) : []); ctx.stroke(); } } ctx.setLineDash([]); };
    stroke(layers.rail, () => true, '#6f747c', 2.2); stroke(layers.rail, () => true, '#f4f4f0', .9, [2, 2]);
    stroke(layers.lines, p => p.k === 'promenade', '#c97a68', 2.8); stroke(layers.lines, p => p.k === 'path', '#dccb9e', 2, null, 'round');
  };
}
