// Speed-ups for the Three.js scene.
// 1) Dense ground covers (lotus leaves and flowers, rice hills) were single instanced meshes covering a whole field, so every one of millions of
//    triangles was drawn even when the field was far away or off screen. Here each is cut into square cells: cells off screen are skipped by
//    frustum culling, and cells far from the camera are hidden (the painted "carpet" texture underneath already shows the leaves from afar).
// 2) Automatic render resolution: if the frame rate stays low the picture is drawn at a slightly lower resolution (and back up when there is room).
import * as THREE from 'three';

export function chunkInstances(group, cell = 20) {
  const out = [], m4 = new THREE.Matrix4(), p = new THREE.Vector3(), col = new THREE.Color();
  group.updateMatrixWorld(true);
  for (const im of [...group.children]) {
    if (!im.isInstancedMesh || im.count < 48) continue;
    const buckets = new Map();
    for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m4); p.setFromMatrixPosition(m4); const k = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell); let b = buckets.get(k); if (!b) buckets.set(k, b = []); b.push(i); }
    for (const idx of buckets.values()) {
      const c = new THREE.InstancedMesh(im.geometry, im.material, idx.length);
      idx.forEach((i, j) => { im.getMatrixAt(i, m4); c.setMatrixAt(j, m4); if (im.instanceColor) { im.getColorAt(i, col); c.setColorAt(j, col); } });
      c.instanceMatrix.needsUpdate = true; if (c.instanceColor) c.instanceColor.needsUpdate = true;
      c.position.copy(im.position); c.quaternion.copy(im.quaternion); c.scale.copy(im.scale);
      c.name = im.name; c.renderOrder = im.renderOrder; c.castShadow = im.castShadow; c.receiveShadow = im.receiveShadow;
      c.customDepthMaterial = im.customDepthMaterial; c.customDistanceMaterial = im.customDistanceMaterial; c.userData = {...im.userData};
      c.computeBoundingSphere(); c.frustumCulled = true; group.add(c);
      c.updateMatrixWorld(true); const s = c.boundingSphere.center.clone().applyMatrix4(c.matrixWorld);
      out.push({mesh: c, x: s.x, y: s.y, z: s.z, r: c.boundingSphere.radius});
    }
    group.remove(im); im.dispose();
  }
  return out;
}

// hide cells whose nearest point is farther than R metres from the camera
export function distanceCull(chunks, cam, R) {
  let n = 0; for (const c of chunks) { const d = Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z) - c.r, v = d < R; if (c.mesh.visible !== v) { c.mesh.visible = v; n++; } } return n; }

// adaptive resolution: watches the time between rendered frames while the view keeps changing
export function adaptiveResolution(engine, {min = .6, low = 26, high = 50} = {}) {
  let scale = 1, frames = 0, t0 = 0, last = 0;
  engine.on('render', () => { const now = performance.now();
    if (now - last > 120) { frames = 0; t0 = now; last = now; return; }   // a pause: start a new measurement
    last = now; frames++;
    if (now - t0 > 2500 && frames > 20) { const fps = frames * 1000 / (now - t0); frames = 0; t0 = now;
      const ns = fps < low ? Math.max(min, scale * .85) : fps > high ? Math.min(1, scale * 1.1) : scale;
      if (Math.abs(ns - scale) > .01) { scale = ns; engine.setResolutionScale(scale); } } });
  return {get scale() { return scale; }};
}
