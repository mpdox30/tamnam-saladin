// The museum shop "บ้านข้าวตัง ศาลาดิน" and the small coffee house next to it, from Street View (Apr 2024) and Esri imagery.
// The museum is an open-sided hall: tiled floor, steel posts, a low corrugated gable roof with a front lean-to, and the big slatted name board.
// Geometry in local metres (x east, y north, h up); both buildings face the road on their south side.
import * as THREE from 'three';

const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);

function signTexture(lines, bg, fg, w = 1024, h = 180, slats = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (slats) { g.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < h; y += h / 6) g.fillRect(0, y, w, 3); }
  g.fillStyle = fg; g.textBaseline = 'middle'; g.textAlign = 'center';
  for (const [t, x, y, size, weight] of lines) { g.font = `${weight || 700} ${size}px Anuphan, Tahoma, sans-serif`; g.fillText(t, x * w, y * h); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// "ตลาดต้องชม" board east of the pavilion, text as on the board in Street View (Apr 2024): dark upper plank with the programme name,
// weathered lower plank with the market name and the provincial commerce office
function marketBoardTexture() {
  const w = 1040, h = 560, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = '#4e3a2a'; g.fillRect(0, 0, w, h * .44); g.fillStyle = '#8a8274'; g.fillRect(0, h * .44, w, h * .56);
  g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < h; y += h / 9) g.fillRect(0, y, w, 3);
  g.textBaseline = 'middle'; g.textAlign = 'left';
  const F = (size, weight = 700) => `${weight} ${size}px Anuphan, Tahoma, sans-serif`;
  const pair = (a, ca, b, cb, y, size, weight) => { g.font = F(size, weight); const wa = g.measureText(a).width, wb = g.measureText(b).width, gap = size * .25, x = (w - wa - gap - wb) / 2;
    g.fillStyle = ca; g.fillText(a, x, y); g.fillStyle = cb; g.fillText(b, x + wa + gap, y); };
  const one = (t, col, y, size, weight) => { g.font = F(size, weight); let s = size; while (g.measureText(t).width > w * .92 && s > 10) { s -= 2; g.font = F(s, weight); } g.fillStyle = col; g.textAlign = 'center'; g.fillText(t, w / 2, y); g.textAlign = 'left'; };
  g.strokeStyle = '#e2b84a'; g.lineWidth = 7; g.beginPath(); g.moveTo(w * .3, h * .1); g.quadraticCurveTo(w * .5, h * .02, w * .7, h * .1); g.stroke();
  pair('ตลาด', '#e9c45a', 'ต้องชม', '#2f5fa8', h * .2, 104, 800);
  pair('เอกลักษณ์พาณิชย์', '#e9c45a', 'อัตลักษณ์ของชุมชน', '#2f5fa8', h * .36, 40, 600);
  one('ตลาดประชารัฐต้องชม', '#e9c45a', h * .55, 70, 700);
  one('ตลาดน้ำคลองมหาสวัสดิ์ (บ้านศาลาดิน)', '#e9c45a', h * .72, 52, 600);
  one('สำนักงานพาณิชย์จังหวัดนครปฐม กระทรวงพาณิชย์', '#25407a', h * .88, 38, 600);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

class Kit {
  constructor() { this.parts = {}; this.roofs = {}; }
  add(k, g) { (this.parts[k] ||= []).push(g); }
  box(k, x0, y0, h0, x1, y1, h1) { const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(h1 - h0), Math.abs(y1 - y0)); g.translate((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2); this.add(k, g); }
  post(k, x, y, h0, h1, r = .07) { this.box(k, x - r, y - r, h0, x + r, y + r, h1); }
  // roof plane between two eave-parallel lines (along x): (y0,h0) -> (y1,h1), from x0 to x1, with a sheet thickness
  roof(k, x0, x1, y0, h0, y1, h1, t = .06) {
    const pos = [], uv = [], q = [P(x0, y0, h0), P(x1, y0, h0), P(x1, y1, h1), P(x0, y1, h1)], s = Math.hypot(y1 - y0, h1 - h0);
    const U = [[x0, 0], [x1, 0], [x1, s], [x0, s]];
    for (const dh of [0, -t]) for (const i of [0, 1, 2, 0, 2, 3]) { const v = q[i]; pos.push(v.x, v.y + dh, v.z); uv.push(U[i][0] / 1.6, U[i][1] / 1.8); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    (this.roofs[k] ||= []).push(g); }
}
const mergeGeos = geos => { const list = geos.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of list) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry(), hasUV = list.every(g => g.attributes.uv);
  for (const [name, size] of [['position', 3], ['normal', 3], ...(hasUV ? [['uv', 2]] : [])]) { const a = new Float32Array(n * size); let o = 0; for (const g of list) { a.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, size)); }
  return out; };

