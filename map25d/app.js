// Ban Saladin 2.5D — Three.js version (no map library): the whole scene, ground and sky are drawn by three.js (engine.js, ground.js).
// Scene modules (roofs, houses, trees, museum, lotus, life ...) are the same as in the MapLibre prototype; their Lambert/Phong materials are
// converted to physically based ones here, lit by the sky, the sun (real shadows everywhere) and ambient occlusion.
import * as THREE from 'three';
import {createEngine, toPBR} from './engine.js?v=20270111';
import {createGround, makeMapDrawer, GROUND_ERR} from './ground.js?v=20270110';
import {chunkInstances, distanceCull, adaptiveResolution} from './perf.js?v=20270110';
import {createReflection, createCloudShadows} from './reflect.js?v=20270110';
import {UI, POIS, TOUR, STATION} from './content.js?v=20270110';
import {buildRoofs, buildWalls} from './scene3d.js?v=20270110';
import {buildTrees, CANOPY_R} from './trees.js?v=20270110';
import {buildHouseDetails, roofTexture, roofNormalMap, plasterTexture} from './houses.js?v=20270110';
import {createGrass} from './grass.js?v=20270110';
import {buildDryers} from './dryer.js?v=20270110';
import {buildHarvester} from './boat.js?v=20270110';
import {buildMuseumArea, buildOpenSheds, buildWorkYard, buildPavilionArea, buildLearningCentre, buildToiletBlocks} from './museum.js?v=20270110';
import {buildNetHouses} from './greenhouse.js?v=20270110';
import {buildPiers, buildLotusLanding} from './piers.js?v=20270110';
import {createLife, LOOP, ROWING} from './life.js?v=20270110';
import {WATER_LEVEL, sunPos, bangkokAt, paletteAt, windify, WIND, buildWater, buildBanks, groundPatterns} from './atmos.js?v=20270110';
import {createAmbient} from './ambient.js?v=20270110';
import {buildWannaFarm, ricePattern} from './wanna.js?v=20270110';
import {buildLotusField, carpetTexture, lotusPatterns, lotusBloom} from './lotus.js?v=20270110';
import {buildModels} from './models.js?v=20270110';
import {classify} from './gauge.js?v=20270110';
import {WB, fmtDate} from './extras.js?v=20270110';

const $ = id => document.getElementById(id);
const EMBED = /[?&]embed=1/.test(location.search) || /[?&]embed=1/.test(location.hash);
const STORY_ENABLED = false;   // the story mode is still being developed: hidden until it is ready (community decision Dec 2026)
const PWA = !EMBED && !/\/map25d\//.test(location.pathname);
if (EMBED) document.documentElement.classList.add('embed');
if (!STORY_ENABLED) document.documentElement.classList.add('nostory');
const HASH0 = new URLSearchParams(location.hash.slice(1)); // shared-link state: c=lng,lat,zoom,pitch,bearing p=place s=chapter wb=imagery b=map l=en
let LANG = HASH0.get('l') === 'en' ? 'en' : HASH0.get('l') === 'th' ? 'th' : new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : EMBED ? 'th' : (() => { try { return localStorage.getItem('s25_lang') || 'th'; } catch (e) { return 'th'; } })();
const tx = o => (o && (o[LANG] ?? o.th)) || '';
const IS_TEST = /[?&]test=1/.test(location.search);
let ORBIT = false;
// graphics quality: 'high' (default on computers: 4096-px sun shadows, ambient occlusion, MSAA, leafy trees everywhere, more life) or 'mid' (phones, tablets, the embedded view, or chosen)
const COARSE = matchMedia('(pointer:coarse)').matches;
const QUALITY = (() => { const q = new URLSearchParams(location.search).get('q'); if (q === 'high' || q === 'mid') return q; if (COARSE || EMBED) return 'mid';
  try { return localStorage.getItem('s25_quality3') === 'mid' ? 'mid' : 'high'; } catch (e) { return 'high'; } })(), HIGH = QUALITY === 'high';
const V = Date.now();

/* ---------- local metres (x east, y north from the museum) <-> lon/lat ---------- */
const G = {lon0: 100.2734926, lat0: 13.8079695, cx: [108103.13521344001, -586.2574954008774], cy: [572.9310523519313, 110617.62449322453]};
const DET = G.cx[0] * G.cy[1] - G.cx[1] * G.cy[0];
const LL = (x, y) => [G.lon0 + (G.cy[1] * x - G.cx[1] * y) / DET, G.lat0 + (-G.cy[0] * x + G.cx[0] * y) / DET];
const toLocal = (lng, lat) => { const a = lng - G.lon0, b = lat - G.lat0; return [G.cx[0] * a + G.cx[1] * b, G.cy[0] * a + G.cy[1] * b]; };
const gcls = g => g === 'lotus' || g === 'farm' ? ' ' + g : '';
const ROYAL_COL = {'ที่ดินพระราชทาน': '#2e9e6b', 'พื้นที่กันออกเป็นที่ชุมชน': '#e0a43a', 'ที่ดินเอกชน ให้เกษตรกรเช่า': '#7d6bd6', 'ที่ดินโอนกรรมสิทธิ์แล้ว': '#d65b7c', 'ที่ดินเกษตรกรเช่าซื้อ': '#3f8fd6'};

/* ---------- engine ---------- */
const HOME = {center: LL(-105, 185), zoom: 16.55, pitch: 58, bearing: -28};
const map = createEngine({container: $('map'), toLocal, LL, high: HIGH, test: IS_TEST});
map.jumpTo({center: LL(-105, 185), zoom: 14.6, pitch: 0, bearing: 0});
window.MAP = map;

let base = 'sat', GROUND = null;
function setBase(b) { base = b; if (b === 'map' && WBX?.id) WBX.select(null); GROUND?.setMode(b); document.querySelectorAll('#baseSeg button').forEach(x => x.classList.toggle('on', x.dataset.b === b)); applyLook(); renderAtt(); writeHash(); }
let COVER = [], GRASS = null, REFL = null, CLOUDS = null, THREE_L = null, TREES = null, LIFE = null, HARV = null, WATER = null, AMB = null, ENV = null, RAIN_ON = false, ROYAL = null, PAL = null;
const HARVESTER = {x: 42, y: -29.9, heading: Math.PI - .088};
// fewer small trees (under 4 m) to keep the scene light — same rule as before (Dec 2026, community request)
function thinTrees(T) { const P = POIS.map(p => [p.at[0], p.at[2]]), X0 = -700, X1 = 600, Y0 = -440, Y1 = 778;
  const hsh = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
  return T.filter(([x, y, , h]) => { if (h >= 4) return true;
    let d = 1e9; for (const [px, py] of P) d = Math.min(d, Math.hypot(x - px, y - py));
    const e = Math.min(x - X0, X1 - x, y - Y0, Y1 - y);
    const keep = (d < 80 ? .85 : d < 300 ? .85 - (d - 80) / 220 * .4 : .45) * Math.min(1, Math.max(.45, .45 + .55 * e / 150));
    return hsh(x, y) < keep; }); }
const WALL_SKIP = new Set(['dryer', 'museum', 'cafe', 'openshed', 'hoop', 'workshed', 'pavilion', 'kiosk', 'learning', 'toiletpair', 'nethouse', 'pier', 'lotusLanding']);
// which meshes cast the sun's shadows (everything solid except ground covers, water and the moving things, which keep their soft blobs)
function setupShadows() { const noCast = new Set(['lotusField', 'wannaFarm', 'banks', 'water', 'life', 'royal', 'ground']);
  map.scene.traverse(o => { if (!o.isMesh) return; const m = o.material; if (!m || m.isShaderMaterial) return; let p = o, cast = true; while (p) { if (noCast.has(p.name)) { cast = false; break; } p = p.parent; }
    o.receiveShadow = !m.transparent || m.alphaTest > 0; o.castShadow = cast && (!m.transparent || m.alphaTest > 0); if (o.castShadow) o.layers.enable(1); }); map.fitShadow(true); }
