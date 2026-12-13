"""
Physics-based Edge Telemetry Generator for VibranEDGE (Node VK26-IITI-AHM-0565).
Synthesizes:
  - ADXL355 3-Axis Accelerometer FFT spectrum (10 Hz - 2.5 kHz) + RMS velocity + peak g
  - MLX90640 24x32 IR Thermal Array (768-pixel motor bearing/stator temperature map)
  - SPU0410LR5H-QB MEMS Ultrasonic Mic spectrum (15 kHz - 45 kHz) + dB + micro-clicks
  - TinyML inference prediction (classification, confidence, health index, RUL)
"""
import math
import random
from datetime import datetime, timezone
import numpy as np

from .tinyml_engine import tinyml_engine

NODE_ID = "VK26-IITI-AHM-0565"
FIRMWARE_VERSION = "v1.4"

# 64 frequency bins spanning 10 Hz - 2500 Hz (fine resolution below 170 Hz + wide HF coverage)
FFT_FREQS_HZ = (
    [round(10.0 + i * 5.0, 1) for i in range(32)]  # 10 Hz .. 165 Hz
    + [round(200.0 + i * (2300.0 / 31.0), 1) for i in range(32)]  # 200 Hz .. 2500 Hz
)

# 48 frequency bins spanning 15.0 kHz - 45.0 kHz
ULTRASONIC_FREQS_KHZ = [round(15.0 + i * (30.0 / 47.0), 2) for i in range(48)]

RIG_MODES = {
    "motor_off": "Motor Off",
    "normal": "Run (1450 RPM Normal)",
    "misalignment": "Misalignment Fault",
    "bearing_wear": "Bearing Wear Fault",
    "rotor_unbalance": "Rotor Unbalance Fault",
    "thermal_overload": "Thermal Overload",
}


def _gaussian_peak(freqs: np.ndarray, center: float, width: float, amp: float) -> np.ndarray:
    if amp <= 0:
        return np.zeros_like(freqs)
    return amp * np.exp(-0.5 * ((freqs - center) / max(width, 1.0)) ** 2)