export function buildMuseumArea(roofTex) {
  const group = new THREE.Group(), K = new Kit();
  /* ---------- museum shop hall: x -5.6..7.6, y 0.8 (road side) .. 10.2 ---------- */
  const X0 = -5.6, X1 = 7.6, YF = .8, YE = 3.4, YR = 6.8, YB = 10.2, EF = 2.55, EM = 3.15, RH = 4.35;
  K.box('tile', X0 - .2, YF - .9, 0, X1 + .2, YB, .14);                          // orange tiled floor (runs out to the road edge)
  K.box('tileEdge', X0 - .2, YF - .95, 0, X1 + .2, YF - .85, .16);
  const nx = 4; for (let i = 0; i <= nx; i++) { const x = X0 + (X1 - X0) * i / nx;
    K.post('steel', x, YF, .14, EF); K.post('steel', x, YE, .14, EM); K.post('steel', x, YB - .1, .14, EM); }
  for (const y of [YF, YE, YB - .1]) K.box('steel', X0 - .1, y - .06, (y === YF ? EF : EM) - .16, X1 + .1, y + .06, (y === YF ? EF : EM));  // eave beams
  // trusses at the posts (gable frame) and the open gable ends
  for (let i = 0; i <= nx; i++) { const x = X0 + (X1 - X0) * i / nx; const a = [YE, EM], r = [YR, RH], b = [YB - .1, EM];
    for (const [p, q] of [[a, r], [r, b], [a, b]]) { const g = new THREE.CylinderGeometry(.04, .04, 1, 4); const A = P(x, p[0], p[1]), B = P(x, q[0], q[1]), d = B.clone().sub(A);
      g.translate(0, .5, 0); g.scale(1, d.length(), 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(A.x, A.y, A.z); K.add('steel', g); } }
  K.roof('roofM', X0 - .35, X1 + .35, YE - .45, EM - .14, YR, RH); K.roof('roofM', X0 - .35, X1 + .35, YB + .45, EM - .14, YR, RH);   // main gable
  K.roof('roofF', X0 - .3, X1 + .3, YF - .35, EF - .05, YE + .1, EM - .2);                                                         // front lean-to
  K.box('ridge', X0 - .35, YR - .14, RH - .02, X1 + .35, YR + .14, RH + .08);
  // the name board on the front of the main roof (brown slats, white letters)
  const sw = 8.6, sx = 1.2, sh = 1.55, sy = YE - .05, sb = EM + .05;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshLambertMaterial({map: signTexture([['บ้าน', .1, .36, 46], ['ข้าวตัง', .36, .52, 120, 800], ['ศาลาดิน', .78, .36, 70], ['BAN', .1, .78, 40], ['SALADIN', .78, .8, 46]], '#6e4e44', '#f3efe8'), side: THREE.FrontSide}));
  sign.position.copy(P(sx, sy - .05, sb + sh / 2)); group.add(sign);
  K.box('signBack', sx - sw / 2, sy, sb, sx + sw / 2, sy + .06, sb + sh); K.post('steel', sx - 3.2, sy + .1, EM, sb + sh - .1, .05); K.post('steel', sx + 3.2, sy + .1, EM, sb + sh - .1, .05);
  // inside: shop shelves along the back and the east side, counters and the white freezer, a few tables on the green mat (west half)
  K.box('shelf', X0 + .3, YB - .8, .14, X1 - .3, YB - .3, 1.9); K.box('goods', X0 + .4, YB - .85, .9, X1 - .4, YB - .75, 1.7);
  K.box('shelf', X1 - .8, YE + .4, .14, X1 - .3, YB - 1, 1.6); K.box('goods', X1 - .85, YE + .5, .7, X1 - .78, YB - 1.1, 1.5);
  K.box('counter', 1.5, 6.0, .14, 4.2, 6.7, 1.0); K.box('freezer', 4.6, 6.0, .14, 5.8, 6.7, .95);
  K.box('mat', X0 + .3, YE + .2, .14, -1.2, YB - 1.2, .16);
  for (const [x, y] of [[-4.2, 5], [-2.4, 7.2]]) { K.box('table', x - .55, y - .55, .78, x + .55, y + .55, .83); K.post('steel', x, y, .14, .78, .04); }
  /* ---------- coffee house: x -12.3..-6.2, y 1.4 .. 8.4, brown corrugated gable with a front lean-to ---------- */
  const C0 = -12.3, C1 = -6.2, CF = 1.4, CE = 3.4, CR = 5.9, CB = 8.4, cEF = 2.25, cEM = 2.6, cRH = 3.45;
  K.box('grass', C0, CF - 1.4, 0, C1, CF + .4, .06); K.box('slab', C0, CF + .4, 0, C1, CB, .12);
  for (const x of [C0 + .15, (C0 + C1) / 2, C1 - .15]) { K.post('wood', x, CF, .06, cEF, .06); K.post('wood', x, CE, .12, cEM, .07); }
  K.box('wood', C0, CF - .05, cEF - .14, C1, CF + .05, cEF); K.box('wood', C0, CE - .05, cEM - .14, C1, CE + .05, cEM);
  K.box('slats', C0 + .05, CB - .12, .12, C1 - .05, CB, cEM);                                  // back wall: dark timber slats
  K.box('slats', C0, CE + .2, .12, C0 + .1, CB, cEM); K.box('lattice', C0, CF + .5, .12, C0 + .06, CE, 1.8);   // west wall + lattice screen
  K.roof('roofC', C0 - .3, C1 + .3, CE - .4, cEM - .12, CR, cRH); K.roof('roofC', C0 - .3, C1 + .3, CB + .4, cEM - .12, CR, cRH);
  K.roof('roofC', C0 - .25, C1 + .25, CF - .45, cEF - .06, CE + .1, cEM - .18);
  K.box('ridgeC', C0 - .3, CR - .12, cRH - .02, C1 + .3, CR + .12, cRH + .07);
  K.box('counter', C0 + .4, CE + .5, .12, C0 + 2.6, CE + 1.1, 1.05); K.box('bar', C0 + .3, CF + .5, .9, C0 + 2.0, CF + .8, .95);
  for (const h of [.12, .4, .68]) K.box('tyre', -8.4, 4.6, h, -7.6, 5.4, h + .26);              // stacked red tyre seats
  const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(3.6, .8), new THREE.MeshLambertMaterial({map: signTexture([['กาแฟสด  บ้านข้าวตัง', .5, .36, 70, 500], ['Khao Tang coffee house', .5, .76, 44, 400]], '#f4f2ec', '#2a2a2a', 768, 170, false)}));
  sign2.position.copy(P(C0 + 2.3, CF + .15, cEF + .5)); group.add(sign2);
  K.box('signBack', C0 + .5, CF + .2, cEF + .1, C0 + 4.1, CF + .26, cEF + .9);

  const col = {tile: 0xc8663f, tileEdge: 0x9a4a2c, steel: 0xd9dcdc, ridge: 0x8f8b84, signBack: 0x4c3a33, shelf: 0x8a6a4c, goods: 0xb98a5a, counter: 0xe9e6de, freezer: 0xf4f6f4,
    mat: 0x3f8a4a, table: 0xf0efe9, grass: 0x5e9a3e, slab: 0xb8b2a6, wood: 0x6b4a33, slats: 0x3e2e24, lattice: 0x8a6a4a, ridgeC: 0x6e3a2c, bar: 0x7a5a40, tyre: 0xb83a30};
  for (const [k, geos] of Object.entries(K.parts)) { const m = new THREE.Mesh(mergeGeos(geos), new THREE.MeshLambertMaterial({color: col[k] ?? 0xcccccc})); m.frustumCulled = false; group.add(m); }
  const roofCol = {roofM: 0xb5aea3, roofF: 0xbcb4a8, roofC: 0x9b4c38};
  for (const [k, geos] of Object.entries(K.roofs)) { const m = new THREE.Mesh(mergeGeos(geos), new THREE.MeshLambertMaterial({color: roofCol[k], map: roofTex || null, side: THREE.DoubleSide})); m.frustumCulled = false; group.add(m); }
  return group;
}

