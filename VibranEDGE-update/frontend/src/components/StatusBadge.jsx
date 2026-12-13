export default function StatusBadge({ status }) {
  const s = (status || "Healthy").toLowerCase();
  const styles =
    s === "critical"
      ? "bg-[#FF1744]/15 text-[#FF1744] border-[#FF1744]/40"
      : s === "warning"
      ? "bg-[#FFB300]/15 text-[#FFB300] border-[#FFB300]/40"
      : s === "standby"
      ? "bg-slate-700/40 text-slate-300 border-slate-600/50"
      : "bg-[#00E676]/15 text-[#00E676] border-[#00E676]/40";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${styles}`}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          s === "critical"
            ? "bg-[#FF1744] animate-ping"
            : s === "warning"
            ? "bg-[#FFB300]"
            : s === "standby"
            ? "bg-slate-400"
            : "bg-[#00E676]"
        }`}
      />
      {status}
    </span>
  );
}

export function SourceTag({ source }) {
  const isHw = source === "HARDWARE";
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
        isHw
          ? "bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/40"
          : "bg-amber-500/15 text-amber-300 border-amber-500/35"
      }`}
    >
      {source}
    </span>
  );
}
