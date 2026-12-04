import * as THREE from 'three';

// Coherent, articulated stylized-realistic low-poly human figure
// Supports idle, walk, checkPhone, sit, and drive poses with natural limb pivots
export class ArticulatedCharacter {
  constructor({ shirtColor, pantsColor, skinColor = 0xe0a97d, hairColor = 0x1e293b, role = 'student' }) {
    this.root = new THREE.Group();
    this.pose = 'idle'; // idle | walk | checkPhone | sit | drive
    this.walkPhase = 0;

    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.75 });
    const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.55 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });

    // Pelvis / Hips pivot (height ~0.92m standing, ~0.48m seated)
    this.hips = new THREE.Group();
    this.hips.position.y = 0.88;
    this.root.add(this.hips);

    // Legs (pivoted at hip)
    this.legL = this._makeLeg(pantsMat, shoeMat);
    this.legL.position.set(-0.14, 0, 0);
    this.legR = this._makeLeg(pantsMat, shoeMat);
    this.legR.position.set(0.14, 0, 0);
    this.hips.add(this.legL, this.legR);

    // Torso
    this.torso = new THREE.Group();
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.24), shirtMat);
    chest.position.y = 0.30;
    chest.castShadow = true;
    this.torso.add(chest);
    this.hips.add(this.torso);

    // Role Props
    if (role === 'student') {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.44, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.65 })
      );
      pack.position.set(0, 0.30, -0.19);
      pack.castShadow = true;
      this.torso.add(pack);
    }

    // Arms (pivoted at shoulder)
    this.armL = this._makeArm(shirtMat, skinMat);
    this.armL.position.set(-0.29, 0.54, 0);
    this.armR = this._makeArm(shirtMat, skinMat);
    this.armR.position.set(0.29, 0.54, 0);
    this.torso.add(this.armL, this.armR);

    // Phone / Tablet prop in right hand
    if (role === 'student' || role === 'driver') {
      const phone = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.15, 0.02),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      phone.position.set(0, -0.46, 0.06);
      this.armR.add(phone);
      this.handProp = phone;
    } else if (role === 'admin') {
      const tablet = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.30, 0.025),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x10b981, emissiveIntensity: 0.35 })
      );
      tablet.position.set(0, -0.46, 0.10);
      this.armR.add(tablet);
      this.handProp = tablet;
    }

    // Neck & Head
    this.head = new THREE.Group();
    this.head.position.set(0, 0.64, 0);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), skinMat);
    skull.position.y = 0.16;
    skull.castShadow = true;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hair.position.y = 0.18;
    this.head.add(skull, hair);

    if (role === 'driver') {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.20, 0.10, 14),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a })
      );
      cap.position.y = 0.28;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.18), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      brim.position.set(0, 0.24, 0.16);
      this.head.add(cap, brim);
    }
    this.torso.add(this.head);

    // Selection Ring (subtle, shown only when selected)
    this.selectRingMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4, side: THREE.DoubleSide, transparent: true, opacity: 0.0,
    });
    this.selectRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.68, 32), this.selectRingMat);
    this.selectRing.rotation.x = -Math.PI / 2;
    this.selectRing.position.y = 0.04;
    this.root.add(this.selectRing);

    // Generous semantic touch hitbox
    this.hitBox = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.1, 10), new THREE.MeshBasicMaterial({ visible: false }));
    this.hitBox.position.y = 1.05;
    this.hitBox.userData.interactTarget = role;
    this.root.add(this.hitBox);
  }

  _makeLeg(pantsMat, shoeMat) {
    const g = new THREE.Group();
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.80, 0.18), pantsMat);
    leg.position.y = -0.40;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.10, 0.26), shoeMat);
    shoe.position.set(0, -0.82, 0.04);
    g.add(leg, shoe);
    return g;
  }

  _makeArm(shirtMat, skinMat) {
    const g = new THREE.Group();
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.14), shirtMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), skinMat);
    hand.position.y = -0.46;
    g.add(sleeve, hand);
    return g;
  }

  setSelected(selected) {
    this.selectRingMat.opacity = selected ? 0.85 : 0.0;
  }

  setPose(pose) {
    this.pose = pose;
  }

  update(dt, tClock) {
    if (this.pose === 'walk') {
      this.walkPhase += dt * 8.5;
      const s = Math.sin(this.walkPhase) * 0.55;
      this.hips.position.y = 0.88 + Math.abs(Math.sin(this.walkPhase)) * 0.04;
      this.legL.rotation.x = s;
      this.legR.rotation.x = -s;
      this.armL.rotation.x = -s * 0.7;
      this.armR.rotation.x = s * 0.7;
      this.head.rotation.x = 0;
    } else if (this.pose === 'sit' || this.pose === 'drive') {
      this.hips.position.y = 0.44;
      this.legL.rotation.x = -1.35;
      this.legR.rotation.x = -1.35;
      if (this.pose === 'drive') {
        this.armL.rotation.x = -1.05;
        this.armR.rotation.x = -1.05;
        this.head.rotation.x = 0.05;
      } else {
        this.armL.rotation.x = -0.35;
        this.armR.rotation.x = -0.65;
      }
    } else if (this.pose === 'checkPhone') {
      this.hips.position.y = 0.88;
      this.legL.rotation.x = 0;
      this.legR.rotation.x = 0;
      this.armL.rotation.x = 0.05;
      this.armR.rotation.x = -1.15 + Math.sin(tClock * 2.4) * 0.05;
      this.head.rotation.x = 0.28;
    } else {
      // Idle gentle breathing
      this.hips.position.y = 0.88 + Math.sin(tClock * 2.0) * 0.015;
      this.legL.rotation.x = 0;
      this.legR.rotation.x = 0;
      this.armL.rotation.x = 0;
      this.armR.rotation.x = 0;
      this.head.rotation.x = 0;
    }
  }
}
