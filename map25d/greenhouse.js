// Vegetable greenhouses (โรงเรือนปลูกผัก) on Khun Wanna's farm and next to it (community feedback Dec 2026).
// Generic Thai net house: steel posts and trusses, insect-net walls, a clear plastic gable roof with a raised ridge vent,
// concrete curb, soil floor and raised planting beds. Footprint from the building rectangle; sizes are typical, not surveyed.
import * as THREE from 'three';

const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);

function netTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(246,248,246,.95)'; g.lineWidth = 1.4;
  for (let i = 0; i <= 64; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildNetHouses(features) {
  const group = new THREE.Group(); if (!features.length) return group;
  const net = netTexture();
  const mat = {
    steel: new THREE.MeshLambertMaterial({color: 0xd6dadb}),
    curb: new THREE.MeshLambertMaterial({color: 0xb9b6ad}),
    soil: new THREE.MeshLambertMaterial({color: 0x6f5b46}),
    bed: new THREE.MeshLambertMaterial({color: 0x5e8f3e}),
    bedEdge: new THREE.MeshLambertMaterial({color: 0x8a7a66}),
    net: new THREE.MeshLambertMaterial({color: 0xffffff, map: net, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false}),
    roof: new THREE.MeshLambertMaterial({color: 0xf3f6f5, transparent: true, opacity: .72, side: THREE.DoubleSide, depthWrite: false}),
  };
  const parts = {}; const add = (k, g) => (parts[k] ||= []).push(g);
  const box = (k, x0, y0, h0, x1, y1, h1) => { const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(h1 - h0), Math.abs(y1 - y0)); g.translate((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2); add(k, g); };
  const quad = (k, a, b, c, d, rep = [1, 1]) => { const g = new THREE.BufferGeometry(); const v = [a, b, c, a, c, d]; g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap(p => [p.x, p.y, p.z]), 3));
    const uv = [[0, 0], [rep[0], 0], [rep[0], rep[1]], [0, 0], [rep[0], rep[1]], [0, rep[1]]]; g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2)); g.computeVertexNormals(); add(k, g); };
  const bar = (k, a, b, r = .045) => { const d = new THREE.Vector3().subVectors(b, a), L = d.length(); const g = new THREE.BoxGeometry(r * 2, L, r * 2);
    g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); add(k, g); };

  for (const f of features) {
    const r = f.properties.rect; let [A, B, C, D] = r;
    const l01 = Math.hypot(B[0] - A[0], B[1] - A[1]), l12 = Math.hypot(C[0] - B[0], C[1] - B[1]); if (l12 > l01) [A, B, C, D] = [B, C, D, A];
    const L = Math.max(l01, l12), W = Math.min(l01, l12), ux = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], uy = [(D[0] - A[0]) / W, (D[1] - A[1]) / W];
    const at = (u, v) => [A[0] + ux[0] * u + uy[0] * v, A[1] + ux[1] * u + uy[1] * v];
    const Q = (u, v, h) => { const q = at(u, v); return P(q[0], q[1], h); };
    const E = f.properties.eave || 3.0, R = f.properties.h || 4.4, vent = .45, vw = Math.min(.9, W * .1);
    const n = Math.max(2, Math.round(L / 3)), m = Math.max(2, Math.round(W / 3));
    // curb and soil floor
    const slab = (k, u0, v0, u1, v1, h0, h1) => { const c = at((u0 + u1) / 2, (v0 + v1) / 2); const g = new THREE.BoxGeometry(u1 - u0, h1 - h0, v1 - v0);
      g.rotateY(Math.atan2(ux[1], ux[0])); g.translate(c[0], (h0 + h1) / 2, -c[1]); add(k, g); };
    slab('curb', 0, 0, L, W, 0, .22); slab('soil', .15, .15, L - .15, W - .15, .22, .24);
    // planting beds along the length
    const nb = Math.max(2, Math.floor((W - .6) / 1.5));
    for (let i = 0; i < nb; i++) { const v0 = .5 + i * (W - 1) / nb, v1 = v0 + (W - 1) / nb - .5; slab('bedEdge', .8, v0, L - .8, v1, .24, .42); slab('bed', .9, v0 + .08, L - .9, v1 - .08, .42, .5); }
    // posts, eave beams and roof trusses
    for (let i = 0; i <= n; i++) { const u = L * i / n;
      for (const v of [0, W]) bar('steel', Q(u, v, .22), Q(u, v, E));
      bar('steel', Q(u, 0, E), Q(u, W / 2 - vw, R)); bar('steel', Q(u, W, E), Q(u, W / 2 + vw, R - vent * .2)); bar('steel', Q(u, 0, E), Q(u, W, E), .03);
      bar('steel', Q(u, W / 2 - vw, R), Q(u, W / 2 - vw, R + vent), .03); }
    for (let j = 1; j < m; j++) { const v = W * j / m, h = v < W / 2 ? E + (R - E) * v / (W / 2) : E + (R - E) * (W - v) / (W / 2); for (const u of [0, L]) bar('steel', Q(u, v, .22), Q(u, v, Math.min(h, R) - .05)); }
    for (const v of [0, W]) { bar('steel', Q(0, v, E), Q(L, v, E), .05); bar('steel', Q(0, v, 1.0), Q(L, v, 1.0), .03); }
    // net walls (long sides and gable ends)
    quad('net', Q(0, 0, .22), Q(L, 0, .22), Q(L, 0, E), Q(0, 0, E), [L / 2, (E - .22) / 2]);
    quad('net', Q(L, W, .22), Q(0, W, .22), Q(0, W, E), Q(L, W, E), [L / 2, (E - .22) / 2]);
    for (const u of [0, L]) { quad('net', Q(u, 0, .22), Q(u, W, .22), Q(u, W, E), Q(u, 0, E), [W / 2, (E - .22) / 2]);
      const g = new THREE.BufferGeometry(), a = Q(u, 0, E), b = Q(u, W, E), c = Q(u, W / 2, R); g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c].flatMap(p => [p.x, p.y, p.z]), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, W / 2, 0, W / 4, (R - E) / 2], 2)); g.computeVertexNormals(); add('net', g); }
    // clear plastic roof: two slopes, the low one stops under the raised ridge vent, which overlaps it
    const ov = .25;
    quad('roof', Q(-ov, -ov * .4, E - .1), Q(L + ov, -ov * .4, E - .1), Q(L + ov, W / 2 - vw, R), Q(-ov, W / 2 - vw, R));
    quad('roof', Q(L + ov, W + ov * .4, E - .1), Q(-ov, W + ov * .4, E - .1), Q(-ov, W / 2 + vw, R - vent * .2), Q(L + ov, W / 2 + vw, R - vent * .2));
    quad('roof', Q(-ov, W / 2 - vw, R + vent), Q(L + ov, W / 2 - vw, R + vent), Q(L + ov, W / 2 + vw * 1.6, R + vent * .15), Q(-ov, W / 2 + vw * 1.6, R + vent * .15));
    quad('net', Q(-ov, W / 2 - vw, R), Q(L + ov, W / 2 - vw, R), Q(L + ov, W / 2 - vw, R + vent), Q(-ov, W / 2 - vw, R + vent), [L / 2, .3]);
  }
  const merge = geos => { const list = geos.map(g => g.index ? g.toNonIndexed() : g); let N = 0; for (const g of list) N += g.attributes.position.count;
    const out = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(N * size); let o = 0;
      for (const g of list) { const src = g.attributes[name]; if (src) a.set(src.array, o); o += g.attributes.position.count * size; } out.setAttribute(name, new THREE.BufferAttribute(a, size)); } return out; };
  for (const k of ['curb', 'soil', 'bedEdge', 'bed', 'steel', 'roof', 'net']) if (parts[k]) { const mesh = new THREE.Mesh(merge(parts[k]), mat[k]); mesh.frustumCulled = false; if (k === 'roof' || k === 'net') mesh.renderOrder = 2; group.add(mesh); }
  return group;
}
