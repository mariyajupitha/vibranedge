import { BrainCircuit, Clock, ShieldAlert, ShieldCheck, Zap } from "lucide-react";

export default function TinyMLCard({ tinyml }) {
  const health = tinyml?.health_index ?? 98.0;
  const status = tinyml?.status ?? "Healthy";
  const classification = tinyml?.classification ?? "NORMAL OPERATION";
  const confidence = tinyml?.confidence ?? 99.2;
  const rulHours = tinyml?.rul_hours ?? 4820;
  const inferenceMs = tinyml?.inference_ms ?? 3.2;
  const probs = tinyml?.probabilities || {};

  const isCrit = status === "Critical";
  const isWarn = status === "Warning";
  const isStandby = status === "Standby";

  const accent = isCrit ? "#FF1744" : isWarn ? "#FFB300" : isStandby ? "#64748b" : "#00E676";

  // SVG gauge geometry
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (Math.max(0, Math.min(100, health)) / 100) * circumference;

  const topProbs = Object.entries(probs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const cardTone = isCrit ? "eng-card-critical" : isWarn ? "eng-card-warning" : "";

  return (
    <section className={`eng-card ${cardTone} flex flex-col justify-between p-4`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-4 w-4 text-[#00E5FF]" />
            <h2 className="text-sm font-bold tracking-wide text-white">
              TinyML Edge-AI Inference Status
            </h2>
          </div>
          <p className="mt-0.5 font-mono-tech text-[11px] text-slate-400">
            On-Device Quantized MLP • Multi-Sensor Fusion
          </p>
        </div>

        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono-tech text-[11px] text-cyan-300">
          <Zap className="h-3 w-3 text-[#00E5FF]" />
          {inferenceMs.toFixed(1)} ms
        </span>
      </div>

      {/* Health Index Dial + Current Classification */}
      <div className="mt-3 grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
        {/* 0-100% Circular Health Gauge */}
        <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-xl border border-slate-800/90 bg-slate-950/60 p-3">
          <div className="relative flex h-36 w-36 items-center justify-center">
            <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90">
              <circle cx="70" cy="70" r={radius} fill="none" stroke="#1e293b" strokeWidth="11" />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={accent}
                strokeWidth="11"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                style={{
                  transition: "stroke-dashoffset 0.4s ease, stroke 0.3s ease",
                  filter: `drop-shadow(0 0 8px ${accent}66)`,
                }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono-tech text-3xl font-extrabold text-white">
                {Math.round(health)}%
              </span>
              <span
                className="mt-0.5 font-mono-tech text-[11px] font-bold uppercase tracking-wider"
                style={{ color: accent }}
              >
                {status === "Healthy" ? "HEALTHY" : status.toUpperCase()}
              </span>
            </div>
          </div>
          <span className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Health Index
          </span>
        </div>

        {/* Classification + RUL + Softmax Bars */}
        <div className="sm:col-span-7 flex flex-col gap-2.5">
          <div
            className={`rounded-xl border p-3 ${
              isCrit
                ? "border-[#FF1744]/50 bg-[#FF1744]/10"
                : isWarn
                ? "border-[#FFB300]/50 bg-[#FFB300]/10"
                : "border-[#00E676]/35 bg-[#00E676]/10"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-slate-300">
                Current Classification
              </span>
              {isCrit || isWarn ? (
                <ShieldAlert className="h-4 w-4" style={{ color: accent }} />
              ) : (
                <ShieldCheck className="h-4 w-4 text-[#00E676]" />
              )}
            </div>
            <div className="mt-1 font-mono-tech text-sm font-extrabold tracking-wide text-white">
              {classification}
            </div>
            <div className="mt-0.5 font-mono-tech text-xs font-semibold" style={{ color: accent }}>
              Confidence: {confidence.toFixed(1)}%
            </div>
          </div>

          {/* Predicted RUL */}
          <div className="flex items-center justify-between rounded-xl border border-slate-800/90 bg-slate-950/60 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#00E5FF]" />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Predicted Remaining Useful Life (RUL)
                </div>
                <div className="font-mono-tech text-lg font-extrabold text-white">
                  {Number(rulHours).toLocaleString()} <span className="text-xs font-normal text-slate-400">Hours</span>
                </div>
              </div>
            </div>
          </div>

          {/* TinyML Class Confidence Breakdown */}
          <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 px-3 py-2">
            <div className="mb-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-slate-400">
              TinyML Softmax Output
            </div>
            <div className="space-y-1">
              {topProbs.map(([cls, p]) => (
                <div key={cls} className="flex items-center gap-2 font-mono-tech text-[10px]">
                  <span className="w-32 truncate text-slate-300">{cls}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, p)}%`,
                        backgroundColor: cls === classification ? accent : "#475569",
                      }}
                    />
                  </div>
                  <span className="w-10 text-right text-slate-400">{p.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
