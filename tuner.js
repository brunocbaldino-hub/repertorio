// Afinador: detecção de altura (YIN) pelo microfone + tom de referência (Karplus-Strong)
(function () {
  const SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const IDX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  function parseNote(s) { // "Eb2" -> midi
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(s.trim());
    if (!m) return null;
    let n = IDX[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
    return (parseInt(m[3], 10) + 1) * 12 + n;
  }
  function midiName(midi, flats) {
    const r = Math.round(midi);
    const pc = ((r % 12) + 12) % 12;
    return { name: (flats ? FLAT : SHARP)[pc], octave: Math.floor(r / 12) - 1 };
  }
  function freqOf(midi, a4) { return a4 * Math.pow(2, (midi - 69) / 12); }
  function midiOf(freq, a4) { return 69 + 12 * Math.log2(freq / a4); }

  function yin(buf, sr) {
    const half = Math.floor(buf.length / 2);
    const tauMax = Math.min(half - 1, Math.floor(sr / 60));
    const tauMin = Math.max(2, Math.floor(sr / 1100));
    const d = new Float32Array(tauMax + 1);
    for (let tau = 1; tau <= tauMax; tau++) {
      let s = 0;
      for (let i = 0; i < half; i++) { const x = buf[i] - buf[i + tau]; s += x * x; }
      d[tau] = s;
    }
    d[0] = 1;
    let run = 0;
    for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; d[tau] = run ? d[tau] * tau / run : 1; }
    let tau = -1;
    for (let t = tauMin; t <= tauMax; t++) {
      if (d[t] < 0.12) { while (t + 1 <= tauMax && d[t + 1] < d[t]) t++; tau = t; break; }
    }
    if (tau < 0) {
      let best = tauMin;
      for (let t = tauMin; t <= tauMax; t++) if (d[t] < d[best]) best = t;
      if (d[best] > 0.25) return null;
      tau = best;
    }
    let bt = tau;
    if (tau > 1 && tau < tauMax) {
      const a = d[tau - 1], b = d[tau], c = d[tau + 1];
      const den = a + c - 2 * b;
      if (den) bt = tau + (a - c) / (2 * den);
    }
    return { freq: sr / bt, clarity: 1 - d[tau] };
  }

  let ctx = null, stream = null, analyser = null, raf = 0, buf = null, hist = [];

  async function ensureCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") await ctx.resume();
    return ctx;
  }

  async function start(onPitch) {
    await ensureCtx();
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    const src = ctx.createMediaStreamSource(stream);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    src.connect(analyser);
    buf = new Float32Array(analyser.fftSize);
    hist = [];
    const loop = () => {
      analyser.getFloatTimeDomainData(buf);
      let rms = 0;
      for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
      rms = Math.sqrt(rms / buf.length);
      let out = null;
      if (rms > 0.008) {
        const r = yin(buf, ctx.sampleRate);
        if (r && r.freq > 55 && r.freq < 1100) {
          hist.push(r.freq); if (hist.length > 5) hist.shift();
          const sorted = hist.slice().sort((a, b) => a - b);
          out = { freq: sorted[Math.floor(sorted.length / 2)], rms };
        }
      } else if (hist.length) hist.shift();
      onPitch(out);
      raf = requestAnimationFrame(loop);
    };
    loop();
  }

  function stop() {
    cancelAnimationFrame(raf); raf = 0;
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; analyser = null;
  }

  // corda dedilhada sintética para referência de ouvido
  async function pluck(freq) {
    await ensureCtx();
    const sr = ctx.sampleRate, dur = 2.6, len = Math.floor(sr * dur);
    const b = ctx.createBuffer(1, len, sr), data = b.getChannelData(0);
    const period = Math.round(sr / freq), ring = new Float32Array(period);
    for (let i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
    let idx = 0;
    const decay = freq < 150 ? 0.998 : 0.996;
    for (let i = 0; i < len; i++) {
      const next = (idx + 1) % period;
      const v = ring[idx];
      ring[idx] = decay * 0.5 * (ring[idx] + ring[next]);
      data[i] = v * 0.5;
      idx = next;
    }
    const s = ctx.createBufferSource(); s.buffer = b;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.9, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    s.connect(g).connect(ctx.destination); s.start();
  }

  window.Tuner = { start, stop, pluck, parseNote, midiName, freqOf, midiOf, yin, get running() { return !!stream; } };
})();
