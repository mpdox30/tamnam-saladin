// Landmark models (phase 2), ported from the 3D prototype. Local frame: P(x east m, y north m, h up m).
// In the 2.5D map the water surface is the map plane (h = 0).
import * as THREE from 'three';
import {WATER_LEVEL} from './atmos.js?v=20261276';
const WY = WATER_LEVEL.canal;   // canal surface below the bank: floating things sit on it

const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
function canvasTex(w, h, draw, repeat = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

function makeKit() { const parts = {}, quadPos = [], quadUV = [];
  const add = (k, g) => (parts[k] ||= []).push(g);
  const box = (k, w, h, d, p, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(p.x, p.y, p.z); add(k, g); };
  const cyl = (k, a, b, r, seg = 6) => { const len = a.distanceTo(b); if (len < 1e-3) return; const g = new THREE.CylinderGeometry(r, r, len, seg, 1); g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate(a.x, a.y, a.z); add(k, g); };
  const meshQuad = (a, b, h0, h1, u0, u1) => { const up = (v, d) => v.clone().setY(v.y + d); for (const v of [up(a, h0), up(b, h0), up(b, h1), up(a, h0), up(b, h1), up(a, h1)]) quadPos.push(v.x, v.y, v.z); quadUV.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1); };
  return {parts, quadPos, quadUV, add, box, cyl, meshQuad}; }