function treeLOD() { if (!TREES) return; const [cx, cy] = map.getLocal(), k = map.cameraLocal(); const fx = cx + (k.x - cx) * .4, fy = cy + (k.y - cy) * .4;
  TREES.update(fx, fy, Math.min(HIGH ? 1400 : 900, Math.max(70, (HIGH ? 420 : 260) * 2 ** (17.5 - map.getZoom())))); map.triggerRepaint(); }
let lodT = 0, lodC = null;
const lodMaybe = (force = false) => { const [x, y] = map.getLocal(), z = map.getZoom(); if (!force && lodC && Math.abs(x - lodC[0]) < 4 && Math.abs(y - lodC[1]) < 4 && Math.abs(z - lodC[2]) < .05) return; lodC = [x, y, z]; treeLOD(); };
map.on('move', () => { const t = performance.now(); if (t - lodT > 350) { lodT = t; lodMaybe(); } });
map.on('moveend', () => lodMaybe());
GROUND_ERR.cb = () => { if (GROUND_ERR.n > 6 && base === 'sat' && !satOK) { setBase('map'); toast(tx(UI.satErr)); } };
let satOK = false; setTimeout(() => { satOK = GROUND_ERR.n < 4; }, 8000);

/* ---------- royal land plan as flat coloured shapes (no personal data: land type, zone, plot, area) ---------- */
function buildRoyal(fc) { const g = new THREE.Group(); g.name = 'royal'; g.visible = false; const edges = [];
  for (const f of fc.features) { const gm = f.geometry; if (!gm) continue; const polys = gm.type === 'Polygon' ? [gm.coordinates] : gm.type === 'MultiPolygon' ? gm.coordinates : [];
    for (const rings of polys) { const pts = rings.map(r => r.map(c => toLocal(c[0], c[1])));
      const sh = new THREE.Shape(pts[0].map(q => new THREE.Vector2(q[0], q[1]))); for (const h of pts.slice(1)) sh.holes.push(new THREE.Path(h.map(q => new THREE.Vector2(q[0], q[1]))));
      const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: ROYAL_COL[f.properties.class_th] || '#999', transparent: true, opacity: .38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4}));
      m.position.y = .05; m.renderOrder = 2; m.userData.props = f.properties; g.add(m);
      for (const r of pts) for (let i = 0; i < r.length - 1; i++) edges.push(r[i][0], .08, -r[i][1], r[i + 1][0], .08, -r[i + 1][1]); } }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3));
  const ln = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: .85, depthWrite: false})); ln.renderOrder = 3; g.add(ln);
  return g; }
let popup = null;
function closePopup() { popup?.remove(); popup = null; }
function royalPopup(hitObj, pt) { closePopup(); const f = hitObj.userData.props; const cls = LANG === 'th' ? f.class_th : (UI.royalCls[f.class_th] || f.class_th);
  const el = document.createElement('div'); el.className = 'pop';
  el.innerHTML = `<button class="x" aria-label="${tx(UI.close)}">×</button><b>${cls}</b><br>${tx(UI.zone)}: ${f.zone || '–'} · ${tx(UI.plot)} ${f.plot || '–'}<br>${tx(UI.area)}: ${f.area_rnw || '–'} ${tx(UI.rai)}`;
  el.querySelector('.x').onclick = e => { e.stopPropagation(); closePopup(); };
  popup = map.addMarker(el, pt[0], pt[1], {anchor: 'bottom', offset: [0, -10]}); }
function renderLegend() { $('legend').innerHTML = `<b>${tx(UI.royalLegend)}</b>` + Object.entries(ROYAL_COL).map(([k, c]) => `<div><i style="background:${c}"></i>${LANG === 'th' ? k : UI.royalCls[k]}</div>`).join(''); }

