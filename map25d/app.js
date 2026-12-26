// Ban Saladin 2.5D — tilted map prototype (MapLibre GL JS, no build step)
import * as maplibregl from './lib/maplibre-gl.mjs';
import {UI, POIS, TOUR, PHOTO_SPOTS, STATION} from './content.js?v=20261240';
import {createThreeLayer, buildRoofs} from './scene3d.js?v=20261245';
import {buildTrees, CANOPY_R} from './trees.js?v=20261236';
import {buildHouseDetails, roofTexture} from './houses.js?v=20261229';
import {buildDryers} from './dryer.js?v=20261233';
import {buildHarvester} from './boat.js?v=20261237';
import {buildMuseumArea, buildOpenSheds, buildWorkYard, buildPavilionArea, buildLearningCentre, buildToiletBlocks} from './museum.js?v=20261242';
import {buildNetHouses} from './greenhouse.js?v=20261242';
import {buildPiers} from './piers.js?v=20261245';
import {buildModels} from './models.js?v=20261243';
import {classify} from './gauge.js?v=20261227';
import {initWayback, initRadar} from './extras.js?v=20261228';

const $ = id => document.getElementById(id);
const EMBED = /[?&]embed=1/.test(location.search) || /[?&]embed=1/.test(location.hash);   // shown inside the community website (tab 4): no title bar, list, language or share buttons
const STORY_ENABLED = false;   // the story mode is still being developed: hidden until it is ready (community decision Dec 2026)
const PWA = !EMBED && !/\/map25d\//.test(location.pathname);   // inside the website its own service worker looks after the cache
if (EMBED) document.documentElement.classList.add('embed');
if (!STORY_ENABLED) document.documentElement.classList.add('nostory');
const HASH0 = new URLSearchParams(location.hash.slice(1)); // shared-link state: c=lng,lat,zoom,pitch,bearing p=place s=chapter f=photo wb=imagery b=map l=en
let LANG = HASH0.get('l') === 'en' ? 'en' : HASH0.get('l') === 'th' ? 'th' : new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : EMBED ? 'th' : (() => { try { return localStorage.getItem('s25_lang') || 'th'; } catch (e) { return 'th'; } })();
const tx = o => (o && (o[LANG] ?? o.th)) || '';
const IS_TEST = /[?&]test=1/.test(location.search);
const V = Date.now(); // cache-buster for data files (the prototype changes often)

/* ---------- local metres (x east, y north from the museum) <-> lon/lat ---------- */
// same affine as the 3D prototype (UTM 47N fitted around the museum, max error ~4 cm)
const G = {lon0: 100.2734926, lat0: 13.8079695, cx: [108103.13521344001, -586.2574954008774], cy: [572.9310523519313, 110617.62449322453]};
const DET = G.cx[0] * G.cy[1] - G.cx[1] * G.cy[0];
const LL = (x, y) => [G.lon0 + (G.cy[1] * x - G.cx[1] * y) / DET, G.lat0 + (-G.cy[0] * x + G.cx[0] * y) / DET];
const toLocal = (lng, lat) => { const a = lng - G.lon0, b = lat - G.lat0; return [G.cx[0] * a + G.cx[1] * b, G.cy[0] * a + G.cy[1] * b]; };
const K = 76010; // metres per pixel at zoom 0 (512 px tiles) at this latitude
const mpx = m => ['interpolate', ['exponential', 2], ['zoom'], 12, m * 2 ** 12 / K, 22, m * 2 ** 22 / K];
const fc = features => ({type: 'FeatureCollection', features});
const poly = (ring, props) => ({type: 'Feature', geometry: {type: 'Polygon', coordinates: [[...ring.map(([x, y]) => LL(x, y)), LL(...ring[0])]]}, properties: props});
const rect = (cx, cy, w, l, props) => poly([[cx - w / 2, cy - l / 2], [cx + w / 2, cy - l / 2], [cx + w / 2, cy + l / 2], [cx - w / 2, cy + l / 2]], props);

