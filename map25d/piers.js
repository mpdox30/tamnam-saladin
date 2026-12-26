// Boat landings (ท่าน้ำ) along Khlong Maha Sawat: footprints that came in as small houses standing in the canal (community feedback Dec 2026).
// Generic concrete landing: a deck just above the water on piles, a low kerb on the water sides and steps down to the water;
// it joins the bank on its land side. Sizes are typical, not surveyed.
import * as THREE from 'three';
import {WATER_LEVEL} from './atmos.js?v=20261272';
const WY = WATER_LEVEL.canal;   // the canal surface sits below the bank in the 3D view

const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);

export function buildPiers(features) {
  const group = new THREE.Group(); if (!features.length) return group;
  const parts = {}; const add = (k, g) => (parts[k] ||= []).push(g);
  const col = {deck: 0xb9b4a8, edge: 0x9d988c, pile: 0x6f6a60, step: 0xaaa597};
  for (const f of features) {
    const p = f.properties; let [A, B, C, D] = p.rect;
    // frame: v axis points to the land (from props.land), u along the bank
    const land = p.land || [0, 1];
    const sides = [[A, B], [B, C], [C, D], [D, A]];
    // the side whose outward normal is closest to the land direction is the bank side
    const cx = (A[0] + B[0] + C[0] + D[0]) / 4, cy = (A[1] + B[1] + C[1] + D[1]) / 4;
    let best = 0, bs = -9;
    sides.forEach(([a, b], i) => { const mx = (a[0] + b[0]) / 2 - cx, my = (a[1] + b[1]) / 2 - cy, l = Math.hypot(mx, my) || 1, d = (mx * land[0] + my * land[1]) / l; if (d > bs) { bs = d; best = i; } });
    const [a, b] = sides[best], [c] = sides[(best + 2) % 4];                    // a-b: bank side; c: a corner on the water side
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    let vy = [-ux[1], ux[0]]; if ((c[0] - a[0]) * vy[0] + (c[1] - a[1]) * vy[1] < 0) vy = [-vy[0], -vy[1]];   // v: from the bank out over the water
    const W = Math.abs((c[0] - a[0]) * vy[0] + (c[1] - a[1]) * vy[1]);
    const at = (u, v) => [a[0] + ux[0] * u + vy[0] * v, a[1] + ux[1] * u + vy[1] * v];
    const ang = Math.atan2(ux[1], ux[0]);
    const slab = (k, u0, v0, u1, v1, h0, h1) => { const q = at((u0 + u1) / 2, (v0 + v1) / 2); const g = new THREE.BoxGeometry(u1 - u0, h1 - h0, v1 - v0);
      g.rotateY(ang); g.translate(q[0], (h0 + h1) / 2, -q[1]); add(k, g); };
    const H = .55;
    slab('deck', 0, -.6, L, W - 1.2, H - .2, H);                                   // deck, running back onto the bank
    for (let i = 0; i < 4; i++) slab('step', L * .2, W - 1.2 + i * .4, L * .8, W - .8 + i * .4, WY - .25, H - (H - WY) * (i + 1) / 4.4);   // steps down to the water
    slab('edge', 0, 0, .18, W - 1.2, H, H + .25); slab('edge', L - .18, 0, L, W - 1.2, H, H + .25);   // low kerbs on the two water sides
    const nu = Math.max(2, Math.round(L / 2.2)), nv = Math.max(2, Math.round((W - 1.2) / 2.2));
    for (let i = 0; i <= nu; i++) for (let j = 1; j <= nv; j++) { const q = at(.2 + (L - .4) * i / nu, (W - 1.4) * j / nv);
      const g = new THREE.CylinderGeometry(.11, .11, H - .2 - WY + .5, 8); g.translate(q[0], (H - .2 + WY - .5) / 2, -q[1]); add('pile', g); }
  }
  for (const [k, geos] of Object.entries(parts)) {
    const list = geos.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of list) n += g.attributes.position.count;
    const out = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3]]) { const arr = new Float32Array(n * size); let o = 0; for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(arr, size)); }
    const m = new THREE.Mesh(out, new THREE.MeshLambertMaterial({color: col[k]})); m.frustumCulled = false; group.add(m);
  }
  return group;
}

