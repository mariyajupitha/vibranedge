from .detection import evaluate
from .models import Reading, Alert, DiagnosticLog


def save_reading(
    db,
    machine_id: str,
    vibration: float,
    temperature: float,
    ultrasonic: float,
    source: str,
    *,
    rpm: float = 1450.0,
    peak_accel_g: float = 0.82,
    peak_freq_hz: float = 24.2,
    delta_t_c: float = 16.1,
    classification: str | None = None,
    confidence: float | None = None,
    rul_hours: float | None = None,
    inference_ms: float = 3.2,
    status_override: str | None = None,
    health_override: float | None = None,
    fault_override: str | None = None,
):
    """Evaluate/store a reading and generate persistent alerts when state changes."""
    prev = (
        db.query(Reading)
        .filter(Reading.machine_id == machine_id)
        .order_by(Reading.id.desc())
        .first()
    )
    res = evaluate(vibration, temperature, ultrasonic)
    status = status_override or res["status"]
    health_score = health_override if health_override is not None else res["health_score"]
    fault = fault_override if status_override is not None else res["fault"]
    cls_name = classification or (
        "NORMAL OPERATION" if status == "Healthy" else (fault or "ANOMALY DETECTED").upper()
    )
    conf_val = confidence if confidence is not None else 97.5
    rul_val = rul_hours if rul_hours is not None else (4820 if status == "Healthy" else 650)

    row = Reading(
        machine_id=machine_id,
        vibration_mm_s=round(vibration, 2),
        temperature_c=round(temperature, 1),
        ultrasonic_db=round(ultrasonic, 1),
        source=source,
        health_score=round(health_score, 1),
        status=status,
        fault=fault,
        rpm=round(rpm, 0),
        peak_accel_g=round(peak_accel_g, 2),
        peak_freq_hz=round(peak_freq_hz, 1),
        delta_t_c=round(delta_t_c, 1),
        classification=cls_name,
        confidence=round(conf_val, 1),
        rul_hours=round(rul_val, 0),
        inference_ms=round(inference_ms, 2),
    )
    db.add(row)

    prev_status = prev.status if prev else "Healthy"
    prev_cls = prev.classification if prev else "NORMAL OPERATION"
    detail = f"vib {vibration:.2f} mm/s, max IR {temperature:.1f}°C, ultrasonic {ultrasonic:.1f} dB"

    if status in ("Warning", "Critical") and (status != prev_status or cls_name != prev_cls):
        db.add(
            Alert(
                machine_id=machine_id,
                severity=status,
                fault=fault or cls_name,
                message=f"{cls_name} ({conf_val:.1f}%): {fault or 'Threshold exceeded'} [{detail}]",
                source=source,
                classification=cls_name,
                confidence=round(conf_val, 1),
            )
        )
    elif status == "Healthy" and prev_status in ("Warning", "Critical"):
        db.add(
            Alert(
                machine_id=machine_id,
                severity="Info",
                fault=None,
                message=f"Edge node returned to NORMAL OPERATION [{detail}]",
                source=source,
                classification="NORMAL OPERATION",
                confidence=round(conf_val, 1),
            )
        )

    db.commit()
    db.refresh(row)
    return row


def add_diagnostic_log(db, channel: str, level: str, message: str, node_id: str = "VK26-IITI-AHM-0565"):
    entry = DiagnosticLog(node_id=node_id, channel=channel, level=level, message=message)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry
