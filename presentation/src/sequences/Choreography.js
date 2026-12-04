import * as THREE from 'three';
import gsap from 'gsap';
import { BUS_STATES, PRES_STATES } from '../app/StateMachine.js';

export class Choreography {
  constructor({ scene, bus, driver, student, admin, busStop, roadRoute, cameraCtrl, stateMachine, onStatusText }) {
    this.scene = scene;
    this.bus = bus;
    this.driver = driver;
    this.student = student;
    this.admin = admin;
    this.busStop = busStop;
    this.roadRoute = roadRoute;
    this.cam = cameraCtrl;
    this.sm = stateMachine;
    this.onStatusText = onStatusText;
    this.activeTl = null;
    this.driverBoarded = false;
    this.studentBoarded = false;
  }

  _killActive() {
    if (this.activeTl) {
      this.activeTl.kill();
      this.activeTl = null;
    }
  }

  _clearSelections() {
    this.driver.setSelected(false);
    this.student.setSelected(false);
    this.admin.setSelected(false);
  }

  reset() {
    this._killActive();
    this._clearSelections();
    this.driverBoarded = false;
    this.studentBoarded = false;

    // Re-attach characters back to world scene cleanly
    this.scene.attach(this.driver.root);
    this.scene.attach(this.student.root);

    this.bus.setRoutePos(this.roadRoute.curve, 0.08);
    this.bus.setDoorOpen(0);
    this.bus.setTripActive(false);
    this.bus.setCutaway(false);
    this.roadRoute.setRouteActive(false, this.sm.isBlueprint ? 1 : 0);

    // Place Driver standing near front bus door
    const drvWait = new THREE.Vector3();
    this.bus.doorEntryOutside.getWorldPosition(drvWait);
    this.driver.root.position.copy(drvWait).add(new THREE.Vector3(-1.8, 0, 1.4));
    this.driver.root.lookAt(drvWait.x, 0, drvWait.z);
    this.driver.setPose('idle');

    // Place Student waiting at bus stop shelter checking phone
    this.student.root.position.copy(this.busStop.waitingSpot);
    this.student.root.position.y = 0;
    this.student.root.lookAt(this.busStop.boardingRoadPoint.x, 0, this.busStop.boardingRoadPoint.z);
    this.student.setPose('checkPhone');

    // Place Admin at Campus Operations Hall
    this.admin.root.position.set(22, 0, -15.5);
    this.admin.root.lookAt(14, 0, -4);
    this.admin.setPose('idle');

    this.cam.focus(new THREE.Vector3(-6, 22, 44), new THREE.Vector3(-2, 1.5, 0));
    this.sm.setState({
      presState: PRES_STATES.OVERVIEW,
      busState: BUS_STATES.IDLE,
      isPaused: false,
      selectedRole: null,
    });
    this.onStatusText('Tap Driver, Student, Admin, or Bus to explore');
  }

  togglePause() {
    const next = !this.sm.isPaused;
    if (this.activeTl) {
      next ? this.activeTl.pause() : this.activeTl.resume();
    }
    this.sm.setState({ isPaused: next });
    return next;
  }

