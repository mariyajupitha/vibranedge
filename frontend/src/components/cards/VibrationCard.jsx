import { useMemo } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Filler,
  Tooltip,
  Legend,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { Activity } from "lucide-react";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Filler, Tooltip, Legend);

function RadialDial({ label, value, max, unit, warnAt, critAt }) {
  const pct = Math.max(0, Math.min(1, value / max));
  const r = 34;
  const c = 2 * Math.PI * r;
  const arc = c * 0.75; // 270 deg sweep
  const offset = arc - pct * arc;

  const color =
    value >= critAt ? "#FF1744" : value >= warnAt ? "#FFB300" : "#00E5FF";

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800/90 bg-slate-950/60 px-3 py-2.5">
      <div className="relative h-20 w-24 flex items-center justify-center">
        <svg viewBox="0 0 90 90" className="h-20 w-20 rotate-[135deg]">
          <circle
            cx="45"
            cy="45"
            r={r}
            fill="none"
            stroke="#1e293b"
            strokeWidth="7"
            strokeDasharray={`${arc} ${c}`}
            strokeLinecap="round"
          />
          <circle
            cx="45"
            cy="45"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="7"
            strokeDasharray={`${arc} ${c}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 0.35s ease, stroke 0.3s ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
          <span className="font-mono-tech text-base font-bold leading-none text-white">
            {value.toFixed(2)}
          </span>
          <span className="mt-0.5 font-mono-tech text-[10px] text-slate-400">{unit}</span>
        </div>
      </div>
      <span className="-mt-1 text-[11px] font-semibold tracking-wide text-slate-300">{label}</span>
    </div>
  );
}

export default function VibrationCard({ vibration, rpm, status }) {
  const freqs = vibration?.freqs_hz || [];
  const xAxis = vibration?.x_axis || [];
  const yAxis = vibration?.y_axis || [];
  const zAxis = vibration?.z_axis || [];
  const peakFreq = vibration?.peak_freq_hz ?? 24.2;
  const rmsVel = vibration?.rms_velocity_mm_s ?? 1.65;
  const peakG = vibration?.peak_accel_g ?? 0.82;

  const chartData = useMemo(
    () => ({
      labels: freqs.map((f) => (f >= 1000 ? `${(f / 1000).toFixed(1)}k` : `${Math.round(f)}`)),
      datasets: [
        {
          label: "X-Axis (g)",
          data: xAxis,
          borderColor: "#00E5FF",
          backgroundColor: "rgba(0, 229, 255, 0.08)",
          borderWidth: 1.8,
          pointRadius: 0,
          tension: 0.25,
          fill: true,
        },
        {
          label: "Y-Axis (g)",
          data: yAxis,
          borderColor: "#00E676",
          backgroundColor: "rgba(0, 230, 118, 0.06)",
          borderWidth: 1.8,
          pointRadius: 0,
          tension: 0.25,
          fill: false,
        },
        {
          label: "Z-Axis (g)",
          data: zAxis,
          borderColor: "#FFB300",
          backgroundColor: "rgba(255, 179, 0, 0.05)",
          borderWidth: 1.6,
          pointRadius: 0,
          tension: 0.25,
          fill: false,
        },
      ],
    }),
    [freqs, xAxis, yAxis, zAxis]
  );

  const options = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 180 },
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          display: true,
          position: "top",
          align: "end",
          labels: { color: "#94a3b8", boxWidth: 10, boxHeight: 2, font: { size: 10, family: "JetBrains Mono" } },
        },
        tooltip: {
          backgroundColor: "#0f172a",
          borderColor: "#334155",
          borderWidth: 1,
          titleColor: "#00E5FF",
          bodyColor: "#e2e8f0",
          callbacks: {
            title: (items) => (items[0] ? `${freqs[items[0].dataIndex]} Hz` : ""),
          },
        },
      },
      scales: {
        x: {
          ticks: { color: "#64748b", maxTicksLimit: 9, font: { size: 10, family: "JetBrains Mono" } },
          grid: { color: "rgba(51, 65, 85, 0.25)" },
          title: { display: true, text: "Frequency (10 Hz – 2.5 kHz)", color: "#64748b", font: { size: 10 } },
        },
        y: {
          min: 0,
          suggestedMax: 1.5,
          ticks: { color: "#64748b", font: { size: 10, family: "JetBrains Mono" } },
          grid: { color: "rgba(51, 65, 85, 0.25)" },
          title: { display: true, text: "Accel (g)", color: "#64748b", font: { size: 10 } },
        },
      },
    }),
    [freqs]
  );

  const cardTone = status === "Critical" ? "eng-card-critical" : status === "Warning" ? "eng-card-warning" : "";

  return (
    <section className={`eng-card ${cardTone} flex flex-col justify-between p-4`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#00E5FF]" />
            <h2 className="text-sm font-bold tracking-wide text-white">
              Vibration Analysis <span className="text-xs font-normal text-slate-400">(ADXL355 3-Axis)</span>
            </h2>
          </div>
          <p className="mt-0.5 font-mono-tech text-[11px] text-slate-400">
            Live 3-Axis FFT Spectrum • 10 Hz – 2.5 kHz
          </p>
        </div>

        <div className="rounded-lg border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2.5 py-1 text-right font-mono-tech">
          <div className="text-[10px] uppercase text-cyan-300/80">Peak Freq</div>
          <div className="text-xs font-bold text-[#00E5FF]">
            {peakFreq.toFixed(1)} Hz <span className="text-slate-400">@ {Math.round(rpm || 0)} RPM</span>
          </div>
        </div>
      </div>

      {/* Live FFT Chart */}
      <div className="mt-3 h-48 w-full">
        <Line data={chartData} options={options} />
      </div>

      {/* Bottom Dials + X/Y/Z Axis Readout */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <RadialDial label="RMS Velocity" value={rmsVel} max={12} unit="mm/s" warnAt={4.5} critAt={7.1} />
        <RadialDial label="Peak Accel" value={peakG} max={6} unit="g" warnAt={2.0} critAt={3.4} />
        <div className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-slate-950/60 p-2.5 font-mono-tech text-xs">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Axis Peak (g)
          </div>
          <div className="mt-1 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[#00E5FF]">X-Axis</span>
              <span className="font-bold text-white">{(vibration?.x_g ?? 0).toFixed(2)} g</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#00E676]">Y-Axis</span>
              <span className="font-bold text-white">{(vibration?.y_g ?? 0).toFixed(2)} g</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#FFB300]">Z-Axis</span>
              <span className="font-bold text-white">{(vibration?.z_g ?? 0).toFixed(2)} g</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
