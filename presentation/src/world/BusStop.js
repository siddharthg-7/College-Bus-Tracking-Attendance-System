import * as THREE from 'three';

export function createBusStop(scene, routeCurve, stopU = 0.52) {
  const stopPos = routeCurve.getPointAt(stopU);
  const stopTan = routeCurve.getTangentAt(stopU);
  const perp = new THREE.Vector3(-stopTan.z, 0, stopTan.x).normalize();

  const grp = new THREE.Group();
  const shelterPos = stopPos.clone().addScaledVector(perp, -4.1);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.16, 1.7),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 })
  );
  roof.position.set(0, 2.55, 0);
  roof.castShadow = true;

  const backGlass = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 2.4, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45, roughness: 0.15 })
  );
  backGlass.position.set(0, 1.3, -0.75);

  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4 });
  [-1.65, 1.65].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.5, 8), postMat);
    post.position.set(px, 1.25, -0.72);
    post.castShadow = true;
    grp.add(post);
  });

  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.14, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 })
  );
  bench.position.set(-0.2, 0.55, -0.25);
  bench.castShadow = true;

  // Bus Stop Sign Post
  const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.9, 8), postMat);
  signPole.position.set(2.3, 1.45, 0.25);
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.5, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
  );
  signBoard.position.set(2.3, 2.65, 0.25);

  // Generous touch hitbox for Bus Stop -> Student workflow
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(5.0, 3.2, 3.0),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0.2, 1.6, 0);
  hitMesh.userData.interactTarget = 'student';

  grp.add(roof, backGlass, bench, signPole, signBoard, hitMesh);
  grp.position.copy(shelterPos);
  grp.lookAt(stopPos.x, 0, stopPos.z);

  scene.add(grp);

  // Boarding alignment point on the road right next to shelter
  const boardingRoadPoint = stopPos.clone();
  const doorSidePoint = stopPos.clone().addScaledVector(perp, -1.8);
  const waitingSpot = shelterPos.clone().addScaledVector(perp, 1.1);

  return {
    grp,
    hitMesh,
    stopU,
    boardingRoadPoint,
    doorSidePoint,
    waitingSpot,
  };
}
