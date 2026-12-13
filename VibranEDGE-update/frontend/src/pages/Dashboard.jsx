import { AlertOctagon, AlertTriangle, Radio } from "lucide-react";
import VibrationCard from "../components/cards/VibrationCard";
import ThermalCard from "../components/cards/ThermalCard";
import UltrasonicCard from "../components/cards/UltrasonicCard";
import TinyMLCard from "../components/cards/TinyMLCard";
import TestRigPanel from "../components/TestRigPanel";
import DiagnosticTerminal from "../components/DiagnosticTerminal";

export default function Dashboard({
  telemetry,
  logs,
  onControl,
  onClearLogs,
  audioEnabled,
  onToggleAudio,
}) {
  const ai = telemetry?.tinyml;
  const status = ai?.status || "Healthy";
  const isAnomaly = status === "Warning" || status === "Critical";

  return (
    <div className="space-y-4">
      {/* Live Anomaly Banner */}
      {isAnomaly && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
            status === "Critical"
              ? "border-[#FF1744]/60 bg-[#FF1744]/15 text-rose-100 shadow-[0_0_24px_rgba(255,23,68,0.22)]"
              : "border-[#FFB300]/60 bg-[#FFB300]/15 text-amber-100 shadow-[0_0_20px_rgba(255,179,0,0.18)]"
          }`}
        >
          <div className="flex items-center gap-3">
            {status === "Critical" ? (
              <AlertOctagon className="h-5 w-5 shrink-0 text-[#FF1744] animate-pulse" />
            ) : (
              <AlertTriangle className="h-5 w-5 shrink-0 text-[#FFB300]" />
            )}
            <div>
              <div className="font-mono-tech text-xs font-extrabold uppercase tracking-wider">
                {status === "Critical" ? "CRITICAL ANOMALY DETECTED" : "WARNING: EARLY FAULT SIGNATURE"} — {ai?.classification} ({ai?.confidence?.toFixed(1)}%)
              </div>
              <div className="text-xs opacity-90">{ai?.fault}</div>
            </div>
          </div>
          <button
            onClick={() => onControl({ mode: "normal", rpm: 1450, severity: 1.0 })}
            className="rounded-lg border border-white/25 bg-slate-950/60 px-3 py-1.5 font-mono-tech text-xs font-semibold text-white hover:bg-slate-900 cursor-pointer"
          >
            Reset to 1450 RPM Normal
          </button>
        </div>
      )}

      {/* 4 Core Multi-Sensor Dashboard Cards */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <VibrationCard
          vibration={telemetry?.vibration}
          rpm={telemetry?.rig?.rpm}
          status={status}
        />
        <ThermalCard thermal={telemetry?.thermal} status={status} />
        <UltrasonicCard ultrasonic={telemetry?.ultrasonic} />
        <TinyMLCard tinyml={telemetry?.tinyml} />
      </div>

      {/* Hardware Test Rig Simulator & Fault Injection Panel */}
      <TestRigPanel
        rig={telemetry?.rig}
        onControl={onControl}
        audioEnabled={audioEnabled}
        onToggleAudio={onToggleAudio}
      />

      {/* Live Diagnostic Log & Edge Terminal */}
      <DiagnosticTerminal logs={logs} onClear={onClearLogs} />

      {/* Subtle Edge Protocol Footer Note */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 font-mono-tech text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Radio className="h-3.5 w-3.5 text-[#00E5FF]" />
          Real-time WebSocket stream active • Physics-synthesized edge telemetry + SQLite persistence
        </span>
        <span>Node ID: {telemetry?.node?.node_id || "VK26-IITI-AHM-0565"} • LoRaWAN EU868 / RS485 Modbus RTU</span>
      </div>
    </div>
  );
}
