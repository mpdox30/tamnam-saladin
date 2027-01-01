// Detailed figures for the life layer (desktop): people, boats and vehicles with rounded hulls and bodies, windows, wheels, lights.
// Still illustrations — generic people and vehicles, no real persons or brands. Object frame: x forward, y up, z to the right.
import * as THREE from 'three';

/* ---------- geometry helpers ---------- */
// (Three.js version) materials are physically based here, with presets: paint (clear-coated car paint), glass, chrome, rubber, cloth, skin, wood, metal
const PRESET = {
  paint: c => new THREE.MeshPhysicalMaterial({color: c, metalness: .25, roughness: .38, clearcoat: 1, clearcoatRoughness: .07}),
  glass: c => new THREE.MeshPhysicalMaterial({color: c ?? 0x1c2a36, metalness: .2, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.6}),
  chrome: c => new THREE.MeshStandardMaterial({color: c ?? 0xd6d9dc, metalness: 1, roughness: .18}),
  rubber: c => new THREE.MeshStandardMaterial({color: c ?? 0x1a1a1a, metalness: 0, roughness: .92}),
  plastic: c => new THREE.MeshStandardMaterial({color: c ?? 0x2b2d30, metalness: 0, roughness: .55}),
  metal: c => new THREE.MeshStandardMaterial({color: c ?? 0x9aa0a3, metalness: .85, roughness: .38}),
  cloth: c => new THREE.MeshStandardMaterial({color: c, metalness: 0, roughness: .95}),
  wood: c => new THREE.MeshStandardMaterial({color: c, metalness: 0, roughness: .8}),
};
function matFor(spec) {
  if (spec.mat && PRESET[spec.mat]) { const m = PRESET[spec.mat](spec.color); if (spec.emissive != null) { m.emissive = new THREE.Color(spec.emissive); m.emissiveIntensity = spec.emissiveIntensity ?? 1; } if (spec.side != null) m.side = spec.side; return m; }
  const {shininess, specular, ...rest} = spec;
  return new THREE.MeshStandardMaterial({metalness: 0, roughness: shininess != null ? Math.max(.25, .9 - shininess / 90) : .85, ...rest});
}
export function meshOf(list, opts = {}) {
  const g = new THREE.Group(), by = new Map();
  for (const [c, geo] of list) { const k = typeof c === 'object' ? JSON.stringify(c) : c; if (!by.has(k)) by.set(k, [c, []]); by.get(k)[1].push(geo.index ? geo.toNonIndexed() : geo); }
  for (const [, [c, geos]] of by) { let n = 0; for (const q of geos) n += q.attributes.position.count; const out = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3]]) { const a = new Float32Array(n * size); let o = 0; for (const q of geos) { if (!q.attributes.normal) q.computeVertexNormals(); a.set(q.attributes[name].array, o); o += q.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, size)); }
    const spec = typeof c === 'object' ? c : {color: c}; const m = new THREE.Mesh(out, matFor({...spec, ...(opts[c] || {})})); m.frustumCulled = false; g.add(m); }
  return g;
}
export const bx = (w, h, d, x, y, z, rx = 0, rz = 0, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
export const sp = (r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 10) => { const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
export const cy = (r1, r2, h, x, y, z, seg = 10, rx = 0, rz = 0) => { const g = new THREE.CylinderGeometry(r1, r2, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
const cap = (r, len, x, y, z, rx = 0, rz = 0) => { const g = new THREE.CapsuleGeometry(r, len, 4, 8); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
// a wheel lying across the vehicle (axle along z): tyre, rim and hub
const wheel = (r, w, x, z) => [[0x1b1b1b, cy(r, r, w, x, r, z, 18, Math.PI / 2)], [0xb9bcbf, cy(r * .58, r * .58, w + .02, x, r, z, 14, Math.PI / 2)], [0x6d7073, cy(r * .2, r * .2, w + .04, x, r, z, 8, Math.PI / 2)]];
// a detailed wheel as its own object (tyre with rounded shoulders and tread, alloy rim with spokes, hub), spun by the life layer as the vehicle moves
const WHEELS = new Map();
function wheelObj(r, w, spokes = 5, rimC = 0xc9ccd0) {
  const key = [r, w, spokes, rimC].join();
  if (!WHEELS.has(key)) { const L = [];
    const prof = [[r * .62, -w / 2], [r * .9, -w / 2], [r * .98, -w * .42], [r, -w * .25], [r, w * .25], [r * .98, w * .42], [r * .9, w / 2], [r * .62, w / 2]].map(([a, b]) => new THREE.Vector2(a, b));
    const tyre = new THREE.LatheGeometry(prof, 26); tyre.rotateX(Math.PI / 2); L.push([{mat: 'rubber'}, tyre]);
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; const t = new THREE.BoxGeometry(r * .09, r * .04, w * .8); t.translate(0, r + r * .01, 0); t.rotateZ(a); L.push([{mat: 'rubber'}, t]); }   // tread blocks
    const rim = new THREE.CylinderGeometry(r * .62, r * .62, w * .7, 24, 1, true); rim.rotateX(Math.PI / 2); L.push([{mat: 'chrome', color: rimC}, rim]);
    for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2; for (const sz of [1, -1]) { const sp = new THREE.BoxGeometry(r * .11, r * .5, w * .06); sp.translate(0, r * .3, sz * w * .37); sp.rotateZ(a); L.push([{mat: 'chrome', color: rimC}, sp]); } }
    for (const sz of [1, -1]) L.push([{mat: 'chrome', color: rimC}, cy(r * .16, r * .16, .02, 0, 0, sz * w * .38, 12, Math.PI / 2)]);
    WHEELS.set(key, meshOf(L)); }
  const o = WHEELS.get(key).clone(); o.userData.wheelR = r; return o;
}
function addWheels(g, list) { g.userData.wheels = []; for (const [x, z, r, w, sp, c] of list) { const o = wheelObj(r, w, sp, c); o.position.set(x, r, z); g.add(o); g.userData.wheels.push(o); } return g; }

// extrude a side profile (x, y) across the width (z centred)
const extrudeSide = (pts, width, bevel = .05) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, {depth: width - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6}); g.translate(0, 0, -(width - 2 * bevel) / 2); return g; };
// a lofted boat hull: half-beam and sheer vary along the length; flat bottom, flared sides, raked bow
function hullGeo({L = 10, B = 2, D = .6, bowRise = .5, sternRise = .15, n = 22, flare = .15}) {
  const pos = [], idx = [], ring = 7;
  for (let i = 0; i <= n; i++) { const u = i / n, x = -L / 2 + L * u;
    const hw = B / 2 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.08 + .02)), u > .5 ? .55 : .25) * (u > .5 ? 1 : .96);
    const sheer = D + (u > .6 ? bowRise * Math.pow((u - .6) / .4, 2) : sternRise * Math.pow((.4 - Math.min(u, .4)) / .4, 2)), keel = u > .85 ? (u - .85) / .15 * D * .7 : 0;
    const bot = Math.max(.02, hw * .55);
    const sec = [[-hw - flare * (u > .1 && u < .95 ? 1 : .3), sheer], [-hw, sheer * .55 + keel * .5], [-bot, keel + .04], [0, keel], [bot, keel + .04], [hw, sheer * .55 + keel * .5], [hw + flare * (u > .1 && u < .95 ? 1 : .3), sheer]];
    for (const [z, y] of sec) pos.push(x, y - .18, z); }
  for (let i = 0; i < n; i++) for (let j = 0; j < ring - 1; j++) { const a = i * ring + j, b = a + ring; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const out = g.toNonIndexed(); out.computeVertexNormals(); return out;
}
// a seated passenger (torso, arms, head, hair) for boats and the bus
const seated = (x, y, z, shirt, skin = 0xd9a37a, hair = 0x241c17, face = 0) => [[shirt, cap(.14, .22, x, y + .32, z)], [shirt, cap(.05, .26, x + .12, y + .28, z - .17, 0, -.6)], [shirt, cap(.05, .26, x + .12, y + .28, z + .17, 0, -.6)],
  [skin, sp(.1, x + .02, y + .66, z, 1, 1.08, .95)], [hair, sp(.105, x - .01, y + .7, z, 1, .9, 1, 10)], [0x2f3540, bx(.36, .16, .3, x + .16, y + .06, z)]];