// humped bridge profile (shared with life.js): the deck rises over the canal and ramps down HUMP_RAMP metres onto the road on each side
export const HUMP_RAMP = 4;
export const humpH = (s, L, H, R = HUMP_RAMP) => s <= -R || s >= L + R ? 0 : H * Math.sin(Math.PI * (s + R) / (L + 2 * R));
export function buildModels({sheds, sala, hut, lotus, tele, teleRail, bridge, roadBridges = []}) {
  const group = new THREE.Group(); const K = makeKit(); const {add, box, cyl} = K;

  /* ---------- road bridges over the side canals (community feedback "สะพานหาย"): flat concrete deck at road level + low parapets on the water sides ---------- */
  for (const rb of roadBridges) {
    if (rb.arch && rb.rails.length === 2) {   // humped bridge over a side canal used by the tour boats: deck rises to rb.arch metres
      let [[a0, b0], [a1, b1]] = rb.rails; if (Math.hypot(a0[0] - a1[0], a0[1] - a1[1]) < Math.hypot(a0[0] - b1[0], a0[1] - b1[1])) [a1, b1] = [b1, a1];
      const A = [(a0[0] + b1[0]) / 2, (a0[1] + b1[1]) / 2], B = [(b0[0] + a1[0]) / 2, (b0[1] + a1[1]) / 2];
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]), W = (Math.hypot(a0[0] - b1[0], a0[1] - b1[1]) + Math.hypot(b0[0] - a1[0], b0[1] - a1[1])) / 2;
      const ux = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], vy = [-ux[1], ux[0]], R = HUMP_RAMP, ext = R + .4, n = 26, H = rb.arch;
      const hAt = u => humpH(u * L, L, H);
      for (let k = 0; k < n; k++) { const u0 = k / n, u1 = (k + 1) / n, s0 = -ext + (L + 2 * ext) * u0, s1 = -ext + (L + 2 * ext) * u1;
        const h0 = hAt((s0) / L), h1 = hAt((s1) / L), q0 = [A[0] + ux[0] * s0, A[1] + ux[1] * s0], q1 = [A[0] + ux[0] * s1, A[1] + ux[1] * s1];
        const len = Math.hypot(s1 - s0, h1 - h0), tilt = Math.atan2(h1 - h0, s1 - s0), cx = (q0[0] + q1[0]) / 2, cy = (q0[1] + q1[1]) / 2, ch = (h0 + h1) / 2;
        const g = new THREE.BoxGeometry(len + .05, .35, W); g.rotateZ(tilt); g.rotateY(Math.atan2(ux[1], ux[0])); const p = P(cx, cy, ch - .07); g.translate(p.x, p.y, p.z); add('concrete', g);
        if (s1 > 0 && s0 < L) for (const sg of [-1, 1]) { const g2 = new THREE.BoxGeometry(len + .05, .6, .2); g2.rotateZ(tilt); g2.rotateY(Math.atan2(ux[1], ux[0]));
          const p2 = P(cx + vy[0] * sg * (W / 2 - .1), cy + vy[1] * sg * (W / 2 - .1), ch + .4); g2.translate(p2.x, p2.y, p2.z); add('concrete', g2); } }
      continue; }
    const sh = new THREE.Shape(rb.deck.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(sh, {depth: .45, bevelEnabled: false}); g.rotateX(-Math.PI / 2); g.translate(0, -.35, 0); add('concrete', g);
    for (const r of rb.rails) for (let i = 0; i + 1 < r.length; i++) { const [ax, ay] = r[i], [bx, by] = r[i + 1], L = Math.hypot(bx - ax, by - ay); if (L < .3) continue;
      box('concrete', L + .2, .7, .22, P((ax + bx) / 2, (ay + by) / 2, .1 + .35), Math.atan2(by - ay, bx - ax)); }
  }

  /* ---------- viewing bridge: flat Warren-truss span, two pairs of masts, cable stays, stairs (photos 25611211-3/-8) ---------- */
  // axis measured on Esri imagery (north landing -> south landing); built along local y around its midpoint, then rotated into place
  const bN = bridge.n, bS = bridge.s, bC = [(bN[0] + bS[0]) / 2, (bN[1] + bS[1]) / 2], half = Math.hypot(bN[0] - bS[0], bN[1] - bS[1]) / 2;
  const BR = {x: 0, yN: half, yS: -half, tN: 11, tS: -11, DH: 4.7, MT: 9.8, hw: 1.0};
  const BK = makeKit(); const bridgeGroup = new THREE.Group();
  const deckH = y => y > BR.tN ? BR.DH * THREE.MathUtils.clamp((BR.yN - y) / (BR.yN - BR.tN), 0, 1) : y < BR.tS ? BR.DH * THREE.MathUtils.clamp((y - BR.yS) / (BR.tS - BR.yS), 0, 1) : BR.DH;
  { const {box, cyl, meshQuad} = BK; const X = BR.x, hw = BR.hw, DH = BR.DH, span = BR.tN - BR.tS, nP = Math.round(span / 2.2);
    box('deckPlate', 2 * hw + .2, .14, span, P(X, (BR.tN + BR.tS) / 2, DH - .07));
    for (const ox of [-hw, hw]) { cyl('green', P(X + ox, BR.tN, DH - .1), P(X + ox, BR.tS, DH - .1), .07); cyl('green', P(X + ox, BR.tN, DH - 1.25), P(X + ox, BR.tS, DH - 1.25), .07);
      for (let i = 0; i <= nP; i++) { const y = BR.tN - span * i / nP; cyl('green', P(X + ox, y, DH - 1.25), P(X + ox, y, DH - .1), .045);
        if (i < nP) { const y2 = BR.tN - span * (i + 1) / nP; cyl('green', P(X + ox, y, i % 2 ? DH - 1.25 : DH - .1), P(X + ox, y2, i % 2 ? DH - .1 : DH - 1.25), .04); } } }
    for (let i = 0; i <= nP; i++) { const y = BR.tN - span * i / nP; cyl('green', P(X - hw, y, DH - 1.25), P(X + hw, y, DH - 1.25), .04); }
    for (const [y0, y1] of [[BR.tN, BR.yN], [BR.tS, BR.yS]]) { const len = Math.abs(y1 - y0), dir = Math.sign(y1 - y0), n = Math.ceil(DH / .17), run = len / n;
      for (let k = 0; k < n; k++) box('deckPlate', 2 * hw, .08, run + .03, P(X, y0 + dir * (k + .5) * run, DH * (1 - (k + .5) / n)));
      for (const ox of [-hw - .06, hw + .06]) cyl('green', P(X + ox, y0, DH - .25), P(X + ox, y1, -.15), .1);
      for (const t of [.3, .65]) { const y = y0 + dir * len * t, h = deckH(y) - .3; for (const ox of [-hw, hw]) cyl('green', P(X + ox, y, -.5), P(X + ox, y, h), .1); cyl('green', P(X - hw, y, h), P(X + hw, y, h), .06); }
      box('concrete', 2 * hw + 1, .3, 1.8, P(X, y1 + dir * .7, .15)); }
    const N = 90; for (const ox of [-hw - .02, hw + .02]) for (let i = 0; i < N; i++) { const ya = BR.yN + (BR.yS - BR.yN) * i / N, yb = BR.yN + (BR.yS - BR.yN) * (i + 1) / N; const a = P(X + ox, ya, deckH(ya)), b = P(X + ox, yb, deckH(yb));
      cyl('green', a.clone().setY(a.y + 1.1), b.clone().setY(b.y + 1.1), .035); if (i % 2 === 0) cyl('green', a, a.clone().setY(a.y + 1.1), .025); const L = a.distanceTo(b); meshQuad(a, b, .08, 1.02, i * L * 4, (i + 1) * L * 4); }
    for (const ty of [BR.tN, BR.tS]) { const back = ty === BR.tN ? 1 : -1;
      for (const ox of [-hw - .3, hw + .3]) { box('green', .32, BR.MT + .5, .32, P(X + ox, ty, (BR.MT - .5) / 2));
        const top = P(X + ox * .97, ty, BR.MT - .25); for (const dd of [2.5, 5, 7.5, 10]) cyl('cable', top, P(X + ox * .92, ty - back * dd, DH + .1), .022);
        for (const dd of [2.5, 5, 7.5]) { const yo = ty + back * dd; cyl('cable', top, P(X + ox * .92, yo, deckH(yo) + .1), .022); } }
      for (const h of [DH - 1.3, DH - .05]) cyl('green', P(X - hw - .3, ty, h), P(X + hw + .3, ty, h), .08); } }

  flushKit(BK, bridgeGroup); bridgeGroup.rotation.y = Math.atan2(bS[1] - bN[1], bS[0] - bN[0]) + Math.PI / 2; bridgeGroup.position.copy(P(bC[0], bC[1], 0)); group.add(bridgeGroup);

  /* ---------- telemetry station on the roadside railing (photo 25611211-9) ---------- */
  { const [x, y] = tele, top0 = .8, c0 = y - .25, fr = [[-.8, -.55], [.8, -.55], [.8, .55], [-.8, .55]], top = top0 + 1.45;
    if (teleRail) { const [[ax, ay], [bx, by]] = teleRail; box('concrete', Math.hypot(bx - ax, by - ay), top0, .35, P((ax + bx) / 2, (ay + by) / 2, top0 / 2), Math.atan2(by - ay, bx - ax)); } // concrete railing along the road edge
    else box('concrete', 16, top0, .35, P(x + 1, y, top0 / 2));
    for (const [dx, dy] of fr) cyl('steel', P(x + dx, c0 + dy, top0), P(x + dx, c0 + dy, top), .035);
    for (const hh of [top0 + .04, top]) for (let i = 0; i < 4; i++) { const [a1, b1] = fr[i], [a2, b2] = fr[(i + 1) % 4]; cyl('steel', P(x + a1, c0 + b1, hh), P(x + a2, c0 + b2, hh), .03); }
    box('cabinet', .55, .95, .32, P(x - .15, c0 + .15, top0 + .6)); box('battery', .32, .5, .28, P(x - .6, c0 + .1, top0 + .32));
    cyl('steel', P(x + .1, c0, top), P(x + .1, c0, top + .3), .03); cyl('black', P(x + .1, c0, top + .3), P(x + .1, c0, top + .62), .13, 12);
    cyl('steel', P(x + .55, c0 - .5, top - .15), P(x + .55, y - 3.2, top - .15), .05);
    { const g = new THREE.BoxGeometry(.4, .04, 1.7); g.rotateX(.12); const p = P(x + .55, y - 2.0, top - .05); g.translate(p.x, p.y, p.z); add('solar', g); }
    box('cabinet', .32, .26, .32, P(x + .55, y - 3.2, top - .35)); box('cabinet', .5, .9, .28, P(x + .45, y - .55, top0 - .3));
    const mesh = canvasTex(64, 64, (g, w, h) => { g.strokeStyle = '#d3d9dc'; g.lineWidth = 3; for (let k = -w; k < w * 2; k += 12) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k, h); g.lineTo(k + h, 0); g.stroke(); } }); mesh.repeat.set(4, 4);
    const cage = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.42, 1.1), new THREE.MeshLambertMaterial({map: mesh, alphaTest: .4, side: THREE.DoubleSide})); cage.position.copy(P(x, c0, top0 + .73)); group.add(cage); }

  /* ---------- solar aerator rafts ---------- */
  for (const [x, y] of [[-52, -12.4], [-48.2, -12.2], [-44.4, -12.0], [-50.2, -15.3], [-46.4, -15.1]]) {
    box('pontoon', 2.6, .35, 1.6, P(x, y, WY + .12));
    for (const [dx, dy] of [[-1.1, -.6], [1.1, -.6], [1.1, .6], [-1.1, .6]]) cyl('steel', P(x + dx, y + dy, WY + .25), P(x + dx, y + dy, WY + 1.25 + (dy > 0 ? .25 : 0)), .03);
    { const g = new THREE.BoxGeometry(2.4, .05, 1.5); g.rotateX(-.16); const p = P(x, y, WY + 1.4); g.translate(p.x, p.y, p.z); add('solar', g); }
    cyl('steel', P(x - 1.8, y + .4, WY - .5), P(x - 1.8, y + .4, WY + 3.0), .04);
    }   // the paddle wheels are drawn (and turned) by the life layer: life.js

  /* ---------- market rafts and land sheds: floats, deck, posts, rails, stalls (roofs come from buildRoofs) ---------- */
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const f of sheds) { const p = f.properties; let [A, B, C, D] = p.rect; const l01 = Math.hypot(B[0] - A[0], B[1] - A[1]), l12 = Math.hypot(C[0] - B[0], C[1] - B[1]); if (l12 > l01) [A, B, C, D] = [B, C, D, A];
    const L = Math.max(l01, l12), W = Math.min(l01, l12), ux = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], uy = [(D[0] - A[0]) / W, (D[1] - A[1]) / W];
    const at = (u, v, h) => P(A[0] + ux[0] * u + uy[0] * v, A[1] + ux[1] * u + uy[1] * v, h); const ang = Math.atan2(ux[1], ux[0]), cx = (A[0] + C[0]) / 2, cy = (A[1] + C[1]) / 2;
    const afloat = p.dir !== undefined && !p.land, dk = afloat ? .6 : .35;
    if (afloat) { box('float', L - .2, .55, W - .3, P(cx, cy, WY + .12), ang);   // pontoons on the water, a timber frame up to the deck at bank level
      const nF = Math.max(2, Math.round(L / 2.5)); for (let i = 0; i <= nF; i++) for (const v of [.35, W - .35]) cyl('wood', at(.3 + (L - .6) * i / nF, v, WY + .4), at(.3 + (L - .6) * i / nF, v, dk - .1), .09);
      for (const v of [.35, W - .35]) box('wood', L - .4, .14, .14, at(L / 2, v, (WY + .4 + dk) / 2), ang); }
    box('wood', L, .2, W, P(cx, cy, dk), ang);
    let vDown = 0; if (p.dir !== undefined) { const dn = [Math.sin(p.dir * Math.PI / 180), Math.cos(p.dir * Math.PI / 180)]; vDown = (uy[0] * dn[0] + uy[1] * dn[1]) > 0 ? 1 : -1; }
    const nU = Math.max(2, Math.round(L / 3));
    for (let i = 0; i <= nU; i++) for (const v of [.2, W - .2]) { const u = .2 + (L - .4) * i / nU; const sk = p.dir !== undefined, lowSide = sk && (vDown > 0 ? v > W / 2 : v < W / 2); const topH = sk ? (lowSide ? p.eave : p.h) - .1 : p.eave; cyl('green', at(u, v, dk), at(u, v, topH), .07); }
    for (const v of [.1, W - .1]) { cyl('green', at(0, v, dk + .95), at(L, v, dk + .95), .045); cyl('green', at(0, v, dk + .5), at(L, v, dk + .5), .025); }
    for (let i = 0; i < Math.floor(L / 2.4); i++) box(rnd() < .55 ? 'wood' : rnd() < .5 ? 'stallA' : 'stallB', 1.4, .75, .8, at(1.2 + i * 2.4, 1 + rnd() * (W - 2), dk + .48), ang); }

  /* ---------- gangway from the bank down onto the market raft (community request, Dec 2026: beside the pavilion, at the tour-boat raft) ---------- */
  for (const [[ax, ay, ah], [bx, by, bh]] of [[[-3.0, -19.6, .7], [-3.0, -13.4, .04]]]) {   // [raft end x, y, deck height], [bank end x, y, height]
    const L = Math.hypot(bx - ax, by - ay), ux = [(bx - ax) / L, (by - ay) / L], vx = [-ux[1], ux[0]], W = 1.5, ang = Math.atan2(ux[1], ux[0]), tilt = Math.atan2(bh - ah, L);
    const at = (t, v, dh = 0) => P(ax + ux[0] * L * t + vx[0] * v, ay + ux[1] * L * t + vx[1] * v, ah + (bh - ah) * t + dh);
    { const g = new THREE.BoxGeometry(L + .3, .1, W); g.rotateZ(tilt); g.rotateY(ang); const c = at(.5, 0, -.05); g.translate(c.x, c.y, c.z); add('wood', g); }      // deck
    for (let i = 0; i <= Math.round(L / .5); i++) { const t = i / Math.round(L / .5), g = new THREE.BoxGeometry(.06, .03, W + .02); g.rotateZ(tilt); g.rotateY(ang); const c = at(t, 0, .01); g.translate(c.x, c.y, c.z); add('redWood', g); }   // cleats
    for (const sg of [-1, 1]) { const n = Math.max(2, Math.round(L / 1.6));
      for (let i = 0; i <= n; i++) cyl('green', at(i / n, sg * (W / 2 - .05)), at(i / n, sg * (W / 2 - .05), .95), .035);                                     // posts
      cyl('green', at(0, sg * (W / 2 - .05), .95), at(1, sg * (W / 2 - .05), .95), .03); cyl('green', at(0, sg * (W / 2 - .05), .5), at(1, sg * (W / 2 - .05), .5), .022); }   // hand rail, mid rail
    box('concrete', W + .6, .12, .8, at(1, 0, -.02).add(new THREE.Vector3(ux[0] * .35, 0, -ux[1] * .35)), ang + Math.PI / 2);                                          // landing slab on the bank
  }

  /* ---------- boats moored beside the market, and long-tail boats on the canal ---------- */
  const hullShape = new THREE.Shape(); hullShape.moveTo(0, -3.6); hullShape.quadraticCurveTo(.75, -2.2, .7, 0); hullShape.lineTo(.6, 3.2); hullShape.lineTo(-.6, 3.2); hullShape.lineTo(-.7, 0); hullShape.quadraticCurveTo(-.75, -2.2, 0, -3.6);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {depth: .55, bevelEnabled: false}); hullGeo.rotateX(-Math.PI / 2); hullGeo.translate(0, -.1, 0);
  const boat = (x, y, heading, color, s = 1, canopy = false) => { const g = new THREE.Group(); const hull = new THREE.Mesh(hullGeo, new THREE.MeshLambertMaterial({color})); g.add(hull);
    const eng = new THREE.Mesh(new THREE.BoxGeometry(.5, .45, .6), new THREE.MeshLambertMaterial({color: 0xc63a2a})); eng.position.set(0, .55, 3.3); g.add(eng);
    if (canopy) { const c = new THREE.Mesh(new THREE.BoxGeometry(1.4, .06, 3.2), new THREE.MeshLambertMaterial({color: 0x2f6fb0})); c.position.set(0, 1.6, .5); g.add(c); }
    g.position.copy(P(x, y, WY)); g.rotation.y = heading; g.scale.setScalar(s); group.add(g); };
  // small boats tied up along the market raft, clear of the tour-boat landing at the west raft (x -12..3) (community feedback Dec 2026);
  // the two long-tail boats that sat still in the canal are gone: moving boats come from the life layer (life.js)
  for (let i = 0; i < 4; i++) boat(9 + i * 6, -29.4, Math.PI / 2 + (i % 2 ? .1 : -.08), 0xe07a3c, .7);

  /* ---------- lotus farm: pavilion & hut decks, stilts, posts, rails; boardwalks (roofs come from buildRoofs) ---------- */
  const openSala = (f, dkH, postH, postKey) => { const p = f.properties; let [A, B, C, D] = p.rect; const l01 = Math.hypot(B[0] - A[0], B[1] - A[1]), l12 = Math.hypot(C[0] - B[0], C[1] - B[1]); if (l12 > l01) [A, B, C, D] = [B, C, D, A];
    const L = Math.max(l01, l12), W = Math.min(l01, l12), ux = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], uy = [(D[0] - A[0]) / W, (D[1] - A[1]) / W];
    const at = (u, v, h) => P(A[0] + ux[0] * u + uy[0] * v, A[1] + ux[1] * u + uy[1] * v, h);
    box('wood', L, .2, W, P((A[0] + C[0]) / 2, (A[1] + C[1]) / 2, dkH), Math.atan2(ux[1], ux[0]));
    const nL = Math.max(2, Math.round(L / 3));
    for (let i = 0; i <= nL; i++) { const u = .15 + (L - .3) * i / nL; for (const v of [0, W / 2, W]) cyl('wood', at(u, v, -.4), at(u, v, dkH), .1); for (const v of [.15, W - .15]) cyl(postKey, at(u, v, dkH + .1), at(u, v, dkH + postH), .11); }
    for (const v of [.15, W - .15]) cyl(postKey, at(0, v, dkH + postH), at(L, v, dkH + postH), .1); };   // no deck railings (community feedback)
  if (sala) openSala(sala, 1.3, 3.0, 'redWood'); if (hut) openSala(hut, 1.0, 2.4, 'wood');
  for (const line of lotus.bw) for (let i = 0; i < line.length - 1; i++) { const [x1, y1] = line[i], [x2, y2] = line[i + 1], L = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / L * .65, ny = (x2 - x1) / L * .65;
    box('wood', L, .1, 1.3, P((x1 + x2) / 2, (y1 + y2) / 2, .95), Math.atan2(y2 - y1, x2 - x1));
    const n = Math.ceil(L / 2.4); for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n; for (const sg of [-1, 1]) cyl('wood', P(x + sg * nx * .85, y + sg * ny * .85, -.4), P(x + sg * nx * .85, y + sg * ny * .85, .9), .055); } }   // stilts only: the boardwalks have no railings (community feedback)

  /* ---------- riverside plaza west of the market: small shelters and stone tables (Street View Apr 2024, positions approximate) ---------- */
  const shelter = (x, y, w, d, h, roofKey, postKey, ang = 0) => { const c = Math.cos(ang), s = Math.sin(ang); const at = (u, v, hh) => P(x + c * u - s * v, y + s * u + c * v, hh);
    for (const [u, v] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) cyl(postKey, at(u * .9, v * .9, 0), at(u * .9, v * .9, h), .06);
    box(roofKey, w + .6, .08, d + .6, at(0, 0, h + .05), ang); };
  // "บ้านศาลาดิน / BAAN SA LA DIN" sign (Street View Apr 2024; position marked by the community): teal platform, black posts, flat metal roof,
  // white letters on a frame above the roof, facing east along the plaza; a hedge behind it
  { const sx = -51, sy = -6.6, ang = -1.92;   // long side (u) runs roughly north-south; the letters face +v (east-south-east)
    box('teal', 3.6, .35, 2.4, P(sx, sy, .17), ang); shelter(sx, sy, 3.6, 2.2, 2.45, 'metalRoof', 'black', ang);
    const c = Math.cos(ang), s_ = Math.sin(ang), at = (u, v, h) => P(sx + c * u - s_ * v, sy + s_ * u + c * v, h);
    for (const u of [-1.4, 1.4]) cyl('black', at(u, -.1, 2.5), at(u, -.1, 4.3), .035);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 430; const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(60,66,70,.85)'; for (let [t, sz, y, w] of [['บ้านศาลาดิน', 230, 185, 800], ['BAAN SA LA DIN', 92, 370, 700]]) { g.font = `${w} ${sz}px Anuphan, Tahoma, sans-serif`; const tw = g.measureText(t).width; if (tw > 940) { sz = Math.floor(sz * 940 / tw); g.font = `${w} ${sz}px Anuphan, Tahoma, sans-serif`; } g.lineWidth = sz / 9; g.strokeText(t, 512, y); g.fillText(t, 512, y); }   // shrink to fit the board
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.85), new THREE.MeshLambertMaterial({map: tex, transparent: true, alphaTest: .25, side: THREE.DoubleSide}));
    sign.position.copy(at(0, 0, 3.45)); sign.rotation.y = ang + Math.PI; group.add(sign);
    for (const [u, v, r] of [[-1.3, -2.6, 1.1], [.5, -2.8, 1.3], [1.9, -2.4, 1.0], [-2.4, -2.1, .9]]) { const b = new THREE.IcosahedronGeometry(1, 1); b.scale(r, r * .95, r); const p = at(u, v, r * .9); b.translate(p.x, p.y, p.z); add('hedge', b); } }
  // the footpath east of the bridge has no shelters, only white marble table sets (round table + curved benches) along the railing (Street View Apr 2024)
  for (const [x, y] of [[-58, -7.0], [-65, -7.2], [-72, -7.4], [-79, -7.6]]) {
    cyl('stone', P(x, y, 0), P(x, y, .7), .16, 8); cyl('stone', P(x, y, .7), P(x, y, .78), .55, 14);
    for (let k = 0; k < 3; k++) { const t = k / 3 * Math.PI * 2 + .5, bx = x + Math.cos(t) * 1.05, by = y + Math.sin(t) * 1.05;
      box('stone', 1.0, .07, .32, P(bx, by, .44), t + Math.PI / 2); for (const d of [-.35, .35]) cyl('stone', P(bx + Math.sin(t) * d, by - Math.cos(t) * d, 0), P(bx + Math.sin(t) * d, by - Math.cos(t) * d, .42), .07, 6); } }

  flushKit(K, group);
  return group;
}

