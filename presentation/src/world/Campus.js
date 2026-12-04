import * as THREE from 'three';

function addBlueprintEdges(mesh, edgeList, color = 0x22d3ee) {
  const edges = new THREE.EdgesGeometry(mesh.geometry);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.0 });
  const seg = new THREE.LineSegments(edges, mat);
  mesh.add(seg);
  edgeList.push(mat);
}

export function createCampus(scene, routeCurve) {
  const blueprintEdges = [];
  const interactables = [];

  // Ground terrain
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(92, 2.0, 70),
    new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.94 })
  );
  ground.position.y = -1.04;
  ground.receiveShadow = true;
  scene.add(ground);

  // Landscaped campus lawns
  const mainLawn = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.1, 28),
    new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.92 })
  );
  mainLawn.position.set(16, 0.02, -18);
  mainLawn.receiveShadow = true;
  scene.add(mainLawn);

  const westLawn = new THREE.Mesh(
    new THREE.BoxGeometry(26, 0.1, 18),
    new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.92 })
  );
  westLawn.position.set(-22, 0.02, -6);
  westLawn.receiveShadow = true;
  scene.add(westLawn);

  // Pedestrian walkway near stop & campus
  const walkway = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.06, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 })
  );
  walkway.position.set(8, 0.03, 5.2);
  walkway.rotation.y = 0.5;
  walkway.receiveShadow = true;
  scene.add(walkway);

  // Helper: Clean Architectural Campus Building
  function buildAcademicHall(x, z, w, h, d, wallColor, isOperations = false) {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.65 })
    );
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    addBlueprintEdges(body, blueprintEdges);
    grp.add(body);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.4, 0.35, d + 0.4),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    roof.position.y = h + 0.15;
    roof.castShadow = true;
    grp.add(roof);

    const winMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.25, metalness: 0.35 });
    const floors = Math.max(1, Math.floor(h / 1.8));
    for (let f = 0; f < floors; f++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.55, d + 0.08), winMat);
      band.position.y = 1.2 + f * 1.65;
      grp.add(band);
    }

    grp.position.set(x, 0, z);
    if (isOperations) {
      grp.userData.interactTarget = 'admin';
      body.userData.interactTarget = 'admin';
      interactables.push(body);
    }
    scene.add(grp);
    return grp;
  }

  // Campus Buildings (strictly behind/around north side so camera on +Z is never blocked!)
  buildAcademicHall(-18, -8, 10, 5.4, 7, 0xf5f5f4); // West Academic Wing
  const opsHall = buildAcademicHall(22, -22, 14, 7.2, 8, 0xfef3c7, true); // Main Operations & Academic Hall
  buildAcademicHall(8, -22, 9, 5.0, 6.5, 0xfde68a); // Library Wing

  // Campus Entrance Gate Archway at u=0.80
  const gatePos = routeCurve.getPointAt(0.80);
  const gateTan = routeCurve.getTangentAt(0.80);
  const gateGrp = new THREE.Group();
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.2, 0.55), pillarMat);
  pL.position.set(0, 2.1, -3.0); pL.castShadow = true;
  const pR = pL.clone(); pR.position.set(0, 2.1, 3.0);
  const arch = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.95, 6.8),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38 })
  );
  arch.position.set(0, 4.2, 0); arch.castShadow = true;
  addBlueprintEdges(arch, blueprintEdges, 0x38bdf8);

  // Invisible generous hit target on gate for easy touch selection of Admin view
  const gateHit = new THREE.Mesh(
    new THREE.BoxGeometry(3.0, 5.0, 7.2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  gateHit.position.set(0, 2.5, 0);
  gateHit.userData.interactTarget = 'admin';
  interactables.push(gateHit);

  gateGrp.add(pL, pR, arch, gateHit);
  gateGrp.position.copy(gatePos);
  gateGrp.lookAt(gatePos.clone().add(gateTan));
  gateGrp.rotateY(Math.PI / 2);
  scene.add(gateGrp);

  // Stylized Trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 });
  [
    [-28, -2, 1.0], [-10, -4, 1.15], [1, -10, 0.95], [12, -14, 1.1],
    [29, -18, 1.05], [-24, 18, 0.9], [16, 4, 0.95], [27, -6, 1.0],
  ].forEach(([tx, tz, sc]) => {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * sc, 0.22 * sc, 1.3 * sc, 8), trunkMat);
    trunk.position.y = 0.65 * sc; trunk.castShadow = true;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05 * sc, 1), leafMat);
    crown.position.y = 1.95 * sc; crown.castShadow = true;
    t.add(trunk, crown);
    t.position.set(tx, 0, tz);
    scene.add(t);
  });

  // Subtle Blueprint Floor Grid (fades in only in Blueprint mode)
  const bpGrid = new THREE.GridHelper(90, 45, 0x06b6d4, 0x0e7490);
  bpGrid.position.y = 0.03;
  bpGrid.material.transparent = true;
  bpGrid.material.opacity = 0.0;
  scene.add(bpGrid);

  return {
    opsHall,
    gateGrp,
    interactables,
    setBlueprint(blend) {
      bpGrid.material.opacity = blend * 0.45;
      blueprintEdges.forEach((m) => { m.opacity = blend * 0.85; });
    },
  };
}
