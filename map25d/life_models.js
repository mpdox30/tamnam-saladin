// Detailed figures for the life layer (desktop): people, boats and vehicles with rounded hulls and bodies, windows, wheels, lights.
// Still illustrations — generic people and vehicles, no real persons or brands. Object frame: x forward, y up, z to the right.
import * as THREE from 'three';

/* ---------- geometry helpers ---------- */
export function meshOf(list, opts = {}) {
  const g = new THREE.Group(), by = new Map();
  for (const [c, geo] of list) { const k = typeof c === 'object' ? JSON.stringify(c) : c; if (!by.has(k)) by.set(k, [c, []]); by.get(k)[1].push(geo.index ? geo.toNonIndexed() : geo); }
  for (const [, [c, geos]] of by) { let n = 0; for (const q of geos) n += q.attributes.position.count; const out = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3]]) { const a = new Float32Array(n * size); let o = 0; for (const q of geos) { if (!q.attributes.normal) q.computeVertexNormals(); a.set(q.attributes[name].array, o); o += q.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, size)); }
    const spec = typeof c === 'object' ? c : {color: c}; const m = new THREE.Mesh(out, new THREE.MeshLambertMaterial({...spec, ...(opts[c] || {})})); m.frustumCulled = false; g.add(m); }
  return g;
}
export const bx = (w, h, d, x, y, z, rx = 0, rz = 0, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
export const sp = (r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 10) => { const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
export const cy = (r1, r2, h, x, y, z, seg = 10, rx = 0, rz = 0) => { const g = new THREE.CylinderGeometry(r1, r2, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
const cap = (r, len, x, y, z, rx = 0, rz = 0) => { const g = new THREE.CapsuleGeometry(r, len, 4, 8); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
// a wheel lying across the vehicle (axle along z): tyre, rim and hub
const wheel = (r, w, x, z) => [[0x1b1b1b, cy(r, r, w, x, r, z, 18, Math.PI / 2)], [0xb9bcbf, cy(r * .58, r * .58, w + .02, x, r, z, 14, Math.PI / 2)], [0x6d7073, cy(r * .2, r * .2, w + .04, x, r, z, 8, Math.PI / 2)]];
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

/* ---------- boats ---------- */
export function tourBoatHi() {   // long-tail passenger boat: lofted wooden hull with a painted trim line, canopy with a fringe, life rings, driver, long-tail engine
  const L = [], skins = [0xd9a37a, 0xe8bf98, 0xc68c62, 0xf0cfae], shirts = [0xe85d4a, 0x3d7fc4, 0xf2c14e, 0x5fb36a, 0xffffff, 0xb36ad1, 0xf08a3c, 0x2a9d8f, 0xd94f7a, 0x7bc4e8];
  L.push([0x7a5232, hullGeo({L: 11, B: 2.2, D: .75, bowRise: .7, sternRise: .1})]);
  L.push([0xe8e1cf, bx(10.6, .05, 1.95, -.1, .52, 0)], [0x9a2f2a, bx(9.8, .1, .04, 0, .5, -1.05)], [0x9a2f2a, bx(9.8, .1, .04, 0, .5, 1.05)], [0x2f6fb0, bx(9.4, .06, .04, 0, .38, -1.05)], [0x2f6fb0, bx(9.4, .06, .04, 0, .38, 1.05)]);
  for (let i = 0; i < 6; i++) for (const z of [-.95, .95]) L.push([0x3a2a1c, cy(.035, .035, 1.55, -3.8 + i * 1.5, 1.28, z, 6)]);
  L.push([0x2f6fb0, bx(8.6, .06, 2.35, -.4, 2.07, 0)], [0x2f6fb0, bx(8.6, .25, .03, -.4, 1.95, -1.18)], [0x2f6fb0, bx(8.6, .25, .03, -.4, 1.95, 1.18)]);
  for (let i = 0; i < 22; i++) for (const z of [-1.19, 1.19]) L.push([0xf2f2f2, bx(.18, .09, .02, -4.6 + i * .4, 1.78, z)]);   // scalloped fringe
  for (let r = 0; r < 5; r++) { L.push([0x6b4a2e, bx(.38, .34, 1.8, -3.1 + r * 1.45, .68, 0)], [0x6b4a2e, bx(.06, .5, 1.8, -3.3 + r * 1.45, .95, 0)]);
    for (const z of [-.48, .48]) L.push(...seated(-3.05 + r * 1.45, .84, z, shirts[(r * 2 + (z > 0 ? 1 : 0)) % shirts.length], skins[(r + (z > 0 ? 2 : 0)) % 4])); }
  for (const x of [-3.9, 2.4]) L.push([0xe8543a, new THREE.TorusGeometry(.22, .06, 6, 14).translate(x, 1.0, -1.1)], [0xe8543a, new THREE.TorusGeometry(.22, .06, 6, 14).translate(x, 1.0, 1.1)]);
  L.push(...seated(-4.55, .55, 0, 0x2a6fa8, 0xc68c62), [0x3b3b3b, bx(.8, .5, .55, -5.35, .78, 0)], [0x8a8f92, bx(.3, .2, .45, -5.35, 1.12, 0)], [0x2b2b2b, cy(.04, .04, 3.4, -6.9, .55, 0, 6, 0, 1.32)], [0x6d7073, bx(.12, .35, .04, -8.5, .12, 0)]);
  L.push([0xd9a520, cy(.012, .012, .9, 5.1, 1.55, 0, 5)], [0xd23c3c, bx(.32, .2, .01, 5.26, 1.88, 0)]);   // small flag at the bow
  return meshOf(L);
}
export function vendorBoatHi(goods) {   // sampan with a curved hull, a woman in a straw hat (งอบ) paddling at the stern, baskets of fruit and flowers
  const L = [[0x5c4026, hullGeo({L: 4.6, B: 1.05, D: .38, bowRise: .35, sternRise: .3, n: 16, flare: .06})], [0x4a331f, bx(4.0, .03, .85, 0, .22, 0)]];
  L.push([0x24405c, cap(.13, .22, -1.4, .62, 0)], [0x24405c, cap(.045, .28, -1.28, .62, .16, 0, -.9)], [0xd9a37a, sp(.1, -1.38, .96, 0)], [0xd8c48c, cy(.02, .38, .22, -1.38, 1.1, 0, 16)], [0x6d4c35, bx(.4, .14, .5, -1.45, .32, 0)]);
  goods.forEach((c, i) => { const x = -.35 + i * .6, z = i % 2 ? .18 : -.18; L.push([0xb08a52, cy(.22, .18, .16, x, .3, z, 12)]); for (let k = 0; k < 5; k++) L.push([c, sp(.07, x + Math.cos(k * 1.3) * .09, .42, z + Math.sin(k * 1.3) * .09, 1, 1, 1, 6)]); });
  const g = meshOf(L);
  const paddle = meshOf([[0x6b4a2e, cy(.025, .025, 1.6, 0, -.4, 0, 6)], [0x6b4a2e, bx(.03, .5, .18, 0, -1.15, 0)]]); paddle.position.set(-1.1, .8, .42); g.add(paddle); g.userData.paddle = paddle;
  return g;
}

/* ---------- vehicles ---------- */
const glassMat = {color: 0x2a3a48};
export function carHi(body, kind = 'sedan') {
  const L = [], W = 1.8;
  if (kind === 'pickup') {
    L.push([body, extrudeSide([[-2.55, .35], [2.45, .35], [2.6, .62], [2.5, .95], [1.25, 1.0], [.95, 1.6], [-.25, 1.62], [-.35, 1.0], [-2.55, 1.0]], W)]);
    L.push([glassMat, extrudeSide([[1.05, 1.06], [.85, 1.52], [-.15, 1.54], [-.2, 1.06]], W + .02, 0)], [0x3a3a3a, bx(2.0, .08, W - .2, -1.45, .98, 0)]);
  } else if (kind === 'van') {
    L.push([body, extrudeSide([[-2.45, .35], [2.35, .35], [2.5, .7], [2.35, 1.15], [1.7, 1.95], [-2.4, 1.98], [-2.5, 1.2]], W + .05)]);
    L.push([glassMat, extrudeSide([[1.65, 1.2], [1.55, 1.85], [-2.2, 1.88], [-2.25, 1.2]], W + .07, 0)], [0x2f8a6d, bx(4.95, .12, W + .1, -.05, .9, 0)]);
  } else {
    L.push([body, extrudeSide([[-2.25, .33], [2.2, .33], [2.35, .6], [2.2, .85], [1.1, .95], [.55, 1.42], [-.95, 1.45], [-1.6, .98], [-2.3, .9]], W)]);
    L.push([glassMat, extrudeSide([[1.0, .99], [.5, 1.36], [-.88, 1.38], [-1.4, 1.0]], W + .02, 0)]);
  }
  const fx = kind === 'van' ? 2.45 : kind === 'pickup' ? 2.55 : 2.3, rx = kind === 'van' ? -2.48 : kind === 'pickup' ? -2.58 : -2.32;
  for (const z of [-.6, .6]) L.push([{color: 0xfff6d8, emissive: 0x332a10}, bx(.05, .12, .3, fx, .68, z)], [{color: 0xd02020, emissive: 0x300000}, bx(.05, .14, .25, rx, .72, z)]);
  for (const z of [-W / 2 - .06, W / 2 + .06]) L.push([body, bx(.12, .08, .12, kind === 'sedan' ? .65 : 1.05, 1.05, z)]);
  const wb = kind === 'sedan' ? 1.35 : 1.5; for (const x of [wb, -wb]) for (const z of [-.82, .82]) L.push(...wheel(.33, .22, x, z));
  return meshOf(L);
}
export function busHi() {   // tour coach about 12 m: white body, coloured livery, dark window band, doors, six wheels
  const L = [], W = 2.5;
  L.push([0xf4f4f2, extrudeSide([[-6.0, .45], [6.0, .45], [6.1, .9], [6.0, 3.05], [5.6, 3.35], [-5.9, 3.35], [-6.05, 3.1], [-6.1, .9]], W, .08)]);
  L.push([glassMat, extrudeSide([[5.75, 1.65], [5.5, 3.12], [-5.8, 3.12], [-5.85, 1.75]], W + .03, 0)], [glassMat, bx(.05, 1.4, W - .3, 6.07, 2.25, 0, 0, -.12)]);
  L.push([0x2f6fb0, bx(12.1, .32, W + .04, 0, 1.25, 0)], [0x1f8a6d, bx(9.0, .12, W + .05, -1.2, 1.5, 0)], [0x2f6fb0, extrudeSide([[-6.0, 1.1], [-1.5, 1.1], [-3.5, 2.2], [-6.0, 2.2]], W + .06, 0)]);
  L.push([0x30343a, bx(.9, 1.9, .04, 4.9, 1.55, W / 2 + .02)], [0x30343a, bx(.9, 1.9, .04, -.4, 1.55, W / 2 + .02)]);   // doors on the kerb side (left)
  for (const z of [-.85, .85]) L.push([{color: 0xfff6d8, emissive: 0x332a10}, bx(.05, .16, .4, 6.12, .78, z)], [{color: 0xd02020, emissive: 0x300000}, bx(.05, .3, .2, -6.12, 1.0, z)]);
  for (const x of [4.2, -2.6, -3.9]) for (const z of [-1.08, 1.08]) L.push(...wheel(.5, .3, x, z));
  for (let i = 0; i < 9; i++) L.push(...seated(4.0 - i * 1.15, 1.25, -.7, [0xe85d4a, 0x3d7fc4, 0xf2c14e, 0x5fb36a, 0xffffff][i % 5]), ...seated(4.0 - i * 1.15, 1.25, .7, [0xb36ad1, 0xf08a3c, 0x2a9d8f, 0xd94f7a][i % 4]));
  return meshOf(L);
}
export function songthaewHi() {   // red pickup with a roofed passenger bed and two benches
  const L = [], W = 1.8;
  L.push([0xb8322a, extrudeSide([[-2.55, .35], [2.45, .35], [2.6, .62], [2.5, .95], [1.25, 1.0], [.95, 1.6], [-.25, 1.62], [-.35, 1.0], [-2.55, 1.0]], W)]);
  L.push([glassMat, extrudeSide([[1.05, 1.06], [.85, 1.52], [-.15, 1.54], [-.2, 1.06]], W + .02, 0)]);
  L.push([0x9aa0a3, bx(2.4, .07, W + .15, -1.4, 2.35, 0)], [0x9aa0a3, bx(2.4, .12, .04, -1.4, 2.25, -W / 2 - .06)], [0x9aa0a3, bx(2.4, .12, .04, -1.4, 2.25, W / 2 + .06)]);
  for (const x of [-2.5, -.3]) for (const z of [-.88, .88]) L.push([0x6a6e70, cy(.025, .025, 1.35, x, 1.68, z, 6)]);
  for (const z of [-.65, .65]) L.push([0x7a5a3a, bx(2.1, .08, .32, -1.4, 1.35, z)]);
  for (const z of [-.6, .6]) L.push([{color: 0xfff6d8, emissive: 0x332a10}, bx(.05, .12, .3, 2.58, .7, z)], [{color: 0xd02020, emissive: 0x300000}, bx(.05, .14, .25, -2.58, .75, z)]);
  for (const x of [1.5, -1.5]) for (const z of [-.82, .82]) L.push(...wheel(.33, .22, x, z));
  return meshOf(L);
}
export function motorbikeHi(shirt, helmet = 0x1d1d1d) {
  const L = [...wheel(.3, .1, .68, 0), ...wheel(.3, .1, -.62, 0)];
  L.push([0xb03030, extrudeSide([[-.75, .45], [.25, .42], [.62, .65], [.45, .82], [-.15, .7], [-.8, .72]], .34, .03)], [0x2a2a2a, bx(.6, .1, .3, -.35, .82, 0)], [0x8a8f92, cy(.02, .02, .7, .58, .75, 0, 6, 0, .35)], [0x2a2a2a, bx(.06, .04, .6, .7, 1.1, 0)]);
  L.push([0x2f3540, cap(.07, .35, -.25, .78, -.15, 0, 1.2)], [0x2f3540, cap(.07, .35, -.25, .78, .15, 0, 1.2)], [shirt, cap(.15, .25, -.32, 1.22, 0, 0, -.25)],
    [shirt, cap(.05, .32, .05, 1.25, -.2, 0, -1.2)], [shirt, cap(.05, .32, .05, 1.25, .2, 0, -1.2)], [0xd9a37a, sp(.1, -.22, 1.6, 0)], [helmet, sp(.13, -.24, 1.64, 0, 1.1, .9, 1)]);
  return meshOf(L);
}

/* ---------- people: instanced parts with arms, sleeves, hair, shoes and bags ---------- */
export function makePeopleHi(n) {
  const mat = () => new THREE.MeshLambertMaterial({color: 0xffffff});
  const C = (g, c, k = 1) => { const m = new THREE.InstancedMesh(g, mat(), n * k); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n * k; i++) m.setColorAt(i, new THREE.Color(c)); return m; };
  const parts = {
    leg: C(new THREE.CapsuleGeometry(.07, .66, 4, 8).translate(0, -.4, 0), 0x2f3540, 2), shoe: C(new THREE.BoxGeometry(.24, .08, .11).translate(.04, -.8, 0), 0x2a2a2a, 2),
    hips: C(new THREE.CapsuleGeometry(.14, .08, 4, 10).scale(1, 1, 1.25), 0x2f3540), torso: C(new THREE.CapsuleGeometry(.155, .3, 4, 12).scale(.85, 1, 1.15).translate(0, .26, 0), 0xffffff),
    arm: C(new THREE.CapsuleGeometry(.045, .5, 4, 6).translate(0, -.29, 0), 0xd9a37a, 2), sleeve: C(new THREE.CapsuleGeometry(.062, .12, 4, 6).translate(0, -.08, 0), 0xffffff, 2),
    head: C(new THREE.SphereGeometry(.105, 14, 10).scale(.95, 1.1, .92), 0xd9a37a), hair: C(new THREE.SphereGeometry(.112, 14, 8, 0, Math.PI * 2, 0, Math.PI * .55).translate(-.01, .015, 0), 0x241c17),
    hat: C(new THREE.ConeGeometry(.3, .16, 16), 0xd8c48c), umb: C(new THREE.SphereGeometry(.52, 14, 6, 0, Math.PI * 2, 0, Math.PI * .32).translate(0, -.36, 0), 0x2f6fb0), pole: C(new THREE.CylinderGeometry(.012, .012, .75, 5).translate(0, -.375, 0), 0x333333), phone: C(new THREE.BoxGeometry(.02, .15, .08), 0x1d1d1d), load: C(new THREE.BoxGeometry(.55, .28, .45), 0xffffff), bag: C(new THREE.BoxGeometry(.13, .32, .26), 0x3d5a80),
  };
  const group = new THREE.Group(); Object.values(parts).forEach(m => group.add(m));
  const M = new THREE.Matrix4(), B = new THREE.Matrix4(), Q = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color(), V = new THREE.Vector3(), AX = new THREE.Vector3(0, 0, 1);
  const hide = i => { for (const [k, m] of Object.entries(parts)) { if (k === 'leg' || k === 'shoe' || k === 'arm' || k === 'sleeve') { m.setMatrixAt(2 * i, Z); m.setMatrixAt(2 * i + 1, Z); } else m.setMatrixAt(i, Z); } };
  const meta = [];
  const set = (i, o) => {
    if (o.hidden) return hide(i);
    const walking = o.walk != null, sw = walking ? Math.sin(o.walk) * .45 : 0, bob = walking ? Math.abs(Math.sin(o.walk)) * .035 : 0;
    B.makeTranslation(o.x, (o.h || 0) + bob, -o.y).multiply(Q.makeRotationY(o.ang || 0));
    for (const s of [0, 1]) { const sg = s ? 1 : -1; M.copy(B).multiply(Q.makeTranslation(0, .86, .095 * sg)).multiply(Q.makeRotationZ(sg * sw)); parts.leg.setMatrixAt(2 * i + s, M); parts.shoe.setMatrixAt(2 * i + s, M); }
    M.copy(B).multiply(Q.makeTranslation(0, .9, 0)); parts.hips.setMatrixAt(i, M);
    const bend = o.pose === 'bend' ? -.95 : 0;
    const T = new THREE.Matrix4().copy(B).multiply(Q.makeTranslation(0, .92, 0)).multiply(Q.makeRotationZ(bend));
    parts.torso.setMatrixAt(i, T);
    const head = new THREE.Matrix4().copy(T).multiply(Q.makeTranslation(.01, .7, 0)); parts.head.setMatrixAt(i, head); parts.hair.setMatrixAt(i, meta[i]?.bald ? Z : head);
    if (o.hat) { M.copy(head).multiply(Q.makeTranslation(0, .1, 0)); parts.hat.setMatrixAt(i, M); } else parts.hat.setMatrixAt(i, Z);
    // arms: swing when walking, both up holding a load, the phone held up for a photo, hanging forward when bending
    for (const s of [0, 1]) { const sg = s ? 1 : -1; let r = walking ? -sg * sw * .8 : .05;
      if (o.load != null && o.pose !== 'bend') r = -2.85; else if (o.pose === 'photo') r = -1.35; else if (o.pose === 'bend') r = -.5;
      M.copy(T).multiply(Q.makeTranslation(0, .5, .2 * sg)).multiply(Q.makeRotationX(sg * (o.pose === 'photo' ? -.35 : .08))).multiply(Q.makeRotationZ(r)); parts.arm.setMatrixAt(2 * i + s, M); parts.sleeve.setMatrixAt(2 * i + s, M); }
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
    meta[i] = {bag: r(4) < .35, bald: r(5) < .04};
    parts.torso.setColorAt(i, col.set(shirt)); for (const s of [0, 1]) { parts.sleeve.setColorAt(2 * i + s, col.set(shirt)); parts.arm.setColorAt(2 * i + s, col.set(skin)); parts.leg.setColorAt(2 * i + s, col.set(pants)); }
    parts.head.setColorAt(i, col.set(skin)); parts.hair.setColorAt(i, col.set(hair)); parts.hips.setColorAt(i, col.set(pants)); parts.bag.setColorAt(i, col.set([0x3d5a80, 0x8a3a3a, 0x2a2a2a, 0xc98a3a][Math.floor(r(6) * 4)])); };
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
