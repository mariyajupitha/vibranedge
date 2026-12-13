"""EXAMPLE TEMPLATE for a future sensor node (e.g. a Raspberry Pi gateway).
Not tested with real hardware. Replace read_sensors() with real sensor code."""
import json
import time
import urllib.request

API = "http://localhost:8000/api/readings"
API_KEY = None  # set if the backend uses VIBRANEDGE_API_KEY


def read_sensors():
    # TODO: replace with real sensor reads (vibration, temperature, ultrasonic)
    raise NotImplementedError("Connect your real sensors here")


while True:
    v, t, u = read_sensors()
    body = json.dumps({"machine_id": "MACHINE-01", "vibration_mm_s": v,
                       "temperature_c": t, "ultrasonic_db": u}).encode()
    headers = {"Content-Type": "application/json"}
    if API_KEY:
        headers["X-API-Key"] = API_KEY
    urllib.request.urlopen(urllib.request.Request(API, body, headers))
    time.sleep(2)
