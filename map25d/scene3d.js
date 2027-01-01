// Three.js custom layer for MapLibre: pitched roofs, low-poly trees, and (later) hand-built landmark models.
// Geometry is authored in the 3D prototype's local frame: three (x = east m, y = up m, z = -north m) around the museum.
import * as THREE from 'three';

export function createThreeLayer(maplibregl, LL, {shadows = false} = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const groups = {roofs: new THREE.Group(), trees: new THREE.Group(), models: new THREE.Group()};
  Object.values(groups).forEach(g => scene.add(g));
  // lights roughly matching the map's extrusion light (azimuth 235°, 42° from zenith)
  const hemi = new THREE.HemisphereLight(0xf4f7ff, 0x8a8f78, 1.35); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3e2, 1.45); sun.position.set(-.548, .743, .384); scene.add(sun); scene.add(sun.target);   // app.js aims it (midday sun)
  const sunDir = new THREE.Vector3(-.548, .743, .384);
  // high quality: real sun shadows in one shadow map around the view, re-rendered only when the view or the trees' detail changes (moving things keep soft blobs)
  let catcher = null;
  if (shadows) { sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; sun.shadow.intensity = .72;   // soft-edged daylight shadows: shaded parts keep some sun sun.shadow.camera.near = 1; sun.shadow.camera.far = 2000;
    catcher = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({opacity: .42, color: 0x0e2018, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4}));
    catcher.position.y = -.03; /* just under every Three.js ground surface (fields, paths, lotus beds at 0-.03 m) and pushed back in depth: those receive their own shadow, so the catcher shows only over the base map. It used to sit 4 mm above them and fight them for depth on real GPUs, so shadows flickered while the camera turned */ catcher.receiveShadow = true; catcher.frustumCulled = false; catcher.renderOrder = 3; scene.add(catcher); }
  function placeSun(cx = 0, cy = 0, half = 0) { sun.target.position.set(cx, 0, -cy); sun.target.updateMatrixWorld();
    if (shadows && half) { sun.position.copy(sun.target.position).addScaledVector(sunDir, 900); const c = sun.shadow.camera; c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix(); }
    else sun.position.copy(sun.target.position).add(sunDir); sun.updateMatrixWorld(); }

  // local frame -> mercator: origin at the museum, metres scaled, plus the tiny local->east/north linear correction
  const o = maplibregl.MercatorCoordinate.fromLngLat(LL(0, 0), 0), s = o.meterInMercatorCoordinateUnits();
  const m1 = maplibregl.MercatorCoordinate.fromLngLat(LL(100, 0), 0), m2 = maplibregl.MercatorCoordinate.fromLngLat(LL(0, 100), 0);
  const a = (m1.x - o.x) / s / 100, c = -(m1.y - o.y) / s / 100, b = (m2.x - o.x) / s / 100, d = -(m2.y - o.y) / s / 100;
  const Lm = new THREE.Matrix4().set(a, 0, -b, 0, 0, 1, 0, 0, -c, 0, d, 0, 0, 0, 0, 1);
  const model = new THREE.Matrix4().makeTranslation(o.x, o.y, o.z).scale(new THREE.Vector3(s, -s, s)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).multiply(Lm);

  let renderer = null, mapRef = null;
  let szW = 0, szH = 0;
  const layer = {
    id: 'three', type: 'custom', renderingMode: '3d',
    onAdd(map, gl) { mapRef = map; szW = szH = 0; renderer = new THREE.WebGLRenderer({canvas: map.getCanvas(), context: gl, antialias: true}); renderer.autoClear = false;
      if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; } },
    render(gl, args) { const m = args.defaultProjectionData?.mainMatrix || args.modelViewProjectionMatrix;
      camera.projectionMatrix = new THREE.Matrix4().fromArray(m).multiply(model); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      const cv = gl.canvas; if (szW !== cv.width || szH !== cv.height) { szW = cv.width; szH = cv.height; renderer.setViewport(0, 0, szW, szH); }   // keep Three's viewport in step with the map canvas after a resize or full screen (setSize would clear the canvas)
      renderer.resetState(); renderer.render(scene, camera); },
  };
  return {layer, scene, groups, hemi, sun, catcher, get renderer() { return renderer; },
    setSun: d => { sunDir.copy(d).normalize(); placeSun(sun.target.position.x, -sun.target.position.z, shadows ? sun.shadow.camera.right : 0); },
    shadowAt: (cx, cy, half) => { if (!shadows) return; placeSun(cx, cy, half); if (renderer) renderer.shadowMap.needsUpdate = true; mapRef && mapRef.triggerRepaint(); }, toLocal3: (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(model.clone().invert()), repaint: () => mapRef && mapRef.triggerRepaint()};
}

const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);

