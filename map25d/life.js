// "Life" layer: a 3-minute loop of everyday activity at Ban Saladin, drawn with simple illustrated figures (no real people).
// · a tour boat comes in from the east end of Khlong Maha Sawat, stops at the floating market, runs up the side canal to
//   Lung Jaem's lotus farm landing, then goes back out to the east
// · small clumps of water hyacinth drift in from the west; the harvester boat goes out, collects them and lands them on the bank
//   next to the telemetry station; workers carry them to the drying yard in front of the potting-soil shed and feed the shed
// · a worker takes sacks of potting soil to the first stall at the head of the market
// · visitors stroll at the market, on the lotus boardwalks and on Khun Wanna's farm, stopping to take photos
// · extras: vendor boats, egrets over the lotus field, a train, motorbikes, the solar aerators' paddle wheels, the telemetry light
// Places from the community (Dec 2026); timings, routes and figures are illustrative. Local metres: x east, y north, h up.
import * as THREE from 'three';
import {humpH, HUMP_RAMP} from './models.js?v=20270110';
import {tourBoatHi, vendorBoatHi, carHi, busHi, songthaewHi, motorbikeHi, makePeopleHi, paddleBoatHi, hyacinthClumpHi, withShadow} from './life_models.js?v=20270110';

export const LOOP = 180;
const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const ease = u => u * u * (3 - 2 * u), easeIn = u => u * u, easeOut = u => 1 - (1 - u) * (1 - u);
const span = (t, a, b) => clamp01((t - a) / (b - a));

class Path {
  constructor(pts) { this.p = pts; this.c = [0]; for (let i = 1; i < pts.length; i++) this.c.push(this.c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); this.len = this.c[this.c.length - 1]; }
  at(s) { const p = this.p, c = this.c; s = Math.max(0, Math.min(this.len, s)); let i = 1; while (i < c.length - 1 && c[i] < s) i++;
    const f = (s - c[i - 1]) / ((c[i] - c[i - 1]) || 1), x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, y = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f;
    return [x, y, Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])]; }
  rev() { return new Path(this.p.slice().reverse()); }
}
const chain = (...parts) => { const out = []; for (const q of parts) for (const pt of q) { const l = out[out.length - 1]; if (!l || Math.hypot(l[0] - pt[0], l[1] - pt[1]) > .3) out.push(pt); } return out; };

