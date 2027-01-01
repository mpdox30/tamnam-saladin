// House details drawn on top of the MapLibre wall extrusions: windows, doors, timber upper floors, plinths,
// eave soffits and fascia boards, ridge caps and gable vents. All generic (not surveyed): sizes and styles vary by a stable hash per house.
import * as THREE from 'three';

const P = (x, y, h = 0) => [x, h, -y];
const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const C = h => new THREE.Color(h);
const FRAMES = ['#f3efe6', '#7b5537', '#ece6d6', '#5c4434', '#f3efe6'], GLASS = ['#2f3d46', '#3a4b55', '#26333b'], WOOD = ['#95653f', '#86593a', '#a77a4f'];

function distToRing(px, py, ring) { let best = 1e9;
  for (let i = 0; i < ring.length - 1; i++) { const [ax, ay] = ring[i], [bx, by] = ring[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)); best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy)); }
  return best; }

export function buildHouseDetails(features, toLocal) {
  const pos = [], col = [];
  const tri = (a, b, c, k) => { for (const v of [a, b, c]) { pos.push(v[0], v[1], v[2]); col.push(k.r, k.g, k.b); } };
  const quad = (a, b, c, d, k, k2 = k) => { tri(a, b, c, k); tri(a, c, d, k2); };
  let nWin = 0, nHouse = 0;
  for (const f of features) { const p = f.properties; if (p.k !== 'house' || !p.rect || p.pav) continue;
    let [A, B, Cc, D] = p.rect; const l01 = Math.hypot(B[0] - A[0], B[1] - A[1]), l12 = Math.hypot(Cc[0] - B[0], Cc[1] - B[1]);
    if (l12 > l01) [A, B, Cc, D] = [B, Cc, D, A];
    const L = Math.max(l01, l12), W = Math.min(l01, l12), ux = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], uy = [(D[0] - A[0]) / W, (D[1] - A[1]) / W];
    const at = (u, v) => [A[0] + ux[0] * u + uy[0] * v, A[1] + ux[1] * u + uy[1] * v];
    const ring = (f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0]).map(([lo, la]) => toLocal(lo, la));
    const eave = p.eave, hs = hash(A[0], A[1]), hs2 = hash(A[1], B[0]);
    const wallC = C(p.wall), roofC = C(p.roof), frame = C(FRAMES[Math.floor(hs * FRAMES.length)]), glass = C(GLASS[Math.floor(hs2 * GLASS.length)]);
    const big = L * W > 480 || L > 34;
    // sides: start corner (u,v), direction along the side, outward normal (in u,v), length
    const sides = [{s: [0, 0], d: [1, 0], n: [0, -1], len: L}, {s: [L, 0], d: [0, 1], n: [1, 0], len: W}, {s: [L, W], d: [-1, 0], n: [0, 1], len: L}, {s: [0, W], d: [0, -1], n: [-1, 0], len: W}];
    // keep only sides that really coincide with the extruded footprint (otherwise windows would float in the air)
    for (const sd of sides) { let off = 0; for (const t of [.06, .2, .5, .8, .94]) { const q = at(sd.s[0] + sd.d[0] * sd.len * t, sd.s[1] + sd.d[1] * sd.len * t); off = Math.max(off, distToRing(q[0], q[1], ring)); } sd.ok = off < .35; }
    // a point on side sd at distance a along it, height h, pushed out by e metres
    const S = (sd, a, h, e) => { const u = sd.s[0] + sd.d[0] * a + sd.n[0] * e, v = sd.s[1] + sd.d[1] * a + sd.n[1] * e, q = at(u, v); return P(q[0], q[1], h); };
    const rectOn = (sd, a0, a1, h0, h1, e, k, k2) => quad(S(sd, a0, h0, e), S(sd, a1, h0, e), S(sd, a1, h1, e), S(sd, a0, h1, e), k, k2 || k);
    nHouse++;
    // plinth (darker base) on every matching side, also for big buildings
    for (const sd of sides) if (sd.ok) rectOn(sd, 0, sd.len, .02, .34, .035, wallC.clone().multiplyScalar(.62), wallC.clone().multiplyScalar(.7));
    if (eave >= 2.5 && !big) {
      const floors = eave >= 4.6 ? 2 : 1, fh = eave / floors, woodUp = floors === 2 && hs > .62, wood = C(WOOD[Math.floor(hs2 * WOOD.length)]);
      // front door on a long side facing the canal (the canal runs east-west near y = -15)
      const cy = at(L / 2, W / 2)[1], front = (cy > -15) === (uy[1] > 0) ? 0 : 2;
      sides.forEach((sd, si) => { if (!sd.ok) return;
        if (woodUp) { rectOn(sd, 0, sd.len, fh, eave, .04, wood, wood.clone().multiplyScalar(.93));
          for (let y = fh + .45; y < eave - .1; y += .45) rectOn(sd, 0, sd.len, y, y + .035, .047, wood.clone().multiplyScalar(.72)); }
        if (floors === 2) rectOn(sd, 0, sd.len, fh - .09, fh + .09, .055, woodUp ? wood.clone().multiplyScalar(.7) : wallC.clone().multiplyScalar(.86));
        const nw = sd.len < 2.6 ? 0 : Math.max(1, Math.floor((sd.len - 1.4) / 2.9));
        for (let fl = 0; fl < floors; fl++) for (let w = 0; w < nw; w++) {
          const a = sd.len * (w + 1) / (nw + 1), isDoor = fl === 0 && si === front && w === Math.floor((nw - 1) / 2);
          if (isDoor) { const h0 = .02, h1 = Math.min(2.15, fh - .35);
            rectOn(sd, a - .62, a + .62, h0, h1 + .1, .06, frame); rectOn(sd, a - .5, a + .5, h0, h1, .075, wood.clone().multiplyScalar(.75), wood.clone().multiplyScalar(.6));
            rectOn(sd, a - .02, a + .02, h0, h1, .08, wood.clone().multiplyScalar(.45)); continue; }
          const b = fl * fh, hw = .62, s0 = b + (fl ? .85 : .95), s1 = Math.min(b + fh - .4, s0 + 1.25);
          if (s1 - s0 < .5) continue;
          rectOn(sd, a - hw, a + hw, s0 - .08, s1 + .08, .06, frame);                                   // frame
          rectOn(sd, a - hw + .1, a + hw - .1, s0, s1, .072, glass.clone().multiplyScalar(1.15), glass);  // glass (darker at the top: reveal shadow)
          rectOn(sd, a - .02, a + .02, s0, s1, .078, frame);                                            // mullion
          rectOn(sd, a - hw - .06, a + hw + .06, s0 - .14, s0 - .06, .1, frame.clone().multiplyScalar(.9)); // sill
          nWin++; } });
    }
    // roof edge: soffit (shadowed underside of the overhang) and fascia boards
    if (p.shape === 'gabled' || p.shape === 'hipped') { const ov = .5, eTop = eave - .08, fasc = frame.clone().lerp(roofC, .35);
      const E = (u, v, h) => { const q = at(u, v); return P(q[0], q[1], h); };
      const eaves = p.shape === 'hipped' ? [0, 1, 2, 3] : [0, 2];
      const corners = [[-ov, -ov], [L + ov, -ov], [L + ov, W + ov], [-ov, W + ov]], wallC4 = [[0, 0], [L, 0], [L, W], [0, W]];
      for (const i of eaves) { const j = (i + 1) % 4, a = corners[i], b = corners[j], wa = wallC4[i], wb = wallC4[j];
        quad(E(...wa, eave), E(...wb, eave), E(...b, eTop), E(...a, eTop), roofC.clone().multiplyScalar(.38));
        quad(E(...a, eTop), E(...b, eTop), E(...b, eTop - .2), E(...a, eTop - .2), fasc, fasc.clone().multiplyScalar(.9)); }
      if (p.shape === 'gabled') { // barge boards along the gable slopes and a small vent
        const top = p.h; for (const [u, sgn] of [[-ov, -1], [L + ov, 1]]) { const r = E(u, W / 2, top + .02), a = E(u, -ov, eTop), b = E(u, W + ov, eTop);
          const dn = v => [v[0], v[1] - .2, v[2]]; quad(a, r, dn(r), dn(a), fasc); quad(r, b, dn(b), dn(r), fasc); }
        if (W > 4 && p.h - eave > .9) for (const sd of [sides[1], sides[3]]) { const hc = eave + (p.h - eave) * .42; rectOn(sd, W / 2 - .35, W / 2 + .35, hc - .2, hc + .2, .05, roofC.clone().multiplyScalar(.35)); } }
      // ridge cap
      const hi = p.shape === 'hipped' ? Math.min(W / 2, L / 2 - .1) : -ov, r0 = at(hi, W / 2), r1 = at(L - hi, W / 2), rc = roofC.clone().multiplyScalar(.72), top = p.h + .06;
      if (Math.hypot(r1[0] - r0[0], r1[1] - r0[1]) > .3) { const w = .16; const o = [uy[0] * w, uy[1] * w];
        quad(P(r0[0] - o[0], r0[1] - o[1], top - .1), P(r1[0] - o[0], r1[1] - o[1], top - .1), P(r1[0], r1[1], top), P(r0[0], r0[1], top), rc);
        quad(P(r0[0], r0[1], top), P(r1[0], r1[1], top), P(r1[0] + o[0], r1[1] + o[1], top - .1), P(r0[0] + o[0], r0[1] + o[1], top - .1), rc.clone().multiplyScalar(.85)); }
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2}));
  mesh.frustumCulled = false; mesh.userData = {houses: nHouse, windows: nWin, tris: pos.length / 9};
  return mesh;
}