/* ---------- open-sided sheds (gable facing the road) and front porches with shade nets, for axis-aligned footprints ---------- */
// sheds: features with k 'openshed' (rect = roof outline); porches: features with props.porch = [x0, x1, yFront, yWall]
export function buildOpenSheds(sheds, porches, roofTex) {
  const group = new THREE.Group(), K = new Kit();
  for (const f of sheds) { const r = f.properties.rect, xs = r.map(p => p[0]), ys = r.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), E = f.properties.eave || 2.7, R = f.properties.h || 3.7, xm = (x0 + x1) / 2;
    K.box('slab', x0, y0, 0, x1, y1, .12);
    const ny = Math.max(2, Math.round((y1 - y0) / 3)); for (let i = 0; i <= ny; i++) { const y = y0 + .2 + (y1 - y0 - .4) * i / ny; K.post('concrete', x0 + .2, y, .12, E, .1); K.post('concrete', x1 - .2, y, .12, E, .1); }
    K.box('beam', x0 + .1, y0, E - .15, x0 + .3, y1, E); K.box('beam', x1 - .3, y0, E - .15, x1 - .1, y1, E);
    // gable roof with the ridge running north-south (gable end towards the road), teal fascia and brown barge boards on the front
    const roofX = (xa, xb, ha, hb) => { const pos = [], uv = [], s = Math.hypot(xb - xa, hb - ha), q = [P(xa, y0 - .5, ha), P(xa, y1 + .4, ha), P(xb, y1 + .4, hb), P(xb, y0 - .5, hb)], U = [[0, y0], [0, y1], [s, y1], [s, y0]];
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(q[i].x, q[i].y, q[i].z); uv.push(U[i][1] / 1.6, U[i][0] / 1.8); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); (K.roofs.roofS ||= []).push(g); };
    roofX(x0 - .45, xm, E - .12, R); roofX(x1 + .45, xm, E - .12, R);
    K.box('teal', x0 - .5, y0 - .55, E - .3, x0 - .4, y1 + .45, E - .1); K.box('teal', x1 + .4, y0 - .55, E - .3, x1 + .5, y1 + .45, E - .1);
    const barge = (xa, ha) => { const g = new THREE.BoxGeometry(Math.hypot(xm - xa, R - ha), .28, .06); g.rotateZ(Math.atan2(R - ha, xm - xa)); const c = P((xa + xm) / 2, y0 - .52, (ha + R) / 2 - .1); g.translate(c.x, c.y, c.z); K.add('brown', g); };
    barge(x0 - .45, E - .12); barge(x1 + .45, E - .12);
    for (let i = 0; i < 3; i++) { const y = y0 + 2.5 + i * 3.2; if (y > y1 - 1) break; K.box('table', xm - 1.1, y - .5, .75, xm + 1.1, y + .5, .8); K.post('wood', xm - .9, y, .12, .75, .04); K.post('wood', xm + .9, y, .12, .75, .04); }
    K.box('table', x1 - 1.4, y0 + .6, .12, x1 - .5, y0 + 1.6, 1.1);          // drinks crates / counter by the road
  }
  const nets = [];
  for (const f of porches) { const [x0, x1, yF, yW] = f.properties.porch, E = (f.properties.eave || 2.7) - .25;
    K.box('slab', x0, yF, 0, x1, yW, .1);
    const n = Math.max(2, Math.round((x1 - x0) / 3.2)); for (let i = 0; i <= n; i++) K.post('woodPost', x0 + .2 + (x1 - x0 - .4) * i / n, yF + .3, .1, E, .07);
    nets.push([x0 - .2, x1 + .2, yF + .1, E - .05, yF - 1.3, E - .5]); }   // shade net stretched out from the eave over the road edge
  for (const s of sheds) { const r = s.properties.rect, xs = r.map(p => p[0]), y0 = Math.min(...r.map(p => p[1])); nets.push([Math.min(...xs) - .3, Math.max(...xs) + .3, y0 - .3, (s.properties.eave || 2.7) - .35, y0 - 1.5, (s.properties.eave || 2.7) - .8]); }
  const col = {slab: 0xa9a59c, concrete: 0xdedad2, beam: 0x8a6a4c, teal: 0x2f9a9a, brown: 0x7a4a30, table: 0xd8d2c4, wood: 0x6b4a33, woodPost: 0xd9d3c6};
  for (const [k, geos] of Object.entries(K.parts)) { const m = new THREE.Mesh(mergeGeos(geos), new THREE.MeshLambertMaterial({color: col[k] ?? 0xcccccc})); m.frustumCulled = false; group.add(m); }
  for (const [k, geos] of Object.entries(K.roofs)) { const m = new THREE.Mesh(mergeGeos(geos), new THREE.MeshLambertMaterial({color: 0xa7abab, map: roofTex || null, side: THREE.DoubleSide})); m.frustumCulled = false; group.add(m); }
  if (nets.length) { const pos = []; for (const [x0, x1, ya, ha, yb, hb] of nets) { const q = [P(x0, ya, ha), P(x1, ya, ha), P(x1, yb, hb), P(x0, yb, hb)]; for (const i of [0, 1, 2, 0, 2, 3]) pos.push(q[i].x, q[i].y, q[i].z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({color: 0x1d2224, transparent: true, opacity: .82, side: THREE.DoubleSide, depthWrite: false})); m.renderOrder = 2; m.frustumCulled = false; group.add(m); }
  return group;
}