/* ---------- build the scene ---------- */
async function loadScene() {
  const J = u => fetch(u + '?v=' + V).then(r => r.json());
  const [bj, tj0, lm, lifeJ, env, lc, water, roads, rail, lines, royal, holes] = await Promise.all(['data/buildings.geojson', 'data/trees.json', 'data/landmarks.json', 'data/life.json', 'data/env.json',
    'data/landcover.geojson', 'data/water.geojson', 'data/roads.geojson', 'data/rail.geojson', 'data/lines.geojson', 'data/royal_land.geojson', 'data/ground_holes.json'].map(J));
  ENV = env;
  // ground: imagery or the project's map layers
  const lp = lotusPatterns(), gp = groundPatterns();
  const draw = makeMapDrawer({layers: {lc, water, roads, rail, lines}, patterns: {...gp, rice: ricePattern(), lotusPat: lp.field, pondPat: lp.pond}, toLocal});
  GROUND = createGround({engine: map, env, holes, toLocal, LL, draw}); GROUND.setMode(base);
  const groups = {roofs: new THREE.Group(), trees: new THREE.Group(), models: new THREE.Group()}; Object.values(groups).forEach(g => map.scene.add(g));
  THREE_L = {scene: map.scene, groups, get sun() { return map.sun; }, get hemi() { return map.hemi; }, repaint: () => map.triggerRepaint()};
  const tj = thinTrees(tj0);
  groups.roofs.add(buildRoofs(bj.features, roofTexture(), {shiny: HIGH}), buildHouseDetails(bj.features, toLocal));
  groups.roofs.add(buildWalls(bj.features.filter(f => !f.properties.pav && !WALL_SKIP.has(f.properties.k)), toLocal, {map: HIGH ? plasterTexture() : null}));
  TREES = buildTrees(tj, {hiBudget: COARSE ? 1800 : HIGH ? 20000 : 4500, high: HIGH}); groups.trees.add(TREES.group);
  const byK = k => bj.features.filter(f => f.properties.k === k);
  groups.models.add(buildModels({sheds: byK('shed'), sala: byK('lotusSala')[0], hut: byK('lotusHut')[0], lotus: lm.lotus, tele: lm.tele, teleRail: lm.teleRail, bridge: lm.bridge, roadBridges: lm.roadBridges}));
  groups.models.add(buildDryers(byK('dryer')), buildMuseumArea(roofTexture()), buildOpenSheds(byK('openshed'), bj.features.filter(f => f.properties.porch), roofTexture()),
    buildDryers(byK('hoop'), {curb: .15, wall: 1.9, rise: 1.6, racks: false, skirt: 1, ribStep: 1.5, opacity: .5, color: 0xf6f8f8}), buildWorkYard(byK('workshed'), roofTexture(), {heap: [47.6, 8.8], excavator: [50.6, 6.4, 2.79], bins: [60.4, -3.6, 0]}),
    buildPavilionArea(byK('pavilion'), byK('kiosk'), [{at: [-6.9, -4.0]}]),
    buildLearningCentre(byK('learning'), [[[-47.2, 52], [-47.9, 33.5]], [[-47.9, 33.5], [-51.6, 7.0]]]),
    HARV = buildHarvester(HARVESTER), buildToiletBlocks(byK('toiletpair')), buildNetHouses(byK('nethouse')), buildPiers(byK('pier')), buildLotusLanding(byK('lotusLanding'), roofTexture()));
  { const hi = !COARSE, bloom = lotusBloom(new URLSearchParams(location.search).get('season')), rect = f => f.properties.rect || f.geometry.coordinates[0].map(c => toLocal(c[0], c[1]));
    const avoid = {lines: lm.lotus.bw, rects: [...byK('lotusSala'), ...byK('lotusHut')].map(rect), ellipses: ROWING.map(r => [r[0], r[1], r[2]])};
    const ft = carpetTexture('field', hi), pt = carpetTexture('pond', hi), [F0, F1] = lifeJ.lotusFields;
    groups.models.add(buildLotusField({poly: F0, orn: lifeJ.lotusOrn, avoid, hi, bloom, fine: HIGH, carpet: [[F0, ft, .012, 1], [lifeJ.lotusOrn, pt, .016, 0]]}),
      buildLotusField({poly: F1, hi, bloom, seed: 7, carpet: [[F1, ft, .012, 1]]})); }
  groups.models.add(buildWannaFarm({rice: lifeJ.wannaRice, herbs: lifeJ.wannaHerbs, inlet: lifeJ.wannaInlet, hi: !COARSE}));
  // water sunk below the banks (the ground has real holes there now, so the old depth-only land strips are not needed)
  WATER = buildWater(env.water, {hi: !COARSE, occ: []}); map.scene.add(WATER.group);
  groups.trees.add(buildBanks(env.banks, {hi: !COARSE}));
  TREES.group.children.forEach(m => windify(m.material, {amp: .022, freq: 1.05, y0: .3, y1: 1}));
  map.scene.getObjectByName('wannaFarm')?.children.forEach(m => { if (m.isInstancedMesh) windify(m.material, {amp: .07, freq: 1.5, y0: .1, y1: 1}); });
  map.scene.traverse(o => { if (o.parent?.name === 'lotusField' && o.isInstancedMesh && o.material.vertexColors) windify(o.material, {amp: .018, freq: 1.2, mode: 'c'}); });
  LIFE = createLife({data: lifeJ, harvester: HARV, bridges: lm.roadBridges, waterY: WATER_LEVEL.canal, high: HIGH, mobile: COARSE, season: new URLSearchParams(location.search).get('season')}); LIFE.group.name = 'life'; map.scene.add(LIFE.group);
  AMB = createAmbient({ponds: env.water.filter(w => w.k === 'pond').map(w => w.o), pondY: WATER_LEVEL.pond, gardens: byK('nethouse').map(f => f.properties.rect.reduce((s, q) => [s[0] + q[0] / 4, s[1] + q[1] / 4], [0, 0])).concat(lifeJ.wannaHerbs.slice(1, 3)),
    lotus: lifeJ.lotusFields, mobile: COARSE}); LIFE.group.add(AMB.group); lifeVis();
  ROYAL = buildRoyal(royal); map.scene.add(ROYAL);
  // physically based materials everywhere, then shadows
  toPBR(map.scene); setupShadows(); map.refreshAO();
  // high: corrugated roof sheets (normal map matching the ribs, a metal sheen), plaster walls
  if (HIGH) { const rn = roofNormalMap(); map.scene.traverse(o => { const m = o.material; if (!o.isMesh || !m || !m.isMeshStandardMaterial) return;
      if (m.map?.userData?.roof) { m.normalMap = rn; m.normalScale.set(.7, .7); m.metalness = .35; m.roughness = .42; m.needsUpdate = true; }
      if (o.name === 'walls') { m.roughness = .93; m.needsUpdate = true; } }); }
  // moving things: no place in the sun's (static) shadow map; on the high setting they cast into the per-frame moving-things map (layer 2)
  const moving = o => { if (!o.isMesh) return; const m = o.material; const solid = m && !m.transparent; o.layers.disable(1); o.castShadow = !!(HIGH && solid); if (HIGH && solid) o.layers.enable(2); };
  HARV?.traverse(moving); LIFE.group.traverse(moving); map.scene.getObjectByName('ambient')?.traverse(moving);
  map.on('moveend', () => LIFE.group.traverse(o => { if (o.isMesh && !o.layers.isEnabled(2) && HIGH && o.material && !o.material.transparent) moving(o); }));   // umbrellas etc. made later
  // high: grass tufts near the camera on the grassy land cover, off roads, buildings and water
  if (HIGH) { const pl = (fc, test) => fc.features.filter(f => test(f.properties) && f.geometry).flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(r => ({o: r[0], h: r.slice(1)})));
    const blds = bj.features.filter(f => f.geometry).flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(r => ({o: r[0].map(c => toLocal(c[0], c[1]))})));
    GRASS = createGrass(map, {grass: pl(lc, p => ['field', 'garden', 'dyke'].includes(p.k)), avoid: [...pl(roads, () => true), ...blds, ...holes.map(w => ({o: w.o}))], windify});
    map.aoHide.push(GRASS.mesh); }
  map.scene.traverse(o => { if (o.name === 'lotusField' || o.name === 'wannaFarm' || o.name === 'banks') map.aoHide.push(o); });
  // lotus and rice: cut into 20 m cells, draw only the cells on screen and near the camera (the carpet texture shows them from afar)
  { const fields = []; map.scene.traverse(o => { if (o.name === 'lotusField' || o.name === 'wannaFarm') fields.push(o); });
    COVER = fields.flatMap(g => chunkInstances(g, 40));   // 40 m cells: a quarter of the draw calls of 20 m cells
    const R = HIGH ? 1100 : 260;   // high: practically every cell in view; mid: near cells only
    const cull = () => { if (distanceCull(COVER, map.camera.position, R)) map.triggerRepaint(); }; map.on('move', cull); cull(); }
  map.aoHide.push(LIFE.group);   // people, boats and cars are small and always moving: they are left out of the ambient-occlusion pre-pass
  map.refreshAO(); adaptiveResolution(map, {low: 42, high: 62, min: .7});   // keeps the frame rate at about 45 or more by lowering the render resolution a little when needed
  // high setting: real reflections in the water, drifting cloud shadows
  if (HIGH) { const skip = ['lotusField', 'wannaFarm', 'royal', 'banks'].map(n => map.scene.getObjectByName(n)).filter(Boolean);
    // in the rippled mirror the leaf cards are not needed (the crowns' solid cores still reflect): the trees cost half as much in the reflection pass
    const leafCards = TREES.group.children.filter(o => o.material && o.material.alphaTest > 0);
    REFL = createReflection(map, {height: WATER_LEVEL.canal, scale: .5, hide: () => [WATER.group, ...skip, ...leafCards, ...(GRASS ? [GRASS.mesh] : [])]});
    Object.assign(WATER.U, {}); WATER.U.tRefl.value = REFL.texture; WATER.U.uReflMat.value = REFL.matrix; WATER.U.uReflOn.value = 1;
    // the mirror is refreshed every second frame (the ripples hide it; saves a whole scene pass on the other frames)
    let rf = 0; map.onPreRender(() => { if (WATER.group.visible && (rf++ & 1) === 0) REFL.update(); });
    CLOUDS = createCloudShadows(map, [GROUND.U, WATER.U]); CLOUDS.enabled = !/[?&]clouds=0/.test(location.search); }   // cloud shadows cost almost nothing (drawn in the ground and water shaders); ?clouds=0 turns them off
  treeLOD(); applyTime();
  map.setLoaded(); lastInput = performance.now();
  $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 700);
  applyHash(HASH0);
  introFlight();
}
/* ---------- places: markers, list, info ---------- */
const markers = [];
function buildMarkers() { markers.forEach(m => m.remove()); markers.length = 0;
  for (const p of POIS) { const el = document.createElement('div'); el.className = 'poi' + (p.live ? ' tele' : '');
    el.innerHTML = `<span class="n${gcls(p.group)}">${p.n}</span><span class="lbl">${tx(p.t)}</span>${p.live ? '<span class="wlTag" id="wlTag"></span>' : ''}`;
    el.onclick = ev => { ev.stopPropagation(); openInfo(p.id, true); };
    const m = map.addMarker(el, p.at[0], p.at[2], {anchor: 'bottom-left', offset: [-14, 0]}); m.poi = p; markers.push(m); } }
function camFor(v, maxPitch = 76) { const [c, t] = v; const o = map.cameraFromTo([c[0], c[2], Math.max(c[1], 2)], [t[0], t[2], t[1]]);
  o.pitch = Math.min(o.pitch, maxPitch); o.zoom = Math.min(o.zoom, 20.5); if (view === '2d') { o.pitch = 0; o.bearing = 0; } return o; }
