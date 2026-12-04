import {
  createIcons,
  Compass,
  Bus,
  GraduationCap,
  Shield,
  Box,
  Network,
  MonitorPlay,
  Pause,
  Play,
  Sparkles,
  RotateCcw,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  X,
  Smartphone,
  GitBranch,
  Radio,
  Zap,
  ShieldCheck,
  LayoutDashboard,
  Film,
  ExternalLink,
  MapPin,
  Clapperboard,
  Columns2,
} from 'lucide';
import { DemoDataAdapter } from '../app/DemoDataAdapter.js';
import { PRES_STATES } from '../app/StateMachine.js';
import { ArchitectureOverlay } from './ArchitectureOverlay.js';
import { LiveBridgeModal } from './LiveBridgeModal.js';

const ICON_SET = {
  Compass,
  Bus,
  GraduationCap,
  Shield,
  Box,
  Network,
  MonitorPlay,
  Pause,
  Play,
  Sparkles,
  RotateCcw,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  X,
  Smartphone,
  GitBranch,
  Radio,
  Zap,
  ShieldCheck,
  LayoutDashboard,
  Film,
  ExternalLink,
  MapPin,
  Clapperboard,
  Columns2,
};

const STAGES = [
  { id: 'overview', label: '1 · World' },
  { id: 'driver', label: '2 · Driver' },
  { id: 'student', label: '3 · Student' },
  { id: 'admin', label: '4 · Admin' },
  { id: 'arch', label: '5 · Architecture' },
  { id: 'live', label: '6 · Live App' },
];

export class HUD {
  constructor(root, callbacks) {
    this.root = root;
    this.cb = callbacks;
    this.statusText = 'Tap Driver, Student, Admin, or Bus to explore';
    this.hudHidden = false;
    this.stageIndex = 0;
    this._renderStructure();

    this.archOverlay = new ArchitectureOverlay(this.root, {
      onSelectNode: (node) => {
        if (node === 'driver') this.cb.onDriver();
        else if (node === 'student') this.cb.onStudent();
        else if (node === 'admin') this.cb.onAdmin();
        else this.cb.onOverview();
      },
      onClose: () => this.toggleArch(false),
    });

    this.liveModal = new LiveBridgeModal(this.root, {
      onClose: () => this.toggleLive(false),
      onRunCinematic: () => {
        this.toggleLive(false);
        this.setVisibility(false);
        this.cb.onAuto();
      },
    });

    this._refreshIcons();
  }

  _refreshIcons() {
    createIcons({ icons: ICON_SET, root: this.root });
  }

  _renderStructure() {
    this.root.innerHTML = `
      <div class="top-header hud-hideable">
        <div class="header-pills">
          <div class="demo-pill"><span class="demo-dot"></span> ${DemoDataAdapter.dataSourceLabel} · HK41-20261124-0009</div>
          <div class="stage-stepper" aria-label="Presentation stage">
            <button class="step-arrow" data-step="-1" type="button" aria-label="Previous stage"><i data-lucide="chevron-left"></i></button>
            <span class="stage-label" id="stage-label">1 · World</span>
            <button class="step-arrow" data-step="1" type="button" aria-label="Next stage"><i data-lucide="chevron-right"></i></button>
          </div>
        </div>
        <h1 class="main-title">College Bus Tracking &amp; Attendance</h1>
        <p class="main-sub">One connected journey from driver to student to campus operations.</p>
        <div class="status-banner" id="status-banner">${this.statusText}</div>
      </div>

      <aside class="role-panel hud-hideable" id="role-panel">
        <div class="rp-kicker" id="rp-kicker">CAMPUS OVERVIEW</div>
        <div class="rp-title" id="rp-title">Tap a role or object to explore</div>
        <div class="rp-rows" id="rp-rows"></div>
      </aside>

      <button class="restore-hud-btn" id="restore-hud-btn" type="button" aria-label="Show presentation controls">
        <i data-lucide="eye"></i> Show UI
      </button>

      <nav class="controls-dock hud-hideable" aria-label="Presentation controls">
        <button class="ctrl-btn active" data-act="overview" type="button"><i data-lucide="compass"></i><span>Overview</span></button>
        <button class="ctrl-btn" data-act="driver" type="button"><i data-lucide="bus"></i><span>Driver</span></button>
        <button class="ctrl-btn" data-act="student" type="button"><i data-lucide="graduation-cap"></i><span>Student</span></button>
        <button class="ctrl-btn" data-act="admin" type="button"><i data-lucide="shield"></i><span>Admin</span></button>
        <span class="dock-sep" aria-hidden="true"></span>
        <button class="ctrl-btn" data-act="blueprint" type="button"><i data-lucide="box"></i><span>Blueprint</span></button>
        <button class="ctrl-btn" data-act="arch" type="button"><i data-lucide="network"></i><span>Arch</span></button>
        <button class="ctrl-btn" data-act="live" type="button"><i data-lucide="monitor-play"></i><span>Live</span></button>
        <span class="dock-sep" aria-hidden="true"></span>
        <button class="ctrl-btn" data-act="pause" type="button"><i data-lucide="pause"></i><span>Pause</span></button>
        <button class="ctrl-btn" data-act="auto" type="button"><i data-lucide="sparkles"></i><span>Auto</span></button>
        <button class="ctrl-btn" data-act="reset" type="button"><i data-lucide="rotate-ccw"></i><span>Reset</span></button>
        <button class="ctrl-btn icon-only" data-act="hide" type="button" title="Hide HUD [H]" aria-label="Hide HUD"><i data-lucide="eye-off"></i></button>
      </nav>
    `;

    this.root.querySelector('#restore-hud-btn').addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.querySelector('#restore-hud-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.setVisibility(true);
    });

