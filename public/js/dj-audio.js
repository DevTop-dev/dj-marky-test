/* DJ MARKY intro soundtrack: an original afro-house groove (122 BPM, A minor) generated live with the Web Audio API.
   No recordings are used, so there is nothing to license. Everything is scheduled on the audio clock so the visuals can follow it exactly. */
(function () {
  'use strict';
  const BPM = 122, BEAT = 60 / BPM, STEP = BEAT / 4, BAR = BEAT * 4;
  const DROP_BAR = 5;                       // the drop lands on the first beat of bar 6 (after 5 bars of filtered build-up)
  const DROP = DROP_BAR * BAR;              // seconds after start
  const CHORDS = [                          // Am, F, C, G
    { bass: 55.0, pad: [220, 261.63, 329.63], pl: [440, 523.25, 659.25, 783.99] },
    { bass: 43.65, pad: [174.61, 220, 261.63], pl: [349.23, 440, 523.25, 698.46] },
    { bass: 65.41, pad: [261.63, 329.63, 392], pl: [523.25, 659.25, 783.99, 1046.5] },
    { bass: 49.0, pad: [196, 246.94, 293.66], pl: [392, 493.88, 587.33, 783.99] }
  ];
  const KICK = [0, 4, 8, 12], CLAP = [4, 12], OHAT = [2, 6, 10, 14], CONGA = { 3: 330, 7: 250, 10: 330, 11: 400, 15: 250 }, CLAVE = [0, 3, 6, 10, 12];
  const BASS = { 2: 1, 5: 1, 6: 1, 10: 1, 13: 1, 14: 2 }, PLUCK = { 0: 0, 3: 2, 6: 1, 8: 3, 11: 2, 14: 1 };

  function create(ctx, destination) {
    const mix = ctx.createGain(); mix.gain.value = 0.9;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 180; filter.Q.value = 1.1;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    const master = ctx.createGain(); master.gain.value = 0.8;
    mix.connect(filter); filter.connect(comp); comp.connect(master); master.connect(destination || ctx.destination);

    const duck = ctx.createGain(); duck.connect(mix);              // bass, pad and plucks sit behind the kick
    const drums = ctx.createGain(); drums.gain.value = 0.9; drums.connect(mix);
    const delay = ctx.createDelay(1); delay.delayTime.value = STEP * 3; const fb = ctx.createGain(); fb.gain.value = 0.34;
    const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2800; const wet = ctx.createGain(); wet.gain.value = 0.5;
    delay.connect(dlp); dlp.connect(fb); fb.connect(delay); dlp.connect(wet); wet.connect(duck);

    const nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); { const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const noise = (t, dur, type, freq, q, peak, decay, dest) => {
      const s = ctx.createBufferSource(); s.buffer = nbuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      s.connect(f); f.connect(g); g.connect(dest || drums); s.start(t, Math.random() * 0.5); s.stop(t + dur);
    };
    const tone = (t, type, f0, f1, sweep, peak, decay, dest) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + sweep);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g); g.connect(dest || drums); o.start(t); o.stop(t + decay + 0.05); return g;
    };

    const kick = (t, v) => { tone(t, 'sine', 165, 46, 0.11, v, 0.42); noise(t, 0.03, 'highpass', 2500, 0.7, v * 0.18, 0.02);
      duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(0.38, t); duck.gain.linearRampToValueAtTime(1, t + 0.21); };
    const clap = (t, v) => { for (let i = 0; i < 3; i++) noise(t + i * 0.011, 0.2, 'bandpass', 1700, 0.9, v * (i === 2 ? 1 : 0.55), i === 2 ? 0.16 : 0.03); };
    const hat = (t, v, open) => noise(t, 0.3, 'highpass', 7200, 0.7, v, open ? 0.17 : 0.045);
    const shaker = (t, v) => noise(t, 0.15, 'bandpass', 6200, 0.8, v, 0.07);
    const conga = (t, hz, v) => { tone(t, 'sine', hz * 1.55, hz, 0.045, v, 0.2); noise(t, 0.05, 'bandpass', 1500, 2, v * 0.4, 0.03); };
    const clave = (t, v) => { tone(t, 'sine', 1950, 1900, 0.01, v, 0.07); tone(t, 'sine', 1280, 1250, 0.01, v * 0.7, 0.09); };
    const bass = (t, hz, len) => {
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.012); g.gain.setTargetAtTime(0.0001, t + len, 0.05);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; g.connect(lp); lp.connect(duck);
      const a = ctx.createOscillator(); a.type = 'sine'; a.frequency.value = hz; const b = ctx.createOscillator(); b.type = 'triangle'; b.frequency.value = hz * 2;
      const bg = ctx.createGain(); bg.gain.value = 0.35; a.connect(g); b.connect(bg); bg.connect(g); a.start(t); b.start(t); a.stop(t + len + 0.4); b.stop(t + len + 0.4);
    };
    const pluck = (t, hz, v) => {
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      const a = ctx.createOscillator(); a.type = 'triangle'; a.frequency.value = hz; const b = ctx.createOscillator(); b.type = 'sine'; b.frequency.value = hz * 2.01;
      const bg = ctx.createGain(); bg.gain.setValueAtTime(0.4, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      a.connect(g); b.connect(bg); bg.connect(g); g.connect(duck); const send = ctx.createGain(); send.gain.value = 0.45; g.connect(send); send.connect(delay);
      a.start(t); b.start(t); a.stop(t + 0.5); b.stop(t + 0.5);
    };
    const pad = (t, notes, len) => {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.5); g.gain.setValueAtTime(0.05, t + len - 0.3); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.25);
      lp.connect(g); g.connect(duck);
      notes.forEach(n => [-7, 7].forEach(c => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = n; o.detune.value = c; o.connect(lp); o.start(t); o.stop(t + len + 0.3); }));
    };
    const riser = (t, len) => {
      const s = ctx.createBufferSource(); s.buffer = nbuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.Q.value = 3;
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(9000, t + len);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.32, t + len);
      s.connect(f); f.connect(g); g.connect(mix); s.start(t); s.stop(t + len + 0.05); return g;
    };
    const impact = t => { tone(t, 'sine', 90, 32, 0.7, 0.6, 1.4); noise(t, 1.6, 'highpass', 3000, 0.5, 0.26, 1.4, mix); };

    /** Schedule one 16th-note step. n counts steps from the start; t is the audio-clock time of that step. */
    function step(n, t, opts) {
      const bar = Math.floor(n / 16), s = n % 16, ch = CHORDS[bar % 4], pre = bar < DROP_BAR, last = bar === DROP_BAR - 1;
      if (s === 0) pad(t, ch.pad, BAR);
      if (last && s === 0) opts && (opts.riser = riser(t, DROP - t + 0.0));
      if (bar === DROP_BAR && s === 0) impact(t);
      if (last && s >= 12) return;                                    // the cut: only the riser is left for the last beat
      if (last && s >= 8) { clap(t, 0.25 + (s - 8) * 0.12); }         // snare-roll style build
      if (KICK.includes(s) && !(last && s >= 12)) kick(t, 0.95);
      if (OHAT.includes(s)) hat(t, 0.16, true);
      shaker(t, s % 2 ? 0.09 : 0.14);
      if (BASS[s]) bass(t, ch.bass * BASS[s], STEP * 1.5);
      if (s in PLUCK) pluck(t, ch.pl[(PLUCK[s] + (bar % 2)) % 4], 0.11);
      if (bar >= 2 && s in CONGA) conga(t, CONGA[s], 0.28);
      if (bar >= 2 && CLAVE.includes(s) && bar % 2) clave(t, 0.12);
      if (!last && CLAP.includes(s) && bar >= 4) clap(t, 0.45);
      if (!pre && CLAVE.includes(s) && bar % 2 === 0) clave(t, 0.1);
    }
    return { ctx, mix, filter, master, step, STEP, BAR, BEAT, DROP, nbuf };
  }
  window.DJAudio = { create, BPM, BEAT, STEP, BAR, DROP, DROP_BAR };
})();