function goTo(p) { map.flyTo({...camFor(p.v), duration: 2600, essential: true}); }
let curInfo = null;
function openInfo(id, fly) { const p = POIS.find(q => q.id === id); if (!p) return; if (storyOn) setStory(false); curInfo = id; const el = $('info');
  const photos = (p.photos || []).map(ph => `<figure><img src="photos/${ph.f}.jpg" alt="${tx(ph)}" loading="lazy"><figcaption>${tx(ph)}</figcaption></figure>`).join('');
  const facts = (p.facts || []).map(f => `<div class="fact"><b>${f[0]}</b> <span>${LANG === 'th' ? f[1] : f[2]}</span><i>${LANG === 'th' ? f[3] : f[4]}</i></div>`).join('');
  el.innerHTML = `<button class="x" id="infoX" aria-label="${tx(UI.close)}">×</button><div class="kick">${p.n} · ${p.group === 'lotus' ? (LANG === 'th' ? 'นาบัว' : 'Lotus farm') : p.group === 'farm' ? (LANG === 'th' ? 'แปลงเกษตร' : 'Farm') : (LANG === 'th' ? 'พิพิธภัณฑ์และคลอง' : 'Museum & canal')}</div>
    <h2>${tx(p.t)}</h2><div class="sub">${tx(p.s)}</div>${p.live ? '<div id="liveIn" class="live-in"></div>' : ''}<p>${tx(p.d)}</p>${facts ? `<div class="facts">${facts}</div>` : ''}<div class="photos">${photos}</div>
    <button class="fly" id="infoFly">${tx(UI.fly)}</button>`;
  el.classList.add('open'); $('infoX').onclick = closeInfo; $('infoFly').onclick = () => goTo(p);
  if (p.live) $('liveIn').innerHTML = $('live').innerHTML;
  markers.forEach(m => m.getElement().classList.toggle('sel', m.poi.id === id)); document.querySelectorAll('#plist button').forEach(b => b.classList.toggle('sel', b.dataset.id === id));
  if (fly) goTo(p); writeHash(); }
function closeInfo() { $('info').classList.remove('open'); curInfo = null; writeHash(); markers.forEach(m => m.getElement().classList.remove('sel')); document.querySelectorAll('#plist button').forEach(b => b.classList.remove('sel')); }

