import * as THREE from 'three';

export class InputManager {
  constructor(canvas, camera, interactables, handlers) {
    this.canvas = canvas;
    this.camera = camera;
    this.interactables = interactables;
    this.handlers = handlers; // { onSelect, onLongPress, onOrbit, onZoom, onKey }

    this.raycaster = new THREE.Raycaster();
    this.pointers = new Map();
    this.downInfo = null;
    this.longPressTimer = null;
    this.longPressFired = false;
    this.lastPinchDist = null;

    this._bindEvents();
  }

  _bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => this._onDown(e));
    window.addEventListener('pointermove', (e) => this._onMove(e));
    window.addEventListener('pointerup', (e) => this._onUp(e));
    window.addEventListener('pointercancel', (e) => this._onCancel(e));
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.handlers.onZoom(e.deltaY);
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      this.handlers.onKey(e);
    });
  }

  _clearLongPress() {
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  _pick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, true);
    for (const h of hits) {
      if (h.object.userData && h.object.userData.interactTarget) {
        return h.object.userData.interactTarget;
      }
    }
    return null;
  }

  _onDown(e) {
    if (e.target !== this.canvas) return;
    this.canvas.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pointers.size === 1) {
      this.longPressFired = false;
      this.downInfo = { x: e.clientX, y: e.clientY, time: performance.now(), moved: false };
      this._clearLongPress();
      const target = this._pick(e.clientX, e.clientY);
      if (target) {
        this.longPressTimer = setTimeout(() => {
          this.longPressFired = true;
          this.handlers.onLongPress(target);
        }, 500);
      }
    } else if (this.pointers.size === 2) {
      this._clearLongPress();
      const pts = [...this.pointers.values()];
      this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  }

  _onMove(e) {
    if (!this.pointers.has(e.pointerId)) return;
    const prev = this.pointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pointers.size === 1 && this.downInfo) {
      const totalMove = Math.hypot(e.clientX - this.downInfo.x, e.clientY - this.downInfo.y);
      if (totalMove > 8) {
        this.downInfo.moved = true;
        this._clearLongPress();
        this.handlers.onOrbit(dx, dy);
      }
    } else if (this.pointers.size === 2) {
      const pts = [...this.pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.lastPinchDist !== null) {
        const diff = this.lastPinchDist - dist;
        this.handlers.onZoom(diff * 4.5);
      }
      this.lastPinchDist = dist;
    }
  }

  _onUp(e) {
    this._clearLongPress();
    if (this.pointers.size === 1 && this.downInfo && !this.downInfo.moved && !this.longPressFired) {
      const target = this._pick(e.clientX, e.clientY);
      if (target) this.handlers.onSelect(target);
    }
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.lastPinchDist = null;
    if (this.pointers.size === 0) this.downInfo = null;
  }

  _onCancel(e) {
    this._clearLongPress();
    this.pointers.delete(e.pointerId);
    this.lastPinchDist = null;
    this.downInfo = null;
  }
}
