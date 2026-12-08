/* Build track: level select + workspace (palette, live metrics, goals, simulation, results). */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.views = SD.views || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const TR_LABELS = { read: 'قراءة', write: 'كتابة', static: 'ملفات ثابتة', upload: 'رفع' };

  function starsHtml(n, size) {
    let h = '<span class="stars">';
    for (let i = 0; i < 3; i++) h += SD.icon('star', size || 22, i < n ? 'on' : '');
    return h + '</span>';
  }
  function lessonTitleFor(comp) {
    const l = SD.LESSONS.find((x) => x.id === SD.COMP[comp].unlock);
    return l ? l.title : '';
  }

  /* ---------- Level select ---------- */
  SD.views.levels = {
    render(root) {
      let h = '<div class="view"><div class="page-head"><h1>' + SD.icon('hammer', 30) + ' مستويات Build</h1><span class="badge blue latin">' + SD.totalStars() + '/' + SD.LEVELS.length * 3 + '</span></div>' +
        '<p class="muted">اقرأ السيناريو، ابني التصميم، وشغّله. مفيش تصميم مثالي: كل قرار فيه تمن.</p><div class="levels">';
      SD.LEVELS.forEach((L, i) => {
        const open = SD.levelOpen(i);
        const stars = SD.progress.stars[L.id] || 0;
        h += '<div class="yt-card level ' + (open ? 'open' : 'locked') + '" data-id="' + L.id + '"><div class="n">' + L.n + '</div><h3>' + L.title + '</h3>' +
          '<div class="muted" style="font-weight:700">' + L.sub + '</div>' + starsHtml(stars) +
          '<p style="font-size:.9rem;margin:0">' + L.story + '</p>' +
          '<div class="req"><span class="badge yellow latin">$' + L.budget + '</span>' + L.requires.map((r) => {
            const ok = SD.compUnlocked(r);
            return '<span class="badge ' + (ok ? 'green' : '') + '">' + SD.icon(ok ? SD.COMP[r].icon : 'lock', 12) + SD.COMP[r].label + '</span>';
          }).join('') + '</div>' +
          (open ? '<button class="yt-btn primary" style="align-self:flex-start">' + SD.icon('play', 16) + (stars ? 'العب تاني' : 'ابدأ') + '</button>' : '<div class="badge">' + SD.icon('lock', 12) + 'خلص المستوى اللي قبله</div>') + '</div>';
      });
      root.innerHTML = h + '</div></div>';
      root.querySelectorAll('.level').forEach((el) => (el.onclick = () => {
        if (el.classList.contains('locked')) { SD.sfx('locked'); SD.toast('خلص المستوى اللي قبله الأول.', 'bad'); return; }
        SD.sfx('click');
        SD.go('build/' + el.dataset.id);
      }));
    },
    destroy() {},
  };

  /* ---------- Workspace ---------- */
  SD.views.workspace = {
    render(root, id) {
      const li = SD.LEVELS.findIndex((l) => l.id === id);
      const level = SD.LEVELS[li];
      if (!level) return SD.go('build');
      if (!SD.levelOpen(li)) { SD.sfx('locked'); SD.toast('خلص المستوى اللي قبله الأول.', 'bad'); return SD.go('build'); }
      // students start with the guided first lesson: the empty-page onboarding explains goals, budget and time
      if (!SD.openAll() && SD.LESSONS.some((l) => l.id === 'bigpicture') && !SD.progress.done.bigpicture) {
        SD.toast('ابدأ بدرس «الصورة الكبيرة» الأول، وبعده Build هيبقى جاهز.', 'bad');
        return SD.go('lesson/bigpicture');
      }
      const open = SD.pieceOpen;
      const key = 'sd2:graph:' + level.id;
      let board = null, hintsUsed = 0, lastMet = 0, last = null;
      const self = this;
      let focus = null, closeTour = null;
      this.destroy = () => {
        if (board) board.destroy();
        board = null;
        if (focus) focus.destroy();
        if (closeTour) closeTour(true);
      };

      const tr =Object.keys(TR_LABELS).filter((k) => level.traffic[k] > 0).map((k) => '<span class="chip">' + TR_LABELS[k] + ' <b class="latin">' + level.traffic[k] + '/s</b></span>').join('');
      const H = SD.guide.helpHtml;
      const detailsDefault = SD.openAll();
      let detailsOn = detailsDefault;
      try { const v = localStorage.getItem('sd2:ui:details'); if (v != null) detailsOn = v === '1'; } catch (e) {}
      root.innerHTML =
        '<div class="view"><div class="ws-top"><button class="yt-btn sm" id="bk">' + SD.icon('home', 16) + 'المستويات</button><h1>المستوى ' + level.n + ': ' + level.title + '</h1>' +
        '<span class="badge yellow latin">$' + level.budget + '</span>' + (level.deadlineDays ? '<span class="badge latin">' + level.deadlineDays + ' يوم</span>' : '') +
        (level.spike > 1 && open('peak') ? '<span class="badge" id="bPeak">ذروة x' + level.spike + '</span>' : '') + (level.chaos && open('chaos') ? '<span class="badge red" id="bChaos">Chaos</span>' : '') + (level.farMs && open('geo') ? '<span class="badge" id="bGeo">مستخدمين بعيد</span>' : '') +
        '<span style="margin-inline-start:auto;display:flex;gap:.4rem;flex-wrap:wrap;align-items:center">' + tr +
        '</span></div>' +
        '<div class="yt-card story" id="storyBox">' + SD.robot('think', 56) + '<div><b class="story-k">السيناريو</b><p>' + level.story + '</p></div></div>' +
        '<div class="ws" id="ws">' +
        /* left column: status first (budget, time, goals, top warning), everything else behind "details" */
        '<div class="col-metrics"><div class="status-row"><div class="yt-card panel budget-card ok" id="budgetCard" data-piece="budget"></div>' +
        '<div class="yt-card panel budget-card ok" id="timeCard" data-piece="time"></div></div>' +
        '<details class="yt-card panel story-mini"><summary>السيناريو</summary><p>' + level.story + '</p></details>' +
        '<div class="yt-card panel goals-panel" id="goalsPanel" data-piece="goals"><h3>' + SD.icon('flag', 18) + 'المتطلبات: هدفك في المستوى ده' + H('goals') + '</h3><p class="panel-sub">لما كل المربعات تبقى خضرا، دوس Run.</p><div id="goals"></div></div>' +
        '<div class="topwarn" id="topWarn" hidden></div>' +
        '<button class="details-btn" id="detailsBtn" type="button" aria-expanded="' + detailsOn + '" aria-controls="details"></button>' +
        '<div id="details"' + (detailsOn ? '' : ' hidden') + '>' +
        '<div class="yt-card panel" id="metsPanel" data-piece="metrics"><h3>' + SD.icon('spark', 18) + 'المقاييس (بتتحدث لايف)' + H('metrics') + '</h3><p class="panel-sub">كل رقم بيقولك حاجة عن تصميمك.</p><div id="spof"></div><div id="mets"></div></div>' +
        (open('warnings') ? '<div class="yt-card panel" id="warnPanel" data-piece="warnings"><h3>' + SD.icon('warn', 18) + 'ملاحظات' + H('warnings') + '</h3><div class="warns" id="warns"></div></div>' : '') +
        '</div></div>' +
        '<div class="col-board yt-card board-wrap" id="boardWrap"><div class="board-bar"><b>' + SD.icon('hammer', 16) + ' Board</b><button class="gprog" id="gprog" title="روح للأهداف"></button><span class="bud-chip" id="bbud" title="ميزانية العميل"></span><span class="bud-chip" id="btime" title="وقت البناء"></span><span class="spacer"></span>' +
        '<button class="yt-btn sm" id="zoom">' + SD.icon('expand', 14) + '<span>تكبير</span></button>' +
        '<button class="yt-btn sm" id="clr">' + SD.icon('reset', 14) + 'مسح الكل</button><button class="yt-btn sm accent" id="run">' + SD.icon('play', 14) + 'شغّل Run</button></div><div id="bhost"></div></div>' +
        '<div class="col-pal"><div class="yt-card panel" id="palPanel"><h3>' + SD.icon('app', 18) + 'Components' + H('palette') + '</h3><div class="palette" id="pal"></div>' +
        '<button class="locked-line" id="lockedLine" type="button" hidden></button><div class="palette locked-list" id="palLocked" hidden></div><div class="tip" id="tip"></div></div>' +
        '<div class="yt-card panel" id="hintPanel" data-piece="hints"><h3>' + SD.icon('bulb', 18) + 'تلميحات' + H('hints') + '</h3><div class="hint-box" id="hintbox"></div><div class="hint-btns"><button class="yt-btn sm" id="hint">' + SD.icon('bulb', 14) + 'تلميح <span class="latin" id="hc">(0/3)</span></button>' +
        '<button class="yt-btn sm accent" id="sol" style="display:none">' + SD.icon('book', 14) + 'اعرض حل مقترح</button></div></div></div></div></div>';

      /* details toggle (summary first, the rest on demand) */
      const detailsEl = $('#details'), detailsBtn = $('#detailsBtn');
      function paintDetailsBtn() {
        detailsBtn.setAttribute('aria-expanded', String(!detailsEl.hidden));
        detailsBtn.innerHTML = SD.icon('spark', 14) + (detailsEl.hidden ? 'التفاصيل: المقاييس والملاحظات ▾' : 'إخفاء التفاصيل ▴');
      }
      function setDetails(on, remember) {
        detailsEl.hidden = !on;
        paintDetailsBtn();
        if (remember) { try { localStorage.setItem('sd2:ui:details', on ? '1' : '0'); } catch (e) {} }
      }
      detailsBtn.onclick = () => { SD.sfx('click'); setDetails(detailsEl.hidden, true); };
      paintDetailsBtn();

      const tip = $('#tip');
      const DEFAULT_TIP = 'اسحب component على الـ board أو اضغط عليه علشان يتضاف. علشان توصّل: اسحب الدايرة الزرقا اللي بتظهر على الـ component ناحية التاني. اضغط على الخط علشان تمسحه. الأدوات تحت الـ board (اضغط ? للاختصارات).';
      tip.textContent = DEFAULT_TIP;

      board = new SD.Board($('#bhost'), {
        mode: 'edit', tools: 'full', traffic: level.traffic, farMs: level.farMs,
        emptyText: 'اسحب الـ components هنا<br><span style="font-size:.85rem">ابدأ من المستخدم ووصّله</span>',
        onChange: (g) => { save(g); update(); },
        onToast: (t, k) => SD.toast(t, k),
      });
      SD.activeBoard = board;
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(key)); } catch (e) {}
      if (saved && saved.nodes && saved.nodes.every((n) => SD.COMP[n.type])) board.setGraph(saved);
      else board.setGraph({ nodes: [{ id: 'client', type: 'client', x: 20, y: 225 }], edges: [] });
      function save(g) {
        try { localStorage.setItem(key, JSON.stringify({ nodes: g.nodes, edges: g.edges, stickies: g.stickies })); } catch (e) {}
      }

      /* palette: unlocked components first; the locked ones collapse into one line (tap to see which lesson opens each) */
      const pal = $('#pal'), palLocked = $('#palLocked'), lockedLine = $('#lockedLine');
      const newComps = new Set(SD.newComps());
      SD.PALETTE.forEach((t) => {
        const c = SD.COMP[t];
        const ok = SD.compUnlocked(t);
        const b = document.createElement('div');
        b.className = 'pitem cat-' + c.cat + (ok ? '' : ' locked') + (newComps.has(t) ? ' is-new' : '');
        b.dataset.t = t;
        b.innerHTML = '<span class="pi">' + SD.icon(ok ? c.icon : 'lock', 20) + '</span><span><b>' + c.label + '</b><small>$' + c.cost + '</small></span>' + (newComps.has(t) ? SD.ui.newBadge : '');
        (ok ? pal : palLocked).appendChild(b);
        b.addEventListener('mouseenter', () => showTip(t));
        b.addEventListener('pointerdown', (e) => palDown(e, t, ok));
      });
      if (palLocked.children.length) {
        const paintLocked = () => { lockedLine.innerHTML = SD.icon('lock', 14) + '+' + palLocked.children.length + ' components بتتفتح بالدروس ' + (palLocked.hidden ? '▾' : '▴'); };
        lockedLine.hidden = false;
        lockedLine.onclick = () => { SD.sfx('click'); palLocked.hidden = !palLocked.hidden; paintLocked(); };
        paintLocked();
      }
      function showTip(t) {
        const c = SD.COMP[t];
        const ok = SD.compUnlocked(t);
        tip.innerHTML = '<b>' + c.label + '</b> <span class="latin">($' + c.cost + ' · ' + c.days + ' يوم)</span><br>' + c.desc + (c.con ? '<br><span class="muted">العيب: ' + c.con + '</span>' : '') +
          (ok ? '' : '<br><button class="yt-btn sm accent" id="gl" style="margin-top:.4rem">' + SD.icon('book', 14) + 'افتحه بدرس ' + lessonTitleFor(t) + '</button>');
        const g = $('#gl');
        if (g) g.onclick = () => { SD.sfx('click'); SD.go('lesson/' + c.unlock); };
      }
      function palDown(e, t, ok) {
        if (board.running) return;
        if (!ok) { SD.sfx('locked'); showTip(t); return; }
        SD.paletteDrag(e, t, board);
      }

      /* metrics panel */
      const MET_HELP = {
        Performance: 'سرعة الرد ونسبة نجاح الطلبات',
        Scalability: 'لسه عندك مساحة تستحمل حمل أكبر؟',
        Availability: 'هل الموقع يفضل شغال لو حاجة وقعت؟',
        'Separation of concerns': 'كل نوع شغل في مكانه (ملفات، رفع، قراءة)',
        Maintainability: 'سهولة فهم التصميم وصيانته',
        Complexity: 'كل ما قل كان أحسن: عدد الأجزاء والوصلات',
        Cost: 'إجمالي التكلفة مقابل الميزانية',
      };
      function metricRow(label, val, cls, txt) {
        return '<div class="metric m-' + cls + '" title="' + (MET_HELP[label] || '') + '"><div class="row"><span>' + label + '</span><span class="latin">' + (txt == null ? val : txt) + '</span></div><div class="progress"><i style="width:' + clamp(val, 0, 100) + '%"></i></div><small class="mhelp">' + (MET_HELP[label] || '') + '</small></div>';
      }
      const hi = (v) => (v >= 70 ? 'good' : v >= 40 ? 'warn' : 'bad');
      /* budget: always visible next to the canvas (card + chip in the board bar), palette marks what no longer fits */
      let wasOver = false, wasLate = false;
      function budget(cost, days) {
        const B = level.budget, over = cost > B;
        const bc = SD.ui.budget(cost, B);
        $('#budgetCard').className = 'yt-card panel budget-card ' + bc.cls;
        $('#budgetCard').innerHTML = bc.html;
        const tc = SD.ui.time(days, level.deadlineDays);
        $('#timeCard').className = 'yt-card panel budget-card ' + tc.cls;
        $('#timeCard').innerHTML = tc.html;
        const chip = $('#bbud');
        chip.className = 'bud-chip ' + (bc.cls === 'ok' ? '' : bc.cls);
        chip.textContent = '$' + cost + ' / $' + B;
        const tchip = $('#btime');
        tchip.className = 'bud-chip ' + (tc.cls === 'ok' ? '' : tc.cls);
        tchip.textContent = days + (level.deadlineDays ? ' / ' + level.deadlineDays : '') + ' يوم';
        if (over && !wasOver) { SD.sfx('error'); SD.toast('عديت ميزانية العميل ($' + B + ').', 'bad'); }
        if (tc.over && !wasLate) { SD.sfx('error'); SD.toast('عديت الـ deadline (' + level.deadlineDays + ' يوم).', 'bad'); }
        wasOver = over; wasLate = tc.over;
        root.querySelectorAll('.pitem').forEach((el) => el.classList.toggle('unaff', !over && cost + SD.COMP[el.dataset.t].cost > B));
      }
      function update() {
        const G = board.getGraph();
        const m = SD.evaluate(G, level);
        last = m;
        const real = G.nodes.length > 1;
        $('#spof').innerHTML = !open('spof') ? '' : '<div class="spof-box ' + (!real || m.base.success < 0.05 ? '' : m.spof === 0 ? 'zero' : 'some') + '"><span class="big">' + (real && m.base.success >= 0.05 ? m.spof : '-') + '</span><span>نقاط ضعف<br>(SPOF)</span></div>';
        const cx = m.complexity;
        // each metric appears with the lesson that explains it (complexity and cost are there from the start)
        $('#mets').innerHTML =
          (open('latency') ? metricRow('Performance', m.performance, hi(m.performance)) : '') +
          (open('bottleneck') ? metricRow('Scalability', m.scalability, hi(m.scalability)) : '') +
          (open('spof') ? metricRow('Availability', m.availability, hi(m.availability)) : '') +
          (open('warnings') ? metricRow('Separation of concerns', m.soc, hi(m.soc)) + metricRow('Maintainability', m.maintainability, hi(m.maintainability)) : '') +
          metricRow('Complexity', cx, cx <= 35 ? 'good' : cx <= 60 ? 'warn' : 'bad') +
          metricRow('Cost', Math.min(100, (m.cost / level.budget) * 100), m.cost <= level.budget ? 'good' : 'bad', '$' + m.cost + ' / $' + level.budget);
        $('#goals').innerHTML = m.goals.map((g) => '<div class="goal ' + (g.ok ? 'ok' : '') + '"><span class="box">' + (g.ok ? SD.icon('check', 14) : '') + '</span><span>' + g.label + '</span><span class="v">' + g.value + '</span></div>').join('');
        const gm = m.goals.filter((g) => g.ok).length;
        const gp = $('#gprog');
        gp.innerHTML = SD.icon(m.goalsMet ? 'check' : 'flag', 14) + 'الأهداف <b class="latin">' + gm + '/' + m.goals.length + '</b>';
        gp.classList.toggle('all', !!m.goalsMet);
        $('#run').classList.toggle('ready', !!m.goalsMet);
        budget(m.cost, m.buildDays);
        const w = m.warnings;
        // only the most serious warning stays in view; the rest sit in "details"
        const ord = { bad: 0, warn: 1, info: 2 }, top = w.slice().sort((x, y) => ord[x.sev] - ord[y.sev])[0], tw = $('#topWarn');
        tw.hidden = !top || !open('warnings');
        if (top) {
          tw.className = 'topwarn ' + top.sev;
          tw.innerHTML = SD.icon(top.sev === 'info' ? 'bulb' : 'warn', 16) + '<span>' + top.text + '</span>' + (w.length > 1 ? '<button type="button" class="topwarn-more" id="twMore">+' + (w.length - 1) + '</button>' : '');
          const mo = $('#twMore'); if (mo) mo.onclick = () => { SD.sfx('click'); setDetails(true, true); const wp = $('#warnPanel'); if (wp) wp.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
          tw.onmouseenter = () => board.highlight(top.ids);
          tw.onmouseleave = () => board.highlight([]);
        }
        if ($('#warns')) $('#warns').innerHTML = w.length ? w.map((x, i) => '<div class="warn ' + x.sev + '" data-i="' + i + '">' + SD.icon(x.sev === 'info' ? 'bulb' : 'warn', 16) + '<span>' + x.text + '</span></div>').join('') : '<div class="muted" style="font-size:.85rem;font-weight:700">مفيش ملاحظات. ابدأ ابني.</div>';
        root.querySelectorAll('.warn[data-i]').forEach((el) => {
          const ids = w[+el.dataset.i].ids;
          el.onmouseenter = () => board.highlight(ids);
          el.onmouseleave = () => board.highlight([]);
        });
        const met = m.goals.filter((g) => g.ok).length;
        if (met > lastMet) { SD.sfx('goal'); if (m.goalsMet) SD.toast('كل الأهداف اتحققت. دوس Run وجرب تصميمك.', 'good'); }
        lastMet = met;
        board.paint(m);
      }
      update();

      /* hints */
      function drawHint() {
        const box = $('#hintbox');
        $('#hc').textContent = '(' + hintsUsed + '/3)';
        box.innerHTML = hintsUsed ? SD.robot('think', 44) + '<div class="bubble">' + level.hints[hintsUsed - 1] + '</div>' : '<div class="muted" style="font-size:.85rem;font-weight:700">محتاج مساعدة؟ دوس تلميح.</div>';
        $('#hint').disabled = hintsUsed >= 3;
      }
      let failedRuns = 0;
      function maybeOfferSolution() { if (level.solution && (hintsUsed >= 3 || failedRuns >= 1)) $('#sol').style.display = ''; }
      $('#hint').onclick = () => { if (hintsUsed < 3) { hintsUsed++; SD.sfx('hint'); drawHint(); maybeOfferSolution(); } };
      $('#sol').onclick = () => {
        if (board.running) return;
        if (board.getGraph().nodes.length > 1 && !window.confirm('ده هيستبدل تصميمك الحالي بحل مقترح. تكمل؟')) return;
        board.setGraph({ nodes: level.solution.nodes, edges: level.solution.edges }, true);
        board.changed();
        SD.sfx('unlock');
        SD.toast('ده حل مقترح. اتفرج عليه وافهم ليه شغال، وبعدين دوس Run.', 'good');
      };
      drawHint();

      $('#bk').onclick = () => { SD.sfx('click'); SD.go('build'); };
      $('#clr').onclick = () => { if (!board.running) board.clear(); };
      $('#gprog').onclick = () => {
        const gp = $('#goalsPanel');
        gp.scrollIntoView({ block: 'center', behavior: 'smooth' });
        gp.classList.remove('flash'); void gp.offsetWidth; gp.classList.add('flash');
      };

      /* zoom the board: palette moves on top, board takes the full width and more height */
      focus = SD.makeFocus($('#ws'), $('#zoom'));

      /* onboarding tour (SD.guide engine): highlights each area and explains it. Steps with a missing element are skipped. */
      const TOUR_KEY = 'sd2:tour:v2';
      const PH = SD.PIECE_HELP;
      function startTour() {
        if (closeTour) closeTour(true);
        const steps = [
          { sel: '#storyBox', mood: 'think', title: 'السيناريو', text: 'ده بيحكيلك الموقف: حجم المستخدمين، المشكلة، والميزانية. اقراه الأول علشان تعرف بتحل ايه.' },
          { sel: '#goalsPanel', mood: 'happy', title: 'الأهداف: ده المطلوب منك', text: 'كل مربع هدف. لما كلهم يبقوا أخضر تبقى كسبت المستوى. بيتحدثوا لايف وإنت بتبني، وفي الآخر بتاخد نجوم على اللي زيادة.' },
          PH.budget,
          PH.time,
          { sel: '#metsPanel', mood: 'think', title: 'المقاييس', text: 'دي لوحة العدادات لتصميمك: السرعة، الاعتمادية، التعقيد، التكلفة. و SPOF هو عدد نقط الضعف: أي حاجة لو وقعت الموقع يقف. حاول تنزلها.' },
          { sel: '#palPanel', mood: 'happy', title: 'الـ Components', text: 'اسحب أي component من هنا وسيبه على الـ board (أو دوس عليه مرة). لو واحد مقفول، هتلاقي زرار يوديك للدرس اللي بيفتحه.' },
          { sel: '#boardWrap', mood: 'think', title: 'الـ Board: ابني هنا', text: 'وصّل المكونات: اسحب المربع الأزرق اللي بيظهر على الـ component ناحية التاني. دوس على أي خط علشان تمسحه. وزرار "تكبير" بيوسّع الـ board لو الشغل ضاق.' },
          { sel: '#run', mood: 'happy', title: 'شغّل Run', text: 'لما تخلص دوس Run: هتشوف الـ traffic بيمشي في تصميمك، وبعدين ذروة ضغط، وممكن Chaos Monkey يضرب component. لو علقت، التلميحات تحت وفيها حل مقترح.' },
        ].map((x) => Object.assign({ optional: true }, x));
        const g = SD.guide.run(steps, { seenKey: TOUR_KEY, endLabel: 'يلا نبني!', onEnd: (fin, silent) => { closeTour = null; if (!silent) setTimeout(() => { if (board && !closeTour) startMiniTour(); }, 400); } });
        closeTour = (silent) => g.end(silent);
      }
      SD.pageGuide = () => startTour(); // the header's «أعد التوجيه» button
      /* NEW pieces/components unlocked by lessons the learner finished: a badge + one short spotlight each, shown once */
      const BADGE_AT = { spof: '#metsPanel h3', warnings: '#warnPanel h3', latency: '#metsPanel h3', bottleneck: '#metsPanel h3', peak: '#bPeak', geo: '#bGeo', chaos: '#bChaos' };
      const newPieces = () => Object.keys(SD.PIECE_HELP).filter((n) => SD.isNewPiece(n));
      newPieces().forEach((n) => {
        const el = BADGE_AT[n] && $(BADGE_AT[n]);
        if (el && !el.querySelector('.new-badge')) el.insertAdjacentHTML('beforeend', SD.ui.newBadge);
      });
      function startMiniTour() {
        const pcs = newPieces(), cps = SD.newComps();
        if (!pcs.length && !cps.length) return;
        const seenSel = new Set(), steps = [];
        cps.forEach((t) => {
          const c = SD.COMP[t];
          steps.push({ sel: '#pal .pitem[data-t="' + t + '"]', mood: 'happy', arrow: true, optional: true, title: 'جديد: ' + c.label, text: c.desc + (c.con ? ' العيب: ' + c.con : '') });
        });
        pcs.forEach((n) => {
          const h = SD.PIECE_HELP[n];
          if (seenSel.has(h.sel)) return;
          seenSel.add(h.sel);
          steps.push(Object.assign({}, h, { arrow: true, optional: true, title: 'جديد: ' + h.title, before: h.details ? () => setDetails(true, false) : null }));
        });
        SD.guide.run(steps, {
          endLabel: 'فهمت', keepScroll: true,
          onEnd: () => {
            SD.markSeen(pcs.concat(cps.map((t) => 'c:' + t)));
            root.querySelectorAll('.new-badge').forEach((b) => b.remove());
            root.querySelectorAll('.pitem.is-new').forEach((b) => b.classList.remove('is-new'));
          },
        });
      }
      let seen = false;
      try { seen = !!localStorage.getItem(TOUR_KEY); } catch (e) {}
      if (!seen) setTimeout(() => { if (board && !closeTour) startTour(); }, 500);
      else setTimeout(() => { if (board && !closeTour && !SD.guide.active) startMiniTour(); }, 700);

      /* run */
      $('#run').onclick = () => {
        if (board.running) return;
        const G = board.getGraph();
        if (G.nodes.length < 2 || !G.edges.length) { SD.sfx('error'); SD.toast('ابني تصميم الأول: وصّل المستخدم بحاجة.', 'bad'); return; }
        const full = SD.fullRun(G, level);
        $('#ws').classList.add('running');
        $('#run').disabled = true; $('#clr').disabled = true;
        board.run(level, full, {
          onEnd: (aborted) => {
            $('#ws').classList.remove('running');
            $('#run').disabled = false; $('#clr').disabled = false;
            board.layer.querySelectorAll('.node').forEach((n) => n.classList.remove('dead', 'over'));
            update();
            if (aborted) { SD.toast('اتوقفت المحاكاة.'); return; }
            result(full);
          },
        });
      };

      function result(m) {
        const prev = SD.progress.stars[level.id] || 0;
        const gain = SD.saveLevel(level.id, m.starCount);
        if (!m.goalsMet) { failedRuns++; SD.recordFail(level.id); maybeOfferSolution(); }
        const next = SD.LEVELS[li + 1];
        // the lesson this level is the mission of, and the lesson after it (what the student does next)
        const missionLesson = SD.LESSONS.find((x) => SD.LESSON_MISSION[x.id] === level.id);
        const nlIdx = missionLesson ? SD.LESSONS.indexOf(missionLesson) + 1 : -1;
        const nextLesson = nlIdx > 0 && SD.LESSONS[nlIdx] && !SD.openAll() && SD.lessonOpen(nlIdx) ? SD.LESSONS[nlIdx] : null;
        const fail = !m.goalsMet;
        const failing = m.goals.filter((g) => !g.ok);
        let why;
        if (fail) {
          const bad = m.warnings.filter((w) => w.sev !== 'info').slice(0, 3).map((w) => '<li>' + w.text + '</li>').join('');
          why = '<b>ليه لسه؟</b> مش متحقق: ' + failing.map((g) => g.label).join('، ') + '.' + (bad ? '<ul style="margin:.4rem 0 0;padding-inline-start:1.2rem">' + bad + '</ul>' : '');
        } else why = '<b>الدرس:</b> ' + level.lesson;
        const chaosTxt = m.victim && m.chaos ? '<tr><td>Chaos Monkey ضرب ' + SD.COMP[last.base ? G_type(m.victim) : 'app'].label + '</td><td>نجاح ' + Math.round(m.chaos.success * 100) + '%</td></tr>' : '';
        function G_type(vid) { const n = board.nodeById(vid); return n ? n.type : 'app'; }
        const ov = document.createElement('div');
        ov.className = 'overlay';
        ov.innerHTML = '<div class="modal"><h2>' + SD.icon(fail ? 'warn' : 'trophy', 30) + (fail ? 'لسه محتاج شغل' : m.starCount === 3 ? 'ممتاز! 3 نجوم' : 'نجحت!') + '</h2>' +
          '<div style="text-align:center">' + SD.robot(fail ? 'angry' : m.starCount === 3 ? 'celebrate' : 'happy', 84) + '</div>' +
          '<div class="big-stars">' + [0, 1, 2].map((i) => SD.icon('star', 54, m.stars[i] ? 'on' : '').replace('<svg ', '<svg style="animation-delay:' + (0.3 + i * 0.35) + 's" ')).join('') + '</div>' +
          '<table class="res-table"><tr><td>نجاح الطلبات وقت الذروة</td><td>' + Math.round(m.peak.success * 100) + '%</td></tr><tr><td>متوسط الـ latency</td><td>' + (m.peak.latency > 9000 ? '--' : Math.round(m.peak.latency) + 'ms') + '</td></tr>' +
          '<tr><td>نقاط الضعف (SPOF)</td><td>' + m.spof + '</td></tr><tr><td>التكلفة</td><td>$' + m.cost + ' / $' + level.budget + '</td></tr>' + chaosTxt + '</table>' +
          '<div class="star-rows">' + level.stars.map((s, i) => '<div class="star-row ' + (m.stars[i] ? 'ok' : '') + '">' + SD.icon(m.stars[i] ? 'check' : 'star', 16) + s.label + '</div>').join('') + '</div>' +
          '<div class="lesson-txt">' + why + '</div>' +
          (gain ? '<p style="text-align:center;font-weight:800"><span class="latin">+' + gain + ' XP</span></p>' : '') +
          '<div class="modal-actions"><button class="yt-btn" id="m-retry">' + SD.icon('reset', 16) + 'عدّل وجرب تاني</button>' +
          (fail && SD.canSkipMission(level.id) ? '<button class="yt-btn accent" id="m-skip" title="يفتح الدرس التالي من غير نجوم">' + SD.icon('next', 16) + 'اتخطى المهمة وكمّل</button>' : '') +
          (!fail && nextLesson ? '<button class="yt-btn primary" id="m-nl">كمّل الدرس التالي: ' + nextLesson.title + '</button>' : '') +
          (!fail && next ? '<button class="yt-btn primary" id="m-next">المستوى التالي ' + SD.icon('next', 16) + '</button>' : '') +
          '<button class="yt-btn" id="m-lv">المستويات</button></div></div>';
        document.body.appendChild(ov);
        SD.sfx(fail ? 'fail' : 'win');
        if (!fail) m.stars.forEach((s, i) => { if (s) setTimeout(() => SD.sfx('star', i), 400 + i * 350); });
        if (m.starCount === 3) SD.confetti();
        const close = () => ov.remove();
        $('#m-retry', ov).onclick = () => { SD.sfx('click'); close(); };
        if ($('#m-skip', ov)) $('#m-skip', ov).onclick = () => { SD.sfx('click'); if (SD.skipMission(level.id)) { close(); SD.toast('اتخطيت المهمة. الدرس التالي اتفتح.', 'good'); SD.go('learn'); } };
        if ($('#m-nl', ov)) $('#m-nl', ov).onclick = () => { SD.sfx('click'); close(); SD.go('lesson/' + nextLesson.id); };
        if ($('#m-next', ov)) $('#m-next', ov).onclick = () => { SD.sfx('click'); close(); SD.go('build/' + next.id); };
        $('#m-lv', ov).onclick = () => { SD.sfx('click'); close(); SD.go('build'); };
        ov.addEventListener('pointerdown', (e) => { if (e.target === ov) close(); });
      }
    },
    destroy() {},
  };
})();