// a merged mesh per colour from a list of [colour, geometry]
function meshOf(list, opts = {}) {
  const g = new THREE.Group(), by = new Map();
  for (const [c, geo] of list) { if (!by.has(c)) by.set(c, []); by.get(c).push(geo.index ? geo.toNonIndexed() : geo); }
  for (const [c, geos] of by) { let n = 0; for (const q of geos) n += q.attributes.position.count; const out = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3]]) { const a = new Float32Array(n * size); let o = 0; for (const q of geos) { a.set(q.attributes[name].array, o); o += q.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, size)); }
    const m = new THREE.Mesh(out, new THREE.MeshLambertMaterial({color: c, ...(opts[c] || {})})); m.frustumCulled = false; g.add(m); }
  return g;
}
// box in an object's own frame: x forward, y up, z to the right (three.js axes; plan "left" is -z)
const bx = (w, h, d, x, y, z, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
const sp = (r, x, y, z, sx = 1, sy = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 8, 6); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
const cy = (r1, r2, h, x, y, z, seg = 8, rx = 0, rz = 0) => { const g = new THREE.CylinderGeometry(r1, r2, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };

function tourBoat() {   // long-tail passenger boat, about 11 m, blue canopy, visitors on benches
  const L = [], skin = 0xd9a37a, shirts = [0xe85d4a, 0x3d7fc4, 0xf2c14e, 0x5fb36a, 0xffffff, 0xb36ad1, 0xf08a3c, 0x2a9d8f];
  L.push([0x6b4a2e, bx(9.4, .55, 2.0, 0, .12, 0)], [0x6b4a2e, bx(1.8, .5, 1.3, 5.1, .32, 0, 0, .25)], [0x5a3d24, bx(1.2, .45, 1.6, -5.0, .15, 0)]);
  L.push([0xe9e3d3, bx(9.6, .08, 2.06, 0, .42, 0)], [0x8f2f2f, bx(9.4, .12, 2.1, 0, .3, 0)]);
  for (let i = 0; i < 6; i++) L.push([0x3a2a1c, bx(.06, 1.5, .06, -3.6 + i * 1.5, 1.15, -.92)], [0x3a2a1c, bx(.06, 1.5, .06, -3.6 + i * 1.5, 1.15, .92)]);
  L.push([0x2f6fb0, bx(8.4, .07, 2.3, -.3, 1.92, 0)], [0x245a92, bx(8.4, .22, .05, -.3, 1.82, -1.15)], [0x245a92, bx(8.4, .22, .05, -.3, 1.82, 1.15)]);
  for (let r = 0; r < 5; r++) { L.push([0x7a5a3a, bx(.35, .35, 1.7, -3.0 + r * 1.45, .55, 0)]);
    for (const z of [-.5, .5]) { const c = shirts[(r * 2 + (z > 0 ? 1 : 0)) % shirts.length]; L.push([c, bx(.3, .5, .34, -3.0 + r * 1.45, 1.0, z)], [skin, sp(.13, -3.0 + r * 1.45, 1.38, z)]); } }
  L.push([0x2a6fa8, bx(.35, .6, .36, -4.4, 1.05, 0)], [skin, sp(.13, -4.4, 1.48, 0)], [0x3b3b3b, bx(.7, .45, .5, -5.2, .65, 0)], [0x2b2b2b, cy(.04, .04, 3.2, -6.4, .5, 0, 6, 0, 1.35)]);
  const g = meshOf(L); g.children.forEach(m => m.geometry.rotateY(0)); return g;
}
function vendorBoat(goods) {   // small sampan, a paddler in a straw hat (งอบ), baskets of fruit and flowers
  const L = [];
  L.push([0x5c4026, bx(4.2, .35, 1.0, 0, .05, 0)], [0x5c4026, bx(.8, .3, .6, 2.3, .15, 0, 0, .35)], [0x5c4026, bx(.8, .3, .6, -2.3, .15, 0, 0, -.35)]);
  L.push([0x24405c, bx(.4, .55, .4, -1.2, .5, 0)], [0xd9a37a, sp(.13, -1.2, .92, 0)], [0xd8c48c, cy(.02, .36, .2, -1.2, 1.06, 0, 12)]);
  goods.forEach((c, i) => L.push([c, bx(.45, .22, .45, -.2 + i * .55, .32, (i % 2 ? .2 : -.2))]));
  const g = meshOf(L);
  const paddle = meshOf([[0x6b4a2e, bx(.05, 1.6, .05, 0, -.4, 0)], [0x6b4a2e, bx(.03, .5, .18, 0, -1.15, 0)]]); paddle.position.set(-.9, .8, .45); g.add(paddle); g.userData.paddle = paddle;
  return g;
}
function cartModel() {
  const g = meshOf([[0x2f6fb0, bx(1.1, .12, .7, 0, .45, 0)], [0x2f6fb0, bx(1.1, .35, .05, 0, .6, -.35)], [0x2f6fb0, bx(1.1, .35, .05, 0, .6, .35)], [0x222222, cy(.22, .22, .08, -.25, .22, -.4, 12, Math.PI / 2)],
    [0x222222, cy(.22, .22, .08, -.25, .22, .4, 12, Math.PI / 2)], [0x666666, bx(.7, .05, .05, -.85, .85, -.3, 0, -.5)], [0x666666, bx(.7, .05, .05, -.85, .85, .3, 0, -.5)]]);
  const load = meshOf([[0xeeeeea, bx(.5, .3, .32, .2, .67, -.17)], [0xeeeeea, bx(.5, .3, .32, .2, .67, .17)], [0xe5e2d6, bx(.5, .3, .32, -.32, .67, 0)], [0xeeeeea, bx(.5, .28, .32, 0, .95, 0)]]);
  g.add(load); g.userData.load = load; return g;
}
function hyacinthClump(scale = 1) {   // floating rosettes with a few lilac flower spikes
  const L = []; let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = r() * .55 * scale; L.push([i % 2 ? 0x4f8f3a : 0x3f7a30, sp(.32 * scale, Math.cos(a) * d, .08, Math.sin(a) * d, 1, .45, 1)]); }
  for (let i = 0; i < 3; i++) { const a = r() * 6.28, d = r() * .35 * scale; L.push([0xb79be0, cy(.05, .07, .3, Math.cos(a) * d, .32, Math.sin(a) * d, 6)]); }
  return meshOf(L);
}
// egret (นกยางโทนน้อย): slim white body, S-shaped neck, yellow bill, long black legs; wings in two parts (arm and hand) so the beat bends like a real wing
const EGRET_WHITE = 0xf7f7f4;
function egret() {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const body = meshOf([[EGRET_WHITE, sp(.2, 0, 0, 0, 2.1, .72, .78)], [EGRET_WHITE, cy(.035, .05, .26, .42, .08, 0, 8, 0, -1.1)], [EGRET_WHITE, cy(.03, .035, .22, .6, .1, 0, 8, 0, -1.9)],
    [EGRET_WHITE, sp(.055, .72, .1, 0, 1.3, .9, .9)], [0xe2b33a, cy(.004, .018, .2, .86, .09, 0, 6, 0, -Math.PI / 2)], [0x1b1b1b, sp(.012, .74, .12, .035)], [0x1b1b1b, sp(.012, .74, .12, -.035)],
    [EGRET_WHITE, bx(.22, .04, .16, -.44, .02, 0)], [0x1e1e1e, cy(.01, .01, .62, -.62, -.04, .04, 5, 0, Math.PI / 2 - .12)], [0x1e1e1e, cy(.01, .01, .62, -.62, -.04, -.04, 5, 0, Math.PI / 2 - .12)]]);
  g.add(body);
  const wing = sg => { const sh = new THREE.Group(), wr = new THREE.Group(); sh.position.set(.05, .06, .09 * sg);
    const inner = new THREE.Shape([new THREE.Vector2(.14, 0), new THREE.Vector2(.1, .46), new THREE.Vector2(-.2, .46), new THREE.Vector2(-.24, 0)]);
    const outer = new THREE.Shape([new THREE.Vector2(.1, 0), new THREE.Vector2(.02, .42), new THREE.Vector2(-.12, .5), new THREE.Vector2(-.2, .3), new THREE.Vector2(-.2, 0)]);
    const mk = shp => { const geo = new THREE.ShapeGeometry(shp); geo.rotateX(Math.PI / 2); if (sg < 0) geo.scale(1, 1, -1); return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({color: 0xf4f4f1, side: THREE.DoubleSide})); };
    sh.add(mk(inner)); wr.position.set(0, 0, .46 * sg); wr.add(mk(outer)); sh.add(wr); g.add(sh); return {sh, wr, sg}; };
  g.userData.w = [wing(1), wing(-1)];
  g.userData.flap = (t, ph) => {   // a few beats, then a glide with the wings held slightly up
    const cyc = (t * .32 + ph) % 1, glide = cyc > .62, a = glide ? .16 : Math.sin(t * 15 + ph * 6) * .62, lag = glide ? -.05 : Math.sin(t * 15 + ph * 6 - .9) * .45;
    for (const W of g.userData.w) { W.sh.rotation.x = -W.sg * a; W.wr.rotation.x = -W.sg * lag; }
    body.position.y = glide ? 0 : -Math.sin(t * 15 + ph * 6) * .03; };
  return g;
}
// an egret standing in a field or at the water's edge, now and then dipping its head to feed
function egretStanding() {
  const g = new THREE.Group();
  g.add(meshOf([[EGRET_WHITE, sp(.18, 0, .72, 0, 1.55, .78, .72)], [0x1e1e1e, cy(.011, .011, .5, .02, .25, .035, 5)], [0x1e1e1e, cy(.011, .011, .5, -.03, .25, -.035, 5)], [EGRET_WHITE, bx(.2, .05, .14, -.32, .7, 0, 0, .4)]]));
  const neck = new THREE.Group(); neck.position.set(.22, .8, 0);
  neck.add(meshOf([[EGRET_WHITE, cy(.03, .042, .26, .03, .12, 0, 8, 0, -.25)], [EGRET_WHITE, cy(.026, .03, .22, .13, .32, 0, 8, 0, .5)], [EGRET_WHITE, sp(.05, .1, .45, 0, 1.3, .9, .9)],
    [0xe2b33a, cy(.004, .017, .18, .24, .43, 0, 6, 0, -Math.PI / 2 - .15)], [0x1b1b1b, sp(.011, .12, .47, .032)], [0x1b1b1b, sp(.011, .12, .47, -.032)]]));
  g.add(neck); g.userData.neck = neck; return g;
}
function trainCar(loco) {
  const body = loco ? 0x2b4f9a : 0xece4cf, band = loco ? 0xf0c030 : 0x8a2f2f;
  return meshOf([[0x333333, bx(17.6, .5, 2.4, 0, .55, 0)], [body, bx(17.8, 2.7, 2.9, 0, 2.15, 0)], [band, bx(17.82, .35, 2.92, 0, 1.6, 0)], [0x2a3440, bx(15.5, .6, 2.94, 0, 2.6, 0)], [0x8a8f92, bx(17.6, .2, 2.7, 0, 3.6, 0)]]);
}
function motorbike(shirt) {
  return meshOf([[0x222222, cy(.3, .3, .1, .65, .3, 0, 10, Math.PI / 2)], [0x222222, cy(.3, .3, .1, -.65, .3, 0, 10, Math.PI / 2)], [0xb03030, bx(1.2, .35, .35, 0, .6, 0)],
    [shirt, bx(.32, .55, .36, -.15, 1.1, 0)], [0xd9a37a, sp(.12, -.12, 1.5, 0)], [0x1d1d1d, sp(.15, -.12, 1.55, 0, 1, .8, 1)]]);
}
function carModel(body, pickup) {
  const L = [[0x1d1d1d, cy(.33, .33, .2, 1.3, .33, -.85, 10, Math.PI / 2)], [0x1d1d1d, cy(.33, .33, .2, 1.3, .33, .85, 10, Math.PI / 2)], [0x1d1d1d, cy(.33, .33, .2, -1.3, .33, -.85, 10, Math.PI / 2)], [0x1d1d1d, cy(.33, .33, .2, -1.3, .33, .85, 10, Math.PI / 2)],
    [body, bx(4.3, .75, 1.78, 0, .72, 0)]];
  if (pickup) L.push([body, bx(1.9, .7, 1.7, .75, 1.42, 0)], [0x2a3440, bx(1.5, .5, 1.72, .75, 1.45, 0)], [body, bx(1.9, .3, .06, -1.15, 1.2, -.86)], [body, bx(1.9, .3, .06, -1.15, 1.2, .86)]);
  else L.push([body, bx(2.4, .62, 1.66, -.2, 1.38, 0)], [0x2a3440, bx(2.0, .46, 1.68, -.2, 1.4, 0)]);
  return meshOf(L);
}
function vanModel() {
  const L = [[0x1d1d1d, cy(.33, .33, .2, 1.5, .33, -.88, 10, Math.PI / 2)], [0x1d1d1d, cy(.33, .33, .2, 1.5, .33, .88, 10, Math.PI / 2)], [0x1d1d1d, cy(.33, .33, .2, -1.5, .33, -.88, 10, Math.PI / 2)], [0x1d1d1d, cy(.33, .33, .2, -1.5, .33, .88, 10, Math.PI / 2)],
    [0xf2f2f2, bx(4.9, 1.55, 1.85, 0, 1.25, 0)], [0x2a3440, bx(3.6, .5, 1.87, -.3, 1.62, 0)], [0x2a3440, bx(.05, .6, 1.6, 2.46, 1.55, 0)], [0x2f8a6d, bx(4.92, .14, 1.87, 0, .95, 0)]];
  return meshOf(L);
}
function songthaewModel() {   // pickup with a roofed passenger bed and two benches
  const L = [[0x1d1d1d, cy(.33, .33, .2, 1.4, .33, -.85, 10, Math.PI / 2)], [0x1d1d1d, cy(.33, .33, .2, 1.4, .33, .85, 10, Math.PI / 2)], [0x1d1d1d, cy(.33, .33, .2, -1.4, .33, -.85, 10, Math.PI / 2)], [0x1d1d1d, cy(.33, .33, .2, -1.4, .33, .85, 10, Math.PI / 2)],
    [0xb8322a, bx(4.8, .7, 1.8, 0, .75, 0)], [0xb8322a, bx(1.5, .7, 1.7, 1.5, 1.45, 0)], [0x2a3440, bx(1.2, .5, 1.72, 1.55, 1.5, 0)],
    [0x8a8f92, bx(2.9, .08, 1.9, -.85, 2.25, 0)], [0x6a6e70, bx(.06, 1.1, .06, -2.25, 1.7, -.9)], [0x6a6e70, bx(.06, 1.1, .06, -2.25, 1.7, .9)], [0x6a6e70, bx(.06, 1.1, .06, .55, 1.7, -.9)], [0x6a6e70, bx(.06, 1.1, .06, .55, 1.7, .9)],
    [0x7a5a3a, bx(2.6, .1, .35, -.85, 1.3, -.7)], [0x7a5a3a, bx(2.6, .1, .35, -.85, 1.3, .7)]];
  return meshOf(L);
}
function wakeMesh() {   // V-shaped foam lines behind the boat, fading towards the tail, and a faint trail in the middle
  const pos = [], col = [], y = .03;
  const arm = sgn => { const L = 10, s0 = .25, s1 = 3.4, w0 = .18, w1 = .7; const p = [[0, s0 * sgn], [-L, s1 * sgn]], q = [[0, (s0 + w0) * sgn], [-L, (s1 + w1) * sgn]];
    pos.push(p[0][0], y, p[0][1], p[1][0], y, p[1][1], q[1][0], y, q[1][1], p[0][0], y, p[0][1], q[1][0], y, q[1][1], q[0][0], y, q[0][1]);
    for (const al of [.6, 0, 0, .6, 0, .5]) col.push(1, 1, 1, al); };
  arm(1); arm(-1);
  pos.push(0, y, -.5, -7, y, -1.1, -7, y, 1.1, 0, y, -.5, -7, y, 1.1, 0, y, .5); for (const al of [.28, 0, 0, .28, 0, .28]) col.push(.93, .97, .96, al);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide})); m.frustumCulled = false; return m;
}