const MATS = (() => { const solarTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#1d2f4a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8fa3b8'; g.lineWidth = 2; for (let k = 0; k <= w; k += 21) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); } });
  const gaugeTex = canvasTex(16, 128, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#111' : '#f2c21b'; g.fillRect(0, i * 8, w, 8); } }, false);
  const def = {wood: {color: 0x7a4e30}, redWood: {color: 0x8b2f24}, green: {color: 0x3b8f4f}, steel: {color: 0xa7b0b5}, cable: {color: 0xf4f6f6}, concrete: {color: 0xc2beb3}, deckPlate: {color: 0x5f7d68},
    float: {color: 0x1d1f22}, cabinet: {color: 0xe3e6e8}, battery: {color: 0x2f9a55}, black: {color: 0x1b1c1e}, solar: {map: solarTex}, gauge: {map: gaugeTex}, stallA: {color: 0xd6643a}, stallB: {color: 0xe7c35a}, pontoon: {color: 0x8c99a3},
    teal: {color: 0x5fa9a0}, metalRoof: {color: 0x6f8f9a}, bamboo: {color: 0xb08a52}, thatch: {color: 0x9c7d4e}, stone: {color: 0xe8e4dc}, hedge: {color: 0x4f8a3a, flatShading: true}};
  const out = {}; for (const [k, v] of Object.entries(def)) out[k] = new THREE.MeshLambertMaterial(v);
  const rail = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#f4f4ef'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 3, h); g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4); });
  out._rail = new THREE.MeshLambertMaterial({map: rail, alphaTest: .5, side: THREE.DoubleSide}); return out; })();
function flushKit(K, group) {
  for (const [k, geos] of Object.entries(K.parts)) { const clean = geos.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(a)) n.deleteAttribute(a); if (!n.attributes.normal) n.computeVertexNormals(); return n; });
    group.add(new THREE.Mesh(mergeAll(clean), MATS[k] || new THREE.MeshLambertMaterial({color: 0x999999}))); }
  if (K.quadPos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(K.quadPos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(K.quadUV, 2)); g.computeVertexNormals(); group.add(new THREE.Mesh(g, MATS._rail)); } }

// minimal merge (non-indexed geometries with position/normal/uv)
function mergeAll(geos) { let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of geos) { const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += c; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return m; }
