// Phase 4 add-ons: historical imagery (Esri World Imagery Wayback) and a regional rain-radar inset (RainViewer)
const $ = id => document.getElementById(id);

/* ---------- Esri World Imagery Wayback ----------
   Releases whose tiles differ over the museum area (checked tile by tile against waybackconfig.json, Dec 2026).
   d = capture date of the imagery at the museum from each release's metadata layer (SRC_DATE2), not the release date.
   The current World Imagery basemap is the 2023-02-21 Maxar capture. */
export const WB = [
  {id: 10, d: '2010-11-29', src: 'GeoEye'},
  {id: 29387, d: '2015-06-11', src: 'DigitalGlobe'},
  {id: 25521, d: '2016-12-29', src: 'DigitalGlobe'},
  {id: 18820, d: '2017-11-03', src: 'DigitalGlobe'},
  {id: 8432, d: '2020-11-13', src: 'Maxar'},
  {id: 7110, d: '2022-04-29', src: 'Maxar'},
];
const NOW_D = '2023-02-21';
const WB_URL = id => `https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/${id}/{z}/{y}/{x}`;
const MTH = {th: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']};
export const fmtDate = (d, lang) => { const [y, m] = d.split('-').map(Number); return lang === 'th' ? `${MTH.th[m - 1]} ${y + 543}` : `${MTH.en[m - 1]} ${y}`; };
const fmtYear = (d, lang) => { const y = +d.slice(0, 4); return String(lang === 'th' ? y + 543 : y); };

export function initWayback(ctx) {
  const {map, UI, tx, lang, toast, setBase, getBase, set3d, onChange, onOpen} = ctx;
  const st = {id: null, op: 1, hide3d: true, open: false, err: 0};
  const el = $('wb');
  function render() {
    const L = lang();
    el.innerHTML = `<div class="wb-h"><b>🕰 ${tx(UI.wbTitle)}</b><button class="x" aria-label="close">×</button></div>
      <div class="wb-line">${WB.map(r => `<button data-id="${r.id}" class="${st.id === r.id ? 'on' : ''}" title="${fmtDate(r.d, L)} · ${r.src}"><i></i><b>${fmtYear(r.d, L)}</b><span>${fmtDate(r.d, L).split(' ')[0]}</span></button>`).join('')}
        <button data-id="" class="now ${st.id ? '' : 'on'}" title="${fmtDate(NOW_D, L)} · Maxar"><i></i><b>${tx(UI.wbNow)}</b><span>${fmtDate(NOW_D, L)}</span></button></div>
      <div class="wb-c"><label>${tx(UI.wbBlend)} <input type="range" id="wbOp" min="0" max="100" value="${Math.round(st.op * 100)}" ${st.id ? '' : 'disabled'}></label>
        <label><input type="checkbox" id="wbHide" ${st.hide3d ? 'checked' : ''}> ${tx(UI.wbHide3d)}</label></div>
      <div class="wb-n">${tx(UI.wbNote)}</div>`;
    el.querySelector('.x').onclick = () => setOpen(false);
    el.querySelectorAll('.wb-line button').forEach(b => b.onclick = () => select(b.dataset.id ? +b.dataset.id : null));
    $('wbOp').oninput = e => { st.op = e.target.value / 100; if (map.getLayer('wb')) map.setPaintProperty('wb', 'raster-opacity', st.op); };
    $('wbHide').onchange = e => { st.hide3d = e.target.checked; if (st.id) set3d(!st.hide3d); };
  }
  function select(id) {
    if (map.getLayer('wb')) map.removeLayer('wb'); if (map.getSource('wb')) map.removeSource('wb');
    st.id = WB.some(r => r.id === id) ? id : null; st.err = 0;
    if (st.id) {
      if (getBase() !== 'sat') setBase('sat');
      map.addSource('wb', {type: 'raster', tiles: [WB_URL(st.id)], tileSize: 256, maxzoom: 19, attribution: 'Esri World Imagery Wayback'});
      map.addLayer({id: 'wb', type: 'raster', source: 'wb', paint: {'raster-opacity': st.op, 'raster-fade-duration': 250}}, 'lc');
      set3d(!st.hide3d);
    } else set3d(true);
    document.body.classList.toggle('wbOn', !!st.id); render(); onChange();
  }
  map.on('error', e => { if (e.sourceId === 'wb' && ++st.err === 4) toast(tx(UI.wbErr)); });
  function setOpen(on) { st.open = on; el.classList.toggle('open', on); document.body.classList.toggle('wbOpen', on); $('wbBtn').classList.toggle('on', on); if (on) { onOpen && onOpen(); render(); } else if (st.id) select(null); }
  $('wbBtn').onclick = () => setOpen(!st.open);
  return {select, setOpen, get id() { return st.id; }, render: () => { if (st.open) render(); }, att: () => st.id ? tx(UI.wbAtt) + ` (${fmtDate(WB.find(r => r.id === st.id).d, lang())}, ${WB.find(r => r.id === st.id).src})` : ''};
}

/* ---------- RainViewer radar inset ----------
   Free public API (personal, educational and small community use; attribution required). Since 2026-01-01 the
   free tier serves past radar only, zoom ≤ 7, Universal Blue colour scheme (2). Shown as a regional inset map. */
const RV = 'https://api.rainviewer.com/public/weather-maps.json';
const GRAY = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
const GRAY_REF = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}';