// high quality: soft rings that spread out on the water around a boat and fade (presentation only); L and W are the hull's length and beam in metres
function ripplesFor(L, W, y = -.03) { const g = new THREE.Group(), geo = new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2);
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: 0xeef8f4, transparent: true, opacity: 0, depthWrite: false})); m.position.y = y; m.renderOrder = 2; g.add(m); }
  g.userData.tick = (t, k = 1) => g.children.forEach((m, i) => { const p = (t * .32 + i / 3) % 1; m.scale.set(L / 2 + .4 + p * 4.5, 1, W / 2 + .4 + p * 4.5); m.material.opacity = .3 * k * Math.sin(Math.PI * Math.min(1, p * 1.4)) * (1 - p); });
  return g; }

/* ---------- people: instanced parts (legs, body, head, hat, phone, load) ---------- */
function makePeople(n) {
  const mat = c => new THREE.MeshLambertMaterial({color: c});
  const parts = {
    leg: new THREE.InstancedMesh(new THREE.BoxGeometry(.13, .78, .14).translate(0, -.39, 0), mat(0x2f3540), n * 2),
    body: new THREE.InstancedMesh(new THREE.BoxGeometry(.24, .62, .38).translate(0, .31, 0), mat(0xffffff), n),
    head: new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 8, 6), mat(0xd9a37a), n),
    hat: new THREE.InstancedMesh(new THREE.ConeGeometry(.3, .16, 12), mat(0xd8c48c), n),
    phone: new THREE.InstancedMesh(new THREE.BoxGeometry(.03, .16, .09), mat(0x1d1d1d), n),
    load: new THREE.InstancedMesh(new THREE.BoxGeometry(.55, .3, .45), mat(0xffffff), n),
  };
  for (const m of Object.values(parts)) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
  const group = new THREE.Group(); Object.values(parts).forEach(m => group.add(m));
  const M = new THREE.Matrix4(), B = new THREE.Matrix4(), Q = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0), C = new THREE.Color();
  const set = (i, o) => {   // o: {x, y, h, ang, walk (phase or null), pose: 'stand'|'photo'|'bend'|'carry', hat, load: colour|null, hidden}
    if (o.hidden) { for (const k of ['body', 'head', 'hat', 'phone', 'load']) parts[k].setMatrixAt(i, zero); parts.leg.setMatrixAt(2 * i, zero); parts.leg.setMatrixAt(2 * i + 1, zero); return; }
    const bob = o.walk != null ? Math.abs(Math.sin(o.walk)) * .04 : 0;
    B.makeTranslation(o.x, (o.h || 0) + bob, -o.y).multiply(Q.makeRotationY(o.ang || 0));
    const sw = o.walk != null ? Math.sin(o.walk) * .5 : 0;
    for (const s of [0, 1]) { M.copy(B).multiply(Q.makeTranslation(0, .8, s ? .1 : -.1)).multiply(Q.makeRotationZ(s ? sw : -sw)); parts.leg.setMatrixAt(2 * i + s, M); }
    const bend = o.pose === 'bend' ? -.9 : 0;
    M.copy(B).multiply(Q.makeTranslation(0, .8, 0)).multiply(Q.makeRotationZ(bend)); parts.body.setMatrixAt(i, M);
    const hp = new THREE.Vector3(0, .8 + .62 + .14, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), bend); M.copy(B).multiply(Q.makeTranslation(hp.x, hp.y, hp.z)); parts.head.setMatrixAt(i, M);
    if (o.hat) { M.copy(B).multiply(Q.makeTranslation(hp.x, hp.y + .13, hp.z)); parts.hat.setMatrixAt(i, M); } else parts.hat.setMatrixAt(i, zero);
    if (o.pose === 'photo') { M.copy(B).multiply(Q.makeTranslation(.28, 1.5, 0)); parts.phone.setMatrixAt(i, M); } else parts.phone.setMatrixAt(i, zero);
    if (o.load != null) { const lp = o.pose === 'bend' ? new THREE.Vector3(.55, .25, 0) : new THREE.Vector3(.05, 1.75, 0); M.copy(B).multiply(Q.makeTranslation(lp.x, lp.y, lp.z)); parts.load.setMatrixAt(i, M); parts.load.setColorAt(i, C.set(o.load)); }
    else parts.load.setMatrixAt(i, zero);
  };
  const colour = (i, shirt) => parts.body.setColorAt(i, C.set(shirt));
  const flush = () => { for (const m of Object.values(parts)) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
  return {group, set, colour, flush};
}

