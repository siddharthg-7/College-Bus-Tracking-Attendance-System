# Implementation Notes & Truthful Data Boundary

- **Isolation:** Completely standalone inside `presentation/`. Zero modifications to `backend/`, `frontend/`, `api/`, or database files.
- **Simulated vs. Verified Functionality (`DEMO_MODE = true`):**
  - All route movement, stop ETA values, and boarding animations inside this 3D presentation are **clearly labelled as `DEMO / SIMULATED`** (`src/app/DemoDataAdapter.js`).
  - Verified capabilities from the actual codebase (`backend/services/attendanceLock.service.js`, `backend/dataStructures/Graph.js`, `backend/services/cache.service.js`, `frontend/src/services/location.service.js`) are described accurately without fabricating live metrics, fake fleet counts, or unimplemented biometric/QR features.