// faint ribbed texture for corrugated roof sheets (ribs run down the slope)
export function roofTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  for (let x = 0; x < 64; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#d9d9d9'); gr.addColorStop(.35, '#ffffff'); gr.addColorStop(.7, '#f2f2f2'); gr.addColorStop(1, '#d9d9d9'); g.fillStyle = gr; g.fillRect(x, 0, 16, 64); }
  g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, 62, 64, 2); // sheet lap line
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.userData.roof = true; return t;
}
// (Three.js version) normal map that matches the ribs above: the sheets are corrugated for real in the light (4 ribs per tile, the lap line at the bottom)
let ROOFN = null;
export function roofNormalMap() { if (ROOFN) return ROOFN;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const ph = x / S * 4 * Math.PI * 2, dh = Math.cos(ph) * .9, lap = y >= S - 4 ? (y === S - 4 ? -.8 : y === S - 1 ? .8 : 0) : 0;
    const n = [-dh, lap, 1], l = Math.hypot(...n), i = (y * S + x) * 4; im.data[i] = (n[0] / l * .5 + .5) * 255; im.data[i + 1] = (n[1] / l * .5 + .5) * 255; im.data[i + 2] = (n[2] / l * .5 + .5) * 255; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); ROOFN = new THREE.CanvasTexture(c); ROOFN.wrapS = ROOFN.wrapT = THREE.RepeatWrapping; ROOFN.anisotropy = 8; return ROOFN; }