export function initRadar(ctx) {
  const {maplibregl, UI, tx, lang, toast, center, onOpen} = ctx;
  const st = {open: false, map: null, frames: [], k: 0, play: true, timer: null, refresh: null, err: 0};
  const el = $('radar');
  function shell() {
    el.innerHTML = `<div class="rd-h"><b>🌧 ${tx(UI.radarTitle)}</b><button class="x" aria-label="close">×</button></div>
      <div id="rdMap"></div>
      <div class="rd-c"><button id="rdPlay">${st.play ? tx(UI.pause) : tx(UI.play)}</button><input type="range" id="rdSl" min="0" max="0" value="0"><span id="rdT">–</span></div>
      <div class="rd-n">${tx(UI.radarNote)}</div>
      <div class="rd-a"><a href="https://www.rainviewer.com/" target="_blank" rel="noopener">Weather data by RainViewer</a> · Basemap: Esri, HERE, Garmin, © OpenStreetMap contributors</div>`;
    el.querySelector('.x').onclick = () => setOpen(false);
    $('rdPlay').onclick = () => { st.play = !st.play; $('rdPlay').textContent = st.play ? tx(UI.pause) : tx(UI.play); tick(true); };
    $('rdSl').oninput = e => { st.play = false; $('rdPlay').textContent = tx(UI.play); show(+e.target.value); };
  }
  function makeMap() {
    st.map = new maplibregl.Map({container: 'rdMap', center, zoom: 6.4, minZoom: 4, maxZoom: 9.5, attributionControl: false, dragRotate: false, pitchWithRotate: false,
      style: {version: 8, sources: {g: {type: 'raster', tiles: [GRAY], tileSize: 256, maxzoom: 16}, gr: {type: 'raster', tiles: [GRAY_REF], tileSize: 256, maxzoom: 16},
        me: {type: 'geojson', data: {type: 'Feature', geometry: {type: 'Point', coordinates: center}, properties: {}}}},
        layers: [{id: 'bg', type: 'background', paint: {'background-color': '#e9ecef'}}, {id: 'g', type: 'raster', source: 'g'},
          {id: 'gr', type: 'raster', source: 'gr', paint: {'raster-opacity': .9}},
          {id: 'me-r', type: 'circle', source: 'me', paint: {'circle-radius': 9, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#d62828', 'circle-stroke-width': 1.5}},
          {id: 'me', type: 'circle', source: 'me', paint: {'circle-radius': 3.5, 'circle-color': '#d62828', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.2}}]}});
    st.map.on('error', e => { if (/^r\d+$/.test(e.sourceId || '') && ++st.err === 6) toast(tx(UI.radarErr)); });
    st.map.on('load', load);
  }
  async function load() {
    let j; try { j = await (await fetch(RV, {cache: 'no-store'})).json(); } catch (e) { $('rdT').textContent = '–'; toast(tx(UI.radarErr)); return; }
    const fr = (j.radar && j.radar.past) || []; if (!fr.length) return;
    const m = st.map; st.frames.forEach((f, i) => { if (m.getLayer('r' + i)) m.removeLayer('r' + i); if (m.getSource('r' + i)) m.removeSource('r' + i); });
    st.frames = fr.map(f => ({t: f.time * 1000, url: `${j.host}${f.path}/256/{z}/{x}/{y}/2/1_0.png`}));
    st.frames.forEach((f, i) => { m.addSource('r' + i, {type: 'raster', tiles: [f.url], tileSize: 256, maxzoom: 7});
      m.addLayer({id: 'r' + i, type: 'raster', source: 'r' + i, paint: {'raster-opacity': 0, 'raster-fade-duration': 0}}, 'gr'); });
    $('rdSl').max = st.frames.length - 1; show(st.frames.length - 1); tick(true);
  }
  function show(k) { st.k = k; st.frames.forEach((f, i) => st.map.getLayer('r' + i) && st.map.setPaintProperty('r' + i, 'raster-opacity', i === k ? .78 : 0));
    const f = st.frames[k]; if (!f) return; const d = new Date(f.t); $('rdSl').value = k;
    $('rdT').textContent = d.toLocaleTimeString(lang() === 'th' ? 'th-TH' : 'en-GB', {hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok'}) + (lang() === 'th' ? ' น.' : ''); }
  function tick(reset) { clearTimeout(st.timer); if (!st.play || !st.open || st.frames.length < 2) return;
    const step = () => { const last = st.k >= st.frames.length - 1; show(last ? 0 : st.k + 1); st.timer = setTimeout(step, st.k === st.frames.length - 1 ? 1800 : 550); };
    st.timer = setTimeout(step, reset ? 900 : 550); }
  function setOpen(on) { st.open = on; el.classList.toggle('open', on); document.body.classList.toggle('rdOpen', on); $('rdBtn').classList.toggle('on', on); clearInterval(st.refresh); clearTimeout(st.timer);
    if (on) { onOpen && onOpen(); if (!st.map) { shell(); makeMap(); } else { st.map.resize(); load(); } st.refresh = setInterval(load, 10 * 60e3); } }
  $('rdBtn').onclick = () => setOpen(!st.open);
  return {setOpen, get open() { return st.open; }, get state() { return st; },
    relabel: () => { if (!st.map) return; el.querySelector('.rd-h b').textContent = '🌧 ' + tx(UI.radarTitle); el.querySelector('.rd-n').textContent = tx(UI.radarNote); $('rdPlay').textContent = st.play ? tx(UI.pause) : tx(UI.play); show(st.k); }};
}
