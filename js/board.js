/* Board: node/edge canvas (edit + mini modes) and the animated traffic simulation. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  const NW = 98, NH = 70;
  let uid = 1;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const snap = (v) => Math.round(v / 10) * 10;
  const TYPE_VAR = { read: '--primary', write: '--accent', static: '--muted-foreground', upload: '--success' };

  class Board {
    constructor(host, opts) {
      opts = opts || {};
      this.mode = opts.mode || 'edit';
      this.traffic = opts.traffic || { static: 0, read: 0, write: 0, upload: 0 };
      this.farMs = opts.farMs || 0;
      this.onChange = opts.onChange || (() => {});
      this.onSelect = opts.onSelect || (() => {});
      this.onToast = opts.onToast || (() => {});
      this.emptyText = opts.emptyText || '';
      this.nodes = [];
      this.edges = [];
      this.selected = null;
      this.linkFrom = null;
      this.running = false;
      this.scn = null; // {an, mult}
      this.dots = [];
      this.parts = [];
      this.stats = { done: 0, failed: 0 };
      this.id = uid++;
      this.raf = 0;
      this.nextNode = 1;
      this.build(host);
    }

    build(host) {
      this.host = host;
      host.innerHTML =
        '<div class="hud"></div><div class="board ' + (this.mode === 'mini' ? 'mini' : '') + '">' +
        '<div class="world"><svg class="edges"><defs><marker id="ah' + this.id + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
        '<path d="M0 0L10 5L0 10z" style="fill:hsl(var(--foreground))"/></marker></defs><g class="eg"></g>' +
        '<path class="edge-line temp" style="display:none" marker-end="url(#ah' + this.id + ')"/></svg>' +
        '<div class="layer"></div></div>' +
        '<div class="empty-hint"><div>' + this.emptyText + '</div></div>' +
        '<canvas class="dots"></canvas>' +
        (this.mode === 'edit'
          ? '<div class="btools"><button class="bt on" data-tool="select" title="تحديد (V)">' + SD.icon('pointer', 16) + '</button>' +
            '<button class="bt" data-tool="hand" title="Hand — اسحب الكانفا (H) أو اضغط ماوس الوسط / Space">' + SD.icon('hand', 16) + '</button>' +
            '<button class="bt" data-tool="home" title="ارجع لمكان البداية">' + SD.icon('center', 16) + '</button></div>'
          : '') +
        '</div>';
      this.pan = { x: 0, y: 0 };
      this.tool = 'select';
      this.el = host.querySelector('.board');
      this.world = this.el.querySelector('.world');
      this.svg = this.el.querySelector('svg.edges');
      this.eg = this.el.querySelector('.eg');
      this.temp = this.el.querySelector('.edge-line.temp');
      this.layer = this.el.querySelector('.layer');
      this.cv = this.el.querySelector('canvas');
      this.hud = host.querySelector('.hud');
      this.hint = this.el.querySelector('.empty-hint');
      if (this.mode === 'edit') this.bind();
      this.ro = new ResizeObserver(() => this.sizeCanvas());
      this.ro.observe(this.el);
    }

    destroy() {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.destroyed = true;
      if (this.ro) this.ro.disconnect();
      window.removeEventListener('keydown', this._key);
      window.removeEventListener('keydown', this._keyPan);
      window.removeEventListener('keyup', this._keyPan);
    }

    sizeCanvas() {
      const dpr = window.devicePixelRatio || 1;
      const w = this.el.clientWidth, h = this.el.clientHeight;
      if (!w || !h) return;
      this.cv.width = w * dpr;
      this.cv.height = h * dpr;
      this.dpr = dpr;
    }

    /* ---------- graph model ---------- */
    setGraph(g) {
      this.nodes = (g.nodes || []).map((n) => Object.assign({}, n));
      this.edges = (g.edges || []).map((e) => Object.assign({}, e));
      this.notes = g.notes || [];
      this.setPan(0, 0);
      this.nextNode = this.nodes.reduce((m, n) => Math.max(m, parseInt(String(n.id).replace(/\D/g, '') || 0, 10)), 0) + 1;
      if (!this.nodes.some((n) => n.type === 'client'))
        this.nodes.unshift({ id: 'client', type: 'client', x: 24, y: this.mode === 'mini' ? 90 : 225 });
      this.render();
    }
    getGraph() {
      return {
        nodes: this.nodes.map((n) => ({ id: n.id, type: n.type, x: n.x, y: n.y })),
        edges: this.edges.map((e) => ({ from: e.from, to: e.to })),
        traffic: this.traffic,
        farMs: this.farMs,
      };
    }
    nodeById(id) { return this.nodes.find((n) => n.id === id); }
    center(n) { return { x: n.x + NW / 2, y: n.y + NH / 2 }; }

    /* pan: world is translated by (pan.x, pan.y); world coords = view coords - pan */
    setPan(x, y) {
      this.pan = { x: Math.round(x), y: Math.round(y) };
      if (!this.world) return;
      this.world.style.transform = 'translate(' + this.pan.x + 'px,' + this.pan.y + 'px)';
      this.el.style.backgroundPosition = this.pan.x + 'px ' + this.pan.y + 'px';
      this.kick();
    }
    setTool(t) {
      this.tool = t;
      this.el.classList.toggle('hand', t === 'hand');
      this.el.querySelectorAll('.bt[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
    }
    beginPan(e) {
      e.preventDefault();
      const sx = e.clientX, sy = e.clientY, p0 = { x: this.pan.x, y: this.pan.y };
      this.el.classList.add('panning');
      const mv = (ev) => this.setPan(p0.x + ev.clientX - sx, p0.y + ev.clientY - sy);
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        this.el.classList.remove('panning');
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    }

    freeSpot() {
      const W = this.el.clientWidth || 700, H = this.el.clientHeight || 500;
      const px = this.pan.x, py = this.pan.y;
      for (let col = 0; col < 8; col++) {
        for (let row = 0; row < 5; row++) {
          const vx = 170 + col * 125, vy = 30 + row * 95;
          if (vx + NW > W - 10 || vy + NH > H - 10) continue;
          const x = vx - px, y = vy - py;
          if (!this.nodes.some((n) => Math.abs(n.x - x) < NW + 8 && Math.abs(n.y - y) < NH + 8)) return { x, y };
        }
      }
      return { x: 150 + Math.random() * 100 - px, y: 30 + Math.random() * 100 - py };
    }

    addNode(type, x, y, silent) {
      // x,y (if given) are view-local; convert to world coords
      const p = x == null ? this.freeSpot() : { x: snap(x - this.pan.x - NW / 2), y: snap(y - this.pan.y - NH / 2) };
      const n = { id: 'n' + this.nextNode++, type, x: p.x, y: p.y };
      if (this.mode !== 'edit') {
        const W = this.el.clientWidth || 700, H = this.el.clientHeight || 500;
        n.x = clamp(p.x, 4, W - NW - 4); n.y = clamp(p.y, 4, H - NH - 4);
      }
      this.nodes.push(n);
      this.render();
      const el = this.layer.querySelector('[data-id="' + n.id + '"]');
      if (el) el.classList.add('pop');
      if (!silent) { SD.sfx('drop'); this.select(n.id); this.changed(); }
      return n;
    }
    removeNode(id) {
      const n = this.nodeById(id);
      if (!n || n.type === 'client') return;
      const c = this.center(n);
      this.burst(c.x, c.y, 'hsl(var(--destructive))', 14);
      this.nodes = this.nodes.filter((x) => x.id !== id);
      this.edges = this.edges.filter((e) => e.from !== id && e.to !== id);
      if (this.selected === id) this.selected = null;
      SD.sfx('remove');
      this.render();
      this.changed();
      this.kick();
    }
    connect(a, b) {
      if (a === b) return false;
      const to = this.nodeById(b);
      if (!to) return false;
      if (to.type === 'client') { SD.sfx('error'); this.onToast('المستخدم هو اللي بيبدأ الطلب. مينفعش توصّل عليه.', 'bad'); return false; }
      if (this.edges.some((e) => e.from === a && e.to === b)) { SD.sfx('error'); this.onToast('الوصلة دي موجودة فعلا.', 'bad'); return false; }
      this.edges.push({ from: a, to: b });
      SD.sfx('connect');
      this.renderEdges();
      this.changed();
      return true;
    }
    removeEdge(i) {
      this.edges.splice(i, 1);
      SD.sfx('cut');
      this.renderEdges();
      this.changed();
    }
    clear() {
      this.nodes = this.nodes.filter((n) => n.type === 'client');
      this.edges = [];
      this.selected = null;
      SD.sfx('remove');
      this.render();
      this.changed();
    }
    changed() { this.onChange(this.getGraph()); }
    select(id) {
      this.selected = id;
      this.layer.querySelectorAll('.node').forEach((el) => el.classList.toggle('sel', el.dataset.id === id));
      this.onSelect(id ? this.nodeById(id) : null);
    }
    highlight(ids) {
      const set = new Set(ids || []);
      this.layer.querySelectorAll('.node').forEach((el) => el.classList.toggle('hot', set.has(el.dataset.id)));
    }

    /* ---------- rendering ---------- */
    render() {
      const frag = document.createDocumentFragment();
      this.layer.innerHTML = '';
      this.nodes.forEach((n) => {
        const d = SD.COMP[n.type];
        const el = document.createElement('div');
        el.className = 'node cat-' + d.cat + (d.fixed ? ' fixed' : '') + (n.id === this.selected ? ' sel' : '');
        el.dataset.id = n.id;
        el.style.left = n.x + 'px';
        el.style.top = n.y + 'px';
        el.innerHTML = SD.icon(d.icon, 22) + '<span class="nl">' + (n.label || d.label) + '</span><div class="ubar"><i style="width:0"></i></div>' +
          (this.mode === 'edit' ? '<div class="port" title="اسحب لتوصيل"></div>' : '') +
          (this.mode === 'edit' && !d.fixed ? '<button class="del" aria-label="حذف">' + SD.icon('x', 14) + '</button>' : '');
        frag.appendChild(el);
      });
      (this.notes || []).forEach((nt) => {
        const el = document.createElement('div');
        el.className = 'bnote';
        el.style.left = nt.x + 'px';
        el.style.top = nt.y + 'px';
        el.textContent = nt.text;
        frag.appendChild(el);
      });
      this.layer.appendChild(frag);
      this.hint.style.display = this.mode === 'edit' && this.nodes.length <= 1 ? 'grid' : 'none';
      this.renderEdges();
      this.sizeCanvas();
      if (this.analysis) this.paint(this.analysis);
    }
    edgeGeom(a, b) {
      const ca = this.center(a), cb = this.center(b);
      const dx = cb.x - ca.x, dy = cb.y - ca.y;
      const len = Math.hypot(dx, dy) || 1;
      const clip = (ux, uy) => Math.min(Math.abs(ux) > 1e-6 ? NW / 2 / Math.abs(ux) : 1e9, Math.abs(uy) > 1e-6 ? NH / 2 / Math.abs(uy) : 1e9);
      const ux = dx / len, uy = dy / len;
      const t = clip(ux, uy) + 3;
      return { x1: ca.x + ux * t, y1: ca.y + uy * t, x2: cb.x - ux * (t + 4), y2: cb.y - uy * (t + 4) };
    }
    renderEdges() {
      let h = '';
      this.edges.forEach((e, i) => {
        const a = this.nodeById(e.from), b = this.nodeById(e.to);
        if (!a || !b) return;
        const g = this.edgeGeom(a, b);
        const d = 'M' + g.x1 + ' ' + g.y1 + 'L' + g.x2 + ' ' + g.y2;
        h += '<path class="edge-hit" data-i="' + i + '" d="' + d + '"/><path class="edge-line" d="' + d + '" marker-end="url(#ah' + this.id + ')"/>';
      });
      this.eg.innerHTML = h;
    }
    /** Paint metrics onto nodes (util bars, SPOF tags, overload shake). */
    paint(m) {
      this.analysis = m;
      const util = (this.scn ? this.scn.an.util : m.peak.util) || {};
      const spof = new Set(m.spofIds || []);
      const warn = new Set((m.warnings || []).filter((w) => w.sev !== 'info').flatMap((w) => w.ids || []));
      const flowing = m.base && m.base.success > 0;
      this.el.classList.toggle('show-util', !!flowing || !!this.scn);
      this.layer.querySelectorAll('.node').forEach((el) => {
        const id = el.dataset.id;
        const u = util[id] || 0;
        const bar = el.querySelector('.ubar i');
        if (bar) {
          bar.style.width = clamp(u * 100, 0, 100) + '%';
          bar.style.background = u > 1.02 ? 'hsl(var(--destructive))' : u > 0.75 ? 'hsl(var(--accent))' : 'hsl(var(--success))';
        }
        el.classList.toggle('over', u > 1.02 && !(this.scn && this.scn.an.dead.has(id)));
        el.classList.toggle('spof', spof.has(id) && !this.running);
        el.classList.toggle('warnd', warn.has(id));
      });
    }
    paintLive(an) {
      const util = an.util;
      this.layer.querySelectorAll('.node').forEach((el) => {
        const id = el.dataset.id;
        const u = util[id] || 0;
        const bar = el.querySelector('.ubar i');
        if (bar) {
          bar.style.width = clamp(u * 100, 0, 100) + '%';
          bar.style.background = u > 1.02 ? 'hsl(var(--destructive))' : u > 0.75 ? 'hsl(var(--accent))' : 'hsl(var(--success))';
        }
        el.classList.toggle('over', u > 1.02 && !an.dead.has(id));
        el.classList.toggle('dead', an.dead.has(id));
      });
    }

    /* ---------- editing interactions ---------- */
    bind() {
      this._key = (e) => {
        if (this.destroyed || this.running) return;
        if ((e.key === 'Delete' || e.key === 'Backspace') && this.selected && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) {
          this.removeNode(this.selected);
        }
        if (e.key === 'Escape') this.cancelLink();
      };
      window.addEventListener('keydown', this._key);

      this.el.addEventListener('pointerenter', () => { this._hover = true; });
      this.el.addEventListener('pointerleave', () => { this._hover = false; });
      this._keyPan = (e) => {
        if (this.destroyed || !this._hover || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
        if (e.code === 'Space') { if (e.type === 'keydown') e.preventDefault(); this._space = e.type === 'keydown'; this.el.classList.toggle('hand', this._space || this.tool === 'hand'); }
        else if (e.type === 'keydown' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (e.key === 'h' || e.key === 'H') this.setTool('hand');
          else if (e.key === 'v' || e.key === 'V') this.setTool('select');
        }
      };
      window.addEventListener('keydown', this._keyPan);
      window.addEventListener('keyup', this._keyPan);
      this.el.querySelectorAll('.bt').forEach((b) => b.addEventListener('click', () => {
        if (b.dataset.tool === 'home') this.setPan(0, 0); else this.setTool(b.dataset.tool);
      }));
      this.el.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });

      this.el.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.btools')) return;
        if (e.button === 1 || (e.button === 0 && (this.tool === 'hand' || this._space))) { this.beginPan(e); return; }
        if (e.button !== 0) return;
        if (this.running) return;
        const hit = e.target.closest('.edge-hit');
        if (hit) { this.removeEdge(parseInt(hit.dataset.i, 10)); return; }
        const nodeEl = e.target.closest('.node');
        if (e.target.closest('.del') && nodeEl) { this.removeNode(nodeEl.dataset.id); return; }
        if (e.target.closest('.port') && nodeEl) { this.beginLink(nodeEl.dataset.id, e); return; }
        if (this.linkFrom) {
          if (nodeEl && nodeEl.dataset.id !== this.linkFrom) this.connect(this.linkFrom, nodeEl.dataset.id);
          this.cancelLink();
          return;
        }
        if (!nodeEl) { this.select(null); return; }
        this.beginDrag(nodeEl, e);
      });
      this.el.addEventListener('pointermove', (e) => {
        if (this.linkFrom && !this._dragging) this.moveTemp(e);
      });
    }
    local(e) {
      const r = this.el.getBoundingClientRect();
      return { x: e.clientX - r.left - this.pan.x, y: e.clientY - r.top - this.pan.y };
    }
    beginDrag(el, e) {
      const n = this.nodeById(el.dataset.id);
      this.select(n.id);
      SD.sfx('pick');
      const p0 = this.local(e);
      const off = { x: p0.x - n.x, y: p0.y - n.y };
      let moved = false;
      const mv = (ev) => {
        const p = this.local(ev);
        const nx = snap(p.x - off.x), ny = snap(p.y - off.y);
        if (nx !== n.x || ny !== n.y) { moved = true; n.x = nx; n.y = ny; el.style.left = nx + 'px'; el.style.top = ny + 'px'; this.renderEdges(); }
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        if (moved) { SD.sfx('drop'); this.changed(); }
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    }
    beginLink(id, e) {
      e.preventDefault();
      this.linkFrom = id;
      this._dragging = true;
      this.el.classList.add('linking');
      this.layer.querySelector('[data-id="' + id + '"]').classList.add('src');
      SD.sfx('pick');
      this.moveTemp(e);
      let moved = false;
      const mv = (ev) => { moved = true; this.moveTemp(ev); };
      const up = (ev) => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        this._dragging = false;
        // look through overlays (guide blockers/card/hand): the first .node of THIS board under the pointer is the target
        const stack = document.elementsFromPoint ? document.elementsFromPoint(ev.clientX, ev.clientY) : [document.elementFromPoint(ev.clientX, ev.clientY)];
        let target = null;
        for (const s of stack) { const nd = s && s.closest ? s.closest('.node') : null; if (nd && this.el.contains(nd)) { target = nd; break; } }
        if (moved && target && this.el.contains(target) && target.dataset.id !== id) {
          this.connect(id, target.dataset.id);
          this.cancelLink();
        } else if (moved) {
          this.cancelLink();
        } // else: click without drag keeps "pick a target" mode
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    }
    moveTemp(e) {
      const a = this.nodeById(this.linkFrom);
      if (!a) return;
      const p = this.local(e), c = this.center(a);
      this.temp.style.display = '';
      this.temp.setAttribute('d', 'M' + c.x + ' ' + c.y + 'L' + p.x + ' ' + p.y);
    }
    cancelLink() {
      this.linkFrom = null;
      this._dragging = false;
      this.temp.style.display = 'none';
      this.el.classList.remove('linking');
      this.layer.querySelectorAll('.node.src').forEach((x) => x.classList.remove('src'));
    }

    /* ---------- simulation ---------- */
    colors() {
      const cs = getComputedStyle(document.documentElement);
      const c = {};
      Object.keys(TYPE_VAR).forEach((t) => (c[t] = 'hsl(' + cs.getPropertyValue(TYPE_VAR[t]).trim() + ')'));
      c.fail = 'hsl(' + cs.getPropertyValue('--destructive').trim() + ')';
      c.ok = 'hsl(' + cs.getPropertyValue('--success').trim() + ')';
      c.fg = cs.getPropertyValue('--foreground').trim();
      return c;
    }
    burst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 120;
        this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, max: 0.9, color, s: 3 + Math.random() * 4 });
      }
      this.kick();
    }
    kick() { if (!this.raf && !this.destroyed) { this._last = performance.now(); this.raf = requestAnimationFrame((t) => this.frame(t)); } }

    /** Continuous traffic for lessons (mini boards) or run phases. scn = {an} */
    startLive(an) {
      this.scn = { an };
      this.stats = { done: 0, failed: 0 };
      this._colors = this.colors();
      this.paintLive(an);
      this.el.classList.add('show-util');
      this.kick();
    }
    setScenario(an) {
      if (!this.scn) return this.startLive(an);
      this.scn.an = an;
      this.paintLive(an);
    }
    stopLive() {
      this.scn = null;
      this.dots = [];
      this.layer.querySelectorAll('.node').forEach((el) => el.classList.remove('over', 'dead'));
    }

    spawn() {
      const an = this.scn.an;
      const tr = an.traffic;
      const total = tr.static + tr.read + tr.write + tr.upload;
      if (total <= 0) return;
      let r = Math.random() * total, type = 'read';
      for (const t of ['static', 'read', 'write', 'upload']) { if ((r -= tr[t]) <= 0) { type = t; break; } }
      const cl = this.nodes.find((n) => n.type === 'client');
      if (!cl) return;
      this.arrive({ type, x: 0, y: 0, parent: null, async: false }, cl.id);
    }
    pickAct(acts) {
      let r = Math.random(), s = 0;
      for (const a of acts) { s += a.f; if (r <= s) return a; }
      return acts[acts.length - 1];
    }
    arrive(d, id) {
      const an = this.scn.an;
      const n = this.nodeById(id);
      if (!n) return;
      const c = this.center(n);
      const col = this._colors;
      if (!d.async && Math.random() > (an.nsurv[id] == null ? 1 : an.nsurv[id])) {
        this.burst(c.x, c.y, col.fail, 6);
        this.stats.failed++;
        if (Math.random() < 0.15) SD.sfx('drip');
        return;
      }
      const acts = an.resolve(n, d.type, d.parent);
      const a = this.pickAct(acts);
      if (a.act === 'fail') {
        if (!d.async) { this.burst(c.x, c.y, col.fail, 6); this.stats.failed++; }
        return;
      }
      if (a.act === 'finish') {
        if (!d.async) { this.burst(c.x, c.y, a.hit ? col.ok : col[d.type], a.hit ? 5 : 3); this.stats.done++; if (Math.random() < 0.08) SD.sfx('tick'); }
        if (a.async && !d.async) a.async.forEach((wid) => this.arrive({ type: 'upload', x: 0, y: 0, parent: id, async: true }, wid));
        return;
      }
      const to = this.nodeById(a.to);
      if (!to) return;
      const u = an.util[id] || 0;
      const wait = u > 1.02 && n.type !== 'client' ? Math.min(1.4, (u - 1) * 1.2) * Math.random() : 0;
      const cb = this.center(to);
      const dist = Math.hypot(cb.x - c.x, cb.y - c.y);
      this.dots.push({
        type: d.type, async: d.async, from: c, to: cb, toId: a.to, parentId: id, t: 0,
        speed: (220 + Math.random() * 60) / Math.max(40, dist), wait, jit: { x: (Math.random() - 0.5) * 30, y: (Math.random() - 0.5) * 30 },
      });
    }

    frame(now) {
      this.raf = 0;
      if (this.destroyed) return;
      const dt = Math.min(0.05, (now - this._last) / 1000);
      this._last = now;
      const ctx = this.cv.getContext('2d');
      const dpr = this.dpr || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, this.cv.width, this.cv.height);
      ctx.setTransform(dpr, 0, 0, dpr, this.pan.x * dpr, this.pan.y * dpr);
      if (this.scn) {
        const an = this.scn.an;
        const tr = an.traffic;
        const total = tr.static + tr.read + tr.write + tr.upload;
        const rate = total > 0 ? clamp(4 + 3.4 * Math.sqrt(total), 0, 70) : 0;
        this._acc = (this._acc || 0) + rate * dt;
        while (this._acc >= 1 && this.dots.length < 520) { this._acc -= 1; this.spawn(); }
        if (this._acc > 5) this._acc = 0;
        if (this.tickHook) this.tickHook(dt);
      }
      const col = this._colors || this.colors();
      // dots
      const alive = [];
      for (const d of this.dots) {
        if (d.wait > 0) { d.wait -= dt; alive.push(d); this.drawDot(ctx, d, col, d.to === d.from ? d.from : d.from, true); continue; }
        d.t += d.speed * dt;
        if (d.t >= 1) { this.arriveFrom(d); continue; }
        alive.push(d);
        this.drawDot(ctx, d, col, null, false);
      }
      this.dots = alive;
      // particles
      const ps = [];
      for (const p of this.parts) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94;
        ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
        ps.push(p);
      }
      ctx.globalAlpha = 1;
      this.parts = ps;
      if (this.scn || this.dots.length || this.parts.length) this.raf = requestAnimationFrame((t) => this.frame(t));
    }
    arriveFrom(d) {
      if (!this.scn) return;
      this.arrive({ type: d.type, parent: d.parentId, async: d.async }, d.toId);
    }
    drawDot(ctx, d, col, _unused, waiting) {
      let x, y;
      if (waiting) { x = d.from.x + d.jit.x * 0.0; y = d.from.y; x = d.to.x - (d.to.x - d.from.x) * 0; x = d.from.x + d.jit.x; y = d.from.y + d.jit.y + 10; }
      else { x = d.from.x + (d.to.x - d.from.x) * d.t; y = d.from.y + (d.to.y - d.from.y) * d.t; }
      const s = d.async ? 6 : 8;
      ctx.fillStyle = col[d.type];
      ctx.strokeStyle = 'hsl(0 0% 5%)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
      ctx.strokeRect(x - s / 2, y - s / 2, s, s);
    }

    /** Full level run: ramp -> spike -> (chaos). Resolves via callbacks. */
    run(level, full, cb) {
      const G = this.getGraph();
      const phases = [
        { key: 'ramp', name: 'تشغيل عادي', dur: 3200, an: SD.analyze(G, { mult: level.spike > 1 ? 0.6 : 1 }) },
        { key: 'spike', name: 'ذروة الضغط', dur: 4600, an: full.peak },
      ];
      if (level.chaos && full.victim) phases.push({ key: 'chaos', name: 'Chaos Monkey', dur: 4800, an: full.chaos, victim: full.victim });
      this.running = true;
      this.el.classList.add('running');
      this.host.classList.add('is-running');
      this.cancelLink();
      this.select(null);
      this._colors = this.colors();
      this.dots = [];
      this.parts = [];
      this.stats = { done: 0, failed: 0 };
      const total = phases.reduce((s, p) => s + p.dur, 0);
      let t0 = performance.now(), idx = -1, bannerEl = null;
      const hud = this.hud;
      hud.innerHTML = '<span class="phase" data-r="phase"></span><span>نجاح <b class="hv" data-r="succ">0%</b></span><span>latency <b class="hv" data-r="lat">0ms</b></span>' +
        '<span>تمام <b class="hv" data-r="done">0</b></span><span>فشل <b class="hv" data-r="fail">0</b></span><div class="grow"><div class="progress yellow"><i data-r="bar" style="width:0"></i></div></div>' +
        '<button class="yt-btn sm danger" data-r="stop">' + SD.icon('stop', 14) + 'إيقاف</button>';
      const q = (k) => hud.querySelector('[data-r="' + k + '"]');
      q('stop').onclick = () => { finish(true); };
      let ended = false;
      const finish = (aborted) => {
        if (ended) return;
        ended = true;
        this.tickHook = null;
        this.running = false;
        this.scn = null;
        this.dots = [];
        this.el.classList.remove('running');
        this.host.classList.remove('is-running');
        if (bannerEl) bannerEl.remove();
        this.layer.querySelectorAll('.node').forEach((el) => el.classList.remove('over'));
        cb.onEnd && cb.onEnd(!!aborted);
      };
      const setPhase = (i) => {
        idx = i;
        const p = phases[i];
        this.scn = { an: p.an };
        this.paintLive(p.an);
        const ph = q('phase');
        ph.textContent = p.name;
        ph.className = 'phase ' + (p.key === 'ramp' ? '' : p.key);
        if (bannerEl) { bannerEl.remove(); bannerEl = null; }
        const banner = (txt, cls) => {
          bannerEl = document.createElement('div');
          bannerEl.className = 'banner ' + (cls || '');
          bannerEl.innerHTML = '<span>' + txt + '</span>';
          this.el.appendChild(bannerEl);
          setTimeout(() => bannerEl && bannerEl.remove(), 1800);
        };
        if (p.key === 'ramp') SD.sfx('whoosh');
        if (p.key === 'spike') { SD.sfx('spike'); banner('الـ traffic زاد فجأة', 'yellow'); }
        if (p.key === 'chaos') {
          SD.sfx('alarm');
          setTimeout(() => SD.sfx('boom'), 650);
          const vn = this.nodeById(p.victim);
          banner('Chaos Monkey ضرب ' + SD.COMP[vn.type].label);
          setTimeout(() => { const c = this.center(vn); this.burst(c.x, c.y, 'hsl(var(--destructive))', 40); this.burst(c.x, c.y, 'hsl(var(--accent))', 24); }, 650);
          this.el.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-6px,3px)' }, { transform: 'translate(6px,-3px)' }, { transform: 'translate(0,0)' }], { duration: 400, delay: 650, iterations: 2 });
        }
        cb.onPhase && cb.onPhase(p, i);
      };
      this.tickHook = () => {
        const el = performance.now() - t0;
        let acc = 0, want = phases.length - 1;
        for (let i = 0; i < phases.length; i++) { if (el < acc + phases[i].dur) { want = i; break; } acc += phases[i].dur; if (i === phases.length - 1) want = -2; }
        if (want === -2) { finish(false); return; }
        if (want !== idx) setPhase(want);
        const an = phases[idx].an;
        q('succ').textContent = Math.round(an.success * 100) + '%';
        q('lat').textContent = an.latency > 9000 ? '--' : Math.round(an.latency) + 'ms';
        q('done').textContent = this.stats.done;
        q('fail').textContent = this.stats.failed;
        q('bar').style.width = clamp((el / total) * 100, 0, 100) + '%';
      };
      setPhase(0);
      this.kick();
    }
    abort() { if (this.running && this.hud.querySelector('[data-r="stop"]')) this.hud.querySelector('[data-r="stop"]').click(); }
  }

  /**
   * Start dragging a component out of a palette/tray onto `board` (click without moving = add at a free spot).
   * Shared by the Build palette and the lesson practice tray.
   */
  SD.paletteDrag = function (e, type, board, opts) {
    opts = opts || {};
    if (board.running) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY;
    let ghost = null, moved = false;
    const c = SD.COMP[type];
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
    const stop = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      if (ghost) ghost.remove();
    };
    const cancel = () => stop();
    const up = (ev) => {
      stop();
      if (!moved) { board.addNode(type); return; }
      const r = board.el.getBoundingClientRect(), m = 8; // forgiving: a few px outside the board still counts
      if (ev.clientX >= r.left - m && ev.clientX <= r.right + m && ev.clientY >= r.top - m && ev.clientY <= r.bottom + m) {
        board.addNode(type, Math.max(0, Math.min(r.width, ev.clientX - r.left)), Math.max(0, Math.min(r.height, ev.clientY - r.top)));
      }
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  };

  /**
   * Focus mode ("تكبير") for a workspace grid: fills the viewport with side panels docked next to the board.
   * Esc exits. Returns { set(on), destroy() }.
   */
  SD.makeFocus = function (ws, btn) {
    const setHH = () => {
      const t = document.getElementById('topbar');
      document.documentElement.style.setProperty('--hh', (t ? t.offsetHeight : 60) + 'px');
    };
    const set = (on) => {
      ws.classList.toggle('max', on);
      document.body.classList.toggle('ws-max', on);
      btn.innerHTML = SD.icon(on ? 'shrink' : 'expand', 14) + '<span>' + (on ? 'تصغير (Esc)' : 'تكبير') + '</span>';
      if (on) { window.scrollTo(0, 0); setHH(); }
    };
    const key = (e) => { if (e.key === 'Escape' && ws.classList.contains('max')) set(false); };
    window.addEventListener('keydown', key);
    window.addEventListener('resize', setHH);
    btn.onclick = () => { SD.sfx('click'); set(!ws.classList.contains('max')); };
    return {
      set,
      destroy() {
        window.removeEventListener('keydown', key);
        window.removeEventListener('resize', setHH);
        document.body.classList.remove('ws-max');
      },
    };
  };

  SD.Board = Board;
})();
