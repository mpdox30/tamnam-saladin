// Ban Saladin 2.5D — Three.js engine that replaces MapLibre: camera with the same centre/zoom/pitch/bearing semantics (so shared links keep working),
// mouse/touch controls, fly/ease animations, physically based lighting (sky, image-based light, sun shadows), ambient occlusion and tone mapping.
// Local frame (as everywhere in this project): x = east metres, y = north metres from the museum; three.js space: (x, height, -y).
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {Sky} from 'three/addons/objects/Sky.js';

export const K = 76010;                 // metres per pixel at zoom 0 (512-px tiles) at this latitude, as in the MapLibre version
const FOV = 36.87;                      // MapLibre's vertical field of view: camera distance = 1.5 × viewport height (in metres at the zoom)
const RAD = Math.PI / 180;
const mpp = z => K / 2 ** z;

// cubic-bezier easing (MapLibre's default "ease" is 0.25, 0.1, 0.25, 1)
function bezier(p1x, p1y, p2x, p2y) {
  const cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx, cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
  const sx = t => ((ax * t + bx) * t + cx) * t, sy = t => ((ay * t + by) * t + cy) * t, dx = t => (3 * ax * t + 2 * bx) * t + cx;
  return x => { let t = x; for (let i = 0; i < 8; i++) { const e = sx(t) - x; if (Math.abs(e) < 1e-6) break; const d = dx(t); if (Math.abs(d) < 1e-6) break; t -= e / d; } return sy(Math.min(1, Math.max(0, t))); };
}
const EASE = bezier(.25, .1, .25, 1);
const wrap180 = a => ((a + 540) % 360) - 180;

