'use strict';
/* ==========================================================================
   SEANS 47 — audio.js
   Bütün sesler Web Audio API ile çalışma anında üretilir; ses dosyası yoktur.
   Veri yolu:  müzik ─┐
                      ├─> ana ses ─> sıkıştırıcı ─> çözümleyici ─> çıkış
               efekt ─┘        (+ üretilmiş yankı)
   ========================================================================== */
(function (HK) {
  let ctx = null, master, musicBus, sfxBus, reverb, reverbSfx, reverbMusic, analyser, noiseBuf, brownBuf, distCurve;
  let amb = null, ambName = null, pendingAmb = null;
  let phone = null;
  const played = Object.create(null);
  const lastPlay = Object.create(null);

  const note = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function makeNoise(seconds, brown) {
    const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return b;
  }
  function makeImpulse(seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filter = (type, freq, q, to) => {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q === undefined ? 0.7 : q;
    if (to) f.connect(to);
    return f;
  };
  function env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }
  /** Zarflı osilatör: tek seferlik ses. */
  function tone(o) {
    const t = o.t === undefined ? ctx.currentTime : o.t;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + (o.a || 0.005) + o.d);
    if (o.detune) osc.detune.value = o.detune;
    env(g, t, o.v, o.a || 0.005, o.d);
    let head = g;
    if (o.lp) { const f = filter('lowpass', o.lp, o.q); g.connect(f); head = f; }
    head.connect(o.to || sfxBus);
    if (o.rev) { const s = gain(o.rev, o.to === musicBus ? reverbMusic : reverbSfx); head.connect(s); }
    osc.connect(g);
    osc.start(t);
    osc.stop(t + (o.a || 0.005) + o.d + 0.05);
    return osc;
  }
  /** Süzgeçten geçirilmiş gürültü patlaması. */
  function burst(o) {
    const t = o.t === undefined ? ctx.currentTime : o.t;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = o.brown ? brownBuf : noiseBuf;
    src.loop = true;
    const f = filter(o.type || 'lowpass', o.f, o.q);
    if (o.f1) { f.frequency.setValueAtTime(o.f, t); f.frequency.exponentialRampToValueAtTime(o.f1, t + (o.a || 0.002) + o.d); }
    env(g, t, o.v, o.a || 0.002, o.d);
    src.connect(f); f.connect(g);
    let head = g;
    if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); head = p; }
    head.connect(o.to || sfxBus);
    if (o.rev) { const s = gain(o.rev, reverbSfx); head.connect(s); }
    src.start(t, Math.random() * 1.5);
    src.stop(t + (o.a || 0.002) + o.d + 0.05);
  }

  /* ---- Ses efektleri ----------------------------------------------------
     Her biri (zaman, ses şiddeti, hedef) alır. */
  const FX = {
    shot(t, v, to) {
      burst({ t, to, f: 3800, f1: 300, v: 0.9 * v, d: 0.22, rev: 0.5 });
      tone({ t, to, type: 'triangle', f: 190, f1: 40, v: 0.8 * v, d: 0.18 });
      burst({ t, to, type: 'highpass', f: 4000, v: 0.3 * v, d: 0.05 });
    },
    shotgun(t, v, to) {
      burst({ t, to, f: 2600, f1: 140, v: 1.1 * v, d: 0.45, rev: 0.7 });
      tone({ t, to, type: 'triangle', f: 130, f1: 28, v: 1 * v, d: 0.35 });
      burst({ t: t + 0.42, to, type: 'bandpass', f: 1500, q: 3, v: 0.25 * v, d: 0.06 });
      burst({ t: t + 0.56, to, type: 'bandpass', f: 1100, q: 3, v: 0.3 * v, d: 0.07 });
    },
    swing(t, v, to) { burst({ t, to, type: 'bandpass', f: 400, f1: 1600, q: 1.4, v: 0.3 * v, a: 0.05, d: 0.14 }); },
    hit(t, v, to) {
      burst({ t, to, f: 900, f1: 120, v: 0.7 * v, d: 0.14 });
      tone({ t, to, f: 120, f1: 45, v: 0.6 * v, d: 0.14 });
    },
    clank(t, v, to) { for (const f of [620, 937, 1481]) tone({ t, to, type: 'square', f, v: 0.07 * v, d: 0.16, lp: 3000, rev: 0.4 }); },
    thud(t, v, to) { tone({ t, to, f: 90, f1: 38, v: 0.7 * v, d: 0.22, rev: 0.4 }); burst({ t, to, f: 300, v: 0.35 * v, d: 0.12 }); },
    hurt(t, v, to) {
      tone({ t, to, type: 'sawtooth', f: 180, f1: 80, v: 0.35 * v, d: 0.28, lp: 700 });
      burst({ t, to, f: 1400, f1: 200, v: 0.4 * v, d: 0.2 });
    },
    reload(t, v, to) {
      for (const [dt, f] of [[0, 2200], [0.28, 1300], [0.72, 2600], [0.82, 1800]]) burst({ t: t + dt, to, type: 'bandpass', f, q: 6, v: 0.5 * v, d: 0.05 });
    },
    empty(t, v, to) { burst({ t, to, type: 'bandpass', f: 2600, q: 8, v: 0.4 * v, d: 0.03 }); },
    pickup(t, v, to) { tone({ t, to, type: 'triangle', f: 520, v: 0.18 * v, d: 0.09 }); tone({ t: t + 0.07, to, type: 'triangle', f: 780, v: 0.18 * v, d: 0.14, rev: 0.3 }); },
    heal(t, v, to) { for (let i = 0; i < 3; i++) tone({ t: t + i * 0.09, to, f: 330 + i * 110, v: 0.14 * v, d: 0.35, rev: 0.5 }); },
    door(t, v, to) {
      const osc = tone({ t, to, type: 'sawtooth', f: 74, f1: 118, v: 0.16 * v, a: 0.08, d: 0.55, lp: 620, q: 8, rev: 0.5 });
      osc.frequency.setValueCurveAtTime(new Float32Array([74, 96, 81, 120, 103, 66]), t + 0.1, 0.45);
      FX.thud(t + 0.6, 0.5 * v, to);
    },
    doorShut(t, v, to) { FX.thud(t, v, to); burst({ t: t + 0.04, to, type: 'bandpass', f: 900, q: 4, v: 0.3 * v, d: 0.08, rev: 0.6 }); },
    locked(t, v, to) { for (const dt of [0, 0.12]) { burst({ t: t + dt, to, type: 'bandpass', f: 700, q: 5, v: 0.6 * v, d: 0.06 }); tone({ t: t + dt, to, type: 'square', f: 140, v: 0.12 * v, d: 0.05, lp: 900 }); } },
    unlock(t, v, to) { burst({ t, to, type: 'bandpass', f: 2400, q: 6, v: 0.5 * v, d: 0.04 }); burst({ t: t + 0.14, to, type: 'bandpass', f: 1200, q: 6, v: 0.6 * v, d: 0.07, rev: 0.4 }); },
    step(t, v, to, o) {
      const s = (o && o.surface) || 'wood';
      const set = { wood: [520, 'lowpass', 0.2], stone: [1100, 'bandpass', 0.14], wet: [2600, 'bandpass', 0.11], metal: [1900, 'bandpass', 0.16], soft: [350, 'lowpass', 0.18] }[s] || [700, 'lowpass', 0.16];
      burst({ t, to, type: set[1], f: set[0] * HK.rand(0.85, 1.15), q: 1.2, v: set[2] * v, d: 0.07, pan: o && o.pan, rev: s === 'metal' ? 0.35 : 0.12 });
      if (s === 'metal') tone({ t, to, type: 'triangle', f: HK.rand(240, 320), v: 0.03 * v, d: 0.12, rev: 0.5 });
    },
    key(t, v, to) { tone({ t, to, type: 'square', f: 880, v: 0.07 * v, d: 0.06, lp: 2500 }); },
    ok(t, v, to) { tone({ t, to, type: 'square', f: 660, v: 0.09 * v, d: 0.09, lp: 2200 }); tone({ t: t + 0.1, to, type: 'square', f: 990, v: 0.09 * v, d: 0.18, lp: 2400, rev: 0.3 }); },
    deny(t, v, to) { tone({ t, to, type: 'sawtooth', f: 110, v: 0.2 * v, d: 0.28, lp: 700 }); tone({ t, to, type: 'sawtooth', f: 116, v: 0.2 * v, d: 0.28, lp: 700 }); },
    switch(t, v, to) { burst({ t, to, type: 'bandpass', f: 1700, q: 5, v: 0.6 * v, d: 0.04 }); tone({ t, to, f: 160, v: 0.2 * v, d: 0.07 }); },
    power(t, v, to) {
      tone({ t, to, type: 'sawtooth', f: 38, f1: 110, v: 0.25 * v, a: 0.9, d: 0.8, lp: 500, rev: 0.4 });
      burst({ t, to, type: 'bandpass', f: 3000, q: 2, v: 0.3 * v, d: 0.18 }); FX.thud(t, v, to);
    },
    spark(t, v, to) { for (let i = 0; i < 5; i++) burst({ t: t + i * HK.rand(0.02, 0.06), to, type: 'highpass', f: 3500, v: 0.18 * v, d: 0.025 }); },
    paper(t, v, to) { burst({ t, to, type: 'highpass', f: 2500, v: 0.14 * v, a: 0.03, d: 0.16 }); burst({ t: t + 0.12, to, type: 'highpass', f: 3200, v: 0.1 * v, a: 0.02, d: 0.1 }); },
    tape(t, v, to) { burst({ t, to, type: 'bandpass', f: 1400, q: 4, v: 0.7 * v, d: 0.04 }); tone({ t: t + 0.03, to, f: 130, v: 0.3 * v, d: 0.08 }); burst({ t: t + 0.1, to, type: 'highpass', f: 3000, v: 0.07 * v, a: 0.1, d: 0.9 }); },
    static(t, v, to) { burst({ t, to, type: 'bandpass', f: 1800, f1: 2600, q: 0.8, v: 0.3 * v, a: 0.05, d: 0.55 }); tone({ t, to, f: 1200, f1: 300, v: 0.05 * v, d: 0.5 }); },
    glitch(t, v, to) {
      for (let i = 0; i < 7; i++) tone({ t: t + i * 0.035, to, type: 'square', f: HK.rand(80, 2400), v: 0.07 * v, d: 0.03, lp: 3500 });
      burst({ t, to, type: 'bandpass', f: HK.rand(600, 3000), q: 2, v: 0.3 * v, d: 0.25 });
    },
    growl(t, v, to) {
      const f = HK.rand(52, 78);
      tone({ t, to, type: 'sawtooth', f, f1: f * 0.7, v: 0.3 * v, a: 0.12, d: 0.55, lp: 420, q: 6, rev: 0.4 });
      tone({ t, to, type: 'sawtooth', f: f * 1.51, f1: f, v: 0.15 * v, a: 0.1, d: 0.5, lp: 600 });
      burst({ t, to, type: 'bandpass', f: 380, q: 3, v: 0.2 * v, a: 0.15, d: 0.45 });
    },
    screech(t, v, to) {
      tone({ t, to, type: 'sawtooth', f: 620, f1: 1500, v: 0.2 * v, a: 0.02, d: 0.34, lp: 3200, q: 5, rev: 0.6 });
      tone({ t, to, type: 'square', f: 655, f1: 1390, v: 0.1 * v, a: 0.02, d: 0.34, lp: 2800 });
      burst({ t, to, type: 'bandpass', f: 2200, q: 2, v: 0.3 * v, d: 0.3 });
    },
    whisper(t, v, to) {
      for (let i = 0; i < 5; i++) burst({ t: t + i * HK.rand(0.11, 0.17), to, type: 'bandpass', f: HK.rand(900, 3200), q: 7, v: 0.45 * v, a: 0.04, d: 0.1, pan: HK.rand(-0.7, 0.7), rev: 0.7 });
    },
    vanish(t, v, to) { burst({ t, to, type: 'bandpass', f: 300, f1: 4200, q: 3, v: 0.35 * v, a: 0.3, d: 0.1, rev: 0.8 }); tone({ t, to, f: 900, f1: 120, v: 0.09 * v, d: 0.45, rev: 0.7 }); },
    die(t, v, to) {
      burst({ t, to, type: 'bandpass', f: 2400, f1: 200, q: 1.5, v: 0.45 * v, d: 0.7, rev: 0.8 });
      tone({ t, to, type: 'sawtooth', f: 210, f1: 46, v: 0.18 * v, d: 0.8, lp: 900, rev: 0.6 });
      tone({ t: t + 0.3, to, f: note(76), v: 0.07 * v, d: 1.4, rev: 1 });
    },
    sting(t, v, to) {
      for (const n of [50, 51, 56, 62]) tone({ t, to: to || sfxBus, type: 'sawtooth', f: note(n), v: 0.09 * v, a: 0.02, d: 1.3, lp: 1900, rev: 0.8 });
      burst({ t, to, f: 800, f1: 80, v: 0.5 * v, d: 0.6 });
    },
    heart(t, v, to) { tone({ t, to, f: 62, f1: 40, v: 0.7 * v, d: 0.14 }); tone({ t: t + 0.2, to, f: 54, f1: 36, v: 0.45 * v, d: 0.16 }); },
    thunder(t, v, to) {
      burst({ t, to, brown: true, f: 900, f1: 60, v: 1.1 * v, a: 0.08, d: 3.2, rev: 0.8 });
      burst({ t: t + 0.05, to, f: 2400, f1: 200, v: 0.3 * v, d: 0.5 });
    },
    horn(t, v, to) { for (const f of [392, 494]) tone({ t, to, type: 'sawtooth', f, v: 0.16 * v, a: 0.04, d: 1.1, lp: 1500, rev: 0.7 }); },
    brake(t, v, to) {
      burst({ t, to, type: 'bandpass', f: 2900, f1: 1800, q: 14, v: 0.55 * v, a: 0.05, d: 0.9 });
      FX.thud(t + 0.95, 1.3 * v, to); burst({ t: t + 0.95, to, type: 'highpass', f: 2000, v: 0.4 * v, d: 0.5, rev: 0.7 });
    },
    knock(t, v, to) { for (let i = 0; i < 3; i++) FX.thud(t + i * 0.38, 0.6 * v, to); },
    ui(t, v, to) { burst({ t, to, type: 'bandpass', f: 1300, q: 6, v: 0.25 * v, d: 0.03 }); },
    uiOk(t, v, to) { tone({ t, to, type: 'square', f: 220, f1: 140, v: 0.09 * v, d: 0.09, lp: 1200 }); burst({ t, to, type: 'bandpass', f: 900, q: 4, v: 0.3 * v, d: 0.05 }); },
    drip(t, v, to) { tone({ t, to, f: HK.rand(900, 1500), f1: HK.rand(2000, 2600), v: 0.06 * v, d: 0.06, rev: 1 }); },
    farStep(t, v, to) {
      const pan = HK.rand(-0.9, 0.9);
      for (let i = 0; i < HK.randi(3, 6); i++) burst({ t: t + i * 0.52, to, f: 260, v: 0.2 * v * (1 - i * 0.1), d: 0.09, pan, rev: 0.9 });
    },
    tick(t, v, to) { for (let i = 0; i < 4; i++) burst({ t: t + i * 0.5, to, type: 'bandpass', f: i % 2 ? 2100 : 2700, q: 14, v: 0.16 * v, d: 0.025, rev: 0.3 }); },
    sign(t, v, to) { for (let i = 0; i < 3; i++) tone({ t: t + i * 0.55, to, type: 'triangle', f: HK.rand(300, 340), f1: 270, v: 0.06 * v, a: 0.06, d: 0.3, lp: 1400, rev: 0.8 }); },
    siren(t, v, to) { for (let i = 0; i < 3; i++) tone({ t: t + i * 1.1, to, type: 'sine', f: 520, f1: 690, v: 0.035 * v, a: 0.5, d: 0.6, lp: 900, rev: 1 }); },
    monitor(t, v, to) { for (let i = 0; i < 3; i++) tone({ t: t + i * 0.9, to, f: 988, v: 0.05 * v, a: 0.01, d: 0.12, rev: 0.7 }); },
    machine(t, v, to) { for (let i = 0; i < 4; i++) { tone({ t: t + i * 0.62, to, f: 70, f1: 40, v: 0.3 * v, d: 0.2, rev: 0.7 }); burst({ t: t + i * 0.62 + 0.3, to, type: 'bandpass', f: 1500, q: 3, v: 0.08 * v, d: 0.12, rev: 0.7 }); } },
    creak(t, v, to) { tone({ t, to, type: 'sawtooth', f: HK.rand(60, 90), f1: HK.rand(100, 150), v: 0.07 * v, a: 0.3, d: 0.6, lp: 500, q: 10, rev: 0.9 }); },
  };

  /* ---- Ninni: Ela'nın müzik kutusu (özgün ezgi) ------------------------- */
  const LULLABY = [[76, 1], [81, 1], [79, 1], [76, 2], [72, 1], [74, 1], [76, 1], [74, 1], [71, 3], [72, 1], [76, 1], [74, 1], [72, 2], [69, 1], [71, 1], [72, 1], [68, 1], [69, 3]];

  /* ---- Ortam ------------------------------------------------------------ */
  const PROFILES = {
    menu: { root: 38, drone: 0.11, rain: 0.11, wind: 0.04, scale: [0, 3, 7, 8, 12, 14], music: 0.9, events: { farStep: 0.03, creak: 0.03 }, thunder: 0.012 },
    apartment: { root: 40, drone: 0.08, rain: 0.035, rainMuffle: 800, wind: 0, scale: [0, 3, 5, 7, 10, 12], music: 0.55, events: { farStep: 0.045, creak: 0.09, drip: 0.05, tick: 0.12 }, thunder: 0.015, prog: [[0, 7, 15], [-4, 3, 12], [-2, 5, 12], [-5, 2, 10]] },
    streets: { root: 36, drone: 0.09, rain: 0.2, wind: 0.09, scale: [0, 2, 3, 7, 8, 12], music: 0.65, events: { farStep: 0.05, drip: 0.08, static: 0.012, sign: 0.05, siren: 0.012 }, thunder: 0.03, prog: [[0, 7, 14], [-5, 2, 10], [-7, 0, 8], [-2, 5, 12]] },
    hospital: { root: 41, drone: 0.1, rain: 0.02, rainMuffle: 500, wind: 0, hum: 0.02, scale: [0, 1, 5, 7, 8, 12], music: 0.6, events: { drip: 0.16, creak: 0.07, farStep: 0.05, whisper: 0.015, monitor: 0.07 }, prog: [[0, 6, 13], [1, 8, 12], [-4, 1, 8], [0, 5, 11]] },
    facility: { root: 33, drone: 0.14, rain: 0, wind: 0.02, hum: 0.05, scale: [0, 1, 6, 7, 11, 13], music: 0.7, events: { static: 0.035, spark: 0.04, whisper: 0.03, creak: 0.04, machine: 0.08 }, prog: [[0, 1, 7], [-1, 6, 13], [-6, 0, 7], [-5, 2, 8]] },
    signal: { root: 31, drone: 0.16, rain: 0, wind: 0.07, hum: 0.025, scale: [0, 3, 7, 10, 14, 15], music: 1, events: { whisper: 0.07, static: 0.03 }, lullaby: 0.02 },
    silence: { root: 33, drone: 0.02, rain: 0, wind: 0.02, scale: [0, 7, 12], music: 0.2, events: {} },
    ending: { root: 45, drone: 0.05, rain: 0, wind: 0.02, scale: [0, 3, 7, 10, 12, 15], music: 1, events: {} },
  };

  function loopNoise(buf, type, freq, q, level, out) {
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const f = filter(type, freq, q), g = gain(level, out);
    src.connect(f); f.connect(g);
    src.start(0, Math.random());
    return { src, g, f };
  }
  function lfo(freq, amount, target) {
    const o = ctx.createOscillator(), g = gain(amount);
    o.frequency.value = freq; o.connect(g); g.connect(target); o.start();
    return o;
  }

  function buildAmbience(name) {
    const p = PROFILES[name];
    const sfx = gain(0, sfxBus), mus = gain(0, musicBus);
    const nodes = [];
    // endüstriyel uğultu (efekt veri yolu)
    const lp = filter('lowpass', 190, 4, gain(1, sfx));
    for (const [mult, det, v, type] of [[1, -6, 1, 'sawtooth'], [1, 7, 0.8, 'sawtooth'], [1.5, 0, 0.35, 'triangle'], [0.5, 0, 0.9, 'sine']]) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = note(p.root) * mult; o.detune.value = det;
      const g = gain(p.drone * v, lp); o.connect(g); o.start(); nodes.push(o);
    }
    nodes.push(lfo(0.07, 90, lp.frequency));
    if (p.rain) {
      const a = loopNoise(noiseBuf, 'highpass', 900, 0.5, 1, filter('lowpass', p.rainMuffle || 6500, 0.3, sfx));
      a.g.gain.value = p.rain; nodes.push(a.src);
      const b = loopNoise(brownBuf, 'lowpass', 1200, 0.5, p.rain * 0.9, sfx); nodes.push(b.src);
    }
    if (p.wind) {
      const w = loopNoise(noiseBuf, 'bandpass', 420, 2.2, p.wind, sfx);
      nodes.push(w.src, lfo(0.11, 190, w.f.frequency), lfo(0.17, p.wind * 0.6, w.g.gain));
    }
    if (p.hum) {
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 100;
      const g = gain(p.hum, filter('lowpass', 420, 1, sfx)); o.connect(g); o.start(); nodes.push(o);
    }
    const t = ctx.currentTime;
    sfx.gain.linearRampToValueAtTime(1, t + 2.5);
    mus.gain.linearRampToValueAtTime(1, t + 3);
    return { name, p, sfx, mus, nodes, nextChord: t + 1.5, nextNote: t + 3, chordIndex: 0, nextPulse: 0, nextEvent: t + 1 };
  }
  function killAmbience(a) {
    const t = ctx.currentTime;
    for (const g of [a.sfx, a.mus]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 1.6); }
    setTimeout(() => { a.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* zaten durmuş */ } }); a.sfx.disconnect(); a.mus.disconnect(); }, 1900);
  }

  /* ---- Üretimsel müzik -------------------------------------------------- */
  const PROG = [[0, 7, 15], [-4, 3, 12], [-2, 5, 12], [-5, 2, 10]];
  function pad(t, root, ivs, level, dur, out) {
    for (const iv of ivs) for (const det of [-7, 8]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), f = filter('lowpass', 520, 1.5);
      o.type = 'sawtooth'; o.frequency.value = note(root + iv + 12); o.detune.value = det;
      f.frequency.setValueAtTime(240, t); f.frequency.linearRampToValueAtTime(760, t + dur * 0.5); f.frequency.linearRampToValueAtTime(260, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + dur * 0.4); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(f); f.connect(g); g.connect(out); g.connect(reverbMusic);
      o.start(t); o.stop(t + dur + 0.1);
    }
  }
  function bell(t, midi, v, out) {
    tone({ t, to: out, f: note(midi), v, a: 0.004, d: 2.2, rev: 0.9 });
    tone({ t, to: out, f: note(midi) * 2.76, v: v * 0.22, a: 0.002, d: 0.5 });
    tone({ t, to: out, f: note(midi) * 2, v: v * 0.3, a: 0.004, d: 1.1 });
  }

  const A = (HK.Audio = {
    tension: 0,
    ready: false,
    init() {
      // iPhone: sessiz anahtarı açıkken de duyulsun; 'interrupted' durumundan da dön
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* desteklenmiyor */ }
      if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      analyser = ctx.createAnalyser(); analyser.fftSize = 2048; analyser.connect(ctx.destination);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 6;
      comp.connect(analyser);
      master = gain(0.8, comp);
      musicBus = gain(0.7, master);
      sfxBus = gain(0.8, master);
      reverb = ctx.createConvolver();
      reverb.buffer = makeImpulse(2.6, 2.8);
      // yankı gönderimleri kendi veri yollarına döner: kaydırıcılar yankıyı da kısar
      reverbSfx = gain(1); reverbMusic = gain(1);
      const conv2 = ctx.createConvolver(); conv2.buffer = reverb.buffer;
      reverbSfx.connect(reverb); reverb.connect(gain(0.5, sfxBus));
      reverbMusic.connect(conv2); conv2.connect(gain(0.55, musicBus));
      noiseBuf = makeNoise(2, false);
      brownBuf = makeNoise(3, true);
      distCurve = new Float32Array(256);
      for (let i = 0; i < 256; i++) { const x = i / 128 - 1; distCurve[i] = Math.tanh(x * 3); }
      A.ready = true;
      A.applyVolumes();
      if (ctx.state === 'suspended') ctx.resume();
      if (pendingAmb) { const n = pendingAmb; pendingAmb = null; A.ambience(n); }
    },
    applyVolumes() {
      if (!ctx) return;
      const s = HK.Settings.data;
      master.gain.value = s.master * s.master * 1.1;
      musicBus.gain.value = s.music * s.music * 1.1;
      sfxBus.gain.value = s.sfx * s.sfx * 1.2;
    },
    play(name, v = 1, opts) {
      played[name] = (played[name] || 0) + 1;
      if (!ctx || ctx.state !== 'running' || v <= 0.01) return;
      const now = ctx.currentTime;
      if (lastPlay[name] !== undefined && now - lastPlay[name] < 0.03) return;
      lastPlay[name] = now;
      let to = sfxBus;
      if (opts && opts.pan) { to = ctx.createStereoPanner(); to.pan.value = HK.clamp(opts.pan, -1, 1); to.connect(sfxBus); }
      FX[name] && FX[name](now + 0.005, v, to, opts);
    },
    /** Dünyadaki bir noktadan gelen ses: uzaklığa göre kısılır, sağ/sola yayılır. */
    at(name, x, y, v = 1, opts) {
      const p = HK.G && HK.G.player;
      if (!p) return A.play(name, v, opts);
      const d = HK.dist(x, y, p.x, p.y);
      const k = HK.clamp(1 - d / 340, 0, 1);
      if (k <= 0) return;
      A.play(name, v * k, Object.assign({ pan: (x - p.x) / 220 }, opts));
    },
    ambience(name) {
      if (!ctx) { pendingAmb = name; ambName = name; return; }
      if (amb && amb.name === name) return;
      if (amb) killAmbience(amb);
      amb = buildAmbience(name);
      ambName = name;
    },
    get current() { return ambName; },
    /** Telefon zili: stopPhone çağrılana kadar çalar. */
    ringPhone(x, y) { phone = { x, y, next: 0 }; },
    stopPhone() { phone = null; },
    /** Konuşma mırıltısı: yazı belirirken çalan sentetik ses. */
    voice(kind) {
      played.voice = (played.voice || 0) + 1;
      if (!ctx || ctx.state !== 'running') return;
      const V = { self: [96, 0.16, 1700], radio: [132, 0.13, 2400], phone: [150, 0.12, 2100], deniz: [214, 0.12, 2600], ela: [330, 0.1, 3200], echo: [78, 0.14, 900], narrator: [0, 0, 0] }[kind];
      if (!V || !V[0]) return;
      const t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(V[0] * HK.rand(0.86, 1.18), t);
      o.frequency.linearRampToValueAtTime(V[0] * HK.rand(0.8, 1.1), t + 0.09);
      const f1 = filter('bandpass', HK.pick([320, 500, 700, 800]), 6), f2 = filter('bandpass', HK.pick([1100, 1500, 1900]), 8);
      o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g);
      env(g, t, V[1] * 1.6, 0.012, 0.085);
      let head = g;
      if (kind === 'radio' || kind === 'phone') {
        const ws = ctx.createWaveShaper(); ws.curve = distCurve;
        const band = filter('bandpass', V[2], 0.9);
        g.connect(ws); ws.connect(band); head = gain(0.55); band.connect(head);
        burst({ t, type: 'bandpass', f: V[2], q: 1, v: 0.035, d: 0.08 });
      }
      head.connect(sfxBus);
      if (kind === 'deniz' || kind === 'ela' || kind === 'echo') head.connect(gain(0.6, reverbSfx));
      o.start(t); o.stop(t + 0.14);
    },
    lullaby(v = 0.2, tempo = 0.36) {
      played.lullaby = (played.lullaby || 0) + 1;
      if (!ctx || ctx.state !== 'running') return 9;
      let t = ctx.currentTime + 0.1;
      for (const [m, len] of LULLABY) { bell(t, m, v, musicBus); t += len * tempo; }
      return t - ctx.currentTime;
    },
    update(dt) {
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (phone && now >= phone.next) {
        phone.next = now + 2.6;
        const p = HK.G && HK.G.player;
        const k = p ? HK.clamp(1 - HK.dist(phone.x, phone.y, p.x, p.y) / 420, 0.08, 1) : 1;
        for (let i = 0; i < 2; i++) for (let j = 0; j < 14; j++) {
          tone({ t: now + i * 0.6 + j * 0.028, type: 'square', f: j % 2 ? 1180 : 940, v: 0.055 * k, d: 0.026, lp: 3200, rev: 0.5 });
        }
      }
      if (!amb) return;
      const p = amb.p;
      if (now >= amb.nextChord) {
        const prog = p.prog || PROG;
        const ch = prog[amb.chordIndex++ % prog.length];
        const dur = HK.rand(8, 11);
        // her dizinin ardından bir süre yalnızca ortam kalır (sessizlik de bir ses)
        const rest = amb.chordIndex % (prog.length * 2) === 0 && ambName !== 'menu' && ambName !== 'ending';
        if (p.music > 0.15 && !rest) pad(now + 0.05, p.root, ch, 0.021 * p.music, dur, amb.mus);
        amb.nextChord = now + dur * (rest ? 2 : 0.82);
        if (rest) amb.nextNote = now + dur;
      }
      if (now >= amb.nextNote) {
        const n = p.root + 36 + HK.pick(p.scale);
        bell(now + 0.02, n, 0.055 * p.music, amb.mus);
        if (Math.random() < 0.35) bell(now + 0.55, p.root + 36 + HK.pick(p.scale), 0.035 * p.music, amb.mus);
        amb.nextNote = now + HK.rand(3, 8);
      }
      if (A.tension > 0.05 && now >= amb.nextPulse) {
        tone({ t: now, to: amb.mus, f: note(p.root) * 1.5, f1: note(p.root), v: 0.3 * A.tension, d: 0.22 });
        tone({ t: now, to: amb.mus, type: 'sawtooth', f: note(p.root + 25), v: 0.05 * A.tension, d: 0.14, lp: 900 });
        burst({ t: now + 0.2, to: amb.mus, type: 'highpass', f: 5000, v: 0.07 * A.tension, d: 0.05 });
        amb.nextPulse = now + 0.55 - A.tension * 0.17;
      }
      if (now >= amb.nextEvent) {
        amb.nextEvent = now + 1;
        for (const k in p.events) if (Math.random() < p.events[k]) { A.play(k, HK.rand(0.25, 0.6)); break; }
        if (p.thunder && Math.random() < p.thunder) { HK.FX && HK.FX.lightning(); A.play('thunder', HK.rand(0.3, 0.7)); }
        if (p.lullaby && Math.random() < p.lullaby) A.lullaby(0.04, 0.5);
      }
    },
    /** Test ve tanılama: çıkış sinyalinin anlık RMS düzeyi. */
    level() {
      if (!analyser) return 0;
      const d = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(d);
      let s = 0;
      for (let i = 0; i < d.length; i++) s += d[i] * d[i];
      return Math.sqrt(s / d.length);
    },
    get state() { return ctx ? ctx.state : 'none'; },
    played,
  });
})(window.HK);