/* ---------- map style ---------- */
const gcls = g => g === 'lotus' || g === 'farm' ? ' ' + g : ''; // badge colour per group
const MAPONLY = ['lc', 'water', 'ditch', 'lotus', 'roads', 'rail', 'rail-tie', 'promenade', 'lpath'];
const ROYAL_COL = {'ที่ดินพระราชทาน': '#2e9e6b', 'พื้นที่กันออกเป็นที่ชุมชน': '#e0a43a', 'ที่ดินเอกชน ให้เกษตรกรเช่า': '#7d6bd6', 'ที่ดินโอนกรรมสิทธิ์แล้ว': '#d65b7c', 'ที่ดินเกษตรกรเช่าซื้อ': '#3f8fd6'};
const royalColor = ['match', ['get', 'class_th'], ...Object.entries(ROYAL_COL).flat(), '#999'];
const style = {
  version: 8,
  sources: {
    sat: {type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19},
    lc: {type: 'geojson', data: 'data/landcover.geojson?v=' + V}, water: {type: 'geojson', data: 'data/water.geojson?v=' + V},
    roads: {type: 'geojson', data: 'data/roads.geojson?v=' + V}, rail: {type: 'geojson', data: 'data/rail.geojson?v=' + V},
    lines: {type: 'geojson', data: 'data/lines.geojson?v=' + V}, flat3d: {type: 'geojson', data: 'data/flat3d.geojson?v=' + V},
    bld: {type: 'geojson', data: 'data/buildings.geojson?v=' + V}, royal: {type: 'geojson', data: 'data/royal_land.geojson?v=' + V},
  },
  sky: {'sky-color': '#8fc3e8', 'horizon-color': '#eef3f1', 'fog-color': '#eef3f1', 'sky-horizon-blend': .55, 'horizon-fog-blend': .6, 'fog-ground-blend': .8, 'atmosphere-blend': 0},
  light: {anchor: 'map', position: [1.3, 235, 42], color: '#fff7ea', intensity: .42},
  layers: [
    {id: 'bg', type: 'background', paint: {'background-color': '#e3e9da'}},
    {id: 'sat', type: 'raster', source: 'sat', paint: {'raster-saturation': -.08, 'raster-contrast': .04, 'raster-fade-duration': 200}},
    {id: 'lc', type: 'fill', source: 'lc', layout: {visibility: 'none'}, paint: {'fill-color': ['match', ['get', 'k'], 'plaza', '#c97a68', 'promenade', '#c98a72', 'field', '#d3e4b0', 'garden', '#c7dfb0', 'dyke', '#bcd69a', '#e8edde']}},
    {id: 'water', type: 'fill', source: 'water', filter: ['in', ['get', 'k'], ['literal', ['canal', 'pond']]], layout: {visibility: 'none'}, paint: {'fill-color': '#6c9d97'}},
    // small farm ditches (map mode only, like the other water layers)
    {id: 'ditch', type: 'fill', source: 'water', filter: ['==', ['get', 'k'], 'ditch'], layout: {visibility: 'none'}, paint: {'fill-color': '#5f938d', 'fill-opacity': .92}},
    {id: 'roads', type: 'fill', source: 'roads', layout: {visibility: 'none'}, paint: {'fill-color': ['match', ['get', 'k'], 'maj', '#ffffff', '#fbf8f0'], 'fill-outline-color': '#d4ccba'}},
    {id: 'rail', type: 'line', source: 'rail', layout: {visibility: 'none'}, paint: {'line-color': '#6f747c', 'line-width': mpx(2.2)}},
    {id: 'rail-tie', type: 'line', source: 'rail', layout: {visibility: 'none'}, paint: {'line-color': '#f4f4f0', 'line-width': mpx(.9), 'line-dasharray': [2, 2]}},
    {id: 'promenade', type: 'line', source: 'lines', filter: ['==', ['get', 'k'], 'promenade'], layout: {visibility: 'none'}, paint: {'line-color': '#c97a68', 'line-width': mpx(2.8)}},
    {id: 'lpath', type: 'line', source: 'lines', filter: ['==', ['get', 'k'], 'path'], layout: {visibility: 'none', 'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': '#dccb9e', 'line-width': mpx(2)}},
    {id: 'royal-fill', type: 'fill', source: 'royal', layout: {visibility: 'none'}, paint: {'fill-color': royalColor, 'fill-opacity': .38}},
    {id: 'royal-line', type: 'line', source: 'royal', layout: {visibility: 'none'}, paint: {'line-color': '#ffffff', 'line-width': 1.2, 'line-opacity': .85}},
    {id: 'flat3d', type: 'fill-extrusion', source: 'flat3d', paint: {'fill-extrusion-color': ['get', 'col'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'h']}},
    {id: 'bld', type: 'fill-extrusion', source: 'bld', filter: ['all', ['!', ['has', 'pav']], ['!', ['in', ['get', 'k'], ['literal', ['dryer', 'museum', 'cafe', 'openshed', 'hoop', 'workshed', 'pavilion', 'kiosk', 'learning', 'toiletpair', 'nethouse', 'pier']]]]],
      paint: {'fill-extrusion-color': ['get', 'wall'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'eave'], 'fill-extrusion-vertical-gradient': true}},
  ],
};

