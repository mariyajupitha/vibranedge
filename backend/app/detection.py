"""Hybrid threshold + TinyML diagnostic helper for VibranEDGE."""

THRESHOLDS = {
    "vibration_mm_s": {"label": "Vibration RMS", "unit": "mm/s", "normal_max": 2.8, "warning": 4.5, "critical": 7.1},
    "temperature_c": {"label": "Bearing Max Temp", "unit": "°C", "normal_max": 55.0, "warning": 70.0, "critical": 85.0},
    "ultrasonic_db": {"label": "Ultrasonic Acoustic", "unit": "dB", "normal_max": 45.0, "warning": 52.0, "critical": 64.0},
}
STATUSES = ["Healthy", "Warning", "Critical"]


def _level(value, t):
    if value >= t["critical"]:
        return 2
    return 1 if value >= t["warning"] else 0


def _sub_score(value, t):
    span = t["critical"] - t["normal_max"]
    return max(0.0, min(100.0, 100 - 100 * (value - t["normal_max"]) / span))


def evaluate(vibration, temperature, ultrasonic):
    values = {"vibration_mm_s": vibration, "temperature_c": temperature, "ultrasonic_db": ultrasonic}
    levels = {k: _level(v, THRESHOLDS[k]) for k, v in values.items()}
    subs = [_sub_score(v, THRESHOLDS[k]) for k, v in values.items()]
    score = round(min(subs) * 0.6 + (sum(subs) / 3) * 0.4, 1)

    vib, temp, ultra = (levels[k] > 0 for k in values)
    faults = []
    if vib and ultra:
        faults.append("Bearing Wear / Lubrication Fault")
    elif vib:
        faults.append("Shaft Misalignment or Rotor Unbalance")
    elif ultra:
        faults.append("Early Bearing Micro-Clicks / Friction")
    if temp:
        faults.append("Thermal Overload")

    return {
        "status": STATUSES[max(levels.values())],
        "health_score": score,
        "fault": "; ".join(faults) or None,
    }