/* ---------- water-hyacinth & potting-soil yard (station 7, Street View Apr 2024): open work shed with the group's banner, block wall,
   soil heap, the excavator and the row of sorting bins; the hoop greenhouse is drawn by dryer.js ---------- */
// features: k 'workshed', props.rect = 4 corners (any rotation); the open long side faces props.open ('s' = towards the road)
const flushInto = (K, group, col, roofCol, roofTex) => {
  for (const [k, geos] of Object.entries(K.parts)) { const m = new THREE.Mesh(mergeGeos(geos), new THREE.MeshLambertMaterial({color: col[k] ?? 0xcccccc})); m.frustumCulled = false; group.add(m); }
  for (const [k, geos] of Object.entries(K.roofs)) { const m = new THREE.Mesh(mergeGeos(geos), new THREE.MeshLambertMaterial({color: roofCol, map: roofTex || null, side: THREE.DoubleSide})); m.frustumCulled = false; group.add(m); } };
// a sub-group placed at local point (x, y) and turned by ang (radians, counter-clockwise in plan)
const placed = (x, y, ang) => { const g = new THREE.Group(); g.position.copy(P(x, y, 0)); g.rotation.y = ang; return g; };
export function buildWorkYard(features, roofTex, yard = {}) {
  const group = new THREE.Group();
  const col = {slab: 0xa8a49b, steel: 0xc9ccca, beam: 0x8f8d86, block: 0xb9b8b2, sacks: 0xd9cfae, bin: 0x2f6fb0, drum: 0x9aa0a4, table: 0xd8d2c4, soil: 0x6e5a44,
    track: 0x2a2b2d, trackBody: 0x3a3c3e, green: 0x3f9a3a, glass: 0x2a3a44, counterW: 0x2f7a2e, yellowArm: 0xc8b23a, binY: 0xe8c22a, binG: 0x3c8a4a, binR: 0xc23a3a, binB: 0x2a5aa8, binW: 0xc9c9c4};
  for (const f of features) { const p = f.properties, r = p.rect;
    // shed frame: long side along u, depth along v, centred on the rect
    const cx = r.reduce((s_, q) => s_ + q[0], 0) / 4, cy = r.reduce((s_, q) => s_ + q[1], 0) / 4;
    let [A, B, C, D] = r; const l01 = Math.hypot(B[0] - A[0], B[1] - A[1]), l12 = Math.hypot(C[0] - B[0], C[1] - B[1]); if (l12 > l01) [A, B, C, D] = [B, C, D, A];
    const ang = Math.atan2(B[1] - A[1], B[0] - A[0]), L = Math.max(l01, l12), W = Math.min(l01, l12);
    const K = new Kit(), x0 = -L / 2, x1 = L / 2, y0 = -W / 2, y1 = W / 2, E = p.eave || 2.7, R = p.h || 3.4;
    // which local side faces the road (south): flip so that y0 is the open front
    const nrm = [-Math.sin(ang), Math.cos(ang)], front = (p.open || 's') === 's' ? (nrm[1] > 0 ? 1 : -1) : (nrm[1] > 0 ? -1 : 1);
    const Y = v => v * front;                                                            // front side is local y = -W/2 after the flip
    K.box('slab', x0, y0, 0, x1, y1, .12);
    const nx = Math.max(2, Math.round(L / 3)); for (let i = 0; i <= nx; i++) { const x = x0 + .2 + (L - .4) * i / nx; K.post('steel', x, Y(y0 + .2), .12, E, .07); K.post('steel', x, Y(y1 - .2), .12, E, .07); }
    K.box('beam', x0, Y(y0 + .1), E - .15, x1, Y(y0 + .3), E); K.box('beam', x0, Y(y1 - .3), E - .15, x1, Y(y1 - .1), E);
    K.box('block', x0 + .1, Y(y1 - .3), .12, x1 - .1, Y(y1 - .05), p.wallH || 2.0);        // back wall: cement blocks
    K.roof('roofW', x0 - .4, x1 + .4, Y(y0 - .45), E - .12, 0, R); K.roof('roofW', x0 - .4, x1 + .4, Y(y1 + .45), E - .12, 0, R);
    K.box('sacks', x0 + .8, Y(.1), .12, x0 + 2.4, Y(1.1), .7); K.box('bin', x0 + 3.2, Y(.3), .12, x0 + 3.9, Y(1.0), .9); K.box('bin', x0 + 4.1, Y(.3), .12, x0 + 4.8, Y(1.0), .9);
    const drum = new THREE.CylinderGeometry(.55, .55, 1.1, 10); drum.rotateZ(Math.PI / 2); const dc = P(x1 - 2.2, Y(.4), .9); drum.translate(dc.x, dc.y, dc.z); K.add('drum', drum);
    K.box('table', x1 - 4.2, Y(-.6), .78, x1 - 3.0, Y(.4), .83);
    const g = placed(cx, cy, ang); flushInto(K, g, col, 0xb4b0a6, roofTex);
    if (p.banner) { const w = Math.min(7, L - 1), ban = new THREE.Mesh(new THREE.PlaneGeometry(w, .9), new THREE.MeshLambertMaterial({map: signTexture([['ผลิตดินพร้อมปลูก', .5, .5, 92, 700]], '#2f8f8a', '#ffffff', 768, 130, false), side: THREE.DoubleSide}));
      ban.position.copy(P(x0 + .5 + w / 2, Y(y0) - front * .03, E - .65)); ban.rotation.y = front > 0 ? 0 : Math.PI; g.add(ban); }
    group.add(g);
  }
  const K = new Kit();
  // soil heap
  if (yard.heap) { const [hx, hy] = yard.heap, g = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(2.0, 1.2, 1.5); const c = P(hx, hy, 0); g.translate(c.x, c.y, c.z); K.add('soil', g); }
  // row of coloured sorting bins by the road
  if (yard.bins) { const [bx, by, bang] = yard.bins, cols = ['binY', 'binW', 'binG', 'binR', 'binW', 'binB'];
    cols.forEach((k, i) => { const u = i * .8, x = bx + Math.cos(bang) * u, y = by + Math.sin(bang) * u; K.box(k, x - .3, y - .3, 0, x + .3, y + .3, 1.0); }); }
  flushInto(K, group, col, 0xb4b0a6, roofTex);
  // excavator, built facing +y in its own frame, then turned
  if (yard.excavator) { const [ex, ey, heading] = yard.excavator, X = new Kit();
    for (const dx of [-1.05, 1.05]) X.box('track', dx - .3, -1.6, 0, dx + .3, 1.6, .62);
    X.box('trackBody', -.8, -.9, .62, .8, .9, .85); X.box('green', -1.15, -1.3, .85, 1.15, 1.0, 1.75);
    X.box('green', -1.1, .5, 1.75, -.05, 1.4, 2.75); X.box('glass', -1.0, 1.38, 1.95, -.15, 1.42, 2.6); X.box('counterW', -1.15, -1.6, .85, 1.15, -1.25, 1.6);
    const arm = (a, b, w) => { const A2 = P(...a), B2 = P(...b), d = B2.clone().sub(A2), g = new THREE.BoxGeometry(w, w * 1.3, d.length()); g.translate(0, 0, d.length() / 2); g.lookAt(d); g.translate(A2.x, A2.y, A2.z); X.add('yellowArm', g); };
    arm([.35, 1.0, 1.6], [.35, 3.6, 3.6], .32); arm([.35, 3.6, 3.6], [.35, 4.5, 1.2], .26); X.box('track', -.1, 4.25, .5, .8, 4.9, 1.2);
    const g = placed(ex, ey, heading - Math.PI / 2); flushInto(X, g, col, 0, null); group.add(g); }
  return group;
}

