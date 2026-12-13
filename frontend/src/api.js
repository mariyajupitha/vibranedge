import { useCallback, useEffect, useRef, useState } from "react";

const BASE = "/api";

async function req(path, method = "GET", body) {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path} failed (${res.status})`);
  return res.json();
}

const qs = (p) => {
  const s = new URLSearchParams(Object.entries(p).filter(([, v]) => v !== "" && v !== null && v !== undefined)).toString();
  return s ? "?" + s : "";
};

export const api = {
  health: () => req("/health"),
  latestTelemetry: () => req("/telemetry/latest"),
  rigState: () => req("/rig/state"),
  rigControl: (payload) => req("/rig/control", "POST", payload),
  logs: (limit = 60) => req(`/logs?limit=${limit}`),
  machines: () => req("/machines"),
  readings: (p = {}) => req("/readings" + qs(p)),
  alerts: (p = {}) => req("/alerts" + qs(p)),
  ack: (id) => req(`/alerts/${id}/ack`, "POST"),
  ackAll: () => req("/alerts/ack-all", "POST"),
  simulator: () => req("/simulator"),
  simStart: () => req("/simulator/start", "POST"),
  simStop: () => req("/simulator/stop", "POST"),
  simScenario: (machine_id, scenario) => req("/simulator/scenario", "POST", { machine_id, scenario }),
  config: () => req("/config"),
  clear: () => req("/data", "DELETE"),
};

export function usePoll(fn, ms = 3000, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    const run = () =>
      fn()
        .then((d) => alive && (setData(d), setError(null)))
        .catch((e) => alive && setError(e.message));
    run();
    const t = setInterval(run, ms);
    return () => {
      alive = false;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, refresh: () => setTick((n) => n + 1) };
}

export function useEdgeTelemetry() {
  const [telemetry, setTelemetry] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState(null);
  const wsRef = useRef(null);
  const reconnectTimer = useRef(null);

  const appendLogs = useCallback((newEntries) => {
    if (!Array.isArray(newEntries) || newEntries.length === 0) return;
    setLogs((prev) => {
      const next = [...prev, ...newEntries];
      return next.length > 140 ? next.slice(next.length - 140) : next;
    });
  }, []);

  useEffect(() => {
    // Seed initial logs + telemetry over REST immediately
    api.logs(40).then((items) => setLogs(items || [])).catch(() => {});
    api.latestTelemetry()
      .then((frame) => {
        setTelemetry(frame);
        appendLogs(frame?.logs);
      })
      .catch((e) => setError(e.message));

    let closedByUser = false;

    const connect = () => {
      if (closedByUser) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${proto}//${window.location.host}/ws/telemetry`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        setError(null);
      };

      ws.onmessage = (evt) => {
        try {
          const frame = JSON.parse(evt.data);
          setTelemetry(frame);
          appendLogs(frame?.logs);
        } catch {
          // ignore malformed frame
        }
      };

      ws.onerror = () => {
        setWsConnected(false);
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByUser) {
          reconnectTimer.current = setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      closedByUser = true;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [appendLogs]);

  const sendControl = useCallback(async (payload) => {
    try {
      const res = await api.rigControl(payload);
      if (res?.telemetry) {
        setTelemetry(res.telemetry);
        appendLogs(res.telemetry.logs);
      }
      return res;
    } catch (e) {
      setError(e.message);
      return null;
    }
  }, [appendLogs]);

  const clearTerminalLogs = useCallback(() => setLogs([]), []);

  return { telemetry, wsConnected, logs, error, sendControl, clearTerminalLogs };
}

export const toDate = (s) => new Date(s && s.endsWith("Z") ? s : `${s}Z`);
export const fmtTime = (s) => (s ? toDate(s).toLocaleTimeString() : "--:--:--");
export const fmtDateTime = (s) => (s ? toDate(s).toLocaleString() : "--");
