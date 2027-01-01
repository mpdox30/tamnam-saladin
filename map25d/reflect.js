// Visual upgrades for the high setting:
// - real reflections in the canal and ponds (a mirrored camera renders the scene into a texture the water shader samples, rippled by the waves)
// - slowly drifting cloud shadows (an invisible, dithered cloud sheet high above that only casts shadows into the sun's shadow map)
import * as THREE from 'three';

export function createReflection(engine, {height = -1.2, scale = .5, hide = () => []} = {}) {
  const {renderer, scene, camera} = engine;
  const rt = new THREE.WebGLRenderTarget(2, 2, {type: THREE.HalfFloatType, samples: 2});
  const vcam = new THREE.PerspectiveCamera(), matrix = new THREE.Matrix4();
  const n = new THREE.Vector3(0, 1, 0), P0 = new THREE.Vector3(0, height, 0), camPos = new THREE.Vector3(), view = new THREE.Vector3(), look = new THREE.Vector3(), target = new THREE.Vector3(), rot = new THREE.Matrix4();
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), size = new THREE.Vector2();
  let on = true;
  function update() {
    if (!on) return;
    renderer.getDrawingBufferSize(size); const w = Math.max(2, Math.round(size.x * scale)), h = Math.max(2, Math.round(size.y * scale)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    camPos.setFromMatrixPosition(camera.matrixWorld); if (camPos.y <= height + .05) return;
    view.subVectors(P0, camPos); view.reflect(n).negate().add(P0);                // mirrored camera position (as three's Reflector)
    rot.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(camPos);
    target.subVectors(P0, look).reflect(n).negate().add(P0);
    vcam.position.copy(view); vcam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); vcam.lookAt(target);
    vcam.near = camera.near; vcam.far = camera.far; vcam.updateMatrixWorld(); vcam.projectionMatrix.copy(camera.projectionMatrix);
    matrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
    // oblique near plane = the water surface, so nothing below the water shows up in the mirror
    plane.setFromNormalAndCoplanarPoint(n, P0).applyMatrix4(vcam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = vcam.projectionMatrix.elements; q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - .003; e[14] = clip.w;
    const hidden = hide().filter(o => o.visible); hidden.forEach(o => o.visible = false);
    const prevRT = renderer.getRenderTarget(), sm = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const nu = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false;   // the mirror reuses this frame's shadow maps
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, vcam); renderer.setRenderTarget(prevRT);
    renderer.shadowMap.autoUpdate = sm; renderer.shadowMap.needsUpdate = nu; hidden.forEach(o => o.visible = true);
  }
  return {texture: rt.texture, matrix, update, set enabled(v) { on = v; }, get enabled() { return on; }};
}

// tileable value-noise clouds (alpha = how much sunlight a spot of cloud blocks)
function cloudTexture(px = 256) {
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), img = g.createImageData(px, px);
  const H = (x, y, p) => { x = ((x % p) + p) % p; y = ((y % p) + p) % p; const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const N = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return (H(xi, yi, p) * (1 - u) + H(xi + 1, yi, p) * u) * (1 - v) + (H(xi, yi + 1, p) * (1 - u) + H(xi + 1, yi + 1, p) * u) * v; };
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { let f = 0, a = .5, fr = 4; for (let o = 0; o < 5; o++) { f += a * N(x / px * fr, y / px * fr, fr); a *= .5; fr *= 2; }
    const k = Math.min(1, Math.max(0, (f - .5) / .2)); const i = (y * px + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = k * 255; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// cloud shadows drawn by the ground and water shaders (smooth, drift every frame at no cost; the 3D models are not dimmed)
export function createCloudShadows(engine, uniformSets, {tile = 1400, speed = [2.4, 1.0], height = 450, strength = .36} = {}) {
  const tex = cloudTexture(256); tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  let t = 0, on = true; const off = new THREE.Vector2();
  for (const U of uniformSets) { U.uCloud.value = tex; U.uCloudTile.value = tile; U.uCloudK.value = strength; U.uCloudOff.value = off; }
  engine.onFrame((now, dt) => { if (!on) return; t += dt;
    const d = engine.sun.position.clone().sub(engine.sun.target.position).normalize(), k = height / Math.max(.2, d.y);   // a cloud 450 m up shades the ground away from the sun
    off.set((t * speed[0] + d.x * k) / tile, (t * speed[1] - d.z * k) / tile); });
  return {set enabled(v) { on = v; for (const U of uniformSets) U.uCloudK.value = v ? strength : 0; engine.triggerRepaint(); }, get enabled() { return on; }};
}