/* ---------- map ---------- */
const HOME = {center: LL(-105, 185), zoom: 16.55, pitch: 58, bearing: -28};
const map = new maplibregl.Map({container: 'map', style, center: LL(-105, 185), zoom: 14.6, pitch: 0, bearing: 0, maxPitch: 85, minZoom: 13, maxZoom: 21,
  maxBounds: [LL(-3200, -3200), LL(3200, 3200)], attributionControl: false, canvasContextAttributes: {antialias: !IS_TEST, preserveDrawingBuffer: IS_TEST}});
map.addControl(new maplibregl.NavigationControl({visualizePitch: true}), 'bottom-right');
window.MAP = map;

// lotus-field fill pattern (map mode): leaves and a few flowers on dark water
function lotusPattern() { const s = 64, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  g.fillStyle = '#4f7f5a'; g.fillRect(0, 0, s, s); let seed = 3; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 26; i++) { const x = r() * s, y = r() * s, rad = 4 + r() * 5; g.fillStyle = `hsl(${88 + r() * 20},${40 + r() * 20}%,${34 + r() * 14}%)`; g.beginPath(); g.arc(x, y, rad, .3, Math.PI * 2 - .1); g.lineTo(x, y); g.fill(); }
  for (let i = 0; i < 4; i++) { g.fillStyle = '#f3a6c4'; g.beginPath(); g.arc(r() * s, r() * s, 1.8, 0, 7); g.fill(); }
  return g.getImageData(0, 0, s, s); }

let satOK = false, satFail = 0, base = 'sat';
function setBase(b) { base = b; if (b === 'map' && WBX?.id) WBX.select(null); if (!map.getLayer('lotus')) return setTimeout(() => setBase(b), 200); map.setLayoutProperty('sat', 'visibility', b === 'sat' ? 'visible' : 'none'); MAPONLY.forEach(id => map.setLayoutProperty(id, 'visibility', b === 'map' ? 'visible' : 'none'));
  map.setPaintProperty('bg', 'background-color', b === 'sat' ? '#2f3a2c' : '#e3e9da'); for (const id of ['bld-shadow', 'tree-shadow']) if (map.getLayer(id)) map.setPaintProperty(id, id === 'bld-shadow' ? 'fill-opacity' : 'circle-opacity', b === 'sat' ? .13 : .2); document.querySelectorAll('#baseSeg button').forEach(x => x.classList.toggle('on', x.dataset.b === b)); renderAtt(); writeHash(); }
