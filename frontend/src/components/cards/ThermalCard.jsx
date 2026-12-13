import { useEffect, useRef, useState } from "react";
import { Thermometer } from "lucide-react";

// Ironbow-inspired industrial thermal colormap (20°C -> 105°C)
function tempToRgb(temp, minT = 22, maxT = 100) {
  const t = Math.max(0, Math.min(1, (temp - minT) / (maxT - minT)));
  let r, g, b;
  if (t < 0.25) {
    const k = t / 0.25;
    r = Math.round(12 + k * 20);
    g = Math.round(24 + k * 95);
    b = Math.round(68 + k * 145);
  } else if (t < 0.5) {
    const k = (t - 0.25) / 0.25;
    r = Math.round(32 + k * 210);
    g = Math.round(119 + k * 105);
    b = Math.round(213 - k * 175);
  } else if (t < 0.78) {
    const k = (t - 0.5) / 0.28;
    r = Math.round(242 + k * 13);
    g = Math.round(224 - k * 140);
    b = Math.round(38 - k * 25);
  } else {
    const k = (t - 0.78) / 0.22;
    r = 255;
    g = Math.round(84 + k * 165);
    b = Math.round(13 + k * 210);
  }
  return [r, g, b];
}

export default function ThermalCard({ thermal, status }) {
  const canvasRef = useRef(null);
  const [hovered, setHovered] = useState(null);

  const matrix = thermal?.matrix || [];
  const maxTemp = thermal?.max_temp_c ?? 41.5;
  const avgTemp = thermal?.avg_temp_c ?? 36.8;
  const ambient = thermal?.ambient_c ?? 25.4;
  const deltaT = thermal?.delta_t_c ?? 16.1;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || matrix.length === 0) return;
    const ctx = canvas.getContext("2d");
    const rows = matrix.length;
    const cols = matrix[0]?.length || 32;
    const cellW = canvas.width / cols;
    const cellH = canvas.height / rows;

    const dynamicMax = Math.max(75, maxTemp + 6);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const val = matrix[r][c];
        const [red, grn, blu] = tempToRgb(val, Math.min(20, ambient - 2), dynamicMax);
        ctx.fillStyle = `rgb(${red}, ${grn}, ${blu})`;
        ctx.fillRect(c * cellW, r * cellH, Math.ceil(cellW), Math.ceil(cellH));
      }
    }

    // Subtle 24x32 pixel grid lines
    ctx.strokeStyle = "rgba(9, 13, 22, 0.22)";
    ctx.lineWidth = 0.6;
    for (let c = 1; c < cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cellW, 0);
      ctx.lineTo(c * cellW, canvas.height);
      ctx.stroke();
    }
    for (let r = 1; r < rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * cellH);
      ctx.lineTo(canvas.width, r * cellH);
      ctx.stroke();
    }

    // Motor region reticle markers (Coupling, Bearing, Stator)
    const markers = [
      { label: "COUPLING", c: 5.5, r: 12 },
      { label: "BEARING", c: 11.5, r: 11.5 },
      { label: "STATOR", c: 20.5, r: 12 },
    ];
    ctx.font = "600 10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    markers.forEach((m) => {
      const px = m.c * cellW;
      const py = m.r * cellH;
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1;
      ctx.strokeRect(px - 6, py - 6, 12, 12);
      ctx.fillStyle = "rgba(9,13,22,0.72)";
      ctx.fillRect(px - 28, py + 9, 56, 13);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(m.label, px, py + 19);
    });
  }, [matrix, maxTemp, ambient]);

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas || matrix.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const col = Math.min(31, Math.max(0, Math.floor((x / rect.width) * 32)));
    const row = Math.min(23, Math.max(0, Math.floor((y / rect.height) * 24)));
    setHovered({ row, col, temp: matrix[row]?.[col] });
  };

  const cardTone =
    maxTemp >= 80 ? "eng-card-critical" : maxTemp >= 62 ? "eng-card-warning" : status === "Critical" ? "eng-card-critical" : "";

  return (
    <section className={`eng-card ${cardTone} flex flex-col justify-between p-4`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Thermometer className="h-4 w-4 text-[#FFB300]" />
            <h2 className="text-sm font-bold tracking-wide text-white">
              Thermal Array Imaging <span className="text-xs font-normal text-slate-400">(MLX90640 24×32 IR)</span>
            </h2>
          </div>
          <p className="mt-0.5 font-mono-tech text-[11px] text-slate-400">
            768-Pixel Motor Bearing &amp; Stator Heatmap • Hover pixel to inspect
          </p>
        </div>

        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono-tech text-xs font-bold text-[#FFB300]">
          {hovered ? `PX(${hovered.row},${hovered.col}): ${hovered.temp?.toFixed(1)}°C` : `ΔT +${deltaT.toFixed(1)}°C`}
        </div>
      </div>

      {/* Interactive 24x32 Heatmap */}
      <div className="mt-3 relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
        <canvas
          ref={canvasRef}
          width={384}
          height={216}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHovered(null)}
          className="block h-48 w-full cursor-crosshair object-cover"
        />
        {/* Colorbar scale */}
        <div className="flex items-center justify-between border-t border-slate-800/90 bg-slate-950/90 px-3 py-1 font-mono-tech text-[10px] text-slate-400">
          <span>{Math.round(ambient - 2)}°C</span>
          <div
            className="mx-2 h-2 flex-1 rounded-full"
            style={{
              background: "linear-gradient(90deg, #0c1844 0%, #2077d5 25%, #f2e026 55%, #ff540d 82%, #fff5e6 100%)",
            }}
          />
          <span>{Math.round(Math.max(75, maxTemp + 6))}°C</span>
        </div>
      </div>

      {/* 4 Temperature Metrics */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-tech">
        <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 px-3 py-2">
          <div className="text-[10px] uppercase text-slate-400">Max Temp</div>
          <div className={`mt-0.5 text-base font-bold ${maxTemp >= 80 ? "text-[#FF1744]" : maxTemp >= 60 ? "text-[#FFB300]" : "text-[#00E676]"}`}>
            {maxTemp.toFixed(1)}°C
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 px-3 py-2">
          <div className="text-[10px] uppercase text-slate-400">Avg Temp</div>
          <div className="mt-0.5 text-base font-bold text-slate-100">{avgTemp.toFixed(1)}°C</div>
        </div>
        <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 px-3 py-2">
          <div className="text-[10px] uppercase text-slate-400">Ambient</div>
          <div className="mt-0.5 text-base font-bold text-[#00E5FF]">{ambient.toFixed(1)}°C</div>
        </div>
        <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 px-3 py-2">
          <div className="text-[10px] uppercase text-slate-400">Delta T</div>
          <div className={`mt-0.5 text-base font-bold ${deltaT >= 50 ? "text-[#FF1744]" : deltaT >= 32 ? "text-[#FFB300]" : "text-white"}`}>
            +{deltaT.toFixed(1)}°C
          </div>
        </div>
      </div>
    </section>
  );
}
