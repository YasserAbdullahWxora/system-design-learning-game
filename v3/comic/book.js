/* =========================================================
   Flipbook engine — Arabic (RTL) comic book
   - wide screens: two-page spread, the left page turns over to the right
   - narrow screens: one page at a time
   - a page can be "locked" until its interaction is done
   Pages come from window.COMIC = { title, pages: [{ html, lock, init(el, api) }] }
   ========================================================= */
(function () {
  const C = window.COMIC;
  const stage = document.querySelector(".stage");
  const btnNext = document.querySelector("#next"), btnPrev = document.querySelector("#prev");
  const count = document.querySelector(".count"), lockmsg = document.querySelector(".lockmsg");
  const unlocked = new Set(C.pages.map((p, i) => (p.lock ? null : i)).filter((x) => x !== null));
  let single = false, leaves = [], f = 0, busy = false, book, cam;
  /* guided camera: zoom into one panel at a time; si = panel index in the open spread
     (-1 = whole spread before the first panel, stops().length = whole spread after the last) */
  let si = -1;
  const faces = {}, revealed = new Set();   // panels appear one after another, the first time a page is seen
  let revealTimers = [];
  let lastVis = "";

  const api = {
    unlock(i) { unlocked.add(i); refresh(); },
    isUnlocked: (i) => unlocked.has(i),
    sfx: blip,
  };

  function pageEl(i, side) {
    const p = C.pages[i];
    const face = document.createElement("div");
    face.className = "face " + side;
    if (!p) { face.innerHTML = `<div class="pg" style="background:var(--paper)"></div>`; return face; }
    face.innerHTML = p.html;
    const pg = face.firstElementChild;
    if (i > 0 && p.num !== false) { const n = document.createElement("span"); n.className = "num"; n.textContent = i; pg.appendChild(n); }
    if (p.init) p.init(pg, api, i);
    faces[i] = pg;
    // (panel-by-panel reveal turned off 2026-12-01: pages open complete, no pop sounds)
    const REVEAL = false;
    if (REVEAL && i > 0 && !revealed.has(i)) pg.querySelectorAll(".pnl").forEach((x) => x.classList.add("pre"));
    return face;
  }

  function build() {
    single = window.innerWidth < 820;
    stage.innerHTML = "";
    cam = document.createElement("div");
    cam.className = "cam";
    stage.appendChild(cam);
    book = document.createElement("div");
    book.className = "book" + (single ? " single" : "");
    cam.appendChild(book);
    leaves = [];
    const n = C.pages.length;
    const L = single ? n : Math.ceil(n / 2);
    for (let k = 0; k < L; k++) {
      const leaf = document.createElement("div");
      leaf.className = "leaf";
      if (single) { leaf.appendChild(pageEl(k, "front")); }
      else { leaf.appendChild(pageEl(2 * k, "front")); leaf.appendChild(pageEl(2 * k + 1, "back")); }
      book.appendChild(leaf);
      leaves.push(leaf);
    }
    // keep position in the story when switching layouts
    f = Math.min(f, leaves.length - 1);
    place(true);
    revealVisible(0);
    const S = stops(); si = Math.min(si, S.length);
    camTo(S[si], true);
  }

  /* ---------- camera ---------- */
  function stops() {
    return visiblePages().filter((i) => i > 0 && faces[i]).flatMap((i) =>
      [...faces[i].querySelectorAll(".pnl")].filter((p) => !p.parentElement.closest(".pnl")));
  }
  function camNow() {
    const m = new DOMMatrixReadOnly(getComputedStyle(cam).transform === "none" ? undefined : getComputedStyle(cam).transform);
    return { x: m.e, y: m.f, s: m.a || 1 };
  }
  function camTo(el, instant) {
    if (!cam) return;
    if (instant) cam.style.transition = "none";
    stage.classList.toggle("zoomed", !!el);
    stage.querySelectorAll(".pnl.focus").forEach((x) => x.classList.remove("focus"));
    if (el) { el.classList.add("focus"); el.dispatchEvent(new CustomEvent("panelfocus")); }
    if (!el) cam.style.transform = "translate(0px,0px) scale(1)";
    else {
      const S = stage.getBoundingClientRect(), r = el.getBoundingClientRect(), c = camNow();
      const lx = (r.left - S.left - c.x) / c.s, ly = (r.top - S.top - c.y) / c.s, w = r.width / c.s, h = r.height / c.s;
      const pad = Math.max(16, S.width * .03);
      const s = Math.min((S.width - pad * 2) / w, (S.height - pad * 2) / h, 3.2);
      let x = S.width / 2 - (lx + w / 2) * s, y = S.height / 2 - (ly + h / 2) * s;
      // keep the camera on the paper: never show the empty stage around the book
      const B = book.getBoundingClientRect();
      const bx = (B.left - S.left - c.x) / c.s, by = (B.top - S.top - c.y) / c.s, bw = B.width / c.s, bh = B.height / c.s;
      if (bw * s >= S.width) x = Math.min(-bx * s, Math.max(S.width - (bx + bw) * s, x));
      if (bh * s >= S.height) y = Math.min(-by * s, Math.max(S.height - (by + bh) * s, y));
      cam.style.transform = `translate(${x}px,${y}px) scale(${s})`;
    }
    if (instant) { void cam.offsetWidth; cam.style.transition = ""; }
    refresh();
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function step(dir) {
    if (busy) return;
    const S = stops();
    if (dir > 0) {
      if (si < S.length - 1) { si++; camTo(S[si]); return whoosh(); }
      const lastSpread = single ? f >= leaves.length - 1 : 2 * f >= C.pages.length - 1;
      if (lastSpread) { if (si < S.length) { si = S.length; camTo(null); whoosh(); } return; }
      busy = true;
      if (f > 0) { camTo(null); await wait(750); }     // pull back to see both pages, then turn
      busy = false; go(1); busy = true;
      await wait(1100);
      busy = false;
      const N = stops(); si = N.length ? 0 : -1; camTo(N[0]);
    } else {
      if (si > 0) { si = Math.min(si, S.length) - 1; camTo(S[si]); return whoosh(); }
      if (f === 0) return;
      busy = true;
      camTo(null); await wait(750);
      busy = false; go(-1); busy = true;
      await wait(1100);
      busy = false;
      const N = stops(); si = N.length - 1; camTo(N[si]);
    }
  }
  function whoosh() { if (window.SFX && SFX.swoosh) SFX.swoosh(); }

  function visiblePages() {
    if (single) return [f];
    return [2 * f - 1, 2 * f].filter((i) => i >= 0 && i < C.pages.length);
  }

  function place(instant) {
    const L = leaves.length;
    leaves.forEach((leaf, k) => {
      const flipped = k < f;
      if (instant) leaf.style.transition = "none";
      leaf.classList.toggle("flipped", flipped);
      leaf.style.zIndex = flipped ? k + 1 : L - k + L;
      if (instant) { void leaf.offsetWidth; leaf.style.transition = ""; }
    });
    if (!single) {
      const shift = f === 0 ? "calc(var(--pw) / 2)" : f === L && C.pages.length % 2 === 0 ? "calc(var(--pw) / -2)" : "0px";
      book.style.transform = `translateX(${shift})`;
      book.classList.toggle("open", f > 0 && f < L + (C.pages.length % 2));
    }
    refresh();
  }

  function refresh() {
    const vis = visiblePages();
    const locked = vis.some((i) => !unlocked.has(i));
    const last = (single ? f >= leaves.length - 1 : 2 * f >= C.pages.length - 1) && si >= stops().length;
    btnNext.setAttribute("aria-disabled", locked || last ? "true" : "false");
    btnPrev.setAttribute("aria-disabled", f === 0 ? "true" : "false");
    const total = C.pages.length - 1;
    const shown = vis.filter((i) => i > 0);
    count.textContent = shown.length ? `صفحة ${shown.join(" – ")} من ${total}` : "الغلاف";
    btnNext.textContent = "←"; btnNext.title = f === 0 ? "افتح الكتاب" : "التالي"; btnPrev.textContent = "→"; btnPrev.title = "رجوع";
    const key = vis.join(",");
    if (key !== lastVis) { lastVis = key; vis.forEach((i) => { const p = C.pages[i]; if (p && p.onShow) setTimeout(() => p.onShow(api, i), 900); }); }   // each time the page comes on screen
  }

  /* reveal the panels of the visible pages in reading order: right page first, then left */
  function revealVisible(startDelay) {
    let t = startDelay;
    visiblePages().forEach((i) => {
      if (revealed.has(i) || !faces[i]) return;
      revealed.add(i);
      faces[i].querySelectorAll(".pnl.pre").forEach((x) => {
        revealTimers.push(setTimeout(() => { x.classList.remove("pre"); x.classList.add("pop"); window.SFX ? SFX.play("plop", { rate: .85 + Math.random() * .3 }) : blip(440 + Math.random() * 160, .04); }, t));
        t += 420;
      });
    });
  }
  function revealAllNow() {
    revealTimers.forEach(clearTimeout); revealTimers = [];
    let any = false;
    visiblePages().forEach((i) => faces[i] && faces[i].querySelectorAll(".pnl.pre").forEach((x) => { x.classList.remove("pre"); x.classList.add("pop"); any = true; }));
    return any;
  }

  function go(dir) {
    if (busy) return;
    const L = leaves.length;
    if (dir > 0 && revealAllNow()) return;   // first tap during the reveal just shows everything
    if (dir > 0) {
      const vis = visiblePages();
      const blocked = vis.find((i) => !unlocked.has(i));
      if (blocked !== undefined) { nudge(C.pages[blocked].lock); return; }
      if (single ? f >= L - 1 : 2 * f >= C.pages.length - 1) return;
      turn(leaves[f]); f++;
    } else {
      if (f === 0) return;
      f--; turn(leaves[f]);
    }
    if (window.SFX) { SFX.ringStop(); SFX.flip(); } else blip(dir > 0 ? 520 : 380, .05);
    place(false);
    if (dir > 0) revealVisible(single ? 500 : 750);
  }

  function turn(leaf) {
    busy = true;
    leaf.style.zIndex = 9999;
    leaf.classList.add("turning");
    setTimeout(() => { leaf.classList.remove("turning"); busy = false; place(true); }, 1000);
  }

  let lockTimer;
  function nudge(msg) {
    btnNext.classList.remove("shake"); void btnNext.offsetWidth; btnNext.classList.add("shake");
    if (window.SFX) SFX.play("bong");
    lockmsg.textContent = msg || "خلّص اللي في الصفحة الأول";
    lockmsg.classList.add("on"); clearTimeout(lockTimer);
    lockTimer = setTimeout(() => lockmsg.classList.remove("on"), 1800);
    document.querySelectorAll(".needs").forEach((e) => { e.classList.remove("hint-pulse"); void e.offsetWidth; e.classList.add("hint-pulse"); });
  }

  btnNext.addEventListener("click", () => step(1));
  btnPrev.addEventListener("click", () => step(-1));
  /* tap anywhere on the book = next (but not on the toys) */
  stage.addEventListener("click", (e) => {
    if (e.target.closest("a,button,input,.hotphone,.hot,.likes,.xray,.start-btn,.namecard,.tagchip")) return;
    step(1);
  });
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input,textarea")) return;
    if (e.key === "ArrowLeft" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); step(1); }
    if (e.key === "ArrowRight" || e.key === "PageUp") step(-1);
  });
  let tx = null;
  stage.addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", (e) => {
    if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 60) step(dx > 0 ? 1 : -1);   // RTL: drag the page to the right = next
  });
  let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if ((window.innerWidth < 820) !== single) build(); else { const S = stops(); camTo(S[si], true); } }, 150); });

  /* tiny UI sound */
  let AC;
  function blip(freq = 600, dur = 0.07) {
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain();
      o.type = "triangle"; o.frequency.value = freq; g.gain.value = 0.05; o.connect(g); g.connect(AC.destination);
      o.start(); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur); o.stop(AC.currentTime + dur); } catch (e) {}
  }

  build();
  /* review helper (only with ?audit in the address): jump to a spread with the camera pulled back */
  if (location.search.includes("audit")) window.__goto = (n) => { f = n; si = stops().length; place(true); camTo(null, true); }; if (location.search.includes("audit")) window.__zoom = (el) => camTo(el, true);
})();