/* ---------- soft contact shadow under anything that moves (a blurred disc; ties people, vehicles and boats to the ground or water) ---------- */
let SHMAT = null;
function shadowMat() { if (SHMAT) return SHMAT; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 3, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,.62)'); gr.addColorStop(.55, 'rgba(255,255,255,.34)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  SHMAT = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), color: 0x0e1a14, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}); return SHMAT; }
export function blobShadow(L, W, y = .03) { const m = new THREE.Mesh(new THREE.PlaneGeometry(L, W).rotateX(-Math.PI / 2), shadowMat()); m.position.y = y; m.renderOrder = 2; m.frustumCulled = false; return m; }
export const withShadow = (obj, L, W, y = .03) => { obj.add(blobShadow(L, W, y)); return obj; };

/* ---------- water hyacinth (ผักตบชวา): rosettes of glossy round leaves on swollen, spongy petioles, some with a spike of lilac flowers ---------- */
export function hyacinthClumpHi(scale = 1, seed = 7) {
  const L = []; let s = seed * 7919 + 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const nR = 4 + Math.floor(r() * 4);
  for (let k = 0; k < nR; k++) { const ca = r() * 6.28, cd = (k ? .25 + r() * .45 : 0) * scale, cx = Math.cos(ca) * cd, cz = Math.sin(ca) * cd, sz = (.75 + r() * .5) * scale, nL = 5 + Math.floor(r() * 3);
    for (let i = 0; i < nL; i++) { const a = i / nL * 6.28 + r() * .5, ox = Math.cos(a), oz = Math.sin(a);
      L.push([0x8fbf5a, sp(.055 * sz, cx + ox * .07 * sz, .07 * sz, cz + oz * .07 * sz, 1, 1.7, 1, 7)]);                        // swollen petiole
      const g = new THREE.SphereGeometry(.12 * sz, 9, 6); g.scale(1, .22, 1.08); g.rotateZ(.95); g.rotateY(-a); g.translate(cx + ox * .14 * sz, .22 * sz, cz + oz * .14 * sz);
      L.push([i % 3 ? 0x3f8a32 : 0x4c9a3a, g]); }                                                                                     // leaf blade, tilted up and out
    if (r() < .35) { L.push([0x6f9a48, cy(.012 * sz, .014 * sz, .34 * sz, cx, .32 * sz, cz, 5)]);
      for (let f = 0; f < 7; f++) L.push([f % 3 ? 0xc6a8ea : 0xb08fe0, sp(.035 * sz, cx + Math.cos(f * 2.1) * .04 * sz, (.42 + f * .035) * sz, cz + Math.sin(f * 2.1) * .04 * sz, 1, .8, 1, 6)]); } }
  return meshOf(L);
}

