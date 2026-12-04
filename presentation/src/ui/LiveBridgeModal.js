export class LiveBridgeModal {
  constructor(root, { onClose, onRunCinematic }) {
    this.root = root;
    this.onClose = onClose;
    this.onRunCinematic = onRunCinematic;
    this.visible = false;
    this.mode = 'live'; // 'live' | 'film'
    this.el = document.createElement('section');
    this.el.className = 'bridge-modal';
    this.el.setAttribute('aria-label', 'Live Product & Story Showcase');
    this._render();
    this.root.appendChild(this.el);
  }

  _render() {
    this.el.innerHTML = `
      <div class="bridge-card">
        <div class="bridge-head">
          <div class="bridge-tabs">
            <button class="bridge-tab active" data-tab="live" type="button">
              <i data-lucide="monitor-play"></i> Live Product
            </button>
            <button class="bridge-tab" data-tab="film" type="button">
              <i data-lucide="film"></i> 3D Story Mode
            </button>
          </div>
          <div class="bridge-actions">
            <a class="bridge-ext" href="http://localhost:5173" target="_blank" rel="noopener noreferrer">
              <i data-lucide="external-link"></i> Open App
            </a>
            <button class="icon-close-btn" type="button" aria-label="Close modal">
              <i data-lucide="x"></i>
            </button>
          </div>
        </div>

        <div class="bridge-body" id="bridge-body-live">
          <div class="device-frame">
            <div class="device-bar">
              <span class="dot red"></span><span class="dot amber"></span><span class="dot green"></span>
              <span class="device-url">localhost:5173 · Real College Bus Tracker</span>
            </div>
            <div class="device-stage">
              <div class="live-grid">
                <div class="live-tile">
                  <i data-lucide="bus"></i>
                  <strong>Driver Console</strong>
                  <span>Live GPS + Trip Toggle</span>
                </div>
                <div class="live-tile">
                  <i data-lucide="map-pin"></i>
                  <strong>Student Map</strong>
                  <span>Socket.IO + Kalman ETA</span>
                </div>
                <div class="live-tile">
                  <i data-lucide="shield-check"></i>
                  <strong>Admin Fleet</strong>
                  <span>Redis + 10m Attendance Lock</span>
                </div>
              </div>
              <p class="bridge-note">Run your production frontend on port 5173 or click <strong>Open App</strong> to switch seamlessly from the 3D simulation to the real product.</p>
            </div>
          </div>
        </div>

        <div class="bridge-body hidden" id="bridge-body-film">
          <div class="film-stage">
            <div class="film-icon"><i data-lucide="clapperboard"></i></div>
            <h3>Cinematic 3D Auto-Tour</h3>
            <p>Hides HUD clutter and runs the full Driver → Student → Admin → Blueprint choreography automatically.</p>
            <button class="film-launch-btn" type="button">
              <i data-lucide="play"></i> Start Clean 3D Tour
            </button>
          </div>
        </div>
      </div>
    `;

    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.querySelector('.icon-close-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.onClose();
    });

    this.el.querySelectorAll('.bridge-tab').forEach((tab) => {
      tab.addEventListener('click', (e) => {
        e.stopPropagation();
        this.mode = tab.dataset.tab;
        this.el.querySelectorAll('.bridge-tab').forEach((t) => t.classList.toggle('active', t === tab));
        this.el.querySelector('#bridge-body-live').classList.toggle('hidden', this.mode !== 'live');
        this.el.querySelector('#bridge-body-film').classList.toggle('hidden', this.mode !== 'film');
      });
    });

    this.el.querySelector('.film-launch-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.onRunCinematic();
    });
  }

  setVisible(next) {
    this.visible = next;
    this.el.classList.toggle('open', next);
  }
}
