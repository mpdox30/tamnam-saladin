// Grass near the camera (high setting): tufts of blades on the grassy land-cover shapes (fields, gardens, the dyke), kept off roads, buildings and water.
// The tufts are generated cell by cell (deterministically, so the same spot always has the same grass) only within ~90 m of what the camera looks at,
// thinning out with distance, and sway in the wind. Presentation only: positions are not surveyed.
import * as THREE from 'three';

const hash = (x, y, k) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
function inPoly(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
// a set of polygons (outer ring + holes) with a coarse bin index for quick point tests
function polySet(list, bin = 50) { const bins = new Map();
  list.forEach((p, i) => { const xs = p.o.map(q => q[0]), ys = p.o.map(q => q[1]); p.bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    for (let bx = Math.floor(p.bb[0] / bin); bx <= Math.floor(p.bb[2] / bin); bx++) for (let by = Math.floor(p.bb[1] / bin); by <= Math.floor(p.bb[3] / bin); by++) { const k = bx + ',' + by; if (!bins.has(k)) bins.set(k, []); bins.get(k).push(i); } });
  return (x, y) => { const c = bins.get(Math.floor(x / bin) + ',' + Math.floor(y / bin)); if (!c) return false;
    for (const i of c) { const p = list[i]; if (x < p.bb[0] || x > p.bb[2] || y < p.bb[1] || y > p.bb[3]) continue; if (inPoly(x, y, p.o) && !(p.h || []).some(h => inPoly(x, y, h))) return true; } return false; }; }

function tuftGeometry() {   // 9 curved, tapering blades in two shades
  const pos = [], col = [], base = new THREE.Color('#4f7431'), tip = new THREE.Color('#a9c46a'), dry = new THREE.Color('#b8ad6a');
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + hash(i, 1, 2) * .7, out = .05 + hash(i, 2, 2) * .12, h = .55 + hash(i, 3, 2) * .45, w = .018, bend = .18 + hash(i, 4, 2) * .25;
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz * w, pz = dx * w, c1 = hash(i, 5, 2) < .18 ? dry : tip;
    const P = t => [dx * (out * t + bend * t * t), h * t, dz * (out * t + bend * t * t)], W = t => 1 - t * .85;
    const s = [0, .5, 1].map(t => { const p = P(t), k = W(t); return [[p[0] - px * k, p[1], p[2] - pz * k], [p[0] + px * k, p[1], p[2] + pz * k], t]; });
    for (let k = 0; k < 2; k++) { const [a0, a1, t0] = s[k], [b0, b1, t1] = s[k + 1], ca = base.clone().lerp(c1, t0), cb = base.clone().lerp(c1, t1);
      for (const [p, c] of [[a0, ca], [a1, ca], [b1, cb], [a0, ca], [b1, cb], [b0, cb]]) { pos.push(...p); col.push(c.r, c.g, c.b); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  // blades face up for lighting (grass reads as a soft surface, not as dark slivers)
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { n.setXYZ(i, n.getX(i) * .35, .9, n.getZ(i) * .35); } n.needsUpdate = true; return g;
}

export function createGrass(engine, {grass, avoid, windify, R = 90, density = 2.4, cell = 15, max = 120000}) {
  const isGrass = polySet(grass), isBlocked = polySet(avoid, 40);
  const mat = windify(new THREE.MeshStandardMaterial({vertexColors: true, side: THREE.DoubleSide, roughness: .95, metalness: 0}), {amp: .06, freq: 1.7, y0: .05, y1: .9});
  const mesh = new THREE.InstancedMesh(tuftGeometry(), mat, max); mesh.name = 'grass'; mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  engine.scene.add(mesh);
  const cache = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sv = new THREE.Vector3(), C = new THREE.Color();
  function cellPoints(cx, cy) { const key = cx + ',' + cy; let pts = cache.get(key); if (pts) return pts; pts = [];
    const n = Math.round(density * cell * cell);
    for (let i = 0; i < n; i++) { const x = (cx + hash(cx, cy, i * 2 + 1)) * cell, y = (cy + hash(cx, cy, i * 2 + 2)) * cell;
      if (!isGrass(x, y) || isBlocked(x, y)) continue; pts.push([x, y, hash(x, y, 3), hash(x, y, 4), hash(x, y, 5)]); }
    cache.set(key, pts); if (cache.size > 4000) cache.delete(cache.keys().next().value); return pts; }
  let last = '';
  function update() {
    const f = engine.groundAt(engine.width / 2, engine.height * .62) || engine.getLocal(), cam = engine.cameraLocal();
    const key = Math.round(f[0] / 4) + ',' + Math.round(f[1] / 4) + ',' + Math.round(cam.z / 6); if (key === last) return; last = key;
    if (cam.z > 260) { mesh.count = 0; engine.triggerRepaint(); return; }   // from high up the grass is sub-pixel: skip it
    const cx0 = Math.floor((f[0] - R) / cell), cx1 = Math.floor((f[0] + R) / cell), cy0 = Math.floor((f[1] - R) / cell), cy1 = Math.floor((f[1] + R) / cell);
    const cells = []; for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) { const d = Math.hypot((cx + .5) * cell - f[0], (cy + .5) * cell - f[1]); if (d < R + cell) cells.push([d, cx, cy]); }
    cells.sort((a, b) => a[0] - b[0]); let k = 0;
    for (const [, cx, cy] of cells) { for (const [x, y, h1, h2, h3] of cellPoints(cx, cy)) { if (k >= max) break;
        const d = Math.hypot(x - f[0], y - f[1]); if (d > R || h1 > 1.15 - d / R) continue;   // thins out towards the edge
        const s = .7 + h2 * .6; Q.setFromEuler(E.set(0, h3 * 6.28, 0)); M.compose(V.set(x, 0, -y), Q, Sv.set(s, s * (.8 + h1 * .5), s)); mesh.setMatrixAt(k, M);
        C.setRGB(1, 1, 1).multiplyScalar(.78 + h2 * .32); C.offsetHSL((h3 - .5) * .05, 0, 0); mesh.setColorAt(k, C); k++; }
      if (k >= max) break; }
    mesh.count = k; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; engine.triggerRepaint(); }
  let t = 0; engine.on('move', () => { const n = performance.now(); if (n - t > 250) { t = n; update(); } }); engine.on('moveend', update); update();
  return {mesh, update};
}