// Lung Jaem's canal-side building at the lotus farm (Street View Apr 2024): a long open shed facing the side canal, raised concrete floor,
// a closed back room with ochre walls under the main gable, a low lean-to over the open front, and a wooden floating landing for the tour boats.
export function buildLotusLanding(features, roofTex) {
  const group = new THREE.Group();
  const col = {floor: 0xbdb8ac, wall: 0xd9803f, post: 0x6b4a33, deck: 0x8a6a48, float: 0x2a2c2e, step: 0x9a958a, sack: 0xeeeeea, pot: 0x8a5a3a, roof: 0xb5533c};
  for (const f of features) {
    const parts = {}, roofs = []; const add = (k, g) => (parts[k] ||= []).push(g);
    let [A, B, C, D] = f.properties.rect; const l01 = Math.hypot(B[0] - A[0], B[1] - A[1]), l12 = Math.hypot(C[0] - B[0], C[1] - B[1]); if (l12 > l01) [A, B, C, D] = [B, C, D, A];
    const L = Math.max(l01, l12), W = Math.min(l01, l12), ux = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
    let vy = [(D[0] - A[0]) / W, (D[1] - A[1]) / W]; const dock = f.properties.dock || [C[0], C[1]];
    let o = A; if ((dock[0] - A[0]) * vy[0] + (dock[1] - A[1]) * vy[1] < 0) { o = D; vy = [-vy[0], -vy[1]]; }   // v runs from the back (land) to the canal
    const at = (u, v) => [o[0] + ux[0] * u + vy[0] * v, o[1] + ux[1] * u + vy[1] * v], ang = Math.atan2(ux[1], ux[0]);
    const slab = (k, u0, v0, u1, v1, h0, h1) => { const q = at((u0 + u1) / 2, (v0 + v1) / 2); const g = new THREE.BoxGeometry(Math.abs(u1 - u0), h1 - h0, Math.abs(v1 - v0)); g.rotateY(ang); g.translate(q[0], (h0 + h1) / 2, -q[1]); add(k, g); };
    const quad = (a, b, c, d) => { const g = new THREE.BufferGeometry(), v = [a, b, c, a, c, d];
      g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap(p => [p.x, p.y, p.z]), 3));
      const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].map(([s, t], i) => [s * L / 1.6, t * 3 / 1.8]); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2)); g.computeVertexNormals(); roofs.push(g); };
    const Q = (u, v, h) => { const q = at(u, v); return P(q[0], q[1], h); };
    const FL = .6, VB = W * .5, EB = 3.0, RG = 4.6, EF = 2.45;
    slab('floor', 0, 0, L, W + .5, 0, FL);                                                   // raised concrete floor out to the canal wall
    slab('wall', 0, 0, L, .15, FL, EB); slab('wall', 0, 0, .15, VB, FL, EB); slab('wall', L - .15, 0, L, VB, FL, EB);   // back room
    slab('wall', 0, VB - .12, L * .42, VB, FL, EB); slab('wall', L * .6, VB - .12, L, VB, FL, EB);                     // front wall of the room, wide opening in the middle
    for (const u of [.15, L / 3, 2 * L / 3, L - .15]) slab('post', u - .08, W - .25, u + .08, W - .09, FL, EF);          // posts of the open front
    for (let i = 0; i < 6; i++) slab('sack', 1 + i * .7, W - 1.4, 1.5 + i * .7, W - .9, FL, FL + .45);                   // sacks and pots on the floor
    for (let i = 0; i < 3; i++) slab('pot', L - 4 + i * .9, W - 1.2, L - 3.4 + i * .9, W - .6, FL, FL + .35);
    // roof: main gable over the back room (ridge along the building), lean-to from its front eave down over the open front
    quad(Q(-.4, -.4, EB), Q(L + .4, -.4, EB), Q(L + .4, VB / 2, RG), Q(-.4, VB / 2, RG));
    quad(Q(L + .4, VB + .3, EB), Q(-.4, VB + .3, EB), Q(-.4, VB / 2, RG), Q(L + .4, VB / 2, RG));
    quad(Q(-.4, VB + .1, EB - .25), Q(L + .4, VB + .1, EB - .25), Q(L + .4, W + .45, EF), Q(-.4, W + .45, EF));
    for (const u of [0, L]) { const g = new THREE.BufferGeometry(), a = Q(u, 0, EB), b = Q(u, VB, EB), c = Q(u, VB / 2, RG);   // gable ends
      g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c].flatMap(p => [p.x, p.y, p.z]), 3)); g.computeVertexNormals(); add('wall', g); }
    // wooden floating landing in front (on the water, below the bank), a stair up to the floor
    const du = ((dock[0] - o[0]) * ux[0] + (dock[1] - o[1]) * ux[1]);
    slab('float', du - 2.0, W + .7, du + 2.0, W + 2.9, WY - .25, WY + .05); slab('deck', du - 2.2, W + .6, du + 2.2, W + 3.0, WY + .05, WY + .22);
    for (let i = 0; i < 5; i++) slab('step', du + 2.25, W + .5 + i * .38, du + 2.95, W + .88 + i * .38, WY - .2, FL - (FL - WY - .22) * (i + 1) / 5);
    for (const [k, geos] of Object.entries(parts)) { const list = geos.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of list) n += g.attributes.position.count;
      const out = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3]]) { const arr = new Float32Array(n * size); let q = 0; for (const g of list) { arr.set(g.attributes[name].array, q); q += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(arr, size)); }
      const m = new THREE.Mesh(out, new THREE.MeshLambertMaterial({color: col[k], side: THREE.DoubleSide})); m.frustumCulled = false; group.add(m); }
    { const list = roofs; let n = 0; for (const g of list) n += g.attributes.position.count; const out = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const arr = new Float32Array(n * size); let q = 0; for (const g of list) { arr.set(g.attributes[name].array, q); q += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(arr, size)); }
      const m = new THREE.Mesh(out, new THREE.MeshLambertMaterial({color: col.roof, map: roofTex || null, side: THREE.DoubleSide})); m.frustumCulled = false; group.add(m); }
  }
  return group;
}
