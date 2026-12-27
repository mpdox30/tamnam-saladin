// Lung Jaem's lotus farm in detail (community photos, Dec 2026):
// · the ornamental pond by the sala and the boardwalks: giant Victoria water-lily pads (บัวกระด้ง) with upturned red rims,
//   tropical water lilies (บัวสาย / บัวแดง) with star-shaped pink, purple and red flowers, a few lotus — kept for visitors' photos
// · the rest of the field: sacred lotus grown for its flowers — raised, cupped leaves on stems, floating leaves, pink and white
//   flowers, buds and seed pods; flowering follows the season (full bloom in the hot season)
// Clear channels are left for the rowing boats and around the boardwalks. Positions are generated, not surveyed.
import * as THREE from 'three';

const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const distSeg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };

// a round leaf: dished centre, raised wavy rim (lotus), or flat with a notch (water lily); vertex colours: lighter rim, darker veins
function leafGeo({seg = 12, cup = .06, wave = .025, notch = 0}) {
  const pos = [], col = [], cA = new THREE.Color(0x5f9a48), cB = new THREE.Color(0x8fbf5a), cV = new THREE.Color(0x4a7f3a);
  const ring = (r, k) => { const out = []; for (let i = 0; i <= seg; i++) { let a = notch + (Math.PI * 2 - 2 * notch) * i / seg; const h = (r * r) * cup + (r > .9 ? Math.sin(a * 5) * wave : 0); out.push([Math.cos(a) * r, h, Math.sin(a) * r]); } return out; };
  const R = [ring(0, 0), ring(.5, 1), ring(1, 2)], cols = [cV, cA, cB];
  for (let k = 0; k < 2; k++) for (let i = 0; i < seg; i++) { const a = R[k][i], b = R[k][i + 1], c = R[k + 1][i + 1], d = R[k + 1][i];
    const vein = i % 3 === 0 ? .9 : 1; for (const [p, ci] of [[a, k], [d, k + 1], [c, k + 1], [a, k], [c, k + 1], [b, k]]) { pos.push(...p); const cc = cols[ci].clone().multiplyScalar(vein); col.push(cc.r, cc.g, cc.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
// lotus flower: two rings of cupped petals around a yellow seed head (pink or white); bud: a closed teardrop
function lotusFlowerGeo(kind = 'pink', hi = true, lo = false) {
  const parts = [], white = kind === 'white';
  const base = new THREE.Color(white ? 0xfdfbf6 : 0xf8cfe0), tip = new THREE.Color(white ? 0xf7d9e3 : 0xe04f82), yel = new THREE.Color(0xf2d24a);
  const add = (g, cfn) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = []; for (let i = 0; i < n; i++) { const cc = cfn(g.attributes.position.getY(i)); c.push(cc.r, cc.g, cc.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); parts.push(g); };
  const ws = hi ? 6 : 4, hs = hi ? 4 : 3;
  if (kind !== 'bud') {
    for (const [n, tilt, len, rot] of [[8, .62, .2, 0], [6, .3, .17, .3]]) for (let i = 0; i < n; i++) { const g = lo ? new THREE.OctahedronGeometry(.06, 0) : new THREE.SphereGeometry(.06, ws, hs); g.scale(.78, 1, .32); g.translate(0, len * .5, .012);
      g.rotateX(-tilt); g.rotateY(i / n * Math.PI * 2 + rot); g.translate(0, .02, 0); add(g, y => base.clone().lerp(tip, Math.max(0, Math.min(1, (y - .06) / .13)))); }
    const h = new THREE.CylinderGeometry(.045, .03, .05, hi && !lo ? 10 : 6, 1, lo); h.translate(0, .06, 0); add(h, () => yel);
  } else { const g = new THREE.SphereGeometry(.07, hi && !lo ? 8 : 5, hi && !lo ? 6 : 4); g.scale(1, 1.75, 1); g.translate(0, .1, 0); add(g, y => new THREE.Color(0xa4c76c).lerp(new THREE.Color(0xe7769c), Math.max(0, Math.min(1, (y - .03) / .16)))); }
  return merge(parts);
}
// water-lily flower: a star of pointed petals around a yellow centre
function lilyFlowerGeo(col, hi = true) {
  const parts = [], pc = new THREE.Color(col), pale = pc.clone().lerp(new THREE.Color(0xffffff), .35), yel = new THREE.Color(0xf4cf3a);
  const add = (g, cfn) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = []; for (let i = 0; i < n; i++) { const cc = cfn(g.attributes.position); c.push(cc.r, cc.g, cc.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); parts.push(g); };
  for (const [n, tilt, sc, rot] of [[hi ? 12 : 8, .25, 1, 0], [hi ? 10 : 6, .75, .85, .25]]) for (let i = 0; i < n; i++) { const g = new THREE.ConeGeometry(.022, .13 * sc, 4); g.rotateZ(-Math.PI / 2); g.scale(1, .35, 1); g.translate(.065 * sc, 0, 0); g.rotateZ(tilt); g.rotateY(i / n * Math.PI * 2 + rot); g.translate(0, .045, 0); add(g, () => (n > 8 && tilt < .5) ? pale : pc); }
  const h = new THREE.SphereGeometry(.028, 6, 4); h.scale(1, .6, 1); h.translate(0, .06, 0); add(h, () => yel);
  return merge(parts);
}
// Victoria water-lily pad: a big flat disc with a raised rim, green on top, red-brown on the outside of the rim
function victoriaGeo(hi = true) {
  const pos = [], col = [], seg = hi ? 28 : 16, g1 = new THREE.Color(0x8fbd52), g2 = new THREE.Color(0x76a843), red = new THREE.Color(0x9e3b2c), rimIn = new THREE.Color(0xa7c96a);
  const P = (r, a, h) => [Math.cos(a) * r, h, Math.sin(a) * r];
  for (let i = 0; i < seg; i++) { const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const tri = (A, B, C, ca, cb, cc) => { pos.push(...A, ...B, ...C); for (const c of [ca, cb, cc]) col.push(c.r, c.g, c.b); };
    const ci = i % 4 === 0 ? g2 : g1;
    tri(P(0, a0, .02), P(.96, a1, .02), P(.96, a0, .02), g2, ci, ci);
    tri(P(.96, a0, .02), P(.96, a1, .02), P(1, a1, .1), rimIn, rimIn, rimIn); tri(P(.96, a0, .02), P(1, a1, .1), P(1, a0, .1), rimIn, rimIn, rimIn);
    tri(P(1, a0, .1), P(1, a1, .1), P(1.02, a1, -.02), red, red, red); tri(P(1, a0, .1), P(1.02, a1, -.02), P(1.02, a0, -.02), red, red, red); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
function merge(parts) { let n = 0; for (const p of parts) n += p.attributes.position.count; const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3]]) { const a = new Float32Array(n * size); let o = 0; for (const p of parts) { if (name === 'normal' && !p.attributes.normal) p.computeVertexNormals(); a.set(p.attributes[name].array, o); o += p.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, size)); }
  return out; }

// flowering by season (Bangkok month, or ?season=summer|cool): full bloom Mar-May, fewer in the rains, few in the cool season
export function lotusBloom(season) { const m = season === 'summer' ? 3 : season === 'cool' ? 11 : season === 'rain' ? 7 : new Date(Date.now() + 7 * 3600e3).getUTCMonth(); return m >= 2 && m <= 4 ? 1 : m >= 5 && m <= 9 ? .4 : .12; }

export function buildLotusField({poly, orn = null, avoid = {}, hi = true, bloom = 1, density = 1, seed = 20261226, carpet = null, fine = false}) {
  const group = new THREE.Group(); group.name = 'lotusField';
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const k = (hi ? 1 : .2) * density;
  const lines = avoid.lines || [], rects = avoid.rects || [], ells = avoid.ellipses || [];
  const blocked = (x, y, pad = 1.1, ell = true) => {
    for (const l of lines) for (let i = 0; i < l.length - 1; i++) if (distSeg(x, y, l[i], l[i + 1]) < pad) return true;
    for (const r of rects) if (inPoly(x, y, r)) return true;
    if (ell) for (const [c, rx, ry] of ells) { const e = Math.hypot((x - c[0]) / rx, (y - c[1]) / ry); if (Math.abs(e - 1) * Math.min(rx, ry) < 1.25) return true; }
    return false; };
  // a few open-water patches in the flower field (low-frequency noise), as in the photos
  const gap = (x, y) => Math.sin(x * .071 + 1.3) * Math.cos(y * .053 - .7) + Math.sin((x + y) * .031) * .6 > 1.42;
  const xs = poly.map(q => q[0]), ys = poly.map(q => q[1]), X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys);
  const sample = (n, test, pad, ell = true) => { const out = []; let tries = 0;
    while (out.length < n && tries++ < n * 14) { const x = X0 + rnd() * (X1 - X0), y = Y0 + rnd() * (Y1 - Y0); if (test(x, y) && !blocked(x, y, pad, ell)) out.push([x, y]); } return out; };
  const inField = (x, y) => inPoly(x, y, poly);
  const inOrn = (x, y) => orn && inField(x, y) && inPoly(x, y, orn);
  const inCommercial = (x, y) => inField(x, y) && !inOrn(x, y) && !gap(x, y);
  const mats = {};
  const mat = (key, opts) => mats[key] || (mats[key] = new THREE.MeshLambertMaterial({side: THREE.DoubleSide, ...opts}));
  const mk = (geo, n, m = mat('vc', {vertexColors: true})) => { const im = new THREE.InstancedMesh(geo, m, Math.max(1, n)); im.count = n; im.frustumCulled = false; group.add(im); return im; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const put = (m, i, x, h, y, sc, rx = 0, ry = 0, rz = 0, sy = sc) => { Q.setFromEuler(E.set(rx, ry, rz)); M.compose(V.set(x, h, -y), Q, S.set(sc, sy, sc)); m.setMatrixAt(i, M); };
  const stemAt = (m, i, x, y, h, lean = 0, dir = 0) => { Q.setFromEuler(E.set(Math.cos(dir) * lean, 0, Math.sin(dir) * lean)); M.compose(V.set(x, 0, -y), Q, S.set(1, h, 1)); m.setMatrixAt(i, M); };
  const greens = [0xffffff, 0xf0f6e6, 0xe2efd2, 0xd6e8c6, 0xf6f2d0, 0xe9e2b8];

  /* water carpet: a textured surface under the 3D plants (dense leaves on dark water), so the field reads full from far away */
  if (carpet) for (const [pg, tex, h, off] of carpet) { const sh = new THREE.Shape(pg.map(q => new THREE.Vector2(q[0], q[1]))), g = new THREE.ShapeGeometry(sh);
    g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({map: tex, polygonOffset: true, polygonOffsetFactor: off, polygonOffsetUnits: off})); m.position.y = h; m.renderOrder = -1; group.add(m); }

  /* ---------- lotus grown for its flowers ---------- */
  // counts per square metre of flower field, the same in every pond (the pond behind the museum and Lung Jaem's field look alike)
  const area = pg => Math.abs(pg.reduce((a, q, i) => { const r = pg[(i + 1) % pg.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
  const A = Math.max(0, area(poly) - (orn ? area(orn) : 0)) * (orn ? .9 : 1), lo = A > 8000, loF = lo && !fine;   // fine: full flower detail (high quality)
  const raised = sample(Math.round(2.8 * A * k), inCommercial, .95), floating = sample(Math.round(.6 * A * k), inCommercial, .85, false);   // floating leaves also drift into the rowing channels
  const mR = mk(leafGeo({seg: hi && !lo ? 12 : 8, cup: .1, wave: .035}), raised.length), mF = mk(leafGeo({seg: hi && !lo ? 10 : 6, cup: .015, wave: .01}), floating.length);
  const stemMat = mat('stem', {color: 0x6f9a48}), stemGeo = new THREE.CylinderGeometry(.011, .015, 1, hi && !lo ? 5 : 3, 1, true).translate(0, .5, 0);
  const stems = mk(stemGeo, raised.length, stemMat);
  raised.forEach(([x, y], i) => { const h = .3 + rnd() * rnd() * 1.15, r = .3 + rnd() * .28, lean = (rnd() - .5) * .16, dir = rnd() * 6.28;
    const tx = x + Math.cos(dir) * lean * h, ty = y + Math.sin(dir) * lean * h;
    put(mR, i, tx, h, ty, r, (rnd() - .5) * .55, rnd() * 6.28, (rnd() - .5) * .55); mR.setColorAt(i, C.set(greens[Math.floor(rnd() * greens.length)]).multiplyScalar(rnd() < .06 ? .78 : 1));
    stemAt(stems, i, x, y, h, lean, dir); });
  floating.forEach(([x, y], i) => { put(mF, i, x, .03, y, .17 + rnd() * .15, 0, rnd() * 6.28, 0); mF.setColorAt(i, C.set(greens[Math.floor(rnd() * greens.length)]).multiplyScalar(rnd() < .12 ? .7 : .92)); });
  // flowers (pink and white), buds and seed pods; the number of open flowers follows the season
  const nOpen = Math.round(.6 * A * k * bloom), nBud = Math.round((.22 + .3 * bloom) * A * k), nPod = Math.round(.2 * A * k * (.3 + bloom * .7));
  const fPink = sample(Math.round(nOpen * .8), inCommercial, 1), fWhite = sample(Math.round(nOpen * .2), inCommercial, 1), fBud = sample(nBud, inCommercial, 1), fPod = sample(nPod, inCommercial, 1);
  const podGeo = new THREE.CylinderGeometry(.065, .028, .075, hi && !lo ? 10 : 6); podGeo.translate(0, .037, 0); { const c = []; for (let i = 0; i < podGeo.attributes.position.count; i++) c.push(.55, .62, .3); podGeo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); }
  const flowerSets = [[lotusFlowerGeo('pink', hi, loF), fPink, .75, 1.35, 1.9], [lotusFlowerGeo('white', hi, loF), fWhite, .75, 1.35, 1.9], [lotusFlowerGeo('bud', hi, loF), fBud, .6, 1.3, 1.55], [podGeo, fPod, .6, 1.15, 1.4]];
  const nStem = flowerSets.reduce((a, f) => a + f[1].length, 0), fStem = mk(stemGeo, nStem, stemMat); let si = 0;
  for (const [geo, list, hMin, hMax, scale] of flowerSets) { const m = mk(geo, list.length);
    list.forEach(([x, y], i) => { const h = hMin + rnd() * (hMax - hMin), lean = (rnd() - .5) * .14, dir = rnd() * 6.28, tx = x + Math.cos(dir) * lean * h, ty = y + Math.sin(dir) * lean * h;
      put(m, i, tx, h, ty, scale * (.85 + rnd() * .35), (rnd() - .5) * .3, rnd() * 6.28, (rnd() - .5) * .3); stemAt(fStem, si++, x, y, h, lean, dir); }); }

  /* ---------- ornamental pond: giant Victoria pads, tropical water lilies, a few lotus ---------- */
  if (orn) {
    const nearWalk = (x, y) => lines.some(l => l.some((q, i) => i < l.length - 1 && distSeg(x, y, q, l[i + 1]) < 9)) || rects.some(r => { const c = r.reduce((a, q) => [a[0] + q[0] / r.length, a[1] + q[1] / r.length], [0, 0]); return Math.hypot(x - c[0], y - c[1]) < 13; });
    const vic = []; { let tries = 0; const want = Math.round(120 * (hi ? 1 : .6));
      while (vic.length < want && tries++ < 20000) { const x = X0 + rnd() * (X1 - X0), y = Y0 + rnd() * (Y1 - Y0); if (!inOrn(x, y) || blocked(x, y, 1.6) || (!nearWalk(x, y) && rnd() < .7)) continue;
        const r = .55 + rnd() * .45; if (vic.some(v => Math.hypot(v[0] - x, v[1] - y) < (v[2] + r) * .98)) continue; vic.push([x, y, r]); } }
    const mV = mk(victoriaGeo(hi), vic.length);
    vic.forEach(([x, y, r], i) => put(mV, i, x, .02, y, r, 0, rnd() * 6.28, 0, .65 + rnd() * .3));
    const freeOfVic = (x, y) => !vic.some(v => Math.hypot(v[0] - x, v[1] - y) < v[2] + .1);
    const lilyP = sample(Math.round(5200 * k), (x, y) => inOrn(x, y) && freeOfVic(x, y), .7);
    const mLP = mk(leafGeo({seg: hi ? 10 : 6, cup: .012, wave: .006, notch: .16}), lilyP.length);
    lilyP.forEach(([x, y], i) => { put(mLP, i, x, .028, y, .11 + rnd() * .11, 0, rnd() * 6.28, 0); mLP.setColorAt(i, C.set(greens[Math.floor(rnd() * greens.length)]).multiplyScalar(rnd() < .14 ? .66 : 1)); });
    // star-shaped water-lily flowers held just above the water, in the colours of the photos
    const lilyCols = [0xc85fd0, 0xa66ad6, 0xe8508a, 0xc7304a, 0xf08ab0, 0x7f6ae0, 0xfaf4fa];
    const lilyF = sample(Math.round(560 * k + 30), (x, y) => inOrn(x, y) && freeOfVic(x, y), .8);
    const byCol = lilyCols.map(() => []); lilyF.forEach(p => byCol[Math.floor(rnd() * lilyCols.length)].push(p));
    byCol.forEach((list, ci) => { const m = mk(lilyFlowerGeo(lilyCols[ci], hi), list.length), st = mk(stemGeo, list.length, mat('lstem', {color: 0x5a3b3b}));
      list.forEach(([x, y], i) => { const h = .06 + rnd() * rnd() * .32; put(m, i, x, h, y, 1.8 + rnd() * .8, (rnd() - .5) * .3, rnd() * 6.28, (rnd() - .5) * .3); stemAt(st, i, x, y, h); }); });
    // a few lotus among them, and the odd Victoria flower (white the first night, pink the second)
    const oLotus = sample(Math.round(320 * k), (x, y) => inOrn(x, y) && freeOfVic(x, y), .9), oL = mk(mR.geometry, oLotus.length), oS = mk(stemGeo, oLotus.length, stemMat);
    oLotus.forEach(([x, y], i) => { const h = .35 + rnd() * .8; put(oL, i, x, h, y, .26 + rnd() * .18, (rnd() - .5) * .5, rnd() * 6.28, (rnd() - .5) * .5); oL.setColorAt(i, C.set(greens[Math.floor(rnd() * greens.length)])); stemAt(oS, i, x, y, h); });
    const oF = sample(Math.round(70 * k * (.4 + bloom * .6)), (x, y) => inOrn(x, y) && freeOfVic(x, y), .9), oFm = mk(lotusFlowerGeo('pink', hi), oF.length), oFs = mk(stemGeo, oF.length, stemMat);
    oF.forEach(([x, y], i) => { const h = .7 + rnd() * .5; put(oFm, i, x, h, y, 1.9, 0, rnd() * 6.28, 0); stemAt(oFs, i, x, y, h); });
    const vf = vic.filter(() => rnd() < .16), vW = vf.filter(() => rnd() < .5), vP = vf.filter(p => !vW.includes(p));
    for (const [list, kind] of [[vW, 'white'], [vP, 'pink']]) { const m = mk(lotusFlowerGeo(kind, hi), list.length); list.forEach(([x, y, r], i) => put(m, i, x + r * .55, .08, y + r * .2, 2.4, 0, rnd() * 6.28, 0)); }
  }
  for (const m of group.children) if (m.isInstancedMesh) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  return group;
}

// textures (seamless tiles): the lotus field and the ornamental pond. flowers=true adds blooms and Victoria pads for the flat map pattern
export function lotusCanvas(kind, px = 512, {flowers = false, bloom = 0} = {}) {
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), s = px;
  let seed = kind === 'pond' ? 11 : 3; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const wrap = (x, y, rad, fn) => { for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) if (x + dx > -rad && x + dx < s + rad && y + dy > -rad && y + dy < s + rad) fn(x + dx, y + dy); };
  const pxm = s / 6;   // the tile covers 6 m
  const leaf = (x, y, rad, hue, lit, notch, rimLight) => wrap(x, y, rad, (X, Y) => { const a0 = r() * 6.28;
    const grd = g.createRadialGradient(X - rad * .2, Y - rad * .2, rad * .1, X, Y, rad); grd.addColorStop(0, `hsl(${hue},45%,${lit + 8}%)`); grd.addColorStop(1, `hsl(${hue + 4},40%,${lit - 4}%)`);
    g.fillStyle = grd; g.beginPath(); if (notch) { g.moveTo(X, Y); g.arc(X, Y, rad, a0 + notch, a0 + Math.PI * 2 - notch); g.closePath(); } else g.arc(X, Y, rad, 0, Math.PI * 2); g.fill();
    if (rimLight) { g.strokeStyle = `hsla(${hue},40%,${lit + 18}%,.55)`; g.lineWidth = Math.max(1, rad * .08); g.beginPath(); g.arc(X, Y, rad * .94, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = `hsla(${hue - 10},45%,${lit - 14}%,.35)`; g.lineWidth = Math.max(.6, rad * .035); const nv = notch ? 0 : 9;
    for (let k = 0; k < nv; k++) { const a = k / nv * Math.PI * 2 + a0; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * rad * .9, Y + Math.sin(a) * rad * .9); g.stroke(); }
    g.fillStyle = `hsla(${hue},30%,${lit + 20}%,.8)`; g.beginPath(); g.arc(X, Y, Math.max(1, rad * .07), 0, 7); g.fill(); });
  const shadow = (x, y, rad) => wrap(x, y, rad, (X, Y) => { g.fillStyle = 'rgba(10,25,20,.28)'; g.beginPath(); g.arc(X + rad * .18, Y + rad * .22, rad, 0, 7); g.fill(); });
  // water
  const wg = g.createLinearGradient(0, 0, s, s); wg.addColorStop(0, kind === 'pond' ? '#2e4f4c' : '#33544a'); wg.addColorStop(1, kind === 'pond' ? '#284642' : '#2c4b42'); g.fillStyle = wg; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(200,225,230,.06)'; g.lineWidth = 1; const x = r() * s, y = r() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + r() * 14, y); g.stroke(); }
  if (kind === 'pond') {
    if (flowers) for (let i = 0; i < 2; i++) { const x = r() * s, y = r() * s, rad = (.6 + r() * .3) * pxm; wrap(x, y, rad + 4, (X, Y) => { g.fillStyle = '#9b3a2b'; g.beginPath(); g.arc(X, Y, rad + 3, 0, 7); g.fill();
      g.fillStyle = '#93bf56'; g.beginPath(); g.arc(X, Y, rad, 0, 7); g.fill(); g.strokeStyle = 'rgba(60,90,40,.4)'; g.lineWidth = 1.2; for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * rad, Y + Math.sin(a) * rad); g.stroke(); }
      g.strokeStyle = '#b9d784'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, rad - 1, 0, 7); g.stroke(); }); }
    for (let i = 0; i < 150; i++) { const x = r() * s, y = r() * s, rad = (.1 + r() * .12) * pxm; shadow(x, y, rad); leaf(x, y, rad, 92 + r() * 22, 36 + r() * 12, .16, false); }
    if (flowers) for (let i = 0; i < 16; i++) { const x = r() * s, y = r() * s, col = ['#c85fd0', '#a66ad6', '#e8508a', '#c7304a', '#f08ab0'][i % 5]; wrap(x, y, 8, (X, Y) => { g.fillStyle = col;
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; g.beginPath(); g.ellipse(X + Math.cos(a) * 3.2, Y + Math.sin(a) * 3.2, 3, 1.1, a, 0, 7); g.fill(); } g.fillStyle = '#f4cf3a'; g.beginPath(); g.arc(X, Y, 1.6, 0, 7); g.fill(); }); }
  } else {
    if (flowers) for (let i = 0; i < 130; i++) { const x = r() * s, y = r() * s, rad = (.12 + r() * .1) * pxm; leaf(x, y, rad, 95 + r() * 20, 34 + r() * 10, 0, false); }
    for (let i = 0; i < (flowers ? 110 : 70); i++) { const x = r() * s, y = r() * s, rad = (.22 + r() * .22) * pxm; shadow(x, y, rad); leaf(x, y, rad, 92 + r() * 26, 36 + r() * 14, 0, true); }
    // far-away bloom: soft pink specks (as many as the season's flowers), under the 3D flowers
    if (!flowers) for (let i = 0; i < Math.round(26 * bloom); i++) { const x = r() * s, y = r() * s, rad = .13 * pxm, white = r() < .2; wrap(x, y, rad, (X, Y) => {
      const gg = g.createRadialGradient(X, Y, 0, X, Y, rad); gg.addColorStop(0, white ? 'rgba(255,250,246,.95)' : 'rgba(240,120,165,.95)'); gg.addColorStop(1, white ? 'rgba(255,240,245,0)' : 'rgba(245,170,200,0)'); g.fillStyle = gg; g.beginPath(); g.arc(X, Y, rad, 0, 7); g.fill(); }); }
    if (flowers) for (let i = 0; i < 22; i++) { const x = r() * s, y = r() * s, white = r() < .25, rad = 5 + r() * 2; wrap(x, y, rad + 2, (X, Y) => {
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.fillStyle = white ? '#fbf6f2' : '#f5b3cb'; g.beginPath(); g.ellipse(X + Math.cos(a) * rad * .5, Y + Math.sin(a) * rad * .5, rad * .55, rad * .3, a, 0, 7); g.fill(); }
      g.fillStyle = white ? '#f2d9e2' : '#e0507e'; g.beginPath(); g.arc(X, Y, rad * .35, 0, 7); g.fill(); g.fillStyle = '#f2d24a'; g.beginPath(); g.arc(X, Y, rad * .2, 0, 7); g.fill(); }); }
    if (flowers) for (let i = 0; i < 18; i++) { const x = r() * s, y = r() * s; wrap(x, y, 4, (X, Y) => { g.fillStyle = '#b5cf78'; g.beginPath(); g.ellipse(X, Y, 2.2, 3.2, 0, 0, 7); g.fill(); g.fillStyle = '#e88aa8'; g.beginPath(); g.arc(X, Y - 2, 1.2, 0, 7); g.fill(); }); }
  }
  return c;
}
export function carpetTexture(kind, hi = true, bloom = 0) { const cv = lotusCanvas(kind, hi ? 512 : 256, {bloom}), cg = cv.getContext('2d'); cg.fillStyle = 'rgba(28,52,40,.42)'; cg.fillRect(0, 0, cv.width, cv.height);   // muted: the 3D plants carry the detail, the carpet only fills gaps
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 6, 1 / 6); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// flat map patterns (MapLibre fill-pattern) for when the 3D layer is off or far away
export function lotusPatterns() { const img = k => { const c = lotusCanvas(k, 192, {flowers: true}); return c.getContext('2d').getImageData(0, 0, c.width, c.height); }; return {field: img('field'), pond: img('pond')}; }
