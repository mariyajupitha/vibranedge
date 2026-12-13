import { Activity, Cpu, Radio, BatteryCharging, Wifi, Bell, History, Wrench, LayoutDashboard } from "lucide-react";

const TABS = [
  { id: "Dashboard", label: "Edge Monitor", icon: LayoutDashboard },
  { id: "Alerts", label: "Alerts", icon: Bell },
  { id: "History", label: "Health History", icon: History },
  { id: "Hardware", label: "Hardware & Docs", icon: Wrench },
];

export default function TopNavBar({ tab, setTab, openAlerts, wsConnected, telemetry }) {
  const node = telemetry?.node || {
    node_id: "VK26-IITI-AHM-0565",
    status: "CONNECTED",
    battery_pct: 94,
    firmware: "v1.4",
    rssi_dbm: -68,
    duty_cycle: "Active",
    operating_mode: "Edge Inference",
  };

  const isConnected = wsConnected;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#090d16]/95 backdrop-blur-md">
      <div className="mx-auto max-w-[1600px] px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Left: Brand & Node Subtitle */}
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 text-[#00E5FF] shadow-[0_0_20px_rgba(0,229,255,0.2)]">
              <i className="fa-solid fa-microchip text-lg" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                  VibranEDGE <span className="text-[#00E5FF]">|</span>{" "}
                  <span className="font-semibold text-slate-200">Edge-AI Predictive Maintenance System</span>
                </h1>
                <span className="rounded border border-[#00E676]/35 bg-[#00E676]/10 px-2 py-0.5 font-mono-tech text-[11px] font-semibold text-[#00E676]">
                  FW {node.firmware}
                </span>
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-tech text-xs text-slate-400">
                <span>
                  Edge Node: <strong className="text-[#00E5FF]">{node.node_id}</strong>
                </span>
                <span className="text-slate-600">|</span>
                <span className="inline-flex items-center gap-1.5">
                  Status:{" "}
                  <strong className={isConnected ? "text-[#00E676]" : "text-[#FFB300]"}>
                    {isConnected ? node.status : "RECONNECTING"}
                  </strong>
                </span>
                <span className="text-slate-600">•</span>
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <BatteryCharging className="h-3.5 w-3.5 text-[#00E676]" />
                  Battery: <strong className="text-white">{node.battery_pct}%</strong>
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-cyan-300/90">LoRaWAN &amp; RS485 Modbus Active</span>
              </p>
            </div>
          </div>

          {/* Right: Telemetry Pills + Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 xl:justify-end">
            {/* Status Telemetry Strip */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 font-mono-tech text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-300" title="Active Node ID">
                <Cpu className="h-3.5 w-3.5 text-[#00E5FF]" />
                <span className="hidden sm:inline text-slate-500">ID:</span>
                <span className="font-semibold text-white">{node.node_id}</span>
              </div>
              <span className="text-slate-700">|</span>
              <div className="flex items-center gap-1 text-slate-300" title="LoRaWAN Signal Strength">
                <Wifi className="h-3.5 w-3.5 text-[#00E676]" />
                <span className="text-slate-500">RSSI:</span>
                <span className="font-semibold text-[#00E676]">{node.rssi_dbm} dBm</span>
              </div>
              <span className="text-slate-700">|</span>
              <div className="flex items-center gap-1 text-slate-300" title="Node Duty Cycle">
                <Radio className={`h-3.5 w-3.5 ${node.duty_cycle === "Active" ? "text-[#00E676] animate-pulse" : "text-slate-400"}`} />
                <span className="text-slate-500">Duty:</span>
                <span className={node.duty_cycle === "Active" ? "font-semibold text-[#00E676]" : "font-semibold text-slate-300"}>
                  {node.duty_cycle}
                </span>
              </div>
              <span className="text-slate-700">|</span>
              <div className="flex items-center gap-1 text-slate-300" title="Operating Mode">
                <Activity className="h-3.5 w-3.5 text-[#00E5FF]" />
                <span className="text-cyan-300 font-semibold">{node.operating_mode}</span>
              </div>
            </div>

            {/* Navigation */}
            <nav className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
              {TABS.map(({ id, label, icon: Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/35 shadow-[0_0_12px_rgba(0,229,255,0.18)]"
                        : "text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                    {id === "Alerts" && openAlerts > 0 && (
                      <span className="ml-0.5 rounded-full bg-[#FF1744] px-1.5 py-0.2 font-mono-tech text-[10px] font-bold text-white">
                        {openAlerts}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