/* ---------- live telemetry (same Supabase source as production) ---------- */
const SB = 'https://khfixycxjwxcpayiwxap.supabase.co', KEY = 'sb_publishable_1Iju7_QORaqhtYE4HryrGQ_KzYGx_1i';
const LIVE = {ok: false};
async function loadLive() {
  try { const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 9000);
    const r = await fetch(SB + '/rest/v1/rpc/get_tambon_telemetry_hourly', {method: 'POST', signal: ctl.signal, headers: {apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json'}, body: JSON.stringify({p_tambon_id: '93841d07-2639-4f99-8ec5-320a9a1ddd35', p_hours: 30})});
    clearTimeout(to); if (!r.ok) throw 0; const j = await r.json(); const rows = (j.VLGE20 || []).filter(x => x); if (!rows.length) throw 0;
    const last = rows.filter(x => x[1] != null).at(-1) || rows.at(-1); const t = Date.parse(last[0]);
    const rain24 = rows.filter(x => Date.parse(x[0]) > t - 24 * 3600e3).reduce((s, x) => s + (+x[5] || 0), 0);
    Object.assign(LIVE, {ok: true, t, wl: last[1], temp: last[2], hum: last[3], rain24, series: rows.filter(x => x[1] != null).map(x => [Date.parse(x[0]), +x[1]])}); } catch (e) { LIVE.ok = false; }

  renderLive(); }
function section(wl) { const k = classify(wl, STATION); if (!k) return ''; const W = 300, H = 92, yB = 18, yD = 84, Y = v => yD - (v - STATION.bed) / (STATION.bank - STATION.bed) * (yD - yB);
  const yw = Math.max(4, Y(wl)), xl = y => 40 + (y - yB) * .55, xr = y => 260 - (y - yB) * .55, col = k.level.c === '#15803d' ? '#2b8bd8' : k.level.c;
  const water = yw < yB ? `M6 ${yw} L294 ${yw} L294 ${yB} L${xr(yB)} ${yB} L${xr(yD)} ${yD} L${xl(yD)} ${yD} L${xl(yB)} ${yB} L6 ${yB} Z` : `M${xl(yw)} ${yw} L${xr(yw)} ${yw} L${xr(yD)} ${yD} L${xl(yD)} ${yD} Z`;
  const L = (v, t) => `<text x="296" y="${Y(v) + 3}" text-anchor="end" font-size="9" fill="#5d6f6a">${t}</text>`;
  return `<div class="lv-sec"><svg viewBox="0 0 ${W} ${H}"><path d="M0 ${yB} L${xl(yB)} ${yB} L${xl(yD)} ${yD} L${xr(yD)} ${yD} L${xr(yB)} ${yB} L${W} ${yB} L${W} ${H} L0 ${H} Z" fill="#d9cdb4"/>
    <path d="${water}" fill="${col}" opacity=".85"/><line x1="0" x2="${W}" y1="${yB}" y2="${yB}" stroke="#b91c1c" stroke-dasharray="4 3" stroke-width="1"/>
    <line x1="${xl(yw)}" x2="${xr(yw)}" y1="${yw}" y2="${yw}" stroke="#fff" stroke-width="1.5"/>
    <text x="4" y="${yB - 4}" font-size="9" fill="#b91c1c">${LANG === 'th' ? 'ตลิ่ง' : 'Bank'} ${STATION.bank.toFixed(2)}</text>${L(STATION.bed, (LANG === 'th' ? 'ท้องคลอง ' : 'Bed ') + STATION.bed.toFixed(2))}
    <text x="150" y="${Math.min(yD - 6, Math.max(12, yw + 13))}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${(+wl).toFixed(2)} ${tx(UI.msl)}</text></svg>
    <span>${tx(UI.sectionNote)}</span></div>`; }
function spark(series) { if (!series || series.length < 2) return ''; const W = 300, H = 46, ys = series.map(p => p[1]), mn = Math.min(...ys), mx = Math.max(...ys), pad = Math.max(.02, (mx - mn) * .15);
  const t0 = series[0][0], t1 = series.at(-1)[0], X = t => (t - t0) / (t1 - t0 || 1) * W, Y = v => H - (v - mn + pad) / (mx - mn + 2 * pad) * H;
  const d = series.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
  return `<div class="lv-sp"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d} L${W} ${H} L0 ${H} Z" fill="rgba(43,139,216,.15)"/><path d="${d}" fill="none" stroke="#2b8bd8" stroke-width="2"/></svg><span>${tx(UI.last30)} · ${mn.toFixed(2)}–${mx.toFixed(2)} ${tx(UI.msl)}</span></div>`; }
// the station card can be folded to one line (folded by default on phones, where it covered the map); tap its header to open/close
let liveMin = matchMedia('(max-width:900px)').matches;
const liveTg = () => `<button class="lv-tg" type="button" aria-expanded="${!liveMin}" aria-label="${tx(liveMin ? UI.liveOpen : UI.liveFold)}">${liveMin ? '▴' : '▾'}</button>`;
function setLiveMin(on) { liveMin = on; document.body.classList.toggle('liveMin', on); const b = $('live').querySelector('.lv-tg'); if (b) { b.textContent = on ? '▴' : '▾'; b.setAttribute('aria-expanded', !on); b.setAttribute('aria-label', tx(on ? UI.liveOpen : UI.liveFold)); } }
$('live').addEventListener('click', e => { if (e.target.closest('.lv-h')) setLiveMin(!liveMin); });
document.body.classList.toggle('liveMin', liveMin);
function renderLive() { const el = $('live'), tag = $('wlTag'); const f = (v, n = 1) => v == null ? '–' : (+v).toFixed(n);
  if (!LIVE.ok) { el.innerHTML = `<div class="lv-h">${tx(UI.live)}${liveTg()}</div><div class="lv-off">${tx(UI.offline)}</div>`; if (tag) tag.classList.remove('on'); }
  else { const d = new Date(LIVE.t); const hh = d.toLocaleTimeString(LANG === 'th' ? 'th-TH' : 'en-GB', {hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok'}); const dd = d.toLocaleDateString(LANG === 'th' ? 'th-TH' : 'en-GB', {day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok'});
    const k = classify(LIVE.wl, STATION);
    const st = k ? `<div class="lv-st"><span class="pill" style="background:${k.level.c}">${tx(k.level)}</span> ${Math.round(k.pct)}% ${tx(UI.fullness)} · ${Math.abs(k.toBank).toFixed(2)} ${LANG === 'th' ? 'ม.' : 'm'} ${k.toBank >= 0 ? tx(UI.belowBank) : tx(UI.aboveBank)}</div>` : '';
    const mini = `<span class="lv-mini">${f(LIVE.wl, 2)}${k ? ` <span class="pill" style="background:${k.level.c}">${tx(k.level)}</span>` : ''}</span>`;
    el.innerHTML = `<div class="lv-h"><span class="dot"></span>${tx(UI.live)}${mini}${liveTg()}</div>${st}<div class="lv-g">
      <div><b>${f(LIVE.wl, 2)}</b><i>${tx(UI.wl)} (${tx(UI.msl)})</i></div><div><b>${f(LIVE.rain24)}</b><i>${tx(UI.rain24)} (${LANG === 'th' ? 'มม.' : 'mm'})</i></div>
      <div><b>${f(LIVE.temp)}°</b><i>${tx(UI.temp)}</i></div><div><b>${f(LIVE.hum, 0)}%</b><i>${tx(UI.hum)}</i></div></div>${section(LIVE.wl)}${spark(LIVE.series)}<div class="lv-t">${tx(UI.updated)} ${dd} ${hh}</div>`;
    if (tag) { tag.textContent = `${f(LIVE.wl, 2)} ${tx(UI.msl)}${k ? ' · ' + tx(k.level) : ''}`; tag.style.background = k ? k.level.c : ''; tag.classList.add('on'); } }
  if (curInfo === 'telemetry' && $('liveIn')) $('liveIn').innerHTML = el.innerHTML;
  document.querySelectorAll('.ch-live').forEach(n => n.innerHTML = el.innerHTML); }

// (photo spots and the rain radar were taken out of the 2.5D map, Dec 2026: the radar moves to the website's front-page map)

/* ---------- story mode: scroll through chapters, the camera follows ---------- */
const STORY = TOUR.map(s => { const p = s.poi && POIS.find(q => q.id === s.poi);
  return p ? {poi: p.id, t: p.t, s: p.s, d: p.d, facts: p.facts, photo: (p.photos || [])[0], v: p.v, live: p.live, n: p.n, grp: p.group} : {t: s.t, d: {th: s.th, en: s.en}, v: s.v}; });
let storyOn = false, storyIdx = -1, storyObs = null, autoT = null;
function renderStory() { const el = $('story');
  el.innerHTML = `<div class="st-top"><b>${tx(UI.story)}</b><button id="stPlay">${autoT ? '❚❚ ' + tx(UI.storyPause) : '▶ ' + tx(UI.storyPlay)}</button><button class="x" id="stX" aria-label="${tx(UI.storyExit)}">×</button></div><div class="st-prog"><i id="stBar"></i></div>
    <div class="st-scroll" id="stScroll">${STORY.map((c, i) => `<section class="ch" data-i="${i}"><div class="kick">${tx(UI.chapter)} ${i + 1}/${STORY.length}${c.n ? ` · <span class="n${gcls(c.grp)}'}">${c.n}</span>` : ''}</div>
      <h2>${tx(c.t)}</h2>${c.s ? `<div class="sub">${tx(c.s)}</div>` : ''}${c.live ? '<div class="ch-live live-in"></div>' : ''}<p>${tx(c.d)}</p>
      ${(c.facts || []).length ? `<div class="facts">${c.facts.map(f => `<div class="fact"><b>${f[0]}</b> <span>${LANG === 'th' ? f[1] : f[2]}</span><i>${LANG === 'th' ? f[3] : f[4]}</i></div>`).join('')}</div>` : ''}
      ${c.photo ? `<figure><img src="photos/${c.photo.f}.jpg" alt="${tx(c.photo)}" loading="lazy"><figcaption>${tx(c.photo)}</figcaption></figure>` : ''}
      <button class="ch-go" data-i="${i}">⌖ ${tx(UI.viewHere)}</button>
      ${i === 0 ? `<div class="st-hint">↓ ${tx(UI.storyHint)}</div>` : ''}</section>`).join('')}<div class="st-end"></div></div>`;
  $('stX').onclick = () => setStory(false); $('stPlay').onclick = () => setAuto(!autoT);
  // clicking a chapter (or its button) always flies to that chapter's view, even if it is already the current one
  document.querySelectorAll('#story .ch').forEach(n => n.onclick = ev => { if (ev.target.closest('a')) return; goChapter(+n.dataset.i, true); });
  document.querySelectorAll('.ch-live').forEach(n => n.innerHTML = $('live').innerHTML);
  storyObs?.disconnect(); storyObs = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) goChapter(+e.target.dataset.i); }, {root: $('stScroll'), rootMargin: '-40% 0px -50% 0px'});
  document.querySelectorAll('#story .ch').forEach(n => storyObs.observe(n)); }
function goChapter(i, force = false) { if ((i === storyIdx && !force) || !STORY[i]) return; storyIdx = i; const c = STORY[i];
  document.querySelectorAll('#story .ch').forEach(n => n.classList.toggle('on', +n.dataset.i === i)); $('stBar').style.width = ((i + 1) / STORY.length * 100) + '%';
  markers.forEach(m => m.getElement().classList.toggle('sel', m.poi.id === c.poi));
  const o = camFor(c.v); map.flyTo({...o, duration: i === 0 ? 3200 : 2600, curve: 1.3, essential: true}); writeHash(); }
function scrollToChapter(i) { const n = document.querySelector(`#story .ch[data-i="${i}"]`); if (n) $('stScroll').scrollTo({top: n.offsetTop - 20, behavior: 'smooth'}); }
function setAuto(on) { clearInterval(autoT); autoT = null; if (on) { autoT = setInterval(() => { if (storyIdx >= STORY.length - 1) return setAuto(false); scrollToChapter(storyIdx + 1); }, 9000); }
  const b = $('stPlay'); if (b) b.textContent = autoT ? '❚❚ ' + tx(UI.storyPause) : '▶ ' + tx(UI.storyPlay); }
function setStory(on, start = 0) { storyOn = on; document.body.classList.toggle('story', on); $('storyBtn').classList.toggle('on', on);
  if (on) { closeInfo(); storyIdx = -1; renderStory(); setTimeout(() => { const n = document.querySelector(`#story .ch[data-i="${start}"]`); if (start > 0 && n) { goChapter(start, true); $('stScroll').style.scrollBehavior = 'auto'; $('stScroll').scrollTop = n.offsetTop - 20; $('stScroll').style.scrollBehavior = ''; } else goChapter(0); }, 50); } else { setAuto(false); storyObs?.disconnect(); markers.forEach(m => m.getElement().classList.remove('sel')); map.flyTo({...HOME, duration: 2200}); writeHash(); } }
document.addEventListener('keydown', e => { if (!storyOn || e.target.tagName === 'INPUT') return; if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); scrollToChapter(Math.min(STORY.length - 1, storyIdx + 1)); }
  if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); scrollToChapter(Math.max(0, storyIdx - 1)); } if (e.key === 'Escape') setStory(false); });


