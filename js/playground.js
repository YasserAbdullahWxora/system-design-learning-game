/* Playground: free-form capacity planning. You pick the traffic (req/s, mix, spike), build anything, and see what breaks and what it costs. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.views = SD.views || {};
  const $ = (s, r) => (r || document).querySelector(s);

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
  const MIXES = {
    read: { label: 'قراءة كتير (80% قراءة)', m: { static: 0.1, read: 0.8, write: 0.1, upload: 0 } },
    bal: { label: 'متوازن', m: { static: 0.25, read: 0.45, write: 0.25, upload: 0.05 } },
    write: { label: 'كتابة كتير', m: { static: 0.05, read: 0.3, write: 0.6, upload: 0.05 } },
    media: { label: 'ميديا ورفع ملفات', m: { static: 0.4, read: 0.2, write: 0.1, upload: 0.3 } },
  };
  const rpsOf = (v) => Math.max(1, Math.round(Math.pow(10, v / 25))); // slider 0..100 -> 1..10,000
  const fmt = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'K' : String(n));
  const money = (n) => '$' + (n >= 100 ? Math.round(n).toLocaleString('en-US') : n.toFixed(n >= 10 ? 0 : 2));

  SD.views.playground = {
    render(root) {
      let board = null, focus = null;
      this.destroy = () => { if (board) board.destroy(); board = null; if (focus) focus.destroy(); };
      const key = 'sd2:graph:playground';
      const st = { v: 50, spike: 3, mix: 'bal', chaos: false };
      try { Object.assign(st, JSON.parse(localStorage.getItem('sd2:pg:settings')) || {}); } catch (e) {}

      const H = SD.guide.helpHtml;
      root.innerHTML =
        '<div class="view"><div class="ws-top"><h1>' + SD.icon('spark', 28) + ' Playground</h1>' +
        '<span class="muted" style="font-weight:700">حدد الحمل المتوقع، وابني أي تصميم، وشوف إيه اللي هيقع وهتدفع كام.</span></div>' +
        '<div class="ws" id="ws">' +
        '<div class="col-metrics">' +
        '<div class="yt-card panel" id="loadPanel"><h3>' + SD.icon('bolt', 18) + 'الحمل المتوقع' + H('pgload') + '</h3>' +
        '<label class="pg-l"><span>طلبات في الثانية</span><b class="latin" id="rpsv"></b></label>' +
        '<input type="range" id="rps" min="0" max="100" step="1"><small class="mhelp" id="usersv" style="display:block"></small>' +
        '<label class="pg-l"><span>نوع الاستخدام</span></label><select class="pg-sel" id="mix"></select>' +
        '<label class="pg-l"><span>ذروة الضغط</span><b class="latin" id="spv"></b></label>' +
        '<input type="range" id="spike" min="1" max="50" step="1"><small class="mhelp" style="display:block">مثلاً x10 = حملة إعلانية أو خبر وصل ترند.</small>' +
        '<label class="pg-l" style="gap:.5rem;justify-content:flex-start"><input type="checkbox" id="chaos"><span>Chaos Monkey في التشغيل</span></label></div>' +
        '<div class="yt-card panel" id="analysisPanel"><h3>' + SD.icon('spark', 18) + 'التحليل' + H('pganalysis') + '</h3><div id="verdict"></div><div id="pgm"></div><div class="warns" id="pgw"></div></div></div>' +
        '<div class="col-board yt-card board-wrap" id="boardWrap"><div class="board-bar"><b>' + SD.icon('spark', 16) + ' Board</b><span class="spacer"></span>' +
        '<button class="yt-btn sm" id="zoom">' + SD.icon('expand', 14) + '<span>تكبير</span></button>' +
        '<button class="yt-btn sm" id="clr">' + SD.icon('reset', 14) + 'مسح الكل</button><button class="yt-btn sm accent" id="run">' + SD.icon('play', 14) + 'شغّل Run</button></div><div id="bhost"></div></div>' +
        '<div class="col-pal"><div class="yt-card panel" id="palPanel"><h3>' + SD.icon('app', 18) + 'Components' + H('palette') + '</h3><div class="palette" id="pal"></div><div class="tip" id="tip"></div></div>' +
        '<div class="yt-card panel" id="costPanel"><h3>' + SD.icon('bolt', 18) + 'التكلفة الشهرية (تقريبية)' + H('pgcost') + '</h3><div id="cost"></div></div></div></div></div>';

      $('#mix').innerHTML = Object.keys(MIXES).map((k) => '<option value="' + k + '"' + (k === st.mix ? ' selected' : '') + '>' + MIXES[k].label + '</option>').join('');
      $('#rps').value = st.v; $('#spike').value = st.spike; $('#chaos').checked = !!st.chaos;

      const traffic = () => {
        const rps = rpsOf(st.v), m = MIXES[st.mix].m, t = {};
        Object.keys(m).forEach((k) => (t[k] = Math.round(rps * m[k] * 100) / 100));
        return t;
      };
      const level = () => ({ spike: st.spike, chaos: st.chaos, goals: [], stars: [] });

      board = new SD.Board($('#bhost'), {
        mode: 'edit', traffic: traffic(), farMs: 0,
        emptyText: 'اسحب الـ components هنا<br><span style="font-size:.85rem">ابدأ من المستخدم ووصّله</span>',
        onChange: (g) => { try { localStorage.setItem(key, JSON.stringify({ nodes: g.nodes, edges: g.edges })); } catch (e) {} update(); },
        onToast: (t, k) => SD.toast(t, k),
      });
      SD.activeBoard = board;
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(key)); } catch (e) {}
      if (saved && saved.nodes && saved.nodes.every((n) => SD.COMP[n.type])) board.setGraph(saved);
      else board.setGraph({ nodes: [{ id: 'client', type: 'client', x: 20, y: 225 }], edges: [] });

      /* palette: everything is open here */
      const tip = $('#tip');
      tip.textContent = 'كل الـ components مفتوحة. اسحب أو اضغط علشان تضيف.';
      SD.PALETTE.forEach((t) => {
        const c = SD.COMP[t];
        const b = document.createElement('div');
        b.className = 'pitem cat-' + c.cat;
        b.innerHTML = '<span class="pi">' + SD.icon(c.icon, 20) + '</span><span><b>' + c.label + '</b><small>~$' + REAL[t].usd + '/شهر</small></span>';
        $('#pal').appendChild(b);
        b.addEventListener('mouseenter', () => { tip.innerHTML = '<b>' + c.label + '</b><br>' + c.desc + '<br><span class="muted">' + REAL[t].what + '</span>'; });
        b.addEventListener('pointerdown', (e) => { if (!board.running) SD.paletteDrag(e, t, board); });
      });

      function persist() { try { localStorage.setItem('sd2:pg:settings', JSON.stringify(st)); } catch (e) {} }
      function row(label, val, cls) {
        return '<div class="metric m-' + cls + '"><div class="row"><span>' + label + '</span><span class="latin">' + val + '</span></div></div>';
      }
      function update() {
        const rps = rpsOf(st.v);
        board.traffic = traffic();
        $('#rpsv').textContent = fmt(rps) + '/s';
        $('#spv').textContent = 'x' + st.spike;
        $('#usersv').textContent = '≈ ' + fmt(rps * 10) + ' مستخدم متصل في نفس الوقت (كل مستخدم بيبعت طلب كل ~10 ثواني). وقت الذروة: ' + fmt(rps * st.spike) + '/s.';
        const G = board.getGraph();
        const m = SD.evaluate(G, level());
        const real = G.nodes.filter((n) => n.type !== 'client');
        if (!real.length || m.base.success < 0.01) {
          $('#verdict').innerHTML = '<div class="pg-verdict none">ابني تصميم ووصّل المستخدم بـ Database علشان يبان التحليل.</div>';
          $('#pgm').innerHTML = '';
        } else {
          const pk = m.peak;
          const okP = pk.success >= 0.97 && pk.maxUtil <= 1.02, mid = pk.success >= 0.8;
          const bn = pk.bottleneck ? SD.COMP[G.nodes.find((n) => n.id === pk.bottleneck).type].label : '-';
          $('#verdict').innerHTML = '<div class="pg-verdict ' + (okP ? 'good' : mid ? 'warn' : 'bad') + '">' +
            (okP ? 'تصميمك مستحمل حتى الذروة (x' + st.spike + ').' : mid ? 'بيتعب وقت الذروة: ' + bn + ' هو الاختناق.' : 'هيقع تحت الحمل ده. الاختناق: ' + bn + '.') + '</div>';
          $('#pgm').innerHTML =
            row('نجاح الطلبات (عادي)', Math.round(m.base.success * 100) + '%', m.base.success >= 0.97 ? 'good' : 'bad') +
            row('نجاح الطلبات (ذروة)', Math.round(pk.success * 100) + '%', pk.success >= 0.97 ? 'good' : pk.success >= 0.8 ? 'warn' : 'bad') +
            row('Latency (ذروة)', pk.latency > 9000 ? '--' : Math.round(pk.latency) + 'ms', pk.latency < 200 ? 'good' : 'warn') +
            row('أعلى استخدام (ذروة)', Math.round(pk.maxUtil * 100) + '% ' + bn, pk.maxUtil <= 0.75 ? 'good' : pk.maxUtil <= 1.02 ? 'warn' : 'bad') +
            row('نقاط الضعف (SPOF)', m.spof, m.spof === 0 ? 'good' : 'warn') +
            row('وقت البناء (تقريبي)', m.buildDays + ' يوم', 'good');
        }
        const w = m.warnings.filter((x) => x.sev !== 'info').slice(0, 5);
        $('#pgw').innerHTML = w.map((x, i) => '<div class="warn ' + x.sev + '" data-i="' + i + '">' + SD.icon('warn', 16) + '<span>' + x.text + '</span></div>').join('');
        root.querySelectorAll('.warn[data-i]').forEach((el) => {
          const ids = w[+el.dataset.i].ids;
          el.onmouseenter = () => board.highlight(ids);
          el.onmouseleave = () => board.highlight([]);
        });
        board.paint(m);
        cost(real, rps);
      }
      function cost(real, rps) {
        const counts = {};
        real.forEach((n) => (counts[n.type] = (counts[n.type] || 0) + 1));
        let total = DOMAIN_USD_YEAR / 12;
        let h = '<table class="res-table"><tr><td>دومين (' + DOMAIN_USD_YEAR + '$ في السنة)</td><td class="latin">' + money(DOMAIN_USD_YEAR / 12) + '</td></tr>';
        Object.keys(counts).forEach((t) => {
          const c = counts[t] * REAL[t].usd;
          total += c;
          h += '<tr><td>' + counts[t] + ' × ' + SD.COMP[t].label + '</td><td class="latin">' + money(c) + '</td></tr>';
        });
        const per1m = total / ((rps * 2592000) / 1e6);
        h += '<tr><td><b>الإجمالي / شهر</b></td><td class="latin"><b>' + money(total) + '</b></td></tr>' +
          '<tr><td>تكلفة كل مليون طلب</td><td class="latin">' + money(per1m) + '</td></tr></table>' +
          '<p class="muted" style="font-size:.78rem;font-weight:700;margin:.5rem 0 0">أرقام تقريبية للتوضيح (مش عروض أسعار). بتشتري الدومين من Namecheap/GoDaddy، والباقي إيجار شهري من AWS أو GCP.</p>';
        $('#cost').innerHTML = h;
      }

      focus = SD.makeFocus($('#ws'), $('#zoom'));
      $('#rps').oninput = (e) => { st.v = +e.target.value; persist(); update(); };
      $('#spike').oninput = (e) => { st.spike = +e.target.value; persist(); update(); };
      $('#mix').onchange = (e) => { st.mix = e.target.value; persist(); update(); };
      $('#chaos').onchange = (e) => { st.chaos = e.target.checked; persist(); };
      $('#clr').onclick = () => { if (!board.running) board.clear(); };
      $('#run').onclick = () => {
        if (board.running) return;
        const G = board.getGraph();
        if (G.nodes.length < 2 || !G.edges.length) { SD.sfx('error'); SD.toast('ابني تصميم الأول: وصّل المستخدم بحاجة.', 'bad'); return; }
        const lv = level();
        const full = SD.fullRun(G, lv);
        $('#ws').classList.add('running');
        $('#run').disabled = true; $('#clr').disabled = true;
        board.run(lv, full, {
          onEnd: () => {
            $('#ws').classList.remove('running');
            $('#run').disabled = false; $('#clr').disabled = false;
            board.layer.querySelectorAll('.node').forEach((n) => n.classList.remove('dead', 'over'));
            update();
          },
        });
      };
      /* guided tour of the page (first visit for students, or "أعد التوجيه" any time) */
      const TOUR_KEY = 'sd2:tour:pg:v1';
      let tourH = null;
      function startTour() {
        if (tourH) tourH.end(true);
        const PH = SD.PIECE_HELP;
        tourH = SD.guide.run([PH.pgload, PH.board, PH.palette, PH.pganalysis, PH.pgcost].map((x) => Object.assign({ optional: true }, x)), { seenKey: TOUR_KEY, endLabel: 'يلا نجرب!', onEnd: () => { tourH = null; } });
      }
      SD.pageGuide = startTour; // the header's «أعد التوجيه» button
      let seenTour = false;
      try { seenTour = !!localStorage.getItem(TOUR_KEY); } catch (e) {}
      if (!seenTour && !SD.openAll()) setTimeout(() => { if (board && !SD.guide.active) startTour(); }, 600);
      const prevDestroy = this.destroy;
      this.destroy = () => { if (tourH) tourH.end(true); prevDestroy(); };
      update();
    },
    destroy() {},
  };
})();