/* ---------- boats ---------- */
export function tourBoatHi() {   // long-tail passenger boat: lofted wooden hull with a painted trim line, canopy with a fringe, life rings, driver, long-tail engine
  const L = [], skins = [0xd9a37a, 0xe8bf98, 0xc68c62, 0xf0cfae], shirts = [0xe85d4a, 0x3d7fc4, 0xf2c14e, 0x5fb36a, 0xffffff, 0xb36ad1, 0xf08a3c, 0x2a9d8f, 0xd94f7a, 0x7bc4e8];
  L.push([0x7a5232, hullGeo({L: 11, B: 2.2, D: .75, bowRise: .7, sternRise: .1})]);
  L.push([0xe8e1cf, bx(10.6, .05, 1.95, -.1, .52, 0)], [0x9a2f2a, bx(9.8, .1, .04, 0, .5, -1.05)], [0x9a2f2a, bx(9.8, .1, .04, 0, .5, 1.05)], [0x2f6fb0, bx(9.4, .06, .04, 0, .38, -1.05)], [0x2f6fb0, bx(9.4, .06, .04, 0, .38, 1.05)]);
  for (let i = 0; i < 6; i++) for (const z of [-.95, .95]) L.push([0x3a2a1c, cy(.035, .035, 1.55, -3.8 + i * 1.5, 1.28, z, 6)]);
  { const g = new THREE.CylinderGeometry(1.5, 1.5, 8.6, 18, 1, true, Math.PI / 2 - .906, 1.812); g.rotateZ(Math.PI / 2); g.translate(-.4, .82, 0); L.push([{color: 0x2f6fb0, side: THREE.DoubleSide}, g]); }   // arched canvas canopy
  L.push([0x2f6fb0, bx(8.6, .25, .03, -.4, 1.88, -1.18)], [0x2f6fb0, bx(8.6, .25, .03, -.4, 1.88, 1.18)]);
  for (let i = 0; i < 22; i++) for (const z of [-1.19, 1.19]) L.push([0xf2f2f2, bx(.18, .09, .02, -4.6 + i * .4, 1.78, z)]);   // scalloped fringe
  for (let r = 0; r < 5; r++) { L.push([0x6b4a2e, bx(.38, .34, 1.8, -3.1 + r * 1.45, .68, 0)], [0x6b4a2e, bx(.06, .5, 1.8, -3.3 + r * 1.45, .95, 0)]);
    for (const z of [-.48, .48]) L.push(...seated(-3.05 + r * 1.45, .84, z, shirts[(r * 2 + (z > 0 ? 1 : 0)) % shirts.length], skins[(r + (z > 0 ? 2 : 0)) % 4]), [0xf26b1d, cap(.158, .16, -3.05 + r * 1.45, 1.17, z)]); }   // passengers in orange life vests
  for (const x of [-3.9, 2.4]) L.push([0xe8543a, new THREE.TorusGeometry(.22, .06, 6, 14).translate(x, 1.0, -1.1)], [0xe8543a, new THREE.TorusGeometry(.22, .06, 6, 14).translate(x, 1.0, 1.1)]);
  L.push(...seated(-4.55, .55, 0, 0x2a6fa8, 0xc68c62), [0x3b3b3b, bx(.8, .5, .55, -5.35, .78, 0)], [0x8a8f92, bx(.3, .2, .45, -5.35, 1.12, 0)], [0x2b2b2b, cy(.04, .04, 3.4, -6.9, .55, 0, 6, 0, 1.32)], [0x6d7073, bx(.12, .35, .04, -8.5, .12, 0)]);
  L.push([0xd9a520, cy(.012, .012, .9, 5.1, 1.55, 0, 5)], [0xd23c3c, bx(.32, .2, .01, 5.26, 1.88, 0)]);   // small flag at the bow
  const g = meshOf(L);
  // spray thrown up by the long-tail propeller (shown while under way)
  // soft plume of spray (crossed soft-edged cards) instead of a solid cone
  const spray = new THREE.Group(); spray.position.set(-8.6, .2, 0);
  const sm = new THREE.MeshBasicMaterial({map: sprayTexture(), color: 0xf2f8f8, transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide, fog: true});
  for (let k = 0; k < 4; k++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.1).translate(-1.2, .45, 0), sm); q.rotation.x = k * Math.PI / 4; q.frustumCulled = false; spray.add(q); }
  g.add(spray); g.userData.spray = spray;
  g.userData.bob = {roll: .028, pitch: .014, heave: .05};
  return g;
}
export function vendorBoatHi(goods) {   // sampan with a curved hull, a woman in a straw hat (งอบ) paddling at the stern, baskets of fruit and flowers
  const L = [[0x5c4026, hullGeo({L: 4.6, B: 1.05, D: .38, bowRise: .35, sternRise: .3, n: 16, flare: .06})], [0x4a331f, bx(4.0, .03, .85, 0, .22, 0)]];
  L.push([0x24405c, cap(.13, .22, -1.4, .62, 0)], [0x24405c, cap(.045, .28, -1.28, .62, .16, 0, -.9)], [0xd9a37a, sp(.1, -1.38, .96, 0)], [0xd8c48c, cy(.02, .38, .22, -1.38, 1.1, 0, 16)], [0x6d4c35, bx(.4, .14, .5, -1.45, .32, 0)]);
  goods.forEach((c, i) => { const x = -.35 + i * .6, z = i % 2 ? .18 : -.18; L.push([0xb08a52, cy(.22, .18, .16, x, .3, z, 12)]); for (let k = 0; k < 5; k++) L.push([c, sp(.07, x + Math.cos(k * 1.3) * .09, .42, z + Math.sin(k * 1.3) * .09, 1, 1, 1, 6)]); });
  const g = meshOf(L);
  const paddle = meshOf([[0x6b4a2e, cy(.025, .025, 1.6, 0, -.4, 0, 6)], [0x6b4a2e, bx(.03, .5, .18, 0, -1.15, 0)]]); paddle.position.set(-1.1, .8, .42); g.add(paddle); g.userData.paddle = paddle;
  g.userData.bob = {roll: .05, pitch: .025, heave: .04};
  return g;
}

