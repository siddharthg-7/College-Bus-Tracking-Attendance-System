export class ArchitectureOverlay {
  constructor(root, { onSelectNode, onClose }) {
    this.root = root;
    this.onSelectNode = onSelectNode;
    this.onClose = onClose;
    this.visible = false;
    this.el = document.createElement('section');
    this.el.className = 'arch-overlay';
    this.el.setAttribute('aria-label', 'System Architecture');
    this._render();
    this.root.appendChild(this.el);
  }

  _render() {
    this.splitActive = false;
    this.el.innerHTML = `
      <div class="arch-card">
        <div class="arch-head">
          <div class="arch-title-wrap">
            <span class="arch-badge"><i data-lucide="network"></i> SYSTEM ARCHITECTURE</span>
            <span class="arch-sub">Tap any node to focus in 3D</span>
          </div>
          <div class="arch-actions">
            <button class="bridge-tab" id="arch-split-btn" type="button" title="Split-screen 3D + Exact Archify Diagram">
              <i data-lucide="columns-2"></i> Split Screen
            </button>
            <a class="bridge-ext" href="/architecture.html" target="_blank" rel="noopener noreferrer">
              <i data-lucide="external-link"></i> Exact Diagram
            </a>
            <button class="icon-close-btn" type="button" aria-label="Close architecture">
              <i data-lucide="x"></i>
            </button>
          </div>
        </div>

        <div class="arch-stage" id="arch-stage-quick">
          <svg class="arch-wires" viewBox="0 0 820 300" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="wireGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35" />
                <stop offset="50%" stop-color="#22d3ee" stop-opacity="0.95" />
                <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.35" />
              </linearGradient>
            </defs>

            <!-- Driver -> Realtime Core -->
            <path id="p-drv" class="wire-base" d="M 155 150 C 225 150, 235 150, 315 150" />
            <path class="wire-flow" d="M 155 150 C 225 150, 235 150, 315 150" />

            <!-- Realtime Core -> Routing -->
            <path class="wire-base" d="M 410 110 C 410 75, 410 75, 410 58" />
            <path class="wire-flow" d="M 410 110 C 410 75, 410 75, 410 58" />

            <!-- Realtime Core -> Cache & Attendance -->
            <path class="wire-base" d="M 410 190 C 410 220, 360 225, 325 245" />
            <path class="wire-flow" d="M 410 190 C 410 220, 360 225, 325 245" />
            <path class="wire-base" d="M 410 190 C 410 220, 460 225, 495 245" />
            <path class="wire-flow" d="M 410 190 C 410 220, 460 225, 495 245" />

            <!-- Realtime Core -> Student & Admin -->
            <path class="wire-base" d="M 505 150 C 580 150, 585 88, 655 88" />
            <path class="wire-flow" d="M 505 150 C 580 150, 585 88, 655 88" />
            <path class="wire-base" d="M 505 150 C 580 150, 585 212, 655 212" />
            <path class="wire-flow" d="M 505 150 C 580 150, 585 212, 655 212" />
          </svg>

          <button class="arch-node node-driver" data-node="driver" type="button">
            <span class="node-ico"><i data-lucide="smartphone"></i></span>
            <span class="node-name">Driver App</span>
            <span class="node-tag">GPS · Sim · Cell</span>
          </button>

          <button class="arch-node node-route" data-node="overview" type="button">
            <span class="node-ico"><i data-lucide="git-branch"></i></span>
            <span class="node-name">ETA Engine</span>
            <span class="node-tag">Dijkstra · Traffic</span>
          </button>

          <button class="arch-node node-core" data-node="overview" type="button">
            <span class="node-ico"><i data-lucide="radio"></i></span>
            <span class="node-name">Realtime Core</span>
            <span class="node-tag">Socket.IO · Crowd GPS</span>
          </button>

          <button class="arch-node node-redis" data-node="admin" type="button">
            <span class="node-ico"><i data-lucide="zap"></i></span>
            <span class="node-name">Live Cache</span>
            <span class="node-tag">Redis 600s TTL</span>
          </button>

          <button class="arch-node node-sqlite" data-node="student" type="button">
            <span class="node-ico"><i data-lucide="shield-check"></i></span>
            <span class="node-name">AI Trust Score</span>
            <span class="node-tag">0–100 · Anti-Spoof</span>
          </button>

          <button class="arch-node node-student" data-node="student" type="button">
            <span class="node-ico"><i data-lucide="graduation-cap"></i></span>
            <span class="node-name">Student App</span>
            <span class="node-tag">ETA · Crowd Opt-In</span>
          </button>

          <button class="arch-node node-admin" data-node="admin" type="button">
            <span class="node-ico"><i data-lucide="layout-dashboard"></i></span>
            <span class="node-name">Admin Ops</span>
            <span class="node-tag">Fleet · Trust Flags</span>
          </button>
        </div>

        <div class="arch-split-pane hidden" id="arch-split-pane">
          <iframe class="arch-iframe" src="/architecture.html" title="Exact Repository Architecture (Archify)"></iframe>
        </div>
      </div>
    `;

    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.querySelector('.icon-close-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.setSplit(false);
      this.onClose();
    });

    this.el.querySelector('#arch-split-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.setSplit(!this.splitActive);
    });

    this.el.querySelectorAll('.arch-node').forEach((node) => {
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        this.el.querySelectorAll('.arch-node').forEach((n) => n.classList.remove('active'));
        node.classList.add('active');
        this.onSelectNode(node.dataset.node);
      });
    });
  }

  setSplit(next) {
    this.splitActive = next;
    this.el.classList.toggle('split-mode', next);
    this.root.classList.toggle('split-active', next);
    const btn = this.el.querySelector('#arch-split-btn');
    if (btn) btn.classList.toggle('active', next);
    const quick = this.el.querySelector('#arch-stage-quick');
    const pane = this.el.querySelector('#arch-split-pane');
    if (quick) quick.classList.toggle('hidden', next);
    if (pane) pane.classList.toggle('hidden', !next);
  }

  setVisible(next) {
    this.visible = next;
    this.el.classList.toggle('open', next);
    if (!next) this.setSplit(false);
  }
}
