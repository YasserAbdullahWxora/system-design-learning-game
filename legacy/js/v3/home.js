/* v3 home «ساعة الذروة»: the dispatch board.
 *   hero    = the current station: عم حسين calls in with its problem, the users counter (story clock), one main button
 *   map     = one metro line from 1 user to 1M (done / now / next), click a station to see its lessons
 *   rail    = the selected station's lessons as order tickets (done = stamped, locked = greyed, next = your turn)
 *   bottom  = readouts (XP, stars, lessons), the three ways to play, and the extras (ملحقات)
 * Uses css/theme-sd.css (scoped .sd) + css/v3.css. Data: js/v3/world.js. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.v3 = SD.v3 || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const IMG = (who, pose, h, alt) => '<img class="char breathe" style="--h:' + h + 'px" src="assets/story/' + who + '/' + pose + '.png" alt="' + esc(alt) + '" draggable="false">';
  const PHONE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>';
  const flap = (n) => '<span class="digits" aria-hidden="true">' + [...SD.WORLD.fmtFull(n)].map((c) => c === ',' ? '<span class="d sep">,</span>' : '<span class="d flip">' + c + '</span>').join('') + '</span>';

  let picked = null; // station shown on the rail (null = the current one)

  SD.v3.home = {
    render(root) {
      const W = SD.WORLD;
      const cur = W.current(), reached = W.usersReached();
      const nl = SD.nextLesson(), pm = SD.openAll() ? null : SD.pendingMission();
      const ld = SD.doneCount(), lt = SD.LESSONS.length;
      const allDone = !nl && !pm;

      /* one state decides the hero: who talks, the poses, the single main action */
      let cta, yPose, hPose, say, sayWho;
      if (pm) {
        cta = { label: 'جرّب المهمة: ' + pm.title, go: 'build/' + pm.id };
        yPose = 'thumbs_up'; hPose = 'present'; sayWho = 'يحيى'; say = 'خلصت الدرس. جرّب الحل بإيدك تحت ضغط حقيقي، وأنا معاك.';
      } else if (nl && !ld) {
        cta = { label: 'ابدأ: ' + nl.title, go: 'lesson/' + nl.id };
        yPose = 'present'; hPose = 'hold_koshary'; sayWho = 'عم حسين'; say = cur.call;
      } else if (nl) {
        cta = { label: 'كمّل: ' + nl.title, go: 'lesson/' + nl.id };
        yPose = 'point'; hPose = 'think'; sayWho = 'عم حسين'; say = cur.call;
      } else {
        cta = { label: 'افتح الـ Playground', go: 'playground' };
        yPose = 'cheer'; hPose = 'face_happy'; sayWho = 'عم حسين'; say = 'المحل بقى شغال لمليون زبون. إنت اللي عملت ده!';
      }
      const isCall = sayWho === 'عم حسين';

      const st = picked || cur;
      const sts = W.stations.map((s) => ({ s, state: W.state(s) }));
      const doneCount = sts.filter((x) => x.state === 'done').length;

      root.innerHTML =
        '<div class="view v3-home sd">' +

        /* ---------- hero: the current station ---------- */
        '<section class="dboard on-board v3-hero">' +
          '<div class="v3-hero-txt">' +
            '<span class="t-kicker">' + esc(cur.code) + ' · ' + (cur.finale ? 'FINALE' : W.fmt(cur.users) + ' USERS') + '</span>' +
            '<h1 class="t-hero">' + (allDone ? 'المحل بقى شغال لمليون' : esc(cur.head)) + '</h1>' +
            '<div class="flap">' + flap(reached) + '<span class="lbl">مستخدم وصلتلهم<b>' + (cur.finale || allDone ? 'المحطة الأخيرة' : 'الجاي: ' + W.fmtFull(cur.users)) + '</b></span></div>' +
            '<div class="v3-cta"><button class="btn lg" data-cta>' + esc(cta.label) + ' <span class="key">↵</span></button>' +
            (SD.profile.level === 'student' && !SD.profile.explore ? '<button class="btn paper sm" id="v3-explore" title="يفتح كل الدروس والمكونات">أنا عايز أستكشف</button>' : '') +
            '<button class="btn paper sm" data-go="intro" title="الحلقة 0: أول أوردر">' + SD.icon('play', 14) + ' الحكاية من الأول</button></div>' +
          '</div>' +
          '<div class="v3-hero-cast">' +
            '<div class="bub ' + (isCall ? 'call' : '') + ' tr v3-say"><span class="who">' + (isCall ? PHONE + 'عم حسين على التليفون' : 'يحيى') + '</span>' + esc(say) + '</div>' +
            IMG('hussein', hPose, 250, 'عم حسين') + IMG('yehia', yPose, 220, 'يحيى') +
          '</div>' +
        '</section>' +

        /* ---------- the map: one metro line ---------- */
        '<section class="dboard on-board v3-map" aria-label="خريطة المحطات">' +
          '<div class="v3-sec-hd"><h2 class="t-h">الخط: من أول زبون لمليون</h2><span class="tag dashed">' + doneCount + ' من ' + W.stations.length + ' محطات</span></div>' +
          '<div class="route" style="--n:' + W.stations.length + '">' +
            '<span class="route-fill" style="width:calc((100% - 5rem) * ' + Math.max(0, Math.min(doneCount, W.stations.length - 1)) + ' / ' + (W.stations.length - 1) + ')"></span>' +
            sts.map(({ s, state }) => '<button class="stop ' + state + (s === st ? ' picked' : '') + '" data-st="' + s.id + '" aria-pressed="' + (s === st) + '">' +
              '<span class="code">' + s.code + '</span>' +
              '<span class="dot">' + SD.icon(state === 'done' ? 'check' : state === 'now' ? s.icon : 'lock', 18) + '</span>' +
              '<span class="users">' + (s.finale ? '∞' : W.fmt(s.users)) + '</span><span class="ev">' + esc(s.ev) + '</span></button>').join('') +
          '</div>' +
          /* the rail: tickets of the picked station */
          '<div class="v3-rail-hd"><span class="t-kicker">' + esc(st.code) + ' · ORDERS</span><b>' + esc(st.head) + '</b></div>' +
          '<div class="rail v3-rail">' + tickets(st, nl, pm) + '</div>' +
        '</section>' +

        /* ---------- readouts + ways to play ---------- */
        '<section class="v3-row">' +
          '<div class="dboard on-board v3-reads">' +
            '<div class="readout ok"><span class="k">XP</span><span class="v">' + SD.progress.xp + '</span></div>' +
            '<div class="readout"><span class="k">النجوم</span><span class="v">' + SD.totalStars() + '/' + SD.LEVELS.length * 3 + '</span></div>' +
            '<div class="readout"><span class="k">الدروس</span><span class="v">' + ld + '/' + lt + '</span></div>' +
          '</div>' +
          way('learn', 'client', 'book', 'تعلّم', 'كل محطة مشكلة عند عم حسين، وحلها بتلعبه بإيدك.') +
          way('build', 'server', 'hammer', 'ابني', 'سيناريو بميزانية وزحمة. ابني التصميم وشغّله.') +
          way('playground', 'cache', 'spark', 'Playground', 'حط الزحمة اللي إنت عايزها وشوف هيقع فين.') +
        '</section>' +

        /* ---------- extras ---------- */
        (W.extras.length ? '<section class="receipt v3-extras"><div class="v3-sec-hd"><h2 class="t-h">ملحقات</h2><span class="t-small">دروس جنب الخط: اختيارية ومش بتقفل حاجة</span></div><div class="v3-ex-list">' +
          W.extras.map((l) => { const i = SD.LESSONS.indexOf(l), done = !!SD.progress.done[l.id], open = SD.lessonOpen(i);
            return '<button class="tag ' + (done ? 'ok' : open ? '' : 'dashed') + '" data-lesson="' + l.id + '">' + SD.icon(done ? 'check' : open ? (l.icon || 'book') : 'lock', 14) + esc(l.title) + '</button>'; }).join('') +
          '</div></section>' : '') +
        '</div>';

      wire(root, cta);
    },
    destroy() { document.removeEventListener('keydown', SD.v3._homeKey); },
  };

  function way(go, line, icon, title, text) {
    return '<button class="receipt v3-way" data-go="' + go + '"><span class="stn ' + line + '">' + SD.icon(icon, 18) + '</span><span><b>' + title + '</b><span class="t-small">' + text + '</span></span></button>';
  }

  /* each lesson of a station is an order ticket */
  function tickets(st, nl, pm) {
    const ls = SD.WORLD.lessonsOf(st);
    if (!ls.length) return '<p class="t-small">مفيش دروس هنا لسه.</p>';
    return ls.map((l, k) => {
      const i = SD.LESSONS.indexOf(l), done = !!SD.progress.done[l.id], open = SD.lessonOpen(i);
      const now = nl && nl.id === l.id, mis = pm && SD.LESSON_MISSION && SD.LESSON_MISSION[l.id] === pm.id;
      const cls = done ? 'done' : now || mis ? 'now' : open ? 'open' : 'locked';
      const rot = [-2, 1.5, -1, 2, -1.5][k % 5];
      return '<button class="ticket receipt v3-ticket ' + cls + '" style="--rot:' + rot + 'deg;--t:' + (done ? 100 : now ? 35 : 0) + '%" data-lesson="' + l.id + '">' +
        '<span class="hd"><span>#' + String(i + 1).padStart(2, '0') + '</span><span>' + (done ? 'اتسلم' : now ? 'دورك' : open ? 'مفتوح' : 'مقفول') + '</span></span>' +
        '<span class="item">' + esc(l.title) + '</span>' +
        (l.need ? '<span class="need">' + esc(l.need) + '</span>' : '') +
        '<span class="timer"><i></i></span>' +
        (done ? '<span class="stamp ok">اتسلم</span>' : '') +
        (mis ? '<span class="stamp hot">مهمة Build</span>' : '') +
        '</button>';
    }).join('');
  }

  function wire(root, cta) {
    root.querySelectorAll('[data-cta]').forEach((b) => (b.onclick = () => { SD.sfx('click'); SD.go(cta.go); }));
    root.querySelectorAll('[data-go]').forEach((el) => (el.onclick = () => { SD.sfx('click'); SD.go(el.dataset.go); }));
    root.querySelectorAll('[data-st]').forEach((b) => (b.onclick = () => {
      picked = SD.WORLD.stations.find((s) => s.id === b.dataset.st) || null;
      SD.sfx('click'); SD.v3.home.render(root);
      const rail = $('.v3-rail-hd', root); if (rail && rail.scrollIntoView) rail.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }));
    root.querySelectorAll('[data-lesson]').forEach((el) => (el.onclick = () => {
      const i = SD.LESSONS.findIndex((x) => x.id === el.dataset.lesson);
      if (!SD.lessonOpen(i)) { SD.sfx('locked'); const r = SD.lockReason(i); SD.toast(r ? r.text : 'الدرس ده لسه مقفول.', 'bad'); return; }
      SD.sfx('click'); SD.go('lesson/' + el.dataset.lesson);
    }));
    const ex = $('#v3-explore', root);
    if (ex) ex.onclick = () => { SD.sfx('unlock'); SD.setExplore(true); };
    /* Enter = the main action (the ↵ hint on the button) */
    document.removeEventListener('keydown', SD.v3._homeKey);
    SD.v3._homeKey = (e) => { if (e.key === 'Enter' && !e.target.closest('input,textarea,button') && location.hash.replace(/^#\/?/, '').split('/')[0] in { '': 1, home: 1 }) { SD.sfx('click'); SD.go(cta.go); } };
    document.addEventListener('keydown', SD.v3._homeKey);
  }
})();
