// Small life for the animation layer (presentation only): fish leaping in Khun Wanna's fish pond with spreading rings,
// butterflies over the vegetable greenhouses and the herb bank, dragonflies skimming the lotus fields.
import * as THREE from 'three';

const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };

export function createAmbient({ponds = [], pondY = 0, gardens = [], lotus = [], mobile = false}) {
  const group = new THREE.Group(); group.name = 'ambient';
  let s = 4242; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const inside = (poly, pad = 0) => { const xs = poly.map(q => q[0]), ys = poly.map(q => q[1]); for (let k = 0; k < 400; k++) { const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs)), y = Math.min(...ys) + rnd() * (Math.max(...ys) - Math.min(...ys)); if (inPoly(x, y, poly)) return [x, y]; } return null; };

  /* fish: a silver body that arcs out of the water every few seconds, with two rings spreading where it lands */
  const fishGeo = new THREE.SphereGeometry(.12, 8, 5); fishGeo.scale(2.4, .8, .9);
  const tail = new THREE.ConeGeometry(.09, .16, 4); tail.rotateZ(Math.PI / 2); tail.translate(-.33, 0, 0);
  const fishMat = new THREE.MeshLambertMaterial({color: 0xb9c2c4}), tailMat = new THREE.MeshLambertMaterial({color: 0x8f9a9c});
  const ringGeo = new THREE.RingGeometry(.86, 1, 28); ringGeo.rotateX(-Math.PI / 2);
  const fish = [];
  const nFish = mobile ? 3 : 7;
  for (let i = 0; i < nFish && ponds.length; i++) { const pond = ponds[i % ponds.length], f = new THREE.Group(); f.add(new THREE.Mesh(fishGeo, fishMat), new THREE.Mesh(tail, tailMat)); group.add(f);
    const rings = [0, 1].map(() => { const r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({color: 0xe8f0ee, transparent: true, opacity: 0, depthWrite: false})); group.add(r); return r; });
    fish.push({f, rings, pond, per: 7 + rnd() * 6, off: rnd() * 20, at: null, ang: 0, cyc: -1}); }

  /* butterflies: two wings flapping, wandering on a looping path */
  const wingGeo = new THREE.CircleGeometry(.07, 6, 0, Math.PI); wingGeo.rotateX(-Math.PI / 2); wingGeo.scale(1, 1, 1.25);
  const bcols = [0xf4d35e, 0xffffff, 0xf08a4b, 0x9ad0ec, 0xf5f0b0];
  const flies = [];
  const nB = mobile ? 6 : 18;
  for (let i = 0; i < nB && gardens.length; i++) { const c = gardens[i % gardens.length], b = new THREE.Group(), m = new THREE.MeshBasicMaterial({color: bcols[i % bcols.length], side: THREE.DoubleSide});
    const L = new THREE.Mesh(wingGeo, m), R = new THREE.Mesh(wingGeo, m); R.rotation.y = Math.PI; L.position.x = .005; R.position.x = -.005; const wl = new THREE.Group(), wr = new THREE.Group(); wl.add(L); wr.add(R); b.add(wl, wr); group.add(b);
    flies.push({b, wl, wr, c: [c[0] + (rnd() - .5) * 6, c[1] + (rnd() - .5) * 6], r: 1.5 + rnd() * 3, sp: .25 + rnd() * .3, ph: rnd() * 9, h: .6 + rnd() * 1.2}); }

  /* dragonflies: thin bodies with four glassy wings, darting and hovering over the lotus */
  const dBody = new THREE.CylinderGeometry(.012, .008, .2, 4); dBody.rotateZ(Math.PI / 2);
  const dWing = new THREE.PlaneGeometry(.16, .035); dWing.rotateX(-Math.PI / 2);
  const dmBody = new THREE.MeshBasicMaterial({color: 0xb5402f}), dmWing = new THREE.MeshBasicMaterial({color: 0xdfe8ee, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false});
  const drag = [];
  const nD = mobile ? 6 : 20;
  for (let i = 0; i < nD && lotus.length; i++) { const poly = lotus[i % lotus.length], p0 = inside(poly); if (!p0) continue; const d = new THREE.Group(); d.add(new THREE.Mesh(dBody, dmBody));
    for (const [x, z] of [[.02, .07], [.02, -.07], [-.03, .065], [-.03, -.065]]) { const w = new THREE.Mesh(dWing, dmWing); w.position.set(x, .01, z); w.rotation.y = z > 0 ? -.15 : .15; d.add(w); }
    group.add(d); const pts = [p0]; for (let k = 0; k < 4; k++) pts.push(inside(poly) || p0);
    // keep each dragonfly's beat within ~12 m of its first spot
    drag.push({d, pts: pts.map(q => [p0[0] + Math.max(-12, Math.min(12, q[0] - p0[0])), p0[1] + Math.max(-12, Math.min(12, q[1] - p0[1]))]), per: 5 + rnd() * 4, off: rnd() * 30, h: 1 + rnd() * .8}); }

  function update(t) {
    for (const F of fish) { const k = Math.floor((t + F.off) / F.per), u = ((t + F.off) % F.per) / F.per;
      if (k !== F.cyc) { F.cyc = k; F.at = inside(F.pond); F.ang = rnd() * 6.28; }
      if (!F.at) { F.f.visible = false; continue; }
      const jump = u < .09, uj = u / .09, [x, y] = F.at, dx = Math.cos(F.ang) * 1.1, dy = Math.sin(F.ang) * 1.1;
      F.f.visible = jump; if (jump) { F.f.position.set(x + dx * (uj - .5), pondY + Math.sin(uj * Math.PI) * .55, -(y + dy * (uj - .5))); F.f.rotation.set(0, F.ang, (.5 - uj) * 2.2); }
      F.rings.forEach((r, j) => { const ur = (u - .04 - j * .05) / .4; r.visible = ur > 0 && ur < 1; if (!r.visible) return; const R = .2 + ur * 1.8;
        r.position.set(x + dx * .5, pondY + .03, -(y + dy * .5)); r.scale.set(R, 1, R); r.material.opacity = (1 - ur) * .7; }); }
    for (const B of flies) { const a = t * B.sp + B.ph, x = B.c[0] + Math.cos(a) * B.r + Math.sin(a * 2.7) * .6, y = B.c[1] + Math.sin(a * 1.3) * B.r * .7;
      B.b.position.set(x, B.h + Math.sin(t * 2.1 + B.ph) * .25, -y); B.b.rotation.y = -a - Math.PI / 2; const fl = Math.sin(t * 22 + B.ph) * .9; B.wl.rotation.z = fl; B.wr.rotation.z = -fl; }
    for (const D of drag) { const n = D.pts.length, tt = (t + D.off) / D.per, i = Math.floor(tt) % n, u = tt % 1, a = D.pts[i], b = D.pts[(i + 1) % n];
      const e = u < .35 ? 0 : u > .65 ? 1 : (u - .35) / .3, ee = e * e * (3 - 2 * e), x = a[0] + (b[0] - a[0]) * ee, y = a[1] + (b[1] - a[1]) * ee;
      D.d.position.set(x, D.h + Math.sin(t * 3 + D.off) * .08, -y); D.d.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); D.d.children.slice(1).forEach((w, j) => { w.rotation.x = Math.sin(t * 40 + j) * .35; }); }
  }
  return {group, update};
}
