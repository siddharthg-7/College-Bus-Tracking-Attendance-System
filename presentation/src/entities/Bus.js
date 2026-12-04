import * as THREE from 'three';

export class HeroBus {
  constructor(scene) {
    this.root = new THREE.Group();
    this.blueprintEdges = [];
    this.wheels = [];
    this.u = 0.08;
    this.doorOpen = 0;

    // Materials (kept references for cutaway & blueprint transitions)
    this.bodyLowerMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.12 });
    this.bodyUpperMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc, roughness: 0.28, metalness: 0.08, transparent: true, opacity: 1.0,
    });
    this.cutawayWallMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc, roughness: 0.28, transparent: true, opacity: 1.0,
    });
    this.glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a, roughness: 0.12, metalness: 0.65, transparent: true, opacity: 0.42,
    });
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.25 });
    this.stripeMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 });

    this._buildGeometry();
    scene.add(this.root);
  }

  _addBlueprintEdge(mesh, color = 0x22d3ee) {
    const edges = new THREE.EdgesGeometry(mesh.geometry);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.0 });
    mesh.add(new THREE.LineSegments(edges, mat));
    this.blueprintEdges.push(mat);
  }

  _buildGeometry() {
    // Interior Floor Platform
    const floor = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.16, 2.2), this.trimMat);
    floor.position.set(0, 0.44, 0);
    floor.castShadow = true;
    this.root.add(floor);

    // Lower Chassis Skirt (Amber-Gold)
    const lower = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.64, 2.28), this.bodyLowerMat);
    lower.position.set(0, 0.80, 0);
    lower.castShadow = true;
    this._addBlueprintEdge(lower);
    this.root.add(lower);

    // Cobalt Accent Stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(6.24, 0.16, 2.31), this.stripeMat);
    stripe.position.set(0, 1.08, 0);
    this.root.add(stripe);

    // Left Wall (-Z) & Rear Wall (-X)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(6.1, 1.08, 0.12), this.bodyUpperMat);
    leftWall.position.set(0, 1.66, -1.06);
    leftWall.castShadow = true;
    this.root.add(leftWall);

    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.08, 2.24), this.bodyUpperMat);
    rearWall.position.set(-3.0, 1.66, 0);
    rearWall.castShadow = true;
    this.root.add(rearWall);

    // Right Wall (+Z) split around Door Opening (door is at x = +1.7..+2.5)
    const rightWallRear = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.08, 0.10), this.cutawayWallMat);
    rightWallRear.position.set(-0.7, 1.66, 1.08);
    this.root.add(rightWallRear);

    // Panoramic Side Windows (visual glass panes)
    for (let i = 0; i < 4; i++) {
      const paneL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.14), this.glassMat);
      paneL.position.set(-2.1 + i * 1.15, 1.72, -1.06);
      const paneR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.12), this.glassMat);
      paneR.position.set(-2.1 + i * 1.15, 1.72, 1.08);
      this.root.add(paneL, paneR);
    }

    // Roof (cutaway-aware so interior seats/driver/student can be seen cleanly!)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.16, 0.16, 2.26), this.cutawayWallMat);
    roof.position.set(0, 2.24, 0);
    roof.castShadow = true;
    this._addBlueprintEdge(roof);
    this.root.add(roof);

    // Front Windshield + Nose
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.88, 2.02), this.glassMat);
    windshield.position.set(3.02, 1.66, 0);
    windshield.rotation.z = 0.12;
    this.root.add(windshield);

    const frontFace = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 2.24), this.bodyLowerMat);
    frontFace.position.set(3.04, 0.84, 0);
    this.root.add(frontFace);

    // Realistic Front & Rear Bumpers + Side Mirrors
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 2.36), this.trimMat);
    fBumper.position.set(3.16, 0.44, 0);
    const rBumper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 2.34), this.trimMat);
    rBumper.position.set(-3.14, 0.44, 0);
    this.root.add(fBumper, rBumper);

    [-1.22, 1.22].forEach((mz) => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.08), this.trimMat);
      mirror.position.set(2.96, 1.64, mz);
      this.root.add(mirror);
    });

    // Headlights (emissive activates on Trip Start) & Taillights
    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.1,
    });
    [-0.82, 0.82].forEach((hz) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.28), this.headlightMat);
      hl.position.set(3.13, 0.72, hz);
      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.18, 0.26),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      tl.position.set(-3.11, 0.74, hz);
      this.root.add(hl, tl);
    });

    // Interior Driver Seat + Steering Wheel + Passenger Seats
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
    const drvSeat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.52), seatMat);
    drvSeat.position.set(2.25, 0.68, -0.58);
    const drvBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.50), seatMat);
    drvBack.position.set(2.02, 1.02, -0.58);
    const wheelRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.035, 8, 18),
      this.trimMat
    );
    wheelRing.position.set(2.68, 1.18, -0.58);
    wheelRing.rotation.y = Math.PI / 2;
    wheelRing.rotation.x = 0.4;
    this.root.add(drvSeat, drvBack, wheelRing);

    // Passenger Seats
    [-1.8, -0.8, 0.2, 1.1].forEach((sx) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.55), seatMat);
      s.position.set(sx, 0.68, 0.55);
      const sb = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.58, 0.54), seatMat);
      sb.position.set(sx - 0.20, 0.98, 0.55);
      this.root.add(s, sb);
    });

    // Anchors inside bus for Driver & Student
    this.driverSeatAnchor = new THREE.Object3D();
    this.driverSeatAnchor.position.set(2.25, 0.54, -0.58);
    this.driverSeatAnchor.rotation.y = Math.PI / 2;
    this.root.add(this.driverSeatAnchor);

    this.studentSeatAnchor = new THREE.Object3D();
    this.studentSeatAnchor.position.set(0.25, 0.54, 0.55);
    this.studentSeatAnchor.rotation.y = Math.PI / 2;
    this.root.add(this.studentSeatAnchor);

    this.doorEntryOutside = new THREE.Object3D();
    this.doorEntryOutside.position.set(2.1, 0.0, 2.05);
    this.root.add(this.doorEntryOutside);

    this.doorEntryInside = new THREE.Object3D();
    this.doorEntryInside.position.set(2.1, 0.54, 0.4);
    this.root.add(this.doorEntryInside);

    // Hinged Animated Door Pivot (+Z front right)
    this.doorPivot = new THREE.Group();
    this.doorPivot.position.set(2.58, 0.52, 1.10);
    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 1.56, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
    );
    doorPanel.position.set(-0.43, 0.78, 0);
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.10), this.glassMat);
    doorGlass.position.set(-0.43, 1.06, 0);
    this.doorPivot.add(doorPanel, doorGlass);
    this.root.add(this.doorPivot);

    // Roof AC + GPS Beacon Pod & Signal Ring
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 1.2), this.bodyUpperMat);
    ac.position.set(-0.8, 2.38, 0);
    this.beaconMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4, emissive: 0x06b6d4, emissiveIntensity: 0.25,
    });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.18, 16), this.beaconMat);
    beacon.position.set(1.9, 2.38, 0);
    this.gpsRingMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4, side: THREE.DoubleSide, transparent: true, opacity: 0.0,
    });
    this.gpsRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 36), this.gpsRingMat);
    this.gpsRing.rotation.x = -Math.PI / 2;
    this.gpsRing.position.set(1.9, 2.50, 0);
    this.root.add(ac, beacon, this.gpsRing);

    // 4 Detailed Wheels
    const tireGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.30, 24).rotateX(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.25 });
    [[-1.85, 0.44, 1.05], [1.85, 0.44, 1.05], [-1.85, 0.44, -1.05], [1.85, 0.44, -1.05]].forEach(([wx, wy, wz]) => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 12).rotateX(Math.PI / 2), rimMat);
      wg.add(tire, rim);
      wg.position.set(wx, wy, wz);
      this.root.add(wg);
      this.wheels.push(wg);
    });

    // Generous semantic raycast hitbox for Bus
    this.hitBox = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.6, 2.6), new THREE.MeshBasicMaterial({ visible: false }));
    this.hitBox.position.set(0, 1.3, 0);
    this.hitBox.userData.interactTarget = 'bus';
    this.root.add(this.hitBox);
  }

  setRoutePos(curve, u) {
    this.u = u;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    this.root.position.copy(p);
    this.root.lookAt(p.clone().add(t));
    this.root.rotateY(-Math.PI / 2);
  }

  spinWheels(speedDelta) {
    this.wheels.forEach((w) => {
      w.rotation.z -= speedDelta;
    });
  }

  setDoorOpen(amount) {
    this.doorOpen = amount;
    // Swing door outward cleanly
    this.doorPivot.rotation.y = -amount * 1.35;
  }

  setTripActive(active) {
    this.headlightMat.emissiveIntensity = active ? 2.2 : 0.1;
    this.beaconMat.emissiveIntensity = active ? 1.8 : 0.25;
    this._tripActive = active;
  }

  setCutaway(enabled) {
    this.cutawayWallMat.opacity = enabled ? 0.22 : 1.0;
    this.cutawayWallMat.depthWrite = !enabled;
  }

  setBlueprint(blend) {
    this.blueprintEdges.forEach((m) => {
      m.opacity = blend * 0.9;
    });
  }

  updateGpsPulse(tClock) {
    if (!this._tripActive) {
      this.gpsRingMat.opacity = 0;
      return;
    }
    const rp = (tClock * 0.95) % 1;
    this.gpsRing.scale.setScalar(1 + rp * 4.2);
    this.gpsRingMat.opacity = (1 - rp) * 0.72;
  }
}
