/* Learn track: lesson player with interactive mini-simulations, CAP demo, Monolith/Micro widget and quizzes. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.views = SD.views || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const STEPS = ['المشكلة', 'الحل', 'المقايضة', 'اختبار'];
  const NOGOALS = { goals: [], stars: [], spike: 1 };

  /* ---------- Mini simulation demo ---------- */
  function mountDemo(host, demo, opts) {
    opts = opts || {};
    const toggle = !!opts.toggle;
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
    function chip(cls, txt) { return '<span class="chip ' + cls + '">' + txt + '</span>'; }
    function refresh() {
      const G = graph();
      const an = SD.analyze(G, { mult: st.mult, dead: st.dead });
      board.setScenario(an);
      const sc = an.success;
      let h = chip(sc >= 0.97 ? 'good' : sc >= 0.8 ? 'mid' : 'bad', 'نجاح <b class="latin">' + Math.round(sc * 100) + '%</b>');
      h += chip(an.latency <= 150 ? 'good' : an.latency <= 350 ? 'mid' : 'bad', 'latency <b class="latin">' + (an.latency > 9000 ? '--' : Math.round(an.latency) + 'ms') + '</b>');
      if (demo.spofChip) h += chip(spof === 0 ? 'good' : 'mid', 'SPOF <b class="latin">' + spof + '</b>');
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
      spof = demo.spofChip ? SD.evaluate(graph(), NOGOALS).spof : 0;
      const an = SD.analyze(graph(), { mult: st.mult, dead: st.dead });
      board.startLive(an);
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
    return { destroy() { board.destroy(); } };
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

  /* ---------- Lesson view ---------- */
  SD.views.lesson = {
    render(root, id) {
      const idx = SD.LESSONS.findIndex((l) => l.id === id);
      const L = SD.LESSONS[idx];
      if (!L) return SD.go('learn');
      if (!SD.lessonOpen(idx)) { SD.sfx('locked'); SD.toast('خلص الدرس اللي قبله الأول.', 'bad'); return SD.go('learn'); }
      const S = { step: 0, q: 0, correct: 0 };
      let demoH = null;
      const self = this;
      this.destroy = () => { if (demoH) demoH.destroy(); demoH = null; };

      function say(mood, text) {
        return '<div class="say"><div>' + SD.robot(mood, 76) + '</div><div class="bubble"><p>' + text + '</p></div></div>';
      }
      function mount(sel, toggle) {
        if (demoH) demoH.destroy();
        const host = $(sel);
        if (L.custom === 'cap') demoH = mountCap(host);
        else if (L.custom === 'micro') demoH = mountMicro(host);
        else demoH = mountDemo(host, L.demo, { toggle, start: toggle ? L.demo.variants.length - 1 : 0 });
      }
      function top() {
        return '<div class="lesson-top"><button class="yt-btn sm" id="bk">' + SD.icon('home', 16) + 'المسار</button>' +
          '<div class="steps">' + STEPS.map((_, i) => '<i class="' + (i < S.step ? 'done' : i === S.step ? 'cur' : '') + '"></i>').join('') + '</div>' +
          '<span class="badge yellow">' + (S.step + 1) + '/4</span></div>';
      }
      function draw() {
        if (demoH) { demoH.destroy(); demoH = null; }
        let body = '';
        if (S.step === 0) {
          body = '<div class="yt-card lesson-card"><h2><span class="num latin">1</span>المشكلة: ' + L.title + '</h2>' + say('worry', L.problem) + '<div id="demo"></div></div>';
        } else if (S.step === 1) {
          body = '<div class="yt-card lesson-card"><h2><span class="num latin">2</span>الحل</h2>' + say('happy', L.solution) + '<div id="demo"></div></div>';
        } else if (S.step === 2) {
          body = '<div class="yt-card lesson-card"><h2><span class="num latin">3</span>المقايضة</h2>' + say('think', 'مفيش حل ببلاش. كل حاجة بتكسبها بتدفع تمنها في حاجة تانية.') +
            '<div class="tradeoff" style="margin-top:1rem"><div class="gain"><h4>' + SD.icon('check', 18) + 'بتكسب</h4><ul>' + L.tradeoff.gain.map((x) => '<li>' + x + '</li>').join('') + '</ul></div>' +
            '<div class="lose"><h4>' + SD.icon('warn', 18) + 'بتدفع</h4><ul>' + L.tradeoff.lose.map((x) => '<li>' + x + '</li>').join('') + '</ul></div></div></div>';
        } else if (S.step === 3) {
          body = '<div class="yt-card lesson-card" id="quiz"></div>';
        }
        let nav = '';
        if (S.step < 3) nav = '<div class="lesson-nav"><button class="yt-btn" id="pv"' + (S.step === 0 ? ' disabled' : '') + '>السابق</button><button class="yt-btn primary" id="nx">التالي ' + SD.icon('next', 16) + '</button></div>';
        root.innerHTML = '<div class="view lesson">' + top() + body + nav + '</div>';
        $('#bk').onclick = () => { SD.sfx('click'); SD.go('learn'); };
        if ($('#pv')) $('#pv').onclick = () => { SD.sfx('click'); S.step--; draw(); };
        if ($('#nx')) $('#nx').onclick = () => { SD.sfx('ok'); S.step++; if (S.step === 3) S.q = 0, S.correct = 0; draw(); };
        if (S.step === 0 || S.step === 1) mount('#demo', S.step === 1);
        if (S.step === 3) quiz();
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
        SD.sfx('win');
        SD.confetti();
        box.innerHTML = '<div class="complete"><div>' + SD.robot('happy', 110) + '</div><h2>' + SD.icon('trophy', 32) + 'خلصت الدرس</h2>' +
          '<p>جاوبت صح على <b class="latin">' + S.correct + '/' + L.quiz.length + '</b>' + (res.first ? ' وكسبت <b class="latin">+' + res.xp + ' XP</b>' : '') + '.</p>' +
          (unl.length && res.first ? '<p><b>اتفتح في Build:</b></p>' + unl.map((c) => '<span class="unlock-card">' + SD.icon(c.icon, 22) + c.label + '</span>').join('') : '') +
          '<div class="modal-actions">' +
          (next ? '<button class="yt-btn primary lg" id="gn">الدرس التالي ' + SD.icon('next', 18) + '</button>' : '') +
          '<button class="yt-btn lg" id="gb">' + SD.icon('hammer', 18) + 'جرب في Build</button><button class="yt-btn" id="gl">المسار</button></div></div>';
        if (unl.length && res.first) setTimeout(() => SD.sfx('unlock'), 700);
        if ($('#gn')) $('#gn').onclick = () => { SD.sfx('click'); SD.go('lesson/' + next.id); };
        $('#gb').onclick = () => { SD.sfx('click'); SD.go('build'); };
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
      let current = SD.LESSONS.findIndex((l, i) => !SD.progress.done[l.id] && SD.lessonOpen(i));
      SD.GROUPS.forEach((g) => {
        h += '<div class="group-title">' + SD.icon(g.icon, 22) + g.title + '</div><div class="path">';
        SD.LESSONS.forEach((L, i) => {
          if (L.group !== g.id) return;
          const done = !!SD.progress.done[L.id], open = SD.lessonOpen(i);
          const cls = done ? 'done' : open ? 'open' : 'locked';
          h += '<div class="lnode ' + cls + (i === current ? ' pulse' : '') + '" data-id="' + L.id + '"><div class="dot">' + SD.icon(done ? 'check' : open ? L.icon : 'lock', 30) + '</div>' +
            '<div class="txt yt-card"><h3>' + L.title + '</h3><p>' + L.sub + '</p>' +
            (L.unlocks.length ? '<div class="unlocks">' + L.unlocks.map((u) => '<span class="badge ' + (done ? 'green' : '') + '">' + SD.icon(SD.COMP[u].icon, 12) + SD.COMP[u].label + '</span>').join('') + '</div>' : '') + '</div></div>';
        });
        h += '</div>';
      });
      root.innerHTML = h + '</div>';
      root.querySelectorAll('.lnode').forEach((el) => (el.onclick = () => {
        if (el.classList.contains('locked')) { SD.sfx('locked'); SD.toast('خلص الدرس اللي قبله الأول.', 'bad'); return; }
        SD.sfx('click');
        SD.go('lesson/' + el.dataset.id);
      }));
    },
    destroy() {},
  };
})();
