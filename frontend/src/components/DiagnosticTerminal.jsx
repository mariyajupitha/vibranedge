import { useEffect, useRef, useState } from "react";
import { Terminal, Pause, Play, Trash2 } from "lucide-react";

export default function DiagnosticTerminal({ logs, onClear }) {
  const [paused, setPaused] = useState(false);
  const [channelFilter, setChannelFilter] = useState("ALL");
  const bottomRef = useRef(null);

  const visibleLogs = logs.filter(
    (item) => channelFilter === "ALL" || item.channel === channelFilter
  );

  useEffect(() => {
    if (!paused && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [visibleLogs.length, paused]);

  const channelStyle = (ch, level) => {
    if (level === "CRIT" || ch === "ALERT") return "text-[#FF1744]";
    if (level === "WARN") return "text-[#FFB300]";
    if (ch === "EDGE") return "text-[#00E5FF]";
    if (ch === "IR") return "text-amber-300";
    if (ch === "TINYML") return "text-[#00E676]";
    return "text-slate-300";
  };

  return (
    <section className="eng-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/70 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-[#00E676]" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-white">
            Live Diagnostic Log &amp; Edge Telemetry Stream
          </h2>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[10px] text-slate-400">
            {visibleLogs.length} events
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-0.5 font-mono-tech text-[10px]">
            {["ALL", "EDGE", "IR", "TINYML", "ALERT"].map((ch) => (
              <button
                key={ch}
                onClick={() => setChannelFilter(ch)}
                className={`rounded px-2 py-0.5 transition cursor-pointer ${
                  channelFilter === ch
                    ? "bg-[#00E5FF]/20 text-[#00E5FF] font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {ch}
              </button>
            ))}
          </div>

          <button
            onClick={() => setPaused((p) => !p)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono-tech text-[11px] text-slate-300 hover:border-slate-500 cursor-pointer"
          >
            {paused ? <Play className="h-3 w-3 text-[#00E676]" /> : <Pause className="h-3 w-3 text-[#FFB300]" />}
            <span>{paused ? "Resume" : "Pause"}</span>
          </button>

          <button
            onClick={onClear}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono-tech text-[11px] text-slate-400 hover:text-[#FF1744] cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <div className="h-52 overflow-y-auto bg-[#070a11] p-3 font-mono-tech text-xs leading-relaxed">
        {visibleLogs.length === 0 ? (
          <div className="text-slate-500">[--:--:--] [EDGE] Waiting for telemetry stream...</div>
        ) : (
          visibleLogs.map((entry, idx) => (
            <div key={`${entry.timestamp}-${idx}`} className="flex items-start gap-2 py-0.5 hover:bg-slate-900/40">
              <span className="shrink-0 text-slate-500">[{entry.timestamp}]</span>
              <span className={`shrink-0 font-bold ${channelStyle(entry.channel, entry.level)}`}>
                [{entry.channel}]
              </span>
              <span className={entry.level === "CRIT" ? "text-rose-200" : entry.level === "WARN" ? "text-amber-200" : "text-slate-300"}>
                {entry.message}
              </span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </section>
  );
}