  runDriverSequence(onDone) {
    if (this.driverBoarded) {
      this._focusDriverMoving();
      if (onDone) onDone();
      return;
    }
    this._killActive();
    this._clearSelections();
    this.driver.setSelected(true);
    this.sm.setState({ presState: PRES_STATES.DRIVER_SEQUENCE, busState: BUS_STATES.DOOR_OPENING, selectedRole: 'driver', isPaused: false });

    const busPos = this.bus.root.position.clone();
    this.cam.focus(busPos.clone().add(new THREE.Vector3(5.5, 4.2, 8.5)), busPos.clone().add(new THREE.Vector3(1.2, 1.2, 0)));

    const outPt = new THREE.Vector3();
    const inPt = new THREE.Vector3();
    this.bus.doorEntryOutside.getWorldPosition(outPt);
    this.bus.doorEntryInside.getWorldPosition(inPt);

    const doorProxy = { v: 0 };
    const uProxy = { u: this.bus.u };

    const tl = gsap.timeline({
      onComplete: () => {
        this.driverBoarded = true;
        this.bus.setCutaway(false);
        this.sm.setState({ busState: BUS_STATES.MOVING });
        this.onStatusText('Trip active — bus moving along simulated campus route');
        if (onDone) onDone();
      },
    });
    this.activeTl = tl;

    // 1. Driver walks to bus door
    tl.call(() => {
      this.onStatusText('Driver approaching bus cabin...');
      this.driver.setPose('walk');
      this.driver.root.lookAt(outPt.x, 0, outPt.z);
    });
    tl.to(this.driver.root.position, { x: outPt.x, y: 0, z: outPt.z, duration: 1.5, ease: 'power1.inOut' });

    // 2. Door opens + reveal cutaway so driver seating is visible
    tl.call(() => {
      this.driver.setPose('idle');
      this.onStatusText('Opening bus door...');
    });
    tl.to(doorProxy, {
      v: 1, duration: 0.7, ease: 'power2.out',
      onUpdate: () => this.bus.setDoorOpen(doorProxy.v),
    });

    // 3. Driver enters cabin & sits in driver seat
    tl.call(() => {
      this.sm.setState({ busState: BUS_STATES.DRIVER_ENTERING });
      this.bus.setCutaway(true);
      this.driver.setPose('walk');
    });
    tl.to(this.driver.root.position, { x: inPt.x, y: 0.54, z: inPt.z, duration: 0.9, ease: 'power1.inOut' });
    tl.call(() => {
      this.bus.root.attach(this.driver.root);
      this.driver.root.position.copy(this.bus.driverSeatAnchor.position);
      this.driver.root.rotation.copy(this.bus.driverSeatAnchor.rotation);
      this.driver.setPose('drive');
      this.sm.setState({ busState: BUS_STATES.DRIVER_SEATED });
      this.onStatusText('Driver seated — closing door & activating trip');
    });

    // 4. Door closes -> Headlights & GPS activate -> Bus drives to u=0.34
    tl.to(doorProxy, {
      v: 0, duration: 0.65, ease: 'power2.inOut',
      onUpdate: () => this.bus.setDoorOpen(doorProxy.v),
    });
    tl.call(() => {
      this.bus.setCutaway(false);
      this.bus.setTripActive(true);
      this.roadRoute.setRouteActive(true, this.sm.isBlueprint ? 1 : 0);
      this.sm.setState({ busState: BUS_STATES.TRIP_STARTING });
      this.onStatusText('Trip started (Demo) — sharing simulated GPS location');
    });
    tl.to(uProxy, {
      u: 0.34, duration: 2.8, ease: 'power1.inOut',
      onUpdate: () => {
        const prevU = this.bus.u;
        this.bus.setRoutePos(this.roadRoute.curve, uProxy.u);
        this.bus.spinWheels((uProxy.u - prevU) * 48);
        const bp = this.bus.root.position;
        this.cam.focus(bp.clone().add(new THREE.Vector3(4, 5.5, 11)), bp.clone().add(new THREE.Vector3(0, 1.2, 0)), false);
      },
    });
  }

  _focusDriverMoving() {
    this._clearSelections();
    this.driver.setSelected(true);
    const bp = this.bus.root.position;
    this.cam.focus(bp.clone().add(new THREE.Vector3(4, 5.5, 11)), bp.clone().add(new THREE.Vector3(0, 1.2, 0)));
    this.sm.setState({ presState: PRES_STATES.DRIVER_SEQUENCE, selectedRole: 'driver' });
    this.onStatusText('Driver seated — trip active along campus route (Demo)');
  }

