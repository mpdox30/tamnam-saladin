// Atmosphere for the 2.5D scene: light that follows the real time of day in Ban Saladin (sun position for 13.81°N 100.27°E),
// sky colours and distance haze, live water (ripples, sky reflection, sun glints), wind in the plants, grass along the banks,
// lit windows at night. Everything here is presentation; none of it is measured data.
import * as THREE from 'three';

const RAD = Math.PI / 180, LAT = 13.81, LON = 100.27;

/* ---------- sun position (low-precision solar ephemeris, good to a fraction of a degree) ---------- */
export function sunPos(date) {
  const d = date.getTime() / 864e5 + 2440587.5 - 2451545.0;
  const g = (357.529 + .98560028 * d) * RAD, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = (23.439 - 3.6e-7 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24, H = (gmst * 15 + LON) * RAD - ra;
  const el = Math.asin(Math.sin(LAT * RAD) * Math.sin(dec) + Math.cos(LAT * RAD) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(LAT * RAD) - Math.sin(LAT * RAD) * Math.cos(H));
  return {el: el / RAD, az: (az / RAD + 360) % 360};
}
// a Date for today at a given Bangkok clock hour (for the time-of-day picker and ?time=)
export function bangkokAt(hour) { const now = new Date(), bkk = new Date(now.getTime() + 7 * 3600e3); bkk.setUTCHours(0, 0, 0, 0); return new Date(bkk.getTime() - 7 * 3600e3 + hour * 3600e3); }

/* ---------- palette by sun elevation (keyframes, blended) ---------- */
const KEYS = [
  // el, sun colour, sun intensity, sky (hemi) colour, ground colour, hemi intensity, map sky, horizon, haze rgba, tint rgba, satellite brightness, sat saturation, map light intensity, window glow
  {el: -12, sun: '#8fa6e0', si: .22, hs: '#5d6d9c', hg: '#1c232c', hi: .36, sky: '#0b1730', hor: '#1f3355', haze: [40, 60, 100, .35], tint: [8, 16, 48, .28], sb: .38, ss: -.45, li: .14, win: 1},
  {el: -4, sun: '#ff9a6c', si: .45, hs: '#8e95c0', hg: '#3b3a3a', hi: .6, sky: '#4c6a9e', hor: '#e79a72', haze: [235, 150, 120, .32], tint: [70, 40, 90, .16], sb: .58, ss: -.25, li: .22, win: .7},
  {el: 4, sun: '#ffb27a', si: .95, hs: '#d8c7c0', hg: '#6f6650', hi: .95, sky: '#86a9d2', hor: '#f6c79a', haze: [250, 205, 165, .3], tint: [255, 150, 70, .1], sb: .85, ss: -.1, li: .32, win: .15},
  {el: 14, sun: '#ffd8a8', si: 1.3, hs: '#eef0f4', hg: '#837f66', hi: 1.2, sky: '#93bfe4', hor: '#f4e2c6', haze: [240, 225, 205, .28], tint: [255, 190, 110, .05], sb: .96, ss: -.06, li: .4, win: 0},
  {el: 35, sun: '#fff4e4', si: 1.45, hs: '#f4f7ff', hg: '#8a8f78', hi: 1.35, sky: '#8fc3e8', hor: '#eef3f1', haze: [228, 236, 240, .26], tint: [255, 255, 255, 0], sb: 1, ss: -.08, li: .42, win: 0},
  {el: 90, sun: '#fff6ea', si: 1.5, hs: '#f4f7ff', hg: '#8a8f78', hi: 1.38, sky: '#8ac0e8', hor: '#edf3f4', haze: [228, 236, 240, .24], tint: [255, 255, 255, 0], sb: 1, ss: -.08, li: .42, win: 0},
];
const mixC = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const mixA = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export function paletteAt(el) {
  let i = 0; while (i < KEYS.length - 2 && el > KEYS[i + 1].el) i++;
  const A = KEYS[i], B = KEYS[i + 1], t = Math.min(1, Math.max(0, (el - A.el) / (B.el - A.el)));
  const o = {}; for (const k of Object.keys(A)) { const a = A[k], b = B[k]; o[k] = typeof a === 'number' ? a + (b - a) * t : Array.isArray(a) ? mixA(a, b, t) : mixC(a, b, t); }
  return o;
}

/* ---------- wind: sway the tops of plants (vertex shader patch; amplitude in model units, scaled with each instance) ---------- */
export const WIND = {uTime: {value: 0}, uGust: {value: 1}};
export function windify(material, {amp = .03, freq = 1.3, mode = 'y', y0 = 0, y1 = 1} = {}) {
  if (material.userData.wind) return material; material.userData.wind = true;
  const key = `wind${amp}_${freq}_${mode}_${y0}_${y1}`;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = sh => {
    sh.uniforms.uTime = WIND.uTime; sh.uniforms.uGust = WIND.uGust;
    sh.vertexShader = 'uniform float uTime; uniform float uGust;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      { vec4 wp0 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0;
        #endif
        wp0 = modelMatrix * wp0;
        float ph = wp0.x * .23 + wp0.z * .19;
        float hk = ${mode === 'r' ? `clamp(length(transformed.xz) * ${(1 / (y1 || 1)).toFixed(3)}, 0., 1.)` : mode === 'c' ? '1.0' : `clamp((transformed.y - ${y0.toFixed(3)}) / ${(y1 - y0).toFixed(3)}, 0., 1.)`};
        hk *= hk;
        float g = uGust * (.75 + .25 * sin(uTime * .37 + wp0.x * .013));
        transformed.x += sin(uTime * ${freq.toFixed(2)} + ph) * ${amp.toFixed(4)} * hk * g;
        transformed.z += cos(uTime * ${(freq * .83).toFixed(2)} + ph * 1.3) * ${(amp * .6).toFixed(4)} * hk * g;
        ${mode === 'c' ? `transformed.y += sin(uTime * ${(freq * .7).toFixed(2)} + ph * 2.1) * ${(amp * .4).toFixed(4)};` : ''} }
      #include <project_vertex>`);
  };
  material.needsUpdate = true; return material;
}

