// Solar banana dryer (parabolic greenhouse dryer) beside the museum: a clear polycarbonate tunnel on a low concrete curb,
// steel arch ribs, an end wall with a door, and drying racks with bananas inside. Size from the building footprint (rect, local metres).
import * as THREE from 'three';

const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);

export function buildDryers(features, opt = {}) {
  const O = {curb: .45, rise: 2.75, wall: 0, racks: true, skirt: 0, ribStep: 1.2, opacity: .58, color: 0xf2f6f6, ...opt};
  const group = new THREE.Group();
  const shellPos = [], parts = {steel: [], curb: [], rack: [], banana: [], door: [], skirt: []};
  const box = (k, w, h, d, at, ry) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(at.x, at.y, at.z); parts[k].push(g); };
  const cyl = (k, a, b, r, seg = 5) => { const len = a.distanceTo(b); if (len < 1e-3) return; const g = new THREE.CylinderGeometry(r, r, len, seg, 1); g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate(a.x, a.y, a.z); parts[k].push(g); };
  for (const f of features) {
    let [A, B, C, D] = f.properties.rect; const l01 = Math.hypot(B[0] - A[0], B[1] - A[1]), l12 = Math.hypot(C[0] - B[0], C[1] - B[1]);
    if (l12 > l01) [A, B, C, D] = [B, C, D, A];
    const L = Math.max(l01, l12), W = Math.min(l01, l12), ux = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], uy = [(D[0] - A[0]) / W, (D[1] - A[1]) / W];
    const at = (u, v, h) => P(A[0] + ux[0] * u + uy[0] * v, A[1] + ux[1] * u + uy[1] * v, h);
    const ry = Math.atan2(ux[0], -ux[1]);                        // turns a box's local z axis onto the length direction
    const CURB = O.curb, H = O.rise, WALL = O.wall, N = 14 + (WALL ? 2 : 0);   // curb, arch rise, straight side wall (hoop house), segments
    // cross-section: optional straight side walls, then a parabolic arch
    const arch = i => { if (WALL) { if (i === 0) return [0, CURB]; if (i === N) return [W, CURB]; const t = (i - 1) / (N - 2), s = 2 * t - 1; return [W * t, CURB + WALL + H * (1 - s * s)]; }
      const t = i / N, v = W * t, s = 2 * t - 1; return [v, CURB + H * (1 - s * s)]; };
    // clear shell along the length
    for (let i = 0; i < N; i++) { const [v0, h0] = arch(i), [v1, h1] = arch(i + 1);
      const q = [at(0, v0, h0), at(L, v0, h0), at(L, v1, h1), at(0, v1, h1)]; for (const k of [0, 1, 2, 0, 2, 3]) shellPos.push(q[k].x, q[k].y, q[k].z); }
    // end walls (fans) and curb
    for (const u of [0, L]) { const c = at(u, W / 2, CURB); for (let i = 0; i < N; i++) { const a = at(u, ...arch(i)), b = at(u, ...arch(i + 1)); shellPos.push(c.x, c.y, c.z, a.x, a.y, a.z, b.x, b.y, b.z); } }
    box('curb', .22, CURB, L, at(L / 2, 0, CURB / 2), ry); box('curb', .22, CURB, L, at(L / 2, W, CURB / 2), ry);
    for (const u of [0, L]) box('curb', W, CURB, .22, at(u, W / 2, CURB / 2), ry);
    // steel arch ribs, ridge purlin and side rails
    if (O.skirt) { for (const v of [.03, W - .03]) box('skirt', .03, 1.0, L, at(L / 2, v, CURB + .5), ry); }
    const nr = Math.max(2, Math.round(L / O.ribStep));
    for (let r = 0; r <= nr; r++) { const u = L * r / nr; for (let i = 0; i < N; i++) cyl('steel', at(u, ...arch(i)), at(u, ...arch(i + 1)), .035, 4); }
    for (const i of [2, 5, 7, 9, 12]) cyl('steel', at(0, ...arch(i)), at(L, ...arch(i)), .025, 4);
    // door on the end facing the yard (u = 0), and a small vent on the other end
    box('door', 1.0, 1.95, .06, at(-.04, W / 2, CURB + .97), ry); cyl('steel', at(-.07, W / 2 - .55, CURB), at(-.07, W / 2 - .55, CURB + 2.0), .03, 4); cyl('steel', at(-.07, W / 2 + .55, CURB), at(-.07, W / 2 + .55, CURB + 2.0), .03, 4);
    cyl('steel', at(-.07, W / 2 - .55, CURB + 2.0), at(-.07, W / 2 + .55, CURB + 2.0), .03, 4);
    box('door', .8, .5, .06, at(L + .04, W / 2, CURB + H - .6), ry);
    if (!O.racks) continue;
    // drying racks: two long rows either side of the central walkway, four trays high, bananas on each tray
    for (const v of [W * .24, W * .76]) { const rw = W * .3;
      for (const u of [.8, L / 2, L - .8]) for (const dv of [-rw / 2 + .05, rw / 2 - .05]) cyl('rack', at(u, v + dv, CURB), at(u, v + dv, CURB + 1.75), .025, 4);
      for (const h of [.55, .9, 1.25, 1.6]) { box('rack', rw, .04, L - 1.2, at(L / 2, v, CURB + h), ry);
        for (let s = 0; s < 5; s++) box('banana', rw * .82, .06, (L - 1.6) / 5 - .25, at(.8 + (s + .5) * (L - 1.6) / 5, v, CURB + h + .05), ry); } }
  }
  const merge = geos => { if (!geos.length) return null; let n = 0; for (const g of geos) n += g.toNonIndexed().attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
    for (let g of geos) { g = g.toNonIndexed(); pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return m; };
  const mats = {steel: new THREE.MeshLambertMaterial({color: 0xb9bec2}), curb: new THREE.MeshLambertMaterial({color: 0xc9c4b8}), rack: new THREE.MeshLambertMaterial({color: 0x8a8f92}),
    banana: new THREE.MeshLambertMaterial({color: 0xb07a2e}), door: new THREE.MeshLambertMaterial({color: 0x3c4a52}), skirt: new THREE.MeshLambertMaterial({color: 0x2f6fb0})};
  for (const k of Object.keys(parts)) { const g = merge(parts[k]); if (g) { const m = new THREE.Mesh(g, mats[k]); m.frustumCulled = false; group.add(m); } }
  // translucent polycarbonate shell, drawn last so the racks show through
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(shellPos, 3)); sg.computeVertexNormals();
  const shell = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({color: O.color, transparent: true, opacity: O.opacity, side: THREE.DoubleSide, depthWrite: false}));
  shell.renderOrder = 2; shell.frustumCulled = false; group.add(shell);
  return group;
}
