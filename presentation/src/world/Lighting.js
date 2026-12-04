import * as THREE from 'three';

export function setupLighting(scene) {
  const hemi = new THREE.HemisphereLight(0xfffaf0, 0x94a3b8, 0.92);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff6e5, 1.35);
  sun.position.set(28, 44, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 6;
  sun.shadow.camera.far = 130;
  const d = 42;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xdbeafe, 0.35);
  fill.position.set(-24, 18, -20);
  scene.add(fill);

  return { hemi, sun, fill };
}