let THREE_L = null, TREES = null;
// the water-hyacinth harvester boat, moored in the canal south of the market roof (position marked by the community)
const HARVESTER = {x: 42, y: -29.9, heading: Math.PI - .088};   // alongside the south edge of the eastern market raft
/* soft ground shadows (sun from the south-west, as the 3D light): trees as blurred discs, buildings as their footprint swept away from the sun */
const SH = [Math.sin(55 * Math.PI / 180), Math.cos(55 * Math.PI / 180)];
function hull(pts) { pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1)); }
function addShadows(bf, tj) {
  const bs = bf.filter(f => f.properties.rect).map(f => { const p = f.properties, len = (p.eave + (p.h - p.eave) * .5) * .55, r = p.rect;
    const h = hull(r.concat(r.map(([x, y]) => [x + SH[0] * len, y + SH[1] * len]))); return poly(h, {}); });
  const ts = tj.map(([x, y, s, h]) => ({type: 'Feature', geometry: {type: 'Point', coordinates: LL(x + SH[0] * h * .3, y + SH[1] * h * .3)}, properties: {r: Math.round(CANOPY_R[s] * h * 9.5) / 10}}));
  map.addSource('bshadow', {type: 'geojson', data: fc(bs)}); map.addSource('tshadow', {type: 'geojson', data: fc(ts)});
  map.addLayer({id: 'bld-shadow', type: 'fill', source: 'bshadow', paint: {'fill-color': '#12241a', 'fill-opacity': .2, 'fill-antialias': false}}, 'royal-fill');
  map.addLayer({id: 'tree-shadow', type: 'circle', source: 'tshadow', paint: {'circle-color': '#12241a', 'circle-opacity': .2, 'circle-blur': .55, 'circle-pitch-alignment': 'map', 'circle-pitch-scale': 'map',
    'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 12, ['*', ['get', 'r'], 2 ** 12 / K], 22, ['*', ['get', 'r'], 2 ** 22 / K]]}}, 'royal-fill'); }
// detailed tree models near the camera, light ones further away
function treeLOD() { if (!TREES) return; const c = map.getCenter(), [cx, cy] = toLocal(c.lng, c.lat); let fx = cx, fy = cy;
  try { const k = map.getFreeCameraOptions().position.toLngLat(), [kx, ky] = toLocal(k.lng, k.lat); fx += (kx - cx) * .4; fy += (ky - cy) * .4; } catch (e) {}
  TREES.update(fx, fy, Math.min(900, Math.max(70, 260 * 2 ** (17.5 - map.getZoom())))); THREE_L.repaint(); }
let lodT = 0; map.on('move', () => { const t = performance.now(); if (t - lodT > 350) { lodT = t; treeLOD(); } }); map.on('moveend', treeLOD);
map.on('data', e => { if (e.sourceId === 'sat' && e.tile) satOK = true; });
map.on('error', e => { if (e.sourceId === 'sat' || /arcgisonline/.test(e.error?.message || '')) { satFail++; if (!satOK && satFail > 4 && base === 'sat') { setBase('map'); toast(tx(UI.satErr)); } } else console.warn(e.error?.message || e); });

map.on('load', async () => {
  map.addImage('lotusPat', lotusPattern(), {pixelRatio: 2});
  map.addLayer({id: 'lotus', type: 'fill', source: 'water', filter: ['==', ['get', 'k'], 'lotus'], layout: {visibility: 'none'}, paint: {'fill-pattern': 'lotusPat'}}, 'roads');
  setBase('sat');
  // roofs, trees (and later landmark models) are drawn by Three.js in a custom layer sharing the map's depth buffer
  const [bj, tj, lm] = await Promise.all(['data/buildings.geojson', 'data/trees.json', 'data/landmarks.json'].map(u => fetch(u + '?v=' + V).then(r => r.json())));
  THREE_L = createThreeLayer(maplibregl, LL); THREE_L.groups.roofs.add(buildRoofs(bj.features, roofTexture()), buildHouseDetails(bj.features, toLocal));
  TREES = buildTrees(tj, {hiBudget: matchMedia('(pointer:coarse)').matches ? 1800 : 4500}); THREE_L.groups.trees.add(TREES.group);
  addShadows(bj.features, tj);
  const byK = k => bj.features.filter(f => f.properties.k === k);
  THREE_L.groups.models.add(buildModels({sheds: byK('shed'), sala: byK('lotusSala')[0], hut: byK('lotusHut')[0], lotus: lm.lotus, tele: lm.tele, teleRail: lm.teleRail, bridge: lm.bridge, roadBridges: lm.roadBridges}));
  THREE_L.groups.models.add(buildDryers(byK('dryer')), buildMuseumArea(roofTexture()), buildOpenSheds(byK('openshed'), bj.features.filter(f => f.properties.porch), roofTexture()),
    buildDryers(byK('hoop'), {curb: .15, wall: 1.9, rise: 1.6, racks: false, skirt: 1, ribStep: 1.5, opacity: .5, color: 0xf6f8f8}), buildWorkYard(byK('workshed'), roofTexture(), {heap: [47.6, 8.8], excavator: [50.6, 6.4, 2.79], bins: [60.4, -3.6, 0]}),
    buildPavilionArea(byK('pavilion'), byK('kiosk'), [{at: [-6.9, -4.0]}]),
    buildLearningCentre(byK('learning'), [[[-47.2, 52], [-47.9, 33.5]], [[-47.9, 33.5], [-51.6, 7.0]]]),
    buildHarvester(HARVESTER), buildToiletBlocks(byK('toiletpair')), buildNetHouses(byK('nethouse')), buildPiers(byK('pier')));
  map.addLayer(THREE_L.layer); treeLOD();
  addPhotoSpots();
  map.on('click', 'royal-fill', royalPopup); map.on('mouseenter', 'royal-fill', () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', 'royal-fill', () => map.getCanvas().style.cursor = '');
  $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 700);
  applyHash(HASH0);
});

/* ---------- places: markers, list, info ---------- */
const markers = [];
function buildMarkers() { markers.forEach(m => m.remove()); markers.length = 0;
  for (const p of POIS) { const el = document.createElement('div'); el.className = 'poi' + (p.live ? ' tele' : '');
    el.innerHTML = `<span class="n${gcls(p.group)}">${p.n}</span><span class="lbl">${tx(p.t)}</span>${p.live ? '<span class="wlTag" id="wlTag"></span>' : ''}`;
    el.onclick = ev => { ev.stopPropagation(); openInfo(p.id, true); };
    const m = new maplibregl.Marker({element: el, anchor: 'bottom-left', offset: [-14, 0]}).setLngLat(LL(p.at[0], p.at[2])).addTo(map); m.poi = p; markers.push(m); } }
function camFor(v, maxPitch = 76) { const [c, t] = v; const o = map.calculateCameraOptionsFromTo(new maplibregl.LngLat(...LL(c[0], c[2])), Math.max(c[1], 2), new maplibregl.LngLat(...LL(t[0], t[2])), t[1]);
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

/* ---------- royal land plan (no personal data: land type, zone, plot, area) ---------- */
function royalPopup(e) { const f = e.features[0].properties; const cls = LANG === 'th' ? f.class_th : (UI.royalCls[f.class_th] || f.class_th);
  new maplibregl.Popup({closeButton: true, maxWidth: '260px'}).setLngLat(e.lngLat).setHTML(`<b>${cls}</b><br>${tx(UI.zone)}: ${f.zone || '–'} · ${tx(UI.plot)} ${f.plot || '–'}<br>${tx(UI.area)}: ${f.area_rnw || '–'} ${tx(UI.rai)}`).addTo(map); }
function renderLegend() { $('legend').innerHTML = `<b>${tx(UI.royalLegend)}</b>` + Object.entries(ROYAL_COL).map(([k, c]) => `<div><i style="background:${c}"></i>${LANG === 'th' ? k : UI.royalCls[k]}</div>`).join(''); }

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
function renderLive() { const el = $('live'), tag = $('wlTag'); const f = (v, n = 1) => v == null ? '–' : (+v).toFixed(n);
  if (!LIVE.ok) { el.innerHTML = `<div class="lv-h">${tx(UI.live)}</div><div class="lv-off">${tx(UI.offline)}</div>`; if (tag) tag.classList.remove('on'); }
  else { const d = new Date(LIVE.t); const hh = d.toLocaleTimeString(LANG === 'th' ? 'th-TH' : 'en-GB', {hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok'}); const dd = d.toLocaleDateString(LANG === 'th' ? 'th-TH' : 'en-GB', {day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok'});
    const k = classify(LIVE.wl, STATION);
    const st = k ? `<div class="lv-st"><span class="pill" style="background:${k.level.c}">${tx(k.level)}</span> ${Math.round(k.pct)}% ${tx(UI.fullness)} · ${Math.abs(k.toBank).toFixed(2)} ${LANG === 'th' ? 'ม.' : 'm'} ${k.toBank >= 0 ? tx(UI.belowBank) : tx(UI.aboveBank)}</div>` : '';
    el.innerHTML = `<div class="lv-h"><span class="dot"></span>${tx(UI.live)}</div>${st}<div class="lv-g">
      <div><b>${f(LIVE.wl, 2)}</b><i>${tx(UI.wl)} (${tx(UI.msl)})</i></div><div><b>${f(LIVE.rain24)}</b><i>${tx(UI.rain24)} (${LANG === 'th' ? 'มม.' : 'mm'})</i></div>
      <div><b>${f(LIVE.temp)}°</b><i>${tx(UI.temp)}</i></div><div><b>${f(LIVE.hum, 0)}%</b><i>${tx(UI.hum)}</i></div></div>${section(LIVE.wl)}${spark(LIVE.series)}<div class="lv-t">${tx(UI.updated)} ${dd} ${hh}</div>`;
    if (tag) { tag.textContent = `${f(LIVE.wl, 2)} ${tx(UI.msl)}${k ? ' · ' + tx(k.level) : ''}`; tag.style.background = k ? k.level.c : ''; tag.classList.add('on'); } }
  if (curInfo === 'telemetry' && $('liveIn')) $('liveIn').innerHTML = el.innerHTML;
  document.querySelectorAll('.ch-live').forEach(n => n.innerHTML = el.innerHTML); }

/* ---------- photo spots: where each photo was taken, and which way the camera faced ---------- */
const spotMarkers = []; let spotsOn = true;
function addPhotoSpots() {
  const cones = PHOTO_SPOTS.map(p => { const [c, t] = p.cam, a = Math.atan2(t[2] - c[2], t[0] - c[0]), hf = Math.atan(Math.tan(p.fov * Math.PI / 360) * 1.5), L = 22;
    const ring = [[c[0], c[2]]]; for (let k = 0; k <= 8; k++) { const b = a - hf + 2 * hf * k / 8; ring.push([c[0] + Math.cos(b) * L, c[2] + Math.sin(b) * L]); } ring.push([c[0], c[2]]);
    return {type: 'Feature', geometry: {type: 'Polygon', coordinates: [ring.map(([x, y]) => LL(x, y))]}, properties: {f: p.f}}; });
  map.addSource('spots', {type: 'geojson', data: {type: 'FeatureCollection', features: cones}});
  map.addLayer({id: 'spot-cone', type: 'fill', source: 'spots', paint: {'fill-color': '#f59e0b', 'fill-opacity': .18}});
  map.addLayer({id: 'spot-line', type: 'line', source: 'spots', paint: {'line-color': '#f59e0b', 'line-width': 1.5}});
  buildSpotMarkers(); }
function buildSpotMarkers() { spotMarkers.forEach(m => m.remove()); spotMarkers.length = 0;
  for (const p of PHOTO_SPOTS) { const el = document.createElement('button'); el.className = 'spot'; el.title = tx(p); el.setAttribute('aria-label', tx(p));
    el.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15"><path fill="#fff" d="M9 4l-1.8 2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4H9zm3 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>';
    el.onclick = ev => { ev.stopPropagation(); photoView(p); };
    const m = new maplibregl.Marker({element: el}).setLngLat(LL(p.cam[0][0], p.cam[0][2])).addTo(map); if (!spotsOn) el.style.display = 'none'; spotMarkers.push(m); } }
let curSpot = null;
function photoView(p) { curSpot = p.f; if (RADAR?.open) RADAR.setOpen(false); const o = camFor(p.cam, 82); map.flyTo({...o, duration: 2400, essential: true});
  const pc = $('photoCard'); pc.innerHTML = `<button class="x" id="pcX" aria-label="${tx(UI.close)}">×</button><img src="photos/${p.f}.jpg" alt="${tx(p)}"><div class="pc-b"><b>${tx(p)}</b><span>${tx(UI.approx)}</span>
    <label><input type="checkbox" id="pcOv"> ${tx(UI.overlay)}</label><input type="range" id="pcOp" min="10" max="90" value="55" disabled></div>`;
  pc.classList.add('open'); $('pcX').onclick = closePhoto;
  $('pcOv').onchange = e => { $('pcOp').disabled = !e.target.checked; const ov = $('photoOv'); ov.style.backgroundImage = `url(photos/${p.f}.jpg)`; ov.style.opacity = e.target.checked ? $('pcOp').value / 100 : 0; };
  $('pcOp').oninput = e => $('photoOv').style.opacity = e.target.value / 100; }
function closePhoto() { $('photoCard').classList.remove('open'); $('photoOv').style.opacity = 0; if (curSpot) { curSpot = null; writeHash(); } }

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
  if (on) { closeInfo(); closePhoto(); storyIdx = -1; renderStory(); setTimeout(() => { const n = document.querySelector(`#story .ch[data-i="${start}"]`); if (start > 0 && n) { goChapter(start, true); $('stScroll').style.scrollBehavior = 'auto'; $('stScroll').scrollTop = n.offsetTop - 20; $('stScroll').style.scrollBehavior = ''; } else goChapter(0); }, 50); } else { setAuto(false); storyObs?.disconnect(); markers.forEach(m => m.getElement().classList.remove('sel')); map.flyTo({...HOME, duration: 2200}); writeHash(); } }
document.addEventListener('keydown', e => { if (!storyOn || e.target.tagName === 'INPUT') return; if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); scrollToChapter(Math.min(STORY.length - 1, storyIdx + 1)); }
  if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); scrollToChapter(Math.max(0, storyIdx - 1)); } if (e.key === 'Escape') setStory(false); });

