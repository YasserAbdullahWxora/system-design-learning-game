/* Decision duel UI (v2) + the decision cards shown at the end of a lesson. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.views = SD.views || {};
  const $ = (s, r) => (r || document).querySelector(s);

  /* text -> html: latin terms get their own direction (so "و" does not stick to "HTTPS"), `code` and **bold** are supported */
  const fmt = (t) => String(t)
    .replace(/`([^`]+)`/g, (m, c) => '\u0001' + c + '\u0002')
    .replace(/[A-Za-z][A-Za-z0-9\-/.]*(?:\s+[A-Za-z][A-Za-z0-9\-/.]*)*/g, (w) => '<bdi class="latin">' + w + '</bdi>')
    .replace(/\u0001([^\u0002]*)\u0002/g, '<code class="latin" dir="ltr">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  SD.fmt = fmt;

  /* ---------- decision card (end of a lesson) ---------- */
  SD.cardsFor = (lessonId) => (SD.CARDS || []).filter((c) => c.lesson === lessonId);
  SD.cardHtml = (c) => '<div class="dcard"><h4 class="dc-title">' + fmt(c.title) + '<small>' + fmt(c.need) + '</small></h4>' +
    '<div class="dc-cols"><div class="dc-use"><h5>' + SD.icon('check', 16) + 'اختارها لما</h5><ul>' + c.use.map((x) => '<li>' + fmt(x) + '</li>').join('') + '</ul></div>' +
    '<div class="dc-avoid"><h5>' + SD.icon('x', 16) + 'ما تختارهاش لما</h5><ul>' + c.avoid.map((x) => '<li>' + fmt(x) + '</li>').join('') + '</ul></div></div>' +
    '<ul class="dc-notes">' + c.notes.map((x) => '<li>' + fmt(x) + '</li>').join('') + '</ul></div>';
  SD.cardsBlock = (lessonId) => {
    const cs = SD.cardsFor(lessonId);
    return cs.length ? '<div class="dc-wrap"><h3 class="dc-h">' + SD.icon('bulb', 20) + 'بطاقة القرار: امتى تختارها؟</h3>' + cs.map(SD.cardHtml).join('') + '</div>' : '';
  };

  /* ---------- engine-scored metrics for an option that has a graph ---------- */
  function metrics(duel, opt) {
    if (!opt.graph || !SD.fullRun) return null;
    const sc = duel.scn || {};
    const G = { nodes: opt.graph.nodes, edges: opt.graph.edges, traffic: sc.traffic, farMs: sc.farMs || 0 };
    const m = SD.fullRun(G, { spike: sc.spike || 1, chaos: !!sc.chaos, chaosType: sc.chaosType, goals: [], stars: [] });
    return m;
  }
  const chip = (cls, t) => '<span class="chip ' + cls + '">' + t + '</span>';
  function metricChips(duel, m) {
    const sc = duel.scn || {};
    const ok = Math.round(m.peak.success * 100);
    let h = chip(ok >= 97 ? 'good' : ok >= 80 ? 'mid' : 'bad', 'نجاح وقت الذروة <b class="latin">' + ok + '%</b>');
    h += chip(m.peak.latency <= 150 ? 'good' : m.peak.latency <= 350 ? 'mid' : 'bad', 'latency <b class="latin">' + (m.peak.latency > 9000 ? '--' : Math.round(m.peak.latency) + 'ms') + '</b>');
    h += chip(sc.budget && m.cost > sc.budget ? 'bad' : '', 'التكلفة <b class="latin">$' + m.cost + '</b>');
    h += chip('', 'وقت البناء <b class="latin">' + m.buildDays + ' يوم</b>');
    if (m.chaos) h += chip(m.chaos.success >= 0.9 ? 'good' : 'bad', 'لو سيرفر وقع <b class="latin">' + Math.round(m.chaos.success * 100) + '%</b>');
    return h;
  }
  const parts = (opt) => {
    if (!opt.graph) return '';
    const c = {};
    opt.graph.nodes.forEach((n) => { if (n.type !== 'client') c[n.type] = (c[n.type] || 0) + 1; });
    return '<div class="duel-parts">' + Object.keys(c).map((t) => '<span class="duel-part">' + SD.icon(SD.COMP[t].icon, 14) + SD.COMP[t].label + (c[t] > 1 ? ' ×' + c[t] : '') + '</span>').join('') + '</div>';
  };

  /* ---------- the duel ---------- */
  const VERDICT = { best: ['القرار الأنسب', 'check'], ok: ['مقبول، لكن في أحسن', 'bulb'], bad: ['مش مناسب هنا', 'x'] };
  SD.duel = {
    mount(host, duel, opts) {
      opts = opts || {};
      const tried = new Set();
      let solved = false, msg = null, mcache = {};
      function draw() {
        host.innerHTML = '<div class="duel">' +
          '<div class="duel-sc"><b>الموقف</b><p>' + fmt(duel.scenario) + '</p>' + (duel.chips ? '<div class="duel-chips">' + duel.chips.map((c) => '<span class="badge">' + fmt(c) + '</span>').join('') + '</div>' : '') +
          (duel.dash ? '<div class="duel-dash"><div class="jv-mets" dir="ltr">' + duel.dash.metrics.map((r) => '<div class="jv-met ' + (r[2] || '') + '"><span>' + r[0] + '</span><b class="latin">' + r[1] + '</b></div>').join('') + '</div><pre class="jv-code" dir="ltr">' + duel.dash.logs + '</pre></div>' : '') + '</div>' +
          '<div class="duel-opts">' + duel.options.map((o, i) => {
            const show = solved || tried.has(i), v = VERDICT[o.verdict];
            const m = show && o.graph ? (mcache[i] = mcache[i] || metrics(duel, o)) : null;
            return '<button class="duel-opt' + (show ? ' reveal ' + o.verdict : '') + '" data-i="' + i + '"' + (solved ? ' disabled' : '') + '><span class="duel-l latin">' + 'ABC'[i] + '</span><span class="duel-ot"><b>' + fmt(o.label) + '</b>' + parts(o) + '</span>' +
              (show ? '<span class="duel-res"><span class="duel-v ' + o.verdict + '">' + SD.icon(v[1], 14) + v[0] + '</span>' + (m ? '<span class="duel-m">' + metricChips(duel, m) + '</span>' : '') +
                (o.pros.length ? '<ul class="duel-pc pro">' + o.pros.map((x) => '<li>' + fmt(x) + '</li>').join('') + '</ul>' : '') +
                (o.cons.length ? '<ul class="duel-pc con">' + o.cons.map((x) => '<li>' + fmt(x) + '</li>').join('') + '</ul>' : '') + '</span>' : '') + '</button>';
          }).join('') + '</div>' +
          (msg ? '<div class="duel-why ' + msg.kind + '"><div>' + SD.robot(msg.mood, 70) + '</div><div class="duel-why-t"><b>' + msg.title + '</b><p>' + msg.text + '</p>' + (msg.xp ? '<span class="badge green latin">+' + msg.xp + ' XP</span>' : '') + '</div></div>' : '') +
          '</div>';
        host.querySelectorAll('.duel-opt').forEach((b) => (b.onclick = () => pick(+b.dataset.i)));
      }
      function pick(i) {
        if (solved) return;
        const o = duel.options[i];
        tried.add(i);
        if (o.verdict === 'best') {
          solved = true; SD.sfx('win');
          const r = SD.solveDuel ? SD.solveDuel(duel.id) : { first: false, xp: 0 };
          msg = { kind: 'good', mood: 'thumbs-up', title: 'قرار موفق!', text: duel.why, xp: r.first ? r.xp : 0 };
          opts.onSolved && opts.onSolved();
        } else {
          SD.sfx('error');
          msg = o.verdict === 'ok'
            ? { kind: 'mid', mood: 'think', title: 'مقبول، بس في أحسن', text: 'شوف المقايضات في الاختيار ده، وجرّب اختيار تاني.' }
            : { kind: 'bad', mood: 'surprised', title: 'مش مناسب هنا', text: 'شوف ليه (تحت الاختيار)، وجرّب اختيار تاني.' };
        }
        draw();
      }
      solved = !!(SD.progress.duels && SD.progress.duels[duel.id] && opts.revealSolved);
      if (solved) { msg = { kind: 'good', mood: 'thumbs-up', title: 'حليته قبل كده', text: duel.why }; }
      draw();
      return { destroy() { host.innerHTML = ''; } };
    },
  };

})();