export function createEngine({container, toLocal, LL, high = false, test = false, bounds = 3200, minZoom = 13, maxZoom = 21, maxPitch = 85}) {
  /* ---------- renderer ---------- */
  const renderer = new THREE.WebGLRenderer({antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: test, stencil: false});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = .92;
  renderer.info.autoReset = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = true;   // per light: the sun's map is redrawn only when the view settles, the moving-things map every frame
  const canvas = renderer.domElement; canvas.className = 'gl'; canvas.tabIndex = 0; container.appendChild(canvas);
  let resScale = 1;
  // high: drawn at 1.25x the screen's pixels and scaled down (supersampling: smoother edges, steadier leaves and cables), capped at ~4.6 million pixels
  const pr = () => resScale * (high ? Math.min(2.5, Math.max(1, devicePixelRatio) * 1.25, Math.max(1, Math.sqrt(4.6e6 / Math.max(1, container.clientWidth * container.clientHeight))))
    : Math.min(1.5, Math.max(1, devicePixelRatio), Math.sqrt(2.2e6 / Math.max(1, container.clientWidth * container.clientHeight))));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000);

  /* ---------- sky, image-based light, sun, fog ---------- */
  const sky = new Sky(); sky.scale.setScalar(1); sky.material.depthWrite = false; sky.frustumCulled = false; sky.renderOrder = -100;
  const SU = sky.material.uniforms; SU.turbidity.value = 3.2; SU.rayleigh.value = 1.15; SU.mieCoefficient.value = .0045; SU.mieDirectionalG.value = .8;
  scene.add(sky);
  const sunDir = new THREE.Vector3(-.548, .743, .384).normalize();
  const sun = new THREE.DirectionalLight(0xfff4e4, 3.1); sun.castShadow = true; scene.add(sun, sun.target);
  const SM = high ? (renderer.capabilities.maxTextureSize >= 16384 ? 8192 : 4096) : 2048; sun.shadow.mapSize.set(SM, SM);   // 8192 px on strong graphics cards: sharper shadows sun.shadow.bias = -.0004; sun.shadow.normalBias = .07; sun.shadow.radius = 2.5;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 3000; sun.shadow.autoUpdate = false; sun.shadow.camera.layers.set(1);   // static casters are on layer 1
  // moving things (boats, cars, people, birds; layer 2) cast real shadows from a second, zero-intensity light that follows the view: its small shadow map is redrawn
  // every frame and darkens the ground and water (their shaders multiply every shadow map), so only the moving things are re-rendered each frame
  let dyn = null;
  /* three.js picks shadow casters by the MAIN camera's layers, not the shadow camera's, so each map filters its own casters here:
     a mesh draws into the sun's map only if it has layer 1 (static things; that map is redrawn only when the view settles)
     and into the moving-things map only if it has layer 2 (redrawn every frame). Others draw nothing (an empty draw range) for that map. */
  let shCut = -1;
  THREE.Object3D.prototype.onBeforeShadow = function (r, o, cam, shc, geo) { const L = shc === sun.shadow.camera ? 1 : dyn && shc === dyn.shadow.camera ? 2 : 0;
    if (L && !o.layers.isEnabled(L)) { shCut = geo.drawRange.count; geo.drawRange.count = 0; } };
  THREE.Object3D.prototype.onAfterShadow = function (r, o, cam, shc, geo) { if (shCut !== -1) { geo.drawRange.count = shCut; shCut = -1; } };
  if (high) { dyn = new THREE.DirectionalLight(0xffffff, 0); dyn.castShadow = true; dyn.shadow.mapSize.set(2048, 2048); dyn.shadow.camera.layers.set(2);
    dyn.shadow.bias = -.0006; dyn.shadow.normalBias = .04; dyn.shadow.radius = 2; dyn.shadow.intensity = .85; scene.add(dyn, dyn.target); }
  const hemi = new THREE.HemisphereLight(0xdfe9ff, 0x6f6a55, .35); scene.add(hemi);       // a little fill under the IBL (kept for the palette code)
  scene.fog = new THREE.Fog(0xdde8ee, 700, 3600);
  let envRT = null;
  function bakeEnv() {   // image-based light from the sky itself, so shaded sides pick up blue sky and the ground bounce
    const pm = new THREE.PMREMGenerator(renderer); const s = new THREE.Scene(); const sk = new Sky(); sk.scale.setScalar(1000);
    for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) sk.material.uniforms[k].value = SU[k].value;
    sk.material.uniforms.sunPosition.value.copy(sunDir);
    const g = new THREE.Mesh(new THREE.CircleGeometry(900, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x6d7a55})); g.position.y = -1; s.add(sk, g);   // green-brown ground bounce
    envRT?.dispose(); envRT = pm.fromScene(s, 0, .1, 2000); pm.dispose();
    scene.environment = envRT.texture; scene.environmentIntensity = .5;
  }
  function setSun(d) { sunDir.copy(d).normalize(); SU.sunPosition.value.copy(sunDir); bakeEnv(); fitShadow(true); }

  /* ---------- post-processing: MSAA scene → ambient occlusion → tone mapping (+ SMAA on the lighter setting) ---------- */
  const rt = new THREE.WebGLRenderTarget(2, 2, {type: THREE.HalfFloatType, samples: high ? 4 : 0});
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  const aoHide = [];
  let aoCutList = null; const aoCut = () => aoCutList || (aoCutList = (() => { const out = []; scene.traverse(o => { if (o.isMesh && o.material && (o.material.alphaTest > 0 || o.material.transparent)) out.push(o); }); return out; })());           // heavy ground-cover groups kept out of the AO pre-pass (lotus carpets, rice) — they would double the cost for no visible gain
  if (high) { gtao = new GTAOPass(scene, camera, 2, 2); gtao.blendIntensity = .9;
    gtao.updateGtaoMaterial({radius: 1.6, distanceExponent: 1.6, thickness: 2.2, scale: 1.1, samples: 12, distanceFallOff: 1, screenSpaceRadius: false});
    gtao.updatePdMaterial({lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12});
    gtao.normalMaterial.side = THREE.DoubleSide;   // roofs and thin sheets are single planes drawn from both sides: without this the AO saw through them to what is underneath ("ghosts" on the market roofs)
    // leaf cards (alpha-tested) would be solid squares in the AO pre-pass (white/grey halos around bushes): keep them out of it, with the heavy ground covers
    const r0 = gtao.render.bind(gtao); gtao.render = (...a) => { const hide = aoHide.concat(aoCut()); const v = hide.map(o => o.visible); hide.forEach(o => o.visible = false); r0(...a); hide.forEach((o, i) => o.visible = v[i]); };
    const gs = gtao.setSize.bind(gtao); gtao.setSize = (w, h) => gs(Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(h / 2)));   // AO at half resolution (soft by nature; a quarter of the cost)
    composer.addPass(gtao); }
  composer.addPass(new OutputPass());
  let smaa = null; if (!high) { smaa = new SMAAPass(); composer.addPass(smaa); }

  /* ---------- camera state (same meaning as MapLibre) ---------- */
  const S = {cx: 0, cy: 0, zoom: 16, pitch: 0, bearing: 0};
  let W = 1, H = 1;
  const dist = (z = S.zoom) => 1.5 * H * mpp(z);                 // camera → centre distance in metres
  function clampState() { S.zoom = Math.min(maxZoom, Math.max(minZoom, S.zoom)); S.pitch = Math.min(maxPitch, Math.max(0, S.pitch)); S.bearing = wrap180(S.bearing);
    S.cx = Math.min(bounds, Math.max(-bounds, S.cx)); S.cy = Math.min(bounds, Math.max(-bounds, S.cy)); }
  const camLocal = new THREE.Vector3();           // camera position in local metres: x east, y north, z height
  function updateCamera() {
    const d = dist(), p = S.pitch * RAD, b = S.bearing * RAD, hx = Math.sin(b), hy = Math.cos(b);
    const h = Math.sin(p) * d; camLocal.set(S.cx - hx * h, S.cy - hy * h, Math.cos(p) * d);
    camera.position.set(camLocal.x, camLocal.z, -camLocal.y);
    camera.up.set(hx, 0, -hy).multiplyScalar(Math.cos(p)).add(new THREE.Vector3(0, Math.sin(p), 0)).normalize();
    camera.lookAt(S.cx, 0, -S.cy);
    camera.near = Math.min(20, Math.max(.35, camLocal.z * .04)); camera.far = Math.max(4500, d * 30);
    camera.aspect = W / H; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    sky.position.copy(camera.position); sky.scale.setScalar(camera.far * .8);
  }

  /* ---------- picking helpers ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function groundAt(px, py, h = 0) {   // screen px → local [x, y] on the plane at height h (null above the horizon)
    ndc.set(px / W * 2 - 1, -(py / H) * 2 + 1); ray.setFromCamera(ndc, camera); plane.constant = -h;
    if (!ray.ray.intersectPlane(plane, hit)) return null; return [hit.x, -hit.z]; }
  const tmp = new THREE.Vector3();
  function projectLocal(x, y, h = 0) { tmp.set(x, h, -y).project(camera); return {x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H, behind: tmp.z > 1}; }

  /* ---------- events ---------- */
  const EV = {};
  const on = (t, f) => { (EV[t] ??= new Set()).add(f); return api; }, off = (t, f) => { EV[t]?.delete(f); return api; };
  const once = (t, f) => { const g = (...a) => { off(t, g); f(...a); }; return on(t, g); };
  const emit = (t, e = {}) => EV[t]?.forEach(f => { try { f(e); } catch (err) { console.error(err); } });

  /* ---------- animations ---------- */
  let anim = null, moving = false, moveEndT = 0, dirty = true, lastKey = '';
  function stop() { anim = null; }
  function target(o) { const t = {...S};
    if (o.center) { const [x, y] = toLocal(o.center[0] ?? o.center.lng, o.center[1] ?? o.center.lat); t.cx = x; t.cy = y; }
    if (o.local) { t.cx = o.local[0]; t.cy = o.local[1]; }
    if (o.zoom != null) t.zoom = o.zoom; if (o.pitch != null) t.pitch = o.pitch; if (o.bearing != null) t.bearing = o.bearing;
    t.zoom = Math.min(maxZoom, Math.max(minZoom, t.zoom)); t.pitch = Math.min(maxPitch, Math.max(0, t.pitch)); return t; }
  function jumpTo(o) { stop(); Object.assign(S, target(o)); clampState(); touch(true); return api; }
  function easeTo(o) { const a = {...S}, b = target(o), db = wrap180(b.bearing - a.bearing), dur = o.duration ?? 500, ease = o.easing || EASE, t0 = performance.now();
    if (dur <= 0 || matchMedia('(prefers-reduced-motion: reduce)').matches && !o.essential) return jumpTo(o);
    anim = {step: now => { const k = Math.min(1, (now - t0) / dur), e = ease(k);
      S.cx = a.cx + (b.cx - a.cx) * e; S.cy = a.cy + (b.cy - a.cy) * e; S.zoom = a.zoom + (b.zoom - a.zoom) * e; S.pitch = a.pitch + (b.pitch - a.pitch) * e; S.bearing = a.bearing + db * e; return k < 1; }};
    touch(true); return api; }
  function flyTo(o) {   // van Wijk & Nuij smooth zoom-and-pan, as MapLibre's flyTo
    const a = {...S}, b = target(o), rho = o.curve ?? 1.42, rho2 = rho * rho, db = wrap180(b.bearing - a.bearing);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches && !o.essential) return jumpTo(o);
    const scale = 2 ** (b.zoom - a.zoom), w0 = Math.max(W, H), w1 = w0 / scale, m0 = mpp(a.zoom);
    const u1 = Math.hypot(b.cx - a.cx, b.cy - a.cy) / m0;
    const r = i => { const bb = (w1 * w1 - w0 * w0 + (i ? -1 : 1) * rho2 * rho2 * u1 * u1) / (2 * (i ? w1 : w0) * rho2 * u1); return Math.log(Math.sqrt(bb * bb + 1) - bb); };
    const r0 = r(0); let w = s => Math.cosh(r0) / Math.cosh(r0 + rho * s), u = s => w0 * ((Math.cosh(r0) * Math.tanh(r0 + rho * s) - Math.sinh(r0)) / rho2) / u1, Sx = (r(1) - r0) / rho;
    if (Math.abs(u1) < 1e-6 || !isFinite(Sx)) { if (Math.abs(w0 - w1) < 1e-6) return easeTo(o); const kk = w1 < w0 ? -1 : 1; Sx = Math.abs(Math.log(w1 / w0)) / rho; u = () => 0; w = s => Math.exp(kk * rho * s); }
    const dur = o.duration ?? 1000 * Sx / (o.speed ?? 1.2), t0 = performance.now(), ease = o.easing || EASE;
    anim = {step: now => { const k = Math.min(1, (now - t0) / Math.max(1, dur)), e = ease(k), s = e * Sx, f = k >= 1 ? 1 : u(s);
      S.zoom = k >= 1 ? b.zoom : a.zoom + Math.log2(1 / w(s)); S.cx = a.cx + (b.cx - a.cx) * f; S.cy = a.cy + (b.cy - a.cy) * f;
      S.pitch = a.pitch + (b.pitch - a.pitch) * e; S.bearing = a.bearing + db * e; return k < 1; }};
    touch(true); return api; }
  function touch(move = false) { dirty = true; if (move) { if (!moving) { moving = true; emit('movestart'); } moveEndT = performance.now(); } }

  // camera options that look from one point (local x, y, height) at another (MapLibre's calculateCameraOptionsFromTo, in local metres)
  function cameraFromTo(from, to) { const dx = to[0] - from[0], dy = to[1] - from[1], dz = from[2] - (to[2] || 0), hd = Math.hypot(dx, dy), d3 = Math.hypot(hd, dz);
    return {local: [to[0], to[1]], pitch: Math.atan2(hd, dz) / RAD, bearing: Math.atan2(dx, dy) / RAD, zoom: Math.log2(1.5 * H * K / Math.max(1, d3))}; }

  /* ---------- input: mouse (left drag pan, right/ctrl drag rotate+tilt, wheel zoom), touch (pan, pinch, twist, two-finger tilt) ---------- */
  const ptrs = new Map(); let drag = null, wheelAcc = 0, wheelAt = null, clickCand = null, inertia = null;
  const rel = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // listeners sit on the container, so a drag that starts on a label (marker) still moves the view; buttons/links inside popups keep working
  const IA = e => e.target.closest && e.target.closest('button, a, input, select, textarea, .pop');
  container.addEventListener('contextmenu', e => e.preventDefault());
  container.addEventListener('pointerdown', e => { if (IA(e)) return; canvas.focus({preventScroll: true}); stop(); inertia = null; const p = rel(e); ptrs.set(e.pointerId, p);
    clickCand = ptrs.size === 1 ? {p, t: performance.now(), mk: !!(e.target.closest && e.target.closest('.mk'))} : null; if (ptrs.size > 1) try { container.setPointerCapture(e.pointerId); } catch (er) {}
    if (ptrs.size === 1) { const rot = e.button === 2 || e.ctrlKey || e.metaKey; drag = rot ? {mode: 'rot', p, s: {...S}} : {mode: 'pan', g: groundAt(...p), p, hist: []}; }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; drag = {mode: 'two', d0: Math.hypot(b[0] - a[0], b[1] - a[1]), a0: Math.atan2(b[1] - a[1], b[0] - a[0]), m0: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s: {...S}, g: groundAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), y0: (a[1] + b[1]) / 2}; } });
  container.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) { if (e.target === canvas) hover(rel(e)); return; } const p = rel(e); ptrs.set(e.pointerId, p); if (!drag) return;
    if (clickCand && Math.hypot(p[0] - clickCand.p[0], p[1] - clickCand.p[1]) > 5) { clickCand = null; try { container.setPointerCapture(e.pointerId); } catch (er) {} if (drag.mode === 'pan') emit('dragstart'); }
    if (clickCand) return;
    if (drag.mode === 'pan' && drag.g) { const g = groundAt(...p); if (g) { S.cx -= g[0] - drag.g[0]; S.cy -= g[1] - drag.g[1]; clampState(); updateCamera(); drag.hist.push([performance.now(), S.cx, S.cy]); if (drag.hist.length > 6) drag.hist.shift(); touch(true); } }
    else if (drag.mode === 'rot') { S.bearing = drag.s.bearing - (p[0] - drag.p[0]) * .35; S.pitch = drag.s.pitch - (p[1] - drag.p[1]) * .3; clampState(); touch(true); }
    else if (drag.mode === 'two' && ptrs.size >= 2) { const [a, b] = [...ptrs.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(b[0] - a[0], b[1] - a[1]), an = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const dy = m[1] - drag.y0, parallel = Math.abs(a[1] - b[1]) < Math.abs(a[0] - b[0]) * .6 && Math.abs(d - drag.d0) < 20;
      if (parallel && Math.abs(dy) > 6) { S.pitch = drag.s.pitch - dy * .4; }
      else { S.zoom = drag.s.zoom + Math.log2(d / drag.d0); S.bearing = drag.s.bearing - (an - drag.a0) / RAD; clampState(); updateCamera(); const g = groundAt(...m); if (g && drag.g) { S.cx -= g[0] - drag.g[0]; S.cy -= g[1] - drag.g[1]; } }
      clampState(); touch(true); } });
  const up = e => { if (!ptrs.has(e.pointerId)) return; const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
    if (clickCand && !clickCand.mk && ptrs.size === 0 && performance.now() - clickCand.t < 600) emit('click', {point: {x: p[0], y: p[1]}, local: groundAt(...p), originalEvent: e});
    if (drag?.mode === 'pan' && drag.hist.length > 2) { const h = drag.hist, a = h[0], b = h[h.length - 1], dt = (b[0] - a[0]) / 1000; if (dt > 0 && performance.now() - b[0] < 60) inertia = {vx: (b[1] - a[1]) / dt, vy: (b[2] - a[2]) / dt, t: performance.now()}; }
    clickCand = null; if (ptrs.size === 1) { const [q] = [...ptrs.values()]; drag = {mode: 'pan', g: groundAt(...q), p: q, hist: []}; } else if (!ptrs.size) drag = null; touch(true); };
  container.addEventListener('pointerup', up); container.addEventListener('pointercancel', up);
  container.addEventListener('wheel', e => { e.preventDefault(); stop(); inertia = null; const dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY; wheelAcc += -dy / 280; wheelAt = rel(e); touch(true); }, {passive: false});
  container.addEventListener('dblclick', e => { if (IA(e) || e.target.closest?.('.mk')) return; const p = rel(e), g = groundAt(...p); if (!g) return; easeTo({local: [S.cx + (g[0] - S.cx) * .5, S.cy + (g[1] - S.cy) * .5], zoom: S.zoom + (e.shiftKey ? -1 : 1), duration: 350}); });
  canvas.addEventListener('keydown', e => { const k = e.key, st = 100 * mpp(S.zoom), b = S.bearing * RAD; let o = null;
    if (k === '+' || k === '=') o = {zoom: S.zoom + 1}; else if (k === '-') o = {zoom: S.zoom - 1};
    else if (k === 'ArrowUp' && e.shiftKey) o = {pitch: S.pitch + 10}; else if (k === 'ArrowDown' && e.shiftKey) o = {pitch: S.pitch - 10};
    else if (k === 'ArrowLeft' && e.shiftKey) o = {bearing: S.bearing - 15}; else if (k === 'ArrowRight' && e.shiftKey) o = {bearing: S.bearing + 15};
    else if (k.startsWith('Arrow')) { const f = {ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]}[k]; const ex = f[0] * Math.cos(b) + f[1] * Math.sin(b), ey = -f[0] * Math.sin(b) + f[1] * Math.cos(b); o = {local: [S.cx + ex * st, S.cy + ey * st]}; }
    if (o) { e.preventDefault(); easeTo({...o, duration: 300}); } });
  let hoverCb = null; const hover = p => hoverCb && hoverCb(p);

  /* ---------- sun shadow box follows the view (re-rendered only when the view settles, as before) ---------- */
  const lightM = new THREE.Matrix4(), v3 = new THREE.Vector3();
  let shadowKey = '';
  function fitShadow(force = false) {
    const d = dist(), far = Math.min(1600, d * 2.6), pts = [];
    for (const [sx, sy] of [[0, 0], [W, 0], [0, H], [W, H], [W / 2, H / 2], [W / 2, 0], [0, H / 2], [W, H / 2]]) { let g = groundAt(sx, sy);
      if (!g || Math.hypot(g[0] - camLocal.x, g[1] - camLocal.y) > far) { ndc.set(sx / W * 2 - 1, -(sy / H) * 2 + 1); ray.setFromCamera(ndc, camera); const dir = ray.ray.direction; const hz = Math.hypot(dir.x, dir.z) || 1; g = [camLocal.x + dir.x / hz * far, camLocal.y - dir.z / hz * far]; }
      pts.push(g); }
    const key = pts.map(q => Math.round(q[0] / 8) + ',' + Math.round(q[1] / 8)).join(';') + sunDir.toArray().map(v => v.toFixed(3)).join();
    if (!force && key === shadowKey) return; shadowKey = key;
    lightM.lookAt(new THREE.Vector3(0, 0, 0), sunDir.clone().negate(), new THREE.Vector3(0, 1, 0)); const inv = lightM.clone().invert();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [gx, gy] of pts) for (const hh of [0, 18]) { v3.set(gx, hh, -gy).applyMatrix4(inv); x0 = Math.min(x0, v3.x); x1 = Math.max(x1, v3.x); y0 = Math.min(y0, v3.y); y1 = Math.max(y1, v3.y); }
    const pad = 12, size = Math.max(x1 - x0, y1 - y0) + pad * 2, texel = size / sun.shadow.mapSize.x;
    let mx = (x0 + x1) / 2, my = (y0 + y1) / 2; mx = Math.round(mx / texel) * texel; my = Math.round(my / texel) * texel;   // snap to texels: no shimmer between updates
    const centre = new THREE.Vector3(mx, my, 0).applyMatrix4(lightM);
    sun.target.position.copy(centre); sun.position.copy(centre).addScaledVector(sunDir, 1400); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    const c = sun.shadow.camera; c.left = c.bottom = -size / 2; c.right = c.top = size / 2; c.near = 100; c.far = 2800; c.updateProjectionMatrix();
    sun.shadow.needsUpdate = true; dirty = true;
  }

  /* ---------- markers (HTML elements pinned to ground points) ---------- */
  const markers = new Set();
  const layerEl = document.createElement('div'); layerEl.className = 'mk-layer'; container.appendChild(layerEl);
  function addMarker(el, x, y, {h = 0, anchor = 'bottom-left', offset = [0, 0]} = {}) { const m = {el, x, y, h, anchor, offset, remove() { el.remove(); markers.delete(m); }, setLocal(nx, ny) { m.x = nx; m.y = ny; dirty = true; return m; }, getElement: () => el};
    el.classList.add('mk'); layerEl.appendChild(el); markers.add(m); dirty = true; return m; }
  function placeMarkers() { for (const m of markers) { const p = projectLocal(m.x, m.y, m.h); if (p.behind || p.x < -200 || p.y < -200 || p.x > W + 200 || p.y > H + 200) { m.el.style.display = 'none'; continue; }
    m.el.style.display = ''; const ox = m.anchor === 'bottom-left' ? 0 : m.anchor === 'center' ? -50 : -50, oy = m.anchor === 'center' ? -50 : -100;
    m.el.style.transform = `translate(${(p.x + m.offset[0]).toFixed(1)}px,${(p.y + m.offset[1]).toFixed(1)}px) translate(${ox}%,${oy}%)`; } }

  /* ---------- resize / loop ---------- */
  function resize() { W = Math.max(1, container.clientWidth); H = Math.max(1, container.clientHeight); const r = pr();
    renderer.setPixelRatio(r); renderer.setSize(W, H, false); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    composer.setPixelRatio(r); composer.setSize(W, H); updateCamera(); touch(true); emit('resize'); }
  new ResizeObserver(resize).observe(container);
  let frameHooks = new Set(), preRender = new Set(), loaded = false, lastFrame = performance.now();
  function frame(now) {
    if (!test) requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - lastFrame) / 1000); lastFrame = now;
    if (anim) { if (!anim.step(now)) anim = null; clampState(); touch(true); }
    if (wheelAcc) { const step = Math.abs(wheelAcc) < .004 ? wheelAcc : wheelAcc * Math.min(1, dt * 14); wheelAcc -= step; if (Math.abs(wheelAcc) < 1e-4) wheelAcc = 0;
      const g0 = wheelAt && groundAt(...wheelAt); S.zoom += step; clampState(); updateCamera(); const g1 = wheelAt && groundAt(...wheelAt); if (g0 && g1) { S.cx += g0[0] - g1[0]; S.cy += g0[1] - g1[1]; } clampState(); touch(true); }
    if (inertia) { const k = Math.exp(-(now - inertia.t) / 260); if (k < .02) inertia = null; else { S.cx -= inertia.vx * dt * k * -1; S.cy -= inertia.vy * dt * k * -1; clampState(); touch(true); } }
    frameHooks.forEach(f => f(now, dt));
    const key = [S.cx, S.cy, S.zoom, S.pitch, S.bearing].map(v => v.toFixed(4)).join();
    if (key !== lastKey) { lastKey = key; updateCamera(); emit('move'); if (Math.abs(S.zoom - (frame.z ?? S.zoom)) > 1e-6) frame.zc = true; frame.z = S.zoom; }
    if (moving && !anim && !drag && !wheelAcc && !inertia && now - moveEndT > 120) { moving = false; fitShadow(); emit('moveend'); if (frame.zc) { frame.zc = false; emit('zoomend'); } }
    if (dirty) { dirty = false; placeMarkers(); renderer.info.reset();
      if (dyn) { const f = groundAt(W / 2, H * .6) || [S.cx, S.cy], half = Math.min(170, Math.max(35, dist() * .55));
        dyn.target.position.set(f[0], 0, -f[1]); dyn.position.copy(dyn.target.position).addScaledVector(sunDir, 400); dyn.target.updateMatrixWorld(); dyn.updateMatrixWorld();
        const c = dyn.shadow.camera; if (c.right !== half) { c.left = c.bottom = -half; c.right = c.top = half; c.near = 50; c.far = 800; c.updateProjectionMatrix(); } }
      preRender.forEach(f => f()); composer.render(dt); emit('render'); }
  }
  function renderOnce() { updateCamera(); placeMarkers(); composer.render(0); }

  const api = {
    renderer, scene, camera, composer, sun, hemi, sky, gtao, aoHide, canvas, container, get dynLight() { return dyn; },
    K, mpp, S,
    on, off, once,
    getCenter: () => { const [lng, lat] = LL(S.cx, S.cy); return {lng, lat}; }, getLocal: () => [S.cx, S.cy],
    getZoom: () => S.zoom, getPitch: () => S.pitch, getBearing: () => S.bearing,
    setBearing: b => { S.bearing = wrap180(b); touch(true); return api; }, setPitch: p => { S.pitch = p; clampState(); touch(true); return api; },
    jumpTo, easeTo, flyTo, stop, cameraFromTo, isMoving: () => moving || !!anim || !!drag,
    project: (lngLat) => { const [x, y] = toLocal(lngLat[0] ?? lngLat.lng, lngLat[1] ?? lngLat.lat); return projectLocal(x, y); }, projectLocal, groundAt,
    cameraLocal: () => camLocal.clone(), distance: () => dist(),
    getContainer: () => container, getCanvas: () => canvas, triggerRepaint: () => { dirty = true; }, loaded: () => loaded, setLoaded: () => { loaded = true; emit('load'); },
    addMarker, onPreRender: f => { preRender.add(f); return () => preRender.delete(f); }, onFrame: f => { frameHooks.add(f); return () => frameHooks.delete(f); }, onHover: f => { hoverCb = f; },
    setResolutionScale: k => { resScale = k; resize(); }, setSun, fitShadow, bakeEnv, resize, renderOnce, refreshAO: () => { aoCutList = null; },
    get width() { return W; }, get height() { return H; },
  };
  resize(); bakeEnv();
  requestAnimationFrame(frame);
  if (test) api.step = () => frame(performance.now());
  return api;
}

