/* v3 «ساعة الذروة»: Build = building عم حسين's shop, mission by mission.
 *
 *   SD.v3.levels   the Build page: a city map with the 7 missions as stations on one line. A finished mission builds its
 *                  stretch of the line (its colour, its stars). Picking a station opens the work order beside the map:
 *                  عم حسين's call, the brief, budget / deadline / traffic, the parts it needs, the 3 stars, one button.
 *   stories        each mission is retold in عم حسين's world (the level's story text is replaced in v3 only).
 *   dressing       the challenge workspace and the Playground keep their engines (js/build.js, js/playground.js);
 *                  this file re-dresses their markup as it renders (ws-top bar, عم حسين's call, the result receipt).
 * Styles: css/v3-build.css. Companion: js/v3/companion.js.
 */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  const meta = document.querySelector('meta[name="sd-version"]');
  if (!meta || meta.content !== 'v3') return;
  SD.v3 = SD.v3 || {};

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PHONE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>';
  const cast = (who, pose, h, cls) => SD.v3.cast ? SD.v3.cast(who, pose, h, cls) : '';
  const TR = { read: 'قراءة', write: 'كتابة', static: 'ملفات ثابتة', upload: 'رفع' };

  /* ---------- the missions, in عم حسين's world ---------- */
  const M = {
    mvp: { ev: 'أول أوردر', line: 'client', icon: 'user', users: 100,
      call: 'يا بشمهندس، عايز الناس تطلب من الموبايل. بس من غير ما تكلفني كتير!',
      story: 'محل عم حسين هيستقبل أول أوردرات أونلاين: حوالي 100 زبون في اليوم، والميزانية على قدها. اللي بيكسب هنا هو اللي ميعقدش الدنيا: أبسط تصميم يوصّل الطلب ويحفظه.',
      win: 'أول أوردر وصل! والفلوس لسه في جيبي.', lose: 'الأوردر مش بيوصل يا بشمهندس… جرّب تاني.' },
    cache: { ev: 'فطار رمضان', line: 'cache', icon: 'cache', users: 10000,
      call: 'قبل المغرب بربع ساعة الموقع بيقف! كله بيفتح المنيو في نفس الدقيقة.',
      story: 'كل زبون بيفتح المنيو، وكل فتحة بتسأل الـ Database نفس السؤال. السيرفر شغال، بس الـ Database هي اللي بتتخنق. المنيو مش بيتغير كل ثانية، يبقى مش لازم نسألها كل مرة.',
      win: 'المنيو بيفتح في ثانية، والناس فطرت في معادها!', lose: 'لسه الموقع بيقف قبل المغرب… الـ Database مخنوقة.' },
    cdn: { ev: 'فرع إسكندرية', line: 'cdn', icon: 'globe', users: 100000,
      call: 'فتحنا فرع إسكندرية، والزباين هناك بيقولوا صور الكشري بتحمّل ببطء!',
      story: 'صور الأطباق تقيلة، والسيرفر في أوروبا، والزباين في إسكندرية والخليج. كل صورة بتسافر مشوار طويل، والسيرفر غرقان في ملفات ثابتة بدل ما يرد على الطلبات.',
      win: 'الصور بتطلع في لحظة، وإسكندرية مبسوطة!', lose: 'الصور لسه بطيئة… الزباين بتقفل التطبيق.' },
    lb: { ev: 'عرض فيسبوك', line: 'lb', icon: 'lb', users: 1000,
      call: 'العرض نزل على فيسبوك والمنيو بياخد دقيقة يفتح!',
      story: 'العرض ضرب، والسيرفر الواحد مش ملاحق في الذروة. شغّل أكتر من نسخة من السيرفر (كل نسخة Container)، ووزّع الطلبات بينهم بـ Load Balancer.',
      win: 'العرض شغال والطلبات بتتوزع. محدش استنى!', lose: 'السيرفر لسه واقع في الذروة… محتاجين إيدين أكتر.' },
    scale: { ev: 'الكل عرف المحل', line: 'db', icon: 'db', users: 500000,
      call: 'الطلبات جاية من كل حتة يا بشمهندس! أوعى المحل يقف.',
      story: 'اسم المحل بقى على كل لسان: آلاف الزباين من مصر والخليج، والسيرفر في أوروبا. محتاج كل اللي اتعلمته مع بعض: Load Balancer وCache وCDN. ولو الـ Database وقعت، المحل كله بيقف.',
      win: 'المحل شغال لكل الناس، حتى لو حاجة وقعت!', lose: 'نقطة واحدة وقعت ووقّعت المحل كله…' },
    upload: { ev: 'فيديو الوصفة', line: 'queue', icon: 'queue', users: 1000000,
      call: 'نزّلت فيديو الوصفة، والزباين بيقولوا الطلب بيعلّق!',
      story: 'عم حسين بقى بيرفع فيديوهات وصفات. كل رفع فيديو بياخد ثواني من السيرفر، والزباين اللي بيطلبوا عادي بقوا يستنوا. الشغل التقيل لازم يتفصل عن الـ API.',
      win: 'الفيديوهات بتترفع على جنب، والأوردرات طايرة!', lose: 'الأوردرات لسه مستنية الفيديو يخلص…' },
    capstone: { ev: 'ليلة العيد', line: 'server', icon: 'trophy', users: 0, finale: true,
      call: 'ليلة العيد: الزحمة ×5، وميزانية، وأعطال. جاهز يا بشمهندس؟',
      story: 'تطبيق المحل الكامل: الزباين بيتفرجوا على فيديوهات الوصفات وبيطلبوا وبيدفعوا، وعم حسين بيرفع فيديوهات جديدة، وبعد كل أوردر بيتبعت إيميل. ليلة العيد الزحمة هتزيد، ولازم التطبيق يكمّل لو component وقع. وعندك ميزانية وdeadline.',
      win: 'عدّت ليلة العيد والمحل ما وقفش! إنت بطل.', lose: 'ليلة العيد صعبة… بس إحنا قدها. جرّب تاني.' },
  };
  SD.v3.MISSIONS = M;
  /* the workspace reads level.story: in v3 it is عم حسين's version */
  const patch = () => (SD.LEVELS || []).forEach((L) => { if (M[L.id] && !L._v3) { L._v3 = true; L.story = M[L.id].story; } });
  patch();

  const code = (i) => 'مهمة ' + String(i + 1).padStart(2, '0');
  const starRow = (n, size) => '<span class="bx-stars">' + [0, 1, 2].map((i) => SD.icon('star', size || 14, i < n ? 'on' : '')).join('') + '</span>';
  /* done (has stars) / now (the first open mission without stars: «دورك») / open (open, not next) / locked */
  const rawState = (i) => (SD.progress.stars[SD.LEVELS[i].id] ? 'done' : SD.levelOpen(i) ? 'open' : 'locked');
  const stateOf = (i) => { const s = rawState(i); if (s !== 'open') return s; for (let k = 0; k < i; k++) if (rawState(k) === 'open') return 'open'; return 'now'; };
  /* station positions on the map (% of the map box; RTL: mission 1 is on the right) */
  const POS = [[90, 70], [76, 32], [62, 68], [48, 30], [34, 68], [20, 32], [8, 66]];
  function lockReason(i) {
    const L = SD.LEVELS[i];
    const miss = L.requires.filter((r) => !SD.compUnlocked(r));
    if (miss.length) {
      const les = SD.LESSONS.find((x) => x.id === SD.COMP[miss[0]].unlock);
      return 'محتاج ' + SD.COMP[miss[0]].label + (les ? ': بيتفتح بدرس «' + les.title + '»' : '') + '.';
    }
    return 'خلص المهمة اللي قبلها الأول.';
  }

  /* ---------- the Build page: the map ---------- */
  let picked = null;
  SD.v3.levels = {
    render(root) {
      patch();
      const Ls = SD.LEVELS;
      const states = Ls.map((_, i) => stateOf(i));
      const doneN = states.filter((s) => s === 'done').length;
      if (picked == null || !Ls[picked]) { const k = states.indexOf('now'); picked = k >= 0 ? k : Math.max(0, Ls.length - 1); }
      const pi = picked, L = Ls[pi], m = M[L.id] || {}, st = states[pi];
      const stars = SD.progress.stars[L.id] || 0;
      const pts = Ls.map((_, i) => POS[i] || [50, 50]);
      const seg = (i) => 'M' + pts[i][0] + ' ' + pts[i][1] + ' L' + pts[i + 1][0] + ' ' + pts[i + 1][1];

      const map =
        '<section class="dboard on-board bx-map" aria-label="خريطة المهمات">' +
          '<svg class="bx-city" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
            [[3, 8, 12, 10], [24, 6, 9, 14], [55, 6, 14, 9], [82, 8, 13, 11], [12, 82, 14, 10], [40, 84, 12, 9], [66, 82, 10, 11], [86, 84, 10, 9], [38, 46, 7, 9], [66, 44, 6, 10]]
              .map((b) => '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '" rx="1.2"/>').join('') +
            Ls.slice(0, -1).map((_, i) => '<path class="bx-trk ' + (states[i] === 'done' ? 'built l-' + (M[Ls[i + 1].id] || {}).line : '') + '" d="' + seg(i) + '"/>').join('') +
          '</svg>' +
          '<div class="bx-map-hd"><span class="t-kicker">BUILD · محل عم حسين</span><b>ابني المحل مهمة مهمة</b></div>' +
          Ls.map((X, i) => {
            const s = states[i], mm = M[X.id] || {}, n = SD.progress.stars[X.id] || 0;
            return '<button class="bx-stop ' + s + (i === pi ? ' picked' : '') + (mm.finale ? ' finale' : '') + '" style="right:' + (100 - pts[i][0]) + '%;top:' + pts[i][1] + '%" data-i="' + i + '" aria-pressed="' + (i === pi) + '">' +
              (s === 'now' ? '<span class="bx-you">' + SD.companionFace(26) + 'دورك</span>' : '') +
              '<span class="stn ' + (mm.line || 'server') + '">' + SD.icon(s === 'locked' ? 'lock' : s === 'done' ? (mm.icon || 'check') : (mm.icon || 'hammer'), 18) + '</span>' +
              '<span class="bx-pl"><span class="mono">' + String(i + 1).padStart(2, '0') + '</span>' + esc(mm.ev || X.title) + '</span>' +
              (s === 'done' ? starRow(n, 12) : '') + '</button>';
          }).join('') +
        '</section>';

      const reqs = L.requires.length ? L.requires.map((r) => { const ok = SD.compUnlocked(r), c = SD.COMP[r];
        return '<span class="tag ' + (ok ? '' : 'dashed') + '">' + SD.icon(ok ? c.icon : 'lock', 14) + esc(c.label) + '</span>'; }).join('') : '<span class="t-small">مفيش: ابدأ بأبسط حاجة.</span>';
      const tr = Object.keys(TR).filter((k) => L.traffic[k] > 0).map((k) => '<span class="tag">' + TR[k] + ' <b class="mono">' + L.traffic[k] + '/s</b></span>').join('');
      const order =
        '<aside class="receipt bx-order" aria-live="polite">' +
          '<div class="bx-ord-hd"><span class="t-kicker">' + code(pi) + ' · ' + esc(m.ev || '') + '</span>' + (st === 'done' ? '<span class="tag ok">' + SD.icon('check', 14) + 'اتبنت</span>' : st === 'now' ? '<span class="tag brand"><i class="led hot blink"></i>دورك</span>' : st === 'open' ? '<span class="tag">مفتوحة</span>' : '<span class="tag dashed">' + SD.icon('lock', 14) + 'مقفولة</span>') + '</div>' +
          '<h2 class="t-h bx-title">' + esc(L.title) + '</h2>' +
          '<div class="bx-callrow">' + cast('hussein', st === 'done' ? 'hold_koshary' : 'think', 120) +
            '<div class="bub call tl bx-call"><span class="who">' + PHONE + 'عم حسين على التليفون</span>' + esc(st === 'done' ? m.win : m.call) + '</div></div>' +
          '<p class="t-body bx-story">' + esc(L.story) + '</p>' +
          '<hr class="rule">' +
          '<div class="bx-facts"><span class="tag brand mono">$' + L.budget + '</span>' + (L.deadlineDays ? '<span class="tag">' + L.deadlineDays + ' يوم</span>' : '') +
            (L.spike > 1 ? '<span class="tag hot">ذروة ×' + L.spike + '</span>' : '') + (L.chaos ? '<span class="tag down">Chaos</span>' : '') + tr + '</div>' +
          '<div class="bx-sub">المكونات اللي هتحتاجها</div><div class="bx-facts">' + reqs + '</div>' +
          '<div class="bx-sub">النجوم</div><ul class="bx-goals">' + (L.stars || []).map((s, i) => '<li class="' + (i < stars ? 'got' : '') + '">' + SD.icon('star', 16, i < stars ? 'on' : '') + esc(s.label) + '</li>').join('') + '</ul>' +
          '<div class="bx-go">' + (st === 'locked'
            ? '<p class="bx-lock">' + SD.icon('lock', 16) + esc(lockReason(pi)) + '</p>'
            : '<button class="btn lg" id="bx-start">' + (stars ? 'العب تاني' : 'ابدأ المهمة') + ' <span class="key">↵</span></button>') + '</div>' +
        '</aside>';

      root.innerHTML =
        '<div class="view sd bx-levels">' +
          '<header class="bx-head">' +
            '<div><span class="t-kicker">ابني · ' + doneN + ' من ' + Ls.length + ' مهمات</span><h1 class="t-hero">المحل بيكبر بإيدك</h1></div>' +
            '<div class="bx-reads"><div class="readout"><span class="k">النجوم</span><span class="v">' + SD.totalStars() + '/' + Ls.length * 3 + '</span></div>' +
              '<button class="receipt bx-pg" data-go="playground"><span class="stn cache">' + SD.icon('spark', 18) + '</span><span><b>ساحة التجارب</b><span class="t-small">Playground: ابني أي حاجة وشوف تقع فين</span></span></button></div>' +
          '</header>' +
          '<div class="bx-grid">' + map + order + '</div>' +
        '</div>';

      root.querySelectorAll('.bx-stop').forEach((b) => (b.onclick = () => {
        picked = +b.dataset.i; SD.sfx(stateOf(picked) === 'locked' ? 'locked' : 'click'); SD.v3.levels.render(root);
      }));
      const start = () => { SD.sfx('click'); SD.go('build/' + L.id); };
      if ($('#bx-start', root)) $('#bx-start', root).onclick = start;
      $('[data-go]', root).onclick = () => { SD.sfx('click'); SD.go('playground'); };
      document.removeEventListener('keydown', SD.v3._lvKey);
      SD.v3._lvKey = (e) => {
        if (location.hash.replace(/^#\/?/, '') !== 'build' || e.target.closest('input,textarea,select')) return;
        if (e.key === 'Enter' && !e.target.closest('button') && $('#bx-start', root)) start();
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { picked = Math.max(0, Math.min(Ls.length - 1, picked + (e.key === 'ArrowLeft' ? 1 : -1))); SD.sfx('tick'); SD.v3.levels.render(root); }
      };
      document.addEventListener('keydown', SD.v3._lvKey);
    },
    destroy() { document.removeEventListener('keydown', SD.v3._lvKey); },
  };

  /* ---------- dressing: the challenge workspace + the Playground ---------- */
  function route() { return location.hash.replace(/^#\/?/, '').split('/'); }
  function dressWs() {
    const view = $('#app > .view');
    if (!view || view.dataset.bx || !$('#ws', view)) return;
    const p = route();
    const isPg = p[0] === 'playground';
    if (!isPg && !(p[0] === 'build' && p[1])) return;
    view.dataset.bx = '1';
    view.classList.add('sd', 'bx', isPg ? 'bx-pgview' : 'bx-ws');
    const top = $('.ws-top', view), h1 = top && $('h1', top);
    if (top) top.classList.add('dboard', 'on-board');
    if (isPg) {
      if (h1) h1.innerHTML = '<span class="t-kicker">PLAYGROUND</span><b>ساحة التجارب</b>';
      const lead = top && $('.muted', top); if (lead) lead.classList.add('bx-lead');
      return;
    }
    const li = SD.LEVELS.findIndex((l) => l.id === p[1]), L = SD.LEVELS[li], m = (L && M[L.id]) || {};
    if (!L) return;
    if (h1) h1.innerHTML = '<span class="t-kicker">' + code(li) + ' · ' + esc(m.ev || '') + '</span><b>' + esc(L.title) + '</b>';
    const bk = $('#bk', view); if (bk) bk.innerHTML = SD.icon('home', 16) + 'الخريطة';
    const sb = $('#storyBox', view);
    if (sb) {
      sb.className = 'bx-storybox';
      sb.innerHTML = cast('hussein', 'think', 110) + '<div class="bub call tr bx-call"><span class="who">' + PHONE + 'عم حسين على التليفون</span><b>' + esc(m.call || '') + '</b><p>' + esc(L.story) + '</p></div>';
    }
  }
  /* buttons the engines make take the theme's look */
  function dressBtns(scope) {
    $$('.yt-btn:not(.btn)', scope).forEach((b) => { b.classList.add('btn', 'sm'); if (!b.classList.contains('primary') && !b.classList.contains('accent')) b.classList.add('paper'); });
  }
  /* the result: a receipt stamped by عم حسين */
  function dressResult(ov) {
    if (ov.dataset.bx || !$('.big-stars', ov)) return;
    const p = route(); if (p[0] !== 'build' || !p[1]) return;
    ov.dataset.bx = '1';
    const L = SD.LEVELS.find((l) => l.id === p[1]), m = (L && M[L.id]) || {};
    const md = $('.modal', ov); if (!md) return;
    const fail = /لسه محتاج شغل/.test(($('h2', md) || {}).textContent || '');
    ov.classList.add('sd', 'bx-res');
    md.classList.add('receipt');
    const rob = $('.v3-robot', md); const holder = rob && rob.parentElement;
    const reaction = '<div class="bx-react">' + cast('hussein', fail ? 'think' : 'hold_koshary', 140) +
      '<div class="bub tl ' + (fail ? 'call' : '') + '"><span class="who">عم حسين</span>' + esc(fail ? m.lose : m.win) + '</div>' +
      '<span class="stamp ' + (fail ? '' : 'ok') + ' bx-stamp">' + (fail ? 'مرتجع' : 'اتسلم') + '</span></div>';
    if (holder && holder !== md) holder.outerHTML = reaction; else md.insertAdjacentHTML('afterbegin', reaction);
    const nx = $('#m-next', md); if (nx) nx.innerHTML = 'المهمة الجاية ' + SD.icon('next', 16);
    const lv = $('#m-lv', md); if (lv) lv.textContent = 'الخريطة';
    dressBtns(md);
  }

  const app = () => document.getElementById('app');
  const obs = new MutationObserver(() => {
    obs.disconnect();
    try {
      dressWs();
      const v = $('#app > .view.bx'); if (v) dressBtns(v);
      $$('body > .overlay').forEach(dressResult);
    } finally { observe(); }
  });
  function observe() { const a = app(); if (a) obs.observe(a, { childList: true, subtree: true }); obs.observe(document.body, { childList: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', observe); else observe();
})();