/* ---------- UI ---------- */
let view = '25';
function setView(v) { view = v; document.querySelectorAll('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  map.easeTo(v === '2d' ? {pitch: 0, bearing: 0, duration: 1200} : {pitch: HOME.pitch, bearing: map.getBearing() || HOME.bearing, duration: 1200}); }
function toast(msg) { const t = $('toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', 6000); }
function renderAtt() { $('att').textContent = (WBX?.id ? WBX.att() + ' · ' : '') + (base === 'sat' ? tx(UI.esri) + ' · ' : '') + tx(UI.attrib) + ' · three.js'; }
function renderUI() {
  document.documentElement.lang = LANG; $('ttl').textContent = tx(UI.title); $('tsub').textContent = tx(UI.sub);
  $('partsH').textContent = tx(UI.parts); $('lang').textContent = LANG === 'th' ? 'EN' : 'ไทย'; $('home').title = tx(UI.home);
  document.querySelector('[data-v="2d"]').textContent = tx(UI.v2d); document.querySelector('[data-v="25"]').textContent = tx(UI.v25);
  document.querySelector('[data-b="sat"]').textContent = tx(UI.baseSat); document.querySelector('[data-b="map"]').textContent = tx(UI.baseMap);
  for (const k of ['bld', 'trees', 'royal', 'labels', 'life']) $('L_' + k).nextElementSibling.textContent = tx(UI.layers[k]);
  $('storyBtn').textContent = '▶ ' + tx(UI.story);
  $('plist').innerHTML = POIS.map(p => `<li><button data-id="${p.id}"><span class="n${gcls(p.group)}">${p.n}</span>${tx(p.t)}</button></li>`).join('');
  document.querySelectorAll('#plist button').forEach(b => b.onclick = () => openInfo(b.dataset.id, true));
  $('hint').textContent = COARSE ? tx(UI.hintTouch) : tx(UI.hint);
  $('wbBtn').innerHTML = '🕰<span> ' + tx(UI.wb) + '</span>'; $('shareBtn').innerHTML = '🔗<span> ' + tx(UI.shareShort) + '</span>';
  orbitLabel(); renderQuality(); $('wbBtn').title = tx(UI.wbTitle); $('shareBtn').title = tx(UI.share); if ($('qrLink')) $('qrLink').textContent = '▦ ' + tx(UI.qr);
  $('zIn').title = LANG === 'th' ? 'ซูมเข้า' : 'Zoom in'; $('zOut').title = LANG === 'th' ? 'ซูมออก' : 'Zoom out'; $('north').title = LANG === 'th' ? 'หันทิศเหนือขึ้น (ลากเพื่อหมุน/เอียง)' : 'North up (drag to rotate/tilt)';
  WBX?.render();
  buildMarkers(); renderLegend(); renderLive(); renderAtt(); if (curInfo) openInfo(curInfo, false); if (storyOn) { const i = storyIdx; renderStory(); storyIdx = -1; scrollToChapter(i); } }
$('lang').onclick = () => { LANG = LANG === 'th' ? 'en' : 'th'; try { localStorage.setItem('s25_lang', LANG); } catch (e) {} renderUI(); writeHash(); };
$('home').onclick = () => { closeInfo(); map.flyTo({...HOME, ...(view === '2d' ? {pitch: 0, bearing: 0} : {}), duration: 2200}); };
document.querySelectorAll('#viewSeg button').forEach(b => b.onclick = () => setView(b.dataset.v));
document.querySelectorAll('#baseSeg button').forEach(b => b.onclick = () => setBase(b.dataset.b));
// zoom / compass buttons (replace MapLibre's navigation control)
$('zIn').onclick = () => map.easeTo({zoom: map.getZoom() + 1, duration: 300}); $('zOut').onclick = () => map.easeTo({zoom: map.getZoom() - 1, duration: 300});
$('north').onclick = () => map.easeTo({bearing: 0, pitch: view === '2d' ? 0 : map.getPitch(), duration: 500});
map.on('move', () => { const n = $('north').firstElementChild; if (n) n.style.transform = `rotateX(${(map.getPitch() * .6).toFixed(1)}deg) rotate(${(-map.getBearing()).toFixed(1)}deg)`; });
// 3D on/off: layer checkboxes, and temporarily hidden while looking at old imagery
function set3d(on) { const b = on && $('L_bld').checked, t = on && $('L_trees').checked; if (THREE_L) { THREE_L.groups.roofs.visible = THREE_L.groups.models.visible = b; THREE_L.groups.trees.visible = t; if (WATER) WATER.group.visible = on || !WBX?.id; lifeVis(on); map.fitShadow(true); map.triggerRepaint(); } }
const cur3d = () => set3d(!(WBX?.id && $('wbHide')?.checked));
$('L_bld').onchange = cur3d;
$('L_trees').onchange = cur3d;
$('L_royal').onchange = e => { if (ROYAL) ROYAL.visible = e.target.checked; if (!e.target.checked) closePopup(); $('legend').classList.toggle('on', e.target.checked); map.triggerRepaint(); };
$('layBtn').onclick = () => $('layers').classList.toggle('show');
$('storyBtn').onclick = () => setStory(!storyOn);
$('L_labels').onchange = e => document.body.classList.toggle('nolabels', !e.target.checked);
setTimeout(() => $('hint').style.opacity = 0, 9000);

/* ---------- shareable link, old imagery, offline ---------- */
let hashT = null, hashReady = false;
function hashNow() { if (!hashReady) return; const c = map.getCenter(), q = [];
  q.push('c=' + [c.lng.toFixed(6), c.lat.toFixed(6), map.getZoom().toFixed(2), Math.round(map.getPitch()), Math.round(map.getBearing())].join(','));
  if (storyOn && storyIdx >= 0) q.push('s=' + (storyIdx + 1)); else if (curInfo) q.push('p=' + curInfo);
  if (WBX?.id) q.push('wb=' + WBX.id); if (base === 'map') q.push('b=map'); if (LANG === 'en') q.push('l=en');
  history.replaceState(null, '', location.pathname + location.search + '#' + q.join('&')); }
function writeHash() { clearTimeout(hashT); hashT = setTimeout(hashNow, 300); }
map.on('moveend', writeHash);
function applyHash(h) { hashReady = true;
  const c = (h.get('c') || '').split(',').map(Number), hasCam = c.length >= 3 && c.slice(0, 3).every(Number.isFinite);
  const p = h.get('p'), s = +h.get('s'), wb = +h.get('wb');
  if (h.get('b') === 'map') setBase('map');
  if (wb) { WBX.setOpen(true); WBX.select(wb); }
  if (hasCam) map.jumpTo({center: [c[0], c[1]], zoom: c[2], pitch: c[3] || 0, bearing: c[4] || 0});
  if (STORY_ENABLED && s >= 1 && s <= STORY.length) { if (!hasCam) map.jumpTo(HOME); setStory(true, s - 1); return; }
  if (p && POIS.some(q => q.id === p)) { if (!hasCam) map.jumpTo(HOME); openInfo(p, !hasCam); return; }
  if (!hasCam) { if (!IS_TEST) setTimeout(() => map.flyTo({...HOME, duration: 4200, curve: 1.2, essential: true}), 400); else map.jumpTo(HOME); }
  writeHash(); }
async function shareView() { clearTimeout(hashT); hashNow(); const url = location.href;
  try { if (navigator.share && COARSE) { await navigator.share({title: tx(UI.title), url}); return; }
    await navigator.clipboard.writeText(url); toast(tx(UI.copied)); }
  catch (e) { if (e && e.name === 'AbortError') return; toast(tx(UI.copyFail) + ' ' + url); } }
$('shareBtn').onclick = shareView;

// Esri World Imagery Wayback: the same panel as before, the old photo now blends into the 3D ground
const WB_URL = id => `https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/${id}/{z}/{y}/{x}`;
const NOW_D = '2023-02-21';
const WBX = (() => { const st = {id: null, op: 1, hide3d: true, open: false}; const el = $('wb');
  const fmtYear = (d, L) => String(L === 'th' ? +d.slice(0, 4) + 543 : +d.slice(0, 4));
  function render() { const L = LANG;
    el.innerHTML = `<div class="wb-h"><b>🕰 ${tx(UI.wbTitle)}</b><button class="x" aria-label="close">×</button></div>
      <div class="wb-line">${WB.map(r => `<button data-id="${r.id}" class="${st.id === r.id ? 'on' : ''}" title="${fmtDate(r.d, L)} · ${r.src}"><i></i><b>${fmtYear(r.d, L)}</b><span>${fmtDate(r.d, L).split(' ')[0]}</span></button>`).join('')}
        <button data-id="" class="now ${st.id ? '' : 'on'}" title="${fmtDate(NOW_D, L)} · Maxar"><i></i><b>${tx(UI.wbNow)}</b><span>${fmtDate(NOW_D, L)}</span></button></div>
      <div class="wb-c"><label>${tx(UI.wbBlend)} <input type="range" id="wbOp" min="0" max="100" value="${Math.round(st.op * 100)}" ${st.id ? '' : 'disabled'}></label>
        <label><input type="checkbox" id="wbHide" ${st.hide3d ? 'checked' : ''}> ${tx(UI.wbHide3d)}</label></div>
      <div class="wb-n">${tx(UI.wbNote)}</div>`;
    el.querySelector('.x').onclick = () => setOpen(false);
    el.querySelectorAll('.wb-line button').forEach(b => b.onclick = () => select(b.dataset.id ? +b.dataset.id : null));
    $('wbOp').oninput = e => { st.op = e.target.value / 100; GROUND?.setWaybackOpacity(st.op); };
    $('wbHide').onchange = e => { st.hide3d = e.target.checked; if (st.id) set3d(!st.hide3d); }; }
  function select(id) { st.id = WB.some(r => r.id === id) ? id : null;
    if (st.id) { if (base !== 'sat') setBase('sat'); GROUND?.setWayback(WB_URL(st.id), st.op); set3d(!st.hide3d); } else { GROUND?.setWayback(null); set3d(true); }
    document.body.classList.toggle('wbOn', !!st.id); render(); renderAtt(); writeHash(); }
  function setOpen(on) { st.open = on; el.classList.toggle('open', on); document.body.classList.toggle('wbOpen', on); $('wbBtn').classList.toggle('on', on); if (on) render(); else if (st.id) select(null); }
  $('wbBtn').onclick = () => setOpen(!st.open);
  return {select, setOpen, get id() { return st.id; }, render: () => { if (st.open) render(); }, att: () => st.id ? tx(UI.wbAtt) + ` (${fmtDate(WB.find(r => r.id === st.id).d, LANG)}, ${WB.find(r => r.id === st.id).src})` : ''};
})();
if (PWA && 'serviceWorker' in navigator && !IS_TEST && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(r => { if (!r.active) navigator.serviceWorker.ready.then(() => { try { if (!localStorage.getItem('s25_offline3')) { localStorage.setItem('s25_offline3', '1'); toast(tx(UI.offlineReady)); } } catch (e) {} }); }).catch(e => console.warn('sw', e)); }
const offlineSwitch = () => { if (base === 'sat') { setBase('map'); toast(tx(UI.offlineNow)); } };
window.addEventListener('offline', offlineSwitch); if (navigator.onLine === false) map.once('load', offlineSwitch);

/* ---------- life layer, orbit, animation clock ---------- */
let lifeT = 0, lifeLast = 0, lifeOn3d = true;
if (matchMedia('(prefers-reduced-motion: reduce)').matches) $('L_life').checked = false;
function lifeVis(on3d = lifeOn3d) { lifeOn3d = on3d; if (!LIFE) return; const v = on3d && $('L_life').checked; LIFE.group.visible = v; if (!v) { LIFE.reset(); map.triggerRepaint(); } }
$('L_life').onchange = () => lifeVis();
function renderQuality() { const el = $('qSeg'); if (!el) return; if (COARSE || EMBED) { el.parentElement.style.display = 'none'; return; }
  el.innerHTML = [['mid', UI.qMid], ['high', UI.qHigh]].map(([k, t]) => `<button type="button" data-q="${k}" class="${QUALITY === k ? 'on' : ''}">${tx(t)}</button>`).join('');
  $('qNote').textContent = tx(UI.qNote); el.querySelectorAll('button').forEach(b => b.onclick = () => { if (b.dataset.q === QUALITY) return;
    try { localStorage.setItem('s25_quality3', b.dataset.q); } catch (e) {} toast(tx(UI.qWait)); const u = new URL(location.href);
    setTimeout(() => { if (u.searchParams.has('q')) { u.searchParams.delete('q'); location.href = u.href; } else location.reload(); }, 300); }); }
const ANIM = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let animT = 0, lastInput = performance.now();
const KIOSK = /[?&]kiosk=1/.test(location.search), IDLE_MS = KIOSK ? 20e3 : 30e3;
for (const ev of ['pointerdown', 'wheel', 'touchstart', 'keydown']) addEventListener(ev, () => { lastInput = performance.now(); }, {passive: true});
let orbSpeed = 0;
map.onFrame((now, dt) => {
  if (!THREE_L || document.hidden || map.getZoom() < 14.5) { orbSpeed = 0; lifeLast = now; return; }
  orbitStep(now, dt);
  if (now - lifeLast < 33) return; const d = Math.min(.2, (now - lifeLast) / 1000); lifeLast = now;
  const lifeOn = LIFE && LIFE.group.visible;
  if (ANIM) { animT += d; WIND.uTime.value = animT; }
  if (lifeOn) { lifeT = (lifeT + d) % LOOP; lifeWeather(); LIFE.update(lifeT, d); AMB?.update(animT); lifeFollow(); }
  if (WATER) { const c = map.camera.position; WATER.U.uCam.value.set(c.x, c.y, c.z); }
  if (ANIM || lifeOn || ORBIT) map.triggerRepaint(); });
const ORBIT_SPEED = 3.5, IDLE_SPEED = 1.5;
function orbitStep(now, dt) {
  const idle = ANIM && !(EMBED && !KIOSK) && !FOLLOW && now - lastInput >= IDLE_MS && map.getPitch() >= 20;
  const target = ORBIT ? ORBIT_SPEED : idle ? IDLE_SPEED : 0;
  orbSpeed += (target - orbSpeed) * Math.min(1, dt * 1.8); if (orbSpeed < .02 && target === 0) { orbSpeed = 0; return; }
  if (map.isMoving() && !ORBIT && !idle) return; map.S.bearing = ((map.S.bearing + dt * orbSpeed + 540) % 360) - 180; map.triggerRepaint(); }
function setOrbit(on) { ORBIT = on; const b = $('orbitBtn'); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); orbitLabel(); }
  if (on) { if (FOLLOW) FOLLOW = null; if (view === '2d') setView('25'); else if (map.getPitch() < 35) map.easeTo({pitch: 58, duration: 900}); } }
