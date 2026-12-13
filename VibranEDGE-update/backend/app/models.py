from datetime import datetime, timezone
from sqlalchemy import Column, Integer, Float, String, DateTime, Boolean
from .database import Base


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Reading(Base):
    __tablename__ = "readings"

    id = Column(Integer, primary_key=True, index=True)
    machine_id = Column(String, index=True)
    timestamp = Column(DateTime, default=utcnow, index=True)
    vibration_mm_s = Column(Float)
    temperature_c = Column(Float)
    ultrasonic_db = Column(Float)
    source = Column(String, default="EDGE_SIM")  # "EDGE_SIM", "SIMULATED", or "HARDWARE"
    health_score = Column(Float)                 # 0-100 TinyML Health Index
    status = Column(String)                      # Healthy / Warning / Critical / Standby
    fault = Column(String, nullable=True)

    # Extended Edge-AI telemetry fields
    rpm = Column(Float, default=1450.0)
    peak_accel_g = Column(Float, default=0.82)
    peak_freq_hz = Column(Float, default=24.2)
    delta_t_c = Column(Float, default=16.1)
    classification = Column(String, default="NORMAL OPERATION")
    confidence = Column(Float, default=99.2)
    rul_hours = Column(Float, default=4820.0)
    inference_ms = Column(Float, default=3.2)


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=utcnow, index=True)
    machine_id = Column(String, index=True)
    severity = Column(String)                    # Warning / Critical / Info
    fault = Column(String, nullable=True)
    message = Column(String)
    source = Column(String)
    acknowledged = Column(Boolean, default=False)
    classification = Column(String, nullable=True)
    confidence = Column(Float, nullable=True)


class DiagnosticLog(Base):
    __tablename__ = "diagnostic_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=utcnow, index=True)
    node_id = Column(String, default="VK26-IITI-AHM-0565")
    channel = Column(String, default="EDGE")     # EDGE / IR / USONIC / TINYML / ALERT / LORAWAN
    level = Column(String, default="INFO")       # INFO / WARN / CRIT
    message = Column(String)