/* ---------- roadside pavilion by the grease-trap station (Street View Apr 2024): hipped terracotta tile roof, green columns,
   white-tiled floor raised on three steps, low panels with diamond motifs; the TAT Tourist Information kiosk beside it; the market name board ---------- */
function tileTexture() { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#c4644a'; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 16) { const gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#a94f39'); gr.addColorStop(.25, '#d27a5e'); gr.addColorStop(1, '#b85a42'); g.fillStyle = gr; g.fillRect(0, y, 64, 16); }
  g.fillStyle = 'rgba(60,20,10,.25)'; for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 2, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function buildPavilionArea(pavilions, kiosks, boards) {
  const group = new THREE.Group(), K = new Kit(), tilePos = [], tileUV = [];
  const tri = (a, b, c, ua, ub, uc) => { for (const [v, u] of [[a, ua], [b, ub], [c, uc]]) { tilePos.push(v.x, v.y, v.z); tileUV.push(u[0], u[1]); } };
  for (const f of pavilions) { const r = f.properties.rect, xs = r.map(q => q[0]), ys = r.map(q => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), FL = .62, E = 3.0, R = 5.1, ov = .7;
    // raised floor, three steps on the road (north) side, low side panels
    K.box('floor', x0 + .3, y0 + .3, 0, x1 - .3, y1 - .3, FL); K.box('floorTop', x0 + .3, y0 + .3, FL - .02, x1 - .3, y1 - .3, FL + .01);
    const xm = (x0 + x1) / 2; for (let i = 0; i < 3; i++) K.box('floor', xm - 1.1, y1 - .3 + i * .32, 0, xm + 1.1, y1 - .3 + (i + 1) * .32, FL - i * .2);
    for (const sx of [xm - 1.5, xm + 1.5]) K.box('panel', sx - .35, y1 - .5, FL, sx + .35, y1 - .2, FL + 1.3);
    // green columns and beams, white fascia
    for (const x of [x0 + .5, xm, x1 - .5]) for (const y of [y0 + .5, (y0 + y1) / 2, y1 - .5]) if (!(x === xm && y === (y0 + y1) / 2)) K.box('greenCol', x - .17, y - .17, FL, x + .17, y + .17, E);
    K.box('fascia', x0 - ov + .1, y0 - ov + .1, E - .1, x1 + ov - .1, y0 - ov + .2, E + .12); K.box('fascia', x0 - ov + .1, y1 + ov - .2, E - .1, x1 + ov - .1, y1 + ov - .1, E + .12);
    K.box('fascia', x0 - ov + .1, y0 - ov + .1, E - .1, x0 - ov + .2, y1 + ov - .1, E + .12); K.box('fascia', x1 + ov - .2, y0 - ov + .1, E - .1, x1 + ov - .1, y1 + ov - .1, E + .12);
    K.box('greenCol', x0 + .3, y0 + .3, E - .25, x1 - .3, y1 - .3, E - .1);
    // hipped roof (ridge north-south), tile rows follow the slope
    const a = [x0 - ov, y0 - ov], b = [x1 + ov, y0 - ov], c = [x1 + ov, y1 + ov], d = [x0 - ov, y1 + ov], hw = (x1 - x0) / 2 + ov, rA = [xm, y0 - ov + hw], rB = [xm, y1 + ov - hw];
    const V = (p, h) => P(p[0], p[1], h), sl = Math.hypot(hw, R - E);
    tri(V(a, E), V(b, E), V(rA, R), [a[0], 0], [b[0], 0], [xm, sl]);                         // south hip
    tri(V(c, E), V(d, E), V(rB, R), [c[0], 0], [d[0], 0], [xm, sl]);                         // north hip (faces the road)
    for (const [p, q, r1, r2] of [[b, c, rA, rB], [d, a, rB, rA]]) { tri(V(p, E), V(q, E), V(r2, R), [p[1], 0], [q[1], 0], [r2[1], sl]); tri(V(p, E), V(r2, R), V(r1, R), [p[1], 0], [r2[1], sl], [r1[1], sl]); }
    const ridge = (p, q, h0, h1) => { const A = P(p[0], p[1], h0 + .08), B = P(q[0], q[1], h1 + .08), dd = B.clone().sub(A), g = new THREE.CylinderGeometry(.11, .11, dd.length(), 6);
      g.translate(0, dd.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dd.normalize())); g.translate(A.x, A.y, A.z); K.add('ridgeTile', g); };
    ridge(rA, rB, R, R); for (const [p, rr] of [[a, rA], [b, rA], [c, rB], [d, rB]]) ridge(p, rr, E, R);
    // inside: stacks of white buckets, blue hose coil, a display board
    for (let i = 0; i < 6; i++) { const g = new THREE.CylinderGeometry(.22, .18, .9 + (i % 3) * .25, 10); const p0 = P(xm - 1 + (i % 3) * .5, (y0 + y1) / 2 + .6 - Math.floor(i / 3) * .5, FL + .45 + (i % 3) * .12); g.translate(p0.x, p0.y, p0.z); K.add('bucket', g); }
    { const g = new THREE.TorusGeometry(.35, .1, 6, 12); g.rotateX(Math.PI / 2); const p0 = P(xm + 1.2, (y0 + y1) / 2 + .3, FL + .12); g.translate(p0.x, p0.y, p0.z); K.add('hose', g); }
    K.box('board', xm - 1.2, y0 + .6, FL + .9, xm + 1.2, y0 + .7, FL + 2.0);
  }
  for (const f of kiosks) { const r = f.properties.rect, xs = r.map(q => q[0]), ys = r.map(q => q[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    K.box('kiosk', x0, y0, 0, x1, y1, 2.7); K.box('kioskGlass', x0 + .3, y1, .2, x1 - .3, y1 + .03, 2.1); K.box('kioskRoof', x0 - .15, y0 - .15, 2.7, x1 + .15, y1 + .15, 2.85);
    K.box('fasciaW', x0 - .1, y1 + .02, 2.1, x1 + .1, y1 + .12, 2.85);
    const sgn = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + .2, .75), new THREE.MeshLambertMaterial({map: signTexture([['i', .3, .5, 120, 800], ['Tourist Information', .66, .5, 64, 600]], '#f6f7f8', '#1f3f9a', 768, 150, false)}));
    sgn.position.copy(P((x0 + x1) / 2, y1 + .13, 2.47)); sgn.rotation.y = Math.PI; group.add(sgn); }   // faces the road (north)
  for (const f of boards) { const [bx, by] = f.at;                                                  // wooden market name board on two posts, facing the road
    K.post('wood', bx - 1.0, by, 0, 2.6, .07); K.post('wood', bx + 1.0, by, 0, 2.6, .07); K.box('boardWood', bx - 1.35, by - .06, 1.1, bx + 1.35, by + .02, 2.6);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.4), new THREE.MeshLambertMaterial({map: marketBoardTexture()}));
    t.position.copy(P(bx, by + .04, 1.85)); t.rotation.y = Math.PI; group.add(t); }
  const col = {floor: 0xe9e6de, floorTop: 0xf4f3ee, panel: 0xdcd6c8, greenCol: 0x4f8a4a, fascia: 0xf1f1ec, ridgeTile: 0xa9553f, bucket: 0xf2f4f5, hose: 0x2f7fd6, board: 0xe6e0cf,
    kiosk: 0x6e5a4c, kioskGlass: 0x3a4f5c, kioskRoof: 0x8f8a84, fasciaW: 0xf4f5f6, wood: 0x5e4630, boardWood: 0x5e4630};
  for (const [k, geos] of Object.entries(K.parts)) { const m = new THREE.Mesh(mergeGeos(geos), new THREE.MeshLambertMaterial({color: col[k] ?? 0xcccccc})); m.frustumCulled = false; group.add(m); }
  if (tilePos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tilePos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tileUV.map((v, i) => i % 2 ? v / .42 : v / .3), 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({map: tileTexture(), side: THREE.DoubleSide})); m.frustumCulled = false; group.add(m); }
  return group;
}