/* ---------- convert the project's Lambert/Phong materials to physically based ones (keeps colours, textures, wind patches) ---------- */
const CONVERTED = new WeakMap();
export function toPBR(root, {skip = () => false} = {}) {
  root.traverse(o => { if (!o.isMesh || skip(o)) return; const arr = Array.isArray(o.material) ? o.material : [o.material];
    const out = arr.map(m => { if (!m || !(m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return m; if (CONVERTED.has(m)) return CONVERTED.get(m);
      const s = new THREE.MeshStandardMaterial({color: m.color, map: m.map, vertexColors: m.vertexColors, side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, alphaToCoverage: m.alphaToCoverage,
        depthWrite: m.depthWrite, depthTest: m.depthTest, flatShading: m.flatShading, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity,
        polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits, alphaMap: m.alphaMap, fog: m.fog, visible: m.visible,
        roughness: m.isMeshPhongMaterial ? Math.max(.32, .9 - (m.shininess || 30) / 80) : .88, metalness: 0});
      s.name = m.name; s.userData = {...m.userData}; if (m.onBeforeCompile && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) { s.onBeforeCompile = m.onBeforeCompile; s.customProgramCacheKey = m.customProgramCacheKey; }
      if (m.map) m.map.anisotropy = 8;
      CONVERTED.set(m, s); return s; });
    o.material = Array.isArray(o.material) ? out : out[0]; });
}
