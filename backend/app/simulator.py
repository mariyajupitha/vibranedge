"""
Background Edge Telemetry & Multi-Machine Simulator Loop.
Broadcasts live WebSocket/SSE telemetry frames every 1.0s and logs health history to SQLite.
"""
import asyncio
import json
from collections import deque
from typing import Set

from fastapi import WebSocket

from .database import SessionLocal
from .physics_telemetry import edge_rig, NODE_ID
from .services import save_reading, add_diagnostic_log

MACHINES = [NODE_ID, "MACHINE-02", "MACHINE-03"]
SCENARIOS = {
    "normal": (1.8, 41.5, 37.8),
    "imbalance": (6.4, 54.0, 44.0),
    "bearing_wear": (5.9, 73.0, 63.0),
    "overheating": (2.9, 92.0, 46.0),
}


class TelemetryCoordinator:
    def __init__(self):
        self.running: bool = False
        self.task: asyncio.Task | None = None
        self.clients: Set[WebSocket] = set()
        self.sse_queues: Set[asyncio.Queue] = set()
        self.latest_frame: dict | None = None
        self.log_buffer: deque = deque(maxlen=150)
        self.scenarios = {m: "normal" for m in MACHINES}
        self._tick_counter = 0

    def get_latest(self) -> dict:
        if self.latest_frame is None:
            self.latest_frame = edge_rig.generate_frame()
        return self.latest_frame

    async def broadcast(self, frame: dict):
        payload = json.dumps(frame)
        dead_ws = []
        for ws in list(self.clients):
            try:
                await ws.send_text(payload)
            except Exception:
                dead_ws.append(ws)
        for ws in dead_ws:
            self.clients.discard(ws)

        for q in list(self.sse_queues):
            try:
                if q.qsize() >= 10:
                    q.get_nowait()
                q.put_nowait(payload)
            except Exception:
                pass

    def _persist_tick(self, frame: dict):
        db = SessionLocal()
        try:
            vib = frame["vibration"]["rms_velocity_mm_s"]
            temp = frame["thermal"]["max_temp_c"]
            ultra = frame["ultrasonic"]["db_level"]
            ai = frame["tinyml"]
            save_reading(
                db,
                NODE_ID,
                vib,
                temp,
                ultra,
                "EDGE_SIM",
                rpm=frame["rig"]["rpm"],
                peak_accel_g=frame["vibration"]["peak_accel_g"],
                peak_freq_hz=frame["vibration"]["peak_freq_hz"],
                delta_t_c=frame["thermal"]["delta_t_c"],
                classification=ai["classification"],
                confidence=ai["confidence"],
                rul_hours=ai["rul_hours"],
                inference_ms=ai["inference_ms"],
                status_override=ai["status"],
                health_override=ai["health_index"],
                fault_override=ai["fault"],
            )
            # Persist critical/warning alerts to diagnostic log table
            for entry in frame["logs"]:
                self.log_buffer.append(entry)
                if entry["level"] in ("WARN", "CRIT"):
                    add_diagnostic_log(db, entry["channel"], entry["level"], entry["message"], NODE_ID)
        finally:
            db.close()

    async def _loop(self):
        while self.running:
            self._tick_counter += 1
            frame = edge_rig.generate_frame()
            self.latest_frame = frame
            # Persist every 2nd tick (every 2s) to keep SQLite responsive & rich
            if self._tick_counter % 2 == 1:
                await asyncio.to_thread(self._persist_tick, frame)
            else:
                for entry in frame["logs"]:
                    self.log_buffer.append(entry)
            await self.broadcast(frame)
            await asyncio.sleep(1.0)

    def start(self):
        if not self.running:
            self.running = True
            self.task = asyncio.create_task(self._loop())

    def stop(self):
        self.running = False
        if self.task:
            self.task.cancel()
            self.task = None


simulator = TelemetryCoordinator()
