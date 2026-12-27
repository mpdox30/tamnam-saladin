// Water-hyacinth harvester boat of Ban Saladin, modelled from the community's photos (folder องค์ความรู้/รูป, 2019):
// a galvanised steel pontoon hull (about 7.8 × 2.4 m, raked bow and stern), a stainless rake basket on two teal hydraulic arms at the bow,
// an operator's plastic chair with control levers, low stainless side rails, the engine / hydraulic power unit in a stainless frame at the stern,
// and the green hydraulic drive on the transom. Real-world size in metres; the water surface is h = 0.
import * as THREE from 'three';
import {withShadow} from './life_models.js?v=20261281';

const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);   // local frame: x = towards the bow, y = to port, h = up

export function buildHarvester({x, y, heading = 0, scale = 1}) {
  const parts = {}, armParts = {}, loadParts = {}; let cur = parts;   // the arms, basket and load move together (life.js raises and lowers them)
  const add = (k, g) => (cur[k] ||= []).push(g);
  const box = (k, x0, y0, h0, x1, y1, h1) => { const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(h1 - h0), Math.abs(y1 - y0)); g.translate((x0 + x1) / 2, (h0 + h1) / 2, -(y0 + y1) / 2); add(k, g); };
  const tube = (k, a, b, r = .03, seg = 6) => { const A = P(...a), B = P(...b), d = B.clone().sub(A), L = d.length(); if (L < 1e-3) return;
    const g = new THREE.CylinderGeometry(r, r, L, seg, 1); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(A.x, A.y, A.z); add(k, g); };
  const bar = (k, a, b, w, h) => { const A = P(...a), B = P(...b), d = B.clone().sub(A), L = d.length(); const g = new THREE.BoxGeometry(w, h, L); g.translate(0, 0, L / 2); g.lookAt(d); g.translate(A.x, A.y, A.z); add(k, g); };

  /* ---------- hull: flat deck 0.38 m above the water, ends raked to the waterline ---------- */
  const HL = 3.9, HW = 1.2, DK = .38, RK = .45;     // half length, half width, deck height, rake length
  { const pts = [[-HL, DK], [HL, DK], [HL - RK, 0], [-HL + RK, 0]];  // side profile (x, h)
    const pos = [], q = (a, b, c, d) => { for (const v of [a, b, c, a, c, d]) pos.push(v.x, v.y, v.z); };
    const S = (i, s) => P(pts[i][0], s * HW, pts[i][1]);
    q(S(0, 1), S(1, 1), S(1, -1), S(0, -1));                               // deck
    q(S(3, 1), S(2, 1), S(1, 1), S(0, 1)); q(S(0, -1), S(1, -1), S(2, -1), S(3, -1));   // sides
    q(S(1, 1), S(2, 1), S(2, -1), S(1, -1)); q(S(3, 1), S(0, 1), S(0, -1), S(3, -1));   // raked bow and stern
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); add('hull', g); }
  box('hullDark', -HL + .05, -HW - .01, .24, HL - .05, HW + .01, .31);               // rubbing strip / weld seam
  for (const s of [-1, 1]) for (const xx of [-2.6, 0, 2.6]) box('cleat', xx - .12, s * (HW - .1) - .05, DK, xx + .12, s * (HW - .1) + .05, DK + .08);
  box('hatch', -.9, -.5, DK, .3, .5, DK + .02);

  /* ---------- stern: engine and hydraulic power unit in a stainless square-tube frame, canopy sheet on top ---------- */
  const fx0 = -3.75, fx1 = -2.0, fy = .85, fh0 = DK, fh1 = 1.95;
  for (const xx of [fx0, fx1]) for (const yy of [-fy, fy]) tube('steel', [xx, yy, fh0], [xx, yy, fh1], .03);
  for (const hh of [fh0 + .05, 1.1, fh1]) { tube('steel', [fx0, -fy, hh], [fx1, -fy, hh], .025); tube('steel', [fx0, fy, hh], [fx1, fy, hh], .025); tube('steel', [fx0, -fy, hh], [fx0, fy, hh], .025); tube('steel', [fx1, -fy, hh], [fx1, fy, hh], .025); }
  box('sheet', fx0 - .1, -fy - .1, fh1, fx1 + .1, fy + .1, fh1 + .03);
  box('engine', -3.5, -.55, DK, -2.6, .25, 1.05); box('engineTop', -3.45, -.5, 1.05, -2.65, .2, 1.18);
  box('radiator', -2.45, -.6, DK + .1, -2.25, .35, 1.35);
  { const g = new THREE.CylinderGeometry(.22, .22, .65, 14); g.translate(-3.0, 1.45, -.45); add('tank', g); }   // stainless tank
  box('valve', -3.6, .35, .95, -3.2, .75, 1.35); box('motor', -2.95, .45, .7, -2.6, .78, 1.0);
  for (const [a, b] of [[[-2.9, .6, 1.0], [-1.0, .4, .8]], [[-2.8, .3, 1.1], [.9, .65, .9]], [[-3.0, -.2, 1.0], [1.0, -.6, .9]]]) tube('hose', a, b, .025, 5);   // hydraulic hoses to the arms
  // green hydraulic drive on the transom
  box('drive', -4.35, -.25, .05, -3.95, .25, .95); tube('steel', [-4.15, 0, .05], [-4.15, 0, -.05], .05);

  /* ---------- middle: operator's chair, levers, low side rails ---------- */
  box('chair', .1, -.05, DK + .42, .55, .4, DK + .48); box('chair', .05, -.05, DK + .48, .12, .4, DK + .95);
  for (const [xx, yy] of [[.15, 0], [.5, 0], [.15, .35], [.5, .35]]) tube('chairLeg', [xx, yy, DK], [xx, yy, DK + .42], .02, 4);
  box('levers', .75, -.15, DK, .95, .45, DK + .75); for (let i = 0; i < 4; i++) tube('lever', [.85, -.1 + i * .16, DK + .75], [.95, -.1 + i * .16, DK + 1.05], .012, 4);
  for (const s of [-1, 1]) { const yy = s * (HW - .08);
    for (const xx of [-1.7, -.6, .5, 1.6, 2.7]) tube('steel', [xx, yy, DK], [xx, yy, DK + .7], .022, 5);
    tube('steel', [-1.7, yy, DK + .7], [2.7, yy, DK + .7], .022, 5); tube('steel', [-1.7, yy, DK + .35], [2.7, yy, DK + .35], .018, 5); }
  // pink offering cloths tied to the rail posts (as in the photos)
  for (const [xx, s] of [[2.7, 1], [2.7, -1], [-1.7, 1]]) box('pink', xx - .02, s * (HW - .08) - .08, DK + .35, xx + .02, s * (HW - .08) + .08, DK + .78);

  /* ---------- bow: two teal hydraulic arms carrying the stainless rake basket ---------- */
  const AW = .72;                                    // half spacing of the arms
  for (const s of [-1, 1]) { const yy = s * AW;
    cur = parts; box('teal', 1.0, yy - .14, DK, 1.35, yy + .14, DK + .55); cur = armParts;              // pivot tower (fixed), then the moving boom
    bar('teal', [1.15, yy, DK + .5], [2.3, yy, 1.75], .16, .22); bar('teal', [2.3, yy, 1.75], [3.25, yy, 1.55], .16, .2);   // curved boom
    bar('teal', [3.25, yy, 1.55], [3.9, yy, .85], .15, .18);
    tube('ram', [1.5, yy, DK + .3], [2.6, yy, 1.55], .045, 6); tube('ramRod', [2.6, yy, 1.55], [3.0, yy, 1.6], .025, 6); }
  bar('teal', [2.3, -AW, 1.72], [2.3, AW, 1.72], .12, .14); bar('teal', [3.5, -AW, 1.25], [3.5, AW, 1.25], .12, .12);
  // rake basket: ladder floor sloping into the water, side frames and a top rail, slats every 0.25 m
  const bx0 = 3.7, bx1 = 6.1, bw = 1.05, bh0 = .95, bh1 = .08, top = .55;
  const fl = t => [bx0 + (bx1 - bx0) * t, bh0 + (bh1 - bh0) * t];
  for (const s of [-1, 1]) { const yy = s * bw; const [xa, ha] = fl(0), [xb, hb] = fl(1);
    tube('steel', [xa, yy, ha], [xb, yy, hb], .03); tube('steel', [xa, yy, ha + top], [xb - .3, yy, hb + top * .8], .025);
    for (let i = 0; i <= 5; i++) { const [xx, hh] = fl(i / 5); tube('steel', [xx, yy, hh], [xx - .05, yy, hh + top * (1 - .2 * i / 5)], .02, 5); } }
  for (let i = 0; i <= 10; i++) { const [xx, hh] = fl(i / 10); tube('steel', [xx, -bw, hh], [xx, bw, hh], i % 5 ? .015 : .025, 5); }
  for (let j = -3; j <= 3; j++) { const [xa, ha] = fl(0), [xb, hb] = fl(1); tube('steel', [xa, j * bw / 3.5, ha], [xb, j * bw / 3.5, hb], .012, 4); }
  tube('steel', [bx0, -bw, bh0 + top], [bx0, bw, bh0 + top], .025);
  // a load of hyacinth in the basket
  cur = loadParts; { const g = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(.95, .35, .85); add('weed', g);
    for (let i = 0; i < 14; i++) { const a = i * 2.4, r = .25 + (i % 4) * .17, l = new THREE.SphereGeometry(.13, 7, 5); l.scale(1, .25, 1.1); l.rotateZ(.8); l.rotateY(-a); l.translate(Math.cos(a) * r, .22 + (i % 3) * .04, Math.sin(a) * r * .85); add('weedLeaf', l); } }
  cur = parts;

  const col = {hull: 0xa9adab, hullDark: 0x7d8280, cleat: 0x5c6163, hatch: 0x9a9f9d, steel: 0xd7dcde, sheet: 0xc9ced0, engine: 0x2f7a3e, engineTop: 0x3a3f42, radiator: 0x8a9094,
    tank: 0xe2e6e8, valve: 0x222527, motor: 0xd7a52a, hose: 0x2f6fd0, drive: 0x2f7a3e, chair: 0xd9c9a3, chairLeg: 0xd9c9a3, levers: 0x2a2d30, lever: 0x111111, pink: 0xe85aa8,
    teal: 0x1f9a96, ram: 0x2a2d30, ramRod: 0xe0e4e6, weed: 0x4f8f3a, weedLeaf: 0x3f8a32};
  const build = (dict, group, off) => { for (const [k, geos] of Object.entries(dict)) {
    const list = geos.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
    for (const g of list) { if (!g.attributes.normal) g.computeVertexNormals(); pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (off) m.translate(-off.x, -off.y, -off.z);
    const mesh = new THREE.Mesh(m, new THREE.MeshLambertMaterial({color: col[k] ?? 0xcccccc, side: k === 'hull' ? THREE.DoubleSide : THREE.FrontSide})); mesh.frustumCulled = false; group.add(mesh); } return group; };
  const group = build(parts, new THREE.Group());
  const pivot = P(1.15, 0, DK + .5), arm = build(armParts, new THREE.Group(), pivot); arm.position.copy(pivot); arm.rotation.z = .3; group.add(arm);
  const lc = P(5.0, 0, .45), load = build(loadParts, new THREE.Group()); load.position.copy(lc).sub(pivot); load.visible = false; arm.add(load);
  withShadow(group, 8.6, 3.0, -.02);
  const placed = new THREE.Group(); placed.add(group); placed.userData = {arm, load}; placed.position.copy(P(x, y, 0)); placed.rotation.y = heading; placed.scale.setScalar(scale);
  return placed;
}
