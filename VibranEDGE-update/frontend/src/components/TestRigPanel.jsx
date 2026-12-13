import { Power, Play, Wrench, Flame, Disc, Volume2, VolumeX, Gauge, Sliders } from "lucide-react";

const STATE_BUTTONS = [
  {
    id: "motor_off",
    label: "Motor Off",
    sub: "0 RPM Standby",
    icon: Power,
    tone: "slate",
  },
  {
    id: "normal",
    label: "Run (1450 RPM Normal)",
    sub: "Healthy Baseline",
    icon: Play,
    tone: "green",
  },
  {
    id: "misalignment",
    label: "Inject Misalignment Fault",
    sub: "2X/3X Axial Harmonics",
    icon: Wrench,
    tone: "amber",
  },
  {
    id: "bearing_wear",
    label: "Inject Bearing Wear Fault",
    sub: "BPFO + 34 kHz Spikes",
    icon: Disc,
    tone: "red",
  },
  {
    id: "rotor_unbalance",
    label: "Inject Rotor Unbalance Fault",
    sub: "1X Radial Resonance",
    icon: Gauge,
    tone: "amber",
  },
  {
    id: "thermal_overload",
    label: "Inject Thermal Overload",
    sub: "Stator Runaway >85°C",
    icon: Flame,
    tone: "red",
  },
];

export default function TestRigPanel({ rig, onControl, audioEnabled, onToggleAudio }) {
  const mode = rig?.mode || "normal";
  const rpm = rig?.rpm ?? 1450;
  const severity = rig?.severity ?? 1.0;
  const ambient = rig?.ambient_c ?? 25.4;

  const getBtnClasses = (btn) => {
    const active = mode === btn.id;
    if (!active) {
      return "border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600 hover:bg-slate-800/90";
    }
    if (btn.tone === "green") {
      return "border-[#00E676] bg-[#00E676]/15 text-[#00E676] shadow-[0_0_18px_rgba(0,230,118,0.22)]";
    }
    if (btn.tone === "amber") {
      return "border-[#FFB300] bg-[#FFB300]/15 text-[#FFB300] shadow-[0_0_18px_rgba(255,179,0,0.22)]";
    }
    if (btn.tone === "red") {
      return "border-[#FF1744] bg-[#FF1744]/15 text-[#FF1744] shadow-[0_0_18px_rgba(255,23,68,0.25)]";
    }
    return "border-cyan-400/70 bg-cyan-500/15 text-cyan-200 shadow-[0_0_16px_rgba(0,229,255,0.2)]";
  };

  return (
    <section className="eng-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#00E5FF]/35 bg-[#00E5FF]/10 text-[#00E5FF]">
            <Sliders className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-wide text-white">
              Motor Test Rig &amp; Edge Simulation
            </h2>
            <p className="font-mono-tech text-[11px] text-slate-400">
              Hardware Fault Injection &amp; Edge-AI Trigger Controls • Active:{" "}
              <span className="font-semibold text-[#00E5FF]">{rig?.mode_label || "Run (1450 RPM Normal)"}</span>
            </p>
          </div>
        </div>

        <button
          onClick={onToggleAudio}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono-tech text-xs font-semibold transition cursor-pointer ${
            audioEnabled
              ? "border-[#FFB300]/50 bg-[#FFB300]/15 text-[#FFB300]"
              : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
          }`}
          title="Toggle audio buzzer when Warning or Critical fault is detected"
        >
          {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          <span>Buzzer: {audioEnabled ? "ARMED" : "MUTED"}</span>
        </button>
      </div>

      {/* 6 State & Fault Injection Buttons */}
      <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {STATE_BUTTONS.map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.id}
              onClick={() =>
                onControl({
                  mode: btn.id,
                  rpm: btn.id === "motor_off" ? 0 : btn.id === "normal" ? 1450 : rpm < 300 ? 1450 : rpm,
                })
              }
              className={`flex flex-col items-start justify-between rounded-xl border p-3 text-left transition-all cursor-pointer ${getBtnClasses(
                btn
              )}`}
            >
              <div className="flex w-full items-center justify-between">
                <Icon className="h-4 w-4 shrink-0" />
                {mode === btn.id && (
                  <span className="h-2 w-2 rounded-full bg-current animate-pulse" />
                )}
              </div>
              <div className="mt-2">
                <div className="text-xs font-bold leading-tight">{btn.label}</div>
                <div className="mt-0.5 font-mono-tech text-[10px] opacity-75">{btn.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive Sliders */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* RPM Slider */}
        <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3">
          <div className="flex items-center justify-between font-mono-tech text-xs">
            <span className="text-slate-400">Shaft Speed (RPM)</span>
            <span className="font-bold text-[#00E5FF]">{Math.round(rpm)} RPM</span>
          </div>
          <input
            type="range"
            min={0}
            max={3000}
            step={50}
            value={rpm}
            onChange={(e) => onControl({ rpm: Number(e.target.value) })}
            className="mt-2 w-full accent-[#00E5FF] cursor-pointer"
          />
          <div className="mt-1 flex justify-between font-mono-tech text-[10px] text-slate-500">
            <span>0 RPM</span>
            <span>1450 RPM (Rated)</span>
            <span>3000 RPM</span>
          </div>
        </div>

        {/* Fault Severity Slider */}
        <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3">
          <div className="flex items-center justify-between font-mono-tech text-xs">
            <span className="text-slate-400">Fault Severity Gain</span>
            <span className="font-bold text-[#FFB300]">{severity.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.0}
            step={0.1}
            value={severity}
            onChange={(e) => onControl({ severity: Number(e.target.value) })}
            className="mt-2 w-full accent-[#FFB300] cursor-pointer"
          />
          <div className="mt-1 flex justify-between font-mono-tech text-[10px] text-slate-500">
            <span>0.4x Incipient</span>
            <span>1.0x Nominal</span>
            <span>2.0x Severe</span>
          </div>
        </div>

        {/* Ambient Temperature Slider */}
        <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3">
          <div className="flex items-center justify-between font-mono-tech text-xs">
            <span className="text-slate-400">Ambient Baseline</span>
            <span className="font-bold text-[#00E676]">{ambient.toFixed(1)}°C</span>
          </div>
          <input
            type="range"
            min={18}
            max={40}
            step={0.5}
            value={ambient}
            onChange={(e) => onControl({ ambient_c: Number(e.target.value) })}
            className="mt-2 w-full accent-[#00E676] cursor-pointer"
          />
          <div className="mt-1 flex justify-between font-mono-tech text-[10px] text-slate-500">
            <span>18°C Cool</span>
            <span>25.4°C Lab</span>
            <span>40°C Hot</span>
          </div>
        </div>
      </div>
    </section>
  );
}
