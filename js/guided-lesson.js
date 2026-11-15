/* Lesson 1 "الصورة الكبيرة": the hand-held onboarding on an EMPTY page (v2).
 *
 * Screens: intro (what is system design) -> work (the page fills up one piece at a time, the robot points at each piece) -> quiz -> done.
 * Leaving in the middle restarts the lesson from the beginning: no step state is persisted, only completion.
 * Built on SD.guide (gated steps: the learner must DO the thing, then the guide moves on by itself).
 */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.views = SD.views || {};
  const $ = (s, r) => (r || document).querySelector(s);

  /* the scenario of this lesson: requirements are numbers (F = functional, NF = non-functional) and two constraints (budget, time) */
  const L1 = {
    traffic: { static: 10, read: 30, write: 5, upload: 0 }, spike: 1.5, chaos: false, farMs: 0, budget: 300, deadlineDays: 10, stars: [],
    goals: [
      { id: 'f1', tag: 'F', label: 'المستخدم يقدر يحجز (الطلب يوصل للـ Database)', test: (m) => m.base.success >= 0.99, show: (m) => Math.round(m.base.success * 100) + '%' },
      { id: 'n1', tag: 'NF', label: 'السرعة: الرد في أقل من 300ms (p95)', test: (m) => m.peak.latency <= 300, show: (m) => (m.peak.latency > 9000 ? '--' : Math.round(m.peak.latency) + 'ms') },
      { id: 'n2', tag: 'NF', label: 'متاح 99.9%: مفيش نقطة ضعف (SPOF)', test: (m) => m.spof === 0, show: (m) => m.spof + ' SPOF' },
    ],
  };
  const ACTS = ['مقدمة', 'الـ baseline', 'المتطلبات', 'التكلفة', 'المقايضات', 'الوقت', 'اختبار'];

  SD.views.guidedLesson = {
    render(root, id) {
      const idx = SD.LESSONS.findIndex((l) => l.id === id);
      const L = SD.LESSONS[idx];
      if (!L) return SD.go('learn');
      if (!SD.lessonOpen(idx)) { SD.sfx('locked'); SD.toast('خلص الدرس اللي قبله الأول.', 'bad'); return SD.go('learn'); }

      let screen = 'intro', act = 0, board = null, guide = null, finished = false;
      const ctx = { ran: false, runStarted: false, narrate: false, phase: -1, showSpof: false, tradeMax: 1 };
      this.destroy = () => { if (guide) guide.end(true); guide = null; if (board) board.destroy(); board = null; };

      const say = (mood, text) => '<div class="say"><div>' + SD.robot(mood, 76) + '</div><div class="bubble"><p>' + text + '</p></div></div>';
      function top() {
        return '<div class="lesson-top"><button class="yt-btn sm" id="bk">' + SD.icon('home', 16) + 'المسار</button>' +
          '<div class="steps" title="' + ACTS[act] + '">' + ACTS.map((_, i) => '<i class="' + (i < act ? 'done' : i === act ? 'cur' : '') + '"></i>').join('') + '</div>' +
          '<span class="badge yellow">' + ACTS[act] + '</span></div>';
      }
      function bindBack() {
        $('#bk', root).onclick = () => {
          SD.sfx('click');
          // no saved state: leaving in the middle means starting over
          if ((screen === 'work' || screen === 'quiz') && !finished && !window.confirm('لو خرجت دلوقتي هتبدأ الدرس من الأول. تكمل؟')) return;
          SD.go('learn');
        };
      }

      /* ---------- act 1: what is system design ---------- */
      function restart() {
        if (guide) guide.end(true);
        guide = null;
        if (board) { board.destroy(); board = null; }
        finished = false;
        Object.assign(ctx, { ran: false, runStarted: false, narrate: false, phase: -1, showSpof: false, tradeMax: 1 });
        intro();
      }
      SD.pageGuide = () => { if (screen === 'intro' || finished || window.confirm('هتبدأ الدرس من الأول. تكمل؟')) { SD.sfx('click'); restart(); } };

      /* ---------- act 1: a short slide deck (visual, a little interactive, no walls of text) ---------- */
      const NODE = {
        user: { icon: 'user', label: 'المستخدم', cat: 'edge' },
        app: { icon: 'app', label: 'API Server', cat: 'compute' },
        db: { icon: 'db', label: 'Database', cat: 'data' },
      };
      const node = (k, label, size) => '<div class="sl-node cat-' + NODE[k].cat + '"><span class="pi">' + SD.icon(NODE[k].icon, size || 30) + '</span><b>' + (label || NODE[k].label) + '</b></div>';
      const arrow = '<span class="sl-arrow" aria-hidden="true">' + SD.icon('next', 22).replace('<svg ', '<svg style="transform:scaleX(-1)" ') + '</span>';
      const chain = (labels, size) => '<div class="sl-chain" dir="ltr">' + node('user', labels && labels[0], size) + arrow + node('app', labels && labels[1], size) + arrow + node('db', labels && labels[2], size) + '</div>';
      /* The Yehia Tech platform, drawn piece by piece: why each part was needed (from its repo: Next.js, PostgreSQL, Clerk, Stripe, Mux, Pub/Sub + worker, PostHog) */
      const YT_NODES = {
        user: { icon: 'user', label: 'المستخدم', x: 8, y: 20, cat: 'edge', step: 0 },
        app: { icon: 'app', label: 'Next.js App', x: 34, y: 20, cat: 'compute', step: 0 },
        db: { icon: 'db', label: 'PostgreSQL', x: 60, y: 20, cat: 'data', step: 0 },
        auth: { icon: 'lock', label: 'Clerk', sub: 'تسجيل دخول', x: 8, y: 80, cat: 'ext', step: 1 },
        pay: { icon: 'bolt', label: 'Stripe / Paymob', sub: 'دفع', x: 27, y: 80, cat: 'ext', step: 2 },
        video: { icon: 'play', label: 'Mux', sub: 'فيديو', x: 46, y: 80, cat: 'ext', step: 3 },
        queue: { icon: 'queue', label: 'Pub/Sub', sub: 'Queue', x: 76, y: 46, cat: 'async', step: 4 },
        worker: { icon: 'worker', label: 'Worker', x: 91, y: 46, cat: 'async', step: 4 },
        email: { icon: 'link', label: 'SendGrid', sub: 'إيميل', x: 91, y: 82, cat: 'ext', step: 4 },
        stats: { icon: 'spark', label: 'PostHog', sub: 'تحليلات', x: 65, y: 80, cat: 'ext', step: 5 },
      };
      const YT_LINES = [['user', 'app'], ['app', 'db'], ['app', 'auth'], ['app', 'pay'], ['app', 'video'], ['app', 'queue'], ['queue', 'worker'], ['worker', 'email'], ['app', 'stats']];
      const YT = [
        { title: 'أول نسخة', mood: 'thumbs-up', say: 'مستخدم وسيرفر (Next.js) وDatabase (PostgreSQL). نفس الرسمة اللي هتبنيها إنت دلوقتي.' },
        { title: 'تسجيل الدخول', mood: 'think', say: 'احتجنا حسابات ودخول آمن. بدل ما نكتبهم من الصفر استخدمنا خدمة جاهزة (Clerk).' },
        { title: 'الدفع', mood: 'point', say: 'الكورس بفلوس، والدفع محتاج جهة موثوقة (Stripe وPaymob).' },
        { title: 'الفيديو', mood: 'surprised', say: 'الفيديو تقيل جداً: ما ينفعش يتخزن في السيرفر ولا في الـ Database. بيتخزن ويتوزع من خدمة فيديو (Mux).' },
        { title: 'الشغل اللي ما ينفعش المستخدم يستناه', mood: 'laptop', say: 'الإيميلات والإشعارات بتتبعت كـ event في Queue (Pub/Sub) وWorker بيكملها. المستخدم بيشوف النتيجة فوراً.' },
        { title: 'نفهم اللي بيحصل', mood: 'thumbs-up', say: 'تحليلات (PostHog) نعرف منها المستخدمين بيعملوا إيه. وكل جزء اتضاف لما احتجناه، مش قبلها.' },
      ];
      const ytMap = (k) => {
        const vis = (id) => YT_NODES[id].step <= k;
        const lines = YT_LINES.filter(([a, b]) => vis(a) && vis(b)).map(([a, b]) => '<line class="yt-ln' + (YT_NODES[b].step === k && YT_NODES[b].step > 0 ? ' new' : '') + '" x1="' + YT_NODES[a].x + '" y1="' + YT_NODES[a].y + '" x2="' + YT_NODES[b].x + '" y2="' + YT_NODES[b].y + '" vector-effect="non-scaling-stroke"/>').join('');
        const nodes = Object.keys(YT_NODES).filter(vis).map((id) => {
          const n = YT_NODES[id];
          return '<div class="yt-n cat-' + n.cat + (n.step === k && k > 0 ? ' fresh' : '') + '" data-id="' + id + '" style="left:' + n.x + '%;top:' + n.y + '%"><span class="pi">' + SD.icon(n.icon, 22) + '</span><b>' + n.label + '</b>' + (n.sub ? '<small>' + n.sub + '</small>' : '') + '</div>';
        }).join('');
        return '<svg class="yt-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + lines + '</svg>' + nodes;
      };
      const ytCap = (k) => '<span class="sl-tag latin">' + (k + 1) + '/' + YT.length + '</span> <b>' + YT[k].title + '</b><p class="sl-p">' + YT[k].say + '</p>';
      const SLIDES = [
        { mood: 'welcome', title: 'هتبني ده بإيدك', big: true,
          body: () => '<div class="sl-hero">' + chain(null, 40) + '</div><p class="sl-p">أي موقع بتفتحه بيبدأ من الرسمة دي. في الدرس ده <b>إنت</b> اللي هترسمها، وأنا هشاور لك.</p>' },
        { mood: 'thumbs-up', title: 'نفس الأساس في كل تطبيق',
          body: () => ['موقع حجز تذاكر', 'تطبيق توصيل أكل', 'متجر إلكتروني'].map((t) => '<div class="sl-row"><span class="sl-tag">' + t + '</span>' + chain(null, 22) + '</div>').join('') + '<p class="sl-p">الفرق في التفاصيل. والتفاصيل دي هي <b>System Design</b>.</p>' },
        { mood: 'think', title: 'الـ Database مش لازم تكون MySQL',
          body: () => '<div class="sl-store">' +
            '<div class="sl-tile"><span class="sl-glyph">' + SD.icon('db', 34) + '</span><b>Database engine</b><small class="latin">PostgreSQL / MySQL</small></div>' +
            '<div class="sl-tile"><span class="sl-glyph latin">{ }</span><b>ملف JSON</b><small>بيانات في ملف نصي</small></div>' +
            '<div class="sl-tile"><span class="sl-glyph"><i class="xl"></i></span><b>Excel sheet</b><small>جدول في ملف</small></div></div>' +
            '<p class="sl-p">الـ Database في الرسمة هي ببساطة <b>أي مكان بيحفظ البيانات حتى بعد ما السيرفر يقفل</b>. ممكن تبدأ بملف JSON أو Excel، وبتروح لـ database engine لما تحتاج: ناس كتير بتكتب مع بعض، وبحث سريع، وأمان للبيانات.</p>' },
        { mood: 'surprised', title: 'ولما المستخدمين يزيدوا؟', live: true,
          body: () => '<div class="sl-cue" id="slCue">' + SD.icon('hand', 18) + 'دوس هنا وزوّد الـ traffic <span class="sl-cue-ar">↓</span></div><div class="sl-seg" id="slSeg"><button data-i="0" class="on">100 مستخدم</button><button data-i="1">10 آلاف</button><button data-i="2">مليون</button></div>' +
            '<div class="sl-stage" dir="ltr"><div class="sl-crowd" id="slCrowd"></div>' + arrow + '<div id="slServer"></div></div><p class="sl-p" id="slMsg"></p>' },
        { mood: 'laptop', title: 'يحيى تك: بدأ كده وكبر', inner: YT.length,
          body: (k) => '<div class="yt-map" id="ytMap" dir="ltr">' + ytMap(k) + '</div><div class="yt-cap" id="ytCap">' + ytCap(k) + '</div>' },
        { mood: 'think', title: 'يعني إيه System Design؟',
          body: () => '<div class="sl-chips">' + [['hammer', 'نحط إيه؟'], ['app', 'فين؟'], ['flag', 'بكام؟'], ['clock', 'في قد إيه وقت؟']].map((c) => '<span class="sl-chip">' + SD.icon(c[0], 22) + c[1] + '</span>').join('') + '</div>' +
            '<p class="sl-p">قرارات بتاخدها <b>قبل</b> ما تبني، علشان الموقع يفضل شغال وسريع ورخيص.</p>' },
        { mood: 'point', title: 'هنعمل إيه دلوقتي؟',
          body: () => '<div class="sl-steps">' + [['hammer', 'ابني التصميم'], ['flag', 'المتطلبات'], ['clock', 'التكلفة والوقت'], ['spark', 'المقايضات']].map((c, i) => '<div class="sl-step"><span class="sl-n latin">' + (i + 1) + '</span>' + SD.icon(c[0], 30) + '<b>' + c[1] + '</b></div>').join('') + '</div>' +
            '<p class="sl-p">صفحة فاضية، وأنا معاك في كل خطوة. جاهز؟</p>' },
      ];
      let slideIdx = 0, innerIdx = 0;
      function intro(n) {
        screen = 'intro'; act = 0;
        slideIdx = n == null ? 0 : n;
        innerIdx = 0;
        const S = SLIDES[slideIdx], last = slideIdx === SLIDES.length - 1;
        root.innerHTML = '<div class="view lesson">' + top() + '<div class="yt-card lesson-card slide' + (S.big ? ' big' : '') + (S.inner ? ' wide' : '') + '">' +
          '<div class="slide-dots">' + SLIDES.map((_, i) => '<i class="' + (i < slideIdx ? 'done' : i === slideIdx ? 'cur' : '') + '"></i>').join('') + '</div>' +
          '<div class="slide-main"><div class="slide-fig" id="slFig">' + SD.robot(S.inner ? YT[0].mood : S.mood, S.big ? 150 : 110) + '</div>' +
          '<div class="slide-txt"><h2>' + S.title + '</h2>' + S.body(0) + '</div></div>' +
          '<div class="lesson-nav slide-nav">' +
          '<button class="yt-btn primary' + (last ? ' lg' : '') + '" id="snx"></button>' +
          (slideIdx ? '<button class="yt-btn" id="spv">السابق</button>' : '') + '</div></div></div>';
        bindBack();
        const label = () => {
          const more = S.inner && innerIdx < S.inner - 1;
          $('#snx', root).innerHTML = (more ? 'ضيف الجزء الجاي ' : last ? 'يلا نبني ' : 'التالي ') + SD.icon('next', 18);
        };
        label();
        const refreshInner = () => {
          $('#ytMap', root).innerHTML = ytMap(innerIdx);
          $('#ytCap', root).innerHTML = ytCap(innerIdx);
          $('#slFig', root).innerHTML = SD.robot(YT[innerIdx].mood, 110);
          label();
        };
        if ($('#spv', root)) $('#spv', root).onclick = () => {
          SD.sfx('click');
          if (S.inner && innerIdx > 0) { innerIdx--; refreshInner(); } else intro(slideIdx - 1);
        };
        $('#snx', root).onclick = () => {
          SD.sfx(last ? 'ok' : 'click');
          if (S.inner && innerIdx < S.inner - 1) { innerIdx++; SD.sfx('drop'); refreshInner(); }
          else if (last) work(); else intro(slideIdx + 1);
        };
        if (S.live) mountScaleSlide();
      }
      /* slide 3: tap 100 / 10K / 1M users and watch one server cope, struggle and fall */
      function mountScaleSlide() {
        const STATE = [
          { n: 3, cls: 'ok', icon: 'check', mood: 'thumbs-up', msg: 'السيرفر مرتاح والرد سريع.' },
          { n: 7, cls: 'warn', icon: 'warn', mood: 'surprised', msg: 'السيرفر بيتعب والرد بيبطأ.' },
          { n: 12, cls: 'bad', icon: 'skull', mood: 'angry', msg: 'الموقع وقع! نفس الكود ونفس السيرفر.' },
        ];
        const draw = (i) => {
          const st = STATE[i];
          $('#slCrowd', root).innerHTML = Array.from({ length: st.n }, () => '<span class="sl-u">' + SD.icon('user', 18) + '</span>').join('');
          $('#slServer', root).innerHTML = '<div class="sl-node cat-compute sl-srv ' + st.cls + '"><span class="pi">' + SD.icon('app', 34) + '</span><b>API Server</b><span class="sl-state">' + SD.icon(st.icon, 18) + '</span></div>';
          $('#slMsg', root).textContent = st.msg;
          $('#slFig', root).innerHTML = SD.robot(st.mood, 110);
          root.querySelectorAll('#slSeg button').forEach((b) => b.classList.toggle('on', +b.dataset.i === i));
        };
        const dismissCue = () => { const c = $('#slCue', root); if (c) c.remove(); root.querySelectorAll('#slSeg button.hint').forEach((x) => x.classList.remove('hint')); };
        root.querySelectorAll('#slSeg button').forEach((b) => (b.onclick = () => { SD.sfx(+b.dataset.i === 2 ? 'boom' : 'tick'); if (+b.dataset.i > 0) dismissCue(); draw(+b.dataset.i); }));
        root.querySelectorAll('#slSeg button:not([data-i="0"])').forEach((b) => b.classList.add('hint'));
        draw(0);
      }

      /* ---------- the workspace (acts 2-6) ---------- */
      function work() {
        screen = 'work'; act = 1;
        root.innerHTML = '<div class="view lesson g1">' + top() +
          '<div class="g1-ws" id="g1ws">' +
          '<div class="col-metrics col-off" id="g1side">' +
          '<div class="status-row" id="statusRow" hidden><div class="yt-card panel budget-card ok" id="budgetCard" hidden></div><div class="yt-card panel budget-card ok" id="timeCard" hidden></div></div>' +
          '<div class="yt-card panel goals-panel" id="goalsPanel" hidden><h3>' + SD.icon('flag', 18) + 'المتطلبات' + SD.guide.helpHtml('goals') + '</h3><p class="panel-sub">F: النظام يعمل إيه. NF: بيعمله إزاي.</p><div id="goals"></div></div>' +
          '<div class="yt-card panel" id="tradePanel" hidden></div></div>' +
          '<div class="col-board yt-card board-wrap" id="boardWrap"><div class="board-bar"><b>' + SD.icon('hammer', 16) + ' Board</b><span class="spacer"></span>' +
          '<button class="yt-btn sm accent" id="run" hidden>' + SD.icon('play', 14) + 'شغّل Run</button></div><div id="bhost"></div></div>' +
          '<div class="col-pal col-off" id="g1pal"><div class="yt-card panel" id="palPanel"><h3>' + SD.icon('app', 18) + 'Components</h3><div class="palette" id="pal"></div></div></div>' +
          '</div></div>';
        bindBack();
        board = new SD.Board($('#bhost', root), {
          mode: 'edit', traffic: L1.traffic, farMs: 0,
          emptyText: 'الصفحة فاضية<br><span style="font-size:.85rem">هنبنيها سوا خطوة خطوة</span>',
          onChange: () => update(),
          onToast: (t, k) => SD.toast(t, k),
        });
        SD.activeBoard = board;
        board.setGraph({ nodes: [], edges: [] });
        board.nodes = []; board.edges = []; board.render(); // setGraph always adds a client: the page must really start empty
        $('#run', root).onclick = runIt;
        guide = SD.guide.run(steps(), { ctx, showDots: false, canSkip: false, canBack: false, keepScroll: true, endLabel: 'تمام', onEnd: (fin, silent) => { guide = null; if (fin && !silent) quiz(0, 0); } });
      }

      const show = (sel, on) => { const el = $(sel, root); if (!el) return; const was = el.hidden; el.hidden = on === false; if (was && on !== false) { el.classList.remove('reveal'); void el.offsetWidth; el.classList.add('reveal'); } };
      // the side columns keep their space from the start (visibility, not display), so the board never changes size when they appear
      const reveal = (sel) => { const el = $(sel, root); if (el && el.classList.contains('col-off')) { el.classList.remove('col-off'); el.classList.add('reveal'); } };
      function revealSide() { reveal('#g1side'); }
      function revealPal() { reveal('#g1pal'); }
      function addTray(type) {
        revealPal();
        const pal = $('#pal', root);
        if (pal.querySelector('[data-t="' + type + '"]')) return;
        const c = SD.COMP[type];
        const b = document.createElement('div');
        b.className = 'pitem cat-' + c.cat + ' is-new';
        b.dataset.t = type;
        b.title = c.desc;
        b.innerHTML = '<span class="pi">' + SD.icon(c.icon, 20) + '</span><span><b>' + c.label + '</b><small>$' + c.cost + '</small></span>';
        b.addEventListener('pointerdown', (e) => { b.classList.remove('is-new'); SD.paletteDrag(e, type, board); });
        pal.appendChild(b);
      }
      function dropTray(type) { const b = $('#pal [data-t="' + type + '"]', root); if (b) b.remove(); }
      const typeOf = (id) => { const n = board.nodeById(id); return n && n.type; };
      const hasNode = (t) => board.nodes.some((n) => n.type === t);
      const hasEdge = (a, b) => board.edges.some((e) => typeOf(e.from) === a && typeOf(e.to) === b);
      const nodeEl = (t) => { const n = board && board.nodes.find((x) => x.type === t); return n ? board.layer.querySelector('.node[data-id="' + n.id + '"]') : null; };
      const selectType = (t) => { const n = board.nodes.find((x) => x.type === t); if (n) board.select(n.id); };

      /* ---------- live cards ---------- */
      function update() {
        if (!board) return;
        const G = board.getGraph();
        const m = G.nodes.length > 1 && G.nodes.some((n) => n.type === 'client') ? SD.evaluate(G, L1) : null;
        const cost = m ? m.cost : 0, days = m ? m.buildDays : 0;
        const bc = SD.ui.budget(cost, L1.budget), tc = SD.ui.time(days, L1.deadlineDays);
        const bEl = $('#budgetCard', root), tEl = $('#timeCard', root);
        if (bEl) { bEl.className = 'yt-card panel budget-card ' + bc.cls; bEl.innerHTML = bc.html; }
        if (tEl) { tEl.className = 'yt-card panel budget-card ' + tc.cls; tEl.innerHTML = tc.html; }
        const goals = m ? m.goals : L1.goals.map((g) => ({ id: g.id, label: g.label, ok: false, value: '-' }));
        const gEl = $('#goals', root);
        if (gEl) gEl.innerHTML = goals.map((g) => '<div class="goal ' + (g.ok ? 'ok' : '') + '"><span class="box">' + (g.ok ? SD.icon('check', 14) : '') + '</span><span><span class="badge latin">' + L1.goals.find((x) => x.id === g.id).tag + '</span> ' + g.label + '</span><span class="v">' + g.value + '</span></div>').join('');
        if (m) board.paint(ctx.showSpof ? m : Object.assign({}, m, { spofIds: [] }));
      }

      /* ---------- Run: the real simulation, once, on the baseline ---------- */
      function runIt() {
        if (board.running) return;
        const G = board.getGraph();
        if (G.nodes.length < 2 || !G.edges.length) { SD.sfx('error'); SD.toast('وصّل المستخدم بحاجة الأول.', 'bad'); return; }
        $('#run', root).disabled = true;
        ctx.runStarted = true; ctx.phase = 0;
        board.run(L1, SD.fullRun(G, L1), {
          onPhase: (ph, idx) => { ctx.phase = idx; if (ctx.narrate && guide) { const t = PHASE_TEXT[Math.min(idx, PHASE_TEXT.length - 1)]; guide.say({ title: t.title, text: t.text, mood: t.mood }); } },
          onEnd: (aborted) => {
            const r = $('#run', root); if (r) r.disabled = false;
            if (!board) return;
            board.layer.querySelectorAll('.node').forEach((n) => n.classList.remove('dead', 'over'));
            update();
            if (!aborted) { ctx.ran = true; SD.toast('الطلبات وصلت ورجعت بنجاح.', 'good'); }
          },
        });
      }

      /* ---------- trade-off panel: more servers = more capacity, but every metric has a price ---------- */
      function tradeHtml(n) {
        const A = SD.COMP.app, D = SD.COMP.db, edges = n + 1, real = n + 1;
        const cx = Math.round(real * 4 + edges * 1.5);
        const cap = Math.min(A.cap * n, D.cap);
        const cost = A.cost * n + D.cost;
        const days = Math.round((A.days * n + D.days + edges * 0.25 + Math.max(0, cx - 30) * 0.1) * 10) / 10;
        const row = (label, val, pct, bad, note) => '<div class="metric m-' + (bad ? 'bad' : 'good') + '"><div class="row"><span>' + label + '</span><span class="latin">' + val + '</span></div><div class="progress"><i style="width:' + Math.min(100, pct) + '%"></i></div>' + (note ? '<small class="mhelp">' + note + '</small>' : '') + '</div>';
        return row('السعة (req/s)', cap, (cap / D.cap) * 100, false, cap >= D.cap ? 'وقفت عند ' + D.cap + ': الـ Database هي العنق' : '') +
          row('التكلفة', '$' + cost + ' / $' + L1.budget, (cost / L1.budget) * 100, cost > L1.budget, cost > L1.budget ? 'عديت الميزانية' : '') +
          row('التعقيد', cx, cx, false, '') +
          row('وقت البناء', days + ' / ' + L1.deadlineDays + ' يوم', (days / L1.deadlineDays) * 100, days > L1.deadlineDays, days > L1.deadlineDays ? 'عديت الـ deadline' : '');
      }
      // the slider is created once (re-rendering it would break the drag); only the rows are redrawn
      function drawTrade(n) {
        const el = $('#tradePanel', root);
        if (!el.querySelector('#tslider')) {
          el.innerHTML = '<h3>' + SD.icon('spark', 18) + 'الـ Trade-offs' + SD.guide.helpHtml('tradeoff') + '</h3><label class="pg-l"><span>عدد الـ API Servers</span><b class="latin" id="tn"></b></label>' +
            '<input type="range" id="tslider" min="1" max="5" step="1" value="' + n + '"><div id="tbody"></div>';
          $('#tslider', root).oninput = (e) => { const v = +e.target.value; ctx.tradeMax = Math.max(ctx.tradeMax, v); SD.sfx('tick'); drawTrade(v); };
        }
        $('#tn', root).textContent = n;
        $('#tbody', root).innerHTML = tradeHtml(n);
      }

      /* ---------- narration of the Run: what the learner sees, phase by phase ---------- */
      const DOT = (c) => '<i class="ldot" style="background:hsl(var(--' + c + '))"></i>';
      const PHASE_TEXT = [
        { title: 'بنبعت traffic عادي', mood: 'laptop-thinking',
          text: 'شايف النقط اللي بتجري على الخطوط؟ كل نقطة طلب. ' + DOT('primary') + ' <b>الزرقا قراءة</b>: المستخدم بيجيب بيانات (يفتح صفحة). و' + DOT('accent') + ' <b>الصفرا كتابة</b>: بيحفظ بيانات (حجز جديد). الطلب بيمشي من المستخدم للسيرفر للـ Database. وفوق الـ board الأرقام: <b>نجاح</b> نسبة الطلبات اللي اتنفذت، و<b>latency</b> الوقت اللي الطلب بياخده، و<b>تمام/فشل</b> عددهم.' },
        { title: 'ذروة الضغط', mood: 'surprised',
          text: 'دلوقتي الـ traffic زاد فجأة، زي حملة إعلانية أو خبر وصل ترند. ده بنسميه <b>الذروة</b>. شوف الشريط الصغير جوه كل component: لو بقى أصفر ثم أحمر يبقى قرب من أقصى طاقته، والطلبات الزايدة بتفشل.' },
      ];
      function resultText() {
        const G = board.getGraph(), m = SD.evaluate(G, L1), pk = m.peak;
        const bn = pk.bottleneck && board.nodeById(pk.bottleneck), name = bn ? SD.COMP[bn.type].label : '';
        const ok = Math.round(m.base.success * 100), lat = pk.latency > 9000 ? '--' : Math.round(pk.latency), util = Math.round(pk.maxUtil * 100);
        return { title: 'نقرا الأرقام سوا', mood: 'thumbs-up',
          text: '<b>نجاح ' + ok + '%</b>: يعني ' + (ok >= 99 ? 'كل الطلبات اتنفذت' : 'جزء من الطلبات فشل') + '. <b>latency ' + lat + 'ms</b>: الوقت اللي الطلب بياخده لحد الرد، وكل ما قل كان أحسن. <b>أعلى استخدام ' + util + '%</b>' + (name ? ' على ' + name : '') + ': ده أضعف حلقة وقت الذروة، ولو عدّى 100% بتبدأ الطلبات تفشل. التصميم البسيط ده كفاية لـ traffic صغير. وده بالظبط اللي هنقيسه بالأرقام في الخطوة الجاية.' };
      }

      /* ---------- the guided steps ---------- */
      const setAct = (n) => () => { act = n; const t = $('.lesson-top', root); if (t) t.outerHTML = top(); bindBack(); };
      function steps() {
        return [
          /* act 2: the baseline on an empty page */
          { mood: 'welcome', title: 'الصفحة فاضية!', text: 'دي صفحة بيضا. هنبني عليها أبسط تصميم لأي موقع، حاجة حاجة. ركّز في المسار اللي كل طلب بيمشيه.', nextLabel: 'يلا', before: setAct(1) },
          { sel: () => nodeEl('client'), arrow: true, mood: 'point', title: 'المستخدم (Client)', text: 'أول حاجة المستخدم: اللي بيفتح موقعك من موبايله أو كمبيوتره وبيبعت الطلبات. هو دايماً موجود ومش بنبنيه.',
            before: () => { if (!board.nodes.length) { board.setGraph({ nodes: [{ id: 'client', type: 'client', x: 20, y: 125 }], edges: [] }); update(); } } },
          { sel: '#pal .pitem[data-t="app"]', interactive: true, arrow: true, dragTo: '#bhost', mood: 'point', title: 'API Server: عقل الموقع', text: 'السيرفر ده بيستقبل الطلب ويفهمه وينفذ المنطق (يتأكد من المستخدم، يحسب، يقرر). اسحبه من هنا وسيبه على الـ board.',
            hint: 'اسحب الأيقونة وسيبها جوه المربع الأبيض. أو دوس عليها مرة وهتتضاف.', before: () => addTray('app'), gate: () => hasNode('app') },
          { sel: () => nodeEl('client'), interactive: true, arrow: true, dragTo: () => nodeEl('app'), mood: 'point', title: 'وصّل المستخدم بالسيرفر', text: 'الطلب لازم يعرف يوصل. اسحب الدايرة الزرقا الصغيرة اللي طلعت على المستخدم لحد الـ API Server.',
            hint: 'الدايرة الزرقا على طرف مربع المستخدم. اسحبها وسيبها فوق السيرفر.', before: () => selectType('client'), gate: () => hasEdge('client', 'app') },
          { sel: '#pal .pitem[data-t="db"]', interactive: true, arrow: true, dragTo: '#bhost', mood: 'walking', title: 'Database: الذاكرة الدايمة', text: 'السيرفر مبيحفظش البيانات لوحده: لو اتقفل هتضيع. الـ Database هي <b>أي مكان بيحفظ البيانات بشكل دايم</b>: محرك زي PostgreSQL، أو حتى ملف JSON أو Excel في البداية. اسحبها.',
            hint: 'نفس الحركة: اسحب Database وسيبها على الـ board.', before: () => addTray('db'), gate: () => hasNode('db') },
          { sel: () => nodeEl('app'), interactive: true, arrow: true, dragTo: () => nodeEl('db'), mood: 'point', title: 'وصّل السيرفر بالـ Database', text: 'دلوقتي السيرفر لازم يعرف يسأل الـ Database ويكتب فيها. وصّل الدايرة الزرقا اللي على السيرفر بالـ Database.',
            hint: 'الدايرة الزرقا على طرف مربع الـ API Server.', before: () => selectType('app'), gate: () => hasEdge('app', 'db') },
          { sel: '#run', interactive: true, arrow: true, mood: 'laptop', title: 'جرّب الـ traffic', text: 'التصميم جاهز. دلوقتي هنعمل <b>simulation للـ traffic</b>: كأن السيرفر شغال فعلاً وجاله طلبات حقيقية من مستخدمين، <b>قراءة</b> (read) و<b>كتابة</b> (write). دوس Run وأنا هشرح لك اللي بيحصل.',
            hint: 'زرار Run فوق الـ board.', before: () => { show('#run'); board.select(null); }, gate: () => ctx.runStarted },
          { sel: '#boardWrap', mood: 'laptop-thinking', title: 'بنبعت traffic عادي', text: PHASE_TEXT[0].text, waitText: 'استنى الـ simulation يخلص وهكمل لوحدي', gate: () => ctx.ran,
            before: () => { ctx.narrate = true; }, onEnter: (h) => { const t = PHASE_TEXT[Math.max(0, ctx.phase)]; h.say({ title: t.title, text: t.text, mood: t.mood }); }, onExit: () => { ctx.narrate = false; } },
          { sel: '#boardWrap', mood: 'thumbs-up', title: 'نقرا الأرقام سوا', text: '...', nextLabel: 'كمّل',
            onEnter: (h) => h.say(resultText()) },
          { mood: 'thumbs-up', title: 'ده الـ baseline', text: 'كده بنيت أبسط تصميم يشتغل: <span dir="ltr" class="latin flow">Client → API Server → Database</span>. أي موقع بتفتحه بيبدأ من هنا، وكل اللي هنتعلمه بعد كده هو إزاي نحسّنه.', nextLabel: 'كمّل' },

          /* act 3: requirements */
          { sel: '#goalsPanel', arrow: true, mood: 'laptop-thinking', title: 'المتطلبات (Requirements)', text: 'قبل ما تصمم أي حاجة لازم تعرف المطلوب. في نوعين: <b>Functional (F)</b> يعني النظام يعمل إيه (المستخدم يحجز). و<b>Non-functional (NF)</b> يعني بيعمله إزاي (بسرعة قد إيه؟ متاح قد إيه؟).',
            before: () => { setAct(2)(); revealSide(); show('#g1side'); show('#goalsPanel'); update(); } },
          { sel: '#goalsPanel', arrow: true, mood: 'worry', title: 'حوّل الكلام لأرقام', text: 'كلمة زي «سريع» أو «موثوق» مينفعش تتقاس. نحولها لرقم: «الرد في أقل من 300ms» و«متاح 99.9%». شوف الهدف التالت لسه أحمر: تصميمنا فيه نقطة ضعف (SPOF)، وهنحلها في درس الـ Load Balancer.',
            before: () => { ctx.showSpof = true; update(); } },
          { sel: '.nav', arrow: 'bottom', mood: 'point', title: 'فين تلاقي المتطلبات؟', text: 'نفس الأهداف دي هتلاقيها قدامك في صفحة <b>ابني</b>، وفي <b>Playground</b> هتحط الحمل بنفسك وتشوف النتيجة. هما المكان اللي بتحول فيه المتطلبات لتصميم.' },

          /* act 4: cost */
          { sel: '#budgetCard', arrow: true, mood: 'point', title: 'كل حاجة ليها تمن', text: 'كل component بتحطه بيكلف فلوس، والعميل معاه ميزانية محددة ($' + L1.budget + '). العداد ده بيعد تكلفة اللي بنيته لحد دلوقتي.',
            before: () => { setAct(3)(); show('#statusRow'); show('#budgetCard'); update(); } },
          { sel: '#pal .pitem[data-t="cache"]', interactive: true, arrow: true, dragTo: '#bhost', mood: 'point', title: 'جرّب: ضيف Cache', text: 'ضيف Cache على الـ board وراقب عداد الميزانية.', hint: 'اسحب Cache وسيبه على الـ board.', before: () => addTray('cache'), gate: () => hasNode('cache') },
          { sel: '#budgetCard', arrow: true, mood: 'surprised', title: 'لاحظت؟', text: 'التكلفة زادت $' + SD.COMP.cache.cost + ' ومفيش أي فايدة: التصميم كان شغال أصلاً. ده اسمه over-engineering. هنشيله.', nextLabel: 'شيله',
            onExit: () => { const n = board && board.nodes.find((x) => x.type === 'cache'); if (n) board.removeNode(n.id); dropTray('cache'); } },

          /* act 5: trade-offs and constraints */
          { sel: '#tradePanel', interactive: true, arrow: true, mood: 'laptop-thinking', title: 'مفيش حاجة ببلاش', text: 'حرّك السلايدر وزوّد عدد الـ API Servers، وراقب كل مقياس بيتحرك إزاي.', hint: 'حرّك السلايدر لحد 3 سيرفرات.',
            before: () => { setAct(4)(); show('#tradePanel'); drawTrade(1); }, gate: () => ctx.tradeMax >= 3 },
          { sel: '#tradePanel', arrow: true, mood: 'happy', title: 'الـ Trade-offs', text: 'السعة زادت لحد ما الـ Database بقت هي العنق، فالزيادة وقفت. لكن التكلفة والتعقيد ووقت البناء كملوا يزيدوا. مفيش تصميم «أحسن» دايماً: في مقايضة بين السرعة والتكلفة والتعقيد.' },
          { sel: '#tradePanel', arrow: true, mood: 'laptop-thinking', title: 'القيود (Constraints)', text: 'القيد حد لازم تلتزم بيه: ميزانية $' + L1.budget + ' و deadline ' + L1.deadlineDays + ' أيام. التصميم الكويس هو اللي بيحقق المتطلبات تحت القيود دي بأقل تضحية، مش اللي فيه أكبر عدد من الحاجات.' },

          /* act 6: time */
          { sel: '#timeCard', arrow: true, mood: 'point', title: 'الوقت كمان قيد ومقياس', text: 'كل component ووصلة بياخدوا أيام شغل مهندسين، وكل ما التصميم يتعقد بيطول أكتر. العميل عايزه في ' + L1.deadlineDays + ' أيام. العداد ده بيقولك تصميمك محتاج قد إيه.',
            before: () => { setAct(5)(); show('#tradePanel', false); show('#timeCard'); update(); } },
          { mood: 'thumbs-up', title: 'لخّصنا', text: '<span class="sum-i"><b>1.</b> أبسط تصميم بيشتغل: <span dir="ltr" class="latin flow">Client → API Server → Database</span></span>' + '<span class="sum-i"><b>2.</b> المتطلبات نوعين: <bdi class="latin">Functional</bdi> يعني النظام يعمل إيه، و<bdi class="latin">Non-functional</bdi> يعني بيعمله إزاي. ولازم تتحول لأرقام.</span>' + '<span class="sum-i"><b>3.</b> كل component ليه تمن في الفلوس وفي وقت البناء.</span>' + '<span class="sum-i"><b>4.</b> مفيش تصميم «أحسن» دايماً: كل قرار فيه مقايضة، بنسميها <bdi class="latin">trade-off</bdi>، وإنت بتختار تحت قيود الميزانية والوقت.</span>' + '<span class="sum-i">جاهز تختبر نفسك؟</span>', nextLabel: 'ابدأ الاختبار' },
        ];
      }

      /* ---------- quiz + done ---------- */
      function quiz(q, correct) {
        screen = 'quiz'; act = 6;
        if (board) { board.destroy(); board = null; }
        if (q >= L.quiz.length) return done(correct);
        const Q = L.quiz[q];
        root.innerHTML = '<div class="view lesson">' + top() + '<div class="yt-card lesson-card" id="quiz"><h2><span class="num latin">' + (q + 1) + '/' + L.quiz.length + '</span>اختبار سريع</h2>' + say('think', Q.q) +
          '<div style="margin-top:1rem">' + Q.opts.map((o, i) => '<button class="q-opt" data-i="' + i + '"><span class="badge latin">' + 'ABC'[i] + '</span>' + o + '</button>').join('') + '</div><div id="fb"></div></div></div>';
        bindBack();
        const box = $('#quiz', root);
        box.querySelectorAll('.q-opt').forEach((b) => (b.onclick = () => {
          const i = +b.dataset.i, ok = i === Q.a;
          box.querySelectorAll('.q-opt').forEach((x) => (x.disabled = true));
          b.classList.add(ok ? 'right' : 'wrong');
          if (!ok) box.querySelector('[data-i="' + Q.a + '"]').classList.add('right');
          SD.sfx(ok ? 'goal' : 'error');
          $('#fb', root).innerHTML = '<div class="q-why"><b>' + (ok ? 'تمام. ' : 'مش بالظبط. ') + '</b>' + Q.why + '</div><button class="yt-btn primary" id="qn">' + (q + 1 >= L.quiz.length ? 'خلّص الدرس' : 'السؤال التالي') + ' ' + SD.icon('next', 16) + '</button>';
          $('#qn', root).onclick = () => { SD.sfx('click'); quiz(q + 1, correct + (ok ? 1 : 0)); };
        }));
      }
      function done(correct) {
        finished = true; screen = 'done';
        const res = SD.completeLesson(L.id, correct, L.quiz.length);
        const next = SD.LESSONS[idx + 1];
        SD.sfx('win'); SD.confetti();
        root.innerHTML = '<div class="view lesson">' + top().replace(/class="(cur|)"/g, 'class="done"') + '<div class="yt-card lesson-card"><div class="complete"><div>' + SD.robot('celebrate', 110) + '</div><h2>' + SD.icon('trophy', 32) + 'خلصت «الصورة الكبيرة»</h2>' +
          '<p>جاوبت صح على <b class="latin">' + correct + '/' + L.quiz.length + '</b>' + (res.first ? ' وكسبت <b class="latin">+' + res.xp + ' XP</b>' : '') + '.</p>' +
          '<p>دلوقتي عارف الـ baseline والمتطلبات والتكلفة والوقت والـ trade-offs. الدرس الجاي بيشرح الرحلة الكاملة للطلب.</p>' +
          '<div class="modal-actions">' + (next ? '<button class="yt-btn primary lg" id="gn">الدرس التالي ' + SD.icon('next', 18) + '</button>' : '') +
          '<button class="yt-btn lg" id="again">' + SD.icon('reset', 16) + 'أعد الدرس</button><button class="yt-btn" id="gl">المسار</button></div></div></div></div>';
        if ($('#gn', root)) $('#gn', root).onclick = () => { SD.sfx('click'); SD.go('lesson/' + next.id); };
        $('#again', root).onclick = () => { SD.sfx('click'); restart(); };
        $('#gl', root).onclick = () => { SD.sfx('click'); SD.go('learn'); };
      }

      intro();
    },
    destroy() {},
  };
})();
