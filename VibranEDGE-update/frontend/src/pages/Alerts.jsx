import { useState } from "react";
import { CheckCheck, BellRing } from "lucide-react";
import { api, usePoll, fmtDateTime } from "../api";
import StatusBadge, { SourceTag } from "../components/StatusBadge";

export default function Alerts() {
  const [openOnly, setOpenOnly] = useState(true);
  const { data, error, refresh } = usePoll(
    () => api.alerts({ open_only: openOnly ? "true" : "", limit: 200 }),
    3000,
    [openOnly]
  );

  return (
    <div className="eng-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <BellRing className="h-5 w-5 text-[#FFB300]" />
          <div>
            <h2 className="text-base font-bold text-white">Edge-AI Anomaly &amp; Fault Alerts</h2>
            <p className="font-mono-tech text-xs text-slate-400">
              Persistent SQLite alert log triggered by TinyML state transitions &amp; ISO thresholds
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 font-mono-tech text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => setOpenOnly(e.target.checked)}
              className="accent-[#00E5FF]"
            />
            Open alerts only
          </label>
          <button
            onClick={async () => {
              await api.ackAll();
              refresh();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-3 py-1.5 font-mono-tech text-xs font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/20 cursor-pointer"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Acknowledge All
          </button>
        </div>
      </div>

      {error && <p className="mt-3 font-mono-tech text-xs text-[#FF1744]">{error}</p>}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 font-mono-tech text-[11px] uppercase text-slate-400">
              <th className="py-2.5 pr-3">Timestamp</th>
              <th className="py-2.5 pr-3">Node ID</th>
              <th className="py-2.5 pr-3">Severity</th>
              <th className="py-2.5 pr-3">Classification &amp; Diagnostic Detail</th>
              <th className="py-2.5 pr-3">Source</th>
              <th className="py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {(data || []).map((a) => (
              <tr key={a.id} className={a.acknowledged ? "opacity-45" : "hover:bg-slate-900/50"}>
                <td className="py-2.5 pr-3 font-mono-tech text-slate-400 whitespace-nowrap">
                  {fmtDateTime(a.timestamp)}
                </td>
                <td className="py-2.5 pr-3 font-mono-tech font-semibold text-[#00E5FF]">
                  {a.machine_id}
                </td>
                <td className="py-2.5 pr-3">
                  {a.severity === "Info" ? (
                    <span className="inline-flex rounded-full border border-[#00E676]/40 bg-[#00E676]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#00E676]">
                      INFO
                    </span>
                  ) : (
                    <StatusBadge status={a.severity} />
                  )}
                </td>
                <td className="py-2.5 pr-3 text-slate-200">{a.message}</td>
                <td className="py-2.5 pr-3">
                  <SourceTag source={a.source} />
                </td>
                <td className="py-2.5 text-right">
                  {!a.acknowledged ? (
                    <button
                      onClick={async () => {
                        await api.ack(a.id);
                        refresh();
                      }}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono-tech text-[11px] text-slate-200 hover:border-[#00E5FF] cursor-pointer"
                    >
                      Acknowledge
                    </button>
                  ) : (
                    <span className="font-mono-tech text-[11px] text-slate-500">Acked</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data?.length === 0 && (
          <div className="py-10 text-center font-mono-tech text-xs text-slate-500">
            No alerts match the current filter.
          </div>
        )}
      </div>
    </div>
  );
}
