/* Playground: a full-window system design whiteboard (tldraw-like).
   Canvas fills the screen; floating panels: library (Components / Use cases) on the right,
   simulation (traffic + metrics) on the left, actions on top, toolbox + zoom at the bottom. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.views = SD.views || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const KEY = 'sd:playground';
  const UI_KEY = 'sd:playground:ui';
  const TR = [['read', 'قراءة'], ['write', 'كتابة'], ['static', 'ملفات ثابتة'], ['upload', 'شغل تقيل']];
  const DEFAULT_TRAFFIC = { static: 40, read: 80, write: 10, upload: 0 };
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const CAT_VAR = { edge: '--accent', compute: '--primary', data: '--foreground', async: '--success' };
  const LEVEL_CLS = { 'سهل': 'green', 'متوسط': 'yellow', 'صعب': 'red' };

  SD.views.playground = {
    render(root) {
      let board = null, live = false, dead = null, onResize = null, onFs = null, onKey = null;
      let st = { traffic: Object.assign({}, DEFAULT_TRAFFIC), farMs: 0, spike: 1.3, uc: null };
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
      if (saved) st = Object.assign(st, { traffic: Object.assign({}, DEFAULT_TRAFFIC, saved.traffic), farMs: saved.farMs || 0, spike: saved.spike || 1.3, uc: saved.uc || null });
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

      root.innerHTML =
        '<div class="pg-shell" id="shell"><div class="pg-canvas" id="bhost"></div>' +
        '<div class="pg-bar fl"><span class="pg-title">' + SD.icon('grid', 18) + '<b class="latin">Playground</b></span><span class="sep"></span>' +
        '<button class="pbtn accent" id="pg-live">' + SD.icon('play', 15) + '<span>شغّل الـ traffic</span></button>' +
        '<button class="pbtn" id="pg-chaos" disabled title="Chaos Monkey يوقّع أكتر component عليه ضغط">' + SD.icon('skull', 15) + '<span>Chaos</span></button><span class="sep"></span>' +
        '<button class="pbtn icon" id="pg-clr" title="مسح الكل" aria-label="مسح الكل">' + SD.icon('trash', 16) + '</button>' +
        '<button class="pbtn icon" id="pg-fs" title="Full screen (F)" aria-label="Full screen">' + SD.icon('fullscreen', 16) + '</button></div>' +
        // simulation panel (left)
        '<aside class="pg-sim fl" id="sim"><button class="sim-head" id="simHead" title="الـ traffic والمقاييس"><span class="sim-stats" id="simStats"></span>' + SD.icon('chev', 14, 'chev') + '</button>' +
        '<div class="sim-body"><div class="sim-sec"><h4>' + SD.icon('bolt', 15) + 'الـ Traffic</h4><div class="trf" id="trf"></div></div>' +
        '<div class="sim-sec"><h4>' + SD.icon('spark', 15) + 'المقاييس (وقت الذروة)</h4><div class="pg-mets" id="mets"></div></div>' +
        '<div class="sim-sec"><h4>' + SD.icon('warn', 15) + 'ملاحظات</h4><div class="warns" id="warns"></div></div></div></aside>' +
        // library (right)
        '<aside class="pg-lib fl" id="lib"><div class="lib-tabs"><button data-tab="comps">' + SD.icon('app', 15) + 'Components</button><button data-tab="uc">' + SD.icon('layers', 15) + 'Use cases</button>' +
        '<button class="lib-hide" id="libHide" title="اخفي الـ panel" aria-label="اخفي الـ panel">' + SD.icon('chev', 15) + '</button></div>' +
        '<div class="lib-body" id="libBody"></div><div class="lib-tip" id="tip"></div></aside>' +
        '<button class="lib-open fl" id="libOpen">' + SD.icon('panel', 16) + '<span class="latin">Components · Use cases</span></button>' +
        '</div>';

      const shell = $('#shell');
      const tip = $('#tip');
      const DEFAULT_TIP = 'اسحب component على الـ board. اسحب على الفاضي علشان تحدد كذا حاجة مرة واحدة. اضغط ? تشوف كل الاختصارات.';

      board = new SD.Board($('#bhost'), {
        mode: 'edit', tools: 'full', wheelPan: true, traffic: st.traffic, farMs: st.farMs,
        emptyText: '<div class="pg-empty"><b>البورد فاضية</b><span>اسحب components من الـ panel اللي على اليمين ووصّلها بالمستخدم</span><span>أو افتح <b>Use case</b> جاهزة</span></div>',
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
        const lib = $('#lib'), sim = $('#sim');
        board.fitPad = { top: 64, right: ui.lib ? lib.offsetWidth + 24 : 0, left: ui.sim ? sim.offsetWidth + 24 : 0 };
        // keep the empty-board hint in the free area, to the right of the user (client)
        board.hint.style.padding = '0 ' + board.fitPad.right + 'px 0 ' + (board.fitPad.left + 200) + 'px';
        board.sizeCanvas();
      }
      onResize = layout;
      window.addEventListener('resize', onResize);
      function setFull(on) {
        shell.classList.toggle('is-full', on);
        $('#pg-fs').innerHTML = SD.icon(on ? 'exitfs' : 'fullscreen', 16);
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
      $('#libOpen').onclick = () => { ui.lib = true; saveUi(); layout(); };
      $('#simHead').onclick = () => { ui.sim = !ui.sim; saveUi(); layout(); };

      board.setGraph(saved && saved.nodes ? known(saved) : { nodes: [{ id: 'client', type: 'client', x: 40, y: 240 }], edges: [] });
      layout();
      requestAnimationFrame(() => board && board.fit());

      function save() {
        const g = board.getGraph();
        try { localStorage.setItem(KEY, JSON.stringify({ nodes: g.nodes, edges: g.edges, stickies: g.stickies, traffic: st.traffic, farMs: st.farMs, spike: st.spike, uc: st.uc })); } catch (e) {}
      }

      /* ---------- library: tabs ---------- */
      function setTab(t) {
        ui.tab = t;
        saveUi();
        $('#lib').querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
        if (t === 'comps') drawComps(); else drawUcs();
      }
      $('#lib').querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { SD.sfx('click'); setTab(b.dataset.tab); }));

      function drawComps() {
        const body = $('#libBody');
        body.innerHTML = '<label class="lib-search">' + SD.icon('search', 15) + '<input id="q" placeholder="دوّر على component..." value="' + esc(query) + '"></label><div id="cats"></div>' +
          '<button class="yt-btn sm lib-new" id="pg-new">' + SD.icon('plus', 14) + 'اعمل component بتاعك</button>';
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
          return '<div class="pcat"><h4><i style="background:hsl(var(' + CAT_VAR[k.cat] + '))"></i>' + k.label + '</h4><div class="lib-grid">' +
            types.map((t) => {
              const c = SD.COMP[t];
              return '<div class="litem cat-' + c.cat + (c.custom ? ' custom' : '') + '" data-t="' + t + '" title="' + esc(c.label) + '"><span class="pi">' + SD.icon(c.icon, 18) + '</span><b>' + esc(c.label) + '</b>' +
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
        tip.innerHTML = '<b>' + esc(c.label) + '</b> <span class="latin muted">cap ' + c.cap + '/s · $' + c.cost + '</span><br>' + esc(c.desc) + (c.con ? '<br><span class="muted">العيب: ' + c.con + '</span>' : '');
      }
      tip.textContent = DEFAULT_TIP;

      function drawUcs() {
        const body = $('#libBody');
        body.innerHTML = '<p class="lib-sub">تصميمات حقيقية جاهزة. افتح واحدة، شغّل عليها الـ traffic، واشرح أو عدّل براحتك.</p>' +
          '<button class="uc-row blank" data-id="">' + SD.icon('plus', 18) + '<span><b>بورد فاضية</b><small>ابدأ من الصفر</small></span></button>' +
          SD.USECASES.map((u) => {
            const on = u.id === st.uc;
            return '<div class="uc-row' + (on ? ' on' : '') + '" data-id="' + u.id + '" role="button" tabindex="0"><span class="uc-ic">' + SD.icon('layers', 18) + '</span><span class="uc-txt"><b>' + u.title + '</b><small class="latin">' + u.en + '</small></span>' +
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
      setTab(ui.tab === 'uc' ? 'uc' : 'comps');

      /* ---------- traffic controls ---------- */
      function drawTraffic() {
        $('#trf').innerHTML = TR.map(([k, l]) => '<label>' + l + '<input type="range" min="0" max="800" step="10" data-k="' + k + '" value="' + st.traffic[k] + '"><output class="latin">' + st.traffic[k] + '/s</output></label>').join('') +
          '<div class="row2"><label>ذروة <select id="spk">' + [1, 1.3, 1.6, 2, 3].map((v) => '<option value="' + v + '"' + (v === st.spike ? ' selected' : '') + '>x' + v + '</option>').join('') + '</select></label>' +
          '<label>المستخدمين <select id="far">' + [[0, 'قريبين'], [40, 'متوسط'], [80, 'بعيد'], [150, 'بعيد جدا']].map(([v, l]) => '<option value="' + v + '"' + (v === st.farMs ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label></div>' +
          '<p class="cc-help">"شغل تقيل" زي رفع الفيديو والصور: محتاج Queue وWorkers.</p>';
        $('#trf').querySelectorAll('input[type=range]').forEach((r) => (r.oninput = () => {
          st.traffic[r.dataset.k] = +r.value;
          r.nextElementSibling.textContent = r.value + '/s';
          board.traffic = st.traffic;
          dead = null;
          save(); update();
        }));
        $('#spk').onchange = (e) => { st.spike = +e.target.value; save(); update(); };
        $('#far').onchange = (e) => { st.farMs = +e.target.value; board.farMs = st.farMs; save(); update(); };
      }
      drawTraffic();

      /* ---------- metrics + live simulation ---------- */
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
          cost: ['$' + m.cost, ''],
        };
        const mini = (k, label) => '<span class="ms ' + (real ? vals[k][1] : '') + '"><small>' + label + '</small><b class="latin">' + (real ? vals[k][0] : '-') + '</b></span>';
        $('#simStats').innerHTML = mini('succ', 'نجاح') + mini('lat', 'Latency') + mini('spof', 'SPOF') + mini('cost', 'تكلفة');
        const pm = (label, val, cls) => '<div class="pm ' + (real ? cls : '') + '"><small>' + label + '</small><b>' + (real ? val : '-') + '</b></div>';
        $('#mets').innerHTML =
          pm('نجاح الطلبات', vals.succ[0], vals.succ[1]) + pm('Latency', vals.lat[0], vals.lat[1]) + pm('SPOF', vals.spof[0], vals.spof[1]) + pm('التكلفة', vals.cost[0], '') +
          pm('التعقيد', m.complexity, tone(m.complexity <= 35, m.complexity <= 60)) +
          pm('Bottleneck', bn ? '<span style="font-family:var(--font-ar);font-size:.85rem">' + esc(SD.COMP[bn.type].label) + '</span>' : 'مفيش', bn ? 'bad' : 'good');
        const w = m.warnings;
        $('#warns').innerHTML = w.length ? w.map((x, i) => '<div class="warn ' + x.sev + '" data-i="' + i + '">' + SD.icon(x.sev === 'info' ? 'bulb' : 'warn', 15) + '<span>' + esc(x.text) + '</span></div>').join('') : '<div class="muted" style="font-size:.82rem;font-weight:700">مفيش ملاحظات.</div>';
        shell.querySelectorAll('.warn[data-i]').forEach((el) => {
          const ids = w[+el.dataset.i].ids;
          el.onmouseenter = () => board.highlight(ids);
          el.onmouseleave = () => board.highlight([]);
        });
        board.paint(m);
        if (live) board.setScenario(SD.analyze(G, { mult: st.spike, dead: dead ? new Set([dead]) : undefined }));
      }
      function setLive(on) {
        live = on;
        dead = null;
        $('#pg-live').innerHTML = SD.icon(on ? 'stop' : 'play', 15) + '<span>' + (on ? 'وقّف الـ traffic' : 'شغّل الـ traffic') + '</span>';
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

      /* ---------- prebuilt use cases ---------- */
      function loadUc(uc) {
        if (board.running) return;
        st.traffic = Object.assign({}, uc.traffic);
        st.farMs = uc.farMs || 0;
        st.spike = uc.spike || 1.3;
        st.uc = uc.id;
        board.traffic = st.traffic;
        board.farMs = st.farMs;
        board.setGraph({ nodes: uc.nodes, edges: uc.edges }, true);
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
          '<form class="cc-form" id="ccf"><label>الاسم<input id="cc-name" maxlength="24" required placeholder="مثلا: Kafka، Elasticsearch، Auth Service" value="' + esc(c.label) + '"></label>' +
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
