// Trees for the 2.5D map: seven local species drawn as low-poly instanced models, with two levels of detail.
// Detailed models are used only for the trees nearest the camera (budget depends on the device); the rest use light models.
// Model units: height 1 (y up), scaled per tree to its canopy height. Colours are baked per vertex (darker underneath, lighter on top).
import * as THREE from 'three';

export const SPECIES = ['broad', 'coconut', 'shrub', 'rain', 'mango', 'banana', 'bamboo'];
// canopy radius as a share of height (used for ground shadows) and the width jitter range
export const CANOPY_R = [.3, .3, .45, .62, .42, .34, .3];

const col = h => new THREE.Color(h);
const lerpC = (a, b, t) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

/* ---------- geometry builder: transformed parts with per-vertex colours, merged into one non-indexed geometry ---------- */
class Acc {
  constructor() { this.pos = []; this.col = []; this.nor = []; }
  // soft = true: smooth 'puff' shading with normals pointing out from the part's centre (canopy blobs); otherwise faceted
  add(g, m, colorFn, soft = false) {
    if (soft && CARDS && m) { leafCards(CARDS, m, colorFn); m = m.clone().multiply(new THREE.Matrix4().makeScale(CORE, CORE, CORE)); const cf = colorFn, dk = CARD_JIT ? new THREE.Color(.6, .66, .6) : new THREE.Color(.74, .78, .74); colorFn = (...q) => cf(...q).clone().multiply(dk); }   // detailed trees: leaf cards on the surface, a smaller dark core inside
    g = g.index ? g.toNonIndexed() : g.clone(); const o = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    if (m) { g.applyMatrix4(m); o.setFromMatrixPosition(m); sc.setFromMatrixScale(m); } g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (soft) { v.set((x - o.x) / sc.x ** 2, (y - o.y) / sc.y ** 2, (z - o.z) / sc.z ** 2).normalize(); v.lerp(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)), .12).normalize(); } else v.set(n.getX(i), n.getY(i), n.getZ(i));
      const c = colorFn(x, y, z, v.y); this.pos.push(x, y, z); this.col.push(c.r, c.g, c.b); this.nor.push(v.x, v.y, v.z); }
    return this; }
  tri(a, b, c, color) { const n = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...c).sub(new THREE.Vector3(...a))).normalize();
    for (const v of [a, b, c]) { this.pos.push(v[0], v[1], v[2]); this.col.push(color.r, color.g, color.b); this.nor.push(n.x, n.y, n.z); } }
  quad(a, b, c, d, color, c2 = color) { this.tri(a, b, c, color); this.tri(a, c, d, c2); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.computeBoundingSphere(); return g; }
}
/* ---------- leaf cards (detailed trees): small textured quads covered in leaves, scattered over each canopy blob, lit as part of the crown ---------- */
let CARDS = null, CARD_K = 75, CARD_SIZE = .72, CARD_JIT = 0, CORE = .82, CARD_MAX = 90, BRANCHY = false;   // high quality: about twice as many, smaller cards with varied shades, a darker and smaller core   // CARD_K: leaf cards per unit of blob surface (higher in the high-quality mode)
class CardAcc { constructor() { this.pos = []; this.col = []; this.nor = []; this.uv = []; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); return g; } }
function leafCards(acc, m, colorFn) {
  const o = new THREE.Vector3().setFromMatrixPosition(m), sc = new THREE.Vector3().setFromMatrixScale(m), r = (sc.x + sc.y + sc.z) / 3;
  const n = Math.round(Math.min(CARD_JIT ? CARD_MAX : 40, Math.max(3, 4 * Math.PI * r * r * CARD_K))), size = CARD_SIZE * r, seed = o.x * 13.1 + o.y * 7.7 + o.z * 3.3;
  const d = new THREE.Vector3(), nn = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const u = hash(i, seed, 1), v = hash(i, seed, 2), th = u * Math.PI * 2, ph = Math.acos(1 - 2 * (.15 + .85 * v));   // fewer cards underneath
    d.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
    p.set(o.x + d.x * sc.x * (.92 + hash(i, seed, 3) * .14), o.y + d.y * sc.y * (.92 + hash(i, seed, 3) * .14), o.z + d.z * sc.z * (.92 + hash(i, seed, 3) * .14));
    nn.set(d.x + (hash(i, seed, 4) - .5) * .9, d.y + (hash(i, seed, 5) - .5) * .9 + .25, d.z + (hash(i, seed, 6) - .5) * .9).normalize();
    t1.crossVectors(nn, Math.abs(nn.y) > .95 ? new THREE.Vector3(1, 0, 0) : up).normalize(); t2.crossVectors(nn, t1);
    const rot = hash(i, seed, 7) * Math.PI, cr = Math.cos(rot), sr = Math.sin(rot), a1 = t1.clone().multiplyScalar(cr).addScaledVector(t2, sr), a2 = t2.clone().multiplyScalar(cr).addScaledVector(t1, -sr), h = size * (.8 + hash(i, seed, 8) * .4) / 2;
    const [ou, ov] = QUV[CARD_Q]; const C = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].map(([a, b, uu, vv]) => [p.clone().addScaledVector(a1, a * h).addScaledVector(a2, b * h), ou + uu * .5, ov + vv * .5]);
    let c = colorFn(p.x, p.y, p.z, d.y); if (CARD_JIT) { const j = 1 + (hash(i, seed, 9) - .5) * CARD_JIT; c = c.clone().multiplyScalar(j); c.offsetHSL((hash(i, seed, 10) - .5) * .025, 0, 0); }
    for (const k of [0, 1, 2, 0, 2, 3]) { const [q, uu, vv] = C[k]; acc.pos.push(q.x, q.y, q.z); acc.col.push(c.r, c.g, c.b); acc.nor.push(d.x, d.y, d.z); acc.uv.push(uu, vv); } }
}
// leaf texture atlas (near-white greens: the tree's own colours tint it), four quadrants:
//  0 broad leaves (a spray of pointed leaves with midribs) · 1 coconut frond (rachis with drooping leaflets) · 2 banana leaf (wide blade, midrib, wind tears) · 3 bamboo leaves (narrow, in fans)
let CARD_Q = 0;
function leafTexture() {
  const S = 1024, H = S / 2, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const leaf = (x, y, a, L, W, l, hue = 92) => { g.save(); g.translate(x, y); g.rotate(a);
    const gr = g.createLinearGradient(-L / 2, 0, L / 2, 0); gr.addColorStop(0, `hsl(${hue},32%,${l - 6}%)`); gr.addColorStop(1, `hsl(${hue + 6},36%,${l + 4}%)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(-L * .05, -W, L / 2, 0); g.quadraticCurveTo(-L * .05, W, -L / 2, 0); g.fill();
    g.strokeStyle = `hsla(${hue},30%,${l - 24}%,.55)`; g.lineWidth = Math.max(1, L / 40); g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke(); g.restore(); };
  // 0: broad leaves (top-left)
  g.save(); g.beginPath(); g.rect(0, 0, H, H); g.clip();
  for (let i = 0; i < 46; i++) leaf(40 + hash(i, 1, 9) * (H - 80), 40 + hash(i, 2, 9) * (H - 80), hash(i, 3, 9) * Math.PI * 2, 60 + hash(i, 4, 9) * 50, 20 + hash(i, 5, 9) * 10, 74 + hash(i, 6, 9) * 18, 86 + hash(i, 7, 9) * 18);
  g.restore();
  // 1: coconut frond (top-right): v = along the frond (bottom = base), u = across
  g.save(); g.translate(H, 0); g.beginPath(); g.rect(0, 0, H, H); g.clip();
  g.strokeStyle = 'hsl(60,30%,70%)'; g.lineWidth = 7; g.beginPath(); g.moveTo(H / 2, H); g.lineTo(H / 2, 8); g.stroke();
  for (let k = 0; k < 44; k++) { const t = k / 44, y = H - 14 - t * (H - 24), len = (H * .47) * Math.sin(Math.PI * (.12 + t * .8)), l = 72 + hash(k, 3, 4) * 14;
    for (const sd of [-1, 1]) { g.save(); g.translate(H / 2, y); g.rotate(sd * (1.15 - t * .35) - Math.PI / 2 * 0); g.scale(sd, 1);
      g.fillStyle = `hsl(${86 + hash(k, sd, 5) * 14},34%,${l}%)`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .5, -7, len, 2); g.quadraticCurveTo(len * .5, 6, 0, 3); g.fill(); g.restore(); } }
  g.restore();
  // 2: banana leaf (bottom-left): wide blade with a midrib, side veins and a few tears
  g.save(); g.translate(0, H); g.beginPath(); g.rect(0, 0, H, H); g.clip();
  g.fillStyle = 'hsl(92,40%,78%)'; g.beginPath(); g.moveTo(H / 2, H - 6); g.bezierCurveTo(H * .02, H * .75, H * .04, H * .2, H / 2, 6); g.bezierCurveTo(H * .96, H * .2, H * .98, H * .75, H / 2, H - 6); g.fill();
  g.strokeStyle = 'hsla(80,30%,58%,.8)'; g.lineWidth = 3; for (let k = 1; k < 26; k++) { const y = H - k * (H / 27); for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(H / 2, y); g.quadraticCurveTo(H / 2 + sd * H * .2, y - 18, H / 2 + sd * H * .46, y - 30); g.stroke(); } }
  g.strokeStyle = 'hsl(70,35%,66%)'; g.lineWidth = 9; g.beginPath(); g.moveTo(H / 2, H); g.lineTo(H / 2, 6); g.stroke();
  g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 7; k++) { const y = 60 + hash(k, 1, 7) * (H - 120), sd = hash(k, 2, 7) < .5 ? -1 : 1; g.fillRect(sd < 0 ? 0 : H / 2 + 14, y, H / 2 - 14, 3 + hash(k, 3, 7) * 3); } g.globalCompositeOperation = 'source-over';
  g.restore();
  // 3: bamboo leaves (bottom-right): narrow lanceolate leaves in little fans
  g.save(); g.translate(H, H); g.beginPath(); g.rect(0, 0, H, H); g.clip();
  for (let f = 0; f < 12; f++) { const fx = 50 + hash(f, 1, 3) * (H - 100), fy = 50 + hash(f, 2, 3) * (H - 100), a0 = hash(f, 3, 3) * Math.PI * 2;
    for (let i = 0; i < 6; i++) leaf(fx + Math.cos(a0 + i * .35) * 40, fy + Math.sin(a0 + i * .35) * 40, a0 + i * .35, 90 + hash(f, i, 4) * 30, 9 + hash(f, i, 5) * 3, 74 + hash(f, i, 6) * 14, 80); }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t;
}
const QUV = [[0, .5], [.5, .5], [0, 0], [.5, 0]];   // uv offset of each quadrant (canvas top = uv 1)
// a curved, textured frond/leaf card along a direction (used for coconut fronds and banana leaves in the detailed models)
function frondCard(acc, m, ang, len, droop, wid, c0, c1, q, segs = 6, y0 = 0, twist = 0) {
  const ca = Math.cos(ang), sa = Math.sin(ang), px = -sa, pz = ca, [ou, ov] = QUV[q], P = new THREE.Vector3();
  const row = t => { const d = len * t, y = y0 + .12 * len * Math.sin(Math.PI * t * .8) - droop * t * t, w = wid * (.35 + .65 * Math.sin(Math.PI * Math.min(1, .15 + t * .95))), tw = twist * t;
    const cx = ca * d, cz = sa * d, lx = px * Math.cos(tw), ly = Math.sin(tw), lz = pz * Math.cos(tw);
    return [[cx - lx * w, y - ly * w, cz - lz * w], [cx + lx * w, y + ly * w, cz + lz * w]]; };
  for (let k = 0; k < segs; k++) { const t0 = k / segs, t1 = (k + 1) / segs, A = row(t0), B = row(t1), cc0 = lerpC(c0, c1, t0), cc1 = lerpC(c0, c1, t1);
    const V = [[A[0], 0, t0, cc0], [A[1], 1, t0, cc0], [B[1], 1, t1, cc1], [B[0], 0, t1, cc1]].map(([p, u, v, c]) => { P.set(...p).applyMatrix4(m); return [P.x, P.y, P.z, ou + u * .5, ov + v * .5, c]; });
    for (const i of [0, 1, 2, 0, 2, 3]) { const [x, y, z, u, v, c] = V[i]; acc.pos.push(x, y, z); acc.col.push(c.r, c.g, c.b); acc.nor.push(0, 1, 0); acc.uv.push(u, v); } }
}

const M = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, ry = 0, rz = 0, rx = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));

// lumpy canopy blob: icosahedron with a little deterministic noise (same displacement for shared vertices, so no cracks)
function blob(detail = 1, amp = .16, seed = 0) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + (hash(x * 3 + seed, y * 3, z * 3) - .5) * 2 * amp; p.setXYZ(i, x * k, y * k, z * k); }
  return g; }
// canopy colouring: dark underneath / inside, light on top, by normal and by height within the crown
const canopyCol = (dark, light, y0, y1, seed = 0) => (x, y, z, ny) => { const t = .5 * (ny * .5 + .5) + .5 * ((y - y0) / (y1 - y0)); return lerpC(dark, light, t + (hash(x, y, z + seed) - .5) * .12); };
const flat = c => () => c;
// tapered trunk segment from a to b (cylinder rotated to the segment)
function seg(acc, a, b, r0, r1, sides, color) {
  r0 *= .72; r1 *= .72; const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, sides, 1, true).translate(0, L / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  acc.add(g, new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1)), (x, y, z, ny) => lerpC(color.clone().multiplyScalar(.72), color, y / Math.max(b[1], .01))); }

/* ---------- species, detailed ---------- */
// high quality: limbs from the trunk into every canopy cluster, with a twig into its middle (they show through the gaps between leaf cards)
function limbs(a, from, blobs, r0 = .022) { if (!BRANCHY) return; blobs.forEach(([x, y, z, r], i) => { const mid = [x * .72, y - r * .45, z * .72];
  seg(a, from, mid, r0, r0 * .55, 5, BARK); seg(a, mid, [x + (hash(i, 1, 4) - .5) * r * .4, y + r * .15, z + (hash(i, 2, 4) - .5) * r * .4], r0 * .5, r0 * .2, 4, BARK); }); }
const BARK = col('#6e5640'), BARK_L = col('#8c7b62');
function broadHi() { const a = new Acc(), dk = col('#2c5529'), lt = col('#78a649');
  seg(a, [0, 0, 0], [0, .52, 0], .045, .03, 6, BARK); seg(a, [0, .36, 0], [.12, .58, .04], .022, .012, 5, BARK); seg(a, [0, .4, 0], [-.11, .6, -.06], .02, .012, 5, BARK);
  const B = [[0, .74, 0, .25], [.16, .62, .05, .2], [-.14, .63, -.08, .21], [.02, .6, -.17, .19], [-.05, .64, .16, .18], [.04, .88, .03, .16]]; limbs(a, [0, .5, 0], B);
  B.forEach(([x, y, z, r], i) => a.add(blob(BRANCHY ? 2 : 1, .18, i), M(x, y, z, r, r * .9, r, i), canopyCol(dk, lt, .4, 1.02, i), true));
  return a.geo(); }
function mangoHi() { const a = new Acc(), dk = col('#1b3f22'), lt = col('#4f8236');
  seg(a, [0, 0, 0], [0, .34, 0], .055, .04, 6, BARK); seg(a, [0, .26, 0], [.16, .48, .05], .028, .016, 5, BARK); seg(a, [0, .28, 0], [-.14, .5, -.1], .026, .016, 5, BARK);
  const B = [[0, .64, 0, .34], [.24, .5, .1, .24], [-.22, .52, .12, .24], [.06, .5, -.25, .24], [-.17, .48, -.18, .22], [.18, .47, -.12, .2], [0, .86, .02, .2]]; limbs(a, [0, .32, 0], B, .028);
  B.forEach(([x, y, z, r], i) => a.add(blob(BRANCHY ? 2 : 1, .12, i + 9), M(x, y, z, r, r * .82, r, i * 1.3), canopyCol(dk, lt, .3, 1.0, i), true));
  return a.geo(); }
function rainHi() { const a = new Acc(), dk = col('#3c6a2e'), lt = col('#9cc25c');
  seg(a, [0, 0, 0], [0, .44, 0], .065, .05, 7, BARK);
  for (let k = 0; k < 4; k++) { const t = k / 4 * Math.PI * 2 + .4; seg(a, [0, .4, 0], [Math.cos(t) * .3, .7, Math.sin(t) * .3], .03, .016, 5, BARK); }
  a.add(blob(1, .14, 3), M(0, .84, 0, .44, .17, .44), canopyCol(dk, lt, .6, 1, 3), true);
  for (let k = 0; k < 7; k++) { const t = k / 7 * Math.PI * 2, r = .24 + hash(k, 1, 2) * .06, bx0 = Math.cos(t) * .38, bz0 = Math.sin(t) * .38, by0 = .74 + hash(k, 2, 3) * .06; if (BRANCHY) seg(a, [Math.cos(t) * .27, .68, Math.sin(t) * .27], [bx0, by0, bz0], .014, .006, 4, BARK);
    a.add(blob(BRANCHY ? 2 : 1, .16, k), M(bx0, by0, bz0, r, r * .45, r, t), canopyCol(dk, lt, .6, 1, k), true); }
  return a.geo(); }
function shrubHi() { const a = new Acc(), dk = col('#35602e'), lt = col('#82ad4f');
  [[0, .48, 0, .46], [.3, .36, .1, .34], [-.26, .38, -.14, .33], [.06, .34, -.3, .3]].forEach(([x, y, z, r], i) => a.add(blob(1, .2, i + 20), M(x, y, z, r, r * .85, r, i), canopyCol(dk, lt, 0, 1, i), true));
  return a.geo(); }
function frond(a, ang, len, droop, wid, c0, c1, segs = 4, y0 = 0) { // arched palm frond with a folded (V) cross-section
  const ca = Math.cos(ang), sa = Math.sin(ang), px = -sa, pz = ca, pts = [];
  for (let k = 0; k <= segs; k++) { const t = k / segs, d = len * t, y = y0 + .1 * len * Math.sin(Math.PI * t * .8) - droop * t * t, w = wid * Math.sin(Math.PI * Math.min(1, t * 1.15)) + .004;
    pts.push({c: [ca * d, y, sa * d], l: [ca * d + px * w, y - w * .45, sa * d + pz * w], r: [ca * d - px * w, y - w * .45, sa * d - pz * w], t}); }
  for (let k = 0; k < segs; k++) { const p = pts[k], q = pts[k + 1], cc = lerpC(c0, c1, (p.t + q.t) / 2);
    a.quad(p.c, q.c, q.l, p.l, cc, cc.clone().multiplyScalar(.9)); a.quad(p.c, p.r, q.r, q.c, cc.clone().multiplyScalar(.93), cc.clone().multiplyScalar(.85)); } }
function bananaHi() { const a = new Acc(), stem = col('#7d9a46'), l0 = col('#5f9634'), l1 = col('#a6cc62'), dead = col('#8f7c47');
  [[0, 0, .55], [.1, .06, .42]].forEach(([sx, sz, h], s) => {
    seg(a, [sx, 0, sz], [sx, h, sz], .05, .038, 6, stem);
    for (let k = 0; k < 7; k++) { const ang = k / 7 * Math.PI * 2 + s, sub = new Acc(), d = k === 3;
      const Ln = .42 + hash(k, s, 3) * .08, dr = d ? .5 : .12 + hash(k, s, 4) * .12;
      if (BRANCHY && CARDS) { frond(sub, 0, Ln, dr, .012, stem, stem, 4, 0); frondCard(CARDS, M(sx, h - .02, sz, 1, 1, 1, ang), 0, Ln, dr, .11, d ? dead : l0, d ? dead : l1, 2, 6, 0, (hash(k, s, 6) - .5) * .8); }
      else frond(sub, 0, Ln, dr, .1, d ? dead : l0, d ? dead : l1, 3, 0);
      const g = sub.geo(); g.applyMatrix4(M(sx, h - .02, sz, 1, 1, 1, ang)); mergeRaw(a, g); } });
  return a.geo(); }
function bambooHi() { // dense clump: arching culms with leaf tufts from near the ground to the top (Thai bamboo clumps read as a big feathery mound)
  const a = new Acc(), culm = col('#8ca24c'), dk = col('#4f7a2c'), lt = col('#b2cc6c');
  for (let k = 0; k < 18; k++) { const t = k / 18 * Math.PI * 2 + hash(k, 1, 1), r0 = .02 + hash(k, 2, 1) * .1, r1 = .22 + hash(k, 3, 1) * .2, h = .82 + hash(k, 4, 1) * .18;
    const P = u => [Math.cos(t) * (r0 + (r1 - r0) * u * u), h * Math.sin(u * Math.PI / 2), Math.sin(t) * (r0 + (r1 - r0) * u * u)];
    for (let s = 0; s < 3; s++) seg(a, P(s / 3), P((s + 1) / 3), .012, .008, 4, culm);
    for (let j = 0; j < 5; j++) { const q = P(.1 + j * .21), rr = .11 + .04 * Math.sin(j / 4 * Math.PI); a.add(blob(0, .3, k * 5 + j), M(q[0] * 1.08, q[1], q[2] * 1.08, rr, rr * .7, rr, t + j), canopyCol(dk, lt, 0, 1, k + j), true); } }
  return a.geo(); }
function mergeRaw(a, g) { const p = g.attributes.position.array, c = g.attributes.color.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i++) { a.pos.push(p[i]); a.nor.push(n[i]); } for (let i = 0; i < c.length; i++) a.col.push(c[i]); return a; }

/* ---------- species, light versions for distant trees ---------- */
function domeLo(dk, lt, trunkTop, cy, rx, ry, detail = 1) { const a = new Acc(); seg(a, [0, 0, 0], [0, trunkTop, 0], .05, .035, 4, BARK); a.add(blob(detail, .14, 1), M(0, cy, 0, rx, ry, rx), canopyCol(col(dk), col(lt).lerp(col(dk), .3), cy - ry, cy + ry), true); return a.geo(); }
// high quality: distant trees as a few lumpy clusters (same silhouettes as the detailed models, far fewer triangles), lit darker underneath
function clusterLo(dk, lt, trunkTop, blobs, trunkR = .045) { const a = new Acc(); seg(a, [0, 0, 0], [0, trunkTop, 0], trunkR, trunkR * .7, 5, BARK);
  const D = col(dk), L = col(lt); blobs.forEach(([x, y, z, rx, ry, det], i) => a.add(blob(det, .16, i + 40), M(x, y, z, rx, ry, rx, i * 1.7), canopyCol(D, L, y - ry, y + ry, i + 3), true)); return a.geo(); }
function coconutLo() { const a = new Acc(); seg(a, [0, 0, 0], [.08, .92, 0], .026, .018, 4, BARK_L); const sub = new Acc();
  const nf = BRANCHY ? 10 : 7; for (let k = 0; k < nf; k++) frond(sub, k / nf * Math.PI * 2 + (k % 2) * .2, .34, .16 + (k % 3) * .04, .055, col('#46762a'), col('#86ad4a'), BRANCHY ? 3 : 2, .02);
  const g = sub.geo(); g.applyMatrix4(M(.08, .92, 0)); mergeRaw(a, g); return a.geo(); }
function bananaLo() { const a = new Acc(); seg(a, [0, 0, 0], [0, .52, 0], .05, .04, 4, col('#7d9a46')); const sub = new Acc();
  for (let k = 0; k < 5; k++) frond(sub, k / 5 * Math.PI * 2, .44, .16, .1, col('#5f9634'), col('#a6cc62'), 2, 0);
  const g = sub.geo(); g.applyMatrix4(M(0, .52, 0)); mergeRaw(a, g); return a.geo(); }
function bambooLo() { const a = new Acc(); a.add(blob(1, .22, 4), M(0, .5, 0, .36, .5, .36), canopyCol(col('#4f7a2c'), col('#9fbc5e'), 0, 1), true); return a.geo(); }

function buildGeos() {
  // detailed models: broad-leaved species also get a leaf-card layer (coconut and banana fronds are already leaf-shaped)
  const leaf = [], hi = [broadHi, coconutHi, shrubHi, rainHi, mangoHi, bananaHi, bambooHi].map((fn, k) => { const cards = [0, 2, 3, 4, 6].includes(k) || (BRANCHY && (k === 1 || k === 5)); CARDS = cards ? new CardAcc() : null; CARD_Q = k === 6 && BRANCHY ? 3 : 0;
    const g = fn(); leaf[k] = cards && CARDS.pos.length ? CARDS.geo() : null; CARDS = null; CARD_Q = 0; return g; });
  return {
    hi, leaf,
    lo: BRANCHY ? [
      clusterLo('#2c5529', '#78a649', .48, [[0, .74, 0, .25, .23, 1], [.15, .62, .06, .2, .18, 0], [-.14, .63, -.08, .21, .19, 0], [.01, .6, -.17, .19, .17, 0], [-.04, .64, .16, .18, .16, 0]]),
      coconutLo(),
      clusterLo('#35602e', '#82ad4f', .1, [[0, .48, 0, .46, .4, 1], [.3, .36, .1, .33, .28, 0], [-.26, .38, -.14, .32, .27, 0]], .03),
      clusterLo('#3c6a2e', '#9cc25c', .46, [[0, .84, 0, .44, .17, 1], ...[0, 1, 2, 3, 4].map(k => { const t = k / 5 * Math.PI * 2; return [Math.cos(t) * .36, .76, Math.sin(t) * .36, .26, .12, 0]; })], .06),
      clusterLo('#1b3f22', '#4f8236', .3, [[0, .64, 0, .34, .28, 1], [.23, .5, .1, .24, .2, 0], [-.21, .52, .12, .24, .2, 0], [.05, .5, -.24, .23, .19, 0], [-.16, .48, -.17, .21, .18, 0]], .05),
      bananaLo(), clusterLo('#4f7a2c', '#a6c262', .05, [[0, .5, 0, .34, .48, 1], [.18, .42, .12, .22, .36, 0], [-.18, .44, -.1, .22, .36, 0]], .02)]
    : [domeLo('#2c5529', '#78a649', .45, .7, .3, .28), coconutLo(), (() => { const a = new Acc(); a.add(blob(0, .2, 7), M(0, .45, 0, .5, .45, .5), canopyCol(col('#35602e'), col('#6f9a45'), 0, 1), true); return a.geo(); })(),
      domeLo('#3c6a2e', '#9cc25c', .5, .8, .6, .2), domeLo('#1b3f22', '#4f8236', .3, .62, .42, .36), bananaLo(), bambooLo()],
  }; }
function coconutHi() { const a = new Acc(), bend = .1, curve = t => [bend * t * t, .92 * t, 0];
  for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6; seg(a, curve(t0), curve(t1), .028 - .01 * t0, .028 - .01 * t1, 6, k % 2 ? BARK_L : BARK_L.clone().multiplyScalar(.88)); }
  const g0 = col('#3f6e27'), g1 = col('#8cb44e'), y0 = col('#7f7a3e'), y1 = col('#a39a58'), sub = new Acc();
  for (let k = 0; k < 12; k++) { const ang = k / 12 * Math.PI * 2 + (k % 2) * .18, old = k === 4 || k === 10;
    const Ln = .34 + hash(k, 5, 1) * .06, dr = old ? .36 : .14 + (k % 3) * .05;
    if (BRANCHY && CARDS) { frond(sub, ang, Ln, dr, .01, y0, y1, 5, .02); frondCard(CARDS, M(bend, .92, 0), ang, Ln * 1.04, dr, .085, old ? y0 : g0, old ? y1 : g1, 1, 7, .02, (hash(k, 7, 1) - .5) * .6); }
    else frond(sub, ang, Ln, dr, .055, old ? y0 : g0, old ? y1 : g1, 4, .02); }
  if (BRANCHY && CARDS) for (let k = 0; k < 6; k++) { const ang = k / 6 * Math.PI * 2 + .3; frondCard(CARDS, M(bend, .92, 0), ang, .16, -.05, .05, g0, g1, 1, 3, .04, 0); }   // young fronds standing up in the crown
  for (let k = 0; k < 3; k++) { const t = k / 3 * Math.PI * 2; sub.add(new THREE.IcosahedronGeometry(.032, 0), M(Math.cos(t) * .035, -.03, Math.sin(t) * .035), flat(col('#6b6a2c'))); }
  const g = sub.geo(); g.applyMatrix4(M(bend, .92, 0)); mergeRaw(a, g); return a.geo(); }

/* ---------- instancing with level of detail ---------- */
let LEAFMAT = null, LEAFDEPTH = null;
export function buildTrees(T, opts = {}) {
  const NHI = opts.hiBudget || 4000; CARD_K = opts.high ? 250 : 75; CARD_SIZE = opts.high ? .46 : .72; CARD_JIT = opts.high ? .34 : 0; CORE = opts.high ? .77 : .82; CARD_MAX = opts.high ? 150 : 90; BRANCHY = !!opts.high;
  const out = new THREE.Group(), geos = buildGeos();
  const mat = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide});
  const n = T.length, mats = new Float32Array(n * 16), cols = new Float32Array(n * 3), sp = new Uint8Array(n), xs = new Float32Array(n), ys = new Float32Array(n);
  const o = new THREE.Object3D(), c = new THREE.Color();
  T.forEach(([x, y, s, h, rot], i) => { const j = hash(x, y, 1), w = (.86 + j * .28) * (s === 2 ? 1.1 : 1);
    o.position.set(x, 0, -y); o.rotation.set(0, rot, 0); o.scale.set(h * w, h, h * w); o.updateMatrix(); o.matrix.toArray(mats, i * 16);
    c.setHSL(0, 0, 1).multiplyScalar(.9 + hash(x, y, 2) * .2); c.offsetHSL((hash(x, y, 3) - .5) * .03, 0, 0); c.toArray(cols, i * 3);
    sp[i] = s; xs[i] = x; ys[i] = y; });
  const idx = SPECIES.map((_, k) => { const a = []; for (let i = 0; i < n; i++) if (sp[i] === k) a.push(i); return Int32Array.from(a); });
  const meshes = SPECIES.map((_, k) => { const cnt = idx[k].length; if (!cnt) return null;
    const hi = new THREE.InstancedMesh(geos.hi[k], mat, Math.max(1, Math.min(cnt, NHI))), lo = new THREE.InstancedMesh(geos.lo[k], mat, cnt);
    for (const m of [hi, lo]) { m.frustumCulled = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.count * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); out.add(m); }
    let leaf = null; if (geos.leaf[k]) { leaf = new THREE.InstancedMesh(geos.leaf[k], LEAFMAT || (LEAFMAT = new THREE.MeshLambertMaterial({vertexColors: true, map: leafTexture(), alphaTest: .45, side: THREE.DoubleSide})), hi.count);
      leaf.instanceMatrix = hi.instanceMatrix; leaf.instanceColor = hi.instanceColor; leaf.frustumCulled = false; out.add(leaf);
      leaf.customDepthMaterial = LEAFDEPTH || (LEAFDEPTH = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: LEAFMAT.map, alphaTest: .45})); }   // leaf-shaped sun shadows   // shares the detailed trees' instance data
    return {hi, lo, leaf, cap: hi.count}; });
  const near = new Uint8Array(n), d2 = new Float32Array(n);
  function update(fx, fy, R) { // detailed models for the trees nearest the focus point, up to the budget
    near.fill(0); const R2 = R * R, cand = [];
    for (let i = 0; i < n; i++) { const dx = xs[i] - fx, dy = ys[i] - fy, d = dx * dx + dy * dy; if (d < R2) { d2[i] = d; cand.push(i); } }
    if (cand.length > NHI) cand.sort((a, b) => d2[a] - d2[b]);
    const taken = new Int32Array(SPECIES.length);
    for (let k = 0, m = Math.min(cand.length, NHI * 3); k < m; k++) { const i = cand[k], s = sp[i]; if (taken[s] < (meshes[s]?.cap || 0) && k < NHI) { near[i] = 1; taken[s]++; } }
    SPECIES.forEach((_, s) => { const me = meshes[s]; if (!me) return; let h = 0, l = 0; const hm = me.hi.instanceMatrix.array, lm = me.lo.instanceMatrix.array, hc = me.hi.instanceColor.array, lc = me.lo.instanceColor.array;
      for (const i of idx[s]) { if (near[i]) { hm.set(mats.subarray(i * 16, i * 16 + 16), h * 16); hc.set(cols.subarray(i * 3, i * 3 + 3), h * 3); h++; }
        else { lm.set(mats.subarray(i * 16, i * 16 + 16), l * 16); lc.set(cols.subarray(i * 3, i * 3 + 3), l * 3); l++; } }
      me.hi.count = h; me.lo.count = l; if (me.leaf) me.leaf.count = h; me.hi.instanceMatrix.needsUpdate = me.lo.instanceMatrix.needsUpdate = me.hi.instanceColor.needsUpdate = me.lo.instanceColor.needsUpdate = true; });
  }
  update(0, 0, 0);
  const tris = SPECIES.map((s, k) => [s, idx[k].length, geos.hi[k].attributes.position.count / 3, geos.lo[k].attributes.position.count / 3]);
  return {group: out, update, tris};
}