/* ---------- roofs from building footprints (rect = minimum rotated rectangle, local metres) ---------- */
export function buildRoofs(features, tex, {shiny = false} = {}) {
  const pos = [], col = [], uv = []; let dir = null; // dir = eave direction of the current face (ribs of the roof sheets run across it)
  const tri = (A, B, C, color) => { for (const v of [A, B, C]) { pos.push(v.x, v.y, v.z); col.push(color.r, color.g, color.b);
    if (dir) uv.push((v.x * dir[0] - v.z * dir[1]) / 1.6, (v.x * dir[1] + v.z * dir[0]) / 1.8); else uv.push(.4, .5); } };
  const quad = (A, B, C, D, color) => { tri(A, B, C, color); tri(A, C, D, color); };
  for (const f of features) { const p0 = f.properties; if (!p0.rect || p0.shape === 'flat' || p0.k === 'dryer' || p0.k === 'museum' || p0.k === 'cafe' || p0.k === 'openshed' || p0.k === 'hoop' || p0.k === 'workshed' || p0.k === 'pavilion' || p0.k === 'kiosk' || p0.k === 'learning' || p0.k === 'toiletpair' || p0.k === 'nethouse' || p0.k === 'pier' || p0.k === 'lotusLanding') continue;
    for (const p of (p0.parts ? p0.parts.map(q => ({...p0, ...q})) : [p0])) { // irregular / very large buildings: one roof per rectangular part
    const rc = new THREE.Color(p.roof), wc = new THREE.Color(p.wall), shade = rc.clone().multiplyScalar(.82);
    let [A, B, C, D] = p.rect; const l01 = Math.hypot(B[0] - A[0], B[1] - A[1]), l12 = Math.hypot(C[0] - B[0], C[1] - B[1]);
    if (l12 > l01) [A, B, C, D] = [B, C, D, A];
    const L = Math.max(l01, l12), W = Math.min(l01, l12), ux = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], uy = [(D[0] - A[0]) / W, (D[1] - A[1]) / W];
    const at = (u, v) => [A[0] + ux[0] * u + uy[0] * v, A[1] + ux[1] * u + uy[1] * v];
    const eave = p.eave, top = p.h, ov = p.pav ? .55 : .5;
    const E = (u, v) => { const q = at(u, v); return P(q[0], q[1], eave - .08); };
    const R = (u, v) => { const q = at(u, v); return P(q[0], q[1], top); };
    if (p.shape === 'skillion') { // slope descends towards the canal (dir = bearing of the downhill side)
      const dn = [Math.sin(p.dir * Math.PI / 180), Math.cos(p.dir * Math.PI / 180)]; const vDown = (uy[0] * dn[0] + uy[1] * dn[1]) > 0 ? 1 : -1;
      const lo = v => vDown > 0 ? v > W / 2 : v < W / 2; const H = (u, v) => { const q = at(u, v); return P(q[0], q[1], lo(v) ? eave : top); };
      dir = ux; quad(H(-ov, -ov), H(L + ov, -ov), H(L + ov, W + ov), H(-ov, W + ov), rc); dir = null; continue; }
    const hip = p.shape === 'hipped', hi = hip ? Math.min(W / 2, L / 2 - .1) : 0;
    const e0 = E(-ov, -ov), e1 = E(L + ov, -ov), e2 = E(L + ov, W + ov), e3 = E(-ov, W + ov), r0 = R(hi, W / 2), r1 = R(L - hi, W / 2);
    dir = ux; quad(e0, e1, r1, r0, rc); quad(e2, e3, r0, r1, shade); if (!hip) dir = null;
    if (hip) { dir = uy; tri(e1, e2, r1, rc); tri(e3, e0, r0, shade); dir = null; }
    else { dir = null; // gable ends in wall colour (closed for houses, roof colour for open pavilions)
      const gc = p.pav ? shade : wc; const g = (u, vv) => { const q = at(u, vv); return P(q[0], q[1], eave); };
      tri(g(0, 0), g(0, W), R(0, W / 2), gc); tri(g(L, W), g(L, 0), R(L, W / 2), gc); }
  } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, shiny ? new THREE.MeshPhongMaterial({vertexColors: true, side: THREE.DoubleSide, map: tex || null, shininess: 26, specular: 0x2c2c2c}) : new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide, map: tex || null})); m.frustumCulled = false; return m;
}

