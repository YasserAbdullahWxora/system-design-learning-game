/* SD.guide: the spotlight guide engine (v2). One engine for the Build tour, the NEW-piece mini tours, the "explain again" (?) buttons
 * and the hand-held first lesson.
 *
 *   const g = SD.guide.run(steps, { ctx, seenKey, onEnd })
 *   step = {
 *     sel: '#id' | (ctx) => Element,   // what to light up (none = centered card on a dimmed page)
 *     mood, title, text,               // robot + copy (one idea per step)
 *     interactive: true,               // the lit element stays clickable/draggable, the rest is blocked
 *     gate: (ctx) => bool,             // auto-advances when it becomes true (polled); the learner has to DO something
 *     arrow: true | 'top'|'bottom'|'left'|'right',   // arrow pointing at the target (auto side by default)
 *     dragTo: '#sel' | (ctx) => Element,             // animated hand dragging from the target to this element
 *     hint: '...',                     // shown after opts.nudgeMs without progress on a gated step
 *     optional: true,                  // skipped silently when the target is missing
 *     before(h)                        // runs before the target is resolved (reveal collapsed UI)
 *     nextLabel, onEnter(h), onExit(h)
 *   }
 *   handle = { end(silent), next(), prev(), goto(i), poll(), index }
 *   SD.guide.explain('goals')          // one-step guide from SD.PIECE_HELP (the (?) buttons)
 *   SD.guide.active                    // the running guide (only one at a time)
 */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  const $ = (s, r) => (r || document).querySelector(s);
  const reduce = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const ARROW = '<svg viewBox="0 0 40 52" width="40" height="52" aria-hidden="true"><path d="M20 2 L38 24 H26 V50 H14 V24 H2 Z" fill="hsl(var(--accent))" stroke="#000" stroke-width="3" stroke-linejoin="round"/></svg>';
  const HAND = '<svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><circle cx="16" cy="16" r="12" fill="hsl(var(--accent))" stroke="#000" stroke-width="3"/><circle cx="16" cy="16" r="4" fill="#000"/></svg>';

  const resolve = (sel, ctx) => {
    if (!sel) return null;
    const el = typeof sel === 'function' ? sel(ctx) : $(sel);
    return el && el.isConnected && (el.offsetWidth || el.offsetHeight || el.getClientRects().length) ? el : null;
  };

  function run(steps, opts) {
    opts = opts || {};
    if (SD.guide.active) SD.guide.active.end(true);
    const ctx = opts.ctx || {};
    const nudgeMs = opts.nudgeMs == null ? 9000 : opts.nudgeMs;
    let lastFrame = 0, i = -1, raf = 0, cur = null, curEl = null, dragEl = null, frames = 0, advancing = 0, gateTimer = 0, nudgeTimer = 0, stuckTimer = 0, ended = false, enteredAt = 0;
    const timers = [];

    const dim = div('tour-dim');           // full dim for steps without a target
    const blocks = [0, 1, 2, 3].map(() => div('tour-block part'));   // 4 rects around the lit element (interactive steps)
    const full = div('tour-block');        // one full blocker (non-interactive steps)
    const spot = div('tour-spot');
    const arrow = div('guide-arrow');
    const hand = div('guide-hand');
    const card = div('tour-card guide-card');
    arrow.innerHTML = ARROW; hand.innerHTML = HAND;
    [dim, full].concat(blocks, [spot, arrow, hand, card]).forEach((e) => document.body.appendChild(e));
    function div(cls) { const d = document.createElement('div'); d.className = cls; return d; }
    const headH = () => (document.getElementById('topbar') || { offsetHeight: 60 }).offsetHeight;

    /* ----- spotlight (eases to the target) + the 4 blockers + arrow + drag hand ----- */
    function frame(now) {
      if (ended) return;
      lastFrame = performance.now();
      const step = steps[i];
      if (curEl && !curEl.isConnected) curEl = resolve(step.sel, ctx);
      if (curEl) {
        const r = curEl.getBoundingClientRect(), pad = 6;
        const t = { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
        if (!cur) cur = Object.assign({}, t);
        const k = reduce() ? 1 : 0.16;
        ['x', 'y', 'w', 'h'].forEach((p) => (cur[p] += (t[p] - cur[p]) * k));
        spot.style.cssText = 'display:block;left:' + cur.x + 'px;top:' + cur.y + 'px;width:' + cur.w + 'px;height:' + cur.h + 'px;';
        if (step.interactive) {
          // the hole = eased spot UNION the element's real rect, so a moving/animating target is never covered by a blocker.
          // right/bottom must be reset: .tour-block has inset:0 and in RTL the over-constrained `left` loses to `right:0`.
          let hx1 = Math.min(cur.x, t.x), hy1 = Math.min(cur.y, t.y), hx2 = Math.max(cur.x + cur.w, t.x + t.w), hy2 = Math.max(cur.y + cur.h, t.y + t.h);
          const pt = curEl.querySelector && curEl.querySelector('.port'); // the link handle sticks out of the node: keep it usable too
          if (pt) { const q = pt.getBoundingClientRect(); hx1 = Math.min(hx1, q.left - 4); hy1 = Math.min(hy1, q.top - 4); hx2 = Math.max(hx2, q.right + 4); hy2 = Math.max(hy2, q.bottom + 4); }
          const W = window.innerWidth, H = window.innerHeight;
          const R = [[0, 0, W, hy1], [0, hy2, W, H - hy2], [0, hy1, hx1, hy2 - hy1], [hx2, hy1, W - hx2, hy2 - hy1]];
          blocks.forEach((b, n) => { b.style.cssText = 'display:block;right:auto;bottom:auto;left:' + R[n][0] + 'px;top:' + R[n][1] + 'px;width:' + Math.max(0, R[n][2]) + 'px;height:' + Math.max(0, R[n][3]) + 'px;'; });
        }
        placeArrow(step);
      } else spot.style.display = 'none';
      if (dragEl && curEl) moveHand(now);
      if (++frames % 15 === 0) place();
    }
    function loop(now) { frame(now); if (!ended) raf = requestAnimationFrame(loop); }
    function placeArrow(step) {
      if (!step.arrow || !cur) { arrow.style.display = 'none'; return; }
      const vh = window.innerHeight, vw = window.innerWidth;
      let side = typeof step.arrow === 'string' ? step.arrow : (cur.y > 90 ? 'top' : 'bottom');
      if (side === 'bottom' && cur.y + cur.h + 70 > vh) side = 'top';
      const cx = cur.x + cur.w / 2, cy = cur.y + cur.h / 2, g = 8;
      let x, y;
      if (side === 'top') { x = cx - 20; y = cur.y - 52 - g; }
      else if (side === 'bottom') { x = cx - 20; y = cur.y + cur.h + g; }
      else if (side === 'left') { x = cur.x - 52 - g; y = cy - 26; }
      else { x = cur.x + cur.w + g; y = cy - 26; }
      x = Math.max(4, Math.min(vw - 44, x)); y = Math.max(4, Math.min(vh - 56, y));
      arrow.className = 'guide-arrow side-' + side;
      arrow.style.cssText = 'display:block;left:' + x + 'px;top:' + y + 'px;';
    }
    function moveHand(now) {
      const a = curEl.getBoundingClientRect(), b = dragEl.getBoundingClientRect();
      const p = ((now || 0) % 2200) / 2200, e = p < 0.15 ? 0 : p > 0.85 ? 1 : (p - 0.15) / 0.7, s = e * e * (3 - 2 * e);
      const x = a.left + a.width / 2 + (b.left + b.width / 2 - a.left - a.width / 2) * s, y = a.top + a.height / 2 + (b.top + b.height / 2 - a.top - a.height / 2) * s;
      hand.style.cssText = 'display:block;left:' + (x - 17) + 'px;top:' + (y - 17) + 'px;opacity:' + (p < 0.08 || p > 0.92 ? 0.3 : 1) + ';';
    }
    /* card: a steady spot (bottom); only moves, smoothly, when it would cover what is being explained */
    function place() {
      if (ended || !card.isConnected) return;
      const vh = window.innerHeight, ch = card.offsetHeight;
      if (!curEl) { card.style.top = Math.max(headH() + 8, (vh - ch) / 2) + 'px'; return; }
      const r = curEl.getBoundingClientRect(), bottomTop = vh - ch - 16, topTop = headH() + 12;
      const cr = card.getBoundingClientRect();
      const sideBySide = r.right <= cr.left || r.left >= cr.right;
      const ov = (t) => (sideBySide ? 0 : Math.max(0, Math.min(r.bottom, t + ch) - Math.max(r.top, t)));
      const now = parseFloat(card.style.top);
      if (now === bottomTop && ov(bottomTop) === 0) return;
      if (now === topTop && ov(topTop) === 0) return;
      card.style.top = (ov(bottomTop) <= ov(topTop) ? bottomTop : topTop) + 'px';
    }

    /* ----- steps ----- */
    function show(n, dir) {
      if (ended) return;
      clearTimeout(advancing); clearTimeout(nudgeTimer); clearTimeout(stuckTimer);
      if (i >= 0 && steps[i] && steps[i].onExit) steps[i].onExit(handle);
      i = n;
      if (i >= steps.length) return end(false, true);
      const s = steps[i];
      if (s.before) s.before(handle); // e.g. open a collapsed panel so the target exists
      const el = resolve(s.sel, ctx);
      if (s.sel && !el && s.optional) return show(i + (dir || 1), dir);
      curEl = el; cur = null; dragEl = resolve(s.dragTo, ctx); enteredAt = performance.now(); frames = 0;
      hand.style.display = dragEl ? 'block' : 'none';
      arrow.style.display = 'none';
      const gated = typeof s.gate === 'function';
      const last = i === steps.length - 1;
      const total = steps.length;
      card.className = 'tour-card guide-card' + (gated ? ' gated' : '');
      card.innerHTML = '<div class="tour-in">' + SD.robot(s.mood || 'think', 56) + '<div class="tour-txt"><b>' + (s.title || '') + '</b><p>' + (s.text || '') + '</p>' +
        (s.hint ? '<p class="guide-hint">' + SD.icon('bulb', 16) + ' ' + s.hint + '</p>' : '') + '</div></div>' +
        '<div class="tour-nav">' + (total > 1 && opts.showDots !== false ? '<span class="tour-dots">' + steps.map((_, k) => '<i class="' + (k === i ? 'on' : k < i ? 'done' : '') + '"></i>').join('') + '</span>' : '') +
        (opts.canSkip !== false && !(total === 1) ? '<button class="yt-btn sm" id="g-skip">' + (last ? 'إغلاق' : 'تخطي') + '</button>' : '') +
        (i > 0 && !gated && opts.canBack !== false ? '<button class="yt-btn sm" id="g-prev">السابق</button>' : '') +
        (gated ? '<button class="yt-btn sm" id="g-stuck" style="display:none">تخطي الخطوة دي</button><span class="guide-wait">' + SD.icon('hand', 16) + ' ' + (s.waitText || 'اعمل الخطوة وهكمل لوحدي') + '</span>'
          : '<button class="yt-btn sm primary" id="g-next">' + (s.nextLabel || (last ? opts.endLabel || 'تمام' : 'التالي')) + '</button>') + '</div>';
      const sk = $('#g-skip', card), pv = $('#g-prev', card), nx = $('#g-next', card), st = $('#g-stuck', card);
      if (sk) sk.onclick = () => end(false);
      if (pv) pv.onclick = () => { SD.sfx('click'); show(i - 1, -1); };
      if (nx) nx.onclick = () => { SD.sfx('click'); show(i + 1, 1); };
      if (st) st.onclick = () => { SD.sfx('click'); show(i + 1, 1); };
      // blockers: interactive steps leave the lit element usable, everything else blocks the page
      const inter = !!s.interactive && !!el;
      full.style.display = !inter ? 'block' : 'none';
      blocks.forEach((b) => { if (!inter) b.style.display = 'none'; });
      dim.style.display = el ? 'none' : 'block';
      if (!card.style.top) card.style.top = window.innerHeight - card.offsetHeight - 16 + 'px';
      place();
      if (el) {
        el.style.scrollMarginTop = headH() + 12 + 'px';
        const tall = el.getBoundingClientRect().height > window.innerHeight * 0.6;
        el.scrollIntoView({ block: tall ? 'start' : 'center', behavior: reduce() ? 'auto' : 'smooth' });
        [150, 450, 900, 1400].forEach((ms) => timers.push(setTimeout(() => { if (!ended && curEl === el) place(); }, ms)));
      }
      if (s.onEnter) s.onEnter(handle);
      if (gated) {
        if (nudgeMs && s.hint) nudgeTimer = setTimeout(() => card.classList.add('g-nudge'), nudgeMs);
        stuckTimer = setTimeout(() => { if (st && st.isConnected) st.style.display = ''; }, 20000);
        poll();
      }
    }
    function poll() {
      if (ended || advancing) return;
      const s = steps[i];
      if (!s || typeof s.gate !== 'function') return;
      let ok = false;
      try { ok = !!s.gate(ctx); } catch (e) {}
      if (!ok) return;
      card.classList.add('ok');
      SD.sfx('goal');
      const at = i;
      advancing = setTimeout(() => { advancing = 0; if (!ended && i === at) show(i + 1, 1); }, opts.advanceMs == null ? 650 : opts.advanceMs);
    }
    function end(silent, finished) {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(raf); clearInterval(gateTimer); clearTimeout(advancing); clearTimeout(nudgeTimer); clearTimeout(stuckTimer);
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', place);
      [dim, full, spot, arrow, hand, card].concat(blocks).forEach((e) => e.remove());
      if (steps[i] && steps[i].onExit && !finished) steps[i].onExit(handle);
      if (SD.guide.active === handle) SD.guide.active = null;
      if (!silent) {
        if (opts.seenKey) { try { localStorage.setItem(opts.seenKey, '1'); } catch (e) {} }
        if (!opts.keepScroll) window.scrollTo({ top: 0, behavior: reduce() ? 'auto' : 'smooth' });
      }
      if (opts.onEnd) opts.onEnd(!!finished, !!silent);
    }
    const handle = {
      end, poll,
      next() { show(i + 1, 1); },
      prev() { show(Math.max(0, i - 1), -1); },
      goto(n) { show(n, 1); },
      /* update the current card in place (title / text / pose), e.g. to narrate a running simulation */
      say(o) {
        if (ended || !steps[i]) return;
        const b = $('.tour-txt b', card), p = $('.tour-txt p', card);
        if (o.title != null && b) b.textContent = o.title;
        if (o.text != null && p) p.innerHTML = o.text;
        if (o.mood) {
          const old = $('.companion', card);
          if (old) { const t = document.createElement('div'); t.innerHTML = SD.robot(o.mood, 56); old.replaceWith(t.firstChild); }
        }
        card.classList.remove('say-pop'); void card.offsetWidth; card.classList.add('say-pop');
        place();
      },
      get index() { return i; },
      get ended() { return ended; },
      ctx,
    };
    SD.guide.active = handle;
    window.addEventListener('resize', place);
    // poll the gate; also redraw by timer when animation frames are throttled (hidden pane / background tab)
    gateTimer = setInterval(() => { poll(); if (!ended && performance.now() - lastFrame > 200) frame(performance.now()); }, 120);
    show(0, 1);
    raf = requestAnimationFrame(loop);
    return handle;
  }

  /* one-step guide for a UI piece: the single source for the NEW mini tour and every (?) button */
  function explain(name, extra) {
    const h = SD.PIECE_HELP && SD.PIECE_HELP[name];
    if (!h) return null;
    return run([Object.assign({}, h, { arrow: true, nextLabel: 'فهمت' })], Object.assign({ canSkip: false, keepScroll: true }, extra || {}));
  }
  /* small "?" button that re-explains a piece (append to a panel header) */
  function helpButton(name) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'help-dot';
    b.title = 'اشرح تاني';
    b.setAttribute('aria-label', 'اشرح تاني');
    b.textContent = '؟';
    b.addEventListener('click', (e) => { e.stopPropagation(); SD.sfx('click'); explain(name); });
    return b;
  }

  // markup for a "?" button anywhere (re-rendered cards included): clicks are handled once, below
  const helpHtml = (name) => '<button type="button" class="help-dot" data-help="' + name + '" title="اشرح تاني" aria-label="اشرح تاني">؟</button>';
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-help]');
    if (!b) return;
    e.stopPropagation();
    SD.sfx('click');
    explain(b.dataset.help);
  });

  SD.guide = { run, explain, helpButton, helpHtml, active: null };
})();
