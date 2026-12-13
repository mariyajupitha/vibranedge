# VibranEDGE | Edge-AI Predictive Maintenance System

**Edge Node:** `VK26-IITI-AHM-0565` • **Firmware:** `v1.4` • **Protocols:** LoRaWAN & RS485 Modbus RTU

Full-stack predictive maintenance platform combining a Python **FastAPI** + **SQLite** + **WebSocket/SSE** telemetry backend, an emulated on-device **TinyML MLP classifier**, physics-based multi-sensor telemetry simulation, and a dark industrial **React + Vite + Tailwind CSS + Chart.js** dashboard.

## Architecture

### Backend (`backend/app/`)
- **`main.py`**: FastAPI server with WebSocket (`/ws/telemetry`), SSE (`/api/stream`), test-rig fault injection (`/api/rig/control`), readings/alerts/logs REST endpoints, SQLite persistence, and automatic single-origin SPA serving in production.
- **`physics_telemetry.py`**: Synthesizes real-time edge sensor frames:
  - **ADXL355 3-Axis Accelerometer**: 64-bin FFT spectrum (`10 Hz – 2.5 kHz`), RMS velocity (`mm/s`), peak acceleration (`g`), and peak frequency (`24.2 Hz @ 1450 RPM`).
  - **MLX90640 24×32 IR Array**: 768-pixel bearing/stator/coupling thermal matrix with Max, Avg, Ambient, and Delta T (`°C`).
  - **SPU0410LR5H-QB MEMS Ultrasonic Mic**: 48-bin high-frequency spectrum (`15 kHz – 45 kHz`), dB SPL level, and bearing micro-click detection.
- **`tinyml_engine.py`**: 8-feature quantized-style MLP classifier trained on multi-sensor physics vectors (`NORMAL OPERATION`, `MISALIGNMENT FAULT`, `BEARING WEAR FAULT`, `ROTOR UNBALANCE`, `THERMAL OVERLOAD`, `MOTOR STANDBY`) with confidence %, Health Index (`0–100%`), and Remaining Useful Life (RUL).
- **`database.py` & `models.py`**: SQLite storage (`VIBRANEDGE_DB_PATH` or `backend/data/vibranedge.db`) for `readings`, `alerts`, and `diagnostic_logs`.

### Frontend (`frontend/src/`)
- **Top Status Bar (`TopNavBar.jsx`)**: Node ID, firmware `v1.4`, battery %, RSSI (`-68 dBm`), duty cycle, operating mode, and tab navigation.
- **4 Core Sensor Cards (`components/cards/`)**: Live ADXL355 3-axis FFT + dials, interactive 24×32 MLX90640 thermal canvas heatmap, SPU0410LR5H-QB ultrasonic spectrum, and TinyML Health Index + RUL status.
- **Motor Test Rig & Edge Simulation (`TestRigPanel.jsx`)**: Instant fault injection buttons, RPM / severity / ambient sliders, and Web Audio API alarm buzzer toggle.
- **Live Diagnostic Log (`DiagnosticTerminal.jsx`)**: Color-coded scrolling edge terminal with channel filters.
- **Alerts, Health History & Hardware (`pages/`)**: Alert acknowledgment, SQLite history charts + CSV export, and hardware integration docs.

---

## Cloud PaaS Deployment (Render / Railway / Docker)

The repository includes a multi-stage `Dockerfile` (builds the React/Vite frontend and serves it directly from FastAPI on `$PORT`), `render.yaml`, and `railway.toml`.

### Option A: Deploy to Render (Blueprint)
1. Push this folder to a GitHub repository.
2. In Render Dashboard, click **New + → Blueprint** and connect the repository.
3. Render automatically detects `render.yaml` (`vibranedge-edge-ai` Docker web service with `/api/health` check).
4. Click **Apply** — Render builds the image and gives you a live `https://...onrender.com` URL (with WebSockets `/ws/telemetry` enabled automatically).

### Option B: Deploy to Railway
1. Push this folder to GitHub (or use `railway up`).
2. In Railway, click **New Project → Deploy from GitHub repo**.
3. Railway automatically detects `railway.toml` and builds `Dockerfile` with `/api/health` healthcheck.
4. Generate a public domain in **Settings → Networking** to access the live dashboard.

### Option C: Local Production Docker
```powershell
docker build -t vibranedge-edge-ai .
docker run -p 8000:8000 vibranedge-edge-ai
```
Open **http://localhost:8000**.

---

## Local Development (Windows PowerShell)

1. **Backend (port 8000):**
   ```powershell
   cd backend
   .\venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
   ```
   *(If `frontend/dist` exists, http://127.0.0.1:8000 also serves the built production UI directly.)*
2. **Frontend Dev Server (port 5173):**
   ```powershell
   cd frontend
   npm run dev
   ```
   Open **http://localhost:5173**.