/* ---------- live water, sunk below the banks: ripples, sky reflection, sun glints; bank faces (earth slopes, concrete at the market),
   a soft shade on the water along the banks, and an invisible land strip that hides the water behind the near bank ---------- */
export const WATER_LEVEL = {canal: -1.2, pond: -.9, ditch: -.5}, BANK_RUN = {canal: 1.6, pond: 1.2, ditch: .4};
export function buildWater(polys, {hi = true, occ = []} = {}) {
  const U = {uTime: WIND.uTime, uCam: {value: new THREE.Vector3(0, 300, 0)}, uSun: {value: new THREE.Vector3(-.5, .7, .4).normalize()}, uSunCol: {value: new THREE.Color(1, .95, .88)},
    uSky: {value: new THREE.Color('#8fc3e8')}, uHor: {value: new THREE.Color('#eef3f1')}, uAmb: {value: 1}, uNight: {value: 0}};
  const tints = {canal: '#2a7c80', pond: '#2e8378', ditch: '#34816f'};   // clear blue-green water (community choice, Dec 2026)
  const group = new THREE.Group(); group.name = 'water';
  const vs = `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const fs = `uniform float uTime, uAmb, uNight; uniform vec3 uCam, uSun, uSunCol, uSky, uHor, uDeep;
    varying vec3 vW;
    float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    vec2 waves(vec2 p, float t) {
      vec2 g = vec2(0.);
      g += vec2(.8, .3) * cos(dot(p, vec2(.8, .3)) * 1.1 + t * 1.3) * .06;
      g += vec2(-.4, .9) * cos(dot(p, vec2(-.4, .9)) * 1.7 + t * 1.7) * .045;
      g += vec2(.6, -.7) * cos(dot(p, vec2(.6, -.7)) * 2.9 + t * 2.3) * .03;
      g += (vec2(n2(p * 1.7 + t * .4), n2(p * 1.7 - t * .37 + 5.)) - .5) * .09;
      g += (vec2(n2(p * 5.3 - t * .9), n2(p * 5.3 + t * .8 + 9.)) - .5) * .035;
      return g; }
    void main() {
      vec2 p = vec2(vW.x, -vW.z);
      vec2 g = waves(p, uTime);
      vec3 n = normalize(vec3(-g.x * 1.35, 1., g.y * 1.35));
      vec3 v = normalize(uCam - vW);
      float fr = pow(1. - max(dot(n, v), 0.), 4.);
      vec3 refl = mix(uHor, uSky, clamp(reflect(-v, n).y * 1.6, 0., 1.));
      float mottle = n2(p * .08) * .5 + n2(p * .31) * .5;
      vec3 deep = uDeep * (.85 + .3 * mottle) * uAmb;
      vec3 col = mix(deep, refl * mix(.85, .4, uNight), .08 + .45 * fr);
      vec3 hdir = normalize(uSun + v);
      float sp = pow(max(dot(n, hdir), 0.), 300.) * 1.4 + pow(max(dot(n, hdir), 0.), 40.) * .06;
      col *= .92 + .16 * smoothstep(-.12, .12, g.x + g.y);
      col += uSunCol * sp * step(0., uSun.y);
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`;
  const bankPos = [], bankCol = [], shadePos = [], shadeCol = [];
  const C = c => new THREE.Color(c);
  const EARTH = [C('#7c8852'), C('#6a5d40'), C('#433d2e')], CONC = [C('#bdb9ad'), C('#9a968b'), C('#5f5c53')];
  const ringArea = r => r.reduce((s, q, i) => { const n = r[(i + 1) % r.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0) / 2;
  function bankRing(ring, flags, kind, isHole) {
    const n = ring.length; if (n < 3) return; const lv = WATER_LEVEL[kind], run0 = BANK_RUN[kind], shadeW = kind === 'canal' ? 3.5 : kind === 'pond' ? 2.5 : 0;
    const ccw = ringArea(ring) > 0, side = (ccw !== isHole) ? 1 : -1;     // +1: water on the left of the ring's direction
    const segN = []; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; segN.push([-(b[1] - a[1]) / L * side, (b[0] - a[0]) / L * side]); }
    const vN = ring.map((_, i) => { const p = segN[(i - 1 + n) % n], q = segN[i]; let x = p[0] + q[0], y = p[1] + q[1]; const l = Math.hypot(x, y) || 1; x /= l; y /= l;
      const cosH = Math.max(.5, x * q[0] + y * q[1]); return [x / cosH, y / cosH]; });
    const P3 = (q, h) => [q[0], h, -q[1]];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = ring[i], B = ring[j], na = vN[i], nb = vN[j];
      const ra = flags && flags[i] ? .12 : run0, rb = flags && flags[j] ? .12 : run0, ca = flags && flags[i] ? CONC : EARTH, cb = flags && flags[j] ? CONC : EARTH;
      const rowsA = [[A, 0], [[A[0] + na[0] * ra * .55, A[1] + na[1] * ra * .55], lv * .55], [[A[0] + na[0] * ra, A[1] + na[1] * ra], lv - .06]];
      const rowsB = [[B, 0], [[B[0] + nb[0] * rb * .55, B[1] + nb[1] * rb * .55], lv * .55], [[B[0] + nb[0] * rb, B[1] + nb[1] * rb], lv - .06]];
      for (let r = 0; r < 2; r++) { const a0 = P3(rowsA[r][0], rowsA[r][1]), b0 = P3(rowsB[r][0], rowsB[r][1]), a1 = P3(rowsA[r + 1][0], rowsA[r + 1][1]), b1 = P3(rowsB[r + 1][0], rowsB[r + 1][1]);
        bankPos.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1); for (const c of [ca[r], cb[r], cb[r + 1], ca[r], cb[r + 1], ca[r + 1]]) bankCol.push(c.r, c.g, c.b); }
      if (shadeW > 0) { const a0 = [A[0] + na[0] * ra, A[1] + na[1] * ra], b0 = [B[0] + nb[0] * rb, B[1] + nb[1] * rb], w = flags && flags[i] ? shadeW * .6 : shadeW;
        const a1 = [a0[0] + na[0] * w, a0[1] + na[1] * w], b1 = [b0[0] + nb[0] * w, b0[1] + nb[1] * w], y = lv + .006;
        shadePos.push(...P3(a0, y), ...P3(b0, y), ...P3(b1, y), ...P3(a0, y), ...P3(b1, y), ...P3(a1, y));
        for (const al of [.28, .28, 0, .28, 0, 0]) shadeCol.push(.03, .14, .13, al); } }
  }
  for (const w of polys) {
    const sh = new THREE.Shape(w.o.map(q => new THREE.Vector2(q[0], q[1]))); for (const h of w.h || []) sh.holes.push(new THREE.Path(h.map(q => new THREE.Vector2(q[0], q[1]))));
    const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({uniforms: {...U, uDeep: {value: new THREE.Color(tints[w.k] || tints.canal)}}, vertexShader: vs, fragmentShader: fs});
    const mesh = new THREE.Mesh(g, m); mesh.position.y = WATER_LEVEL[w.k] ?? -.9; mesh.frustumCulled = false; mesh.renderOrder = -2; group.add(mesh);
    bankRing(w.o, w.ow, w.k, false); (w.h || []).forEach((h, i) => bankRing(h, (w.hw || [])[i], w.k, true)); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bankPos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(bankCol, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide})); m.frustumCulled = false; m.name = 'bankFaces'; group.add(m); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(shadePos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(shadeCol, 4));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide})); m.frustumCulled = false; m.renderOrder = 1; group.add(m); }
  // land strips next to the water, drawn only into the depth buffer, so the sunken water does not show through the ground in front of it
  for (const o of occ) { const sh = new THREE.Shape(o.o.map(q => new THREE.Vector2(q[0], q[1]))); for (const h of o.h || []) sh.holes.push(new THREE.Path(h.map(q => new THREE.Vector2(q[0], q[1]))));
    const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({colorWrite: false})); m.position.y = .002; m.renderOrder = -5; m.frustumCulled = false; group.add(m); }
  return {group, U};
}

/* ---------- grass and reed clumps on the bank slopes (positions sampled in prep25.py: [x, y, 0 canal | 1 pond]) ---------- */
function tuftGeo(n, hMin, hMax, spread, c0, c1) {
  const pos = [], col = [], A = new THREE.Color(c0), B = new THREE.Color(c1);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + (i * 2.3) % 1, out = spread * (.5 + (i % 3) * .25), h = hMin + (hMax - hMin) * ((i * 7) % n) / n, w = .025;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w, t = [Math.cos(a) * out, h, Math.sin(a) * out];
    pos.push(px, 0, pz, -px, 0, -pz, ...t); for (const c of [A, A, B]) col.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
export function buildBanks(flat, {hi = true} = {}) {
  const group = new THREE.Group(); group.name = 'banks';
  let s = 77; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pts = []; for (let i = 0; i < flat.length; i += 3) if (hi || (i / 3) % 2 === 0) pts.push([flat[i], flat[i + 1], (flat[i + 2] ? WATER_LEVEL.pond : WATER_LEVEL.canal) * .4]);
  const kinds = [tuftGeo(hi ? 12 : 7, .45, .95, .35, '#55803a', '#a8c46a'), tuftGeo(hi ? 9 : 6, .9, 1.6, .25, '#5f7f3a', '#b9c47a')];   // grass clumps, taller reeds
  const mat = windify(new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide}), {amp: .09, freq: 1.6});
  const sets = [[], []]; pts.forEach(p => sets[rnd() < .22 ? 1 : 0].push(p));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  sets.forEach((list, k) => { const m = new THREE.InstancedMesh(kinds[k], mat, Math.max(1, list.length)); m.count = list.length; m.frustumCulled = false;
    list.forEach(([x, y, h], i) => { const sc = .75 + rnd() * .6; Q.setFromEuler(E.set(0, rnd() * 6.28, 0)); M.compose(V.set(x + (rnd() - .5) * .3, h, -(y + (rnd() - .5) * .3)), Q, S.set(sc, sc * (.8 + rnd() * .4), sc)); m.setMatrixAt(i, M);
      m.setColorAt(i, C.setRGB(1, 1, 1).multiplyScalar(.82 + rnd() * .3)); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; group.add(m); });
  return group;
}

/* ---------- lit windows at night: small warm panes on the long walls of houses (opacity follows the night) ---------- */
export function buildWindows(features) {
  let s = 31; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const skip = new Set(['dryer', 'museum', 'cafe', 'openshed', 'hoop', 'workshed', 'pavilion', 'kiosk', 'learning', 'toiletpair', 'nethouse', 'pier', 'lotusLanding', 'shed']);
  const list = [];
  for (const f of features) { const p = f.properties; if (!p.rect || skip.has(p.k) || p.pav || !(p.eave > 2.2)) continue;
    const r = p.rect; for (let e = 0; e < 4; e++) { const a = r[e], b = r[(e + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 4.5) continue;
      const c = [(r[0][0] + r[2][0]) / 2, (r[0][1] + r[2][1]) / 2], dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L; let nx = dy, ny = -dx;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if ((mx - c[0]) * nx + (my - c[1]) * ny < 0) { nx = -nx; ny = -ny; }
      const nWin = Math.min(4, Math.floor(L / 3.2)); for (let k = 0; k < nWin; k++) { if (rnd() < .45) continue; const t = (k + .5) / nWin;
        list.push([a[0] + dx * L * t + nx * .06, a[1] + dy * L * t + ny * .06, Math.atan2(ny, nx), Math.min(1.7, p.eave * .55), p.base || 0]); } } }
  const geo = new THREE.PlaneGeometry(.75, .85); geo.rotateY(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({color: 0xffc56a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide});
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; m.frustumCulled = false; m.visible = false;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
  list.forEach(([x, y, ang, h, b], i) => { Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang); M.compose(V.set(x, b + h, -y), Q, S); m.setMatrixAt(i, M); m.setColorAt(i, C.set(rnd() < .3 ? 0xfff0c8 : 0xffc56a)); });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return {mesh: m, set(k) { m.visible = k > .02; mat.opacity = Math.min(1, k) * .95; }};
}

/* ---------- haze, tint and vignette over the map canvas (under the markers): distance haze grows with the pitch ---------- */
export function createOverlay(map) {
  const el = document.createElement('div'); el.id = 'atmos';
  el.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:0;transition:background .6s';
  const canvas = map.getCanvas(); canvas.parentNode.insertBefore(el, canvas.nextSibling);
  let pal = null;
  function update(p = pal) { pal = p; if (!pal) return; const pitch = map.getPitch(), k = Math.min(1, Math.max(0, (pitch - 25) / 45));
    const [hr, hg, hb, ha] = pal.haze, [tr, tg, tb, ta] = pal.tint;
    el.style.background = `linear-gradient(to bottom, rgba(${hr | 0},${hg | 0},${hb | 0},${(ha * k * 1.6).toFixed(3)}) 0%, rgba(${hr | 0},${hg | 0},${hb | 0},${(ha * k * .7).toFixed(3)}) 22%, rgba(${hr | 0},${hg | 0},${hb | 0},0) 55%),`
      + `radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 58%, rgba(20,28,24,${(.16 + ta * .4).toFixed(3)}) 100%),`
      + `rgba(${tr | 0},${tg | 0},${tb | 0},${ta.toFixed(3)})`; }
  map.on('pitch', () => update());
  return {el, update};
}

/* ---------- ground patterns for the flat map mode: grass, fields, gardens, bare land (seamless, subtle) ---------- */
export function groundPatterns() {
  const mk = (base, dots, seed, blades = 0) => { const s = 64, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); let sd = seed; const r = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) { const [cc, a] = dots[i % dots.length]; g.fillStyle = cc; g.globalAlpha = a * (.5 + r() * .5); const x = r() * s, y = r() * s, rr = .6 + r() * 1.6;
      for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) { g.beginPath(); g.arc(x + dx, y + dy, rr, 0, 7); g.fill(); } }
    g.globalAlpha = .35; g.strokeStyle = dots[0][0]; g.lineWidth = .7;
    for (let i = 0; i < blades; i++) { const x = r() * s, y = r() * s, a = -Math.PI / 2 + (r() - .5) * .9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6); g.stroke(); }
    g.globalAlpha = 1; return g.getImageData(0, 0, s, s); };
  return {
    bg: mk('#e3e9da', [['#c9d6b8', .5], ['#eef2e6', .5], ['#d5e0c4', .4]], 3, 30),
    field: mk('#d3e4b0', [['#b7cf8c', .55], ['#e2edc8', .5], ['#c4d99e', .45]], 5, 40),
    garden: mk('#c7dfb0', [['#a9c98c', .6], ['#d9e9c6', .5], ['#8fb874', .35]], 7, 30),
    dyke: mk('#bcd69a', [['#a3c27c', .55], ['#cfe2b2', .5]], 9, 35),
    land: mk('#e8edde', [['#d7dcc9', .5], ['#f2f4ea', .5], ['#dfd9c4', .4]], 11, 10),
  };
}
