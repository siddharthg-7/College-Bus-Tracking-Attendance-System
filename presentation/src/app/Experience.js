import * as THREE from 'three';
import { StateMachine, PRES_STATES } from './StateMachine.js';
import { DemoDataAdapter } from './DemoDataAdapter.js';
import { CameraController } from './CameraController.js';
import { InputManager } from './InputManager.js';
import { setupLighting } from '../world/Lighting.js';
import { createRoadRoute } from '../world/RoadRoute.js';
import { createCampus } from '../world/Campus.js';
import { createBusStop } from '../world/BusStop.js';
import { HeroBus } from '../entities/Bus.js';
import { createDriver } from '../entities/Driver.js';
import { createStudent } from '../entities/Student.js';
import { createAdmin } from '../entities/Admin.js';
import { Choreography } from '../sequences/Choreography.js';
import { HUD } from '../ui/HUD.js';

export class Experience {
  constructor(canvas, uiRoot) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.dayBg = new THREE.Color(0xdbeafe);
    this.bpBg = new THREE.Color(0x071226);
    this.scene.background = this.dayBg.clone();
    this.scene.fog = new THREE.FogExp2(0xdbeafe, 0.0045);

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.2, 240);
    this.cameraCtrl = new CameraController(this.camera);

    setupLighting(this.scene);
    this.roadRoute = createRoadRoute(this.scene);
    this.campus = createCampus(this.scene, this.roadRoute.curve);
    this.busStop = createBusStop(this.scene, this.roadRoute.curve, 0.52);

    this.bus = new HeroBus(this.scene);
    this.driver = createDriver(this.scene);
    this.student = createStudent(this.scene);
    this.admin = createAdmin(this.scene);

    this.autoPlaying = false;
    this.blueprintBlend = 0;

    this.sm = new StateMachine((snap) => this._syncUI(snap));
    this.hud = new HUD(uiRoot, {
      onOverview: () => this._stopAutoAnd(() => this._goOverview()),
      onDriver: () => this._stopAutoAnd(() => this.choreo.runDriverSequence()),
      onStudent: () => this._stopAutoAnd(() => this.choreo.runStudentSequence()),
      onAdmin: () => this._stopAutoAnd(() => this.choreo.runAdminSequence()),
      onBlueprint: (force) => this._toggleBlueprint(force),
      onPause: () => this.choreo.togglePause(),
      onAuto: () => this._toggleAuto(),
      onReset: () => this._stopAutoAnd(() => this.choreo.reset()),
    });

    this.choreo = new Choreography({
      scene: this.scene,
      bus: this.bus,
      driver: this.driver,
      student: this.student,
      admin: this.admin,
      busStop: this.busStop,
      roadRoute: this.roadRoute,
      cameraCtrl: this.cameraCtrl,
      stateMachine: this.sm,
      onStatusText: (txt) => this.hud.setStatusText(txt),
    });

    const interactables = [
      this.driver.hitBox,
      this.student.hitBox,
      this.admin.hitBox,
      this.bus.hitBox,
      this.busStop.hitMesh,
      ...this.campus.interactables,
    ];

    this.input = new InputManager(this.canvas, this.camera, interactables, {
      onSelect: (target) => this._handleSelect(target),
      onLongPress: (target) => this._handleLongPress(target),
      onOrbit: (dx, dy) => this.cameraCtrl.orbit(dx, dy),
      onZoom: (delta) => this.cameraCtrl.zoom(delta),
      onKey: (e) => this._handleKey(e),
    });

    window.addEventListener('resize', () => this._onResize());

    this.choreo.reset();
    this._syncUI(this.sm.snapshot());
    this.clock = new THREE.Clock();
    this._tick();
  }

  _stopAutoAnd(fn) {
    this.autoPlaying = false;
    fn();
  }

  _goOverview() {
    this.sm.setState({ presState: PRES_STATES.OVERVIEW, selectedRole: null });
    this.cameraCtrl.focus(new THREE.Vector3(-6, 22, 44), new THREE.Vector3(-2, 1.5, 0));
    this.hud.setStatusText('Campus Overview — tap Driver, Student, or Admin');
  }

  _toggleBlueprint(force) {
    const next = typeof force === 'boolean' ? force : !this.sm.isBlueprint;
    this.sm.setState({ isBlueprint: next });
    this.roadRoute.setRouteActive(this.bus.u > 0.1 || this.choreo.driverBoarded, next ? 1 : 0);
  }

  _toggleAuto() {
    this.autoPlaying = !this.autoPlaying;
    this._syncUI(this.sm.snapshot());
    if (!this.autoPlaying) return;

    this.choreo.reset();
    this.choreo.runDriverSequence(() => {
      if (!this.autoPlaying) return;
      this.choreo.runStudentSequence(() => {
        if (!this.autoPlaying) return;
        this.choreo.runAdminSequence(() => {
          if (!this.autoPlaying) return;
          setTimeout(() => {
            if (this.autoPlaying) this.choreo.runFinale();
          }, 1200);
        });
      });
    });
  }

  _handleSelect(target) {
    this.autoPlaying = false;
    if (target === 'driver' || target === 'bus') this.choreo.runDriverSequence();
    else if (target === 'student') this.choreo.runStudentSequence();
    else if (target === 'admin') this.choreo.runAdminSequence();
  }

  _handleLongPress(target) {
    if (!this.sm.isPaused) this.choreo.togglePause();
    this.hud.setStatusText(`Paused on ${target.toUpperCase()} — drag to inspect or tap Resume`);
  }

  _handleKey(e) {
    const k = e.key.toLowerCase();
    if (k === '1') this._stopAutoAnd(() => this.choreo.runDriverSequence());
    else if (k === '2') this._stopAutoAnd(() => this.choreo.runStudentSequence());
    else if (k === '3') this._stopAutoAnd(() => this.choreo.runAdminSequence());
    else if (k === '4') this._stopAutoAnd(() => this.choreo.runFinale());
    else if (k === '5') this.hud.toggleArch();
    else if (k === '6') this.hud.toggleLive();
    else if (k === 'b') this._toggleBlueprint();
    else if (k === ' ') { e.preventDefault(); this.choreo.togglePause(); }
    else if (k === 'r') this._stopAutoAnd(() => this.choreo.reset());
    else if (k === 'a') this._toggleAuto();
    else if (k === 'h') this.hud.toggleVisibility();
    else if (e.key === 'Escape') {
      this.hud.toggleArch(false);
      this.hud.toggleLive(false);
      this._stopAutoAnd(() => this._goOverview());
    }
  }

  _syncUI(snap) {
    const etaText = DemoDataAdapter.computeSimulatedEta(this.bus.u, this.busStop.stopU);
    this.hud.update(snap, {
      etaText,
      studentBoarded: this.choreo?.studentBoarded,
      autoPlaying: this.autoPlaying,
    });
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _tick() {
    requestAnimationFrame(() => this._tick());
    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    const dt = this.sm.isPaused ? 0 : rawDt;
    const elapsed = this.clock.elapsedTime;

    // Smooth Blueprint Mode blend
    const targetBp = this.sm.isBlueprint ? 1 : 0;
    this.blueprintBlend += (targetBp - this.blueprintBlend) * Math.min(1, rawDt * 5);
    this.scene.background.copy(this.dayBg).lerp(this.bpBg, this.blueprintBlend);
    this.scene.fog.color.copy(this.scene.background);
    this.campus.setBlueprint(this.blueprintBlend);
    this.bus.setBlueprint(this.blueprintBlend);

    if (!this.sm.isPaused) {
      this.driver.update(dt, elapsed);
      this.student.update(dt, elapsed);
      this.admin.update(dt, elapsed);
      this.bus.updateGpsPulse(elapsed);
      this.roadRoute.updatePacket(elapsed * 0.25);
    }

    this.cameraCtrl.update(rawDt);
    this.renderer.render(this.scene, this.camera);
  }
}