/* ---------- UI ---------- */
let view = '25';
function setView(v) { view = v; document.querySelectorAll('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  map.easeTo(v === '2d' ? {pitch: 0, bearing: 0, duration: 1200} : {pitch: HOME.pitch, bearing: map.getBearing() || HOME.bearing, duration: 1200}); }
function toast(msg) { const t = $('toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', 6000); }
function renderAtt() { $('att').textContent = (WBX?.id ? WBX.att() + ' · ' : '') + (base === 'sat' ? tx(UI.esri) + ' · ' : '') + tx(UI.attrib) + ' · MapLibre'; }
function renderUI() {
  document.documentElement.lang = LANG; $('ttl').textContent = tx(UI.title); $('tsub').textContent = tx(UI.sub); $('proto').textContent = tx(UI.proto);
  $('partsH').textContent = tx(UI.parts); $('lang').textContent = LANG === 'th' ? 'EN' : 'ไทย'; $('home').title = tx(UI.home);
  document.querySelector('[data-v="2d"]').textContent = tx(UI.v2d); document.querySelector('[data-v="25"]').textContent = tx(UI.v25);
  document.querySelector('[data-b="sat"]').textContent = tx(UI.baseSat); document.querySelector('[data-b="map"]').textContent = tx(UI.baseMap);
  for (const k of ['spots', 'bld', 'trees', 'royal', 'labels']) $('L_' + k).nextElementSibling.textContent = tx(UI.layers[k]);
  $('storyBtn').textContent = '▶ ' + tx(UI.story);
  $('plist').innerHTML = POIS.map(p => `<li><button data-id="${p.id}"><span class="n${gcls(p.group)}">${p.n}</span>${tx(p.t)}</button></li>`).join('');
  document.querySelectorAll('#plist button').forEach(b => b.onclick = () => openInfo(b.dataset.id, true));
  $('hint').textContent = matchMedia('(pointer:coarse)').matches ? tx(UI.hintTouch) : tx(UI.hint);
  $('wbBtn').innerHTML = '🕰<span> ' + tx(UI.wb) + '</span>'; $('rdBtn').innerHTML = '🌧<span> ' + tx(UI.radar) + '</span>'; $('shareBtn').innerHTML = '🔗<span> ' + tx(UI.shareShort) + '</span>';
  $('wbBtn').title = tx(UI.wbTitle); $('rdBtn').title = tx(UI.radarTitle); $('shareBtn').title = tx(UI.share); $('qrLink').textContent = '▦ ' + tx(UI.qr);
  WBX?.render(); RADAR?.relabel();
  buildMarkers(); if (map.getSource && map.getSource('spots')) buildSpotMarkers(); renderLegend(); renderLive(); renderAtt(); if (curInfo) openInfo(curInfo, false); if (storyOn) { const i = storyIdx; renderStory(); storyIdx = -1; scrollToChapter(i); } }
$('lang').onclick = () => { LANG = LANG === 'th' ? 'en' : 'th'; try { localStorage.setItem('s25_lang', LANG); } catch (e) {} renderUI(); writeHash(); };
$('home').onclick = () => { closeInfo(); map.flyTo({...HOME, ...(view === '2d' ? {pitch: 0, bearing: 0} : {}), duration: 2200}); };
document.querySelectorAll('#viewSeg button').forEach(b => b.onclick = () => setView(b.dataset.v));
document.querySelectorAll('#baseSeg button').forEach(b => b.onclick = () => setBase(b.dataset.b));
const vis = (ids, on) => ids.forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'));
// 3D on/off: layer checkboxes, and temporarily hidden while looking at old imagery
function set3d(on) { const b = on && $('L_bld').checked, t = on && $('L_trees').checked; vis(['bld', 'flat3d', 'bld-shadow'], b); vis(['tree-shadow'], t); if (THREE_L) { THREE_L.groups.roofs.visible = THREE_L.groups.models.visible = b; THREE_L.groups.trees.visible = t; THREE_L.repaint(); } }
const cur3d = () => set3d(!(WBX?.id && $('wbHide')?.checked));
$('L_bld').onchange = cur3d;
$('L_trees').onchange = cur3d;
$('L_royal').onchange = e => { vis(['royal-fill', 'royal-line'], e.target.checked); $('legend').classList.toggle('on', e.target.checked); };
$('layBtn').onclick = () => $('layers').classList.toggle('show');
$('storyBtn').onclick = () => setStory(!storyOn);
$('L_spots').onchange = e => { spotsOn = e.target.checked; vis(['spot-cone', 'spot-line'], spotsOn); spotMarkers.forEach(m => m.getElement().style.display = spotsOn ? '' : 'none'); if (!spotsOn) closePhoto(); };
$('L_labels').onchange = e => document.body.classList.toggle('nolabels', !e.target.checked);
setTimeout(() => $('hint').style.opacity = 0, 9000);

/* ---------- Phase 4: shareable link, old imagery, rain radar, offline ---------- */
let hashT = null, hashReady = false; // never overwrite an incoming link before it has been applied
function hashNow() { if (!hashReady) return; const c = map.getCenter(), q = [];
  q.push('c=' + [c.lng.toFixed(6), c.lat.toFixed(6), map.getZoom().toFixed(2), Math.round(map.getPitch()), Math.round(map.getBearing())].join(','));
  if (storyOn && storyIdx >= 0) q.push('s=' + (storyIdx + 1)); else if (curInfo) q.push('p=' + curInfo);
  if (curSpot) q.push('f=' + curSpot); if (WBX?.id) q.push('wb=' + WBX.id); if (base === 'map') q.push('b=map'); if (LANG === 'en') q.push('l=en');
  history.replaceState(null, '', location.pathname + location.search + '#' + q.join('&')); }
function writeHash() { clearTimeout(hashT); hashT = setTimeout(hashNow, 300); }
map.on('moveend', writeHash);
// open a shared link / QR code: camera first, then the place, chapter, photo or old imagery it points to
function applyHash(h) { hashReady = true;
  const c = (h.get('c') || '').split(',').map(Number), hasCam = c.length >= 3 && c.slice(0, 3).every(Number.isFinite);
  const p = h.get('p'), s = +h.get('s'), f = h.get('f'), wb = +h.get('wb');
  if (h.get('b') === 'map') setBase('map');
  if (wb) { WBX.setOpen(true); WBX.select(wb); }
  if (hasCam) map.jumpTo({center: [c[0], c[1]], zoom: c[2], pitch: c[3] || 0, bearing: c[4] || 0});
  if (STORY_ENABLED && s >= 1 && s <= STORY.length) { if (!hasCam) map.jumpTo(HOME); setStory(true, s - 1); return; }
  const spot = f && PHOTO_SPOTS.find(q => q.f === f);
  if (spot) { if (!hasCam) map.jumpTo(HOME); photoView(spot); return; }
  if (p && POIS.some(q => q.id === p)) { if (!hasCam) map.jumpTo(HOME); openInfo(p, !hasCam); return; }
  if (!hasCam) { if (!IS_TEST) setTimeout(() => map.flyTo({...HOME, duration: 4200, curve: 1.2, essential: true}), 400); else map.jumpTo(HOME); }
  writeHash(); }
async function shareView() { clearTimeout(hashT); hashNow(); const url = location.href;
  try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({title: tx(UI.title), url}); return; }
    await navigator.clipboard.writeText(url); toast(tx(UI.copied)); }
  catch (e) { if (e && e.name === 'AbortError') return; toast(tx(UI.copyFail) + ' ' + url); } }
