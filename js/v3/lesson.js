/* v3 «ساعة الذروة»: the lesson shell.
 *
 * The lesson engines stay as they are (js/lessons.js, js/slides.js, js/guided-lesson.js). This file only re-dresses what
 * they render, the moment they render it (a MutationObserver on #app runs before the browser paints, so nothing flickers):
 *
 *   bar    = navy board strip: back, the lesson's ticket number + its station, the title, the steps as a small metro line
 *   card   = two halves, like the Yehia Tech HTML practicals but on our board:
 *              right  (.lx-ins)   the instruction on receipt paper: kind tag, big title, text, who talks, the main button
 *              left   (.lx-stage) the stage: the live demo / the drawing / the quiz options, on the dark dispatch board
 *   people = a problem is a «بلاغ» from عم حسين; explanations, solutions and the quiz come from يحيى (assets/story PNGs)
 *   signal = each step kind has a signal colour (problem = down, solution = ok, your turn = hot ...)
 *   keys   = Enter / ← next, → back, 1-3 or A-C answer the quiz
 *
 * Every step is idempotent (flags / :not() selectors), so the observer settles after one pass. Styles: css/v3-lesson.css.
 */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  const meta = document.querySelector('meta[name="sd-version"]');
  if (!meta || meta.content !== 'v3') return;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PHONE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>';

  /* step kinds: label on the line, the tag on the receipt, the signal colour */
  const KIND = {
    slides: { label: 'الشرح', tag: 'اشرحلي', sig: 'brand' },
    problem: { label: 'المشكلة', tag: 'بلاغ عطل', sig: 'down', led: 'down blink' },
    containers: { label: 'جرّب', tag: 'دورك', sig: 'hot', led: 'hot' },
    solution: { label: 'الحل', tag: 'الحل', sig: 'ok', led: '' },
    practice: { label: 'جرّب بنفسك', tag: 'دورك', sig: 'hot', led: 'hot' },
    extra: { label: 'بلاغ تاني', tag: 'بلاغ تاني', sig: 'down', led: 'down blink' },
    tradeoff: { label: 'المقايضة', tag: 'الحساب', sig: 'lb' },
    duel: { label: 'القرار', tag: 'قرار', sig: 'tomato' },
    quiz: { label: 'اختبار', tag: 'تفتيش', sig: 'ink' },
    work: { label: 'ابني', tag: 'دورك', sig: 'hot', led: 'hot' },
    done: { label: 'اتسلم', tag: 'اتسلم', sig: 'ok', led: '' },
  };
  /* the guided first lesson (js/guided-lesson.js ACTS) */
  const GUIDED = [['slides', 'مقدمة'], ['work', 'الـ baseline'], ['work', 'المتطلبات'], ['work', 'التكلفة'], ['work', 'المقايضات'], ['work', 'الوقت'], ['quiz', 'اختبار']];

  /* Yehia Tech sheet pose (SD.robot) → our story PNG pose */
  const POSE = {
    idle: 'idle', welcome: 'present', wave: 'present', 'thumbs-up': 'thumbs_up', 'point-right': 'point', thinking: 'think', walking: 'walk',
    'laptop-thinking': 'think', 'laptop-happy': 'thumbs_up', 'laptop-angry': 'shrug', surprised: 'shrug', angry: 'shrug', celebrate: 'cheer',
  };
  const charImg = (who, pose, h, alt) => '<img class="char lx-char" src="assets/story/' + who + '/' + pose + '.png" style="--h:' + h + 'px" alt="' + esc(alt) + '" draggable="false">';

  /* ---------- where are we ---------- */
  function lessonOfRoute() {
    const p = location.hash.replace(/^#\/?/, '').split('/');
    if (p[0] !== 'lesson') return null;
    const idx = SD.LESSONS.findIndex((l) => l.id === p[1]);
    return idx < 0 ? null : { L: SD.LESSONS[idx], idx };
  }
  /* the same step list js/lessons.js builds (fallback: the old dots) */
  function stepsOf(L, oldDots) {
    if (L.guided) return GUIDED.map(([k, label]) => ({ k, label }));
    const hasDuel = (SD.DUELS || []).some((d) => d.lesson === L.id);
    const keys = L.slides ? ['slides'].concat(hasDuel ? ['duel'] : [], ['quiz'])
      : ['problem'].concat(L.containers ? ['containers'] : [], ['solution'], L.practice ? ['practice'] : [], L.extra ? ['extra'] : [], L.quick ? [] : ['tradeoff'], hasDuel ? ['duel'] : [], ['quiz']);
    if (oldDots && oldDots !== keys.length) return Array.from({ length: oldDots }, (_, i) => ({ k: 'slides', label: 'خطوة ' + (i + 1) }));
    return keys.map((k) => ({ k, label: KIND[k].label }));
  }
  const stationOf = (L) => (SD.WORLD ? SD.WORLD.stations.find((s) => s.lessons.includes(L.id)) : null);
  function leftText(n) {
    if (n <= 0) return 'آخر خطوة';
    if (n === 1) return 'فاضل خطوة';
    if (n === 2) return 'فاضل خطوتين';
    return 'فاضل <b class="mono">' + n + '</b> خطوات';
  }

  /* ---------- the bar ---------- */
  function bar(view, info) {
    const old = $(':scope > .lesson-top', view);
    if (!old) return null;
    const dots = $$('.steps i', old);
    const done = !!$('.complete', view);
    let cur = dots.findIndex((i) => i.classList.contains('cur'));
    if (done || cur < 0) cur = done ? dots.length : Math.max(0, dots.filter((i) => i.classList.contains('done')).length);
    const steps = stepsOf(info.L, dots.length);
    const st = stationOf(info.L);
    const bk = $('#bk', old);
    const hd = document.createElement('header');
    hd.className = 'lx-bar dboard on-board';
    hd.innerHTML =
      '<div class="lx-id"><span class="lx-bk"></span>' +
        '<div class="lx-name"><span class="t-kicker lx-code"><bdi>#' + String(info.idx + 1).padStart(2, '0') + '</bdi> · ' + (st ? '<bdi>' + st.code + '</bdi> · ' + esc(st.ev) : 'ملحق') + '</span>' +
        '<b>' + esc(info.L.title) + '</b></div></div>' +
      '<ol class="lx-route" style="--n:' + steps.length + '">' + steps.map((s, i) =>
        '<li class="' + (i < cur ? 'done' : i === cur ? 'now' : 'next') + '" data-k="' + s.k + '"><i class="dot">' + (i < cur ? SD.icon('check', 12) : '') + '</i><span>' + esc(s.label) + '</span></li>').join('') + '</ol>' +
      '<div class="lx-left">' + (done ? '<span class="tag ok">اتسلم</span>' : leftText(steps.length - cur - 1)) + '</div>';
    if (bk) {
      bk.className = 'btn paper sm lx-back';
      bk.innerHTML = SD.icon('home', 16) + 'المسار';
      $('.lx-bk', hd).replaceWith(bk);
    } else $('.lx-bk', hd).remove();
    old.replaceWith(hd);
    const k = done ? 'done' : (steps[cur] || steps[steps.length - 1]).k;
    return k;
  }

  /* ---------- the card: split into instruction + stage ---------- */
  const INS = 'h2, .say, .sl-p, .yt-cap, .slide-fig, .slide-dots, .lesson-nav, #fb, .q-why, .sl-cue';
  function flatten(card, sel) {
    $$(sel, card).forEach((w) => { while (w.firstChild) w.parentNode.insertBefore(w.firstChild, w); w.remove(); });
  }
  /* a card needs dressing when its content is fresh: the engines re-fill the same card (each quiz question, the done screen) */
  const dressed = (card) => !!card.querySelector(':scope > .lx-ins, :scope > .lx-kick, :scope > .complete.dboard');
  function splitCard(card, kind, view) {
    const K = KIND[kind] || KIND.slides;
    card.classList.remove('lx-solo', 'lx-full', 'lx-donecard');
    card.classList.add('lx-card');
    if ($('.complete', card)) return doneCard(card);
    if (kind === 'practice' || kind === 'duel') { card.classList.add('lx-full'); card.insertAdjacentHTML('afterbegin', kick(K, kind)); return; }

    flatten(card, '.slide-main, .slide-txt');
    const ins = document.createElement('div'); ins.className = 'lx-ins';
    const stage = document.createElement('div'); stage.className = 'lx-stage dboard on-board';
    Array.from(card.childNodes).forEach((n) => {
      if (n.nodeType !== 1) { if (n.textContent.trim()) ins.appendChild(n); else n.remove(); return; }
      (n.matches(INS) ? ins : stage).appendChild(n);
    });
    ins.insertAdjacentHTML('afterbegin', kick(K, kind));
    const dots = $('.slide-dots', ins);
    if (dots) { dots.className = 'pips lx-pips'; $('.lx-kick', ins).appendChild(dots); }
    const h2 = $('h2', ins); if (h2) { $$('.num', h2).forEach((x) => x.remove()); h2.classList.add('lx-h'); }

    /* who talks: the first robot becomes the figure at the bottom; the bubble text becomes the instruction */
    const isCall = kind === 'problem' || kind === 'extra';
    const foot = document.createElement('div'); foot.className = 'lx-foot';
    const fig = document.createElement('div'); fig.className = 'lx-fig';
    const slFig = $('.slide-fig', ins);
    const says = $$('.say', ins);
    if (slFig) { fig.appendChild(slFig); }
    says.forEach((s, i) => {
      const rob = s.firstElementChild;
      if (rob && !rob.classList.contains('bubble')) { if (i === 0 && !slFig) { while (rob.firstChild) fig.appendChild(rob.firstChild); } rob.remove(); }
      s.classList.add('lx-say');
      if (i === 0) s.insertAdjacentHTML('afterbegin', '<span class="lx-who' + (isCall ? ' call' : '') + '">' + (isCall ? PHONE + 'بلاغ من محل عم حسين' : 'يحيى') + '</span>');
    });
    if (isCall) fig.dataset.who = 'hussein';
    const nav = $('.lesson-nav', ins);
    if (nav) foot.appendChild(nav);
    foot.appendChild(fig);
    ins.appendChild(foot);

    card.appendChild(ins);
    if (stage.children.length) card.appendChild(stage); else card.classList.add('lx-solo');
    if (kind === 'quiz') stage.classList.add('lx-quiz');
    view.dataset.kind = kind;
  }
  function kick(K, kind) {
    return '<div class="lx-kick"><span class="tag lx-tag sig-' + K.sig + '">' + (K.led != null ? '<i class="led ' + K.led + '"></i>' : '') + K.tag + '</span></div>';
  }
  function doneCard(card) {
    card.classList.add('lx-solo', 'lx-donecard');
    const c = $('.complete', card);
    c.classList.add('dboard', 'on-board');
    const rob = c.firstElementChild;
    if (rob && !rob.matches('h2')) rob.remove();
    c.insertAdjacentHTML('afterbegin', '<div class="lx-cast">' + charImg('hussein', 'hold_koshary', 200, 'عم حسين') + '<span class="stamp ok lx-stamp">اتسلم</span>' + charImg('yehia', 'cheer', 180, 'يحيى') + '</div>');
  }

  /* ---------- the bits that keep coming (each pass) ---------- */
  function companions(view) {
    /* js/v3/companion.js already turns SD.robot into the story cast: size it, and give a «بلاغ» to عم حسين */
    $$('img.v3-robot:not(.lx-char)', view).forEach((im) => {
      im.classList.add('char', 'lx-char');
      const fig = im.closest('.lx-fig');
      if (!fig) return;
      im.style.height = '';
      if (fig.dataset.who === 'hussein') { im.src = 'assets/story/hussein/think.png'; im.alt = 'عم حسين'; }
    });
    $$('span.companion', view).forEach((sp) => {
      const m = sp.className.match(/companion-([a-z-]+)/);
      const pose = POSE[(m && m[1]) || 'idle'] || 'idle';
      const inFig = sp.closest('.lx-fig');
      const hussein = inFig && inFig.dataset.who === 'hussein';
      const mm = (sp.getAttribute('style') || '').match(/--ch:\s*(\d+)/), ch = mm ? +mm[1] : 90;
      const h = inFig ? 170 : Math.round(ch * 1.15);
      sp.outerHTML = hussein ? charImg('hussein', 'think', h, 'عم حسين') : charImg('yehia', pose, h, sp.getAttribute('aria-label') || 'يحيى');
    });
  }
  const NEXT = ['#nx', '#slnx', '#snx', '#qn', '#gn'];
  const BACK = ['#pv', '#slpv', '#spv'];
  function buttons(view) {
    $$('.yt-btn:not(.btn)', view).forEach((b) => {
      b.classList.add('btn');
      if (!b.classList.contains('primary')) b.classList.add('paper');
    });
    NEXT.forEach((s) => { const b = $(s, view); if (b && !$('.key', b)) b.insertAdjacentHTML('beforeend', '<span class="key">↵</span>'); });
    $$('.q-opt:not([data-lx])', view).forEach((o) => { o.dataset.lx = '1'; const k = $('.badge', o); if (k) k.className = 'k mono'; });
  }

  /* ---------- decorate ---------- */
  function decorate() {
    const view = $('#app > .view.lesson');
    if (!view) return;
    const info = lessonOfRoute();
    if (!info) return;
    obs.disconnect();
    try {
      view.classList.add('sd', 'lx');
      if (view.classList.contains('g1')) view.classList.add('lx-work');
      const k = bar(view, info);
      if (k) view.dataset.step = k;
      const kind = view.dataset.step || 'slides';
      $$('.lesson-card', view).filter((c) => !dressed(c)).forEach((c) => splitCard(c, $('.complete', c) ? 'done' : kind, view));
      /* js/lessons.js puts the nav after the card: it belongs under the instruction */
      const nav = $(':scope > .lesson-nav', view), foot = $('.lx-foot', view);
      if (nav && foot) foot.insertBefore(nav, foot.firstChild);
      if ($('.complete', view)) { $$('.lx-route li', view).forEach((li) => { li.className = 'done'; const d = $('.dot', li); if (d && !d.firstChild) d.innerHTML = SD.icon('check', 12); }); const l = $('.lx-left', view); if (l) l.innerHTML = '<span class="tag ok">اتسلم</span>'; }
      companions(view);
      buttons(view);
    } finally {
      obs.observe(app, { childList: true, subtree: true });
    }
  }

  let app = null;
  const obs = new MutationObserver(decorate);
  function boot() {
    app = document.getElementById('app');
    if (!app) return;
    obs.observe(app, { childList: true, subtree: true });
    decorate();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  /* keys: Enter / ← = the main button, → = back, 1-3 / A-C = quiz answers */
  document.addEventListener('keydown', (e) => {
    const view = $('#app > .view.lesson.lx');
    if (!view || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    const vis = (b) => b && !b.disabled && b.offsetParent !== null;
    if (e.key === 'Enter' || e.key === 'ArrowLeft') {
      if (e.key === 'Enter' && e.target.closest('button')) return; // a focused button already handles Enter
      const b = NEXT.map((s) => $(s, view)).find(vis);
      if (b) { e.preventDefault(); b.click(); }
    } else if (e.key === 'ArrowRight') {
      const b = BACK.map((s) => $(s, view)).find(vis);
      if (b) { e.preventDefault(); b.click(); }
    } else {
      const i = '123'.indexOf(e.key) >= 0 ? '123'.indexOf(e.key) : 'abc'.indexOf(e.key.toLowerCase());
      if (i < 0) return;
      const o = $('.q-opt[data-i="' + i + '"]', view);
      if (vis(o)) { e.preventDefault(); o.click(); }
    }
  });
})();
