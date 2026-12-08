/* Learn track: lesson player with interactive mini-simulations, hands-on practice board, custom widgets and quizzes. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.views = SD.views || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const NOGOALS = { goals: [], stars: [], spike: 1 };
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const chip = (cls, txt) => '<span class="chip ' + cls + '">' + txt + '</span>';

  /* Idle nudge: if the learner hasn't touched the demo for a few seconds, a small robot suggests what to try. */
  function addNudge(host, getHint, delay) {
    const el = document.createElement('div');
    el.className = 'nudge';
    host.appendChild(el);
    let t = 0, shown = 0, off = false;
    const hide = () => el.classList.remove('on');
    const arm = () => {
      clearTimeout(t);
      if (off || shown >= 4) return;
      t = setTimeout(() => {
        const h = getHint();
        if (!h) return arm();
        el.innerHTML = SD.robot('think', 34) + '<span>' + h + '</span>';
        el.classList.add('on');
        shown++;
        SD.sfx('hint');
      }, delay || 6000);
    };
    host.addEventListener('pointerdown', () => { hide(); arm(); });
    arm();
    return { destroy() { off = true; clearTimeout(t); } };
  }

  /* ---------- Mini simulation demo ---------- */
  function mountDemo(host, demo, opts) {
    opts = opts || {};
    const toggle = !!opts.toggle || !!demo.toggleAlways;
    const st = { vi: opts.start || 0, mult: demo.mult ? demo.mult.val : 1, dead: new Set() };
    host.innerHTML =
      '<div class="demo"><div class="demo-head"><b>' + SD.icon('play', 14) + ' ' + demo.title + '</b>' +
      (toggle && demo.variants.length > 1 ? '<div class="seg" style="margin-inline-start:auto">' + demo.variants.map((v, i) => '<button data-v="' + i + '">' + v.label + '</button>').join('') + '</div>' : '<span class="badge yellow" style="margin-inline-start:auto">' + demo.variants[0].label + '</span>') +
      '</div><div class="demo-body"><div class="bhost"></div></div><div class="chips"></div>' +
      '<div class="demo-ctrl">' +
      (demo.mult ? '<label>' + demo.mult.label + ' <input type="range" min="' + demo.mult.min + '" max="' + demo.mult.max + '" step="' + demo.mult.step + '" value="' + demo.mult.val + '"><b class="latin mv">x' + demo.mult.val + '</b></label>' : '') +
      (demo.kill ? '<span class="muted" style="font-size:.88rem;font-weight:700">' + SD.icon('skull', 16) + ' اضغط على أي component علشان تقتله (واضغط تاني علشان يرجع)</span>' : '') +
      '</div></div>';
    const board = new SD.Board($('.bhost', host), { mode: 'mini' });
    if (demo.kill) board.el.classList.add('killable');
    const chips = $('.chips', host);
    let spof = 0;

    function variant() { return demo.variants[st.vi]; }
    function graph() {
      const v = variant();
      return { nodes: v.nodes.map((n) => ({ id: n.id, type: n.type })), edges: v.edges, traffic: v.traffic, farMs: v.farMs || 0 };
    }
    function refresh() {
      const G = graph();
      const an = SD.analyze(G, { mult: st.mult, dead: st.dead });
      board.setScenario(an);
      const sc = an.success;
      let h = chip(sc >= 0.97 ? 'good' : sc >= 0.8 ? 'mid' : 'bad', 'نجاح <b class="latin">' + Math.round(sc * 100) + '%</b>');
      h += chip(an.latency <= 150 ? 'good' : an.latency <= 350 ? 'mid' : 'bad', 'latency <b class="latin">' + (an.latency > 9000 ? '--' : Math.round(an.latency) + 'ms') + '</b>');
      if (demo.spofChip) h += chip(spof === 0 ? 'good' : 'bad', 'SPOF <b class="latin">' + spof + '</b>');
      const b = an.bottleneck;
      if (b && an.util[b] > 1.02) {
        const n = variant().nodes.find((x) => x.id === b);
        h += chip('bad', 'اختناق: ' + (n.label || SD.COMP[n.type].label) + ' <b class="latin">' + Math.round(an.util[b] * 100) + '%</b>');
      } else h += chip('good', 'مفيش اختناق');
      if (variant().nodes.some((n) => n.type === 'queue')) h += chip(an.asyncOk ? 'good' : 'bad', an.asyncOk ? 'الـ Workers لاحقين' : 'الـ Queue بتتراكم');
      chips.innerHTML = h;
    }
    function setVariant(i) {
      st.vi = i;
      st.dead.clear();
      const v = variant();
      board.setGraph({ nodes: v.nodes, edges: v.edges, notes: v.notes });
      let m = null;
      if (demo.spofChip) { m = SD.evaluate(graph(), NOGOALS); spof = m.spof; }
      const an = SD.analyze(graph(), { mult: st.mult, dead: st.dead });
      board.startLive(an);
      if (m) board.paint(m); // red SPOF tags on the weak components
      host.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', +b.dataset.v === i));
      refresh();
    }
    host.querySelectorAll('.seg button').forEach((b) => (b.onclick = () => { SD.sfx('click'); setVariant(+b.dataset.v); }));
    const rng = $('input[type=range]', host);
    if (rng) rng.oninput = () => {
      st.mult = parseFloat(rng.value);
      $('.mv', host).textContent = 'x' + st.mult;
      if (st.mult > 1.5) SD.sfx('tick');
      refresh();
    };
    if (demo.kill) board.layer.addEventListener('click', (e) => {
      const el = e.target.closest('.node');
      if (!el || el.dataset.id === 'client') return;
      const id = el.dataset.id;
      if (st.dead.has(id)) { st.dead.delete(id); SD.sfx('ok'); } else { st.dead.add(id); SD.sfx('boom'); const n = board.nodeById(id); const c = board.center(n); board.burst(c.x, c.y, 'hsl(var(--destructive))', 30); }
      refresh();
    });
    setVariant(st.vi);
    // what has the learner tried yet? drives the idle nudge
    const tried = { mult: false, variant: false, kill: false };
    host.addEventListener('pointerdown', (e) => {
      if (e.target.closest('input[type=range]')) tried.mult = true;
      if (e.target.closest('.seg button')) tried.variant = true;
      if (e.target.closest('.node') && demo.kill) tried.kill = true;
    });
    const nudge = addNudge($('.demo', host), () => {
      if (demo.mult && !tried.mult) return 'جرّب تحرّك سلايدر الـ traffic وشوف إيه أول حاجة هتقع.';
      if (toggle && demo.variants.length > 1 && !tried.variant) return 'بدّل بين الأشكال من فوق وقارن النتيجة.';
      if (demo.kill && !tried.kill) return 'اضغط على أي component علشان تقتله وشوف الموقع هيعمل ايه.';
      return null;
    });
    return { destroy() { nudge.destroy(); board.destroy(); } };
  }

  /* ---------- Hands-on practice: real editable board + tray that slides up with the new component(s) ---------- */
  function mountPractice(host, P, onDone) {
    let done = false, destroyed = false;
    host.innerHTML =
      '<div class="prac"><div class="prac-task">' + SD.icon('flag', 20) + '<span>' + P.task + '</span></div>' +
      '<div class="prac-frame"><div class="bhost"></div><div class="chips prac-chips"></div>' +
      '<div class="tray"><div class="tray-title">' + SD.icon('hammer', 16) + ' اسحب من هنا وسيبه على الـ board</div><div class="tray-items"></div></div></div>' +
      '<div class="prac-steps"></div><div class="prac-win"></div></div>';
    const tray = $('.tray-items', host);
    const board = new SD.Board($('.bhost', host), {
      mode: 'edit', traffic: P.traffic, farMs: P.farMs || 0,
      emptyText: 'اسحب الـ components من تحت<br><span style="font-size:.85rem">وسيبهم هنا ووصّلهم ببعض</span>',
      onChange: () => check(),
      onToast: (t, k) => SD.toast(t, k),
    });
    board.el.classList.add('practice');
    board.setGraph(clone(P.start));
    P.tools.forEach((t) => {
      const c = SD.COMP[t];
      const b = document.createElement('div');
      b.className = 'pitem cat-' + c.cat;
      b.title = c.desc;
      b.innerHTML = '<span class="pi">' + SD.icon(c.icon, 20) + '</span><span><b>' + c.label + '</b><small>$' + c.cost + '</small></span>';
      b.addEventListener('pointerdown', (e) => SD.paletteDrag(e, t, board));
      tray.appendChild(b);
    });
    let live = false;
    function check() {
      if (destroyed) return;
      const G = board.getGraph();
      const X = SD.practiceCtx(G);
      const res = P.steps.map((s) => !!s.test(X));
      $('.prac-steps', host).innerHTML = P.steps.map((s, i) =>
        '<div class="pstep ' + (res[i] ? 'ok' : '') + (s.optional ? ' opt' : '') + '"><span class="box">' + (res[i] ? SD.icon('check', 14) : '') + '</span><span>' + s.label + '</span></div>').join('');
      const an = X.an;
      let h = chip(an.success >= 0.97 ? 'good' : an.success >= 0.8 ? 'mid' : 'bad', 'نجاح <b class="latin">' + Math.round(an.success * 100) + '%</b>');
      h += chip(an.latency <= 150 ? 'good' : an.latency <= 350 ? 'mid' : 'bad', 'latency <b class="latin">' + (an.latency > 9000 ? '--' : Math.round(an.latency) + 'ms') + '</b>');
      if (P.spof) h += chip(X.ev.spof <= 1 ? 'good' : 'bad', 'SPOF <b class="latin">' + X.ev.spof + '</b>');
      const b = an.bottleneck;
      h += b && an.util[b] > 1.02 ? chip('bad', 'اختناق: ' + SD.COMP[G.nodes.find((n) => n.id === b).type].label + ' <b class="latin">' + Math.round(an.util[b] * 100) + '%</b>') : chip('good', 'مفيش اختناق');
      $('.prac-chips', host).innerHTML = h;
      if (live) board.setScenario(an); else { board.startLive(an); live = true; }
      board.paint(P.spof ? X.ev : Object.assign({}, X.ev, { spofIds: [] })); // SPOF tags only where the lesson is about SPOF
      const allOk = P.steps.every((s, i) => s.optional || res[i]);
      if (allOk && !done) {
        done = true;
        SD.sfx('win');
        board.burst(60, 60, 'hsl(var(--success))', 30);
        $('.prac-win', host).innerHTML = '<div class="prac-ok">' + SD.robot('happy', 54) + '<b>تمام! بنيتها صح. كمّل للمقايضة.</b></div>';
        onDone && onDone();
      } else if (!allOk && !done) $('.prac-win', host).innerHTML = '';
    }
    check();
    return { destroy() { destroyed = true; board.destroy(); } };
  }

  /* ---------- generic step-by-step actors widget (request flow, DNS) ---------- */
  function mountStepper(host, cfg) {
    const st = { sc: 0, i: -1, vis: new Set([0]) };
    host.innerHTML =
      '<div class="demo"><div class="demo-head"><b>' + SD.icon(cfg.icon || 'play', 14) + ' ' + cfg.title + '</b><span class="seg-l" style="margin-inline-start:auto">اختار السيناريو:</span><div class="seg">' +
      cfg.scenarios.map((s, i) => '<button data-s="' + i + '">' + s.label + '</button>').join('') + '</div></div>' +
      '<div class="stp"><div class="stp-actors">' +
      cfg.actors.map((a, i) => (i ? '<div class="stp-arrow">' + SD.icon('back', 18) + '</div>' : '') + '<div class="stp-actor" data-id="' + a.id + '">' + SD.icon(a.icon, 26) + '<b>' + a.label + '</b></div>').join('') +
      '</div><div class="stp-say"></div><div class="stp-dots"></div><div class="stp-ctrl"><button class="yt-btn primary" id="sn"></button><button class="yt-btn" id="sr">ابدأ من الأول</button></div></div></div>';
    const say = $('.stp-say', host), dots = $('.stp-dots', host), nx = $('#sn', host);
    function draw() {
      const sc = cfg.scenarios[st.sc];
      host.querySelectorAll('.seg button').forEach((b) => { b.classList.toggle('on', +b.dataset.s === st.sc); b.classList.toggle('new', !st.vis.has(+b.dataset.s)); });
      host.querySelectorAll('.stp-actor').forEach((a) => a.classList.remove('from', 'to'));
      const s = sc.steps[st.i];
      if (s) {
        const f = $('.stp-actor[data-id="' + s.from + '"]', host), t = $('.stp-actor[data-id="' + s.to + '"]', host);
        f.classList.add('from'); t.classList.add('to');
        say.innerHTML = '<span class="badge latin">' + (st.i + 1) + '/' + sc.steps.length + '</span> ' + s.say;
      } else say.textContent = st.i < 0 ? sc.intro : sc.outro;
      dots.innerHTML = sc.steps.map((_, i) => '<i class="' + (i <= st.i ? 'on' : '') + '"></i>').join('');
      const finished = st.i >= sc.steps.length - 1;
      nx.innerHTML = finished ? SD.icon('check', 16) + ' خلصت' : (st.i < 0 ? cfg.startLabel || 'ابدأ' : 'الخطوة التالية') + ' ' + SD.icon('next', 16);
      nx.disabled = finished;
    }
    nx.onclick = () => { st.i++; SD.sfx(st.i >= cfg.scenarios[st.sc].steps.length - 1 ? 'ok' : 'tick'); draw(); };
    $('#sr', host).onclick = () => { SD.sfx('click'); st.i = -1; draw(); };
    host.querySelectorAll('.seg button').forEach((b) => (b.onclick = () => { SD.sfx('click'); st.sc = +b.dataset.s; st.vis.add(st.sc); st.i = -1; draw(); }));
    draw();
    const nudge = addNudge($('.demo', host), () => {
      const sc = cfg.scenarios[st.sc];
      if (st.i < 0) return 'دوس «' + (cfg.startLabel || 'ابدأ') + '» علشان الطلب يبدأ يتحرك بين الأطراف.';
      if (st.i < sc.steps.length - 1) return 'كمّل بـ «الخطوة التالية» وتابع مين بيكلم مين.';
      const rest = cfg.scenarios.find((_, k) => !st.vis.has(k));
      return rest ? 'جرّب كمان سيناريو «' + rest.label + '» من الأزرار اللي فوق وقارن الفرق.' : null;
    }, 5000);
    return { destroy() { nudge.destroy(); } };
  }

  function mountFlow(host) {
    const A = [{ id: 'c', label: 'المستخدم (Client)', icon: 'user' }, { id: 's', label: 'API Server', icon: 'app' }, { id: 'd', label: 'Database', icon: 'db' }];
    return mountStepper(host, {
      title: 'اتبع الطلب خطوة بخطوة', icon: 'play', actors: A, startLabel: 'ابعت Request',
      scenarios: [
        { label: 'GET: قراءة', intro: 'المستخدم فتح صفحة المنتجات. دوس "ابعت Request" وشوف اللي بيحصل.', outro: '',
          steps: [
            { from: 'c', to: 's', say: 'المتصفح بعت HTTP request: <b class="latin">GET /products</b>.' },
            { from: 's', to: 'd', say: 'السيرفر فهم الطلب وسأل الـ Database: هات قايمة المنتجات.' },
            { from: 'd', to: 's', say: 'الـ Database رجعت البيانات للسيرفر.' },
            { from: 's', to: 'c', say: 'السيرفر حوّلها لـ JSON ورد بـ status <b class="latin">200 OK</b>. المتصفح عرض الصفحة.' },
          ] },
        { label: 'POST: كتابة', intro: 'المستخدم هيحجز تذكرة. دوس "ابعت Request".', outro: '',
          steps: [
            { from: 'c', to: 's', say: 'المستخدم ضغط "احجز". المتصفح بعت <b class="latin">POST /bookings</b> ومعاه بيانات الحجز.' },
            { from: 's', to: 's', say: 'السيرفر اتأكد: المستخدم مسجل؟ التاريخ صح؟ لسه في تذاكر؟' },
            { from: 's', to: 'd', say: 'السيرفر كتب الحجز في الـ Database.' },
            { from: 'd', to: 's', say: 'الـ Database أكدت إن الحجز اتحفظ.' },
            { from: 's', to: 'c', say: 'السيرفر رد <b class="latin">201 Created</b>. دلوقتي لو السيرفر اتقفل، الحجز لسه محفوظ في الـ Database.' },
          ] },
        { label: 'طلب غلط', intro: 'المستخدم كتب لينك غلط. دوس "ابعت Request".', outro: '',
          steps: [
            { from: 'c', to: 's', say: 'المتصفح بعت <b class="latin">GET /nothing-here</b>.' },
            { from: 's', to: 'c', say: 'السيرفر مالقاش الصفحة، فرد <b class="latin">404 Not Found</b> من غير ما يروح للـ Database أصلا. أي 4xx يعني الطلب غلط، وأي 5xx يعني السيرفر هو اللي فيه مشكلة.' },
          ] },
      ],
    });
  }

  /* "رحلة الطلب": DNS -> connection -> network layers -> API server -> database, and back */
  function mountJourney(host) {
    const A = [
      { id: 'b', label: 'المتصفح', icon: 'user' }, { id: 'dns', label: 'DNS', icon: 'globe' }, { id: 'net', label: 'الشبكة (TCP/IP)', icon: 'link' },
      { id: 'app', label: 'API Server', icon: 'app' }, { id: 'db', label: 'Database', icon: 'db' },
    ];
    const tail = [
      { from: 'net', to: 'app', say: 'الطلب <b class="latin">GET /products</b> عدّى على الطبقات (OSI Model: التطبيق ثم Transport ثم Network) ووصل للـ API Server على الـ IP والـ port 443.' },
      { from: 'app', to: 'db', say: 'السيرفر فهم الطلب وسأل الـ Database: هات المنتجات.' },
      { from: 'db', to: 'app', say: 'الـ Database رجّعت البيانات.' },
      { from: 'app', to: 'b', say: 'السيرفر رد بـ JSON و<b class="latin">200 OK</b>، والرد رجع بنفس الطريق والطبقات اتفكت. المتصفح عرض الصفحة.' },
    ];
    return mountStepper(host, {
      title: 'example.com ← الصفحة', icon: 'globe', actors: A, startLabel: 'اكتب العنوان واضغط Enter',
      scenarios: [
        { label: 'أول زيارة', intro: 'كتبت example.com وضغطت Enter. دوس الزرار وتابع الرحلة.', outro: '',
          steps: [
            { from: 'b', to: 'dns', say: 'المتصفح مبيعرفش مكان <b class="latin">example.com</b> ومفيش في الـ cache بتاعه. بيسأل الـ DNS: "عنوان الـ IP ايه؟"' },
            { from: 'dns', to: 'dns', say: 'الـ DNS مش عارف من أول مرة، فبيسأل Root Server ثم TLD Server (<b class="latin">.com</b>) ثم الـ Authoritative Server لحد ما يوصل للرد: <b class="latin">93.184.216.34</b>. وبيخزنه في cache لمدة <b class="latin">TTL</b>.' },
            { from: 'dns', to: 'b', say: 'الـ DNS رجّع الـ IP للمتصفح. دلوقتي المتصفح عارف يروح فين.' },
            { from: 'b', to: 'net', say: 'المتصفح بيفتح اتصال <b class="latin">TCP</b> (3-way handshake) وبعدين <b class="latin">TLS</b> لو HTTPS: يتفقوا على التشفير. ده كله قبل ما أي طلب يتبعت، وبياخد وقت.' },
          ].concat(tail) },
        { label: 'زيارة تانية', intro: 'فتحت نفس الموقع تاني. دوس الزرار وقارن بأول زيارة.', outro: '',
          steps: [
            { from: 'b', to: 'b', say: 'المتصفح لقى الـ IP في الـ cache، فمسألش الـ DNS خالص. وفّر رحلة DNS كاملة.' },
            { from: 'b', to: 'net', say: 'اتصال TCP/TLS جديد (أو مستخدم تاني لسه مفتوح)، وبعدين الطلب.' },
          ].concat(tail) },
        { label: 'نقلت السيرفر', intro: 'نقلت الموقع لسيرفر بـ IP جديد. شوف ليه ناس لسه بتدخل على القديم.', outro: '',
          steps: [
            { from: 'dns', to: 'dns', say: 'غيّرت الـ IP عند الـ Authoritative Server. بس الـ Resolvers والمتصفحات في كل مكان شايلة الـ IP القديم في الـ cache.' },
            { from: 'b', to: 'dns', say: 'مستخدم زار الموقع من ساعة، فالمتصفح لسه معاه الرد القديم ومبيسألش DNS.' },
            { from: 'b', to: 'net', say: 'الطلب رايح للسيرفر القديم! التغيير مش فوري: لازم الـ <b class="latin">TTL</b> يخلص الأول. علشان كده قبل أي نقل بنقلل الـ TTL مسبقاً.' },
          ] },
      ],
    });
  }

  /* ---------- OSI widget ---------- */
  function mountOsi(host) {
    const LAY = [
      { n: 7, name: 'Application', ar: 'التطبيق', ex: 'HTTP, HTTPS, DNS', job: 'الشكل اللي التطبيق بيفهمه: طلب HTTP أو سؤال DNS.', hdr: 'HTTP' },
      { n: 6, name: 'Presentation', ar: 'العرض', ex: 'TLS, JSON, ضغط', job: 'ترجمة الداتا وتشفيرها (HTTPS) وضغطها.', hdr: 'TLS' },
      { n: 5, name: 'Session', ar: 'الجلسة', ex: 'Sessions', job: 'فتح الاتصال وإدارته وقفله.', hdr: 'Session' },
      { n: 4, name: 'Transport', ar: 'النقل', ex: 'TCP, UDP, Ports', job: 'TCP بيضمن وصول الداتا مرتبة، وUDP أسرع من غير ضمان. وبيحدد الـ port (زي 443).', hdr: 'TCP' },
      { n: 3, name: 'Network', ar: 'الشبكة', ex: 'IP, Routers', job: 'تحديد العنوان (IP) واختيار الطريق للجهاز التاني.', hdr: 'IP' },
      { n: 2, name: 'Data Link', ar: 'الربط', ex: 'Ethernet, Wi-Fi, MAC', job: 'نقل الداتا بين جهازين متجاورين على نفس الشبكة.', hdr: 'MAC' },
      { n: 1, name: 'Physical', ar: 'الفيزيائية', ex: 'كابلات، إشارات', job: 'نقل البتات (0 و1) فعليا كإشارة كهربا أو ضوء أو راديو.', hdr: 'Bits' },
    ];
    const st = { sel: 3, anim: -1, timer: 0 };
    host.innerHTML =
      '<div class="demo"><div class="demo-head"><b>' + SD.icon('link', 14) + ' طبقات الـ OSI</b><button class="yt-btn sm accent" id="osend" style="margin-inline-start:auto">' + SD.icon('play', 14) + 'ابعت رسالة</button></div>' +
      '<div class="osi"><div class="osi-layers"></div><div class="osi-side"><div class="osi-info"></div><div class="osi-pkt"></div></div></div></div>';
    const lay = $('.osi-layers', host), info = $('.osi-info', host), pkt = $('.osi-pkt', host);
    function draw() {
      lay.innerHTML = LAY.map((l, i) => '<button class="osi-l ' + (st.sel === i ? 'sel' : '') + (st.anim === i ? ' act' : '') + '" data-i="' + i + '"><span class="badge latin">' + l.n + '</span><b class="latin">' + l.name + '</b><small>' + l.ar + '</small></button>').join('');
      const l = LAY[st.sel];
      info.innerHTML = '<h4><span class="latin">' + l.name + '</span> (طبقة ' + l.n + ')</h4><p>' + l.job + '</p><p class="muted">أمثلة: <b class="latin">' + l.ex + '</b></p>';
      const shown = st.anim < 0 ? [] : LAY.slice(0, st.anim + 1);
      pkt.innerHTML = '<div class="pkt-title">الرسالة وهي نازلة (كل طبقة بتحط غلاف):</div><div class="pkt-row">' +
        shown.slice().reverse().map((l2) => '<span class="pkt-h latin">' + l2.hdr + '</span>').join('') + '<span class="pkt-data">' + (st.anim < 0 ? 'GET /index.html' : 'GET /index.html') + '</span></div>' +
        (st.anim >= LAY.length - 1 ? '<div class="muted" style="font-weight:700;margin-top:.4rem">وصلت كبتات للسيرفر، وهناك الطبقات بتتفك من 1 لـ 7.</div>' : '');
      lay.querySelectorAll('.osi-l').forEach((b) => (b.onclick = () => { st.sel = +b.dataset.i; SD.sfx('click'); draw(); }));
    }
    $('#osend', host).onclick = () => {
      clearInterval(st.timer);
      st.anim = 0; st.sel = 0; SD.sfx('whoosh'); draw();
      st.timer = setInterval(() => {
        if (st.anim >= LAY.length - 1) { clearInterval(st.timer); SD.sfx('ok'); return; }
        st.anim++; st.sel = st.anim; SD.sfx('tick'); draw();
      }, 650);
    };
    draw();
    return { destroy() { clearInterval(st.timer); } };
  }

  /* ---------- Containers widget ---------- */
  function mountContainer(host, opts) {
    opts = opts || {};
    const CAP = 120;
    const st = { list: [{ id: 1, dead: false }], next: 2, traffic: opts.traffic || 100 };
    host.innerHTML =
      '<div class="demo"><div class="demo-head"><b>' + SD.icon('storage', 14) + ' Image واحد، Containers كتير</b><span class="badge yellow latin" style="margin-inline-start:auto">image: shop-api:1.0</span></div>' +
      '<div class="ctn"><div class="ctn-host"></div></div><div class="chips"></div>' +
      '<div class="demo-ctrl"><button class="yt-btn sm primary" id="cadd">' + SD.icon('play', 14) + 'شغّل Container جديد</button>' +
      (opts.fixedTraffic ? '<span class="chip">الـ traffic <b class="latin">' + st.traffic + '/s</b></span>' : '<label>الـ traffic <input type="range" id="ctr" min="40" max="480" step="20" value="' + st.traffic + '"><b class="latin" id="ctv">' + st.traffic + '</b>/s</label>') +
      '<span class="muted" style="font-size:.88rem;font-weight:700">اضغط على container علشان تقتله</span></div></div>';
    const box = $('.ctn-host', host), chips = $('.chips', host);
    function draw(popId) {
      const alive = st.list.filter((c) => !c.dead);
      const share = alive.length ? st.traffic / alive.length : 0;
      box.innerHTML = st.list.map((c) => {
        const u = c.dead ? 0 : share / CAP;
        return '<div class="ctn-box ' + (c.dead ? 'dead' : '') + (c.id === popId ? ' pop' : '') + '" data-id="' + c.id + '">' + SD.icon('app', 22) + '<b class="latin">container-' + c.id + '</b>' +
          '<div class="ubar2"><i style="width:' + Math.min(100, u * 100) + '%;background:' + (u > 1 ? 'hsl(var(--destructive))' : u > 0.75 ? 'hsl(var(--accent))' : 'hsl(var(--success))') + '"></i></div>' +
          '<small class="latin">' + (c.dead ? 'DEAD' : Math.round(share) + '/' + CAP + ' req/s') + '</small></div>';
      }).join('');
      const cap = alive.length * CAP, ok = Math.min(st.traffic, cap), pct = st.traffic ? Math.round((ok / st.traffic) * 100) : 100;
      chips.innerHTML = chip(pct >= 97 ? 'good' : pct >= 70 ? 'mid' : 'bad', 'نجاح <b class="latin">' + pct + '%</b>') +
        chip('', 'السعة الكلية <b class="latin">' + alive.length + ' × ' + CAP + ' = ' + cap + '</b>') +
        (alive.length === 0 ? chip('bad', 'مفيش container شغال') : chip(pct >= 97 ? 'good' : 'bad', pct >= 97 ? 'السعة كفاية' : 'زوّد containers'));
      if (opts.onState) opts.onState({ alive: alive.length, total: st.list.length, pct, anyDead: st.list.some((c) => c.dead) });
      box.querySelectorAll('.ctn-box').forEach((b) => (b.onclick = () => {
        const c = st.list.find((x) => x.id === +b.dataset.id);
        c.dead = !c.dead; SD.sfx(c.dead ? 'boom' : 'ok'); draw();
      }));
    }
    $('#cadd', host).onclick = () => {
      if (st.list.length >= 6) { SD.toast('6 كفاية للتجربة.', 'bad'); return; }
      st.list.push({ id: st.next++, dead: false }); SD.sfx('drop'); draw(st.next - 1);
    };
    if ($('#ctr', host)) $('#ctr', host).oninput = (e) => { st.traffic = +e.target.value; $('#ctv', host).textContent = st.traffic; SD.sfx('tick'); draw(); };
    draw();
    return { destroy() {} };
  }

  /* ---------- CAP demo ---------- */
  function mountCap(host) {
    const s = { a: 1, b: 1, part: false, mode: 'CP', bad: 0, down: 0, log: 'جرب: اكتب قيمة جديدة على A، اقطع الشبكة، واقرأ من B.' };
    host.innerHTML =
      '<div class="demo"><div class="demo-head"><b>' + SD.icon('link', 14) + ' نودين وشبكة بينهم</b><div class="seg" style="margin-inline-start:auto"><button data-m="CP">CP</button><button data-m="AP">AP</button></div></div>' +
      '<div class="cap"><div class="cap-nodes"><div class="cap-node" id="na"><h4>Node A</h4><div class="val">1</div><div class="muted">القيمة</div></div>' +
      '<div class="cap-link" id="lk"><span>الشبكة</span></div><div class="cap-node" id="nb"><h4>Node B</h4><div class="val">1</div><div class="muted">القيمة</div></div></div>' +
      '<div class="cap-actions"><button class="yt-btn accent" id="w">' + SD.icon('bolt', 16) + ' اكتب قيمة جديدة على A</button>' +
      '<button class="yt-btn" id="r">' + SD.icon('book', 16) + ' اقرأ من B</button>' +
      '<button class="yt-btn danger" id="p">' + SD.icon('cut', 16) + ' <span>اقطع الشبكة</span></button></div>' +
      '<div class="cap-log" id="log"></div><div class="chips" style="padding:0"><span class="chip bad">قراءات قديمة: <b class="latin" id="cb">0</b></span><span class="chip mid">طلبات مرفوضة: <b class="latin" id="cd">0</b></span></div></div></div>';
    const q = (id) => host.querySelector('#' + id);
    function draw() {
      q('na').querySelector('.val').textContent = s.a;
      q('nb').querySelector('.val').textContent = s.b;
      q('nb').classList.toggle('stale', s.b !== s.a);
      q('lk').classList.toggle('cut', s.part);
      q('p').querySelector('span').textContent = s.part ? 'رجّع الشبكة' : 'اقطع الشبكة';
      q('log').textContent = s.log;
      q('cb').textContent = s.bad;
      q('cd').textContent = s.down;
      host.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.m === s.mode));
    }
    function anim(el, cls) { el.classList.remove('flash', 'err'); void el.offsetWidth; el.classList.add(cls); }
    host.querySelectorAll('.seg button').forEach((b) => (b.onclick = () => { s.mode = b.dataset.m; SD.sfx('click'); s.log = s.mode === 'CP' ? 'وضع CP: الدقة أهم من الإتاحة.' : 'وضع AP: الإتاحة أهم من الدقة.'; draw(); }));
    q('w').onclick = () => {
      if (s.part && s.mode === 'CP') { s.down++; s.log = 'A رفض الكتابة: مش قادر يتأكد إن B واخد نسخة. الدقة اتحفظت لكن الطلب اتفشل.'; SD.sfx('error'); anim(q('na'), 'err'); }
      else if (s.part) { s.a++; s.log = 'A قبل الكتابة (القيمة ' + s.a + ') لكن B لسه ما عرفش. الموقع شغال لكن النودين مختلفين.'; SD.sfx('ok'); anim(q('na'), 'flash'); }
      else { s.a++; s.b = s.a; s.log = 'الكتابة وصلت للنودين. كله متطابق.'; SD.sfx('ok'); anim(q('na'), 'flash'); anim(q('nb'), 'flash'); }
      draw();
    };
    q('r').onclick = () => {
      if (s.part && s.mode === 'CP') { s.down++; s.log = 'B رفض القراءة: مش متأكد إنه عنده آخر قيمة. الدقة اتحفظت لكن الطلب اتفشل.'; SD.sfx('error'); anim(q('nb'), 'err'); }
      else if (s.b !== s.a) { s.bad++; s.log = 'B رد بالقيمة ' + s.b + ' وهي قديمة (الصح ' + s.a + '). الإتاحة اتحفظت لكن الدقة ضاعت.'; SD.sfx('locked'); anim(q('nb'), 'err'); }
      else { s.log = 'B رد بالقيمة ' + s.b + ' وهي صحيحة.'; SD.sfx('ok'); anim(q('nb'), 'flash'); }
      draw();
    };
    q('p').onclick = () => {
      s.part = !s.part;
      if (s.part) { SD.sfx('cut'); s.log = 'الشبكة اتقطعت (Partition). النودين مش شايفين بعض.'; }
      else { SD.sfx('connect'); if (s.mode === 'AP' && s.b !== s.a) { s.b = s.a; anim(q('nb'), 'flash'); s.log = 'الشبكة رجعت. B لحق A وبقت القيم متطابقة (eventual consistency).'; } else s.log = 'الشبكة رجعت.'; }
      draw();
    };
    draw();
    return { destroy() {} };
  }

  /* ---------- Monolith vs Microservices widget ---------- */
  function mountMicro(host) {
    host.innerHTML =
      '<div class="demo"><div class="demo-head"><b>' + SD.icon('app', 14) + ' مين الأنسب؟</b></div><div class="mm">' +
      '<div class="demo-ctrl" style="border:0;padding:0"><label>حجم الفريق <input type="range" id="tm" min="2" max="60" value="4"><b class="latin" id="tmv">4</b> مهندس</label>' +
      '<label>المستخدمين <input type="range" id="us" min="0" max="100" value="10"><b class="latin" id="usv">1K</b></label></div>' +
      '<div class="mm-bars" id="bars"></div><div class="mm-verdict" id="vd"></div></div></div>';
    const fmt = (n) => (n >= 1e6 ? n / 1e6 + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : n);
    function draw() {
      const team = +host.querySelector('#tm').value;
      const pu = +host.querySelector('#us').value / 100;
      const users = Math.round(1000 * Math.pow(10000, pu));
      host.querySelector('#tmv').textContent = team;
      host.querySelector('#usv').textContent = fmt(users);
      const tf = (team - 2) / 58, uf = pu;
      const rows = [
        ['سرعة التطوير', 100 - 50 * tf, 45 + 30 * tf],
        ['بساطة التشغيل', 90 - 20 * uf, 30 + 10 * uf],
        ['استقلال الفرق', 90 - 75 * tf, 35 + 55 * tf],
        ['توسع كل جزء لوحده', 25 + 10 * uf, 55 + 35 * uf],
        ['عزل الأعطال', 30, 80],
      ];
      host.querySelector('#bars').innerHTML = '<div class="mm-row"><span></span><b>Monolith</b><b>Microservices</b></div>' +
        rows.map((r) => '<div class="mm-row"><span>' + r[0] + '</span><div class="progress mono"><i style="width:' + Math.round(r[1]) + '%"></i></div><div class="progress"><i style="width:' + Math.round(r[2]) + '%"></i></div></div>').join('');
      const s = 0.6 * tf + 0.4 * uf;
      host.querySelector('#vd').textContent = s < 0.3 ? 'Monolith منظم هو الأنسب: بسيط وسريع.' : s < 0.6 ? 'Monolith modular، وفكر تفصل الأجزاء اللي محتاجة scaling لوحدها.' : 'Microservices منطقي هنا: فرق كتير وحمل كبير.';
    }
    host.querySelectorAll('input').forEach((i) => (i.oninput = () => { SD.sfx('tick'); draw(); }));
    draw();
    return { destroy() {} };
  }

  /* ---------- practice: put the steps in the right order ---------- */
  function mountOrder(host, P, onDone) {
    const n = P.items.length;
    let next = 0, done = false, mistakes = 0;
    const order = P.items.map((t, i) => ({ t, i }));
    const pool = order.slice().reverse();
    pool.push(pool.shift()); // deterministic, never already sorted
    host.innerHTML = '<div class="prac"><div class="prac-task">' + SD.icon('flag', 20) + '<span>' + P.task + '</span></div>' +
      '<div class="ord"><div class="ord-pool"></div><ol class="ord-seq"></ol></div><div class="ord-msg"></div><div class="prac-win"></div></div>';
    const poolEl = $('.ord-pool', host), seq = $('.ord-seq', host), msg = $('.ord-msg', host);
    function draw() {
      poolEl.innerHTML = pool.filter((x) => x.i >= next).map((x) => '<button class="q-opt ord-item" data-i="' + x.i + '">' + x.t + '</button>').join('');
      seq.innerHTML = order.slice(0, next).map((x) => '<li data-i="' + x.i + '" class="ord-done"><span class="badge latin">' + (x.i + 1) + '</span>' + x.t + '</li>').join('');
      poolEl.querySelectorAll('.ord-item').forEach((b) => (b.onclick = () => {
        if (done) return;
        if (+b.dataset.i === next) {
          next++; SD.sfx('ok'); msg.textContent = '';
          if (next === n) {
            done = true; SD.sfx('win');
            $('.prac-win', host).innerHTML = '<div class="prac-ok">' + SD.robot('happy', 54) + '<b>تمام! ده ترتيب الرحلة الصح. كمّل للمقايضة.</b></div>';
            onDone && onDone();
          }
          draw();
        } else {
          mistakes++; SD.sfx('error'); b.classList.add('wrong'); setTimeout(() => b.classList.remove('wrong'), 500);
          msg.textContent = mistakes >= 2 ? 'تلميح: الخطوة اللي جاية هي «' + order[next].t + '».' : 'مش ده اللي بيحصل دلوقتي. إيه اللي لازم يحصل قبله؟';
        }
      }));
    }
    draw();
    return { destroy() {} };
  }

  /* ---------- practice: run containers, kill one, the site must survive ---------- */
  function mountContainerPractice(host, P, onDone) {
    let done = false, killed = false, enough = false;
    host.innerHTML = '<div class="prac"><div class="prac-task">' + SD.icon('flag', 20) + '<span>' + P.task + '</span></div><div class="ctnp"></div><div class="prac-steps"></div><div class="prac-win"></div></div>';
    const STEPS = [
      { label: 'شغّل 3 containers على الأقل', ok: (s) => s.total >= 3 },
      { label: 'السعة تغطي الـ traffic (نجاح 97% أو أكتر)', ok: () => enough },
      { label: 'اقتل container واحد (دوس عليه)', ok: () => killed },
      { label: 'الموقع لسه شغال وواحد واقع (نجاح 97% أو أكتر)', ok: (s) => killed && s.anyDead && s.pct >= 97 },
    ];
    const w = mountContainer($('.ctnp', host), {
      traffic: P.traffic, fixedTraffic: true,
      onState: (s) => {
        if (s.total >= 3 && s.pct >= 97) enough = true;
        if (s.anyDead) killed = true;
        const res = STEPS.map((x) => !!x.ok(s));
        $('.prac-steps', host).innerHTML = STEPS.map((x, i) => '<div class="pstep ' + (res[i] ? 'ok' : '') + '"><span class="box">' + (res[i] ? SD.icon('check', 14) : '') + '</span><span>' + x.label + '</span></div>').join('');
        if (res.every(Boolean) && !done) {
          done = true; SD.sfx('win');
          $('.prac-win', host).innerHTML = '<div class="prac-ok">' + SD.robot('happy', 54) + '<b>تمام! نسخ كتير من نفس الـ image، وواحدة وقعت والموقع كمّل. كمّل للمقايضة.</b></div>';
          onDone && onDone();
        }
      },
    });
    return w;
  }

  const CUSTOM = { cap: mountCap, micro: mountMicro, flow: mountFlow, journey: mountJourney, osi: mountOsi, container: mountContainer };

  /* ---------- Lesson view ---------- */
  SD.views.lesson = {
    render(root, id) {
      const idx = SD.LESSONS.findIndex((l) => l.id === id);
      const L = SD.LESSONS[idx];
      if (!L) return SD.go('learn');
      if (!SD.lessonOpen(idx)) { SD.sfx('locked'); SD.toast('خلص الدرس اللي قبله الأول.', 'bad'); return SD.go('learn'); }
      // steps of this lesson: problem, solution, [practice], tradeoff, quiz
      // `quick` lessons (the basics) skip the trade-off step; `extra` adds a section (e.g. SPOF inside the Load Balancer lesson)
      const hasDuel = SD.DUELS.some((d) => d.lesson === L.id);
      const duelOf = SD.DUELS.find((d) => d.lesson === L.id);
      const KEYS = L.slides ? ['slides'].concat(hasDuel ? ['duel'] : [], ['quiz']) : ['problem'].concat(L.containers ? ['containers'] : [], ['solution'], L.practice ? ['practice'] : [], L.extra ? ['extra'] : [], L.quick ? [] : ['tradeoff'], hasDuel ? ['duel'] : [], ['quiz']);
      const S = { step: 0, q: 0, correct: 0, practiceDone: false, ctnDone: false };
      let demoH = null;
      this.destroy = () => { if (demoH) demoH.destroy(); demoH = null; };

      function say(mood, text) {
        return '<div class="say"><div>' + SD.robot(mood, 76) + '</div><div class="bubble"><p>' + text + '</p></div></div>';
      }
      function mountDemoHost(sel, toggle) {
        if (demoH) demoH.destroy();
        const host = $(sel);
        if (sel === '#xdemo') demoH = mountDemo(host, L.extra.demo, { toggle: true });
        else if (toggle && L.customSolution) demoH = CUSTOM[L.customSolution](host); // e.g. the journey lesson shows the layers widget in its second step
        else if (L.custom) demoH = CUSTOM[L.custom](host);
        else if (L.demo) demoH = mountDemo(host, L.demo, { toggle, start: toggle && !L.demo.toggleAlways ? L.demo.variants.length - 1 : 0 });
      }
      function top() {
        return '<div class="lesson-top"><button class="yt-btn sm" id="bk">' + SD.icon('home', 16) + 'المسار</button>' +
          '<div class="steps">' + KEYS.map((_, i) => '<i class="' + (i < S.step ? 'done' : i === S.step ? 'cur' : '') + '"></i>').join('') + '</div>' +
          '<span class="badge yellow latin">' + (S.step + 1) + '/' + KEYS.length + '</span></div>';
      }
      function draw() {
        if (demoH) { demoH.destroy(); demoH = null; }
        const key = KEYS[S.step];
        const num = '<span class="num latin">' + (S.step + 1) + '</span>';
        let body = '';
        if (key === 'duel') {
          body = '<div class="yt-card lesson-card"><h2>' + num + 'تحدي القرار</h2><div id="duelhost"></div></div>';
        } else if (key === 'slides') {
          body = '<div id="slhost"></div>';
        } else if (key === 'problem') {
          body = '<div class="yt-card lesson-card"><h2>' + num + 'المشكلة: ' + L.title + '</h2>' + say('worry', L.problem) + '<div id="demo"></div></div>';
        } else if (key === 'solution') {
          body = '<div class="yt-card lesson-card"><h2>' + num + 'الحل</h2>' + say('happy', L.solution) + '<div id="demo"></div></div>';
        } else if (key === 'containers') {
          body = '<div class="yt-card lesson-card"><h2>' + num + L.containers.title + '</h2>' + say('think', L.containers.say) + '<div id="ctn"></div></div>';
        } else if (key === 'practice') {
          body = '<div class="yt-card lesson-card"><h2>' + num + 'جرّب بنفسك: ' + L.practice.title + '</h2><div id="prac"></div></div>';
        } else if (key === 'extra') {
          body = '<div class="yt-card lesson-card"><h2>' + num + L.extra.title + '</h2>' + say('worry', L.extra.say) + '<div id="xdemo"></div>' + say('happy', L.extra.after) + '</div>';
        } else if (key === 'tradeoff') {
          body = '<div class="yt-card lesson-card"><h2>' + num + 'المقايضة</h2>' + say('think', 'مفيش حل ببلاش. كل حاجة بتكسبها بتدفع تمنها في حاجة تانية.') +
            '<div class="tradeoff" style="margin-top:1rem"><div class="gain"><h4>' + SD.icon('check', 18) + 'بتكسب</h4><ul>' + L.tradeoff.gain.map((x) => '<li>' + x + '</li>').join('') + '</ul></div>' +
            '<div class="lose"><h4>' + SD.icon('warn', 18) + 'بتدفع</h4><ul>' + L.tradeoff.lose.map((x) => '<li>' + x + '</li>').join('') + '</ul></div></div></div>';
        } else if (key === 'quiz') {
          body = '<div class="yt-card lesson-card" id="quiz"></div>';
        }
        let nav = '';
        if (key !== 'quiz' && key !== 'slides') {
          const lock = (key === 'practice' && !S.practiceDone) || (key === 'containers' && !S.ctnDone);
          nav = '<div class="lesson-nav"><button class="yt-btn" id="pv"' + (S.step === 0 ? ' disabled' : '') + '>السابق</button>' +
            (lock ? '<button class="yt-btn sm" id="skip">تخطي التمرين</button>' : '') +
            '<button class="yt-btn primary' + ((key === 'practice' && S.practiceDone) || (key === 'containers' && S.ctnDone) ? ' pulse-btn' : '') + '" id="nx"' + (lock ? ' disabled' : '') + '>التالي ' + SD.icon('next', 16) + '</button></div>';
        }
        root.innerHTML = '<div class="view lesson">' + top() + body + nav + '</div>';
        $('#bk').onclick = () => { SD.sfx('click'); SD.go('learn'); };
        const go = (d) => { S.step += d; if (KEYS[S.step] === 'quiz') { S.q = 0; S.correct = 0; } draw(); };
        if ($('#pv')) $('#pv').onclick = () => { SD.sfx('click'); go(-1); };
        if ($('#nx')) $('#nx').onclick = () => { SD.sfx('ok'); go(1); };
        if ($('#skip')) $('#skip').onclick = () => { SD.sfx('click'); if (key === 'containers') S.ctnDone = true; else S.practiceDone = true; go(1); };
        if (key === 'duel') demoH = SD.duel.mount($('#duelhost'), duelOf, {});
        if (key === 'slides') demoH = SD.slides.mount($('#slhost'), SD.SLIDE_DECKS[L.slides], { onDone: () => go(1) });
        if (key === 'problem' || key === 'solution') mountDemoHost('#demo', key === 'solution');
        if (key === 'extra') mountDemoHost('#xdemo', true);
        if (key === 'containers') {
          demoH = mountContainerPractice($('#ctn'), L.containers.practice, () => {
            S.ctnDone = true;
            const nx = $('#nx'), sk = $('#skip');
            if (nx) { nx.disabled = false; nx.classList.add('pulse-btn'); }
            if (sk) sk.remove();
          });
          if (S.ctnDone) { const nx = $('#nx'); if (nx) nx.disabled = false; }
        }
        if (key === 'practice') {
          const mp = L.practice.kind === 'order' ? mountOrder : L.practice.kind === 'container' ? mountContainerPractice : mountPractice;
          demoH = mp($('#prac'), L.practice, () => {
            S.practiceDone = true;
            const nx = $('#nx'), sk = $('#skip');
            if (nx) { nx.disabled = false; nx.classList.add('pulse-btn'); }
            if (sk) sk.remove();
          });
          if (S.practiceDone) { const nx = $('#nx'); if (nx) nx.disabled = false; }
        }
        if (key === 'quiz') quiz();
      }
      function quiz() {
        const box = $('#quiz');
        if (S.q >= L.quiz.length) return done();
        const Q = L.quiz[S.q];
        box.innerHTML = '<h2><span class="num latin">' + (S.q + 1) + '/' + L.quiz.length + '</span>اختبار سريع</h2>' + say('think', Q.q) +
          '<div style="margin-top:1rem">' + Q.opts.map((o, i) => '<button class="q-opt" data-i="' + i + '"><span class="badge latin">' + 'ABC'[i] + '</span>' + o + '</button>').join('') + '</div><div id="fb"></div>';
        box.querySelectorAll('.q-opt').forEach((b) => (b.onclick = () => {
          const i = +b.dataset.i;
          box.querySelectorAll('.q-opt').forEach((x) => (x.disabled = true));
          const ok = i === Q.a;
          b.classList.add(ok ? 'right' : 'wrong');
          if (!ok) box.querySelector('[data-i="' + Q.a + '"]').classList.add('right');
          SD.sfx(ok ? 'goal' : 'error');
          if (ok) S.correct++;
          $('#fb').innerHTML = '<div class="q-why"><b>' + (ok ? 'تمام. ' : 'مش بالظبط. ') + '</b>' + Q.why + '</div><button class="yt-btn primary" id="qn">' + (S.q + 1 >= L.quiz.length ? 'خلّص الدرس' : 'السؤال التالي') + ' ' + SD.icon('next', 16) + '</button>';
          $('#qn').onclick = () => { SD.sfx('click'); S.q++; quiz(); };
        }));
      }
      function done() {
        const res = SD.completeLesson(L.id, S.correct, L.quiz.length);
        const box = $('#quiz');
        const next = SD.LESSONS[idx + 1];
        const unl = L.unlocks.map((u) => SD.COMP[u]);
        const lv = SD.LEVELS.find((x) => x.requires.length && x.requires.every((r) => SD.compUnlocked(r)) && !SD.progress.stars[x.id]);
        // students: the next lesson waits for this lesson's Build mission (1 star), so the mission is the main button
        const mission = SD.missionLevel(L.id);
        const gated = !!mission && !SD.openAll() && !SD.missionDone(L.id);
        const goLevel = mission || lv;
        SD.sfx('win');
        SD.confetti();
        box.innerHTML = '<div class="complete"><div>' + SD.robot('happy', 110) + '</div><h2>' + SD.icon('trophy', 32) + 'خلصت الدرس</h2>' +
          '<p>جاوبت صح على <b class="latin">' + S.correct + '/' + L.quiz.length + '</b>' + (res.first ? ' وكسبت <b class="latin">+' + res.xp + ' XP</b>' : '') + '.</p>' +
          SD.cardsBlock(L.id) +
          (unl.length && res.first ? '<p><b>اتفتح في Build:</b></p>' + unl.map((c) => '<span class="unlock-card">' + SD.icon(c.icon, 22) + c.label + '</span>').join('') : '') +
          (gated && next ? '<p class="mission-note">' + SD.icon('lock', 16) + 'الدرس الجاي بيتفتح لما تخلص مهمة «' + mission.title + '» في Build (نجمة واحدة) وتشوف اللي اتعلمته شغال.</p>' : '') +
          '<div class="modal-actions">' +
          (next && !gated ? '<button class="yt-btn primary lg" id="gn">الدرس التالي ' + SD.icon('next', 18) + '</button>' : '') +
          '<button class="yt-btn lg' + (gated ? ' primary pulse-btn' : '') + '" id="gb">' + SD.icon('hammer', 18) + (mission ? 'جرّب المهمة في Build: ' + mission.title : lv ? 'جرب مستوى: ' + lv.title : 'جرب في Build') + '</button><button class="yt-btn" id="gl">المسار</button></div></div>';
        if (unl.length && res.first) setTimeout(() => SD.sfx('unlock'), 700);
        if ($('#gn')) $('#gn').onclick = () => { SD.sfx('click'); SD.go('lesson/' + next.id); };
        $('#gb').onclick = () => { SD.sfx('click'); SD.go(goLevel ? 'build/' + goLevel.id : 'build'); };
        $('#gl').onclick = () => { SD.sfx('click'); SD.go('learn'); };
        document.querySelectorAll('.steps i').forEach((i) => i.classList.add('done'));
      }
      draw();
    },
    destroy() {},
  };

  /* ---------- Learn path view ---------- */
  SD.views.learn = {
    render(root) {
      let h = '<div class="view"><div class="page-head"><h1>' + SD.icon('book', 30) + ' مسار التعلم</h1><span class="badge blue latin">' + SD.doneCount() + '/' + SD.LESSONS.length + '</span>' +
        '<div class="progress" style="flex:1;min-width:140px;max-width:300px"><i style="width:' + (100 * SD.doneCount() / SD.LESSONS.length) + '%"></i></div></div>';
      const P = SD.PROFILES[SD.profile.level] || SD.PROFILES.student;
      h += '<div class="yt-card profile-bar">' + SD.icon(P.icon, 20) + '<span>مسارك: <b>' + P.title + '</b>. ' + P.note + '</span>' +
        (SD.profile.explore ? '<button class="yt-btn sm primary" id="unexplore">ارجع للمسار الموجّه</button>' : SD.profile.level === 'student' ? '<button class="yt-btn sm accent" id="explore" title="يفتح كل الدروس والمكونات من غير ترتيب">أنا عايز أستكشف</button>' : '') +
        '<button class="yt-btn sm" id="chg">غيّر مستواك</button></div>';
      const nl = SD.nextLesson();
      const pm = SD.openAll() ? null : SD.pendingMission(); // a finished lesson whose Build mission is still pending
      const pmLesson = pm ? SD.LESSONS.find((x) => SD.LESSON_MISSION[x.id] === pm.id) : null;
      let current = nl ? SD.LESSONS.indexOf(nl) : pmLesson ? SD.LESSONS.indexOf(pmLesson) : -1;
      SD.pathGroups(SD.profile.level).forEach((g) => {
        if (!g.lessons.length) return;
        const fold = g.optional && SD.profile.level !== 'student';
        h += (fold ? '<details class="group-opt"><summary class="group-title">' : '<div class="group-title">') + SD.icon(g.icon, 22) + g.title +
          (g.optional && SD.profile.level !== 'student' ? '<span class="badge">اختياري</span>' : '') + (fold ? '</summary>' : '</div>') +
          (g.sub ? '<p class="group-sub">' + g.sub + '</p>' : '') + '<div class="path">';
        g.lessons.forEach((L) => {
          const i = SD.LESSONS.indexOf(L);
          const done = !!SD.progress.done[L.id], open = SD.lessonOpen(i);
          const cls = done ? 'done' : open ? 'open' : 'locked';
          const why = open ? null : SD.lockReason(i), ms = SD.missionLevel(L.id), msDone = ms && SD.missionDone(L.id);
          const extra = (L.need ? '<p class="need-line"><b>المتطلب:</b> ' + L.need + '</p>' : '') + (why ? '<p class="lock-why">' + SD.icon('lock', 14) + why.text + '</p>' : '') +
            (ms ? '<div class="mission-row"><span class="badge ' + (msDone ? 'green' : 'yellow') + '">' + SD.icon(msDone ? 'check' : 'hammer', 12) + 'مهمة Build: ' + ms.title + '</span>' +
              (done && !msDone && !SD.openAll() ? '<button class="yt-btn sm primary" data-mission="' + ms.id + '">روح للمهمة</button>' : '') + '</div>' : '');
          h += '<div class="lnode ' + cls + (i === current ? ' pulse' : '') + '" data-id="' + L.id + '"><div class="dot">' + SD.icon(done ? 'check' : open ? L.icon : 'lock', 30) + '</div>' +
            '<div class="txt yt-card"><h3>' + L.title + '</h3><p>' + L.sub + '</p>' + extra +
            ((L.unlocks.length || L.practice || L.containers) ? '<div class="unlocks">' + ((L.practice || L.containers) ? '<span class="badge yellow">' + SD.icon('hammer', 12) + 'تطبيق عملي</span>' : '') + L.unlocks.map((u) => '<span class="badge ' + (done ? 'green' : '') + '">' + SD.icon(SD.COMP[u].icon, 12) + SD.COMP[u].label + '</span>').join('') + '</div>' : '') + '</div></div>';
        });
        h += '</div>' + (fold ? '</details>' : '');
      });
      root.innerHTML = h + '</div>';
      $('#chg', root).onclick = () => { SD.sfx('click'); SD.wizard(true); };
      if ($('#explore', root)) $('#explore', root).onclick = () => { SD.sfx('unlock'); SD.setExplore(true); };
      if ($('#unexplore', root)) $('#unexplore', root).onclick = () => { SD.sfx('click'); SD.setExplore(false); };
      root.querySelectorAll('[data-mission]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); SD.sfx('click'); SD.go('build/' + b.dataset.mission); }));
      root.querySelectorAll('.lnode').forEach((el) => (el.onclick = () => {
        if (el.classList.contains('locked')) { SD.sfx('locked'); const r = SD.lockReason(SD.LESSONS.findIndex((x) => x.id === el.dataset.id)); SD.toast(r ? r.text : 'خلص الدرس اللي قبله الأول.', 'bad'); return; }
        SD.sfx('click');
        SD.go('lesson/' + el.dataset.id);
      }));
    },
    destroy() {},
  };
})();