function orbitLabel() { const b = $('orbitBtn'); if (b) { b.innerHTML = (ORBIT ? '⏸' : '⟳') + '<span> ' + tx(ORBIT ? UI.orbitStop : UI.orbit) + '</span>'; b.title = tx(ORBIT ? UI.orbitStop : UI.orbitTitle); } }
$('orbitBtn').onclick = () => setOrbit(!ORBIT);
for (const ev of ['pointerdown', 'wheel', 'touchstart']) map.getCanvas().addEventListener(ev, () => { orbSpeed = 0; if (ORBIT) setOrbit(false); }, {passive: true});

// fixed midday light in Ban Saladin (community decision Dec 2026): sun direction from the real sun position at noon today; sky, haze and imagery tone from the palette
function applyTime() { if (!THREE_L) return;
  const {az, el} = sunPos(bangkokAt(12)), P = PAL = paletteAt(el), r = Math.PI / 180, lEl = Math.max(el, 6);
  map.setSun(new THREE.Vector3(Math.sin(az * r) * Math.cos(lEl * r), Math.sin(lEl * r), -Math.cos(az * r) * Math.cos(lEl * r)));
  map.sun.color.set(P.sun); map.sun.intensity = P.si * (RAIN_ON ? 1 : 1.9); map.hemi.color.set(P.hs); map.hemi.groundColor.set(P.hg); map.hemi.intensity = P.hi * .22;
  map.scene.fog.color.set(P.hor).lerp(new THREE.Color('#dfe9f1'), .5);
  if (WATER) { const U = WATER.U, d = map.sun.position.clone().sub(map.sun.target.position).normalize(); U.uSun.value.copy(d); U.uSunCol.value.set(P.sun).multiplyScalar(Math.min(1, P.si)); U.uSky.value.set(P.sky); U.uHor.value.set(P.hor); U.uAmb.value = Math.min(1, .3 + P.hi * .55); U.uNight.value = P.win; }
  applyLook(); map.triggerRepaint(); }