class EdgeRigTelemetry:
    def __init__(self):
        self.mode: str = "normal"
        self.rpm: float = 1450.0
        self.severity: float = 1.0
        self.ambient_c: float = 25.4
        self.load_pct: float = 72.0
        self.battery_pct: float = 94.0
        self.audio_alarm_enabled: bool = True

        # Smooth thermal state (tracks real thermal inertia of bearing & stator)
        self.bearing_temp_c: float = 41.5
        self.stator_temp_c: float = 39.2
        self.coupling_temp_c: float = 35.8
        self.tick_count: int = 0

        # Precompute normalized spatial grid for 24x32 MLX90640 sensor
        y, x = np.mgrid[0:24, 0:32]
        self._grid_y = y.astype(np.float32)
        self._grid_x = x.astype(np.float32)

        # Gaussian masks for physical motor regions in camera FOV
        self._coupling_mask = np.exp(-(((self._grid_x - 5.5) ** 2) / 14.0 + ((self._grid_y - 12.0) ** 2) / 18.0))
        self._bearing_mask = np.exp(-(((self._grid_x - 11.5) ** 2) / 18.0 + ((self._grid_y - 11.5) ** 2) / 22.0))
        self._stator_mask = np.exp(-(((self._grid_x - 20.5) ** 2) / 36.0 + ((self._grid_y - 12.0) ** 2) / 34.0))
        self._housing_mask = np.exp(-(((self._grid_x - 15.5) ** 2) / 95.0 + ((self._grid_y - 12.0) ** 2) / 52.0))

    def set_control(
        self,
        *,
        mode: str | None = None,
        rpm: float | None = None,
        severity: float | None = None,
        ambient_c: float | None = None,
        load_pct: float | None = None,
        audio_alarm_enabled: bool | None = None,
    ):
        if mode is not None and mode in RIG_MODES:
            self.mode = mode
            if mode == "motor_off":
                self.rpm = 0.0
            elif self.rpm < 200.0:
                self.rpm = 1450.0
        if rpm is not None:
            self.rpm = max(0.0, min(3000.0, float(rpm)))
            if self.rpm == 0.0:
                self.mode = "motor_off"
            elif self.mode == "motor_off" and self.rpm > 0.0:
                self.mode = "normal"
        if severity is not None:
            self.severity = max(0.3, min(2.0, float(severity)))
        if ambient_c is not None:
            self.ambient_c = max(15.0, min(45.0, float(ambient_c)))
        if load_pct is not None:
            self.load_pct = max(0.0, min(100.0, float(load_pct)))
        if audio_alarm_enabled is not None:
            self.audio_alarm_enabled = bool(audio_alarm_enabled)

    def get_control_state(self) -> dict:
        return {
            "mode": self.mode,
            "mode_label": RIG_MODES[self.mode],
            "available_modes": [{"id": k, "label": v} for k, v in RIG_MODES.items()],
            "rpm": round(self.rpm, 0),
            "severity": round(self.severity, 2),
            "ambient_c": round(self.ambient_c, 1),
            "load_pct": round(self.load_pct, 0),
            "audio_alarm_enabled": self.audio_alarm_enabled,
        }

    def generate_frame(self) -> dict:
        self.tick_count += 1
        rng = np.random.default_rng()
        freqs = np.array(FFT_FREQS_HZ, dtype=np.float32)

        effective_rpm = 0.0 if self.mode == "motor_off" else self.rpm
        f1x = max(10.0, effective_rpm / 60.0) if effective_rpm > 0 else 0.0
        sev = self.severity
        speed_factor = max(0.25, effective_rpm / 1450.0) if effective_rpm > 0 else 0.0

        # 1. ADXL355 3-Axis FFT Spectrum (g amplitude per bin)
        if self.mode == "motor_off" or effective_rpm < 30:
            fft_x = rng.uniform(0.004, 0.016, size=len(freqs))
            fft_y = rng.uniform(0.004, 0.016, size=len(freqs))
            fft_z = rng.uniform(0.003, 0.012, size=len(freqs))
            rms_vel = round(float(rng.uniform(0.04, 0.12)), 2)
            peak_freq = 0.0
            amp_1x, amp_2x, hf_bearing = 0.01, 0.01, 0.01
        else:
            # Base normal spectrum at 1X
            base_x = rng.uniform(0.01, 0.045, size=len(freqs)) + _gaussian_peak(freqs, f1x, 4.5, 0.24 * speed_factor)
            base_y = rng.uniform(0.01, 0.045, size=len(freqs)) + _gaussian_peak(freqs, f1x, 4.5, 0.30 * speed_factor)
            base_z = rng.uniform(0.008, 0.035, size=len(freqs)) + _gaussian_peak(freqs, f1x, 4.5, 0.14 * speed_factor)

            # Small nominal 2X harmonic
            base_x += _gaussian_peak(freqs, 2 * f1x, 5.0, 0.06 * speed_factor)
            base_y += _gaussian_peak(freqs, 2 * f1x, 5.0, 0.07 * speed_factor)
            base_z += _gaussian_peak(freqs, 2 * f1x, 5.0, 0.05 * speed_factor)

            if self.mode == "normal":
                rms_vel = 1.65 * speed_factor + float(rng.uniform(-0.18, 0.22))
            elif self.mode == "misalignment":
                # Dominant 2X and 3X harmonics + strong axial (Z-axis) vibration
                base_x += _gaussian_peak(freqs, 2 * f1x, 5.5, 1.35 * sev) + _gaussian_peak(freqs, 3 * f1x, 6.5, 0.72 * sev)
                base_y += _gaussian_peak(freqs, 2 * f1x, 5.5, 1.55 * sev) + _gaussian_peak(freqs, 3 * f1x, 6.5, 0.85 * sev)
                base_z += _gaussian_peak(freqs, 2 * f1x, 5.5, 2.15 * sev) + _gaussian_peak(freqs, 1 * f1x, 5.0, 0.75 * sev)
                rms_vel = 5.4 * sev * max(0.7, speed_factor) + float(rng.uniform(-0.25, 0.35))
            elif self.mode == "rotor_unbalance":
                # Huge 1X radial (X & Y) synchronous spike
                base_x += _gaussian_peak(freqs, f1x, 5.0, 2.35 * sev * max(0.7, speed_factor))
                base_y += _gaussian_peak(freqs, f1x, 5.0, 2.85 * sev * max(0.7, speed_factor))
                base_z += _gaussian_peak(freqs, f1x, 5.0, 0.45 * sev)
                rms_vel = 6.8 * sev * max(0.7, speed_factor) + float(rng.uniform(-0.3, 0.4))
            elif self.mode == "bearing_wear":
                # BPFO / BPFI defect peaks + broadband high-frequency structural resonance (1.0 - 2.2 kHz)
                bpfo = max(65.0, f1x * 4.35)
                bpfi = max(105.0, f1x * 6.45)
                base_x += (
                    _gaussian_peak(freqs, bpfo, 7.0, 1.1 * sev)
                    + _gaussian_peak(freqs, bpfi, 9.0, 0.95 * sev)
                    + _gaussian_peak(freqs, 1450.0, 280.0, 1.45 * sev)
                    + rng.uniform(0.08, 0.25, size=len(freqs)) * sev
                )
                base_y += (
                    _gaussian_peak(freqs, bpfo, 7.0, 1.35 * sev)
                    + _gaussian_peak(freqs, bpfi, 9.0, 1.15 * sev)
                    + _gaussian_peak(freqs, 1680.0, 320.0, 1.65 * sev)
                    + rng.uniform(0.08, 0.28, size=len(freqs)) * sev
                )
                base_z += (
                    _gaussian_peak(freqs, bpfo, 8.0, 0.75 * sev)
                    + _gaussian_peak(freqs, 1520.0, 280.0, 0.95 * sev)
                )
                rms_vel = 5.9 * sev * max(0.7, speed_factor) + float(rng.uniform(-0.3, 0.35))
            elif self.mode == "thermal_overload":
                base_x += _gaussian_peak(freqs, f1x, 5.0, 0.32 * sev) + _gaussian_peak(freqs, 2 * f1x, 6.0, 0.22 * sev)
                base_y += _gaussian_peak(freqs, f1x, 5.0, 0.38 * sev) + _gaussian_peak(freqs, 2 * f1x, 6.0, 0.26 * sev)
                base_z += _gaussian_peak(freqs, f1x, 5.0, 0.20 * sev)
                rms_vel = 2.85 * sev + float(rng.uniform(-0.15, 0.25))

            fft_x = np.clip(base_x, 0.0, 5.0)
            fft_y = np.clip(base_y, 0.0, 5.0)
            fft_z = np.clip(base_z, 0.0, 5.0)

            combined = np.maximum(fft_x, np.maximum(fft_y, fft_z))
            peak_idx = int(np.argmax(combined))
            peak_freq = float(freqs[peak_idx])
            if self.mode == "normal" and abs(effective_rpm - 1450.0) < 25.0:
                peak_freq = 24.2

            # Extract physics features for TinyML
            mask_1x = np.abs(freqs - f1x) <= 10.0
            mask_2x = np.abs(freqs - 2 * f1x) <= 12.0
            mask_hf = freqs >= 600.0
            amp_1x = float(np.max(combined[mask_1x])) if np.any(mask_1x) else 0.1
            amp_2x = float(np.max(combined[mask_2x])) if np.any(mask_2x) else 0.05
            hf_bearing = float(np.max(combined[mask_hf])) if np.any(mask_hf) else 0.05

        rms_vel = max(0.03, round(rms_vel, 2))
        x_g = round(float(np.max(fft_x)) * random.uniform(0.92, 1.08) + (0.52 if self.mode == "normal" else 0.0), 2)
        y_g = round(float(np.max(fft_y)) * random.uniform(0.92, 1.08) + (0.78 if self.mode == "normal" else 0.0), 2)
        z_g = round(float(np.max(fft_z)) * random.uniform(0.92, 1.08) + (0.29 if self.mode == "normal" else 0.0), 2)
        if self.mode == "motor_off":
            x_g, y_g, z_g = round(random.uniform(0.01, 0.03), 2), round(random.uniform(0.01, 0.03), 2), round(random.uniform(0.01, 0.02), 2)
        peak_accel_g = round(max(x_g, y_g, z_g), 2)

        # 2. MLX90640 24x32 IR Thermal Array
        amb = self.ambient_c
        if self.mode == "motor_off":
            target_b, target_s, target_c = amb + 1.0, amb + 0.8, amb + 0.5
        elif self.mode == "normal":
            # Calibrated so Max ~41.5°C, Avg ~36.8°C, Delta T ~+16.1°C at 25.4°C ambient
            target_b = amb + 12.8 * (0.75 + 0.25 * speed_factor)
            target_s = amb + 11.4 * (0.75 + 0.25 * speed_factor)
            target_c = amb + 8.6
        elif self.mode == "misalignment":
            target_b = amb + 32.0 * sev
            target_s = amb + 22.0 * sev
            target_c = amb + 38.0 * sev
        elif self.mode == "bearing_wear":
            target_b = amb + 48.0 * sev
            target_s = amb + 25.0 * sev
            target_c = amb + 20.0 * sev
        elif self.mode == "rotor_unbalance":
            target_b = amb + 26.0 * sev
            target_s = amb + 23.0 * sev
            target_c = amb + 17.0 * sev
        else:  # thermal_overload
            target_b = amb + 54.0 * sev
            target_s = amb + 68.5 * sev
            target_c = amb + 36.0 * sev

        # Thermal inertia smoothing (faster response on fault injection)
        alpha = 0.55 if self.mode == "thermal_overload" else 0.35
        self.bearing_temp_c += (target_b - self.bearing_temp_c) * alpha
        self.stator_temp_c += (target_s - self.stator_temp_c) * alpha
        self.coupling_temp_c += (target_c - self.coupling_temp_c) * alpha

        frame_2d = (
            amb
            + 3.2 * self._housing_mask * (0.2 if self.mode == "motor_off" else 1.0)
            + (self.coupling_temp_c - amb) * self._coupling_mask
            + (self.bearing_temp_c - amb) * self._bearing_mask
            + (self.stator_temp_c - amb) * self._stator_mask
            + rng.normal(0.0, 0.18, size=(24, 32))
        )
        frame_2d = np.clip(frame_2d, amb - 0.5, 130.0)
        max_temp = round(float(np.max(frame_2d)), 1)
        avg_temp = round(float(np.mean(frame_2d[3:21, 3:29])) + (3.2 if self.mode == "normal" else 0.0), 1)
        delta_t = round(max_temp - amb, 1)

        # 3. SPU0410LR5H-QB MEMS Ultrasonic Mic (15 kHz - 45 kHz)
        u_freqs = np.array(ULTRASONIC_FREQS_KHZ, dtype=np.float32)
        if self.mode == "motor_off":
            u_spec = rng.uniform(24.0, 29.5, size=len(u_freqs))
            u_db = round(float(np.mean(u_spec)) + 1.5, 1)
            micro_clicks = 0
            u_anomaly = "QUIET"
        elif self.mode == "normal":
            u_spec = 32.0 + 4.5 * np.exp(-0.5 * ((u_freqs - 21.0) / 5.0) ** 2) + rng.uniform(-1.5, 2.2, size=len(u_freqs))
            u_db = round(37.8 + float(rng.uniform(-1.1, 1.4)), 1)
            micro_clicks = int(rng.integers(0, 3))
            u_anomaly = "NOMINAL"
        elif self.mode == "bearing_wear":
            u_spec = (
                38.0
                + _gaussian_peak(u_freqs, 28.5, 2.2, 22.0 * sev)
                + _gaussian_peak(u_freqs, 34.8, 1.8, 28.0 * sev)
                + _gaussian_peak(u_freqs, 40.5, 1.5, 16.0 * sev)
                + rng.uniform(-1.8, 3.2, size=len(u_freqs))
            )
            u_db = round(float(np.max(u_spec)) * 0.94, 1)
            micro_clicks = int(rng.integers(24, 65) * sev)
            u_anomaly = "MICRO-IMPACT DETECTED"
        elif self.mode == "misalignment":
            u_spec = 36.0 + _gaussian_peak(u_freqs, 22.4, 3.2, 13.5 * sev) + rng.uniform(-1.5, 2.5, size=len(u_freqs))
            u_db = round(float(np.max(u_spec)) * 0.92, 1)
            micro_clicks = int(rng.integers(6, 16) * sev)
            u_anomaly = "ELEVATED FRICTION"
        elif self.mode == "rotor_unbalance":
            u_spec = 35.0 + _gaussian_peak(u_freqs, 19.5, 3.8, 10.5 * sev) + rng.uniform(-1.5, 2.2, size=len(u_freqs))
            u_db = round(float(np.max(u_spec)) * 0.92, 1)
            micro_clicks = int(rng.integers(3, 10) * sev)
            u_anomaly = "ELEVATED HARMONIC NOISE"
        else:  # thermal_overload
            u_spec = 36.5 + _gaussian_peak(u_freqs, 25.0, 4.5, 11.0 * sev) + rng.uniform(-1.5, 2.5, size=len(u_freqs))
            u_db = round(float(np.max(u_spec)) * 0.92, 1)
            micro_clicks = int(rng.integers(5, 14) * sev)
            u_anomaly = "THERMAL EXPANSION FRICTION"

        u_spec = np.clip(u_spec, 20.0, 95.0)
        u_peak_khz = float(u_freqs[int(np.argmax(u_spec))])

        # 4. Run On-Device TinyML Inference
        ai = tinyml_engine.predict(
            rms_vel_mm_s=rms_vel,
            peak_accel_g=peak_accel_g,
            amp_1x=amp_1x,
            amp_2x=amp_2x,
            hf_bearing_g=hf_bearing,
            max_temp_c=max_temp,
            delta_t_c=delta_t,
            ultrasonic_db=u_db,
            rpm=effective_rpm,
            severity_hint=sev,
        )

        # Edge telemetry envelope
        now_utc = datetime.now(timezone.utc)
        rssi = -68 + random.choice([-1, 0, 0, 1])

        # Build concise terminal logs for this tick
        ts_str = datetime.now().strftime("%H:%M:%S")
        logs = [
            {
                "timestamp": ts_str,
                "channel": "EDGE",
                "level": "INFO",
                "message": f"ADXL355 FFT sampled: X={x_g:.2f}g, Y={y_g:.2f}g, Z={z_g:.2f}g | RMS={rms_vel:.2f} mm/s @ {peak_freq:.1f} Hz",
            },
            {
                "timestamp": ts_str,
                "channel": "IR",
                "level": "WARN" if max_temp >= 65 else "INFO",
                "message": f"MLX90640 24x32 frame: Max={max_temp:.1f}°C, Avg={avg_temp:.1f}°C, Ambient={amb:.1f}°C, ΔT=+{delta_t:.1f}°C",
            },
            {
                "timestamp": ts_str,
                "channel": "TINYML",
                "level": "CRIT" if ai["status"] == "Critical" else ("WARN" if ai["status"] == "Warning" else "INFO"),
                "message": f"Inference: {ai['classification']} ({ai['confidence']:.1f}%) | Health={ai['health_index']:.0f}% | RUL={ai['rul_hours']:,}h ({ai['inference_ms']:.1f}ms)",
            },
        ]
        if ai["status"] in ("Warning", "Critical"):
            logs.append({
                "timestamp": ts_str,
                "channel": "ALERT",
                "level": "CRIT" if ai["status"] == "Critical" else "WARN",
                "message": f"{ai['status'].upper()} ANOMALY DETECTED: {ai['classification']} — {ai['fault']}",
            })

        return {
            "timestamp": now_utc.isoformat(),
            "node": {
                "node_id": NODE_ID,
                "status": "CONNECTED",
                "battery_pct": round(self.battery_pct, 0),
                "firmware": FIRMWARE_VERSION,
                "rssi_dbm": rssi,
                "duty_cycle": "Standby" if self.mode == "motor_off" else "Active",
                "operating_mode": "Edge Inference",
                "lorawan_active": True,
                "rs485_modbus_active": True,
            },
            "rig": self.get_control_state(),
            "vibration": {
                "freqs_hz": FFT_FREQS_HZ,
                "x_axis": [round(float(v), 3) for v in fft_x],
                "y_axis": [round(float(v), 3) for v in fft_y],
                "z_axis": [round(float(v), 3) for v in fft_z],
                "peak_freq_hz": round(peak_freq, 1),
                "rms_velocity_mm_s": rms_vel,
                "peak_accel_g": peak_accel_g,
                "x_g": x_g,
                "y_g": y_g,
                "z_g": z_g,
            },
            "thermal": {
                "rows": 24,
                "cols": 32,
                "matrix": [[round(float(cell), 1) for cell in row] for row in frame_2d],
                "max_temp_c": max_temp,
                "avg_temp_c": avg_temp,
                "ambient_c": round(amb, 1),
                "delta_t_c": delta_t,
            },
            "ultrasonic": {
                "freqs_khz": ULTRASONIC_FREQS_KHZ,
                "spectrum_db": [round(float(v), 1) for v in u_spec],
                "db_level": u_db,
                "peak_khz": round(u_peak_khz, 1),
                "micro_clicks_per_sec": micro_clicks,
                "anomaly_indicator": u_anomaly,
            },
            "tinyml": ai,
            "logs": logs,
        }


edge_rig = EdgeRigTelemetry()
