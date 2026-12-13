import asyncio
import os
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Depends, Header, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict
from sqlalchemy import text
from sqlalchemy.orm import Session

from .database import engine, SessionLocal, Base, ensure_schema_columns
from .detection import THRESHOLDS
from .models import Reading, Alert, DiagnosticLog
from .physics_telemetry import edge_rig, NODE_ID, RIG_MODES
from .services import save_reading, add_diagnostic_log
from .simulator import simulator, SCENARIOS, MACHINES

Base.metadata.create_all(bind=engine)
ensure_schema_columns()

API_KEY = os.getenv("VIBRANEDGE_API_KEY")


@asynccontextmanager
async def lifespan(app):
    # Automatically start the Edge telemetry stream on server boot so dashboard is live immediately
    simulator.start()
    yield
    simulator.stop()


app = FastAPI(title="VibranEDGE Edge-AI API", version="1.4.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class ReadingIn(BaseModel):
    machine_id: str = NODE_ID
    vibration_mm_s: float
    temperature_c: float
    ultrasonic_db: float


class ReadingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    machine_id: str
    timestamp: datetime
    vibration_mm_s: float
    temperature_c: float
    ultrasonic_db: float
    source: str
    health_score: float
    status: str
    fault: Optional[str]
    rpm: Optional[float] = 1450.0
    peak_accel_g: Optional[float] = 0.82
    peak_freq_hz: Optional[float] = 24.2
    delta_t_c: Optional[float] = 16.1
    classification: Optional[str] = "NORMAL OPERATION"
    confidence: Optional[float] = 99.2
    rul_hours: Optional[float] = 4820.0
    inference_ms: Optional[float] = 3.2


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    timestamp: datetime
    machine_id: str
    severity: str
    fault: Optional[str]
    message: str
    source: str
    acknowledged: bool
    classification: Optional[str] = None
    confidence: Optional[float] = None


class ScenarioIn(BaseModel):
    machine_id: str
    scenario: str


class RigControlIn(BaseModel):
    mode: Optional[str] = None
    rpm: Optional[float] = None
    severity: Optional[float] = None
    ambient_c: Optional[float] = None
    load_pct: Optional[float] = None
    audio_alarm_enabled: Optional[bool] = None


@app.get("/api/health")
def health():
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {
        "status": "ok",
        "service": "VibranEDGE Edge-AI API",
        "node_id": NODE_ID,
        "firmware": "v1.4",
        "database": "connected",
        "stream_running": simulator.running,
    }


# ---------- Real-time WebSocket & SSE Edge Telemetry Streaming ----------
@app.websocket("/ws/telemetry")
async def ws_telemetry(websocket: WebSocket):
    await websocket.accept()
    simulator.clients.add(websocket)
    try:
        # Immediately send latest telemetry frame upon connection
        import json
        await websocket.send_text(json.dumps(simulator.get_latest()))
        while True:
            # Listen for optional control commands over WebSocket
            msg = await websocket.receive_text()
            try:
                cmd = json.loads(msg)
                if isinstance(cmd, dict) and cmd.get("type") == "rig_control":
                    edge_rig.set_control(
                        mode=cmd.get("mode"),
                        rpm=cmd.get("rpm"),
                        severity=cmd.get("severity"),
                        ambient_c=cmd.get("ambient_c"),
                        load_pct=cmd.get("load_pct"),
                        audio_alarm_enabled=cmd.get("audio_alarm_enabled"),
                    )
                    frame = edge_rig.generate_frame()
                    simulator.latest_frame = frame
                    await simulator.broadcast(frame)
            except Exception:
                pass
    except WebSocketDisconnect:
        simulator.clients.discard(websocket)
    except Exception:
        simulator.clients.discard(websocket)


@app.get("/api/stream")
async def sse_stream():
    q: asyncio.Queue = asyncio.Queue(maxsize=15)
    simulator.sse_queues.add(q)

    async def event_gen():
        import json
        try:
            yield f"data: {json.dumps(simulator.get_latest())}\n\n"
            while True:
                payload = await q.get()
                yield f"data: {payload}\n\n"
        finally:
            simulator.sse_queues.discard(q)

    return StreamingResponse(event_gen(), media_type="text/event-stream")


@app.get("/api/telemetry/latest")
def get_latest_telemetry():
    return simulator.get_latest()


# ---------- Hardware Test Rig & Fault Injection Controls ----------
@app.get("/api/rig/state")
def get_rig_state():
    return edge_rig.get_control_state()


@app.post("/api/rig/control")
async def update_rig_control(body: RigControlIn, db: Session = Depends(get_db)):
    if body.mode is not None and body.mode not in RIG_MODES:
        raise HTTPException(400, f"Invalid mode '{body.mode}'. Valid modes: {list(RIG_MODES)}")

    prev_mode = edge_rig.mode
    edge_rig.set_control(
        mode=body.mode,
        rpm=body.rpm,
        severity=body.severity,
        ambient_c=body.ambient_c,
        load_pct=body.load_pct,
        audio_alarm_enabled=body.audio_alarm_enabled,
    )
    frame = edge_rig.generate_frame()
    simulator.latest_frame = frame

    if body.mode and body.mode != prev_mode:
        msg = f"Rig state switched: {RIG_MODES[prev_mode]} -> {RIG_MODES[edge_rig.mode]} (RPM={edge_rig.rpm:.0f}, Severity={edge_rig.severity:.1f}x)"
        level = "WARN" if edge_rig.mode not in ("normal", "motor_off") else "INFO"
        add_diagnostic_log(db, "EDGE", level, msg, NODE_ID)
        simulator.log_buffer.append({
            "timestamp": datetime.now().strftime("%H:%M:%S"),
            "channel": "EDGE",
            "level": level,
            "message": msg,
        })

    # Persist snapshot immediately and broadcast
    await asyncio.to_thread(simulator._persist_tick, frame)
    await simulator.broadcast(frame)
    return {"rig": edge_rig.get_control_state(), "telemetry": frame}


@app.get("/api/logs")
def get_logs(limit: int = 60):
    items = list(simulator.log_buffer)[-max(1, min(limit, 150)):]
    return items


# ---------- Readings (Hardware / Edge / Simulated) ----------
@app.post("/api/readings", response_model=ReadingOut)
def add_reading(r: ReadingIn, db: Session = Depends(get_db), x_api_key: Optional[str] = Header(None)):
    if API_KEY and x_api_key != API_KEY:
        raise HTTPException(401, "Invalid or missing X-API-Key")
    return save_reading(db, r.machine_id, r.vibration_mm_s, r.temperature_c, r.ultrasonic_db, "HARDWARE")


@app.get("/api/readings", response_model=list[ReadingOut])
def get_readings(
    machine_id: Optional[str] = None,
    status: Optional[str] = None,
    source: Optional[str] = None,
    limit: int = 100,
    db: Session = Depends(get_db),
):
    q = db.query(Reading)
    if machine_id:
        q = q.filter(Reading.machine_id == machine_id)
    if status:
        q = q.filter(Reading.status == status)
    if source:
        q = q.filter(Reading.source == source)
    return q.order_by(Reading.id.desc()).limit(max(1, min(limit, 500))).all()


@app.get("/api/machines")
def get_machines(db: Session = Depends(get_db)):
    out = []
    for (mid,) in db.query(Reading.machine_id).distinct().order_by(Reading.machine_id):
        last = db.query(Reading).filter(Reading.machine_id == mid).order_by(Reading.id.desc()).first()
        open_alerts = (
            db.query(Alert)
            .filter(Alert.machine_id == mid, Alert.acknowledged == False, Alert.severity != "Info")  # noqa: E712
            .count()
        )
        out.append({
            "machine_id": mid,
            "status": last.status,
            "health_score": last.health_score,
            "fault": last.fault,
            "classification": last.classification,
            "confidence": last.confidence,
            "rul_hours": last.rul_hours,
            "vibration_mm_s": last.vibration_mm_s,
            "temperature_c": last.temperature_c,
            "ultrasonic_db": last.ultrasonic_db,
            "source": last.source,
            "timestamp": last.timestamp,
            "open_alerts": open_alerts,
        })
    return out


# ---------- Alerts ----------
@app.get("/api/alerts", response_model=list[AlertOut])
def get_alerts(open_only: bool = False, limit: int = 100, db: Session = Depends(get_db)):
    q = db.query(Alert)
    if open_only:
        q = q.filter(Alert.acknowledged == False, Alert.severity != "Info")  # noqa: E712
    return q.order_by(Alert.id.desc()).limit(max(1, min(limit, 500))).all()


@app.post("/api/alerts/ack-all")
def ack_all(db: Session = Depends(get_db)):
    n = db.query(Alert).filter(Alert.acknowledged == False).update({"acknowledged": True})  # noqa: E712
    db.commit()
    return {"acknowledged": n}


@app.post("/api/alerts/{alert_id}/ack", response_model=AlertOut)
def ack_alert(alert_id: int, db: Session = Depends(get_db)):
    a = db.get(Alert, alert_id)
    if not a:
        raise HTTPException(404, "Alert not found")
    a.acknowledged = True
    db.commit()
    db.refresh(a)
    return a


# ---------- Simulator Controls (Legacy + Stream Toggle) ----------
def sim_state():
    return {
        "running": simulator.running,
        "label": "EDGE TELEMETRY STREAM",
        "node_id": NODE_ID,
        "rig": edge_rig.get_control_state(),
        "scenarios": simulator.scenarios,
        "available_scenarios": list(SCENARIOS),
    }


@app.get("/api/simulator")
def sim_status():
    return sim_state()


@app.post("/api/simulator/start")
async def sim_start():
    simulator.start()
    return sim_state()


@app.post("/api/simulator/stop")
async def sim_stop():
    simulator.stop()
    return sim_state()


@app.post("/api/simulator/scenario")
def sim_scenario(body: ScenarioIn):
    if body.machine_id not in MACHINES or body.scenario not in SCENARIOS:
        raise HTTPException(400, "Unknown machine or scenario")
    simulator.scenarios[body.machine_id] = body.scenario
    return sim_state()


# ---------- Config / Maintenance ----------
@app.get("/api/config")
def config(db: Session = Depends(get_db)):
    return {
        "node_id": NODE_ID,
        "firmware": "v1.4",
        "detection_method": "On-Device TinyML MLP Classifier (8-feature physics vector, <4ms Cortex-M7 inference) + ISO-10816 Safety Envelope",
        "thresholds": THRESHOLDS,
        "api_key_required": bool(API_KEY),
        "counts": {
            "edge_sim": db.query(Reading).filter(Reading.source == "EDGE_SIM").count(),
            "simulated": db.query(Reading).filter(Reading.source == "SIMULATED").count(),
            "hardware": db.query(Reading).filter(Reading.source == "HARDWARE").count(),
        },
    }


@app.delete("/api/data")
def clear_data(db: Session = Depends(get_db)):
    db.query(Alert).delete()
    db.query(Reading).delete()
    db.query(DiagnosticLog).delete()
    db.commit()
    simulator.log_buffer.clear()
    return {"cleared": True}


# ---------- Production Single-Origin SPA Serving ----------
def _resolve_static_dir() -> Optional[Path]:
    env_dir = os.getenv("VIBRANEDGE_STATIC_DIR")
    candidates = [
        Path(env_dir) if env_dir else None,
        Path(__file__).resolve().parent.parent / "static",
        Path(__file__).resolve().parent.parent.parent / "frontend" / "dist",
    ]
    for cand in candidates:
        if cand and (cand / "index.html").is_file():
            return cand
    return None


STATIC_DIR = _resolve_static_dir()
if STATIC_DIR is not None:
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith(("api/", "ws/")):
            raise HTTPException(404, "Not found")
        target = (STATIC_DIR / full_path).resolve()
        if full_path and target.is_file() and STATIC_DIR.resolve() in target.parents:
            return FileResponse(target)
        return FileResponse(STATIC_DIR / "index.html")
