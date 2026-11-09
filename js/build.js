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
      const key = 'sd:graph:' + level.id;
      let board = null, hintsUsed = 0, lastMet = 0, last = null;
      const self = this;
      this.destroy = () => { if (board) board.destroy(); board = null; };

      const tr = Object.keys(TR_LABELS).filter((k) => level.traffic[k] > 0).map((k) => '<span class="chip">' + TR_LABELS[k] + ' <b class="latin">' + level.traffic[k] + '/s</b></span>').join('');
      root.innerHTML =
        '<div class="view"><div class="ws-top"><button class="yt-btn sm" id="bk">' + SD.icon('home', 16) + 'المستويات</button><h1>المستوى ' + level.n + ': ' + level.title + '</h1>' +
        '<span class="badge yellow latin">$' + level.budget + '</span>' + (level.spike > 1 ? '<span class="badge">ذروة x' + level.spike + '</span>' : '') + (level.chaos ? '<span class="badge red">Chaos</span>' : '') + (level.farMs ? '<span class="badge">مستخدمين بعيد</span>' : '') +
        '<span style="margin-inline-start:auto;display:flex;gap:.4rem;flex-wrap:wrap">' + tr + '</span></div>' +
        '<div class="yt-card story">' + SD.robot('think', 56) + '<p>' + level.story + '</p></div>' +
        '<div class="ws" id="ws">' +
        '<div class="col-metrics"><div class="yt-card panel"><h3>' + SD.icon('flag', 18) + 'الأهداف</h3><div id="goals"></div></div>' +
        '<div class="yt-card panel"><h3>' + SD.icon('spark', 18) + 'المقاييس</h3><div id="spof"></div><div id="mets"></div></div>' +
        '<div class="yt-card panel"><h3>' + SD.icon('warn', 18) + 'ملاحظات</h3><div class="warns" id="warns"></div></div></div>' +
        '<div class="col-board yt-card board-wrap"><div class="board-bar"><b>' + SD.icon('hammer', 16) + ' Board</b><span class="spacer"></span>' +
        '<button class="yt-btn sm" id="clr">' + SD.icon('reset', 14) + 'مسح الكل</button><button class="yt-btn sm accent" id="run">' + SD.icon('play', 14) + 'شغّل Run</button></div><div id="bhost"></div></div>' +
        '<div class="col-pal"><div class="yt-card panel"><h3>' + SD.icon('app', 18) + 'Components</h3><div class="palette" id="pal"></div><div class="tip" id="tip"></div></div>' +
        '<div class="yt-card panel"><h3>' + SD.icon('bulb', 18) + 'تلميحات</h3><div class="hint-box" id="hintbox"></div><button class="yt-btn sm" id="hint" style="margin-top:.6rem">' + SD.icon('bulb', 14) + 'تلميح <span class="latin" id="hc">(0/3)</span></button></div></div></div></div>';

      const tip = $('#tip');
      const DEFAULT_TIP = 'اسحب component على الـ board أو اضغط عليه علشان يتضاف. علشان توصّل: اسحب الدايرة الزرقا اللي بتظهر على الـ component ناحية التاني. اضغط على الخط علشان تمسحه.';
      tip.textContent = DEFAULT_TIP;

      board = new SD.Board($('#bhost'), {
        mode: 'edit', traffic: level.traffic, farMs: level.farMs,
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
        try { localStorage.setItem(key, JSON.stringify({ nodes: g.nodes, edges: g.edges })); } catch (e) {}
      }

      /* palette */
      const pal = $('#pal');
      SD.PALETTE.forEach((t) => {
        const c = SD.COMP[t];
        const ok = SD.compUnlocked(t);
        const b = document.createElement('div');
        b.className = 'pitem cat-' + c.cat + (ok ? '' : ' locked');
        b.dataset.t = t;
        b.innerHTML = '<span class="pi">' + SD.icon(ok ? c.icon : 'lock', 20) + '</span><span><b>' + c.label + '</b><small>$' + c.cost + '</small></span>';
        pal.appendChild(b);
        b.addEventListener('mouseenter', () => showTip(t));
        b.addEventListener('pointerdown', (e) => palDown(e, t, ok));
      });
      function showTip(t) {
        const c = SD.COMP[t];
        const ok = SD.compUnlocked(t);
        tip.innerHTML = '<b>' + c.label + '</b> <span class="latin">($' + c.cost + ')</span><br>' + c.desc + (c.con ? '<br><span class="muted">العيب: ' + c.con + '</span>' : '') +
          (ok ? '' : '<br><button class="yt-btn sm accent" id="gl" style="margin-top:.4rem">' + SD.icon('book', 14) + 'افتحه بدرس ' + lessonTitleFor(t) + '</button>');
        const g = $('#gl');
        if (g) g.onclick = () => { SD.sfx('click'); SD.go('lesson/' + c.unlock); };
      }
      function palDown(e, t, ok) {
        if (board.running) return;
        if (!ok) { SD.sfx('locked'); showTip(t); return; }
        e.preventDefault();
        const sx = e.clientX, sy = e.clientY;
        let ghost = null, moved = false;
        const c = SD.COMP[t];
        SD.sfx('pick');
        const mv = (ev) => {
          if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
          moved = true;
          if (!ghost) {
            ghost = document.createElement('div');
            ghost.className = 'ghost node cat-' + c.cat;
            ghost.style.position = 'fixed';
            ghost.innerHTML = SD.icon(c.icon, 22) + '<span class="nl">' + c.label + '</span>';
            document.body.appendChild(ghost);
          }
          ghost.style.left = ev.clientX + 'px';
          ghost.style.top = ev.clientY + 'px';
        };
        const up = (ev) => {
          window.removeEventListener('pointermove', mv);
          window.removeEventListener('pointerup', up);
          if (ghost) ghost.remove();
          if (!moved) { board.addNode(t); return; }
          const r = board.el.getBoundingClientRect();
          if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) board.addNode(t, ev.clientX - r.left, ev.clientY - r.top);
        };
        window.addEventListener('pointermove', mv);
        window.addEventListener('pointerup', up);
      }

      /* metrics panel */
      function metricRow(label, val, cls, txt) {
        return '<div class="metric m-' + cls + '"><div class="row"><span>' + label + '</span><span class="latin">' + (txt == null ? val : txt) + '</span></div><div class="progress"><i style="width:' + clamp(val, 0, 100) + '%"></i></div></div>';
      }
      const hi = (v) => (v >= 70 ? 'good' : v >= 40 ? 'warn' : 'bad');
      function update() {
        const G = board.getGraph();
        const m = SD.evaluate(G, level);
        last = m;
        const real = G.nodes.length > 1;
        $('#spof').innerHTML = '<div class="spof-box ' + (!real || m.base.success < 0.05 ? '' : m.spof === 0 ? 'zero' : 'some') + '"><span class="big">' + (real && m.base.success >= 0.05 ? m.spof : '-') + '</span><span>نقاط ضعف<br>(SPOF)</span></div>';
        const cx = m.complexity;
        $('#mets').innerHTML =
          metricRow('Performance', m.performance, hi(m.performance)) +
          metricRow('Scalability', m.scalability, hi(m.scalability)) +
          metricRow('Availability', m.availability, hi(m.availability)) +
          metricRow('Separation of concerns', m.soc, hi(m.soc)) +
          metricRow('Maintainability', m.maintainability, hi(m.maintainability)) +
          metricRow('Complexity', cx, cx <= 35 ? 'good' : cx <= 60 ? 'warn' : 'bad') +
          metricRow('Cost', Math.min(100, (m.cost / level.budget) * 100), m.cost <= level.budget ? 'good' : 'bad', '$' + m.cost + ' / $' + level.budget);
        $('#goals').innerHTML = m.goals.map((g) => '<div class="goal ' + (g.ok ? 'ok' : '') + '"><span class="box">' + (g.ok ? SD.icon('check', 14) : '') + '</span><span>' + g.label + '</span><span class="v">' + g.value + '</span></div>').join('');
        const w = m.warnings;
        $('#warns').innerHTML = w.length ? w.map((x, i) => '<div class="warn ' + x.sev + '" data-i="' + i + '">' + SD.icon(x.sev === 'info' ? 'bulb' : 'warn', 16) + '<span>' + x.text + '</span></div>').join('') : '<div class="muted" style="font-size:.85rem;font-weight:700">مفيش ملاحظات. ابدأ ابني.</div>';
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
      $('#hint').onclick = () => { if (hintsUsed < 3) { hintsUsed++; SD.sfx('hint'); drawHint(); } };
      drawHint();

      $('#bk').onclick = () => { SD.sfx('click'); SD.go('build'); };
      $('#clr').onclick = () => { if (!board.running) board.clear(); };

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
        const next = SD.LEVELS[li + 1];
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
          '<div style="text-align:center">' + SD.robot(fail ? 'worry' : 'happy', 84) + '</div>' +
          '<div class="big-stars">' + [0, 1, 2].map((i) => SD.icon('star', 54, m.stars[i] ? 'on' : '').replace('<svg ', '<svg style="animation-delay:' + (0.3 + i * 0.35) + 's" ')).join('') + '</div>' +
          '<table class="res-table"><tr><td>نجاح الطلبات وقت الذروة</td><td>' + Math.round(m.peak.success * 100) + '%</td></tr><tr><td>متوسط الـ latency</td><td>' + (m.peak.latency > 9000 ? '--' : Math.round(m.peak.latency) + 'ms') + '</td></tr>' +
          '<tr><td>نقاط الضعف (SPOF)</td><td>' + m.spof + '</td></tr><tr><td>التكلفة</td><td>$' + m.cost + ' / $' + level.budget + '</td></tr>' + chaosTxt + '</table>' +
          '<div class="star-rows">' + level.stars.map((s, i) => '<div class="star-row ' + (m.stars[i] ? 'ok' : '') + '">' + SD.icon(m.stars[i] ? 'check' : 'star', 16) + s.label + '</div>').join('') + '</div>' +
          '<div class="lesson-txt">' + why + '</div>' +
          (gain ? '<p style="text-align:center;font-weight:800"><span class="latin">+' + gain + ' XP</span></p>' : '') +
          '<div class="modal-actions"><button class="yt-btn" id="m-retry">' + SD.icon('reset', 16) + 'عدّل وجرب تاني</button>' +
          (!fail && next ? '<button class="yt-btn primary" id="m-next">المستوى التالي ' + SD.icon('next', 16) + '</button>' : '') +
          '<button class="yt-btn" id="m-lv">المستويات</button></div></div>';
        document.body.appendChild(ov);
        SD.sfx(fail ? 'fail' : 'win');
        if (!fail) m.stars.forEach((s, i) => { if (s) setTimeout(() => SD.sfx('star', i), 400 + i * 350); });
        if (m.starCount === 3) SD.confetti();
        const close = () => ov.remove();
        $('#m-retry', ov).onclick = () => { SD.sfx('click'); close(); };
        if ($('#m-next', ov)) $('#m-next', ov).onclick = () => { SD.sfx('click'); close(); SD.go('build/' + next.id); };
        $('#m-lv', ov).onclick = () => { SD.sfx('click'); close(); SD.go('build'); };
        ov.addEventListener('pointerdown', (e) => { if (e.target === ov) close(); });
      }
    },
    destroy() {},
  };
})();
