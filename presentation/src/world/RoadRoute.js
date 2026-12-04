import * as THREE from 'three';

export function createRoadRoute(scene) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-26, 0.04, 14),
    new THREE.Vector3(-12, 0.04, 12),
    new THREE.Vector3(2, 0.04, 6),
    new THREE.Vector3(14, 0.04, -4),
    new THREE.Vector3(26, 0.04, -14),
  ]);

  const pts = curve.getPoints(140);
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.88 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.8 });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const len = p1.distanceTo(p2) + 0.14;

    const seg = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 5.2), roadMat);
    seg.position.copy(p1).lerp(p2, 0.5);
    seg.lookAt(p2.x, 0.04, p2.z);
    seg.rotateY(Math.PI / 2);
    seg.receiveShadow = true;
    scene.add(seg);

    [-2.72, 2.72].forEach((zOff) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, 0.34), curbMat);
      curb.position.copy(seg.position);
      curb.rotation.copy(seg.rotation);
      curb.translateZ(zOff);
      curb.position.y = 0.08;
      curb.receiveShadow = true;
      scene.add(curb);
    });

    if (i % 4 === 0) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(len * 0.5, 0.1, 0.16), dashMat);
      dash.position.copy(seg.position);
      dash.position.y = 0.045;
      dash.rotation.copy(seg.rotation);
      scene.add(dash);
    }
  }

  // Subtle cyan route overlay (visible when trip is active or in Blueprint mode)
  const routeMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.0 });
  const routeTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.14, 8, false), routeMat);
  routeTube.position.y = 0.2;
  scene.add(routeTube);

  // Moving data packet along route toward Admin Operations
  const packetMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.0 });
  const packet = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), packetMat);
  scene.add(packet);

  return {
    curve,
    routeMat,
    packet,
    packetMat,
    setRouteActive(active, blueprintBlend = 0) {
      routeMat.opacity = Math.max(active ? 0.72 : 0.0, blueprintBlend * 0.85);
      packetMat.opacity = active ? 0.92 : 0.0;
    },
    updatePacket(u) {
      if (packetMat.opacity > 0.05) {
        packet.position.copy(curve.getPointAt(u % 1)).add(new THREE.Vector3(0, 0.45, 0));
      }
    },
  };
}
