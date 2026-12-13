import { useMemo } from "react";
import { Line } from "react-chartjs-2";
import { AudioWaveform, AlertTriangle, CheckCircle2 } from "lucide-react";

export default function UltrasonicCard({ ultrasonic }) {
  const freqs = ultrasonic?.freqs_khz || [];
  const spectrum = ultrasonic?.spectrum_db || [];
  const dbLevel = ultrasonic?.db_level ?? 37.8;
  const peakKhz = ultrasonic?.peak_khz ?? 21.0;
  const microClicks = ultrasonic?.micro_clicks_per_sec ?? 1;
  const anomaly = ultrasonic?.anomaly_indicator ?? "NOMINAL";

  const isCrit = dbLevel >= 60 || anomaly.includes("MICRO-IMPACT");
  const isWarn = !isCrit && (dbLevel >= 48 || anomaly.includes("ELEVATED") || anomaly.includes("FRICTION"));

  const chartData = useMemo(
    () => ({
      labels: freqs.map((f) => `${f.toFixed(0)}`),
      datasets: [
        {
          label: "Acoustic Energy (dB SPL)",
          data: spectrum,
          borderColor: isCrit ? "#FF1744" : isWarn ? "#FFB300" : "#00E676",
          backgroundColor: isCrit
            ? "rgba(255, 23, 68, 0.16)"
            : isWarn
            ? "rgba(255, 179, 0, 0.14)"
            : "rgba(0, 230, 118, 0.12)",
          borderWidth: 2,
          pointRadius: 0,
          fill: true,
          tension: 0.3,
        },
      ],
    }),
    [freqs, spectrum, isCrit, isWarn]
  );

  const options = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 180 },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#0f172a",
          borderColor: "#334155",
          borderWidth: 1,
          callbacks: {
            title: (items) => (items[0] ? `${freqs[items[0].dataIndex]} kHz` : ""),
            label: (item) => `${item.parsed.y.toFixed(1)} dB`,
          },
        },
      },
      scales: {
        x: {
          ticks: { color: "#64748b", maxTicksLimit: 8, font: { size: 10, family: "JetBrains Mono" } },
          grid: { color: "rgba(51, 65, 85, 0.25)" },
          title: { display: true, text: "Ultrasonic Band (15 kHz – 45 kHz)", color: "#64748b", font: { size: 10 } },
        },
        y: {
          min: 20,
          max: 90,
          ticks: { color: "#64748b", font: { size: 10, family: "JetBrains Mono" } },
          grid: { color: "rgba(51, 65, 85, 0.25)" },
          title: { display: true, text: "dB SPL", color: "#64748b", font: { size: 10 } },
        },
      },
    }),
    [freqs]
  );

  const dbPct = Math.max(0, Math.min(100, ((dbLevel - 20) / 65) * 100));
  const cardTone = isCrit ? "eng-card-critical" : isWarn ? "eng-card-warning" : "";

  return (
    <section className={`eng-card ${cardTone} flex flex-col justify-between p-4`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <AudioWaveform className="h-4 w-4 text-[#00E676]" />
            <h2 className="text-sm font-bold tracking-wide text-white">
              Ultrasonic Acoustic Diagnostics{" "}
              <span className="text-xs font-normal text-slate-400">(SPU0410LR5H-QB MEMS)</span>
            </h2>
          </div>
          <p className="mt-0.5 font-mono-tech text-[11px] text-slate-400">
            15 kHz – 45 kHz Bearing Micro-Click &amp; Friction Spectrum
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono-tech text-[11px] font-bold ${
            isCrit
              ? "border-[#FF1744]/50 bg-[#FF1744]/15 text-[#FF1744]"
              : isWarn
              ? "border-[#FFB300]/50 bg-[#FFB300]/15 text-[#FFB300]"
              : "border-[#00E676]/40 bg-[#00E676]/10 text-[#00E676]"
          }`}
        >
          {isCrit || isWarn ? <AlertTriangle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
          {anomaly}
        </span>
      </div>

      {/* High-Frequency Acoustic Spectrum */}
      <div className="mt-3 h-48 w-full">
        <Line data={chartData} options={options} />
      </div>

      {/* dB Level Meter & Ultrasonic Indicators */}
      <div className="mt-3 space-y-2.5">
        <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-2.5">
          <div className="flex items-center justify-between font-mono-tech text-xs">
            <span className="text-slate-400">ULTRASONIC dB LEVEL</span>
            <span className={`font-bold ${isCrit ? "text-[#FF1744]" : isWarn ? "text-[#FFB300]" : "text-[#00E676]"}`}>
              {dbLevel.toFixed(1)} dB SPL
            </span>
          </div>
          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${dbPct}%`,
                background: isCrit
                  ? "linear-gradient(90deg, #FFB300, #FF1744)"
                  : isWarn
                  ? "linear-gradient(90deg, #00E676, #FFB300)"
                  : "linear-gradient(90deg, #00E5FF, #00E676)",
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 font-mono-tech">
          <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 px-3 py-2">
            <div className="text-[10px] uppercase text-slate-400">Peak Harmonic</div>
            <div className="mt-0.5 text-sm font-bold text-[#00E5FF]">{peakKhz.toFixed(1)} kHz</div>
          </div>
          <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 px-3 py-2">
            <div className="text-[10px] uppercase text-slate-400">Micro-Clicks / sec</div>
            <div className={`mt-0.5 text-sm font-bold ${microClicks > 12 ? "text-[#FF1744]" : microClicks > 4 ? "text-[#FFB300]" : "text-white"}`}>
              {microClicks} impulses/s
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
