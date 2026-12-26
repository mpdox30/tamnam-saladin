// 3D water gauge at the telemetry station: canal bed → bank range drawn at an exaggerated vertical scale,
// coloured bands follow the production dashboard's levels (% of the depth between bed and bank).
import * as THREE from 'three';

const P = (x, y, h = 0) => new THREE.Vector3(x, h, -y);

export function buildGauge({x, y, station, scale = 2.5, onRepaint = () => {}}) {
  const {bank, bed, levels} = station; const H = (bank - bed) * scale, R = 1.15;
  const group = new THREE.Group(); group.position.copy(P(x, y, 0));
  // plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(R + .45, R + .6, .5, 32), new THREE.MeshLambertMaterial({color: 0x56626a})); plinth.position.y = .25; group.add(plinth);
  // translucent category bands from bed (0%) to 115%
  const stops = [0, ...levels.slice(0, -1).map(l => l.max), 115];
  for (let i = 0; i < stops.length - 1; i++) { const h0 = .5 + H * stops[i] / 100, h1 = .5 + H * stops[i + 1] / 100;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, h1 - h0, 40, 1, true), new THREE.MeshBasicMaterial({color: levels[i].c, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false}));
    m.position.y = (h0 + h1) / 2; group.add(m); }
  // threshold rings (bank ring thicker and red)
  for (const s of stops.slice(1, -1)) { const isBank = s === 100; const ring = new THREE.Mesh(new THREE.TorusGeometry(R + .02, isBank ? .09 : .04, 8, 48), new THREE.MeshLambertMaterial({color: isBank ? 0xd9342b : 0xffffff}));
    ring.rotation.x = Math.PI / 2; ring.position.y = .5 + H * s / 100; group.add(ring); }
  // 4 thin posts
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, H * 1.15 + .3, 6), new THREE.MeshLambertMaterial({color: 0x3a4a52}));
    p.position.set(Math.cos(a) * (R + .05), .5 + (H * 1.15 + .3) / 2, Math.sin(a) * (R + .05)); group.add(p); }
  // water column + glowing surface
  const waterMat = new THREE.MeshLambertMaterial({color: 0x2b8bd8, transparent: true, opacity: .92});
  const water = new THREE.Mesh(new THREE.CylinderGeometry(R * .86, R * .86, 1, 40), waterMat); water.position.y = .5; water.scale.y = .001; group.add(water);
  const surf = new THREE.Mesh(new THREE.CylinderGeometry(R * .9, R * .9, .06, 40), new THREE.MeshBasicMaterial({color: 0xbfe8ff})); surf.visible = false; group.add(surf);
  let cur = 0, target = 0, anim = false;
  const apply = h => { water.scale.y = Math.max(.001, h); water.position.y = .5 + h / 2; surf.position.y = .5 + h + .03; surf.visible = h > .02; };
  const step = () => { cur += (target - cur) * .12; if (Math.abs(target - cur) < .005) { cur = target; anim = false; } apply(cur); onRepaint(); if (anim) requestAnimationFrame(step); };
  return {group,
    setLevel(wl) { if (wl == null || !isFinite(wl)) return; const pct = (wl - bed) / (bank - bed) * 100; const lv = levels.find(l => pct <= l.max) || levels.at(-1);
      waterMat.color.set(lv.c === '#15803d' ? '#2b8bd8' : lv.c); target = THREE.MathUtils.clamp(H * pct / 100, 0, H * 1.15); if (!anim) { anim = true; requestAnimationFrame(step); } return {pct, level: lv}; }};
}

export function classify(wl, station) { if (wl == null || !isFinite(wl)) return null; const pct = (wl - station.bed) / (station.bank - station.bed) * 100;
  return {pct, level: station.levels.find(l => pct <= l.max) || station.levels.at(-1), toBank: station.bank - wl}; }