$('shareBtn').onclick = shareView;
const WBX = initWayback({map, UI, tx, lang: () => LANG, toast, setBase, getBase: () => base, set3d, onChange: () => { renderAtt(); writeHash(); },
  onOpen: () => { if (innerWidth < 900 && RADAR.open) RADAR.setOpen(false); }});
const RADAR = initRadar({maplibregl, UI, tx, lang: () => LANG, toast, center: LL(0, 0), onOpen: () => { closePhoto(); if (innerWidth < 900) WBX.setOpen(false); }});
// offline: the app shell, vector map and 3D data are cached by the service worker; imagery and live data need the network
if (PWA && 'serviceWorker' in navigator && !IS_TEST && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(r => { if (!r.active) navigator.serviceWorker.ready.then(() => { try { if (!localStorage.getItem('s25_offline')) { localStorage.setItem('s25_offline', '1'); toast(tx(UI.offlineReady)); } } catch (e) {} }); }).catch(e => console.warn('sw', e)); }
const offlineSwitch = () => { if (base === 'sat') { setBase('map'); toast(tx(UI.offlineNow)); } };
window.addEventListener('offline', offlineSwitch); if (navigator.onLine === false) map.once('load', offlineSwitch);
renderUI(); loadLive(); setInterval(loadLive, 10 * 60e3);
// messages from the community website that embeds this map: language, and "show this place" from its list of study stops
if (EMBED) {
  addEventListener('message', e => { const d = e.data || {};
    if (d.kind === 'lang' && (d.lang === 'th' || d.lang === 'en') && d.lang !== LANG) { LANG = d.lang; renderUI(); }
    if (d.kind === 'poi' && POIS.some(q => q.id === d.id)) { const go = () => openInfo(d.id, true); map.loaded() ? go() : map.once('idle', go); }
    if (d.kind === 'home') map.flyTo({...HOME, duration: 1500}); });
  try { parent.postMessage({kind: 'ready'}, '*'); } catch (e) {}
}
const compact = () => document.body.classList.toggle('compact', map.getZoom() < 17.3); map.on('zoomend', compact); map.on('load', compact);
window.S25 = {map, HARVESTER, get TREES() { return TREES; }, treeLOD, toLocal, openInfo, setBase, setView, goTo, POIS, HOME, LL, camFor, setStory, goChapter, scrollToChapter, photoView, PHOTO_SPOTS, LIVE, WBX, RADAR, applyHash, hashNow, shareView,
  fakeLive: wl => { const t = Date.now(); Object.assign(LIVE, {ok: true, t, wl, temp: 31, hum: 60, rain24: 0, series: Array.from({length: 30}, (_, i) => [t - (29 - i) * 3600e3, wl - .08 * Math.cos(i / 4)])}); renderLive(); }};
