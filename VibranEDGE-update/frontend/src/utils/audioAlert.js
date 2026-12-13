// Web Audio API industrial buzzer for Warning & Critical Edge-AI alerts
let audioCtx = null;
let lastBeepAt = 0;

function getCtx() {
  if (!audioCtx && typeof window !== "undefined") {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playAlertBuzzer(severity = "Warning") {
  const now = Date.now();
  // Throttle buzzer to at most once every 3.5 seconds
  if (now - lastBeepAt < 3500) return;
  lastBeepAt = now;

  const ctx = getCtx();
  if (!ctx) return;

  const isCrit = severity === "Critical";
  const pulses = isCrit ? 3 : 1;
  const freq = isCrit ? 880 : 620;

  for (let i = 0; i < pulses; i++) {
    const start = ctx.currentTime + i * 0.18;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = isCrit ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(isCrit ? 0.08 : 0.05, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.14);
  }
}
