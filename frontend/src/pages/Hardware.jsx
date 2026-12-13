import { Cpu, Network, ShieldCheck } from "lucide-react";

export default function Hardware({ config }) {
  const hw = config?.counts?.hardware ?? 0;
  const edgeSim = config?.counts?.edge_sim ?? 0;

  const psExample = `Invoke-RestMethod -Method Post -Uri http://localhost:8000/api/readings \`
  -ContentType "application/json" \`
  -Body '{"machine_id":"VK26-IITI-AHM-0565","vibration_mm_s":1.85,"temperature_c":41.5,"ultrasonic_db":37.8}'`;

  return (
    <div className="space-y-4">
      <div className="eng-card p-5">
        <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
          <Cpu className="h-5 w-5 text-[#00E5FF]" />
          <div>
            <h2 className="text-base font-bold text-white">
              Edge Node Hardware &amp; Gateway Integration
            </h2>
            <p className="font-mono-tech text-xs text-slate-400">
              Node ID: {config?.node_id || "VK26-IITI-AHM-0565"} • Firmware {config?.firmware || "v1.4"} • LoRaWAN &amp; RS485 Modbus RTU
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 font-mono-tech">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <div className="text-[11px] uppercase text-slate-400">Edge Sim Samples (SQLite)</div>
            <div className="mt-1 text-2xl font-bold text-[#00E676]">{edgeSim}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <div className="text-[11px] uppercase text-slate-400">External Hardware Ingests</div>
            <div className="mt-1 text-2xl font-bold text-[#00E5FF]">{hw}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <div className="text-[11px] uppercase text-slate-400">API Key Auth</div>
            <div className="mt-1 text-sm font-bold text-slate-200">
              {config?.api_key_required ? "ENABLED (X-API-Key)" : "OPEN LOCAL GATEWAY"}
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-xs text-slate-300">
          <p>
            External microcontroller gateways (STM32 / ESP32-S3 / Raspberry Pi LoRaWAN concentrator) can push live
            readings directly to <code className="rounded bg-slate-950 px-1.5 py-0.5 text-[#00E5FF]">POST /api/readings</code>.
          </p>
          <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-[#070a11] p-3 font-mono-tech text-[11px] text-cyan-200">
            {psExample}
          </pre>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="eng-card p-5">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <Network className="h-4 w-4 text-[#00E676]" />
            <span>On-Device Sensor Stack</span>
          </div>
          <ul className="mt-3 space-y-2.5 text-xs text-slate-300 font-mono-tech">
            <li className="rounded-lg border border-slate-800/80 bg-slate-950/50 p-2.5">
              <strong className="text-[#00E5FF]">ADXL355 3-Axis Accelerometer</strong> — Ultra-low-noise MEMS SPI, 20-bit ADC, sampled up to 4 kHz for 10 Hz – 2.5 kHz FFT harmonic analysis.
            </li>
            <li className="rounded-lg border border-slate-800/80 bg-slate-950/50 p-2.5">
              <strong className="text-[#FFB300]">MLX90640 24×32 IR Array</strong> — 768-pixel I2C far-infrared thermal matrix monitoring motor bearing &amp; stator ΔT.
            </li>
            <li className="rounded-lg border border-slate-800/80 bg-slate-950/50 p-2.5">
              <strong className="text-[#00E676]">SPU0410LR5H-QB MEMS Mic</strong> — Ultrasonic acoustic sensing (15 kHz – 45 kHz) capturing bearing micro-clicks &amp; dry friction.
            </li>
          </ul>
        </div>

        <div className="eng-card p-5">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <ShieldCheck className="h-4 w-4 text-[#FFB300]" />
            <span>ISO-10816 Safety Envelope &amp; TinyML Fusion</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">{config?.detection_method}</p>
          <table className="mt-3 w-full border-collapse text-left font-mono-tech text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                <th className="py-2">Channel</th>
                <th className="py-2">Nominal</th>
                <th className="py-2 text-[#FFB300]">Warning</th>
                <th className="py-2 text-[#FF1744]">Critical</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {Object.values(config?.thresholds || {}).map((t) => (
                <tr key={t.label}>
                  <td className="py-2 text-slate-200">{t.label}</td>
                  <td className="py-2 text-[#00E676]">≤ {t.normal_max} {t.unit}</td>
                  <td className="py-2 text-[#FFB300]">{t.warning} {t.unit}</td>
                  <td className="py-2 text-[#FF1744]">{t.critical} {t.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