/* ---------- waste-management learning centre (Street View 2019/2024): container-style office with a glass front and a raised grey name board,
   an open lean-to and a small green washroom beside it; precast concrete fence along the lane to the west ---------- */
export function buildLearningCentre(features, fences = []) {
  const group = new THREE.Group(), K = new Kit();
  for (const f of features) { const r = f.properties.rect, xs = r.map(q => q[0]), ys = r.map(q => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx1 = x0 + 3.8, wx0 = x1 - 2.7;
    // container office (front = south, y0)
    K.box('tiles', x0 - .3, y0 - 1.3, 0, cx1 + .3, y1, .12);
    K.box('white', x0, y0, .12, cx1, y1, 2.65); K.box('greyFrame', x0 - .05, y0 - .05, 2.55, cx1 + .05, y1 + .05, 2.8);
    K.box('glass', x0 + .9, y0 - .04, .5, cx1 - .2, y0 + .02, 2.4); K.box('greyFrame', x0 + .1, y0 - .05, .12, x0 + .9, y0 + .02, 2.55);
    for (let i = 0; i <= 4; i++) { const x = x0 + .9 + (cx1 - .2 - x0 - .9) * i / 4; K.box('alu', x - .04, y0 - .06, .5, x + .04, y0 - .02, 2.4); }
    K.box('alu', x0 + .9, y0 - .06, 1.45, cx1 - .2, y0 - .02, 1.52); K.box('greyFrame', x0 + .9, y0 - .05, .12, cx1 - .2, y0 + .02, .5);
    K.box('greyFrame', x0 + .3, y0 + .5, 2.8, cx1 - .1, y0 + .7, 4.0);                                   // name board frame
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(cx1 - x0 - .5, 1.15), new THREE.MeshLambertMaterial({map: signTexture([['ศูนย์เรียนรู้การจัดการขยะมูลฝอยแบบครบวงจร', .55, .36, 50, 600], ['องค์การบริหารส่วนตำบลมหาสวัสดิ์', .55, .72, 50, 600]], '#5a6064', '#f2f2ee', 1024, 200, false)}));
    sg.position.copy(P((x0 + .3 + cx1 - .1) / 2, y0 + .48, 3.4)); group.add(sg);
    // open lean-to and the green washroom
    K.box('greenWall', wx0, y0 + .4, .12, x1, y1, 2.5); K.box('whiteBand', wx0 - .15, y0 + .25, 2.5, x1 + .15, y1 + .15, 2.65);
    K.roof('roofG', wx0 - .3, x1 + .3, y0 + .1, 2.7, y1 + .3, 3.05); K.box('sink', wx0 + .6, y0 + .3, .8, wx0 + 1.6, y0 + .45, .9);
    K.post('steel', cx1 + .2, y0 + .3, .12, 2.3, .05); K.post('steel', wx0 - .15, y0 + .3, .12, 2.3, .05); K.roof('roofL', cx1, wx0, y0 + .2, 2.35, y1, 2.6);
    K.box('junk', cx1 + .3, y1 - 1.4, .12, wx0 - .3, y1 - .2, 1.1);
  }
  for (const [a, b] of fences) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 3);   // precast concrete panels between posts
    for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; K.post('fencePost', x, y, 0, 2.1, .1); }
    const g = new THREE.BoxGeometry(.08, 1.9, L); const ang = Math.atan2(b[0] - a[0], -(b[1] - a[1])); g.rotateY(ang); const c = P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .95); g.translate(c.x, c.y, c.z); K.add('fence', g); }
  const col = {tiles: 0xcfccc4, white: 0xeeeeea, greyFrame: 0x5f6569, glass: 0x34474f, alu: 0xb9bec2, greenWall: 0x3f8a4e, whiteBand: 0xf2f2ee, sink: 0xe8e6e0, steel: 0xc9ccca, junk: 0xa08a6a, fencePost: 0xc4c2bc, fence: 0xbdbbb4};
  flushInto(K, group, col, 0x3f8a5a, null);
  return group;
}

