import { useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { api, useEdgeTelemetry, usePoll } from "./api";
import TopNavBar from "./components/TopNavBar";
import Dashboard from "./pages/Dashboard";
import Alerts from "./pages/Alerts";
import History from "./pages/History";
import Hardware from "./pages/Hardware";
import { playAlertBuzzer } from "./utils/audioAlert";

export default function App() {
  const [tab, setTab] = useState("Dashboard");
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [popupAlert, setPopupAlert] = useState(null);
  const lastAlertKey = useRef("");

  const { telemetry, wsConnected, logs, sendControl, clearTerminalLogs } = useEdgeTelemetry();
  const config = usePoll(api.config, 5000).data;
  const openAlerts = usePoll(() => api.alerts({ open_only: "true", limit: 500 }), 3000).data?.length || 0;

  // Trigger floating alert toast & optional buzzer on Warning/Critical state transitions
  useEffect(() => {
    const ai = telemetry?.tinyml;
    if (!ai) return;
    if (ai.status === "Warning" || ai.status === "Critical") {
      const key = `${ai.status}:${ai.classification}`;
      if (key !== lastAlertKey.current) {
        lastAlertKey.current = key;
        setPopupAlert({
          severity: ai.status,
          classification: ai.classification,
          confidence: ai.confidence,
          message: ai.fault || "Edge anomaly threshold exceeded",
        });
      }
      if (audioEnabled) {
        playAlertBuzzer(ai.status);
      }
    } else {
      lastAlertKey.current = "";
    }
  }, [telemetry?.tinyml?.status, telemetry?.tinyml?.classification, telemetry?.tinyml?.confidence, telemetry?.tinyml?.fault, audioEnabled]);

  return (
    <div className="min-h-screen bg-[#090d16] bg-industrial-grid text-slate-100">
      <TopNavBar
        tab={tab}
        setTab={setTab}
        openAlerts={openAlerts}
        wsConnected={wsConnected}
        telemetry={telemetry}
      />

      {/* Floating Anomaly Alert Popup */}
      {popupAlert && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md animate-bounce-once">
          <div
            className={`flex items-start gap-3 rounded-xl border p-4 shadow-2xl backdrop-blur-md ${
              popupAlert.severity === "Critical"
                ? "border-[#FF1744] bg-[#1a0b12]/95 text-rose-100 shadow-[0_0_30px_rgba(255,23,68,0.4)]"
                : "border-[#FFB300] bg-[#1c1608]/95 text-amber-100 shadow-[0_0_25px_rgba(255,179,0,0.3)]"
            }`}
          >
            <AlertTriangle
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                popupAlert.severity === "Critical" ? "text-[#FF1744]" : "text-[#FFB300]"
              }`}
            />
            <div className="flex-1">
              <div className="font-mono-tech text-xs font-extrabold uppercase tracking-wider">
                {popupAlert.severity === "Critical" ? "CRITICAL ANOMALY DETECTED" : "WARNING ANOMALY"}
              </div>
              <div className="mt-0.5 font-mono-tech text-xs font-bold text-white">
                {popupAlert.classification} ({popupAlert.confidence?.toFixed(1)}%)
              </div>
              <p className="mt-1 text-xs opacity-90">{popupAlert.message}</p>
            </div>
            <button
              onClick={() => setPopupAlert(null)}
              className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Dismiss alert"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6">
        {tab === "Dashboard" && (
          <Dashboard
            telemetry={telemetry}
            logs={logs}
            onControl={sendControl}
            onClearLogs={clearTerminalLogs}
            audioEnabled={audioEnabled}
            onToggleAudio={() => setAudioEnabled((v) => !v)}
          />
        )}
        {tab === "Alerts" && <Alerts />}
        {tab === "History" && <History />}
        {tab === "Hardware" && <Hardware config={config} />}
      </main>
    </div>
  );
}
