// Khun Wanna's farm in detail (production page + community drone/field photos):
// · the rice field between the fish pond and the farm ditch: rice hills planted in rows along the field, ripening green-gold
//   (the production page: chemical-free rice, ratooned up to three times), on a wet paddy floor
// · the far bank of the ditch north of the field: lemongrass clumps with noni shrubs between them, a blue PVC watering pipe with risers
// · a water inlet pipe from the fish pond through the south bund
// Plant positions are generated along the rows, not surveyed.
import * as THREE from 'three';

const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
const colorGeo = (g, fn) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const cc = fn(p.getX(i), p.getY(i), p.getZ(i)); c.push(cc.r, cc.g, cc.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
function merge(parts) { let n = 0; for (const p of parts) n += p.attributes.position.count; const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3]]) { const a = new Float32Array(n * size); let o = 0; for (const p of parts) { if (name === 'normal' && !p.attributes.normal) p.computeVertexNormals(); a.set(p.attributes[name].array, o); o += p.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, size)); }
  return out; }

// one rice hill: a fan of leaf blades and a few drooping golden panicles (unit height ~1)
function riceHillGeo(hi = true) {
  const pos = [], col = [], leaf0 = new THREE.Color(0x5c9a34), leaf1 = new THREE.Color(0xaed058), gold = new THREE.Color(0xd9c25a), goldT = new THREE.Color(0xc9a640);
  const nb = hi ? 5 : 4, np = 2;
  const tri = (a, b, c, ca, cb, cc) => { pos.push(...a, ...b, ...c); for (const k of [ca, cb, cc]) col.push(k.r, k.g, k.b); };
  for (let i = 0; i < nb; i++) { const a = i / nb * Math.PI * 2 + (i % 2) * .4, lean = .18 + (i % 3) * .08, w = .022, h = .78 + (i % 4) * .07;
    const tx = Math.cos(a) * lean, tz = Math.sin(a) * lean, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    const mx = Math.cos(a) * lean * .35, mz = Math.sin(a) * lean * .35, mh = h * .55;
    tri([px, 0, pz], [-px, 0, -pz], [mx - px * .6, mh, mz - pz * .6], leaf0, leaf0, leaf1); tri([-px, 0, -pz], [mx + px * .6, mh, mz + pz * .6], [mx - px * .6, mh, mz - pz * .6], leaf0, leaf1, leaf1);
    tri([mx - px * .6, mh, mz - pz * .6], [mx + px * .6, mh, mz + pz * .6], [tx, h, tz], leaf1, leaf1, leaf1); }
  for (let i = 0; i < np; i++) { const a = i / np * Math.PI * 2 + 1.1, r0 = .08, r1 = .3, w = .035;
    const bx = Math.cos(a) * r0, bz = Math.sin(a) * r0, ex = Math.cos(a) * r1, ez = Math.sin(a) * r1, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    tri([bx - px, .86, bz - pz], [bx + px, .86, bz + pz], [ex, .62, ez], gold, gold, goldT); tri([bx, .86, bz], [ex - px * .5, .66, ez - pz * .5], [ex + px * .5, .66, ez + pz * .5], gold, goldT, goldT); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
// lemongrass clump: many long arching blades
function lemongrassGeo(hi = true) {
  const pos = [], col = [], c0 = new THREE.Color(0x6f9a3e), c1 = new THREE.Color(0xb9d27a), n = hi ? 16 : 8;
  const tri = (a, b, c, ca, cb, cc) => { pos.push(...a, ...b, ...c); for (const k of [ca, cb, cc]) col.push(k.r, k.g, k.b); };
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + (i * 1.7) % 1, out = .35 + (i % 4) * .12, h = .9 + (i % 5) * .12, w = .03;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w, m = [Math.cos(a) * out * .45, h * .8, Math.sin(a) * out * .45], t = [Math.cos(a) * out, h * .55, Math.sin(a) * out];
    tri([px, 0, pz], [-px, 0, -pz], [m[0], m[1], m[2]], c0, c0, c1); tri([m[0] - px, m[1], m[2] - pz], [m[0] + px, m[1], m[2] + pz], t, c1, c1, c1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
// noni shrub: a thin stem with clusters of big glossy leaves and a few pale fruits
function noniGeo(hi = true) {
  const parts = [], dk = new THREE.Color(0x2f6b2a), lt = new THREE.Color(0x5f9a3c), fr = new THREE.Color(0xd8dcae), tr = new THREE.Color(0x6d5a40);
  const st = new THREE.CylinderGeometry(.03, .04, 1.1, 5); st.translate(0, .55, 0); parts.push(colorGeo(st, () => tr));
  const nl = hi ? 14 : 7;
  for (let i = 0; i < nl; i++) { const a = i * 2.4, h = .55 + (i % 5) * .15, r = .25 + (i % 3) * .1; const l = new THREE.SphereGeometry(.16, 5, 3); l.scale(1.5, .18, .8);
    l.rotateZ(-.4); l.rotateY(-a); l.translate(Math.cos(a) * r, h, Math.sin(a) * r); parts.push(colorGeo(l, (x, y) => (i % 2 ? dk : lt))); }
  for (let i = 0; i < (hi ? 4 : 2); i++) { const a = i * 1.9 + .5, f = new THREE.SphereGeometry(.05, 5, 4); f.scale(1, 1.3, 1); f.translate(Math.cos(a) * .12, .7 + i * .08, Math.sin(a) * .12); parts.push(colorGeo(f, () => fr)); }
  return merge(parts);
}
// wet paddy floor: mud and water between the rows (seamless tile, rows along u)
function paddyTexture(px = 256) {
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d');
  let s = 5; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  g.fillStyle = '#4d5a33'; g.fillRect(0, 0, px, px);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${60 + r() * 40},${70 + r() * 40},${40 + r() * 20},.35)`; g.beginPath(); g.arc(r() * px, r() * px, 2 + r() * 8, 0, 7); g.fill(); }
  for (let y = 0; y < px; y += px / 8) { g.fillStyle = 'rgba(120,150,150,.18)'; g.fillRect(0, y + px / 16 - 1, px, 3); }   // water glints between the rows
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildWannaFarm({rice, herbs, inlet, hi = true}) {
  const group = new THREE.Group(); group.name = 'wannaFarm';
  let s = 9211; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const vc = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide});
  const mk = (geo, n, m = vc) => { const im = new THREE.InstancedMesh(geo, m, Math.max(1, n)); im.count = n; im.frustumCulled = false; group.add(im); return im; };

  // field axis: along the longest edge (rows run the length of the field)
  let ax = 0, best = 0; for (let i = 0; i < rice.length; i++) { const a = rice[i], b = rice[(i + 1) % rice.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; ax = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
  const ux = [Math.cos(ax), Math.sin(ax)], uy = [-ux[1], ux[0]];
  const us = rice.map(q => q[0] * ux[0] + q[1] * ux[1]), vs = rice.map(q => q[0] * uy[0] + q[1] * uy[1]);
  const U0 = Math.min(...us), U1 = Math.max(...us), V0 = Math.min(...vs), V1 = Math.max(...vs);
  // planting area: right up to the edge (no bund frame)
  const inner = (x, y) => { if (!inPoly(x, y, rice)) return false; for (let i = 0; i < rice.length; i++) { const a = rice[i], b = rice[(i + 1) % rice.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    if (Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / L < .3) { const t = ((x - a[0]) * dx + (y - a[1]) * dy) / (L * L); if (t > -.05 && t < 1.05) return false; } } return true; };

  /* paddy floor (no bund frame: community feedback) */
  { const sh = new THREE.Shape(rice.map(q => new THREE.Vector2(q[0], q[1]))), g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
    const tex = paddyTexture(hi ? 256 : 128); tex.rotation = -ax; tex.repeat.set(1 / 2.4, 1 / 2.4);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({map: tex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1})); m.position.y = .02; group.add(m); }

  /* rice hills in rows: 30 cm between rows, 25 cm along them (mobile: wider spacing, bigger hills) */
  const rowGap = hi ? .32 : .64, hillGap = hi ? .28 : .56, pts = [];
  for (let v = V0 + .2; v < V1 - .2; v += rowGap) for (let u = U0 + .2; u < U1 - .2; u += hillGap) {
    const uu = u + (rnd() - .5) * .05, vv = v + (rnd() - .5) * .04, x = uu * ux[0] + vv * uy[0], y = uu * ux[1] + vv * uy[1]; if (inner(x, y)) pts.push([x, y]); }
  const hill = mk(riceHillGeo(hi), pts.length), cG = new THREE.Color(0x96c552), cY = new THREE.Color(0xe9dc7e), cD = new THREE.Color(0x6aa548);
  const noise = (x, y) => Math.sin(x * .09 + 1.7) * Math.cos(y * .13 - .4) * .5 + Math.sin(x * .031 - y * .047) * .5;
  pts.forEach(([x, y], i) => { const n = noise(x, y), sc = (hi ? 1 : 1.6) * (.85 + rnd() * .3) * (1 + n * .08);
    Q.setFromEuler(E.set((rnd() - .5) * .12, rnd() * 6.28, (rnd() - .5) * .12)); M.compose(V.set(x, .02, -y), Q, S.set(sc, sc * (.95 + n * .1), sc)); hill.setMatrixAt(i, M);
    // gentle patches of riper (gold) and lusher (deep green) rice so the field does not look stamped
    C.copy(cG).lerp(n > 0 ? cY : cD, Math.abs(n) * .55 + rnd() * .12); hill.setColorAt(i, C.multiplyScalar(1.45)); });

  /* ditch bank: lemongrass clumps with noni shrubs between them, and the blue watering pipe */
  if (herbs && herbs.length > 1) {
    const along = (line, step, fn) => { for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
      for (let d = 0; d < L; d += step) fn(a[0] + dx * d, a[1] + dy * d, dx, dy); } };
    const lg = [], nn = [];
    along(herbs, hi ? .8 : 1.4, (x, y, dx, dy) => { const o = (rnd() - .5) * .5; ((Math.floor(rnd() * 9) === 0) ? nn : lg).push([x - dy * o, y + dx * o]); });
    const mL = mk(lemongrassGeo(hi), lg.length), mN = mk(noniGeo(hi), nn.length);
    lg.forEach(([x, y], i) => { const sc = .9 + rnd() * .4; Q.setFromEuler(E.set(0, rnd() * 6.28, 0)); M.compose(V.set(x, 0, -y), Q, S.set(sc, sc, sc)); mL.setMatrixAt(i, M); mL.setColorAt(i, C.set(0xffffff).multiplyScalar(.85 + rnd() * .2)); });
    nn.forEach(([x, y], i) => { const sc = .9 + rnd() * .5; Q.setFromEuler(E.set(0, rnd() * 6.28, 0)); M.compose(V.set(x, 0, -y), Q, S.set(sc, sc, sc)); mN.setMatrixAt(i, M); });
    // blue PVC pipe on the ground on the path side of the herbs (away from the ditch), with a riser every ~8 m
    const pipeMat = new THREE.MeshLambertMaterial({color: 0x4aa6d6}), parts = [];
    for (let i = 0; i < herbs.length - 1; i++) { const a = herbs[i], b = herbs[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, o = .9;
      const g = new THREE.CylinderGeometry(.035, .035, L, 6); g.rotateZ(Math.PI / 2); g.rotateY(Math.atan2(dy, dx)); const c = P((a[0] + b[0]) / 2 - dy * o, (a[1] + b[1]) / 2 + dx * o, .05); g.translate(c.x, c.y, c.z); parts.push(g);
      for (let d = 4; d < L; d += 8) { const r = new THREE.CylinderGeometry(.025, .025, .9, 6); const p = P(a[0] + dx * d - dy * o, a[1] + dy * d + dx * o, .45); r.translate(p.x, p.y, p.z); parts.push(r); } }
    for (const p of parts) group.add(new THREE.Mesh(p, pipeMat));
  }
  /* inlet from the fish pond through the south bund (water: pond -> field -> back to the pond) */
  if (inlet) { const [a, b] = inlet, L = Math.hypot(b[0] - a[0], b[1] - a[1]), g = new THREE.CylinderGeometry(.09, .09, L, 10); g.rotateZ(Math.PI / 2); g.rotateY(Math.atan2(b[1] - a[1], b[0] - a[0]));
    const c = P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .22); g.translate(c.x, c.y, c.z); group.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({color: 0x3f8fc2}))); }
  for (const m of group.children) if (m.isInstancedMesh) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  return group;
}

// flat map pattern for the rice field (rows of green-gold hills on the paddy floor)
export function ricePattern() {
  const s = 96, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); let sd = 7; const r = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  g.fillStyle = '#7d9a4a'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 6) for (let x = 0; x < s; x += 5) { g.fillStyle = `hsl(${70 + r() * 25},${45 + r() * 15}%,${38 + r() * 14}%)`; g.beginPath(); g.arc(x + 2.5 + (r() - .5), y + 3, 2.1, 0, 7); g.fill(); if (r() < .25) { g.fillStyle = '#d6c56a'; g.fillRect(x + 2, y + 1, 1.5, 1.5); } }
  return g.getImageData(0, 0, s, s);
}
