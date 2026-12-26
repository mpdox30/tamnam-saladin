// Boat landings (ท่าน้ำ) along Khlong Maha Sawat: footprints that came in as small houses standing in the canal (community feedback Dec 2026).
// Generic concrete landing: a deck just above the water on piles, a low kerb on the water sides and steps down to the water;
// it joins the bank on its land side. Sizes are typical, not surveyed.
import * as THREE from 'three';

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
    for (let i = 0; i < 3; i++) slab('step', L * .2, W - 1.2 + i * .4, L * .8, W - .8 + i * .4, -.3, H - .18 * (i + 1));   // steps down to the water
    slab('edge', 0, 0, .18, W - 1.2, H, H + .25); slab('edge', L - .18, 0, L, W - 1.2, H, H + .25);   // low kerbs on the two water sides
    const nu = Math.max(2, Math.round(L / 2.2)), nv = Math.max(2, Math.round((W - 1.2) / 2.2));
    for (let i = 0; i <= nu; i++) for (let j = 1; j <= nv; j++) { const q = at(.2 + (L - .4) * i / nu, (W - 1.4) * j / nv);
      const g = new THREE.CylinderGeometry(.11, .11, H + 1.2, 8); g.translate(q[0], (H - .2 - 1.4) / 2 + .0, -q[1]); add('pile', g); }
  }
  for (const [k, geos] of Object.entries(parts)) {
    const list = geos.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of list) n += g.attributes.position.count;
    const out = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3]]) { const arr = new Float32Array(n * size); let o = 0; for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(arr, size)); }
    const m = new THREE.Mesh(out, new THREE.MeshLambertMaterial({color: col[k]})); m.frustumCulled = false; group.add(m);
  }
  return group;
}