    this.root.querySelectorAll('.step-arrow').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.stepStage(Number(btn.dataset.step));
      });
    });

    this.root.querySelectorAll('.ctrl-btn').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = btn.dataset.act;
        if (act === 'overview') this.goStage(0);
        if (act === 'driver') this.goStage(1);
        if (act === 'student') this.goStage(2);
        if (act === 'admin') this.goStage(3);
        if (act === 'blueprint') this.cb.onBlueprint();
        if (act === 'arch') this.toggleArch();
        if (act === 'live') this.toggleLive();
        if (act === 'pause') this.cb.onPause();
        if (act === 'auto') this.cb.onAuto();
        if (act === 'reset') {
          this.toggleArch(false);
          this.toggleLive(false);
          this.stageIndex = 0;
          this._updateStageLabel();
          this.cb.onReset();
        }
        if (act === 'hide') this.setVisibility(false);
      });
    });
  }

  _updateStageLabel() {
    const lbl = this.root.querySelector('#stage-label');
    if (lbl) lbl.textContent = STAGES[this.stageIndex].label;
  }

  stepStage(delta) {
    const next = (this.stageIndex + delta + STAGES.length) % STAGES.length;
    this.goStage(next);
  }

  goStage(idx) {
    this.stageIndex = idx;
    this._updateStageLabel();
    const id = STAGES[idx].id;
    if (id !== 'arch') this.toggleArch(false);
    if (id !== 'live') this.toggleLive(false);

    if (id === 'overview') this.cb.onOverview();
    else if (id === 'driver') this.cb.onDriver();
    else if (id === 'student') this.cb.onStudent();
    else if (id === 'admin') this.cb.onAdmin();
    else if (id === 'arch') this.toggleArch(true);
    else if (id === 'live') this.toggleLive(true);
  }

  toggleArch(force) {
    const next = typeof force === 'boolean' ? force : !this.archOverlay.visible;
    if (next) this.toggleLive(false);
    this.archOverlay.setVisible(next);
    if (next && !this.root.classList.contains('is-blueprint')) {
      this.cb.onBlueprint(true);
    }
    const btn = this.root.querySelector('[data-act="arch"]');
    if (btn) btn.classList.toggle('active', next);
    if (next) {
      this.stageIndex = 4;
      this._updateStageLabel();
    }
  }

  toggleLive(force) {
    const next = typeof force === 'boolean' ? force : !this.liveModal.visible;
    if (next) this.toggleArch(false);
    this.liveModal.setVisible(next);
    const btn = this.root.querySelector('[data-act="live"]');
    if (btn) btn.classList.toggle('active', next);
    if (next) {
      this.stageIndex = 5;
      this._updateStageLabel();
    }
  }

  setStatusText(txt) {
    this.statusText = txt;
    const el = this.root.querySelector('#status-banner');
    if (el) el.textContent = txt;
  }

  setVisibility(visible) {
    this.hudHidden = !visible;
    this.root.classList.toggle('hud-hidden', this.hudHidden);
  }

  toggleVisibility() {
    this.setVisibility(this.hudHidden);
  }

  update(snap, extra = {}) {
    this.root.classList.toggle('is-blueprint', snap.isBlueprint);

    if (snap.selectedRole === 'driver') this.stageIndex = 1;
    else if (snap.selectedRole === 'student') this.stageIndex = 2;
    else if (snap.selectedRole === 'admin') this.stageIndex = 3;
    else if (!this.archOverlay?.visible && !this.liveModal?.visible && snap.presState === PRES_STATES.OVERVIEW) {
      this.stageIndex = 0;
    }
    this._updateStageLabel();

    const setActive = (act, cond) => {
      const b = this.root.querySelector(`[data-act="${act}"]`);
      if (b) b.classList.toggle('active', cond);
    };
    setActive('overview', snap.presState === PRES_STATES.OVERVIEW && !this.archOverlay?.visible && !this.liveModal?.visible);
    setActive('driver', snap.selectedRole === 'driver');
    setActive('student', snap.selectedRole === 'student');
    setActive('admin', snap.selectedRole === 'admin');
    setActive('blueprint', snap.isBlueprint);
    setActive('pause', snap.isPaused);
    setActive('auto', !!extra.autoPlaying);

    const pauseBtn = this.root.querySelector('[data-act="pause"] span');
    if (pauseBtn) pauseBtn.textContent = snap.isPaused ? 'Resume' : 'Pause';

    const kicker = this.root.querySelector('#rp-kicker');
    const title = this.root.querySelector('#rp-title');
    const rows = this.root.querySelector('#rp-rows');

    if (snap.selectedRole === 'driver') {
      kicker.textContent = 'DRIVER WORKFLOW (DEMO)';
      title.textContent = 'Driver Console & Trip';
      rows.innerHTML = `
        <div class="rp-row"><span class="rp-k">Bus State</span><span class="rp-v">${snap.busState}</span></div>
        <div class="rp-row"><span class="rp-k">Location Sharing</span><span class="rp-v">Simulated Demo</span></div>
        <div class="rp-row"><span class="rp-k">Real App Feature</span><span class="rp-v">Kalman + Socket.IO</span></div>
      `;
    } else if (snap.selectedRole === 'student') {
      kicker.textContent = 'STUDENT WORKFLOW (DEMO)';
      title.textContent = 'Stop Arrival & Boarding';
      rows.innerHTML = `
        <div class="rp-row"><span class="rp-k">Simulated ETA</span><span class="rp-v">${extra.etaText || '~3 min'}</span></div>
        <div class="rp-row"><span class="rp-k">Boarding State</span><span class="rp-v">${extra.studentBoarded ? 'Boarded (Demo)' : 'Waiting at stop'}</span></div>
        <div class="rp-row"><span class="rp-k">Real App Rule</span><span class="rp-v">10-Min Lock (SQLite)</span></div>
      `;
    } else if (snap.selectedRole === 'admin') {
      kicker.textContent = 'ADMIN OPERATIONS (DEMO)';
      title.textContent = 'Campus Fleet Overview';
      rows.innerHTML = `
        <div class="rp-row"><span class="rp-k">Active Demo Bus</span><span class="rp-v">${snap.busState}</span></div>
        <div class="rp-row"><span class="rp-k">Student Boarding</span><span class="rp-v">${extra.studentBoarded ? 'Boarded (Demo)' : 'Pending'}</span></div>
        <div class="rp-row"><span class="rp-k">Real App Cache</span><span class="rp-v">Redis (600s TTL)</span></div>
      `;
    } else if (snap.presState === PRES_STATES.FINALE) {
      kicker.textContent = 'CONNECTED SYSTEM';
      title.textContent = 'One Campus. Three Roles.';
      rows.innerHTML = `
        <div class="rp-row"><span class="rp-k">Tracking</span><span class="rp-v">Socket.IO + Kalman</span></div>
        <div class="rp-row"><span class="rp-k">Routing</span><span class="rp-v">Dijkstra + Haversine</span></div>
        <div class="rp-row"><span class="rp-k">Attendance</span><span class="rp-v">10-Min Auto-Lock</span></div>
      `;
    } else {
      kicker.textContent = 'CAMPUS OVERVIEW';
      title.textContent = 'Tap Driver, Student, or Admin';
      rows.innerHTML = `
        <div class="rp-row"><span class="rp-k">Touch</span><span class="rp-v">Tap object · Drag · Pinch</span></div>
        <div class="rp-row"><span class="rp-k">Long-Press</span><span class="rp-v">Hold 0.5s to inspect</span></div>
        <div class="rp-row"><span class="rp-k">Data Source</span><span class="rp-v">Demo / Simulated</span></div>
      `;
    }
  }
}
