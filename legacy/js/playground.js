/* Playground: a full-window system design whiteboard (tldraw-like).
   Canvas fills the screen; floating panels: library (Components / Use cases) on the right,
   simulation (traffic + metrics) on the left, actions on top, toolbox + zoom at the bottom. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.views = SD.views || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const KEY = 'sd2:playground';
  const UI_KEY = 'sd2:playground:ui';
  const OLD_KEY = 'sd2:graph:playground'; // the old v2 Playground board: opened once if there is no new save
  const TR = [['read', 'قراءة'], ['write', 'كتابة'], ['static', 'ملفات ثابتة'], ['upload', 'شغل تقيل']];
  const DEFAULT_TRAFFIC = { static: 40, read: 80, write: 10, upload: 0 };
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const CAT_VAR = { edge: '--accent', compute: '--primary', data: '--foreground', async: '--success' };
  const LEVEL_CLS = { 'سهل': 'green', 'متوسط': 'yellow', 'صعب': 'red' };

  /* Rough real-world monthly prices (USD) for the equivalent cloud piece. Illustrative, not a quote. */
  const REAL = {
    app: { usd: 70, what: 'VM متوسطة (زي EC2 t3.large / GCE e2-standard-2)' },
    lb: { usd: 22, what: 'Load Balancer مُدار (ALB / Cloud LB) + استهلاك بسيط' },
    cdn: { usd: 30, what: 'CDN (CloudFront / Cloud CDN) لحجم متوسط' },
    cache: { usd: 50, what: 'Redis مُدار (ElastiCache / Memorystore) حجم صغير' },
    db: { usd: 130, what: 'Database مُدارة (RDS / Cloud SQL) حجم صغير' },
    replica: { usd: 130, what: 'Read Replica بنفس حجم الـ DB' },
    queue: { usd: 5, what: 'Queue مُدارة (SQS / Pub/Sub): بتتحاسب بالاستهلاك' },
    worker: { usd: 35, what: 'VM صغيرة أو container للـ Worker' },
    storage: { usd: 25, what: 'Object Storage (S3 / GCS) + طلبات ونقل' },
  };
  const DOMAIN_USD_YEAR = 12;
  // The Playground draws wide cards; use case layouts were made for the small tiles, so spread them sideways.
  const CARD_SX = 1.7;
  const spread = (nodes) => nodes.map((n) => Object.assign({}, n, { x: Math.round(n.x * CARD_SX) }));
  /* monthly USD of one piece; a custom component scales its base's price by its game cost */
  const usdOf = (t) => {
    const c = SD.COMP[t];
    if (!c) return 0;
    if (REAL[t]) return REAL[t].usd;
    const b = c.base && REAL[c.base];
    if (!b) return 0;
    const bc = SD.COMP[c.base].cost || 1;
    return Math.round(b.usd * (c.cost / bc));
  };
  const MIXES = {
    read: { label: 'قراءة كتير (80% قراءة)', m: { static: 0.1, read: 0.8, write: 0.1, upload: 0 } },
    bal: { label: 'متوازن', m: { static: 0.25, read: 0.45, write: 0.25, upload: 0.05 } },
    write: { label: 'كتابة كتير', m: { static: 0.05, read: 0.3, write: 0.6, upload: 0.05 } },
    media: { label: 'ميديا ورفع ملفات', m: { static: 0.4, read: 0.2, write: 0.1, upload: 0.3 } },
    custom: { label: 'مخصص (لكل نوع لوحده)' },
  };
  const rpsOf = (v) => Math.max(1, Math.round(Math.pow(10, v / 25))); // slider 0..100 -> 1..10,000
  const vOf = (rps) => Math.max(0, Math.min(100, Math.round(25 * Math.log10(Math.max(1, rps)))));
  const fmt = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'K' : String(n));
  const money = (n) => '$' + (n >= 100 ? Math.round(n).toLocaleString('en-US') : n.toFixed(n >= 10 ? 0 : 2));
  const SPIKES = [1, 1.3, 1.6, 2, 3, 5, 10];
  const mixTraffic = (mix, v) => {
    const rps = rpsOf(v), m = MIXES[mix].m, t = {};
    Object.keys(m).forEach((k) => (t[k] = Math.round(rps * m[k] * 100) / 100));
    return t;
  };
  const sumTraffic = (t) => Object.keys(t).reduce((a, k) => a + (+t[k] || 0), 0);

  SD.views.playground = {
    render(root) {
      let board = null, live = false, dead = null, onResize = null, onFs = null, onKey = null;
      let st = { traffic: Object.assign({}, DEFAULT_TRAFFIC), farMs: 0, spike: 1.3, uc: null, mix: 'bal', v: 50 };
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
      if (saved) st = Object.assign(st, { traffic: Object.assign({}, DEFAULT_TRAFFIC, saved.traffic), farMs: saved.farMs || 0, spike: saved.spike || 1.3, uc: saved.uc || null, mix: MIXES[saved.mix] ? saved.mix : 'custom', v: saved.v != null ? saved.v : 50 });
      else {
        // first visit after the redesign: bring over the old Playground's board and load settings
        try {
          const old = JSON.parse(localStorage.getItem(OLD_KEY)), os = JSON.parse(localStorage.getItem('sd2:pg:settings')) || {};
          if (old && old.nodes) saved = { nodes: old.nodes, edges: old.edges };
          if (MIXES[os.mix]) st.mix = os.mix;
          if (os.v != null) st.v = os.v;
        } catch (e) {}
      }
      if (st.mix !== 'custom') st.traffic = mixTraffic(st.mix, st.v);
      const narrow = window.innerWidth < 900;
      let ui = { lib: !narrow, sim: false, tab: 'comps' };
      try { ui = Object.assign(ui, JSON.parse(localStorage.getItem(UI_KEY)) || {}); } catch (e) {}
      // components are always visible when you open the Playground (except on phones)
      ui.lib = window.innerWidth >= 600;
      ui.tab = 'comps';
      const saveUi = () => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) {} };
      let query = '';

      document.body.classList.add('pg-app');
      this.destroy = () => {
        document.body.classList.remove('pg-app');
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        if (onResize) window.removeEventListener('resize', onResize);
        if (onFs) document.removeEventListener('fullscreenchange', onFs);
        if (onKey) window.removeEventListener('keydown', onKey);
        if (board) board.destroy();
        board = null;
      };

      const H = SD.guide && SD.guide.helpHtml ? SD.guide.helpHtml : () => '';
      // Layout «Canvas first»: the board fills the screen and everything else floats around it.
      //   start edge: a rail (Components / Use cases / Help, then full screen + clear) that opens a drawer
      //   top-left: the scoreboard (key numbers + verdict, expands into notes and cost)
      //   bottom: the dock (run, load, usage type, advanced, Chaos)   left: the drawing tools (vertical)
      root.innerHTML =
        '<div class="pg-shell" id="shell" data-testid="pg-shell"><div class="pg-canvas" id="bhost" data-testid="pg-board"></div>' +
        // rail
        '<nav class="pg-rail fl" id="rail" aria-label="Playground">' +
        '<button class="rb" data-tab="comps" data-testid="pg-tab-comps">' + SD.icon('app', 20) + '<span>Components</span></button>' +
        '<button class="rb" data-tab="uc" data-testid="pg-tab-usecases">' + SD.icon('layers', 20) + '<span>Use cases</span></button>' +
        '<button class="rb" data-tab="help" id="pg-help">' + SD.icon('help', 20) + '<span>مساعدة</span></button>' +
        '<span class="grow"></span>' +
        '<button class="rb sm" id="pg-fs" data-testid="pg-fullscreen" title="Full screen (F)" aria-label="Full screen">' + SD.icon('fullscreen', 18) + '</button>' +
        '<button class="rb sm danger" id="pg-clr" data-testid="pg-clear" title="امسح البورد (Ctrl+Z يرجّعها)" aria-label="امسح البورد">' + SD.icon('trash', 18) + '</button>' +
        '<button class="rb sm" id="libOpen" data-testid="pg-library-open" title="افتح / اقفل الدرج" aria-label="افتح / اقفل الدرج">' + SD.icon('panel', 18) + '</button></nav>' +
        // drawer
        '<aside class="pg-lib fl" id="lib" data-testid="pg-library"><header class="lib-head"><b id="libTitle"></b><span class="lib-hint" id="libHint"></span>' +
        '<button class="lib-hide" id="libHide" data-testid="pg-library-hide" title="اقفل" aria-label="اقفل">' + SD.icon('x', 16) + '</button></header>' +
        '<div class="lib-body" id="libBody"></div><div class="lib-tip" id="tip"></div></aside>' +
        // scoreboard
        '<aside class="pg-sim fl" id="sim" data-testid="pg-sim"><div id="analysisPanel"><div class="sim-stats" data-testid="pg-sim-stats"><div class="pg-mets" id="mets" data-testid="pg-metrics"></div></div>' +
        '<div id="verdict" data-testid="pg-verdict"></div></div>' +
        '<button class="sim-head" id="simHead" data-testid="pg-sim-toggle" aria-expanded="false"><span>الملاحظات والتكلفة</span><span class="wcnt" id="wcnt"></span>' + SD.icon('chev', 14, 'chev') + '</button>' +
        '<div class="sim-body"><div class="sim-sec"><h4>' + SD.icon('warn', 15) + 'ملاحظات<small>دوس على أي ملاحظة توديك للمكان</small></h4><div class="warns" id="warns" data-testid="pg-warnings"></div></div>' +
        '<div class="sim-sec" id="costPanel"><h4>' + SD.icon('bolt', 15) + 'التكلفة الشهرية (تقريبية)' + H('pgcost') + '</h4><div id="cost" data-testid="pg-cost"></div></div></div></aside>' +
        // dock
        '<div class="pg-dock fl" id="loadPanel">' +
        '<button class="pbtn accent big" id="pg-live" data-testid="pg-live">' + SD.icon('play', 18) + '<span>شغّل الـ traffic</span></button>' +
        '<span class="vsep"></span><div class="trf" id="trf" data-testid="pg-traffic"></div><span class="vsep"></span>' +
        '<button class="pbtn" id="pg-chaos" data-testid="pg-chaos" disabled title="شغّل الـ traffic الأول، وبعدين Chaos Monkey يوقّع أكتر component عليه ضغط">' + SD.icon('skull', 16) + '<span>Chaos</span></button></div>' +
        '</div>';

      const shell = $('#shell');
      const tip = $('#tip');
      const DEFAULT_TIP = 'اسحب component على الـ board. اسحب على الفاضي علشان تحدد كذا حاجة مرة واحدة. اضغط ? تشوف كل الاختصارات.';

      board = new SD.Board($('#bhost'), {
        mode: 'edit', tools: 'full', wheelPan: true, cards: true, traffic: st.traffic, farMs: st.farMs,
        emptyText: '<div class="pg-empty"><b>البورد فاضية</b><span>اسحب components من الدرج اللي على اليمين ووصّلها بالمستخدم</span><span>أو افتح <b>Use case</b> جاهزة</span></div>',
        onChange: () => { dead = null; save(); update(); },
        onSelect: (n) => { if (n && n.type !== 'client') showTip(n.type); },
        onToast: (t, k) => SD.toast(t, k),
      });
      SD.activeBoard = board;
      const known = (g) => {
        const nodes = (g.nodes || []).filter((n) => SD.COMP[n.type]);
        const ids = new Set(nodes.map((n) => n.id));
        return { nodes, edges: (g.edges || []).filter((e) => ids.has(e.from) && ids.has(e.to)), stickies: g.stickies || [] };
      };

      /* ---------- layout: panels + full screen ---------- */
      function layout() {
        const tb = document.getElementById('topbar');
        shell.style.top = shell.classList.contains('is-full') ? '0px' : (tb ? tb.offsetHeight : 0) + 'px';
        shell.classList.toggle('lib-closed', !ui.lib);
        shell.classList.toggle('sim-open', ui.sim);
        $('#simHead').setAttribute('aria-expanded', String(!!ui.sim));
        $('#rail').querySelectorAll('[data-tab]').forEach((b) => { const on = !!ui.lib && b.dataset.tab === ui.tab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
        const lib = $('#lib'), rail = $('#rail'), dock = $('#loadPanel');
        // the vertical tools sit under the (closed) scoreboard
        shell.style.setProperty('--simH', ($('#analysisPanel').offsetHeight + $('#simHead').offsetHeight + 34) + 'px');
        // fit the design into the free area: right of the tools, under the scoreboard, above the dock, left of the rail (+ drawer)
        board.fitPad = {
          top: $('#analysisPanel').offsetHeight + 56,
          right: rail.offsetWidth + 20 + (ui.lib ? lib.offsetWidth + 12 : 0),
          left: 64,
          bottom: dock.offsetHeight + 30,
        };
        // the dock centers in the free area, never under the drawer
        shell.style.setProperty('--freeR', board.fitPad.right + 'px');
        shell.classList.toggle('dock-compact', shell.clientWidth - board.fitPad.right - 140 < 800);
        // keep the empty-board hint in the free area, to the right of the user (client)
        board.hint.style.padding = '0 ' + board.fitPad.right + 'px 0 ' + (board.fitPad.left + 200) + 'px';
        board.sizeCanvas();
      }
      onResize = layout;
      window.addEventListener('resize', onResize);
      function setFull(on) {
        shell.classList.toggle('is-full', on);
        $('#pg-fs').innerHTML = SD.icon(on ? 'exitfs' : 'fullscreen', 18);
        $('#pg-fs').title = on ? 'اخرج من Full screen (F)' : 'Full screen (F)';
        layout();
      }
      function toggleFull() {
        const on = !shell.classList.contains('is-full');
        const de = document.documentElement;
        if (on && de.requestFullscreen) de.requestFullscreen().catch(() => {});
        if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
        setFull(on);
        SD.sfx('click');
      }
      onFs = () => { if (!document.fullscreenElement && shell.classList.contains('is-full')) setFull(false); };
      document.addEventListener('fullscreenchange', onFs);
      $('#pg-fs').onclick = toggleFull;
      onKey = (e) => {
        const t = e.target || {};
        if (/INPUT|TEXTAREA|SELECT/.test(t.tagName || '') || t.isContentEditable || document.querySelector('.overlay')) return;
        if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) { e.preventDefault(); toggleFull(); }
        if (e.key === 'Escape' && shell.classList.contains('is-full') && !document.fullscreenElement) setFull(false);
      };
      window.addEventListener('keydown', onKey);
      $('#libHide').onclick = () => { ui.lib = false; saveUi(); layout(); };
      $('#libOpen').onclick = () => { if (ui.lib) { ui.lib = false; saveUi(); layout(); } else setTab(ui.tab); };
      const refitEmpty = () => { if (board && board.getGraph().nodes.length <= 1) board.fit(); };
      $('#simHead').onclick = () => { ui.sim = !ui.sim; saveUi(); layout(); };

      // boards saved before the card redesign were laid out for the small tiles: spread them once
      if (saved && saved.nodes && saved.layout !== 'cards') saved.nodes = spread(saved.nodes);
      board.setGraph(saved && saved.nodes ? known(saved) : { nodes: [{ id: 'client', type: 'client', x: 40, y: 240 }], edges: [] });
      // the drawer starts open on an empty board (you need components); coming back to a design, the design gets the screen
      ui.lib = window.innerWidth >= 600 && board.getGraph().nodes.length <= 1;
      layout();
      requestAnimationFrame(() => board && board.fit());

      function save() {
        const g = board.getGraph();
        try { localStorage.setItem(KEY, JSON.stringify({ layout: 'cards', nodes: g.nodes, edges: g.edges, stickies: g.stickies, traffic: st.traffic, farMs: st.farMs, spike: st.spike, uc: st.uc, mix: st.mix, v: st.v })); } catch (e) {}
      }

      /* ---------- library: tabs ---------- */
      const TABS = { comps: ['Components', 'اسحب على البورد أو دوس'], uc: ['Use cases', 'تصميمات جاهزة'], help: ['إزاي تلعب', ''] };
      function setTab(t) {
        ui.tab = t;
        ui.lib = true;
        saveUi();
        $('#libTitle').textContent = TABS[t][0];
        $('#libHint').textContent = TABS[t][1];
        $('#tip').hidden = t !== 'comps';
        if (t === 'comps') drawComps(); else if (t === 'uc') drawUcs(); else drawHelp();
        layout();
      }
      // a rail button opens its tab; clicking the tab that is already open closes the drawer (so does its X)
      $('#rail').querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => {
        SD.sfx('click');
        if (ui.lib && ui.tab === b.dataset.tab) { ui.lib = false; saveUi(); layout(); return; }
        setTab(b.dataset.tab);
      }));
      function drawHelp() {
        $('#pg-help').classList.remove('new');
        const step = (n, t) => '<div class="help-step"><span class="n latin">' + n + '</span><span>' + t + '</span></div>';
        $('#libBody').innerHTML =
          step(1, 'اسحب components من <b>Components</b> وسيبها على البورد، أو افتح <b>Use case</b> جاهزة.') +
          step(2, 'وصّل: اختار أداة التوصيل (C) ودوس على component وبعدين على التاني.') +
          step(3, 'اختار الحمل من الشريط اللي تحت ودوس <b>شغّل الـ traffic</b>.') +
          step(4, 'الأرقام الحمرا والصفرا على الـ components مشاكل. دوس عليها تعرف السبب.') +
          '<div class="help-acts"><button class="yt-btn sm" id="hTour">' + SD.icon('spark', 15) + 'جولة سريعة</button>' +
          '<button class="yt-btn sm" id="hKeys">' + SD.icon('keyboard', 15) + 'الاختصارات</button></div>';
        $('#hTour').onclick = () => startTour();
        $('#hKeys').onclick = () => board.toggleKeys(true);
      }

      function drawComps() {
        const body = $('#libBody');
        body.innerHTML = '<label class="lib-search">' + SD.icon('search', 15) + '<input id="q" data-testid="pg-search" placeholder="دوّر على component..." value="' + esc(query) + '"></label><div id="cats"></div>' +
          '<button class="yt-btn sm lib-new" id="pg-new" data-testid="pg-new-component">' + SD.icon('plus', 14) + 'اعمل component بتاعك</button>';
        const q = $('#q');
        q.oninput = () => { query = q.value; drawCats(); };
        $('#pg-new').onclick = () => customModal(null);
        drawCats();
      }
      function drawCats() {
        const qq = query.trim().toLowerCase();
        const match = (t) => { const c = SD.COMP[t]; return !qq || (c.label + ' ' + c.en + ' ' + (SD.catOf(t) || {}).label).toLowerCase().includes(qq); };
        const html = SD.CATS.map((k) => {
          const types = k.bases.concat(SD.custom.filter((c) => c.catId === k.id).map((c) => c.id)).filter(match);
          if (!types.length) return '';
          return '<div class="pcat"><h4><i class="cat-' + k.cat + '"></i>' + (k.ar || k.label) + '</h4><div class="lib-grid">' +
            types.map((t) => {
              const c = SD.COMP[t];
              const short = String(c.desc || '').split(/[.:،]/)[0];
              return '<div class="litem cat-' + c.cat + (c.custom ? ' custom' : '') + '" data-testid="pg-palette-item" data-t="' + t + '" title="' + esc(c.label) + '"><span class="pi">' + SD.icon(c.icon, 18) + '</span>' +
                '<span class="lt"><b>' + esc(c.label) + '</b><small>' + esc(short) + '</small></span><span class="lm latin">' + (isFinite(c.cap) ? fmt(c.cap) + '/s' : '') + '<br>$' + usdOf(t) + '</span>' +
                (c.custom ? '<span class="pact"><button data-edit="' + t + '" title="تعديل" aria-label="تعديل">' + SD.icon('edit', 12) + '</button><button data-delc="' + t + '" title="حذف" aria-label="حذف">' + SD.icon('trash', 12) + '</button></span>' : '') + '</div>';
            }).join('') + '</div></div>';
        }).join('');
        const cats = $('#cats');
        cats.innerHTML = html || '<p class="lib-empty">مفيش component بالاسم ده. <button class="linkbtn" id="mk">اعمله؟</button></p>';
        const mk = $('#mk');
        if (mk) mk.onclick = () => customModal(null, query.trim());
        cats.querySelectorAll('.litem').forEach((el) => {
          const t = el.dataset.t;
          el.addEventListener('mouseenter', () => showTip(t));
          el.addEventListener('pointerdown', (e) => {
            if (e.target.closest('.pact') || board.running) return;
            SD.paletteDrag(e, t, board);
          });
        });
        cats.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); customModal(SD.custom.find((c) => c.id === b.dataset.edit)); }));
        cats.querySelectorAll('[data-delc]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); deleteCustom(b.dataset.delc); }));
      }
      function showTip(t) {
        const c = SD.COMP[t];
        if (!c) return;
        const r = REAL[t] || (c.base && REAL[c.base]);
        tip.innerHTML = '<b>' + esc(c.label) + '</b> <span class="latin muted">cap ' + c.cap + '/s · ~$' + usdOf(t) + '/شهر</span><br>' + esc(c.desc) + (c.con ? '<br><span class="muted">العيب: ' + c.con + '</span>' : '') + (r ? '<br><span class="muted">' + esc(r.what) + '</span>' : '');
      }
      tip.textContent = DEFAULT_TIP;

      function drawUcs() {
        const body = $('#libBody');
        body.innerHTML = '<p class="lib-sub">تصميمات حقيقية جاهزة. افتح واحدة، شغّل عليها الـ traffic، واشرح أو عدّل براحتك.</p>' +
          '<button class="uc-row blank" data-testid="pg-usecase" data-id="">' + SD.icon('plus', 18) + '<span><b>بورد فاضية</b><small>ابدأ من الصفر</small></span></button>' +
          SD.USECASES.map((u) => {
            const on = u.id === st.uc;
            return '<div class="uc-row' + (on ? ' on' : '') + '" data-testid="pg-usecase" data-id="' + u.id + '" role="button" tabindex="0"><span class="uc-ic">' + SD.icon('layers', 18) + '</span><span class="uc-txt"><b>' + u.title + '</b><small class="latin">' + u.en + '</small></span>' +
              '<span class="badge ' + LEVEL_CLS[u.level] + '">' + u.level + '</span>' +
              (on ? '<div class="uc-more">' + u.desc + '<ul>' + u.points.map((p) => '<li>' + p + '</li>').join('') + '</ul></div>' : '') + '</div>';
          }).join('');
        body.querySelectorAll('.uc-row').forEach((el) => {
          const go = () => {
            if (!el.dataset.id) { blank(); return; }
            if (el.dataset.id === st.uc) return;
            loadUc(SD.USECASES.find((u) => u.id === el.dataset.id));
          };
          el.onclick = go;
          el.onkeydown = (e) => { if (e.key === 'Enter') go(); };
        });
      }
      function blank() {
        if (board.running) return;
        board.clear();
        st.uc = null;
        board.fit();
        save();
        drawUcs();
        SD.toast('بورد فاضية. Ctrl+Z يرجّع اللي كان موجود.', 'good');
      }
      { const open = ui.lib; setTab(ui.tab === 'uc' ? 'uc' : 'comps'); ui.lib = open; saveUi(); layout(); }

      /* ---------- traffic controls ---------- */
      function drawTraffic() {
        const custom = st.mix === 'custom';
        const rps = custom ? Math.round(sumTraffic(st.traffic)) : rpsOf(st.v);
        const far = [[0, 'قريبين'], [40, 'متوسط'], [80, 'بعيد'], [150, 'بعيد جدا']];
        const advOpen = !!($('#adv') && !$('#adv').hidden);
        $('#trf').innerHTML =
          '<div class="d-load chip"><label class="d-lbl" for="rps">الحمل</label>' +
          '<input type="range" id="rps" min="0" max="100" step="1" value="' + (custom ? vOf(rps) : st.v) + '" aria-label="طلبات في الثانية"><output class="latin d-val" id="rpsv">' + fmt(rps) + '/s</output><span class="d-sub" id="usersv" hidden></span></div>' +
          '<label class="d-mix chip"><span class="d-lbl">الاستخدام</span><select id="mix">' + Object.keys(MIXES).map((k) => '<option value="' + k + '"' + (k === st.mix ? ' selected' : '') + '>' + MIXES[k].label + '</option>').join('') + '</select></label>' +
          '<div class="d-adv"><button class="pbtn" id="advBtn" aria-expanded="' + advOpen + '" title="الذروة، بُعد المستخدمين، وكل نوع طلب لوحده">' + SD.icon('bolt', 15) + '<span>ذروة <b class="latin">x' + st.spike + '</b></span>' + SD.icon('chev', 12, 'chev') + '</button>' +
          '<div class="adv-pop fl" id="adv"' + (advOpen ? '' : ' hidden') + '><b class="adv-t">إعدادات متقدمة</b>' +
          '<div class="row2"><label>الذروة <select id="spk">' + SPIKES.concat(SPIKES.indexOf(st.spike) < 0 ? [st.spike] : []).map((v) => '<option value="' + v + '"' + (v === st.spike ? ' selected' : '') + '>x' + v + '</option>').join('') + '</select></label>' +
          '<label>المستخدمين <select id="far">' + far.map(([v, l]) => '<option value="' + v + '"' + (v === st.farMs ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label></div>' +
          (custom ? TR.map(([k, l]) => '<label class="tr-k">' + l + '<input type="range" min="0" max="800" step="10" data-k="' + k + '" value="' + st.traffic[k] + '"><output class="latin">' + st.traffic[k] + '/s</output></label>').join('') +
            '<p class="cc-help">"شغل تقيل" زي رفع الفيديو والصور: محتاج Queue وWorkers.</p>'
            : '<p class="cc-help">اختار «مخصص» من نوع الاستخدام علشان تتحكم في كل نوع طلب لوحده.</p>') +
          '</div></div>';
        $('#advBtn').onclick = () => { const p = $('#adv'); p.hidden = !p.hidden; $('#advBtn').setAttribute('aria-expanded', String(!p.hidden)); };
        const users = () => {
          const r = st.mix === 'custom' ? Math.round(sumTraffic(st.traffic)) : rpsOf(st.v);
          $('#rpsv').textContent = fmt(r) + '/s';
          $('#usersv').textContent = '≈ ' + fmt(r * 10) + ' مستخدم في نفس الوقت · الذروة ' + fmt(Math.round(r * st.spike)) + '/s';
          $('#usersv').closest('.d-load').title = $('#usersv').textContent + ' (كل مستخدم بيبعت طلب كل ~10 ثواني)';
        };
        users();
        const changed = () => { board.traffic = st.traffic; dead = null; save(); update(); };
        $('#rps').oninput = (e) => {
          const v = +e.target.value;
          if (st.mix === 'custom') {
            // keep the custom proportions, scale the total
            const cur = sumTraffic(st.traffic) || 1, k = rpsOf(v) / cur;
            Object.keys(st.traffic).forEach((t) => (st.traffic[t] = Math.round(st.traffic[t] * k * 100) / 100));
            $('#trf').querySelectorAll('input[data-k]').forEach((r) => { r.value = st.traffic[r.dataset.k]; r.nextElementSibling.textContent = Math.round(st.traffic[r.dataset.k]) + '/s'; });
          } else {
            st.v = v;
            st.traffic = mixTraffic(st.mix, v);
          }
          users(); changed();
        };
        $('#mix').onchange = (e) => {
          st.mix = e.target.value;
          if (st.mix === 'custom') st.traffic = Object.assign({}, DEFAULT_TRAFFIC, st.traffic);
          else st.traffic = mixTraffic(st.mix, st.v);
          drawTraffic(); changed();
        };
        $('#trf').querySelectorAll('input[data-k]').forEach((r) => (r.oninput = () => {
          st.traffic[r.dataset.k] = +r.value;
          r.nextElementSibling.textContent = r.value + '/s';
          const rr = $('#rps');
          rr.value = vOf(sumTraffic(st.traffic));
          users(); changed();
        }));
        $('#spk').onchange = (e) => { st.spike = +e.target.value; users(); save(); update(); $('#advBtn b').textContent = 'x' + st.spike; };
        $('#far').onchange = (e) => { st.farMs = +e.target.value; board.farMs = st.farMs; save(); update(); };
      }
      drawTraffic();

      /* ---------- metrics + live simulation ---------- */
      /** Center the view on the first of `ids` (zooming in a little if the board is far out) and flash them. */
      function jumpTo(ids) {
        const n = ids && ids.length && board.nodeById(ids[0]);
        if (!n) return;
        const c = board.center(n), fp = board.fitPad || {}, z = Math.max(board.z, 0.85);
        const W = board.el.clientWidth, H = board.el.clientHeight;
        const cx = (fp.left || 0) + (W - (fp.left || 0) - (fp.right || 0)) / 2, cy = (fp.top || 0) + (H - (fp.top || 0) - (fp.bottom || 0)) / 2;
        board.world.classList.add('glide');
        board.setView(cx - c.x * z, cy - c.y * z, z);
        setTimeout(() => board.world && board.world.classList.remove('glide'), 400);
        board.highlight(ids);
        clearTimeout(jumpTo.t);
        jumpTo.t = setTimeout(() => board && board.highlight([]), 1800);
      }
      // a pin on a component opens the notes on its line (capture: the board must not start a drag)
      $('#bhost').addEventListener('pointerdown', (e) => {
        const pin = e.target.closest && e.target.closest('.pin');
        if (!pin) return;
        e.stopPropagation();
        e.preventDefault();
        if (!ui.sim) { ui.sim = true; saveUi(); layout(); }
        const row = $('#warns .warn[data-n="' + pin.dataset.n + '"]');
        if (row) { row.scrollIntoView({ block: 'nearest' }); row.classList.remove('ping'); void row.offsetWidth; row.classList.add('ping'); }
      }, true);
      shell.addEventListener('pointerdown', (e) => {
        const p = $('#adv');
        if (p && !p.hidden && !e.target.closest('.d-adv')) { p.hidden = true; $('#advBtn').setAttribute('aria-expanded', 'false'); }
      });
      const tone = (ok, mid) => (ok ? 'good' : mid ? 'warn' : 'bad');
      function update() {
        const G = board.getGraph();
        const m = SD.evaluate(G, { goals: [], stars: [], spike: st.spike });
        const real = G.nodes.length > 1 && m.base.success > 0.01;
        const p = m.peak;
        const bn = p.bottleneck && p.util[p.bottleneck] > 1.02 ? board.nodeById(p.bottleneck) : null;
        const vals = {
          succ: [Math.round(p.success * 100) + '%', tone(p.success >= 0.97, p.success >= 0.85)],
          lat: [p.latency > 9000 ? '--' : Math.round(p.latency) + 'ms', tone(p.latency <= 120, p.latency <= 250)],
          spof: [m.spof, tone(m.spof === 0, m.spof <= 2)],
          cost: [money(monthly(G).total), ''],
        };
        // the 4 numbers that matter stay in view; Bottleneck and complexity show when the scoreboard is open
        const pm = (label, val, cls, extra) => '<div class="pm ' + (real ? cls : '') + (extra ? ' x' : '') + '"><small>' + label + '</small><b>' + (real ? val : '-') + '</b></div>';
        $('#mets').innerHTML =
          pm('نجاح الطلبات', vals.succ[0], vals.succ[1]) + pm('Latency', vals.lat[0], vals.lat[1]) + pm('SPOF', vals.spof[0], vals.spof[1]) + pm('التكلفة', vals.cost[0], '') +
          pm('Bottleneck', bn ? '<span class="ar">' + esc(SD.COMP[bn.type].label) + '</span>' : 'مفيش', bn ? 'bad' : 'good', true) +
          pm('التعقيد', m.complexity, tone(m.complexity <= 35, m.complexity <= 60), true);
        // notes: numbered; the ones that are problems also get a numbered pin on their component
        const w = m.warnings.map((x, i) => Object.assign({ n: i + 1 }, x));
        const pins = {};
        w.forEach((x) => { if (x.sev !== 'info') (x.ids || []).forEach((id) => { if (!pins[id]) pins[id] = { n: x.n, sev: x.sev === 'bad' ? 'bad' : 'warn' }; }); });
        board.setPins(real ? pins : {});
        $('#warns').innerHTML = w.length ? w.map((x) => '<button class="warn ' + x.sev + '" data-n="' + x.n + '"><span class="wn latin">' + x.n + '</span><span>' + esc(x.text) + '</span></button>').join('') : '<div class="muted" style="font-size:.82rem;font-weight:700">مفيش ملاحظات.</div>';
        const probs = w.filter((x) => x.sev !== 'info').length;
        $('#wcnt').textContent = w.length || '';
        $('#wcnt').className = 'wcnt' + (probs ? ' has-probs' : '');
        shell.querySelectorAll('#warns .warn[data-n]').forEach((el) => {
          const ids = w[+el.dataset.n - 1].ids || [];
          el.onmouseenter = () => board.highlight(ids);
          el.onmouseleave = () => board.highlight([]);
          el.onclick = () => jumpTo(ids);
        });
        const pk = m.peak, okP = pk.success >= 0.97 && pk.maxUtil <= 1.02, mid = pk.success >= 0.8;
        $('#verdict').innerHTML = !real ? '<div class="pg-verdict none">ابني تصميم ووصّل المستخدم بـ Database علشان يبان التحليل.</div>' :
          '<div class="pg-verdict ' + (okP ? 'good' : mid ? 'warn' : 'bad') + '">' +
          (okP ? 'تصميمك مستحمل حتى الذروة (x' + st.spike + ').' : mid ? 'بيتعب وقت الذروة' + (bn ? ': ' + esc(SD.COMP[bn.type].label) + ' هو الاختناق.' : '.') : 'هيقع تحت الحمل ده' + (bn ? '. الاختناق: ' + esc(SD.COMP[bn.type].label) + '.' : '.')) + '</div>';
        drawCost(G);
        board.paint(m);
        if (live) board.setScenario(SD.analyze(G, { mult: st.spike, dead: dead ? new Set([dead]) : undefined }));
      }
      function monthly(G) {
        const counts = {};
        G.nodes.filter((n) => n.type !== 'client' && SD.COMP[n.type]).forEach((n) => (counts[n.type] = (counts[n.type] || 0) + 1));
        let total = DOMAIN_USD_YEAR / 12;
        const rows = Object.keys(counts).map((t) => { const c = counts[t] * usdOf(t); total += c; return [counts[t], t, c]; });
        return { rows, total };
      }
      function drawCost(G) {
        const { rows, total } = monthly(G);
        const rps = sumTraffic(st.traffic) || 1;
        const per1m = total / ((rps * 2592000) / 1e6);
        $('#cost').innerHTML = '<table class="res-table pg-cost"><tr><td>دومين (' + DOMAIN_USD_YEAR + '$ في السنة)</td><td class="latin">' + money(DOMAIN_USD_YEAR / 12) + '</td></tr>' +
          rows.map(([n, t, c]) => '<tr><td>' + n + ' × ' + esc(SD.COMP[t].label) + '</td><td class="latin">' + money(c) + '</td></tr>').join('') +
          '<tr><td><b>الإجمالي / شهر</b></td><td class="latin"><b>' + money(total) + '</b></td></tr>' +
          '<tr><td>تكلفة كل مليون طلب</td><td class="latin">' + money(per1m) + '</td></tr></table>' +
          '<p class="cc-help">أرقام تقريبية للتوضيح (مش عروض أسعار). الدومين من Namecheap/GoDaddy، والباقي إيجار شهري من AWS أو GCP.</p>';
      }
      function setLive(on) {
        live = on;
        dead = null;
        $('#pg-live').innerHTML = SD.icon(on ? 'stop' : 'play', 18) + '<span>' + (on ? 'وقّف الـ traffic' : 'شغّل الـ traffic') + '</span>';
        $('#pg-chaos').title = on ? 'Chaos Monkey: يوقّع أكتر component عليه ضغط' : 'شغّل الـ traffic الأول، وبعدين Chaos Monkey يوقّع أكتر component عليه ضغط';
        $('#pg-live').classList.toggle('danger', on);
        $('#pg-live').classList.toggle('accent', !on);
        $('#pg-chaos').disabled = !on;
        if (on) { SD.sfx('whoosh'); board.startLive(SD.analyze(board.getGraph(), { mult: st.spike })); }
        else { board.stopLive(); update(); }
      }
      $('#pg-live').onclick = () => {
        const G = board.getGraph();
        if (!live && (G.nodes.length < 2 || !G.edges.length)) { SD.sfx('error'); SD.toast('ابني تصميم الأول: وصّل المستخدم بحاجة.', 'bad'); return; }
        setLive(!live);
      };
      $('#pg-chaos').onclick = () => {
        if (!live) return;
        const G = board.getGraph();
        const v = SD.chaosVictim(G, SD.analyze(G, { mult: st.spike }));
        if (!v) return;
        dead = v;
        const n = board.nodeById(v);
        SD.sfx('alarm');
        setTimeout(() => SD.sfx('boom'), 300);
        const c = board.center(n);
        board.burst(c.x, c.y, 'hsl(var(--destructive))', 36);
        board.setScenario(SD.analyze(G, { mult: st.spike, dead: new Set([v]) }));
        SD.toast('Chaos Monkey وقّع ' + SD.COMP[n.type].label + '. أي تعديل بيرجّعه.', 'bad');
      };
      $('#pg-clr').onclick = () => {
        if (board.running) return;
        board.clear();
        st.uc = null;
        save();
        if (ui.tab === 'uc') drawUcs();
        SD.toast('اتمسح. Ctrl+Z يرجّعه.');
      };
      update();
      layout(); // the scoreboard has its real height now: fit the design around it

      /* ---------- page tour (first visit for students, or the header's «أعد التوجيه») ---------- */
      const TOUR_KEY = 'sd2:tour:pg:v2';
      let tourH = null;
      function startTour() {
        if (!SD.guide || !SD.PIECE_HELP) return;
        if (tourH) tourH.end(true);
        if (!ui.sim) { ui.sim = true; saveUi(); }
        if (!ui.lib || ui.tab !== 'comps') setTab('comps'); else layout();
        refitEmpty();
        const PH = SD.PIECE_HELP;
        const steps = [
          Object.assign({}, PH.board, { sel: '#bhost', text: 'بورد كاملة تشرح عليها: اسحب components، وصّلها بالمستخدم، وارسم مربعات واكتب notes. الأدوات على الشمال (V H C R T E).' }),
          Object.assign({}, PH.palette, { sel: '#lib', text: 'الدرج ده فيه كل الـ components. الزراير اللي جنبه بتفتح الـ Use cases الجاهزة والمساعدة.' }),
          Object.assign({}, PH.pgload, { text: 'هنا بتحدد الحمل: كام طلب في الثانية ونوع الاستخدام. «ذروة» فيها الإعدادات المتقدمة. وبعدين دوس «شغّل الـ traffic».' }),
          Object.assign({}, PH.pganalysis, { text: 'نتيجة تصميمك وقت الذروة: النجاح، الـ latency، نقط الضعف والتكلفة. لو فيه مشكلة هتلاقي رقمها على الـ component نفسه.' }),
          PH.pgcost,
        ];
        tourH = SD.guide.run(steps.map((x) => Object.assign({ optional: true }, x)), { seenKey: TOUR_KEY, endLabel: 'يلا نجرب!', onEnd: () => { tourH = null; } });
      }
      SD.pageGuide = startTour;
      let seenTour = false;
      try { seenTour = !!localStorage.getItem(TOUR_KEY); } catch (e) {}
      // no tour popping up on its own: the Help button carries a dot until it is opened
      if (!seenTour) $('#pg-help').classList.add('new');
      const prevDestroy = this.destroy;
      this.destroy = () => { if (tourH) tourH.end(true); prevDestroy(); };

      /* ---------- prebuilt use cases ---------- */
      function loadUc(uc) {
        if (board.running) return;
        st.traffic = Object.assign({}, uc.traffic);
        st.mix = 'custom';
        st.farMs = uc.farMs || 0;
        st.spike = uc.spike || 1.3;
        st.uc = uc.id;
        board.traffic = st.traffic;
        board.farMs = st.farMs;
        board.setGraph({ nodes: spread(uc.nodes), edges: uc.edges }, true);
        board.changed();
        board.fit();
        drawTraffic();
        if (ui.tab === 'uc') drawUcs();
        save();
        update();
        SD.sfx('unlock');
        SD.toast('اتفتح: ' + uc.title + '. Ctrl+Z يرجّع تصميمك القديم.', 'good');
      }

      /* ---------- custom components (fixed categories) ---------- */
      function customModal(existing, presetName) {
        const c = existing ? Object.assign({}, existing) : { label: presetName || '', catId: SD.CATS[0].id, base: SD.CATS[0].bases[0], cap: null, cost: null, desc: '' };
        let touched = !!existing;
        const ov = document.createElement('div');
        ov.className = 'overlay';
        ov.innerHTML = '<div class="modal"><h2>' + SD.icon(existing ? 'edit' : 'plus', 28) + (existing ? 'تعديل الـ component' : 'Component جديد') + '</h2>' +
          '<p class="cc-help">اختار اسم وcategory. الـ categories ثابتة، وكل component بيتصرف في الـ simulation زي نوع من أنواع الـ category بتاعته.</p>' +
          '<form class="cc-form" id="ccf" data-testid="pg-custom-form"><label>الاسم<input id="cc-name" maxlength="24" required placeholder="مثلا: Kafka، Elasticsearch، Auth Service" value="' + esc(c.label) + '"></label>' +
          '<div><b style="font-size:.9rem">الـ Category</b><div class="cc-cats" id="cc-cats" style="margin-top:.25rem"></div></div>' +
          '<label id="cc-base-l">بيتصرف زي<select id="cc-base"></select></label>' +
          '<div class="two"><label>السعة (طلب/ثانية)<input id="cc-cap" type="number" min="1" max="100000" required></label><label>التكلفة ($)<input id="cc-cost" type="number" min="0" max="10000" required></label></div>' +
          '<label>وصف (اختياري)<textarea id="cc-desc" rows="2" maxlength="160" placeholder="بيعمل إيه؟">' + esc(c.desc) + '</textarea></label>' +
          '<div class="modal-actions"><button type="button" class="yt-btn" id="cc-cancel">إلغاء</button><button type="submit" class="yt-btn primary">' + SD.icon('check', 16) + (existing ? 'حفظ' : 'ضيف للـ Components') + '</button></div></form></div>';
        document.body.appendChild(ov);
        const close = () => ov.remove();
        const capI = $('#cc-cap', ov), costI = $('#cc-cost', ov);
        function fillDefaults() {
          if (touched) return;
          capI.value = SD.COMP[c.base].cap;
          costI.value = SD.COMP[c.base].cost;
        }
        function drawCatsM() {
          $('#cc-cats', ov).innerHTML = SD.CATS.map((k) => '<button type="button" data-k="' + k.id + '" class="' + (k.id === c.catId ? 'on' : '') + '"><span style="width:12px;height:12px;border:2px solid #000;flex:none;background:hsl(var(' + CAT_VAR[k.cat] + '))"></span><span>' + k.label + '<small>' + k.ar + '</small></span></button>').join('');
          $('#cc-cats', ov).querySelectorAll('button').forEach((b) => (b.onclick = () => {
            c.catId = b.dataset.k;
            const k = SD.CATS.find((x) => x.id === c.catId);
            if (!k.bases.includes(c.base)) { c.base = k.bases[0]; touched = false; }
            drawCatsM();
          }));
          const k = SD.CATS.find((x) => x.id === c.catId);
          $('#cc-base', ov).innerHTML = k.bases.map((b) => '<option value="' + b + '"' + (b === c.base ? ' selected' : '') + '>' + SD.COMP[b].label + '</option>').join('');
          $('#cc-base-l', ov).style.display = k.bases.length > 1 ? '' : 'none';
          fillDefaults();
        }
        drawCatsM();
        if (existing) { capI.value = c.cap; costI.value = c.cost; }
        $('#cc-base', ov).onchange = (e) => { c.base = e.target.value; touched = false; fillDefaults(); };
        capI.oninput = costI.oninput = () => { touched = true; };
        $('#cc-cancel', ov).onclick = close;
        ov.addEventListener('pointerdown', (e) => { if (e.target === ov) close(); });
        ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
        $('#ccf', ov).onsubmit = (e) => {
          e.preventDefault();
          const label = $('#cc-name', ov).value.trim();
          if (!label) return;
          c.label = label;
          c.cap = Math.max(1, Math.min(100000, Math.round(+capI.value || SD.COMP[c.base].cap)));
          c.cost = Math.max(0, Math.min(10000, Math.round(+costI.value || 0)));
          c.desc = $('#cc-desc', ov).value.trim();
          SD.saveCustom(c);
          close();
          query = '';
          setTab('comps');
          board.render();
          update();
          SD.sfx('unlock');
          SD.toast(existing ? 'اتحفظ ' + label + '.' : label + ' اتضاف تحت ' + SD.CATS.find((k) => k.id === c.catId).label + '. اسحبه على الـ board.', 'good');
        };
        setTimeout(() => $('#cc-name', ov).focus(), 50);
      }
      function deleteCustom(id) {
        const c = SD.COMP[id];
        const used = board.nodes.filter((n) => n.type === id);
        if (!window.confirm('تمسح "' + c.label + '"؟' + (used.length ? ' هيتمسح كمان من الـ board (' + used.length + ').' : ''))) return;
        if (used.length) {
          board.setSelection(used.map((n) => n.id), []);
          board.deleteSelected();
        }
        SD.deleteCustom(id);
        drawCats();
        tip.textContent = DEFAULT_TIP;
      }
    },
    destroy() {},
  };
})();
