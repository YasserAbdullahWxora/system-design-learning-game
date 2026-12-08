/* Synthesized sound effects (WebAudio, no asset files). */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  let ctx = null;
  let master = null;
  let muted = false;
  try { muted = localStorage.getItem('sd:muted') === '1'; } catch (e) {}

  function ensure() {
    if (muted) return false;
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function tone(freq, dur, opt) {
    if (!ensure()) return;
    opt = opt || {};
    const t0 = ctx.currentTime + (opt.delay || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = opt.type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t0 + dur);
    const v = opt.vol == null ? 0.18 : opt.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function noise(dur, opt) {
    if (!ensure()) return;
    opt = opt || {};
    const t0 = ctx.currentTime + (opt.delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = opt.filter || 'lowpass';
    f.frequency.setValueAtTime(opt.f0 || 1200, t0);
    if (opt.f1) f.frequency.exponentialRampToValueAtTime(opt.f1, t0 + dur);
    const g = ctx.createGain();
    g.gain.value = opt.vol == null ? 0.35 : opt.vol;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
  }

  const S = {
    click: () => tone(520, 0.06, { type: 'square', vol: 0.1 }),
    hover: () => tone(880, 0.03, { type: 'sine', vol: 0.04 }),
    pick: () => tone(420, 0.08, { type: 'triangle', to: 640, vol: 0.14 }),
    drop: () => { tone(160, 0.14, { type: 'sine', to: 70, vol: 0.3 }); noise(0.08, { f0: 600, vol: 0.12 }); },
    connect: () => { tone(520, 0.08, { type: 'square', vol: 0.12 }); tone(780, 0.12, { type: 'square', vol: 0.12, delay: 0.07 }); },
    cut: () => tone(500, 0.14, { type: 'sawtooth', to: 140, vol: 0.12 }),
    remove: () => { noise(0.18, { f0: 2000, f1: 200, vol: 0.2 }); tone(220, 0.15, { type: 'square', to: 80, vol: 0.1 }); },
    error: () => { tone(180, 0.18, { type: 'sawtooth', vol: 0.16 }); tone(140, 0.22, { type: 'sawtooth', vol: 0.16, delay: 0.12 }); },
    ok: () => { tone(660, 0.1, { type: 'square', vol: 0.12 }); tone(990, 0.16, { type: 'square', vol: 0.12, delay: 0.09 }); },
    tick: () => tone(1200, 0.035, { type: 'sine', vol: 0.05 }),
    goal: () => { tone(784, 0.09, { type: 'triangle', vol: 0.18 }); tone(1175, 0.16, { type: 'triangle', vol: 0.18, delay: 0.08 }); },
    whoosh: () => noise(0.7, { filter: 'bandpass', f0: 300, f1: 3000, vol: 0.22 }),
    spike: () => { tone(200, 0.5, { type: 'sawtooth', to: 600, vol: 0.12 }); noise(0.4, { filter: 'highpass', f0: 800, vol: 0.1 }); },
    alarm: () => {
      for (let i = 0; i < 4; i++) tone(i % 2 ? 620 : 880, 0.16, { type: 'square', vol: 0.15, delay: i * 0.17 });
    },
    boom: () => { noise(0.6, { f0: 900, f1: 60, vol: 0.5 }); tone(90, 0.5, { type: 'sine', to: 30, vol: 0.4 }); },
    drip: () => tone(300 + Math.random() * 60, 0.05, { type: 'sine', vol: 0.05 }),
    fail: () => { tone(300, 0.2, { type: 'sawtooth', to: 120, vol: 0.18 }); tone(220, 0.3, { type: 'sawtooth', to: 80, vol: 0.18, delay: 0.2 }); },
    win: () => {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { type: 'square', vol: 0.15, delay: i * 0.11 }));
      tone(1047, 0.5, { type: 'triangle', vol: 0.18, delay: 0.5 });
    },
    star: (i) => tone(700 + (i || 0) * 220, 0.18, { type: 'triangle', vol: 0.2 }),
    unlock: () => { tone(440, 0.1, { type: 'square', vol: 0.12 }); tone(660, 0.1, { type: 'square', vol: 0.12, delay: 0.09 }); tone(880, 0.22, { type: 'square', vol: 0.12, delay: 0.18 }); },
    locked: () => tone(150, 0.12, { type: 'square', vol: 0.12 }),
    hint: () => { tone(988, 0.08, { type: 'sine', vol: 0.14 }); tone(1318, 0.14, { type: 'sine', vol: 0.14, delay: 0.08 }); },
  };

  SD.sfx = function (name, arg) {
    try { if (S[name]) S[name](arg); } catch (e) {}
  };
  SD.isMuted = () => muted;
  SD.setMuted = function (m) {
    muted = !!m;
    try { localStorage.setItem('sd:muted', muted ? '1' : '0'); } catch (e) {}
    if (!muted) SD.sfx('ok');
  };
  // Unlock audio on first user gesture.
  if (typeof document !== 'undefined') {
    const unlock = () => { ensure(); document.removeEventListener('pointerdown', unlock); };
    document.addEventListener('pointerdown', unlock);
  }
})();