function palmCrown() { // 8 drooping fronds around the crown
  const pos = []; const n = 8;
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + (k % 2) * .2, w = .2, len = 1, droop = -.55 - (k % 3) * .12;
    const tip = [Math.cos(a) * len, droop, Math.sin(a) * len], mid = [Math.cos(a) * len * .55, .05, Math.sin(a) * len * .55];
    const l = [Math.cos(a + w) * len * .5, -.05, Math.sin(a + w) * len * .5], r = [Math.cos(a - w) * len * .5, -.05, Math.sin(a - w) * len * .5];
    pos.push(0, .1, 0, ...l, ...mid, 0, .1, 0, ...mid, ...r, ...l, ...tip, ...mid, ...mid, ...tip, ...r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; }

/* ---------- low-poly trees (simulated positions from the 3D prototype) ---------- */
export function buildTrees(T) {
  const out = new THREE.Group(); const dummy = new THREE.Object3D(); const cA = new THREE.Color();
  const canG = new THREE.IcosahedronGeometry(1, 1), palmG = palmCrown(), trunkG = new THREE.CylinderGeometry(.6, 1, 1, 5).translate(0, .5, 0);
  const mat = new THREE.MeshLambertMaterial({flatShading: true}), pmat = new THREE.MeshLambertMaterial({flatShading: true, side: THREE.DoubleSide}), tmat = new THREE.MeshLambertMaterial({color: 0x6b4f36});
  const broad = T.filter(t => t[2] !== 1), palms = T.filter(t => t[2] === 1);
  const can = new THREE.InstancedMesh(canG, mat, broad.length), pal = new THREE.InstancedMesh(palmG, pmat, palms.length), trk = new THREE.InstancedMesh(trunkG, tmat, T.length);
  const R = [2.2, 2.6, 1.4, 2.8], TOP = [6, 9.5, 3.6, 11], HSL = [[.27, .45, .28], [.23, .5, .3], [.2, .5, .4], [.3, .42, .22]];
  let ib = 0, ip = 0; T.forEach(([x, y, t, s, rot], i) => { const r = R[t] * s, top = TOP[t] * s, hsl = HSL[t];
    const jitter = ((x * 12.9898 + y * 78.233) % 1 + 1) % 1;
    if (t === 1) { dummy.position.copy(P(x, y, top - .3)); dummy.rotation.set(0, rot, 0); dummy.scale.set(r * .95, 1.6, r * .95); dummy.updateMatrix(); pal.setMatrixAt(ip, dummy.matrix); pal.setColorAt(ip++, cA.setHSL(hsl[0] + jitter * .04, hsl[1], hsl[2] + jitter * .08)); }
    else { const base = top * .42, hh = (top - base) / 2; dummy.position.copy(P(x, y, base + hh)); dummy.rotation.set(0, rot, 0); dummy.scale.set(r, hh * 1.05, r); dummy.updateMatrix(); can.setMatrixAt(ib, dummy.matrix); can.setColorAt(ib++, cA.setHSL(hsl[0] + jitter * .05, hsl[1] + jitter * .1, hsl[2] + jitter * .08)); }
    const th = t === 1 ? top - .5 : top * .5; dummy.position.copy(P(x, y, 0)); dummy.rotation.set(0, 0, 0); dummy.scale.set(t === 1 ? .16 : .2 * s, th, t === 1 ? .16 : .2 * s); dummy.updateMatrix(); trk.setMatrixAt(i, dummy.matrix); });
  out.add(can, pal, trk); return out;
}

/* ---------- building walls drawn in Three.js (high quality: so they cast and receive sun shadows; the map's own extrusions are hidden) ---------- */
export function buildWalls(features, toLocal, {map = null} = {}) {
  const pos = [], col = [], uv = [], C = new THREE.Color();
  for (const f of features) { const p = f.properties, g = f.geometry; if (!g || !(p.eave > p.base)) continue;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const rings of polys) { const pts = rings.map(r => r.map(c => toLocal(c[0], c[1])));
      const sh = new THREE.Shape(pts[0].map(q => new THREE.Vector2(q[0], q[1]))); for (const h of pts.slice(1)) sh.holes.push(new THREE.Path(h.map(q => new THREE.Vector2(q[0], q[1]))));
      const H = p.eave - (p.base || 0), eg = new THREE.ExtrudeGeometry(sh, {depth: H, bevelEnabled: false}); eg.rotateX(-Math.PI / 2); eg.translate(0, p.base || 0, 0);
      const ng = eg.index ? eg.toNonIndexed() : eg, a = ng.attributes.position; const wc = new THREE.Color(p.wall || '#e8e2d6');
      for (let i = 0; i < a.count; i++) { const y = a.getY(i), k = .8 + .2 * Math.min(1, Math.max(0, (y - (p.base || 0)) / Math.max(1, H))); C.copy(wc).multiplyScalar(k); pos.push(a.getX(i), y, a.getZ(i)); col.push(C.r, C.g, C.b); }
      // texture coordinates (Three.js version): along each wall face horizontally (4 m per tile) and by height above the wall foot (6 m per tile)
      for (let i = 0; i < a.count; i += 3) { const ax = a.getX(i), az = a.getZ(i), bx = a.getX(i + 1), bz = a.getZ(i + 1), cx = a.getX(i + 2), cz = a.getZ(i + 2);
        const ux = bx - ax || cx - ax, uz = bz - az || cz - az, ul = Math.hypot(ux, uz) || 1, tx = ux / ul, tz = uz / ul, vert = Math.abs(a.getY(i) - a.getY(i + 1)) > .01 || Math.abs(a.getY(i) - a.getY(i + 2)) > .01;
        for (let k = 0; k < 3; k++) { const x = a.getX(i + k), z = a.getZ(i + k), y = a.getY(i + k); if (vert) uv.push((x * tx + z * tz) / 4, (y - (p.base || 0)) / 6); else uv.push(x / 4, z / 4); } } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors: true, map})); m.frustumCulled = false; m.name = 'walls'; return m;
}