// imagery tone: the aerial photo already contains sunlight and shadows, so it is lit more gently than the 3D models and slightly de-saturated, as the MapLibre version did
function applyLook() { if (!GROUND) return; const P = PAL || {sb: 1, ss: -.08};
  GROUND.setLook(base === 'sat' ? {tint: [.97 * P.sb, .97 * P.sb, .95 * P.sb], sat: 1 + P.ss} : {tint: [.9, .91, .88], sat: 1.05}); }
function introFlight() { if (EMBED || IS_TEST || !ANIM || location.hash.length > 2) return; try { if (sessionStorage.getItem('s25_intro3')) return; sessionStorage.setItem('s25_intro3', '1'); } catch (e) {}
  map.jumpTo({center: LL(380, -60), zoom: 15.3, pitch: 72, bearing: -100}); map.flyTo({...HOME, duration: 9000, curve: 1.15, essential: false}); }
const RAIN_Q = new URLSearchParams(location.search).get('rain');
function lifeWeather() { const on = RAIN_Q === '1' ? true : RAIN_Q === '0' ? false : !!(LIVE.ok && LIVE.rain24 > 0);
  if (on !== LIFE.raining) { LIFE.setRain(on); document.body.classList.toggle('raining', on); RAIN_ON = on; WIND.uGust.value = on ? 1.9 : 1; applyTime(); }
  if (on) LIFE.setRainCenter(map.getLocal()); }
// click: a tour boat or the coach (follow it), the royal land plan (popup), or empty ground (stop following)
let FOLLOW = null;
function lifeFollow() { if (!FOLLOW) return; const o = LIFE.track().find(q => q.key === FOLLOW);
  if (!o || !o.visible) { FOLLOW = null; toast(tx(UI.followEnd)); return; }
  map.jumpTo({local: [o.x, o.y]}); }
const rc = new THREE.Raycaster();
map.on('click', e => {
  if (LIFE && LIFE.group.visible) { let best = null, bd = 46;
    for (const o of LIFE.track()) { if (!o.visible) continue; const p = map.projectLocal(o.x, o.y), d = Math.hypot(p.x - e.point.x, p.y - e.point.y); if (d < bd) { bd = d; best = o; } }
    if (best) { FOLLOW = best.key; toast(tx(best.kind === 'bus' ? UI.followBus : UI.followBoat)); return; } else if (FOLLOW) FOLLOW = null; }
  if (ROYAL?.visible) { rc.setFromCamera(new THREE.Vector2(e.point.x / map.width * 2 - 1, -(e.point.y / map.height) * 2 + 1), map.camera);
    const h = rc.intersectObjects(ROYAL.children.filter(c => c.isMesh), false)[0]; if (h) { royalPopup(h.object, [h.point.x, -h.point.z]); return; } closePopup(); } });
map.on('dragstart', () => { if (FOLLOW) { FOLLOW = null; toast(tx(UI.followEnd)); } });
map.onHover(p => { if (!ROYAL?.visible) { map.getCanvas().style.cursor = ''; return; } rc.setFromCamera(new THREE.Vector2(p[0] / map.width * 2 - 1, -(p[1] / map.height) * 2 + 1), map.camera);
  map.getCanvas().style.cursor = rc.intersectObjects(ROYAL.children.filter(c => c.isMesh), false).length ? 'pointer' : ''; });
if (EMBED) {
  addEventListener('message', e => { const d = e.data || {};
    if (d.kind === 'lang' && (d.lang === 'th' || d.lang === 'en') && d.lang !== LANG) { LANG = d.lang; renderUI(); }
    if (d.kind === 'poi' && POIS.some(q => q.id === d.id)) { const go = () => openInfo(d.id, true); map.loaded() ? go() : map.once('load', go); }
    if (d.kind === 'home') map.flyTo({...HOME, duration: 1500}); });
  try { parent.postMessage({kind: 'ready'}, '*'); } catch (e) {}
}
const compact = () => document.body.classList.toggle('compact', map.getZoom() < 17.3); map.on('zoomend', compact); map.on('load', compact);
// ?fps=1: frame rate and draw calls in the corner (to compare computers)
if (/[?&]fps=1/.test(location.search)) { const el = document.createElement('div'); el.style.cssText = 'position:fixed;right:60px;bottom:34px;z-index:9;background:rgba(0,0,0,.6);color:#fff;font:12px monospace;padding:4px 8px;border-radius:6px'; document.body.appendChild(el);
  let n = 0, t0 = performance.now(); map.on('render', () => n++); map.onFrame(() => map.triggerRepaint());
  // which graphics chip the browser is really using (laptops often run the browser on the built-in Intel/AMD chip instead of the NVIDIA card)
  let gpu = ''; try { const gl = map.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); gpu = gpu.replace(/^ANGLE \(|\)$/g, '').replace(/Direct3D.*$/, '').replace(/\(0x[0-9a-f]+\)/gi, '').trim(); } catch (e) {}
  el.title = gpu;
  setInterval(() => { const t = performance.now(), i = map.renderer.info.render; el.textContent = `${Math.round(n * 1000 / (t - t0))} fps · ${i.calls} draws · ${(i.triangles / 1e6).toFixed(1)}M tri · ${QUALITY} · ${gpu}`; n = 0; t0 = t; }, 1000); }
renderUI(); loadLive(); setInterval(loadLive, 10 * 60e3);
loadScene().catch(e => { console.error(e); $('loading').textContent = (LANG === 'th' ? 'โหลดฉากไม่สำเร็จ: ' : 'Could not load the scene: ') + (e.message || e); });
window.S25 = {LL, toLocal, map, get REFL() { return REFL; }, get CLOUDS() { return CLOUDS; }, get THREE_L() { return THREE_L; }, get WATER() { return WATER; }, get GROUND() { return GROUND; }, WIND, get LIFE() { return LIFE; }, get TREES() { return TREES; }, HARVESTER,
  openInfo, setBase, setView, goTo, POIS, HOME, camFor, LIVE, WBX, applyHash, hashNow, treeLOD,
  lifeAt: (t, dt = 0) => { lifeT = t; LIFE.update(t, dt); map.triggerRepaint(); },
  fakeLive: wl => { const t = Date.now(); Object.assign(LIVE, {ok: true, t, wl, temp: 31, hum: 60, rain24: 0, series: Array.from({length: 30}, (_, i) => [t - (29 - i) * 3600e3, wl - .08 * Math.cos(i / 4)])}); renderLive(); }};