let SPRAYTEX = null;
function sprayTexture() { if (SPRAYTEX) return SPRAYTEX; const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 160; i++) { const u = r(), x = 128 - u * 120, y = 44 - u * 20 + (r() - .5) * 30 * (1 - u * .4), rad = 3 + u * 9, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(255,255,255,${(.5 * (1 - u * .85)).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  SPRAYTEX = new THREE.CanvasTexture(c); SPRAYTEX.colorSpace = THREE.SRGBColorSpace; return SPRAYTEX; }
/* ---------- vehicles ---------- */
const glassMat = {mat: 'glass', color: 0x1c2a36};
export function carHi(body0, kind = 'sedan') {   // rounded lower body + narrower glass house (tumblehome), pillars, roof, grille, lamps, mirrors, handles; clear-coated paint
  const L = [], W = kind === 'van' ? 1.85 : 1.8, paint = {mat: 'paint', color: body0}, glass = glassMat, trim = {mat: 'plastic', color: 0x222427}, chrome = {mat: 'chrome'};
  const D = {
    sedan: {low: [[-2.28, .3], [2.2, .3], [2.34, .42], [2.36, .62], [2.22, .8], [1.2, .9], [-1.7, .94], [-2.26, .88], [-2.34, .62]], gl: [[1.15, .9], [.5, 1.36], [-.85, 1.38], [-1.62, .94]], roof: [[.52, 1.34], [-.86, 1.36]], wb: 1.36, fx: 2.34, rx: -2.34},
    pickup: {low: [[-2.58, .34], [2.46, .34], [2.6, .46], [2.62, .7], [2.5, .95], [1.3, 1.02], [-2.58, 1.02], [-2.6, .6]], gl: [[1.22, 1.02], [.88, 1.56], [-.22, 1.58], [-.32, 1.02]], roof: [[.9, 1.54], [-.24, 1.56]], wb: 1.55, fx: 2.62, rx: -2.6},
    van: {low: [[-2.46, .34], [2.38, .34], [2.52, .5], [2.52, .78], [2.4, 1.1], [-2.46, 1.14], [-2.5, .6]], gl: [[2.3, 1.12], [1.62, 1.86], [-2.34, 1.9], [-2.42, 1.14]], roof: [[1.66, 1.84], [-2.38, 1.88]], wb: 1.55, fx: 2.52, rx: -2.5},
  }[kind] || null;
  const d = D;
  L.push([paint, extrudeSide(d.low, W, .14)]);
  L.push([glass, extrudeSide(d.gl, W - .3, .05)]);
  { const [[x0, y0], [x1, y1]] = d.roof; L.push([paint, extrudeSide([[x0 + .06, y0 - .04], [x0, y0 + .02], [x1, y1 + .04], [x1 - .06, y1 - .04]], W - .26, .04)]); }
  // pillars over the glass house, and the bed of the pickup
  const [g0, g1, g2, g3] = d.gl; const pill = (a, b, z) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); L.push([paint, bx(len, .07, .06, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z, 0, ang)]); };
  for (const z of [-(W - .3) / 2 - .01, (W - .3) / 2 + .01]) { pill(g0, g1, z); pill(g2, g3, z); if (kind !== 'pickup') pill([(g1[0] + g2[0]) / 2 + .1, g1[1]], [(g0[0] + g3[0]) / 2, g0[1]], z); }
  if (kind === 'pickup') { L.push([trim, bx(2.1, .06, W - .22, -1.5, 1.0, 0)], [paint, bx(.06, .35, W - .04, -.42, 1.18, 0)]); for (const z of [-W / 2 + .05, W / 2 - .05]) L.push([paint, bx(2.2, .32, .06, -1.48, 1.18, z)]); }
  if (kind === 'van') L.push([{mat: 'plastic', color: 0x2f8a6d}, bx(4.9, .1, W + .02, -.05, .88, 0)]);
  const fx = d.fx, rx = d.rx;
  L.push([trim, bx(.12, .28, W - .12, fx - .02, .42, 0)], [trim, bx(.12, .26, W - .12, rx + .02, .44, 0)]);   // bumpers
  L.push([trim, bx(.04, .2, W * .5, fx + .01, .66, 0)], [chrome, bx(.045, .03, W * .5, fx + .02, .74, 0)]);        // grille with a chrome bar
  for (const z of [-.62, .62]) { L.push([{mat: 'glass', color: 0xf4f0e0, emissive: 0xfff3d0, emissiveIntensity: .35}, bx(.06, .12, .32, fx - .01, .7, z)]);
    L.push([{mat: 'glass', color: 0x9a1414, emissive: 0xc81e1e, emissiveIntensity: .45}, bx(.06, .16, .26, rx + .01, .76, z)]); }
  L.push([0xf4f4f0, bx(.03, .12, .42, fx + .07, .46, 0)], [0xf4f4f0, bx(.03, .12, .42, rx - .07, .48, 0)]);   // number plates (blank)
  for (const z of [-1, 1]) { L.push([paint, bx(.14, .1, .16, g0[0] - .12, g0[1] + .1, z * (W / 2 + .06))], [glass, bx(.02, .08, .12, g0[0] - .2, g0[1] + .1, z * (W / 2 + .08))]);    // mirrors
    for (const hx of kind === 'sedan' ? [.35, -.75] : [.45]) L.push([chrome, bx(.14, .025, .02, hx, .84, z * (W / 2 + .005))]);                                                // door handles
    L.push([{mat: 'rubber', color: 0x16181a}, bx(.01, .45, .005, kind === 'sedan' ? -.2 : .2, .66, z * (W / 2 + .003))]);                                                   // door seam
    L.push([trim, bx(Math.abs(rx - fx) - 1.6, .08, .04, (fx + rx) / 2, .36, z * (W / 2 - .01))]); }                                                                         // side skirt
  for (const x of [d.wb, -d.wb]) for (const z of [-W / 2 + .02, W / 2 - .02]) L.push([trim, cy(.41, .41, .08, x, .36, z, 18, Math.PI / 2)]);                                  // wheel arches
  const g = meshOf(L);
  return addWheels(g, [d.wb, -d.wb].flatMap(x => [[x, -.8, .33, .22, 5], [x, .8, .33, .22, 5]]));
}
export function busHi() {   // tour coach about 12 m: white body, coloured livery, dark window band, doors, six wheels
  const L = [], W = 2.5;
  L.push([{mat: 'paint', color: 0xf4f4f2}, extrudeSide([[-6.0, .45], [6.0, .45], [6.1, .9], [6.0, 3.05], [5.6, 3.35], [-5.9, 3.35], [-6.05, 3.1], [-6.1, .9]], W, .1)]);
  L.push([glassMat, extrudeSide([[5.75, 1.65], [5.5, 3.12], [-5.8, 3.12], [-5.85, 1.75]], W + .03, 0)], [glassMat, bx(.05, 1.4, W - .3, 6.07, 2.25, 0, 0, -.12)]);
  L.push([0x2f6fb0, bx(12.1, .32, W + .04, 0, 1.25, 0)], [0x1f8a6d, bx(9.0, .12, W + .05, -1.2, 1.5, 0)], [0x2f6fb0, extrudeSide([[-6.0, 1.1], [-1.5, 1.1], [-3.5, 2.2], [-6.0, 2.2]], W + .06, 0)]);
  L.push([0x30343a, bx(.9, 1.9, .04, 4.9, 1.55, W / 2 + .02)], [0x30343a, bx(.9, 1.9, .04, -.4, 1.55, W / 2 + .02)]);   // doors on the kerb side (left)
  for (const z of [-.85, .85]) L.push([{color: 0xfff6d8, emissive: 0x332a10}, bx(.05, .16, .4, 6.12, .78, z)], [{color: 0xd02020, emissive: 0x300000}, bx(.05, .3, .2, -6.12, 1.0, z)]);
  for (let i = 0; i < 9; i++) L.push(...seated(4.0 - i * 1.15, 1.25, -.7, [0xe85d4a, 0x3d7fc4, 0xf2c14e, 0x5fb36a, 0xffffff][i % 5]), ...seated(4.0 - i * 1.15, 1.25, .7, [0xb36ad1, 0xf08a3c, 0x2a9d8f, 0xd94f7a][i % 4]));
  return meshOf(L);
}
export function songthaewHi() {   // red pickup with a roofed passenger bed and two benches
  const L = [], W = 1.8;
  L.push([{mat: 'paint', color: 0xb8322a}, extrudeSide([[-2.55, .35], [2.45, .35], [2.6, .62], [2.5, .95], [1.25, 1.0], [.95, 1.6], [-.25, 1.62], [-.35, 1.0], [-2.55, 1.0]], W, .1)]);
  L.push([glassMat, extrudeSide([[1.05, 1.06], [.85, 1.52], [-.15, 1.54], [-.2, 1.06]], W + .02, 0)]);
  L.push([0x9aa0a3, bx(2.4, .07, W + .15, -1.4, 2.35, 0)], [0x9aa0a3, bx(2.4, .12, .04, -1.4, 2.25, -W / 2 - .06)], [0x9aa0a3, bx(2.4, .12, .04, -1.4, 2.25, W / 2 + .06)]);
  for (const x of [-2.5, -.3]) for (const z of [-.88, .88]) L.push([0x6a6e70, cy(.025, .025, 1.35, x, 1.68, z, 6)]);
  for (const z of [-.65, .65]) L.push([0x7a5a3a, bx(2.1, .08, .32, -1.4, 1.35, z)]);
  for (const z of [-.6, .6]) L.push([{color: 0xfff6d8, emissive: 0x332a10}, bx(.05, .12, .3, 2.58, .7, z)], [{color: 0xd02020, emissive: 0x300000}, bx(.05, .14, .25, -2.58, .75, z)]);
  return addWheels(meshOf(L), [1.5, -1.5].flatMap(x => [[x, -.82, .33, .22, 6], [x, .82, .33, .22, 6]]));
}
export function motorbikeHi(shirt, helmet = 0x1d1d1d) {
  const L = [];
  L.push([{mat: 'paint', color: 0xb03030}, extrudeSide([[-.75, .45], [.25, .42], [.62, .65], [.45, .82], [-.15, .7], [-.8, .72]], .34, .03)], [0x2a2a2a, bx(.6, .1, .3, -.35, .82, 0)], [0x8a8f92, cy(.02, .02, .7, .58, .75, 0, 6, 0, .35)], [0x2a2a2a, bx(.06, .04, .6, .7, 1.1, 0)]);
  L.push([0x2f3540, cap(.07, .35, -.25, .78, -.15, 0, 1.2)], [0x2f3540, cap(.07, .35, -.25, .78, .15, 0, 1.2)], [shirt, cap(.15, .25, -.32, 1.22, 0, 0, -.25)],
    [shirt, cap(.05, .32, .05, 1.25, -.2, 0, -1.2)], [shirt, cap(.05, .32, .05, 1.25, .2, 0, -1.2)], [0xd9a37a, sp(.1, -.22, 1.6, 0)], [helmet, sp(.13, -.24, 1.64, 0, 1.1, .9, 1)]);
  return addWheels(meshOf(L), [[.68, 0, .3, .1, 6], [-.62, 0, .3, .1, 6]]);
}

