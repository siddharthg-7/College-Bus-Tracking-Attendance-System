// Shared Three.js Architectural Miniature College-City & Detailed 3D Bus Engine
window.createCollegeCityWorld = function (canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(1920, 1080, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  const skyDay = new THREE.Color(0xdbeafe);
  const skyDusk = new THREE.Color(0x0b1326);
  scene.background = skyDay.clone();
  scene.fog = new THREE.FogExp2(0xdbeafe, 0.0055);

  const camera = new THREE.PerspectiveCamera(40, 1920 / 1080, 0.2, 260);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 0.88);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.45);
  sunLight.position.set(32, 48, 28);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 140;
  const d = 48;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0004;
  scene.add(sunLight);

  // Smooth, wide architectural route curve (kept clear of foreground camera side z > 18)
  const routeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-32, 0.05, 14),
    new THREE.Vector3(-14, 0.05, 11),
    new THREE.Vector3(0, 0.05, 4),
    new THREE.Vector3(14, 0.05, -5),
    new THREE.Vector3(30, 0.05, -14),
  ]);

  // Ground base
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.92 });
  const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(100, 2.4, 80), baseMat);
  baseMesh.position.y = -1.25;
  baseMesh.receiveShadow = true;
  scene.add(baseMesh);

  // Campus green quad
  const lawn = new THREE.Mesh(
    new THREE.BoxGeometry(28, 0.14, 22),
    new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.95 })
  );
  lawn.position.set(22, 0.02, -20);
  lawn.receiveShadow = true;
  scene.add(lawn);

  // Road + raised curbs + crosswalks + dashed markings
  const roadPts = routeCurve.getPoints(140);
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  for (let i = 0; i < roadPts.length - 1; i++) {
    const p1 = roadPts[i], p2 = roadPts[i + 1];
    const segLen = p1.distanceTo(p2) + 0.14;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.12, 4.8), roadMat);
    seg.position.copy(p1).lerp(p2, 0.5);
    seg.position.y = 0.02;
    seg.lookAt(p2.x, 0.02, p2.z);
    seg.rotateY(Math.PI / 2);
    seg.receiveShadow = true;
    scene.add(seg);

    // Side curbs
    [-2.55, 2.55].forEach(zOff => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.22, 0.35), curbMat);
      curb.position.copy(seg.position);
      curb.rotation.copy(seg.rotation);
      curb.translateZ(zOff);
      curb.position.y = 0.08;
      curb.receiveShadow = true;
      scene.add(curb);
    });

    if (i % 4 === 0) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(segLen * 0.52, 0.14, 0.18), stripeMat);
      dash.position.copy(seg.position);
      dash.position.y = 0.03;
      dash.rotation.copy(seg.rotation);
      scene.add(dash);
    }
  }

  // Glowing 3D Route Ribbon (Connected World)
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.0 });
  const routeTube = new THREE.Mesh(new THREE.TubeGeometry(routeCurve, 120, 0.16, 8, false), tubeMat);
  routeTube.position.y = 0.28;
  scene.add(routeTube);

  // Architectural Buildings (Carefully placed on BACK / NORTH side z < 4 or FAR SIDES so camera on +z never gets occluded!)
  const buildings = [];
  function addBuilding(x, z, w, h, d, colorHex, isCampus = false) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.55, metalness: 0.08 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.25, 0.28, d + 0.25),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
    );
    roof.position.y = h + 0.12;
    grp.add(roof);

    const winMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd, emissive: 0x1d4ed8, emissiveIntensity: 0.18, roughness: 0.2, metalness: 0.6
    });
    const floors = Math.max(1, Math.floor(h / 1.5));
    for (let f = 0; f < floors; f++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.45, d + 0.06), winMat);
      band.position.y = 1.15 + f * 1.45;
      grp.add(band);
    }
    grp.position.set(x, 0, z);
    scene.add(grp);
    buildings.push({ grp, mat, winMat, origColor: new THREE.Color(colorHex), isCampus });
  }

  // City skyline strictly behind/around the road (no occlusion on camera side!)
  addBuilding(-26, 2, 6.5, 8.0, 5.5, 0xe2e8f0);
  addBuilding(-16, -2, 6.0, 9.5, 5.2, 0xcbd5e1);
  addBuilding(-6, -7, 6.5, 7.2, 5.5, 0xf1f5f9);
  addBuilding(5, -13, 6.2, 8.8, 5.2, 0xe2e8f0);
  addBuilding(-28, 24, 5.5, 4.5, 5.0, 0xf1f5f9);
  // Campus Main Academic Block & Gate
  addBuilding(24, -24, 12, 6.8, 7.0, 0xfef3c7, true);
  addBuilding(13, -23, 6.5, 5.2, 5.2, 0xfde68a, true);

  // Campus Entrance Archway Sign
  const gateGrp = new THREE.Group();
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 0.45), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  pL.position.set(0, 1.8, -2.6);
  const pR = pL.clone(); pR.position.set(0, 1.8, 2.6);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.85, 6.0), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
  lintel.position.set(0, 3.6, 0);
  gateGrp.add(pL, pR, lintel);
  const gatePos = routeCurve.getPointAt(0.88);
  const gateTan = routeCurve.getTangentAt(0.88);
  gateGrp.position.copy(gatePos);
  gateGrp.lookAt(gatePos.clone().add(gateTan));
  gateGrp.rotateY(Math.PI / 2);
  scene.add(gateGrp);

  // Warm Streetlights along the road
  const streetLights = [];
  [0.18, 0.42, 0.65, 0.82].forEach(u => {
    const rp = routeCurve.getPointAt(u);
    const rt = routeCurve.getTangentAt(u);
    const perp = new THREE.Vector3(-rt.z, 0, rt.x).normalize();
    const lp = rp.clone().addScaledVector(perp, -3.1);
    const poleGrp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.6, 8), new THREE.MeshStandardMaterial({ color: 0x475569 }));
    pole.position.y = 1.8;
    pole.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: 0x475569 }));
    arm.position.set(0.35, 3.55, 0);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), bulbMat);
    bulb.position.set(0.75, 3.45, 0);
    poleGrp.add(pole, arm, bulb);
    poleGrp.position.copy(lp);
    poleGrp.lookAt(rp.x, 0, rp.z);
    poleGrp.rotateY(-Math.PI / 2);
    scene.add(poleGrp);
    streetLights.push(bulbMat);
  });

  // Trees
  function addTree(x, z, s = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.18 * s, 1.1 * s, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    trunk.position.y = 0.55 * s;
    trunk.castShadow = true;
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.95 * s, 12, 10), new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 }));
    crown.position.y = 1.65 * s;
    crown.castShadow = true;
    g.add(trunk, crown);
    g.position.set(x, 0, z);
    scene.add(g);
  }
  [[-21,4],[-11,2],[-3,-2],[9,-9],[17,-15],[28,-19],[-20,20],[10,4],[20,0]].forEach(([x,z], i) => addTree(x, z, 0.85 + (i % 3) * 0.2));

  // Bus Stop Shelter + Waiting Student at u=0.25
  const stopGrp = new THREE.Group();
  const sRoof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 1.6), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
  sRoof.position.set(0, 2.45, 0); sRoof.castShadow = true;
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 0.08), new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55 }));
  sBack.position.set(0, 1.25, -0.7);
  const sPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), new THREE.MeshStandardMaterial({ color: 0x334155 }));
  sPostL.position.set(-1.4, 1.2, -0.65);
  const sPostR = sPostL.clone(); sPostR.position.set(1.4, 1.2, -0.65);
  const sBench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.5), new THREE.MeshStandardMaterial({ color: 0x92400e }));
  sBench.position.set(-0.2, 0.55, -0.25);
  // Stop sign pole
  const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  signPole.position.set(2.1, 1.4, 0.2);
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.08), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
  signBoard.position.set(2.1, 2.55, 0.2);
  // Student waiting
  const stuLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.7, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  stuLegs.position.set(1.0, 0.35, 0.35);
  const stuTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.72, 10), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
  stuTorso.position.set(1.0, 1.02, 0.35); stuTorso.castShadow = true;
  const stuHead = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfde68a }));
  stuHead.position.set(1.0, 1.56, 0.35); stuHead.castShadow = true;
  stopGrp.add(sRoof, sBack, sPostL, sPostR, sBench, signPole, signBoard, stuLegs, stuTorso, stuHead);
  stopGrp.position.set(-12.5, 0.05, 14.3);
  stopGrp.rotation.y = 0.32;
  scene.add(stopGrp);

  // --- HIGH-DETAIL 3D COLLEGE TRANSIT BUS ---
  const busGrp = new THREE.Group();

  // Lower skirt & main body (Amber-Gold College Transit + Crisp White Roof + Slate Trim)
  const lowerBody = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.72, 2.18),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.32, metalness: 0.15 })
  );
  lowerBody.position.y = 0.72; lowerBody.castShadow = true;
  busGrp.add(lowerBody);

  const upperBody = new THREE.Mesh(
    new THREE.BoxGeometry(5.56, 0.92, 2.14),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.1 })
  );
  upperBody.position.y = 1.52; upperBody.castShadow = true;
  busGrp.add(upperBody);

  // Cobalt transit accent stripe
  const livery = new THREE.Mesh(
    new THREE.BoxGeometry(5.62, 0.18, 2.20),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 })
  );
  livery.position.y = 1.02;
  busGrp.add(livery);

  // Front & Rear Realistic Bumpers
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.3 });
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 2.26), bumperMat);
  frontBumper.position.set(2.84, 0.44, 0);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 2.24), bumperMat);
  rearBumper.position.set(-2.83, 0.44, 0);
  busGrp.add(frontBumper, rearBumper);

  // Recessed Panoramic Side Windows + Pillars
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.88 });
  for (let w = 0; w < 5; w++) {
    const wx = -1.95 + w * 0.95;
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.64, 2.17), glassMat);
    pane.position.set(wx, 1.48, 0);
    busGrp.add(pane);
  }

  // Front Windshield + Destination LED Display (e.g., glowing amber/cyan header)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.76, 1.92), glassMat);
  windshield.position.set(2.76, 1.42, 0);
  busGrp.add(windshield);

  // Front Destination LED Display
  const ledCanvas = document.createElement('canvas');
  ledCanvas.width = 256; ledCanvas.height = 48;
  const lctx = ledCanvas.getContext('2d');
  lctx.fillStyle = '#090d16'; lctx.fillRect(0, 0, 256, 48);
  lctx.fillStyle = '#38bdf8'; lctx.font = 'bold 24px Roboto, sans-serif'; lctx.textAlign = 'center';
  lctx.fillText('R1 • CAMPUS', 128, 32);
  const ledTex = new THREE.CanvasTexture(ledCanvas);
  const ledSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.10, 0.22, 1.45),
    new THREE.MeshBasicMaterial({ map: ledTex })
  );
  ledSign.position.set(2.77, 1.86, 0);
  busGrp.add(ledSign);

  // Side Passenger Door (right side +z)
  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.32, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.7 })
  );
  doorGlass.position.set(1.85, 1.10, 1.07);
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 1.38, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x334155 })
  );
  doorFrame.position.set(1.85, 1.10, 1.06);
  busGrp.add(doorFrame, doorGlass);

  // Side Mirrors
  [-1.16, 1.16].forEach(mz => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.08), bumperMat);
    mirror.position.set(2.70, 1.42, mz);
    busGrp.add(mirror);
  });

  // Headlights, Fog Lights, Taillights
  [-0.78, 0.78].forEach(zOff => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
    hl.position.set(2.81, 0.66, zOff);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.24), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    tl.position.set(-2.81, 0.70, zOff);
    busGrp.add(hl, tl);
  });

  // Roof AC Pods + GPS Beacon
  const ac1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 1.25), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
  ac1.position.set(-0.9, 2.06, 0);
  const ac2 = ac1.clone(); ac2.position.set(0.8, 2.06, 0);
  const gpsPod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.16, 16), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  gpsPod.position.set(1.85, 2.06, 0);
  busGrp.add(ac1, ac2, gpsPod);

  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.62, 36),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.set(1.85, 2.18, 0);
  busGrp.add(ringMesh);

  // 4 Detailed Wheels + Wheel Arches
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.30, 24).rotateX(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.22 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.5 });

  [[-1.65, 0.44, 1.05], [1.65, 0.44, 1.05], [-1.65, 0.44, -1.05], [1.65, 0.44, -1.05]].forEach(([wx, wy, wz]) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat); tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.32, 14).rotateX(Math.PI / 2), rimMat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.34, 10).rotateX(Math.PI / 2), hubMat);
    wg.add(tire, rim, hub);
    wg.position.set(wx, wy, wz);
    busGrp.add(wg);
    wheels.push(wg);
  });
  scene.add(busGrp);

  function setBusAt(u, tClock) {
    const pos = routeCurve.getPointAt(u);
    const tang = routeCurve.getTangentAt(u);
    busGrp.position.copy(pos);
    busGrp.lookAt(pos.clone().add(tang));
    busGrp.rotateY(-Math.PI / 2);
    wheels.forEach(w => { w.rotation.z = -u * 48; });

    const rp = (tClock * 1.1) % 1;
    ringMesh.scale.setScalar(1 + rp * 4.2);
    ringMesh.material.opacity = (1 - rp) * 0.72;
    return pos;
  }

  function setMode(w2Blend) {
    scene.background.copy(skyDay).lerp(skyDusk, w2Blend);
    scene.fog.color.copy(scene.background);
    scene.fog.density = 0.0055 + w2Blend * 0.0045;
    sunLight.intensity = 1.45 - w2Blend * 0.48;
    hemiLight.intensity = 0.88 - w2Blend * 0.32;
    baseMat.color.setHex(0xe5e7eb).lerp(new THREE.Color(0x0f172a), w2Blend);
    tubeMat.opacity = w2Blend * 0.92;
    buildings.forEach(b => {
      if (!b.isCampus) {
        b.mat.color.copy(b.origColor).lerp(new THREE.Color(0x1e293b), w2Blend * 0.82);
        b.winMat.emissiveIntensity = 0.18 + w2Blend * 0.55;
      }
    });
  }

  function project(vec3) {
    const v = vec3.clone().project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * 1920,
      y: (-v.y * 0.5 + 0.5) * 1080,
      visible: v.z < 1
    };
  }

  return { renderer, scene, camera, routeCurve, busGrp, setBusAt, setMode, project };
};