/* ---------- public toilet blocks (Street View Apr 2024): two small buildings side by side, each with a hipped cement-tile roof, blue fascia board,
   orange-red rendered walls and a breeze-block privacy screen in front of the entrance ---------- */
function breezeTexture() { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#d9785e'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(90,40,25,.35)'; g.lineWidth = 2;
  for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 64) { g.strokeRect(x + ((y / 32) % 2) * 32, y, 64, 32); }
  g.fillStyle = '#2a2220'; for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) if ((x / 32 + y / 32) % 2 === 0) g.fillRect(x + 8, y + 10, 16, 10);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
export function buildToiletBlocks(features) {
  const group = new THREE.Group(), tileTex = tileTexture(), brTex = breezeTexture();
  for (const f of features) { const r = f.properties.rect;
    const cx = r.reduce((s_, q) => s_ + q[0], 0) / 4, cy = r.reduce((s_, q) => s_ + q[1], 0) / 4;
    let [A, B, C, D] = r; const l01 = Math.hypot(B[0] - A[0], B[1] - A[1]), l12 = Math.hypot(C[0] - B[0], C[1] - B[1]); if (l12 > l01) [A, B, C, D] = [B, C, D, A];
    const ang = Math.atan2(B[1] - A[1], B[0] - A[0]), L = Math.max(l01, l12), W = Math.min(l01, l12), nrm = [-Math.sin(ang), Math.cos(ang)], s = nrm[1] > 0 ? 1 : -1;   // front (south) at local y = -s*W/2
    const g = placed(cx, cy, ang), K = new Kit(), tilePos = [], tileUV = [], brPos = [], brUV = [];
    const tri = (arr, uvs, a, b, c, ua, ub, uc) => { for (const [v, u] of [[a, ua], [b, ub], [c, uc]]) { arr.push(v.x, v.y, v.z); uvs.push(u[0], u[1]); } };
    const gap = .25, bw = (L - gap) / 2, E = 2.5, R = 4.0, ov = .55;
    for (const k of [0, 1]) { const x0 = -L / 2 + k * (bw + gap), x1 = x0 + bw, xm = (x0 + x1) / 2, y0 = -W / 2 + .9, y1 = W / 2;   // walls set back from the front screen
      const Yf = v => v * s;
      K.box('wallT', x0, Math.min(Yf(y0), Yf(y1)), 0, x1, Math.max(Yf(y0), Yf(y1)), E);
      K.box('blue', x0 - ov, Math.min(Yf(y0 - ov), Yf(y1 + ov)), E - .28, x1 + ov, Math.max(Yf(y0 - ov), Yf(y1 + ov)), E - .04);   // fascia band (seen under the eaves)
      K.box('door', xm - 1.1, Yf(y0) - s * .02, .1, xm - .3, Yf(y0) + s * .01, 2.0); K.box('door', xm + .3, Yf(y0) - s * .02, .1, xm + 1.1, Yf(y0) + s * .01, 2.0);
      K.box('sign', xm - .12, Yf(y0) - s * .03, 2.05, xm + .12, Yf(y0) - s * .02, 2.3);
      K.box('slab', x0 - .3, Math.min(Yf(-W / 2), Yf(y1)), 0, x1 + .3, Math.max(Yf(-W / 2), Yf(y1)), .08);
      // hipped roof over this block
      const a = [x0 - ov, y0 - ov], b = [x1 + ov, y0 - ov], c = [x1 + ov, y1 + ov], d = [x0 - ov, y1 + ov], hw = Math.min((x1 - x0) / 2, (y1 - y0) / 2) + ov;
      const longX = (x1 - x0) >= (y1 - y0), ym = (y0 + y1) / 2;
      const rA = longX ? [x0 - ov + hw, ym] : [xm, y0 - ov + hw], rB = longX ? [x1 + ov - hw, ym] : [xm, y1 + ov - hw];
      const V = (p, h) => P(p[0], Yf(p[1]), h), sl = Math.hypot(hw, R - E);
      const faces = longX ? [[a, b, rB, rA], [c, d, rA, rB]] : [[b, c, rB, rA], [d, a, rA, rB]];
      for (const [p, q, r1, r2] of faces) { tri(tilePos, tileUV, V(p, E), V(q, E), V(r1, R), [0, 0], [3, 0], [3, sl]); tri(tilePos, tileUV, V(p, E), V(r1, R), V(r2, R), [0, 0], [3, sl], [0, sl]); }
      const ends = longX ? [[d, a, rA], [b, c, rB]] : [[a, b, rA], [c, d, rB]];
      for (const [p, q, rr] of ends) tri(tilePos, tileUV, V(p, E), V(q, E), V(rr, R), [0, 0], [3, 0], [1.5, sl]);
      // breeze-block privacy screen in front of the entrance (L-shaped)
      const sy = -W / 2 + .2, sx0 = xm - 1.4, sx1 = xm + 1.4, sh = 1.75;
      const quad = (pA, pB, h0, h1, u0, u1) => { const q = [P(pA[0], Yf(pA[1]), h0), P(pB[0], Yf(pB[1]), h0), P(pB[0], Yf(pB[1]), h1), P(pA[0], Yf(pA[1]), h1)];
        for (const [i, u] of [[0, [u0, 0]], [1, [u1, 0]], [2, [u1, h1 / .64]], [0, [u0, 0]], [2, [u1, h1 / .64]], [3, [u0, h1 / .64]]]) { brPos.push(q[i].x, q[i].y, q[i].z); brUV.push(u[0], u[1]); } };
      for (const dy of [0, .12]) quad([sx0, sy + dy], [sx1, sy + dy], 0, sh, 0, (sx1 - sx0) / .64);
      quad([sx1, sy], [sx1, y0 - .05], 0, sh, 0, (y0 - sy) / .64);
      K.box('cap', sx0 - .03, Math.min(Yf(sy - .03), Yf(sy + .15)), sh, sx1 + .03, Math.max(Yf(sy - .03), Yf(sy + .15)), sh + .06);
    }
    const col = {wallT: 0xd9694e, blue: 0x3a7fc0, door: 0x2c2624, sign: 0xf2f2ee, slab: 0xa8a49b, cap: 0xc9604a};
    flushInto(K, g, col, 0, null);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tilePos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(tileUV.map((v, i) => i % 2 ? v / .42 : v / .3 * 1), 2)); tg.computeVertexNormals();
    const tm = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({map: tileTex, side: THREE.DoubleSide})); tm.frustumCulled = false; g.add(tm);
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(brPos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(brUV, 2)); bg.computeVertexNormals();
    const bm = new THREE.Mesh(bg, new THREE.MeshLambertMaterial({map: brTex, side: THREE.DoubleSide})); bm.frustumCulled = false; g.add(bm);
    group.add(g);
  }
  return group;
}
