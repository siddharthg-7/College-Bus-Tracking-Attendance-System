import * as THREE from 'three';

export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.targetPos = new THREE.Vector3(-6, 22, 44);
    this.targetLook = new THREE.Vector3(-2, 1.5, 0);
    this.currentLook = new THREE.Vector3(-2, 1.5, 0);
    this.orbitOffset = new THREE.Vector3(0, 0, 0);
    this.zoomScale = 1.0;
    this.camera.position.copy(this.targetPos);
  }

  focus(pos, look, resetUserOffset = true) {
    this.targetPos.copy(pos);
    this.targetLook.copy(look);
    if (resetUserOffset) {
      this.orbitOffset.set(0, 0, 0);
      this.zoomScale = 1.0;
    }
  }

  orbit(dx, dy) {
    // Rotate targetPos relative to targetLook smoothly
    const offset = this.targetPos.clone().sub(this.targetLook);
    const sph = new THREE.Spherical().setFromVector3(offset);
    sph.theta -= dx * 0.0055;
    sph.phi = Math.max(0.22, Math.min(Math.PI * 0.46, sph.phi - dy * 0.0055));
    offset.setFromSpherical(sph);
    this.targetPos.copy(this.targetLook).add(offset);
  }

  zoom(delta) {
    const offset = this.targetPos.clone().sub(this.targetLook);
    const len = offset.length();
    const nextLen = Math.max(7.5, Math.min(62, len * (1 + delta * 0.0012)));
    offset.setLength(nextLen);
    this.targetPos.copy(this.targetLook).add(offset);
  }

  update(dt) {
    const alpha = 1 - Math.exp(-5.5 * dt);
    this.camera.position.lerp(this.targetPos, alpha);
    this.currentLook.lerp(this.targetLook, alpha);
    this.camera.lookAt(this.currentLook);
  }
}
