/* =========================================================
   Sound design for the comic
   - real CC0 recordings (assets/sfx/*.mp3, see CREDITS.md) played with <audio>,
     so it works from file:// too
   - three sounds are synthesised with WebAudio: an old phone ringing,
     a paper page flip, and a steam hiss
   - a mute toggle (remembered) — SFX.toggle()
   ========================================================= */
(function () {
  const BASE = "../../assets/story/sfx/";
  const FILES = ["swipe", "plop", "click", "correct", "bong", "stamp", "key", "boing", "bell", "sparkle", "clink", "tada"];
  const VOL = { plop: .35, key: .45, click: .5, swipe: .5, bell: .7, correct: .6, tada: .7, stamp: .7, sparkle: .5, clink: .7, boing: .5, bong: .5, wrong: .6 };
  let muted = localStorage.getItem("yt-comic-muted") === "1";
  const pool = {};
  FILES.forEach((n) => { const a = new Audio(BASE + n + ".mp3"); a.preload = "auto"; pool[n] = a; });

  function play(name, opt = {}) {
    if (name === "wrong") return buzz();
    if (muted || !pool[name]) return;
    const a = pool[name].cloneNode();
    a.volume = Math.min(1, (opt.vol ?? 1) * (VOL[name] ?? .6));
    a.playbackRate = opt.rate ?? 1;
    a.preservesPitch = false;
    a.play().catch(() => {});
  }

  /* ---------- synthesised ---------- */
  let AC;
  const ctx = () => (AC = AC || new (window.AudioContext || window.webkitAudioContext)());
  function noiseBuffer(sec) {
    const c = ctx(), b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  /* paper page flip: a band-passed noise swish that sweeps up, then a soft "thup" */
  function flip() {
    if (muted) return;
    try {
      const c = ctx(), t = c.currentTime;
      const src = c.createBufferSource(); src.buffer = noiseBuffer(.6);
      const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = .8;
      bp.frequency.setValueAtTime(700, t); bp.frequency.exponentialRampToValueAtTime(3800, t + .32); bp.frequency.exponentialRampToValueAtTime(1200, t + .5);
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + .08); g.gain.exponentialRampToValueAtTime(.0008, t + .55);
      src.connect(bp).connect(g).connect(c.destination); src.start(t); src.stop(t + .6);
      const o = c.createOscillator(), og = c.createGain(); o.frequency.setValueAtTime(140, t + .45); o.frequency.exponentialRampToValueAtTime(60, t + .6);
      og.gain.setValueAtTime(0, t + .44); og.gain.linearRampToValueAtTime(.18, t + .47); og.gain.exponentialRampToValueAtTime(.0008, t + .62);
      o.connect(og).connect(c.destination); o.start(t + .44); o.stop(t + .64);
    } catch (e) {}
  }

  /* camera move between panels: a very soft, low air "swoosh" (no pitch, no beep) */
  function swoosh() {
    if (muted) return;
    try {
      const c = ctx(), t = c.currentTime;
      const src = c.createBufferSource(); src.buffer = noiseBuffer(.45);
      const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = .6;
      bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(1400, t + .22); bp.frequency.exponentialRampToValueAtTime(600, t + .42);
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .14); g.gain.exponentialRampToValueAtTime(.0005, t + .44);
      src.connect(bp).connect(g).connect(c.destination); src.start(t); src.stop(t + .45);
    } catch (e) {}
  }

  /* steam hiss: high-passed noise that swells and fades */
  function hiss(dur = .9) {
    if (muted) return;
    try {
      const c = ctx(), t = c.currentTime;
      const src = c.createBufferSource(); src.buffer = noiseBuffer(dur);
      const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 3000;
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .15); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
      src.connect(hp).connect(g).connect(c.destination); src.start(t); src.stop(t + dur);
    } catch (e) {}
  }

  /* old telephone bell: two tones trilled at ~20 Hz, "trrrrin… trrrrin…", until stopped */
  let ringTimer = null, ringNodes = [];
  function ringOnce(t, len = 1, vol = .09) {
    const c = ctx();
    const out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
    const trem = c.createOscillator(), tremGain = c.createGain(); trem.type = "square"; trem.frequency.value = 20; tremGain.gain.value = .5;
    const env = c.createGain(); env.gain.value = .5; trem.connect(tremGain).connect(env.gain);
    [1046, 1318].forEach((f) => { const o = c.createOscillator(); o.type = "triangle"; o.frequency.value = f; o.connect(env); o.start(t); o.stop(t + len); ringNodes.push(o); });
    env.connect(out);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(vol, t + .03); out.gain.setValueAtTime(vol, t + len - .05); out.gain.linearRampToValueAtTime(0, t + len);
    trem.start(t); trem.stop(t + len); ringNodes.push(trem);
  }
  function ringStart() {
    if (muted || ringTimer) return;
    try {
      const c = ctx();
      const cycle = () => { const t = c.currentTime + .02; ringOnce(t, .9); ringOnce(t + 1.15, .9); };
      cycle(); ringTimer = setInterval(cycle, 3600);
    } catch (e) {}
  }
  function ringStop() {
    clearInterval(ringTimer); ringTimer = null;
    ringNodes.forEach((n) => { try { n.stop(); } catch (e) {} }); ringNodes = [];
  }
  function ringBurst(vol = .09) { if (muted) return; try { ringOnce(ctx().currentTime + .02, .7, vol); } catch (e) {} }

  /* wrong answer: a short double "eh-eh" buzzer */
  function buzz() {
    if (muted) return;
    try {
      const c = ctx(), t = c.currentTime;
      [0, .16].forEach((d) => {
        const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
        o.type = "square"; o.frequency.value = 150; lp.type = "lowpass"; lp.frequency.value = 900;
        g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.12, t + d + .01); g.gain.setValueAtTime(.12, t + d + .1); g.gain.linearRampToValueAtTime(0, t + d + .12);
        o.connect(lp).connect(g).connect(c.destination); o.start(t + d); o.stop(t + d + .13);
      });
    } catch (e) {}
  }

  function toggle() {
    muted = !muted; localStorage.setItem("yt-comic-muted", muted ? "1" : "0");
    if (muted) ringStop();
    return muted;
  }

  window.SFX = { play, flip, swoosh, hiss, ringStart, ringStop, ringBurst, toggle, isMuted: () => muted };
})();
