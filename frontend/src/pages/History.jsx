import { useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import { Download, Trash2, Database } from "lucide-react";
import { api, usePoll, fmtDateTime, fmtTime } from "../api";
import StatusBadge, { SourceTag } from "../components/StatusBadge";

export default function History() {
  const [f, setF] = useState({ machine_id: "", status: "", source: "", limit: "100" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const machines = usePoll(api.machines, 5000).data || [];
  const { data, refresh } = usePoll(() => api.readings(f), 3000, [
    f.machine_id,
    f.status,
    f.source,
    f.limit,
  ]);

  const ordered = useMemo(() => [...(data || [])].reverse(), [data]);

  const chartData = useMemo(
    () => ({
      labels: ordered.map((r) => fmtTime(r.timestamp)),
      datasets: [
        {
          label: "Health Index (%)",
          data: ordered.map((r) => r.health_score),
          borderColor: "#00E676",
          backgroundColor: "rgba(0, 230, 118, 0.1)",
          borderWidth: 2,
          pointRadius: 0,
          fill: true,
          tension: 0.25,
        },
        {
          label: "Max IR Temp (°C)",
          data: ordered.map((r) => r.temperature_c),
          borderColor: "#FFB300",
          borderWidth: 1.6,
          pointRadius: 0,
          tension: 0.25,
        },
        {
          label: "Ultrasonic (dB)",
          data: ordered.map((r) => r.ultrasonic_db),
          borderColor: "#00E5FF",
          borderWidth: 1.6,
          pointRadius: 0,
          tension: 0.25,
        },
      ],
    }),
    [ordered]
  );

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { labels: { color: "#94a3b8", font: { size: 11, family: "JetBrains Mono" } } },
      tooltip: { backgroundColor: "#0f172a", borderColor: "#334155", borderWidth: 1 },
    },
    scales: {
      x: { ticks: { color: "#64748b", maxTicksLimit: 10, font: { size: 10 } }, grid: { color: "rgba(51,65,85,0.25)" } },
      y: { min: 0, max: 115, ticks: { color: "#64748b", font: { size: 10 } }, grid: { color: "rgba(51,65,85,0.25)" } },
    },
  };

  const exportCsv = () => {
    if (!data || data.length === 0) return;
    const headers = [
      "id",
      "timestamp",
      "machine_id",
      "rpm",
      "vibration_mm_s",
      "peak_accel_g",
      "temperature_c",
      "ultrasonic_db",
      "health_score",
      "classification",
      "confidence",
      "rul_hours",
      "status",
      "source",
    ];
    const rows = data.map((r) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(","));
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vibranedge_health_history.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const clear = async () => {
    if (window.confirm("Delete ALL stored readings, alerts, and logs from SQLite?")) {
      await api.clear();
      refresh();
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="eng-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs">
          <Database className="mr-1 h-4 w-4 text-[#00E5FF]" />
          <select
            value={f.machine_id}
            onChange={set("machine_id")}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200"
          >
            <option value="">All Nodes</option>
            {machines.map((m) => (
              <option key={m.machine_id}>{m.machine_id}</option>
            ))}
          </select>
          <select
            value={f.status}
            onChange={set("status")}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200"
          >
            <option value="">All Statuses</option>
            <option>Healthy</option>
            <option>Warning</option>
            <option>Critical</option>
            <option>Standby</option>
          </select>
          <select
            value={f.source}
            onChange={set("source")}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200"
          >
            <option value="">All Sources</option>
            <option>EDGE_SIM</option>
            <option>HARDWARE</option>
            <option>SIMULATED</option>
          </select>
          <select
            value={f.limit}
            onChange={set("limit")}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200"
          >
            <option>50</option>
            <option>100</option>
            <option>200</option>
            <option>500</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-3 py-1.5 font-mono-tech text-xs font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/20 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            onClick={clear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF1744]/40 bg-[#FF1744]/10 px-3 py-1.5 font-mono-tech text-xs font-semibold text-[#FF1744] hover:bg-[#FF1744]/20 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear SQLite DB
          </button>
        </div>
      </div>

      {/* Trend Chart */}
      <div className="eng-card p-4">
        <h3 className="mb-3 text-sm font-bold text-white">Multi-Sensor Health &amp; Telemetry Trend</h3>
        <div className="h-56 w-full">
          <Line data={chartData} options={chartOptions} />
        </div>
      </div>

      {/* Readings Table */}
      <div className="eng-card p-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 font-mono-tech text-[11px] uppercase text-slate-400">
              <th className="py-2 pr-3">ID</th>
              <th className="py-2 pr-3">Timestamp</th>
              <th className="py-2 pr-3">Node</th>
              <th className="py-2 pr-3">RPM</th>
              <th className="py-2 pr-3">Vib (mm/s)</th>
              <th className="py-2 pr-3">Temp (°C)</th>
              <th className="py-2 pr-3">Ultra (dB)</th>
              <th className="py-2 pr-3">Health</th>
              <th className="py-2 pr-3">TinyML Class</th>
              <th className="py-2 pr-3">RUL (h)</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 font-mono-tech">
            {(data || []).map((r) => (
              <tr key={r.id} className="hover:bg-slate-900/50">
                <td className="py-2 pr-3 text-slate-500">{r.id}</td>
                <td className="py-2 pr-3 text-slate-400 whitespace-nowrap">{fmtDateTime(r.timestamp)}</td>
                <td className="py-2 pr-3 text-[#00E5FF]">{r.machine_id}</td>
                <td className="py-2 pr-3 text-slate-300">{Math.round(r.rpm || 0)}</td>
                <td className="py-2 pr-3 text-slate-200">{r.vibration_mm_s}</td>
                <td className="py-2 pr-3 text-amber-300">{r.temperature_c}</td>
                <td className="py-2 pr-3 text-cyan-300">{r.ultrasonic_db}</td>
                <td className="py-2 pr-3 font-bold text-[#00E676]">{r.health_score}%</td>
                <td className="py-2 pr-3 text-slate-200">{r.classification || "-"}</td>
                <td className="py-2 pr-3 text-slate-300">{r.rul_hours ? `${Math.round(r.rul_hours)}h` : "-"}</td>
                <td className="py-2 pr-3"><StatusBadge status={r.status} /></td>
                <td className="py-2"><SourceTag source={r.source} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {data?.length === 0 && (
          <div className="py-8 text-center font-mono-tech text-xs text-slate-500">
            No telemetry records match the selected filters.
          </div>
        )}
      </div>
    </div>
  );
}