// rowing-boat loops in the lotus field: centre, radii, period, colours (the lotus planting leaves these channels clear)
export const ROWING = [[[-300, 425], 30, 17, 180, 0xe85d4a, 0x3d7fc4], [[-262, 478], 20, 12, 90, 0xf2c14e, 0x5fb36a]];
export function createLife({data, harvester, mobile = false, season = null, bridges = [], waterY = 0, high = false}) {
  const WY = waterY;   // canal surface (below the bank in the 3D view)
  // detailed figures on computers, the light ones on phones
  const hi = !mobile, mkBoat = hi ? tourBoatHi : tourBoat, mkVendor = hi ? vendorBoatHi : vendorBoat, mkPeople = hi ? makePeopleHi : makePeople;
  const mkCar = (c, pickup) => withShadow(hi ? carHi(c, pickup ? 'pickup' : 'sedan') : carModel(c, pickup), 5.3, 2.4), mkVan = () => withShadow(hi ? carHi(0xf2f2f2, 'van') : vanModel(), 5.4, 2.5);
  const mkSong = () => withShadow(hi ? songthaewHi() : songthaewModel(), 5.6, 2.4), mkBike = c => withShadow(hi ? motorbikeHi(c) : motorbike(c), 2.1, .8);
  const mkClump = (sc, j) => hi ? hyacinthClumpHi(sc, j) : hyacinthClump(sc);
  const group = new THREE.Group(); group.name = 'life';
  const main = data.main, H = data.hyacinth, mk = data.market;
  const mainX = (x0, x1) => { const pts = main.filter(q => (x0 < x1 ? q[0] >= x0 && q[0] <= x1 : q[0] <= x0 && q[0] >= x1)); return x0 < x1 ? pts : pts.slice().reverse(); };
  let rs = 12345; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;

  /* tour boat */
  // two tour boats, half a loop apart: the next one sets off from the east end as the previous one leaves the lotus landing,
  // so only one boat is ever in the narrow side canal (they can pass each other on Khlong Maha Sawat)
  const boats = [0, LOOP / 2].map(off => { const b = withShadow(mkBoat(), 11.8, 3.0, -.03), w = wakeMesh(); b.rotation.order = 'YZX'; w.position.x = -5.6; b.add(w); group.add(b); const r = high ? ripplesFor(11.8, 3.0, -.02) : null; if (r) b.add(r); return {b, w, off, r}; });
  const side = data.side;
  const R1 = new Path(chain(mainX(600, 30), [[16, -35], [4, -32.2], mk.stop]));
  const R2 = new Path(chain([mk.stop, [-16, -34.5]], mainX(-25, -270), side));
  const R3 = new Path(chain(side.slice().reverse(), mainX(-270, 600)));
  const TB = [[0, 30, R1, easeOut], [30, 40, null, R1], [40, 76, R2, ease], [76, 90, null, R2], [90, 150, R3, easeIn]];
  /* vendor boats near the market */
  const vendors = [[-32, -33.0, 9, 0], [40, -33.5, 8, 45]].map(([x, y, a, ph], i) => { const v = withShadow(mkVendor(i ? [0xf2c14e, 0xe85d4a, 0x5fb36a] : [0xf08a3c, 0xd94f7a, 0xf2c14e]), 5.2, 1.6, -.03); v.rotation.order = 'YZX'; group.add(v); const r = high ? ripplesFor(5.2, 1.6, .01) : null; if (r) v.add(r); return {v, x, y, a, ph, r}; });

  /* hyacinth: a steady stream of small clumps drifts in from the west end of the canal and gathers beside the telemetry station;
     the harvester goes out every 90 s (twice a loop), collects whatever has gathered and lands it on the bank */
  const CYC = 90, SW0 = 42, SW1 = 56, DRIFT = 85, home = H.home, hd0 = Math.PI - .088;
  const HV = [   // [τ0, τ1, path, reverse?] within each 90-s cycle
    [35, 42, new Path([home, [36, -31.6], [34.5, -35], [42, -37.5], [60, -34.5], [74, -30.5], [78, -28.5]]), false],
    [SW0, SW1, new Path([[78, -28.5], [79, -24.5], [86, -24], [92, -24.5], [95, -27.5], [90, -30], [89, -26.5], [83, -27], [82, -30]]), false],
    [56, 60, new Path([[82, -30], [85, -30.6], [87.5, -29], [87, -24.6]]), false],
    [64, 66, new Path([[87, -24.6], [87.4, -28.5]]), true],
    [66, 75, new Path([[87.4, -28.5], [80, -31.6], [60, -33], [48, -31.2], home]), false]];
  const harvAt = t => { const c = ((t % CYC) + CYC) % CYC;
    for (const [a, b, pth, rev] of HV) if (c >= a && c <= b) { const [x, y, ang] = pth.at(pth.len * ease(span(c, a, b))); return [x, y, rev ? ang + Math.PI : ang, true]; }
    if (c > 60 && c < 64) return [...H.landing, Math.PI / 2, false];
    return [home[0], home[1], hd0, false]; };
  // when (within a sweep) the rake passes each gathering spot
  const passAt = H.targets.map(() => SW1 - .5);
  for (let c = SW0; c <= SW1; c += .1) { const [x, y, a] = harvAt(c), bx_ = x + Math.cos(a) * 4.3, by_ = y + Math.sin(a) * 4.3;
    H.targets.forEach((tg, k) => { if (passAt[k] === SW1 - .5 && Math.hypot(bx_ - tg[0], by_ - tg[1]) < 2.8) passAt[k] = c; }); }
  const NCL = mobile ? 8 : 16;
  const clumps = Array.from({length: NCL}, (_, j) => { const m = mkClump(.85 + (j % 3) * .2, j + 1); group.add(m); const k = j % H.targets.length, tg = H.targets[k];
    const spawn = j * LOOP / NCL, arr = spawn + DRIFT; let tc = SW0 + passAt[k]; tc = passAt[k]; let n = Math.ceil((arr - tc) / CYC); tc = passAt[k] + n * CYC;
    const x0 = -690 + (j % 5) * 6, pth = new Path(chain(mainX(x0, tg[0] - 8).map(q => [q[0], q[1] + ((j % 3) - 1) * 4]), [tg]));
    return {m, pth, spawn, life: tc - spawn, spin: rnd() * 6}; });
  const hwake = wakeMesh(); hwake.scale.set(.6, 1, .6); group.add(hwake);
  const hrip = high && harvester ? ripplesFor(7, 2.6, .03) : null; if (hrip) harvester.add(hrip);
  if (harvester) harvester.userData.bob = {roll: .012, pitch: .008, heave: .0};
  const heap = mkClump(1.8, 99); heap.scale.set(1, 1.6, 1); heap.position.copy(P(H.heap[0], H.heap[1], 0)); group.add(heap);
  // drying yard: 12 mats of hyacinth that turn from green to brown
  const yq = H.yard, yAt = (u, v) => [yq[0][0] + (yq[1][0] - yq[0][0]) * u + (yq[3][0] - yq[0][0]) * v, yq[0][1] + (yq[1][1] - yq[0][1]) * u + (yq[3][1] - yq[0][1]) * v];
  const yAng = Math.atan2(yq[1][1] - yq[0][1], yq[1][0] - yq[0][0]);
  const matGeo = (() => { const g = new THREE.PlaneGeometry(1.3, 1.3, 10, 10).rotateX(-Math.PI / 2), p = g.attributes.position;   // a spread-out layer of chopped hyacinth, lumpy and thin at the edges
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = Math.max(0, 1 - Math.max(Math.abs(x), Math.abs(z)) / .65); p.setY(i, (.05 + .06 * Math.abs(Math.sin(x * 23.1 + z * 7.3) * Math.cos(z * 19.7 - x * 5.1))) * Math.min(1, e * 4)); }
    g.computeVertexNormals(); return g; })();
  const mats = new THREE.InstancedMesh(matGeo, new THREE.MeshLambertMaterial({color: 0xffffff}), 12); mats.frustumCulled = false; group.add(mats);
  const matPos = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) matPos.push(yAt(.14 + i * .24, .2 + j * .3));
  // sacks at the first stall of the market
  const sacks = meshOf([[0xeeeeea, bx(.5, .3, .35, 0, .15, -.2)], [0xeeeeea, bx(.5, .3, .35, 0, .15, .2)], [0xe5e2d6, bx(.5, .3, .35, .55, .15, 0)], [0xeeeeea, bx(.5, .3, .35, 0, .45, 0)], [0xe5e2d6, bx(.5, .3, .35, -.55, .15, 0)], [0xeeeeea, bx(.5, .28, .35, .55, .45, 0)]]);
  sacks.position.copy(P(mk.stall[0], mk.stall[1], .1)); group.add(sacks);
  const cart = cartModel(); group.add(cart);

  /* people */
  const nTour = mobile ? 12 : high ? 84 : 52, nWork = 4, nShut = 8, nBus = mobile ? 6 : 14, N = nWork + nShut + nBus + nTour, B0 = nWork + nShut, T0 = B0 + nBus;
  const people = mkPeople(N); group.add(people.group);
  const shirts = [0xe85d4a, 0x3d7fc4, 0xf2c14e, 0x5fb36a, 0xffffff, 0xb36ad1, 0xf08a3c, 0x2a9d8f, 0xd94f7a, 0x7bc4e8, 0x9fd36b, 0x444b55];
  for (let i = 0; i < nWork; i++) people.colour(i, [0x4a6a3a, 0x6b5a3a, 0x2f5f8a, 0x7a4a3a][i], i + 300);
  const toYard = new Path([H.heap, [84.5, -13.8], [70, -12.4], [55, -11], [47, -7], [43, 0], yAt(.5, .5)]);
  const shedToHeap = new Path([H.shedDoor, [46, 2], [47, -7], [55, -11], [70, -12.4], [84.5, -13.8], H.heap]);
  const yardToShed = new Path([yAt(.5, .5), [46, 8.6], H.shedDoor]);
  const toStall = new Path([H.shedDoor, [46.5, 2], [45.5, -6], [30, -6.8], [10, -5.4], [-4, -4.8], [-10, -5.4], [mk.stall[0] + .9, mk.stall[1] + .5]]);
  const walkOn = (pth, t, a, b, rev) => { const u = span(t, a, b), [x, y, ang] = (rev ? pth.rev() : pth).at((rev ? pth.len : pth.len) * u); return {x, y, ang, walk: t * 7.5}; };
  const yxy = (u, v) => { const q = yAt(u, v); return {x: q[0], y: q[1]}; };
  const cyc = (sched, off = 0) => sched.map(([a, b, f]) => [a, b, f, off]);   // marks a schedule as running on the 90-s cycle
  const carrier = (pick, hx, spreadAt, sp) => [   // pick: τ when the heap is reached for loading
    [pick, pick + 2, () => ({x: H.heap[0] + hx, y: H.heap[1] + .6, ang: -1.3, pose: 'bend', load: 0x4f8f3a})],
    [pick + 2, pick + 36, t => ({...walkOn(toYard, t, pick + 2, pick + 36), load: 0x4f8f3a})],
    [pick + 36, pick + 42, () => ({...yxy(sp, .45), ang: yAng, pose: 'bend'})],
    [pick + 42, pick + 76, t => ({...walkOn(toYard, t, pick + 42, pick + 76, true)})],
    [pick + 76, pick + 90, () => ({x: H.heap[0] + hx, y: H.heap[1] + 1.2, ang: -1.4, pose: 'stand'})]];
  const W = [
    cyc(carrier(64, -.8, 0, .3)), cyc(carrier(68, .9, 0, .72)),
    [[0, 8, () => ({x: H.shedDoor[0] - .6, y: H.shedDoor[1] - 1, ang: -1.6, pose: 'stand', hat: 1})], [8, 60, t => ({...walkOn(toStall, t, 8, 60), hat: 1, cart: 1})],
     [60, 66, () => ({x: mk.stall[0] + 1.6, y: mk.stall[1] + .8, ang: Math.PI + .5, pose: 'bend', hat: 1, cart: 0})], [66, 118, t => ({...walkOn(toStall, t, 66, 118, true), hat: 1, cart: 0})],
     [118, 180, () => ({x: H.shedDoor[0] - .6, y: H.shedDoor[1] - 1, ang: -1.6, pose: 'stand', hat: 1})]],
    cyc([[0, 60, () => ({...yxy(.95, 1.05), ang: -1.8, pose: 'stand', hat: 1})], [60, 64, () => ({...yxy(.5, .5), ang: yAng, pose: 'bend', hat: 1, load: 0x8a6a3a})],
     [64, 72, t => ({...walkOn(yardToShed, t, 64, 72), hat: 1, load: 0x8a6a3a})], [72, 76, () => ({hidden: true})], [76, 84, t => ({...walkOn(yardToShed, t, 76, 84, true), hat: 1})],
     [84, 90, () => ({...yxy(.95, 1.05), ang: -1.8, pose: 'stand', hat: 1})]])];
  // visitors wander back and forth on their paths and stop to look or take photos
  const zones = [
    {h: 0, paths: [[[-90, -5.6], [-62, -6.6], [-42, -7.4]], [[-40, -3.0], [-10, -5.4], [10, -7.0], [30, -8.6], [50, -10.1]], [[-36, -2.6], [-12, -4.6], [8, -6.2]]], share: .53, photo: .3},   // the open plaza and the road in front of the stalls (the stalls themselves are under their roofs)
    {h: 1.0, paths: data.lotusBw.slice(0, 2).map(l => l.map(q => [q[0], q[1]])), share: .25, photo: .65},
    {h: 0, paths: [data.wanna], share: .14, photo: .55},
    {h: 4.78, paths: [(() => { const n = data.viewBridge.n, s_ = data.viewBridge.s, c = [(n[0] + s_[0]) / 2, (n[1] + s_[1]) / 2], L = Math.hypot(n[0] - s_[0], n[1] - s_[1]), u = [(n[0] - s_[0]) / L, (n[1] - s_[1]) / L];
      return [[c[0] - u[0] * 10, c[1] - u[1] * 10], [c[0] + u[0] * 10, c[1] + u[1] * 10]]; })()], share: .08, photo: .8, side: .9}];   // the deck of the viewing (suspension) bridge
  const tour = []; let zi = 0;
  for (let i = 0; i < nTour; i++) { let acc = 0, z = zones[0]; const u = (i + .5) / nTour; for (const q of zones) { acc += q.share; if (u <= acc) { z = q; break; } }
    const pth = new Path(z.paths[i % z.paths.length]); const s = rnd() * pth.len;
    tour.push({z, pth, s, tgt: rnd() * pth.len, sp: .7 + rnd() * .5, wait: rnd() * 4, pose: 'stand', hat: rnd() < .25, phase: rnd() * 6, off: (rnd() - .5) * (z.side || 1.0)});
    people.colour(T0 + i, shirts[Math.floor(rnd() * shirts.length)], i + 5); zi++; }
  for (let i = 0; i < nShut + nBus; i++) people.colour(nWork + i, shirts[(i * 5 + 3) % shirts.length], i + 77);

  /* extras */
  const birds = Array.from({length: mobile ? 3 : 6}, (_, i) => { const b = egret(); group.add(b); return {b, r: 22 + i * 6, ph: i * 1.1, h: 9 + (i % 3) * 2.2, c: [-282 + (i % 2) * 18, 392 - (i % 3) * 10], sp: .16 + (i % 3) * .03}; });
  const stand = [];
  { const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    let sd = 99; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const drop = (poly, n, h) => { if (!poly) return; const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]); for (let k = 0, m = 0; k < 300 && m < n; k++) { const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs)), y = Math.min(...ys) + rnd() * (Math.max(...ys) - Math.min(...ys));
      if (!inPoly(x, y, poly)) continue; const b = egretStanding(); b.scale.setScalar(.9 + rnd() * .2); group.add(b); stand.push({b, x, y, h, rot: rnd() * 6.28, ph: rnd() * 10}); m++; } };
    drop(data.wannaRice, mobile ? 1 : 3, .05); (data.lotusFields || []).forEach(F => drop(F, mobile ? 1 : 3, .35)); }
  const busM = withShadow(hi ? busHi() : (() => { const g = carModel(0xf4f4f2, false); g.scale.set(2.7, 1.7, 1.4); return g; })(), 13.2, 3.2); group.add(busM);
  const busP = new Path(data.bus);
  const rail = new Path(data.rail), cars = [trainCar(true), trainCar(false), trainCar(false), trainCar(false), trainCar(false)]; cars.forEach(c => group.add(c));
  const hw = new Path(data.hw), carCols = [0xd9d9d9, 0x2a2a2a, 0xb03030, 0x2f5f9a, 0xf2f2f2, 0x6d6d6d, 0x8a6a3a, 0x1f6f5a];
  const autos = Array.from({length: mobile ? 3 : high ? 16 : 10}, (_, i) => { const c = mkCar(carCols[i % carCols.length], i % 4 === 3); group.add(c); return {c, ph: rnd(), dir: i % 2 ? -1 : 1}; });
  const road = new Path(data.road), roadHW = data.roadHW || [], laneAt = s => { let i = 0; while (i < road.c.length - 1 && road.c[i + 1] < s) i++; return roadHW[i] ?? 2.5; };
  const roadCars = Array.from({length: mobile ? 1 : high ? 5 : 3}, (_, i) => { const c = mkCar(carCols[(i * 3 + 1) % carCols.length], i === 2); group.add(c); return {c, ph: 30 + i * 55}; });
  // cars on the other village roads: each goes up and down its road, timed so the 3-minute loop closes
  const traffic = []; (data.traffic || []).slice(0, mobile ? 3 : 29).forEach((pts, i) => { const pth = new Path(pts), want = 2 * pth.len / 7;
    const per = [180, 90, 60, 45].reduce((a, b) => Math.abs(b - want) < Math.abs(a - want) ? b : a), n = !mobile && pth.len > 380 ? 2 : 1;
    for (let k = 0; k < n; k++) { const c = mkCar(carCols[(i * 5 + 2 + k * 3) % carCols.length], (i + k) % 3 === 1); group.add(c); traffic.push({c, pth, per, ph: rnd() * per + k * per / 2}); } });
  // visitor shuttles: a van to Lung Jaem's lotus farm and a songthaew to Khun Wanna's farm drop visitors off and pick them up again
  const shuttles = [['lotus', 0, mkVan()], ['wanna', LOOP / 2, mkSong()]].map(([k, off, m], j) => { group.add(m); const S = data.shuttle[k];
    return {m, off, pth: new Path(S.road), park: S.park, gate: S.gate, j}; });
  const bikes = (mobile ? [0, 60, 120] : [0, 36, 72, 108, 144]).map((ph, i) => { const b = mkBike(shirts[(i * 5 + 2) % shirts.length]); group.add(b); return {b, ph}; });
  const wheels = [[-52, -12.4], [-48.2, -12.2], [-44.4, -12.0], [-50.2, -15.3], [-46.4, -15.1]].map(([x, y]) => {
    const w = meshOf(Array.from({length: 6}, (_, k) => [0xc9ccca, bx(.7, .55, .04, 0, .3, 0).rotateX(k * Math.PI / 3)]));
    w.position.copy(P(x + 1.6, y, WY + .35)); group.add(w); return w; });
  const tl = data.tele, led = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({color: 0x30ff60})); led.position.copy(P(tl[0] - .15, tl[1] - .08, 1.72)); group.add(led);

  let NOW = 0;
  const spin = (obj, x, y) => { const W = obj.userData.wheels; if (!W) return; const lp = obj.userData.lastXY; obj.userData.lastXY = [x, y]; if (!lp) return; const d = Math.hypot(x - lp[0], y - lp[1]); if (d > 8) return;
    for (const w of W) w.rotation.z -= d / w.userData.wheelR; };
  const place = (obj, x, y, ang, h = 0) => { obj.position.set(x, h, -y); obj.rotation.set(0, ang, 0); spin(obj, x, y);
    const bo = obj.userData.bob; if (bo) { const ph = obj.id * .7; obj.rotation.order = 'YXZ'; obj.rotation.x = Math.sin(NOW * 1.3 + ph) * bo.roll; obj.rotation.z = Math.sin(NOW * .9 + ph * 1.7) * bo.pitch; obj.position.y += Math.sin(NOW * 1.1 + ph) * bo.heave; } };
  // humped road bridges over the boat canal (same profile as models.js): road vehicles ride over the deck and tilt with it
  const humps = (bridges || []).filter(rb => rb.arch && rb.rails.length === 2).map(rb => { let [[a0, b0], [a1, b1]] = rb.rails; if (Math.hypot(a0[0] - a1[0], a0[1] - a1[1]) < Math.hypot(a0[0] - b1[0], a0[1] - b1[1])) [a1, b1] = [b1, a1];
    const A = [(a0[0] + b1[0]) / 2, (a0[1] + b1[1]) / 2], B = [(b0[0] + a1[0]) / 2, (b0[1] + a1[1]) / 2], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const W = (Math.hypot(a0[0] - b1[0], a0[1] - b1[1]) + Math.hypot(b0[0] - a1[0], b0[1] - a1[1])) / 2, ux = [(B[0] - A[0]) / L, (B[1] - A[1]) / L]; return {A, L, W, ux, H: rb.arch}; });
  const deckH = (x, y) => { for (const b of humps) { const dx = x - b.A[0], dy = y - b.A[1], s = dx * b.ux[0] + dy * b.ux[1], v = -dx * b.ux[1] + dy * b.ux[0];
      if (Math.abs(v) < b.W / 2 + 1.2 && s > -HUMP_RAMP && s < b.L + HUMP_RAMP) return humpH(s, b.L, b.H) + .1; } return 0; };
  const placeV = (obj, x, y, ang) => { const h = deckH(x, y); obj.position.set(x, h, -y); spin(obj, x, y);
    if (!h && !deckH(x + Math.cos(ang) * 2, y + Math.sin(ang) * 2) && !deckH(x - Math.cos(ang) * 2, y - Math.sin(ang) * 2)) { obj.rotation.set(0, ang, 0); return; }
    const d = 1.2, hf = deckH(x + Math.cos(ang) * d, y + Math.sin(ang) * d), hb = deckH(x - Math.cos(ang) * d, y - Math.sin(ang) * d); obj.rotation.set(0, ang, Math.atan2(hf - hb, 2 * d)); };

  // two rowing boats with visitors among the lotus (loops that close in 180 and 90 s)
  const rowers = ROWING.map(([c, rx, ry, per, c1, c2]) => {
    const b = hi ? paddleBoatHi(c1, c2) : vendorBoat([c1, c2]); group.add(b); return {b, c, rx, ry, per}; });

  /* rain: streaks around the view when the live station reports rain in the last 24 h (umbrellas come out at the same time) */
  let raining = false; const nRain = mobile ? 900 : 3200, RB = 160, RH = 45;
  const rpos = new Float32Array(nRain * 6), rseed = [];
  for (let i = 0; i < nRain; i++) { const x = (rnd() - .5) * 2 * RB, z = (rnd() - .5) * 2 * RB, y = rnd() * RH; rseed.push([x, y, z]); }
  const rgeo = new THREE.BufferGeometry(); rgeo.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
  const rain = new THREE.LineSegments(rgeo, new THREE.LineBasicMaterial({color: 0xe3ebf0, transparent: true, opacity: .8, depthWrite: false})); rain.frustumCulled = false; rain.visible = false; group.add(rain);
  let rainCenter = [0, 0];
  const umbCols = [0x2f6fb0, 0xd23c3c, 0xf2c14e, 0x2a9d8f, 0x6d4c9e, 0x222222, 0xe8833a];
  function update(t, dt = 0) { NOW = t;
    t = ((t % LOOP) + LOOP) % LOOP;
    // tour boat
    for (const B of boats) { const tb = ((t - B.off) % LOOP + LOOP) % LOOP;
      let st = null; for (const s of TB) if (tb >= s[0] && tb < s[1]) { st = s; break; }
      if (!st) { B.b.visible = false; continue; }
      B.b.visible = true; let x, y, a, moving = false;
      if (st[2]) { const u = st[3](span(tb, st[0], st[1])); [x, y, a] = st[2].at(st[2].len * u); moving = true; }
      else [x, y, a] = st[3].at(st[3].len);
      place(B.b, x, y, a, WY + .05 + Math.sin(t * 1.7 + B.off) * .025); B.b.rotation.set(Math.sin(t * 1.3 + B.off) * .02, a, (moving ? .028 : 0) + Math.sin(t * 1.1 + B.off) * .01);   // bob, roll, bow up when under way
      B.w.visible = moving; if (B.r) B.r.userData.tick(t + B.off, moving ? .7 : 1); if (B.b.userData.spray) { B.b.userData.spray.visible = moving; B.b.userData.spray.scale.set(1, .85 + Math.sin(t * 9) * .15, .85 + Math.cos(t * 11) * .15); } }
    vendors.forEach(v => { const w = 2 * Math.PI / 90, u = Math.sin(w * t + v.ph), du = Math.cos(w * t + v.ph); place(v.v, v.x + v.a * u, v.y, du >= 0 ? 0 : Math.PI, WY + .02 + Math.sin(t * 1.5 + v.ph) * .02); v.v.rotation.x = Math.sin(t * 1.2 + v.ph) * .03;
      v.v.userData.paddle.rotation.z = Math.sin(t * 2.4 + v.ph) * .5; if (v.r) v.r.userData.tick(t + v.ph, .8); });
    // hyacinth clumps
    for (const c of clumps) { const ph = ((t - c.spawn) % LOOP + LOOP) % LOOP; if (ph >= c.life) { c.m.visible = false; continue; } c.m.visible = true;
      const [x, y] = c.pth.at(c.pth.len * clamp01(ph / DRIFT)); place(c.m, x, y, c.spin + t * .05, WY + Math.sin(t * 1.3 + c.spin) * .03); }
    // harvester
    if (harvester) { const [x, y, a, mv] = harvAt(t); place(harvester, x, y, a, WY + Math.sin(t * 1.4) * .02); if (hrip) hrip.userData.tick(t * .8); hwake.visible = mv; if (mv) place(hwake, x - Math.cos(a) * 3.5, y - Math.sin(a) * 3.5, a, WY);
      // the rake basket goes down into the water for the sweep and fills up; it is raised to travel and tipped up to unload at the landing
      const c = ((t % CYC) + CYC) % CYC, ud = harvester.userData;
      if (ud.arm) { const lift = c < 40 || c >= 75 ? .3 : c < 42 ? .3 * (1 - span(c, 40, 42)) : c < 56 ? 0 : c < 58 ? .35 * span(c, 56, 58) : c < 60 ? .35 : c < 61 ? .35 + .3 * span(c, 60, 61) : c < 63.5 ? .65 : c < 64.5 ? .65 - .35 * span(c, 63.5, 64.5) : .3;
        ud.arm.rotation.z = lift + (c >= 42 && c < 56 ? Math.sin(t * 2.2) * .015 : 0);
        const load = c < 42 ? 0 : c < 56 ? span(c, 42, 56) : c < 61.5 ? 1 : c < 63.5 ? 1 - span(c, 61.5, 63.5) : 0; ud.load.visible = load > .02; ud.load.scale.set(.35 + .65 * load, .15 + .85 * load, .45 + .55 * load); } }
    // heap on the bank, drying mats, sacks at the market
    const cy_ = ((t % CYC) + CYC) % CYC;
    const hp = cy_ < 60 ? 0 : cy_ < 64 ? span(cy_, 60, 64) : cy_ < 66 ? 1 - .4 * span(cy_, 64, 66) : cy_ < 68 ? .6 : cy_ < 70 ? .6 - .4 * span(cy_, 68, 70) : .2 * (1 - span(cy_, 70, 76));
    heap.visible = hp > .01; heap.scale.set(.4 + .6 * hp, (.4 + .6 * hp) * 1.6, .4 + .6 * hp);
    const M = new THREE.Matrix4(), C = new THREE.Color(), dry = span(cy_, 20, 58), gone = 1 - span(cy_, 61, 65);
    matPos.forEach((q, k) => { const on = cy_ >= 66 ? 0 : (k < 6 ? span(cy_, 10 + k, 10.5 + k) : span(cy_, 14 + (k - 6), 14.5 + (k - 6))); const sc = on * gone;
      M.compose(P(q[0], q[1], .05), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yAng), new THREE.Vector3(sc, sc, sc)); mats.setMatrixAt(k, M);
      mats.setColorAt(k, C.set(0x4f8f3a).lerp(new THREE.Color(0x9a7a4a), dry)); });
    mats.instanceMatrix.needsUpdate = true; if (mats.instanceColor) mats.instanceColor.needsUpdate = true;
    const nS = t < 64 ? 0 : t < 100 ? 6 : t < 130 ? 5 : t < 160 ? 4 : t < 179 ? 3 : 0; sacks.visible = nS > 0;
    sacks.children.forEach(m => m.visible = true); sacks.scale.setScalar(nS ? .55 + nS * .075 : 0);
    // workers
    let cartPose = null;
    W.forEach((sched, i) => { let o = {hidden: true};
      for (const [a, b, fn, off] of sched) { const tt = off == null ? t : ((t % CYC) + CYC) % CYC; for (const w of [tt, tt + CYC]) if (w >= a && w < b) { o = fn(w); break; } if (!o.hidden) break; }
      if (o.walk == null && !o.hidden) o.walk = null; people.set(i, o); if (o.cart != null) cartPose = o; });
    if (cartPose) { cart.visible = true; place(cart, cartPose.x + Math.cos(cartPose.ang) * 1.1, cartPose.y + Math.sin(cartPose.ang) * 1.1, cartPose.ang); cart.userData.load.visible = !!cartPose.cart; }
    else if (t >= 60 && t < 66) { cart.visible = true; place(cart, mk.stall[0] + 3.0, mk.stall[1] + 1.4, Math.PI); cart.userData.load.visible = false; }
    else { cart.visible = true; place(cart, H.shedDoor[0] + 1.2, H.shedDoor[1] - 1.4, -1.6); cart.userData.load.visible = t < 8 || t >= 118 ? true : false; }
    // visitors
    const step = Math.min(.25, Math.max(0, dt));
    tour.forEach((v, k) => { if (v.wait > 0) { v.wait -= step; if (v.wait <= 0) { v.tgt = rnd() * v.pth.len; v.pose = 'stand'; } }
      else { const d = v.tgt - v.s, mv = Math.sign(d) * Math.min(Math.abs(d), v.sp * step); v.s += mv; v.phase += step * 6.5;
        if (Math.abs(v.tgt - v.s) < .05) { v.wait = 2 + rnd() * 5; v.pose = rnd() < v.z.photo ? 'photo' : 'stand'; if (v.pose === 'photo') v.face = v.z.side ? v.pth.at(v.s)[2] + (rnd() < .5 ? 1.57 : -1.57) : rnd() * 6.28; } }
      const [x, y, ang] = v.pth.at(v.s), dir = v.tgt >= v.s ? ang : ang + Math.PI, nx = -Math.sin(ang) * v.off, ny = Math.cos(ang) * v.off;
      people.set(T0 + k, {umb: raining && v.z.h === 0 ? umbCols[k % umbCols.length] : null, x: x + nx, y: y + ny, h: v.z.h, ang: v.wait > 0 ? (v.pose === 'photo' ? v.face : dir) : dir, walk: v.wait > 0 ? null : v.phase, pose: v.wait > 0 ? v.pose : 'stand', hat: v.hat}); });
    people.flush();
    // egrets
    birds.forEach(q => { const a = t * q.sp + q.ph, x = q.c[0] + Math.cos(a) * q.r, y = q.c[1] + Math.sin(a) * q.r * .7, nx = -Math.sin(a) * q.r, ny = Math.cos(a) * q.r * .7;
      q.b.position.set(x, q.h + Math.sin(t * .7 + q.ph) * .8, -y); q.b.rotation.set(-.32, Math.atan2(ny, nx), 0); q.b.userData.flap(t, q.ph); });   // heading along the circle, banked into the turn
    stand.forEach(q => { const k = (t * .21 + q.ph) % 1, peck = k > .8 ? Math.sin((k - .8) / .2 * Math.PI) : 0, look = Math.sin(t * .5 + q.ph * 3) * .35;
      q.b.userData.neck.rotation.set(0, look, -peck * 1.35); q.b.userData.neck.position.y = .8 - peck * .08;
      const drift = Math.sin(t * .05 + q.ph) * .6; q.b.position.set(q.x + drift * Math.cos(q.rot), q.h, -(q.y + drift * Math.sin(q.rot))); q.b.rotation.y = q.rot + (drift > 0 ? 0 : Math.PI); });
    // train: crosses from east to west once a loop
    const tu = span(t, 86, 150), on = t >= 86 && t < 150;
    cars.forEach((c, k) => { const s = (rail.len + 140) * (1 - tu) + k * 18.6 - 100; c.visible = on && s > 0 && s < rail.len; if (!c.visible) return; const [x, y, a] = rail.at(s); place(c, x, y, a + Math.PI, .3); });
    // motorbikes up and down the canal road (keeping left)
    bikes.forEach(q => { const u = ((t + q.ph) % LOOP) / LOOP, fw = u < .5, s = road.len * (fw ? u * 2 : 2 - u * 2); const [x, y, a] = road.at(s), o_ = Math.min(.9, laneAt(s) - .5), off = fw ? o_ : -o_;
      placeV(q.b, x - Math.sin(a) * off, y + Math.cos(a) * off, fw ? a : a + Math.PI); });
    // cars: on the highway both ways (two trips a loop so the loop closes), and slowly up and down the canal road
    autos.forEach(q => { const s = ((q.ph + t * 2 / LOOP) % 1) * hw.len, ss = q.dir > 0 ? s : hw.len - s, [x, y, a] = hw.at(ss), off = q.dir > 0 ? 2.6 : -2.6;
      placeV(q.c, x - Math.sin(a) * off, y + Math.cos(a) * off, q.dir > 0 ? a : a + Math.PI); });
    roadCars.forEach(q => { const u = ((t + q.ph) % LOOP) / LOOP, fw = u < .5, s = road.len * (fw ? u * 2 : 2 - u * 2); const [x, y, a] = road.at(s), o_ = Math.max(0, Math.min(1.2, laneAt(s) - 1.0)), off = fw ? o_ : -o_;
      placeV(q.c, x - Math.sin(a) * off, y + Math.cos(a) * off, fw ? a : a + Math.PI); });
    // study-visit coach: 0-52 in along the drawn route · 52-128 at the stop, the group walks to the museum and back · 128-134 turns · 134-180 out the same way
    { let x, y, a; if (t < 52) [x, y, a] = busP.at(busP.len * easeOut(span(t, 0, 52)));
      else if (t < 134) { [x, y, a] = busP.at(busP.len); if (t >= 128) a += Math.PI * ease(span(t, 128, 134)); }
      else { [x, y, a] = busP.at(busP.len * (1 - easeIn(span(t, 134, 180)))); a += Math.PI; }
      placeV(busM, x, y, a); busM.visible = t < 179.5;
      const [sx, sy, sa] = busP.at(busP.len), door = [sx + Math.cos(sa) * 4.9 - Math.sin(sa) * 1.7, sy + Math.sin(sa) * 4.9 + Math.cos(sa) * 1.7];
      for (let k = 0; k < nBus; k++) { const d0 = k * .9, spot = [-3.6 + (k % 4) * 2.6, 3.4 + Math.floor(k / 4) * 1.9], wp = new Path([door, [door[0] + 4, door[1] + .6], [-6, 1.2], [-2, 1.6], spot]); let o = {hidden: true};
        if (t >= 55 + d0 && t < 78 + d0) { const [x2, y2, a2] = wp.at(wp.len * span(t, 55 + d0, 78 + d0)); o = {x: x2, y: y2, ang: a2, walk: t * 7}; }
        else if (t >= 78 + d0 && t < 106 + d0) o = {x: spot[0], y: spot[1], ang: Math.PI / 2 + Math.sin(k) * .7, pose: (Math.floor((t + k * 3) / 7) % 3 === 0) ? 'photo' : 'stand'};
        else if (t >= 106 + d0 && t < 124 + d0 * .5) { const [x2, y2, a2] = wp.at(wp.len * (1 - span(t, 106 + d0, 124 + d0 * .5))); o = {x: x2, y: y2, ang: a2 + Math.PI, walk: t * 7}; }
        people.set(B0 + k, o); } }
    traffic.forEach(q => { const u = ((t + q.ph) % q.per) / q.per, fw = u < .5, s = q.pth.len * (fw ? u * 2 : 2 - u * 2); const [x, y, a] = q.pth.at(s), off = fw ? 1.0 : -1.0;
      placeV(q.c, x - Math.sin(a) * off, y + Math.cos(a) * off, fw ? a : a + Math.PI); });
    shuttles.forEach(q => { const ts = ((t - q.off) % LOOP + LOOP) % LOOP, P_ = q.pth;
      // 10-40 drive in · 40-140 parked (visitors get off 42-58, come back 124-140) · 142-172 drive out
      if (ts < 10 || ts >= 172) q.m.visible = false;
      else { q.m.visible = true; let x, y, a;
        if (ts < 40) [x, y, a] = P_.at(P_.len * easeOut(span(ts, 10, 40)));
        else if (ts < 142) [x, y, a] = P_.at(P_.len);
        else { [x, y, a] = P_.at(P_.len * (1 - easeIn(span(ts, 142, 172)))); a += Math.PI; }
        placeV(q.m, x, y, a); }
      const [px, py, pa] = P_.at(P_.len), door = [px - Math.sin(pa) * 1.4, py + Math.cos(pa) * 1.4], gp = new Path([door, q.gate]);
      for (let k = 0; k < 4; k++) { const idx = nWork + q.j * 4 + k, d0 = k * 1.6; let o = {hidden: true};
        if (ts >= 42 + d0 && ts < 56 + d0) { const [x, y, a] = gp.at(gp.len * span(ts, 42 + d0, 56 + d0)); o = {x: x + (k - 1.5) * .5, y, ang: a, walk: ts * 7};  }
        else if (ts >= 124 + d0 && ts < 138 + d0) { const [x, y, a] = gp.at(gp.len * (1 - span(ts, 124 + d0, 138 + d0))); o = {x: x + (k - 1.5) * .5, y, ang: a + Math.PI, walk: ts * 7}; }
        people.set(idx, o); } });
    wheels.forEach((w, k) => w.rotation.x = -t * 2.2 - k);
    rowers.forEach(q => { const a = 2 * Math.PI * t / q.per, x = q.c[0] + Math.cos(a) * q.rx, y = q.c[1] + Math.sin(a) * q.ry; place(q.b, x, y, Math.atan2(Math.cos(a) * q.ry, -Math.sin(a) * q.rx), .02);
      if (q.b.userData.paddle) q.b.userData.paddle.rotation.z = Math.sin(t * 2.6) * .55; });
    if (rain.visible) { const p = rgeo.attributes.position.array, fall = (t * 16) % RH;
      for (let i = 0; i < nRain; i++) { const [x, y0, z] = rseed[i], y = ((y0 - fall) % RH + RH) % RH, X = x + rainCenter[0], Z = z - rainCenter[1];
        p[i * 6] = X; p[i * 6 + 1] = y + 1.8; p[i * 6 + 2] = Z; p[i * 6 + 3] = X + .08; p[i * 6 + 4] = y; p[i * 6 + 5] = Z; }
      rgeo.attributes.position.needsUpdate = true; }
    led.material.color.set((t % 3) < .35 ? 0x40ff70 : 0x1a4a2a);
  }
  update(0);
  // things the camera can follow when clicked: the tour boats and the coach
  const track = () => [...boats.map((B, i) => ({key: 'boat' + i, kind: 'boat', obj: B.b})), {key: 'bus', kind: 'bus', obj: busM}]
    .map(o => ({...o, visible: o.obj.visible, x: o.obj.position.x, y: -o.obj.position.z, a: o.obj.rotation.y}));
  const setRain = (on, center) => { raining = !!on; rain.visible = raining; if (center) rainCenter = center; };
  return {group, update, track, setRain, setRainCenter: c => { rainCenter = c; }, get raining() { return raining; }, harvester, reset: () => { if (!harvester) return; place(harvester, home[0], home[1], hd0, WY); if (harvester.userData.arm) { harvester.userData.arm.rotation.z = .3; harvester.userData.load.visible = false; } }};
}