// plaster for house walls: fine mottling, a darker splash band at the foot of the wall, faint rain streaks (tile 4 m wide, 6 m high)
let PLASTER = null;
export function plasterTexture() { if (PLASTER) return PLASTER;
  const W = 256, H = 384, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { const x = r() * W, y = r() * H, rr = .6 + r() * 2.2, v = 225 + r() * 30; g.fillStyle = `rgba(${v},${v},${v - 4},${.25 + r() * .3})`; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { const x = r() * W, y0 = r() * H * .6, len = 30 + r() * 110, gr = g.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, 'rgba(120,118,108,.10)'); gr.addColorStop(1, 'rgba(120,118,108,0)'); g.fillStyle = gr; g.fillRect(x, y0, 1.5 + r() * 3, len); }
  const gb = g.createLinearGradient(0, H, 0, H - 40); gb.addColorStop(0, 'rgba(95,88,70,.45)'); gb.addColorStop(1, 'rgba(95,88,70,0)'); g.fillStyle = gb; g.fillRect(0, H - 40, W, 40);   // splash band at the bottom (v = 0)
  PLASTER = new THREE.CanvasTexture(c); PLASTER.wrapS = PLASTER.wrapT = THREE.RepeatWrapping; PLASTER.colorSpace = THREE.SRGBColorSpace; PLASTER.anisotropy = 8; return PLASTER; }