  runStudentSequence(onDone) {
    if (this.studentBoarded) {
      const bp = this.bus.root.position;
      this.bus.setCutaway(true);
      this.cam.focus(bp.clone().add(new THREE.Vector3(3.5, 3.8, 7.5)), bp.clone().add(new THREE.Vector3(0, 1.2, 0)));
      this.sm.setState({ presState: PRES_STATES.STUDENT_SEQUENCE, selectedRole: 'student' });
      this.onStatusText('Demo attendance state: Boarded (cutaway view)');
      if (onDone) onDone();
      return;
    }

    this._killActive();
    this._clearSelections();
    this.student.setSelected(true);
    this.sm.setState({ presState: PRES_STATES.STUDENT_SEQUENCE, selectedRole: 'student', isPaused: false });

    // Ensure driver is aboard & trip active cleanly if judge jumped straight to Student
    if (!this.driverBoarded) {
      this.driverBoarded = true;
      this.bus.root.attach(this.driver.root);
      this.driver.root.position.copy(this.bus.driverSeatAnchor.position);
      this.driver.root.rotation.copy(this.bus.driverSeatAnchor.rotation);
      this.driver.setPose('drive');
      this.bus.setTripActive(true);
      this.roadRoute.setRouteActive(true, this.sm.isBlueprint ? 1 : 0);
    }

    const stopPt = this.busStop.boardingRoadPoint;
    this.cam.focus(stopPt.clone().add(new THREE.Vector3(6, 5.2, 10.5)), stopPt.clone().add(new THREE.Vector3(0, 1.2, 1.5)));

    const uProxy = { u: this.bus.u };
    const doorProxy = { v: 0 };

    const tl = gsap.timeline({
      onComplete: () => {
        this.studentBoarded = true;
        this.bus.setCutaway(false);
        this.sm.setState({ busState: BUS_STATES.MOVING });
        this.onStatusText('Demo attendance state: Boarded — bus resuming route');
        if (onDone) onDone();
      },
    });
    this.activeTl = tl;

    // 1. Student checks phone ETA; Bus approaches & decelerates to stopU
    tl.call(() => {
      this.student.setPose('checkPhone');
      this.sm.setState({ busState: BUS_STATES.APPROACHING_STOP });
      this.onStatusText('Student checking simulated ETA — bus approaching stop');
    });
    tl.to(uProxy, {
      u: this.busStop.stopU,
      duration: Math.max(1.2, (this.busStop.stopU - this.bus.u) * 8.5),
      ease: 'power2.out',
      onUpdate: () => {
        const prev = this.bus.u;
        this.bus.setRoutePos(this.roadRoute.curve, uProxy.u);
        this.bus.spinWheels((uProxy.u - prev) * 48);
      },
    });

    // 2. Stopped at stop -> Open Door -> Cutaway on
    tl.call(() => {
      this.sm.setState({ busState: BUS_STATES.STOPPED });
      this.onStatusText('Bus arrived at stop — opening door');
    });
    tl.to(doorProxy, {
      v: 1, duration: 0.7, ease: 'power2.out',
      onUpdate: () => this.bus.setDoorOpen(doorProxy.v),
    });

    // 3. Student walks to bus door & sits inside
    tl.call(() => {
      this.sm.setState({ busState: BUS_STATES.STUDENT_BOARDING });
      this.bus.setCutaway(true);
      this.student.setPose('walk');
      const outPt = new THREE.Vector3();
      this.bus.doorEntryOutside.getWorldPosition(outPt);
      this.student.root.lookAt(outPt.x, 0, outPt.z);
      this.onStatusText('Student boarding through front door...');
    });
    tl.to(this.student.root.position, {
      duration: 1.5, ease: 'power1.inOut',
      x: () => { const p = new THREE.Vector3(); this.bus.doorEntryOutside.getWorldPosition(p); return p.x; },
      z: () => { const p = new THREE.Vector3(); this.bus.doorEntryOutside.getWorldPosition(p); return p.z; },
    });
    tl.to(this.student.root.position, {
      duration: 0.85, ease: 'power1.inOut',
      y: 0.54,
      x: () => { const p = new THREE.Vector3(); this.bus.doorEntryInside.getWorldPosition(p); return p.x; },
      z: () => { const p = new THREE.Vector3(); this.bus.doorEntryInside.getWorldPosition(p); return p.z; },
    });
    tl.call(() => {
      this.bus.root.attach(this.student.root);
      this.student.root.position.copy(this.bus.studentSeatAnchor.position);
      this.student.root.rotation.copy(this.bus.studentSeatAnchor.rotation);
      this.student.setPose('sit');
      this.onStatusText('Demo attendance state: Boarded (seated inside bus)');
    });

    // 4. Pause briefly so judge sees seated student in cutaway, then close door
    tl.to({}, { duration: 1.1 });
    tl.call(() => {
      this.sm.setState({ busState: BUS_STATES.DOOR_CLOSING });
    });
    tl.to(doorProxy, {
      v: 0, duration: 0.65, ease: 'power2.inOut',
      onUpdate: () => this.bus.setDoorOpen(doorProxy.v),
    });
  }

  runAdminSequence(onDone) {
    this._killActive();
    this._clearSelections();
    this.admin.setSelected(true);
    this.bus.setCutaway(false);
    this.sm.setState({ presState: PRES_STATES.ADMIN_OVERVIEW, selectedRole: 'admin', isPaused: false });
    this.onStatusText('Admin Operations View — connected campus route & fleet state (Demo)');
    this.cam.focus(new THREE.Vector3(18, 16, 16), new THREE.Vector3(14, 1.5, -10));

    // Advance bus smoothly toward Campus Gate if not yet there
    if (this.bus.u < 0.78) {
      const uProxy = { u: this.bus.u };
      this.activeTl = gsap.to(uProxy, {
        u: 0.78, duration: 2.6, ease: 'power1.inOut',
        onUpdate: () => {
          const prev = this.bus.u;
          this.bus.setRoutePos(this.roadRoute.curve, uProxy.u);
          this.bus.spinWheels((uProxy.u - prev) * 48);
        },
        onComplete: () => { if (onDone) onDone(); },
      });
    } else if (onDone) {
      onDone();
    }
  }

  runFinale() {
    this._killActive();
    this._clearSelections();
    this.bus.setCutaway(false);
    this.sm.setState({ presState: PRES_STATES.FINALE, selectedRole: null, isBlueprint: true, isPaused: false });
    this.cam.focus(new THREE.Vector3(-4, 21, 39), new THREE.Vector3(0, 1.5, -2));
    this.onStatusText('ONE CAMPUS. THREE ROLES. ONE CONNECTED TRANSIT SYSTEM.');
  }
}