/* ---------- people: instanced parts with arms, sleeves, hair, shoes and bags ---------- */
export function makePeopleHi(n) {
  const mat = (rough = .9) => new THREE.MeshStandardMaterial({color: 0xffffff, roughness: rough, metalness: 0});
  const C = (g, c, k = 1, rough = .9) => { const m = new THREE.InstancedMesh(g, mat(rough), n * k); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n * k; i++) m.setColorAt(i, new THREE.Color(c)); return m; };
  const parts = {
    leg: C(new THREE.CapsuleGeometry(.075, .3, 4, 8).translate(0, -.21, 0), 0x2f3540, 2), shin: C(new THREE.CapsuleGeometry(.064, .3, 4, 8).translate(0, -.2, 0), 0x2f3540, 2),
    shoe: C(new THREE.BoxGeometry(.24, .08, .11).translate(.04, -.4, 0), 0x2a2a2a, 2), shadow: (() => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.85, .85).rotateX(-Math.PI / 2), shadowMat(), n); m.frustumCulled = false; m.renderOrder = 2; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; })(),
    capTop: C(new THREE.SphereGeometry(.118, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .75, 1), 0xffffff), capBrim: C(new THREE.CylinderGeometry(.11, .11, .015, 12).scale(1.25, 1, 1).translate(.07, 0, 0), 0xffffff),
    hips: C(new THREE.CapsuleGeometry(.14, .08, 4, 10).scale(1, 1, 1.25), 0x2f3540), torso: C(new THREE.CapsuleGeometry(.155, .3, 4, 12).scale(.85, 1, 1.15).translate(0, .26, 0), 0xffffff),
    arm: C(new THREE.CapsuleGeometry(.046, .2, 4, 8).translate(0, -.15, 0), 0xd9a37a, 2, .6), fore: C(new THREE.CapsuleGeometry(.04, .19, 4, 8).translate(0, -.13, 0), 0xd9a37a, 2, .6),
    hand: C(new THREE.SphereGeometry(.045, 8, 6).scale(.8, 1.15, .6).translate(0, -.3, 0), 0xd9a37a, 2, .6), sleeve: C(new THREE.CapsuleGeometry(.062, .12, 4, 8).translate(0, -.08, 0), 0xffffff, 2),
    skirt: C(new THREE.CylinderGeometry(.15, .27, .46, 14, 1, true).translate(0, -.2, 0), 0x3d4a5c, 1), longHair: C(new THREE.CapsuleGeometry(.085, .16, 4, 8).scale(1, 1, 1.25), 0x241c17),
    head: C(new THREE.SphereGeometry(.105, 16, 12).scale(.95, 1.1, .92), 0xd9a37a, 1, .6), hair: C(new THREE.SphereGeometry(.112, 14, 8, 0, Math.PI * 2, 0, Math.PI * .55).translate(-.01, .015, 0), 0x241c17),
    hat: C(new THREE.ConeGeometry(.3, .16, 16), 0xd8c48c), umb: C(new THREE.SphereGeometry(.52, 14, 6, 0, Math.PI * 2, 0, Math.PI * .32).translate(0, -.36, 0), 0x2f6fb0), pole: C(new THREE.CylinderGeometry(.012, .012, .75, 5).translate(0, -.375, 0), 0x333333), phone: C(new THREE.BoxGeometry(.02, .15, .08), 0x1d1d1d), load: C(new THREE.BoxGeometry(.55, .28, .45), 0xffffff), bag: C(new THREE.BoxGeometry(.13, .32, .26), 0x3d5a80),
  };
  parts.skirt.material.side = THREE.DoubleSide;
  const group = new THREE.Group(); Object.values(parts).forEach(m => group.add(m));
  const M = new THREE.Matrix4(), B = new THREE.Matrix4(), Q = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color(), V = new THREE.Vector3(), AX = new THREE.Vector3(0, 0, 1);
  const hide = i => { for (const [k, m] of Object.entries(parts)) { if (k === 'leg' || k === 'shin' || k === 'shoe' || k === 'arm' || k === 'fore' || k === 'hand' || k === 'sleeve') { m.setMatrixAt(2 * i, Z); m.setMatrixAt(2 * i + 1, Z); } else m.setMatrixAt(i, Z); } };
  const meta = [];
  const set = (i, o) => {
    if (o.hidden) return hide(i);
    const walking = o.walk != null, sw = walking ? Math.sin(o.walk) * .45 : 0, bob = walking ? Math.abs(Math.sin(o.walk)) * .035 : 0;
    B.makeTranslation(o.x, (o.h || 0) + bob, -o.y).multiply(Q.makeRotationY(o.ang || 0));
    // legs: thigh swings from the hip, the knee bends while the leg comes forward
    for (const s of [0, 1]) { const sg = s ? 1 : -1, kb = walking ? .65 * Math.max(0, sg * Math.cos(o.walk)) : 0;
      M.copy(B).multiply(Q.makeTranslation(0, .86, .095 * sg)).multiply(Q.makeRotationZ(sg * sw)); parts.leg.setMatrixAt(2 * i + s, M);
      M.multiply(Q.makeTranslation(0, -.42, 0)).multiply(Q.makeRotationZ(-kb)); parts.shin.setMatrixAt(2 * i + s, M); parts.shoe.setMatrixAt(2 * i + s, M); }
    M.makeTranslation(o.x, (o.h || 0) + .03, -o.y); parts.shadow.setMatrixAt(i, M);
    const twist = walking ? Math.sin(o.walk) * .14 : 0, lean = walking ? -.06 : 0;
    M.copy(B).multiply(Q.makeTranslation(0, .9, 0)).multiply(Q.makeRotationY(-twist * .7)); parts.hips.setMatrixAt(i, M);
    if (meta[i]?.skirt) { M.copy(B).multiply(Q.makeTranslation(0, .98, 0)).multiply(Q.makeRotationY(-twist * .7)).multiply(Q.makeScale(1, 1, 1.15 + Math.abs(sw) * .35)); parts.skirt.setMatrixAt(i, M); } else parts.skirt.setMatrixAt(i, Z);
    const bend = o.pose === 'bend' ? -.95 : lean;
    const T = new THREE.Matrix4().copy(B).multiply(Q.makeTranslation(0, .92, 0)).multiply(Q.makeRotationZ(bend)).multiply(Q.makeRotationY(twist));
    parts.torso.setMatrixAt(i, T);
    const look = walking ? -twist : Math.sin(performance.now() / 1000 * .35 + i * 1.7) * .45 * (o.pose === 'photo' ? .2 : 1);   // people standing around look about
    const head = new THREE.Matrix4().copy(T).multiply(Q.makeTranslation(.01, .7, 0)).multiply(Q.makeRotationY(look)); parts.head.setMatrixAt(i, head); parts.hair.setMatrixAt(i, meta[i]?.bald ? Z : head);
    if (meta[i]?.longHair && !meta[i]?.bald) { M.copy(head).multiply(Q.makeTranslation(-.075, -.08, 0)).multiply(Q.makeRotationZ(-.15)); parts.longHair.setMatrixAt(i, M); } else parts.longHair.setMatrixAt(i, Z);
    if (o.hat) { M.copy(head).multiply(Q.makeTranslation(0, .1, 0)); parts.hat.setMatrixAt(i, M); } else parts.hat.setMatrixAt(i, Z);
    if (!o.hat && meta[i]?.cap) { M.copy(head).multiply(Q.makeTranslation(-.005, .045, 0)); parts.capTop.setMatrixAt(i, M); parts.capBrim.setMatrixAt(i, M); } else { parts.capTop.setMatrixAt(i, Z); parts.capBrim.setMatrixAt(i, Z); }
    // arms: swing when walking, both up holding a load, the phone held up for a photo, hanging forward when bending
    for (const s of [0, 1]) { const sg = s ? 1 : -1; let r = walking ? -sg * sw * .8 : .05;
      if (o.load != null && o.pose !== 'bend') r = -2.85; else if (o.pose === 'photo') r = -1.35; else if (o.pose === 'bend') r = -.5;
      M.copy(T).multiply(Q.makeTranslation(0, .5, .2 * sg)).multiply(Q.makeRotationX(sg * (o.pose === 'photo' ? -.35 : .1))).multiply(Q.makeRotationZ(r)); parts.arm.setMatrixAt(2 * i + s, M); parts.sleeve.setMatrixAt(2 * i + s, M);
      // elbow: bends more as the arm swings forward; up for the phone, a little for a load held overhead
      const fwd = Math.max(0, -r), el = o.pose === 'photo' ? -1.25 : o.load != null && o.pose !== 'bend' ? -.35 : o.pose === 'bend' ? -.3 : -(.18 + fwd * .9);
      M.multiply(Q.makeTranslation(0, -.29, 0)).multiply(Q.makeRotationZ(el)); parts.fore.setMatrixAt(2 * i + s, M); parts.hand.setMatrixAt(2 * i + s, M); }
    if (o.pose === 'photo') { M.copy(T).multiply(Q.makeTranslation(.42, .58, 0)); parts.phone.setMatrixAt(i, M); } else parts.phone.setMatrixAt(i, Z);
    if (o.load != null) { if (o.pose === 'bend') M.copy(B).multiply(Q.makeTranslation(.6, .18, 0)); else M.copy(head).multiply(Q.makeTranslation(0, .25, 0)); parts.load.setMatrixAt(i, M); parts.load.setColorAt(i, col.set(o.load)); }
    else parts.load.setMatrixAt(i, Z);
    if (o.umb != null && o.load == null && o.pose !== 'bend') { M.copy(T).multiply(Q.makeTranslation(.2, 1.35, .12)); parts.umb.setMatrixAt(i, M); parts.pole.setMatrixAt(i, M); parts.umb.setColorAt(i, col.set(o.umb)); }
    else { parts.umb.setMatrixAt(i, Z); parts.pole.setMatrixAt(i, Z); }
    if (meta[i]?.bag && o.load == null) { M.copy(T).multiply(Q.makeTranslation(-.2, .3, 0)); parts.bag.setMatrixAt(i, M); } else parts.bag.setMatrixAt(i, Z);
  };
  const SK = [0xd9a37a, 0xe8bf98, 0xc68c62, 0xf0cfae, 0xb5784f], HR = [0x241c17, 0x1a1512, 0x3b2a1e, 0x5a4030, 0x8a8a8a], PN = [0x2f3540, 0x3d4a5c, 0x6b5a46, 0x1f2a3a, 0xc9b99a, 0x24303c, 0x7a3a3a];
  const colour = (i, shirt, seed = i) => { const r = k => ((seed * 9301 + 49297 + k * 233) % 233280) / 233280;
    const skin = SK[Math.floor(r(1) * SK.length)], hair = HR[Math.floor(r(2) * HR.length)], pants = PN[Math.floor(r(3) * PN.length)];
    const fem = r(9) < .5; meta[i] = {bag: r(4) < .35, bald: !fem && r(5) < .06, cap: r(7) < .3, skirt: fem && r(10) < .45, longHair: fem && r(11) < .75};
    { const cc = [0xffffff, 0x1f3a5f, 0xd23c3c, 0xf2c14e, 0x2a9d8f, 0xe8e1cf][Math.floor(r(8) * 6)]; parts.capTop.setColorAt(i, col.set(cc)); parts.capBrim.setColorAt(i, col.set(cc)); }
    parts.torso.setColorAt(i, col.set(shirt)); for (const s of [0, 1]) { parts.sleeve.setColorAt(2 * i + s, col.set(shirt)); parts.arm.setColorAt(2 * i + s, col.set(skin)); parts.fore.setColorAt(2 * i + s, col.set(skin)); parts.hand.setColorAt(2 * i + s, col.set(skin)); parts.leg.setColorAt(2 * i + s, col.set(pants)); parts.shin.setColorAt(2 * i + s, col.set(pants)); }
    parts.head.setColorAt(i, col.set(skin)); parts.hair.setColorAt(i, col.set(hair)); parts.longHair.setColorAt(i, col.set(hair)); parts.skirt.setColorAt(i, col.set([0x3d4a5c, 0x8a3a5a, 0x2a2a2a, 0xc9b99a, 0x6b3fa0, 0x1f6f8b][Math.floor(r(12) * 6)])); parts.hips.setColorAt(i, col.set(pants)); parts.bag.setColorAt(i, col.set([0x3d5a80, 0x8a3a3a, 0x2a2a2a, 0xc98a3a][Math.floor(r(6) * 4)])); };
  const flush = () => { for (const m of Object.values(parts)) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
  return {group, set, colour, flush};
}

export function paddleBoatHi(c1, c2) {   // small rowing boat with two visitors among the lotus, one paddling
  const L = [[0x8a5a34, hullGeo({L: 3.6, B: 1.1, D: .36, bowRise: .25, sternRise: .2, n: 14, flare: .06})], [0x6b4a2e, bx(3.0, .03, .85, 0, .2, 0)], [0x6b4a2e, bx(.3, .2, .9, .6, .3, 0)], [0x6b4a2e, bx(.3, .2, .9, -.8, .3, 0)]];
  L.push(...seated(.75, .1, 0, c1, 0xe8bf98, 0x241c17), ...seated(-.65, .1, 0, c2, 0xd9a37a, 0x3b2a1e));
  const g = meshOf(L);
  const paddle = meshOf([[0x6b4a2e, cy(.022, .022, 1.5, 0, -.35, 0, 6)], [0x6b4a2e, bx(.03, .45, .16, 0, -1.05, 0)]]); paddle.position.set(-.5, .75, .45); g.add(paddle); g.userData.paddle = paddle;
  return g;
}
