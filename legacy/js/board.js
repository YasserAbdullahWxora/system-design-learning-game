/* Board: node/edge canvas (edit + mini modes) and the animated traffic simulation. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  const NW = 98, NH = 70;
  const CW = 160, CH = 58; // card size when opts.cards is on
  const CAT_EN = { edge: 'Network', compute: 'Compute', data: 'Data', async: 'Async' };
  let uid = 1;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const snap = (v) => Math.round(v / 10) * 10;
  const TYPE_VAR = { read: '--primary', write: '--accent', static: '--muted-foreground', upload: '--success' };
  // tldraw-style toolbox: [tool, icon, label, shortcut, key codes]
  const TOOLS = [
    ['select', 'pointer', 'تحديد وتحريك', 'V', ['KeyV', 'Digit1']],
    ['hand', 'hand', 'تحريك الكانفا', 'H', ['KeyH', 'Digit2']],
    ['connect', 'link', 'توصيل: دوس على component وبعدين على التاني', 'C', ['KeyC', 'Digit3']],
    ['rect', 'square', 'مربع / إطار: اسحب علشان ترسمه', 'R', ['KeyR', 'Digit6']],
    ['note', 'note', 'ملاحظة (كتابة)', 'T', ['KeyT', 'Digit4']],
    ['eraser', 'eraser', 'ممحاة', 'E', ['KeyE', 'Digit5']],
  ];
  const ACTIONS = [
    ['undo', 'undo', 'تراجع', 'Ctrl+Z'],
    ['redo', 'redo', 'إعادة', 'Ctrl+Shift+Z'],
    ['dup', 'copy', 'نسخة تانية من المحدد (Duplicate)', 'Ctrl+D'],
    ['del', 'trash', 'حذف المحدد', 'Del'],
    ['fit', 'center', 'اعرض كل التصميم', 'Shift+1'],
    ['keys', 'keyboard', 'الاختصارات', '?'],
  ];
  const KEY_HELP = [
    ['V / 1', 'تحديد وتحريك'], ['H / 2', 'تحريك الكانفا (أو Space أو ماوس الوسط)'], ['C / 3', 'توصيل: دوس على component وبعدين على التاني'],
    ['R / 6', 'مربع / إطار: اسحب ترسمه، ودوس مرتين على العنوان تكتب'], ['T / 4', 'ملاحظة: دوس في أي مكان فاضي واكتب'], ['E / 5', 'ممحاة: دوس أو اسحب على أي حاجة تمسحها'],
    ['سحب على الفاضي', 'تحديد بمربع (Shift يزوّد)'], ['Shift+click', 'زوّد/شيل من التحديد'], ['Ctrl+A', 'حدد كل حاجة'], ['الأسهم', 'حرّك المحدد (Shift أسرع)'],
    ['Ctrl+Z', 'تراجع'], ['Ctrl+Shift+Z / Ctrl+Y', 'إعادة'], ['Ctrl+D', 'Duplicate: نسخة تانية من المحدد (ومعاها الوصلات اللي بينهم)'], ['Delete', 'حذف المحدد'],
    ['Shift+1', 'اعرض كل التصميم'], ['Ctrl+Wheel / + -', 'Zoom'], ['Shift+0', 'Zoom 100%'], ['Esc', 'إلغاء / رجوع للتحديد'], ['?', 'افتح/اقفل القايمة دي'],
  ];
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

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
      this.selN = new Set(); // selected node ids
      this.selS = new Set(); // selected sticky ids
      this.selected = null;  // the single selected node (compat), null when 0 or many
      this.selNote = null;
      this.z = 1;            // zoom
      this.wheelPan = !!opts.wheelPan; // plain wheel pans (full-screen canvas); otherwise only Ctrl+wheel zooms
      this.linkFrom = null;
      this.running = false;
      this.scn = null; // {an, mult}
      this.dots = [];
      this.parts = [];
      this.stats = { done: 0, failed: 0 };
      this.id = uid++;
      this.raf = 0;
      this.nextNode = 1;
      this.tools = opts.tools || 'basic'; // 'full' = tldraw-style toolbox with shortcuts
      // cards: wide Ink & Paper cards with rounded right-angle arrows (the Playground). Off = the classic small tiles.
      this.cards = !!opts.cards;
      this.NW = this.cards ? CW : NW;
      this.NH = this.cards ? CH : NH;
      this.routes = {};
      this.stickies = [];
      this.hist = [];
      this.future = [];
      this._state = null;
      this.build(host);
    }

    build(host) {
      this.host = host;
      host.innerHTML =
        '<div class="hud"></div><div class="board ' + (this.mode === 'mini' ? 'mini' : '') + (this.cards ? ' cards' : '') + '">' +
        '<div class="world"><svg class="edges"><defs><marker id="ah' + this.id + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
        '<path d="M0 0L10 5L0 10z" style="fill:hsl(var(--foreground))"/></marker></defs><g class="eg"></g>' +
        '<path class="edge-line temp" style="display:none" marker-end="url(#ah' + this.id + ')"/></svg>' +
        '<div class="layer"></div></div>' +
        '<div class="empty-hint"><div>' + this.emptyText + '</div></div>' +
        '<canvas class="dots"></canvas>' +
        (this.mode === 'edit' && this.tools === 'full' ? this.toolboxHtml() : '') +
        (this.mode === 'edit' && this.tools !== 'full'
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
      if (this.cards) {
        // hover a component: its connections light up and everything else steps back
        this.el.addEventListener('mouseover', (ev) => { const nd = ev.target.closest && ev.target.closest('.node'); const id = nd ? nd.dataset.id : null; if (id !== this._focus) this.focusNode(id); });
        this.el.addEventListener('mouseleave', () => this.focusNode(null));
      }
      // the canvas never scrolls (we pan instead); focusing text near an edge must not shift it
      this.el.addEventListener('scroll', () => { if (this.el.scrollTop || this.el.scrollLeft) { this.el.scrollTop = 0; this.el.scrollLeft = 0; } });
      this.ro = new ResizeObserver(() => this.sizeCanvas());
      this.ro.observe(this.el);
    }

    toolboxHtml() {
      const btn = (a, kind) => '<button class="tb ' + kind + (a[0] === 'select' ? ' on' : '') + '" data-' + kind + '="' + a[0] + '" data-tip="' + a[2] + '" data-key="' + a[3] + '" aria-label="' + a[2] + '">' +
        SD.icon(a[1], 18) + (kind === 'tool' ? '<kbd>' + a[3] + '</kbd>' : '') + '</button>';
      return '<div class="tbox" role="toolbar" aria-label="الأدوات">' + TOOLS.map((t) => btn(t, 'tool')).join('') + '<span class="tsep"></span>' +
        ACTIONS.map((a) => btn(a, 'act')).join('') + '</div>' +
        '<div class="zbox"><button class="tb" data-act="zout" title="تصغير (-)" aria-label="تصغير">' + SD.icon('minus', 16) + '</button>' +
        '<button class="zval latin" data-act="z100" title="رجّع 100% (Shift+0)">100%</button>' +
        '<button class="tb" data-act="zin" title="تكبير (+)" aria-label="تكبير">' + SD.icon('plus', 16) + '</button></div>' +
        '<div class="kbd-panel" hidden><div class="kp-head"><b>' + SD.icon('keyboard', 16) + ' اختصارات الكيبورد</b><button class="kp-x" aria-label="إغلاق">' + SD.icon('x', 14) + '</button></div>' +
        KEY_HELP.map((k) => '<div class="kp-row"><kbd>' + k[0] + '</kbd><span>' + k[1] + '</span></div>').join('') + '</div>';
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
      this.el.classList.toggle('narrow', w < 760); // toolbox + zoom don't fit side by side: zoom goes above
      this.cv.width = w * dpr;
      this.cv.height = h * dpr;
      this.dpr = dpr;
    }

    /* ---------- graph model ---------- */
    setGraph(g, undoable) {
      this.nodes = (g.nodes || []).map((n) => Object.assign({}, n));
      this.edges = (g.edges || []).map((e) => Object.assign({}, e));
      this.notes = g.notes || [];
      this.stickies = (g.stickies || []).map((t) => Object.assign({}, t));
      this.clearSelSets();
      this.setView(0, 0, 1);
      this.nextNode = this.nodes.reduce((m, n) => Math.max(m, parseInt(String(n.id).replace(/\D/g, '') || 0, 10)), 0) + 1;
      if (!this.nodes.some((n) => n.type === 'client'))
        this.nodes.unshift({ id: 'client', type: 'client', x: 24, y: this.mode === 'mini' ? 90 : 225 });
      this.render();
      // undoable = the caller will call changed() so the previous design stays one Ctrl+Z away
      if (!undoable) { this.hist = []; this.future = []; this._state = this.snap(); this.syncHist(); }
    }
    getGraph() {
      return {
        nodes: this.nodes.map((n) => ({ id: n.id, type: n.type, x: n.x, y: n.y })),
        edges: this.edges.map((e) => ({ from: e.from, to: e.to })),
        stickies: this.stickies.map((t) => (t.kind === 'rect' ? { id: t.id, kind: 'rect', x: t.x, y: t.y, w: t.w, h: t.h, text: t.text } : { id: t.id, x: t.x, y: t.y, text: t.text })),
        traffic: this.traffic,
        farMs: this.farMs,
      };
    }
    nodeById(id) { return this.nodes.find((n) => n.id === id); }
    center(n) { return { x: n.x + this.NW / 2, y: n.y + this.NH / 2 }; }

    /* view: world is translated by pan then scaled by z; world = (view - pan) / z */
    setView(x, y, z) {
      this.z = clamp(z == null ? this.z : z, 0.25, 2);
      this.pan = { x: Math.round(x), y: Math.round(y) };
      if (!this.world) return;
      this.world.style.transform = 'translate(' + this.pan.x + 'px,' + this.pan.y + 'px) scale(' + this.z + ')';
      this.el.style.backgroundPosition = this.pan.x + 'px ' + this.pan.y + 'px';
      this.el.style.backgroundSize = 22 * this.z + 'px ' + 22 * this.z + 'px';
      const zv = this.el.querySelector('.zval');
      if (zv) zv.textContent = Math.round(this.z * 100) + '%';
      this.kick();
    }
    setPan(x, y) { this.setView(x, y, this.z); }
    /** Zoom keeping the view point (vx, vy) fixed; defaults to the board center. */
    zoomAt(nz, vx, vy) {
      if (vx == null) { vx = this.el.clientWidth / 2; vy = this.el.clientHeight / 2; }
      nz = clamp(nz, 0.25, 2);
      const wx = (vx - this.pan.x) / this.z, wy = (vy - this.pan.y) / this.z;
      this.setView(vx - wx * nz, vy - wy * nz, nz);
    }
    setTool(t) {
      if (t !== 'connect') this.cancelLink();
      this.tool = t;
      this.el.classList.toggle('hand', t === 'hand');
      ['connect', 'note', 'eraser', 'rect'].forEach((k) => this.el.classList.toggle('t-' + k, t === k));
      this.el.querySelectorAll('.bt[data-tool],.tb[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
    }
    toggleKeys(force) {
      const p = this.el.querySelector('.kbd-panel');
      if (!p) return;
      const show = force == null ? p.hidden : force;
      p.hidden = !show;
      const b = this.el.querySelector('[data-act="keys"]');
      if (b) b.classList.toggle('on', show);
    }
    act(a) {
      if (a === 'undo') this.undo();
      else if (a === 'redo') this.redo();
      else if (a === 'dup') this.duplicate();
      else if (a === 'del') this.deleteSelected();
      else if (a === 'fit') this.fit();
      else if (a === 'keys') this.toggleKeys();
      else if (a === 'zin') this.zoomAt(this.z * 1.2);
      else if (a === 'zout') this.zoomAt(this.z / 1.2);
      else if (a === 'z100') this.zoomAt(1);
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
      const px = this.pan.x, py = this.pan.y, z = this.z, fp = this.fitPad || {};
      const top = fp.top || 30, right = fp.right || 0, left = fp.left || 0;
      // scan rows nearest to the user (client) first, so new components land on its row, to its right
      const cl = this.nodes.find((n) => n.type === 'client');
      const cy = cl ? py + cl.y * z : H / 2;
      const rows = [0, 1, -1, 2, -2, 3, -3, 4, -4].map((k) => cy + k * 100 * z).filter((v) => v >= top);
      for (let col = 0; col < 8; col++) {
        for (const vy of rows) {
          const vx = (cl ? Math.max(left, px + cl.x * z) : left) + (this.cards ? 240 : 170) * z + col * (this.cards ? 220 : 125) * z;
          if (vx + this.NW * z > W - right - 10 || vy + this.NH * z > H - 70) continue;
          const x = snap((vx - px) / z), y = snap((vy - py) / z);
          if (!this.nodes.some((n) => Math.abs(n.x - x) < this.NW + 8 && Math.abs(n.y - y) < this.NH + 8)) return { x, y };
        }
      }
      return { x: snap((left + 150 + Math.random() * 100 - px) / z), y: snap((top + Math.random() * 100 - py) / z) };
    }

    addNode(type, x, y, silent) {
      // x,y (if given) are view-local; convert to world coords
      const p = x == null ? this.freeSpot() : { x: snap((x - this.pan.x) / this.z - this.NW / 2), y: snap((y - this.pan.y) / this.z - this.NH / 2) };
      const n = { id: 'n' + this.nextNode++, type, x: p.x, y: p.y };
      if (this.mode !== 'edit') {
        const W = this.el.clientWidth || 700, H = this.el.clientHeight || 500;
        n.x = clamp(p.x, 4, W - this.NW - 4); n.y = clamp(p.y, 4, H - this.NH - 4);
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
      this.selN.delete(id);
      this.syncSelRefs();
      SD.sfx('remove');
      this.render();
      this.changed();
      this.syncHist();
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
      this.stickies = [];
      this.clearSelSets();
      SD.sfx('remove');
      this.render();
      this.changed();
    }
    snap() {
      return JSON.stringify({
        nodes: this.nodes.map((n) => ({ id: n.id, type: n.type, x: n.x, y: n.y })),
        edges: this.edges.map((e) => ({ from: e.from, to: e.to })),
        stickies: this.stickies.map((t) => (t.kind === 'rect' ? { id: t.id, kind: 'rect', x: t.x, y: t.y, w: t.w, h: t.h, text: t.text } : { id: t.id, x: t.x, y: t.y, text: t.text })),
      });
    }
    changed() {
      if (this._mute) return;
      const s = this.snap();
      if (this._state != null && s !== this._state) {
        this.hist.push(this._state);
        if (this.hist.length > 100) this.hist.shift();
        this.future = [];
      }
      this._state = s;
      this.syncHist();
      this.onChange(this.getGraph());
    }
    restore(s) {
      const o = JSON.parse(s);
      // a custom component may have been deleted since this snapshot
      this.nodes = o.nodes.filter((n) => SD.COMP[n.type]);
      const ids = new Set(this.nodes.map((n) => n.id));
      this.edges = o.edges.filter((e) => ids.has(e.from) && ids.has(e.to));
      this.stickies = o.stickies || [];
      this.clearSelSets();
      this.cancelLink();
      this._state = s;
      this.render();
      this.syncHist();
      this.onSelect(null);
      this.onChange(this.getGraph());
    }
    undo() {
      if (this.running || !this.hist.length) return;
      this.future.push(this._state);
      this.restore(this.hist.pop());
      SD.sfx('cut');
    }
    redo() {
      if (this.running || !this.future.length) return;
      this.hist.push(this._state);
      this.restore(this.future.pop());
      SD.sfx('cut');
    }
    syncHist() {
      if (this.tools !== 'full' || !this.el) return;
      const u = this.el.querySelector('[data-act="undo"]'), r = this.el.querySelector('[data-act="redo"]');
      if (u) u.disabled = !this.hist.length;
      if (r) r.disabled = !this.future.length;
      const has = this.selS.size > 0 || [...this.selN].some((id) => id !== 'client');
      this.el.querySelectorAll('[data-act="dup"],[data-act="del"]').forEach((b) => (b.disabled = !has));
    }
    clearSelSets() { this.selN = new Set(); this.selS = new Set(); this.syncSelRefs(); }
    syncSelRefs() {
      this.selected = this.selN.size === 1 && !this.selS.size ? [...this.selN][0] : null;
      this.selNote = this.selS.size === 1 && !this.selN.size ? [...this.selS][0] : null;
    }
    selCount() { return this.selN.size + this.selS.size; }
    /** Replace the selection (node ids, sticky ids). */
    setSelection(nids, sids) {
      this.selN = new Set((nids || []).filter((id) => this.nodeById(id)));
      this.selS = new Set((sids || []).filter((id) => this.stickies.some((t) => t.id === id)));
      this.syncSelRefs();
      this.paintSel();
      this.onSelect(this.selected ? this.nodeById(this.selected) : null);
    }
    paintSel() {
      if (!this.layer) return;
      this.layer.querySelectorAll('.node').forEach((el) => el.classList.toggle('sel', this.selN.has(el.dataset.id)));
      this.layer.querySelectorAll('.snote').forEach((el) => el.classList.toggle('sel', this.selS.has(el.dataset.nid)));
      this.el.classList.toggle('multi', this.selCount() > 1);
      this.syncHist();
    }
    select(id) { this.setSelection(id ? [id] : [], []); }
    selectNote(id) { this.setSelection([], id ? [id] : []); }
    selectAll() { this.setSelection(this.nodes.map((n) => n.id), this.stickies.map((t) => t.id)); }
    duplicate() {
      if (this.running || !this.selCount()) return;
      const map = {};
      const nn = this.nodes.filter((n) => this.selN.has(n.id) && n.type !== 'client').map((n) => {
        const c = { id: 'n' + this.nextNode++, type: n.type, x: n.x + 30, y: n.y + 30 };
        map[n.id] = c.id;
        return c;
      });
      // keep the links between the copied components
      const ne = this.edges.filter((e) => map[e.from] && map[e.to]).map((e) => ({ from: map[e.from], to: map[e.to] }));
      const ns = this.stickies.filter((t) => this.selS.has(t.id)).map((t) => Object.assign({}, t, { x: t.x + 30, y: t.y + 30 }));
      ns.forEach((t) => { t.id = this.newNoteId(); this.stickies.push(t); });
      if (!nn.length && !ns.length) return;
      this.nodes.push(...nn);
      this.edges.push(...ne);
      this.render();
      nn.forEach((c) => { const el = this.layer.querySelector('[data-id="' + c.id + '"]'); if (el) el.classList.add('pop'); });
      SD.sfx('drop');
      this.setSelection(nn.map((c) => c.id), ns.map((t) => t.id));
      this.changed();
    }
    deleteSelected() {
      if (this.running || !this.selCount()) return;
      const nids = [...this.selN].filter((id) => id !== 'client'), sids = [...this.selS];
      if (!nids.length && !sids.length) return;
      nids.forEach((id) => { const n = this.nodeById(id); if (n) { const c = this.center(n); this.burst(c.x, c.y, 'hsl(var(--destructive))', 10); } });
      this.nodes = this.nodes.filter((n) => !nids.includes(n.id));
      this.edges = this.edges.filter((e) => !nids.includes(e.from) && !nids.includes(e.to));
      this.stickies = this.stickies.filter((t) => !sids.includes(t.id));
      this.clearSelSets();
      SD.sfx('remove');
      this.render();
      this.onSelect(null);
      this.changed();
    }
    nudge(dx, dy) {
      if (this.running || !this.selCount()) return;
      this.nodes.forEach((n) => { if (this.selN.has(n.id)) { n.x += dx; n.y += dy; } });
      this.stickies.forEach((t) => { if (this.selS.has(t.id)) { t.x += dx; t.y += dy; } });
      this.render();
      this.changed();
    }
    bounds(onlySel) {
      const items = this.nodes.filter((n) => !onlySel || this.selN.has(n.id)).map((n) => ({ x: n.x, y: n.y, w: this.NW, h: this.NH }))
        .concat(this.stickies.filter((t) => !onlySel || this.selS.has(t.id)).map((t) => { const el = this.layer.querySelector('[data-nid="' + t.id + '"]'); return { x: t.x, y: t.y, w: el ? el.offsetWidth : 140, h: el ? el.offsetHeight : 40 }; }));
      if (!items.length) return null;
      const x0 = Math.min(...items.map((i) => i.x)), y0 = Math.min(...items.map((i) => i.y));
      return { x0, y0, x1: Math.max(...items.map((i) => i.x + i.w)), y1: Math.max(...items.map((i) => i.y + i.h)) };
    }
    /** Zoom (never above 100%) and pan so the whole design is centered; full boards leave room for the toolbox. */
    fit() {
      const b = this.bounds();
      if (!b) return this.setView(0, 0, 1);
      const W = this.el.clientWidth, H = this.el.clientHeight;
      if (this.nodes.length <= 1 && !this.stickies.length) {
        // empty board: the user (client) always starts on the left
        const c = this.nodes[0], fp = this.fitPad || {};
        return this.setView((fp.left || 0) + 40 - c.x, Math.round((H - this.NH) / 2) - c.y, 1);
      }
      const padX = (this.fitPad && this.fitPad.x) || 30, padTop = (this.fitPad && this.fitPad.top) || 20, padBot = (this.fitPad && this.fitPad.bottom) || (this.tools === 'full' ? 70 : 20);
      const right = (this.fitPad && this.fitPad.right) || 0, left = (this.fitPad && this.fitPad.left) || 0;
      const aw = W - left - right - padX * 2, ah = H - padTop - padBot;
      const z = this.tools === 'full' ? clamp(Math.min(aw / (b.x1 - b.x0), ah / (b.y1 - b.y0), 1), 0.3, 1) : 1;
      // left-aligned (not centered): the design reads left to right starting from the user (client)
      const px = this.tools === 'full' ? left + padX + 10 - b.x0 * z : left + padX + (aw - (b.x1 - b.x0) * z) / 2 - b.x0 * z;
      const py = padTop + Math.max(0, (ah - (b.y1 - b.y0) * z) / 2) - b.y0 * z;
      this.setView(px, py, z);
    }

    /* ---------- sticky notes ---------- */
    newNoteId() {
      let i = this.stickies.length + 1;
      while (this.stickies.some((t) => t.id === 's' + i)) i++;
      return 's' + i;
    }
    addSticky(x, y) {
      const t = { id: this.newNoteId(), x: snap(x - 10), y: snap(y - 14), text: '' };
      this.stickies.push(t);
      this.render();
      this.selectNote(t.id);
      SD.sfx('drop');
      this.editSticky(t.id, true);
    }
    removeSticky(id) {
      const before = this.stickies.length;
      this.stickies = this.stickies.filter((t) => t.id !== id);
      if (this.stickies.length === before) return;
      this.selS.delete(id);
      this.syncSelRefs();
      SD.sfx('remove');
      this.render();
      this.changed();
    }
    editSticky(id, fresh) {
      const el = this.layer.querySelector('[data-nid="' + id + '"]');
      const t = this.stickies.find((x) => x.id === id);
      if (!el || !t) return;
      const tx = el.querySelector('.st');
      tx.contentEditable = 'true';
      el.classList.add('editing');
      tx.focus({ preventScroll: true });
      const r = document.createRange();
      r.selectNodeContents(tx);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      const done = () => {
        tx.removeEventListener('blur', done);
        tx.removeEventListener('keydown', key);
        tx.contentEditable = 'false';
        el.classList.remove('editing');
        const text = tx.innerText.trim().slice(0, 280);
        if (!text && t.kind === 'rect') { t.text = ''; this.render(); this.paintSel(); this.changed(); return; }
        if (!text) { this.stickies = this.stickies.filter((x) => x !== t); this.selS.delete(t.id); this.syncSelRefs(); this.render(); if (!fresh) this.changed(); this.syncHist(); return; }
        t.text = text;
        this.changed();
      };
      const key = (ev) => {
        ev.stopPropagation();
        if ((ev.key === 'Enter' && !ev.shiftKey) || ev.key === 'Escape') { ev.preventDefault(); tx.blur(); }
      };
      tx.addEventListener('blur', done);
      tx.addEventListener('keydown', key);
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
        el.className = 'node cat-' + d.cat + (d.fixed ? ' fixed' : '') + (this.selN.has(n.id) ? ' sel' : '');
        el.dataset.id = n.id;
        el.dataset.type = n.type;
        el.dataset.testid = 'board-node';
        el.style.left = n.x + 'px';
        el.style.top = n.y + 'px';
        const name = n.label || d.label;
        const sub = d.en && d.en !== name ? d.en : CAT_EN[d.cat] || '';
        el.innerHTML = (this.cards
          ? '<span class="tile">' + SD.icon(d.icon, 20) + '</span><span class="txt"><span class="nl">' + name + '</span><span class="sub">' + esc(sub) + '</span></span>'
          : SD.icon(d.icon, 22) + '<span class="nl">' + name + '</span>') + '<div class="ubar"><i style="width:0"></i></div>' +
          (this.mode === 'edit' ? '<div class="port" title="اسحب لتوصيل"></div>' : '') +
          (this.mode === 'edit' && !d.fixed ? '<button class="del" aria-label="حذف">' + SD.icon('x', 14) + '</button>' : '') + this.pinHtml(n.id);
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
      this.stickies.forEach((t) => {
        const el = document.createElement('div');
        el.className = 'snote' + (t.kind === 'rect' ? ' srect' : '') + (this.selS.has(t.id) ? ' sel' : '');
        el.dataset.nid = t.id;
        el.style.left = t.x + 'px';
        el.style.top = t.y + 'px';
        if (t.kind === 'rect') {
          // only the border, the title and the resize handle catch the mouse, so you can still box-select inside a frame
          el.style.width = t.w + 'px';
          el.style.height = t.h + 'px';
          el.innerHTML = '<i class="rb t"></i><i class="rb r"></i><i class="rb b"></i><i class="rb l"></i><div class="st" dir="auto">' + esc(t.text) + '</div>' +
            (this.mode === 'edit' ? '<i class="rz" title="غيّر المقاس"></i><button class="del" aria-label="حذف">' + SD.icon('x', 12) + '</button>' : '');
          frag.appendChild(el);
          return;
        }
        el.innerHTML = '<div class="st" dir="auto">' + esc(t.text) + '</div>' +
          (this.mode === 'edit' ? '<button class="del" aria-label="حذف">' + SD.icon('x', 12) + '</button>' : '');
        frag.appendChild(el);
      });
      this.layer.appendChild(frag);
      this.hint.style.display = this.mode === 'edit' && this.nodes.length <= 1 && !this.stickies.length ? 'grid' : 'none';
      this.el.classList.toggle('multi', this.selCount() > 1);
      this.renderEdges();
      this.sizeCanvas();
      if (this.analysis) this.paint(this.analysis);
    }
    edgeGeom(a, b) {
      const ca = this.center(a), cb = this.center(b);
      const dx = cb.x - ca.x, dy = cb.y - ca.y;
      const len = Math.hypot(dx, dy) || 1;
      const clip = (ux, uy) => Math.min(Math.abs(ux) > 1e-6 ? this.NW / 2 / Math.abs(ux) : 1e9, Math.abs(uy) > 1e-6 ? this.NH / 2 / Math.abs(uy) : 1e9);
      const ux = dx / len, uy = dy / len;
      const t = clip(ux, uy) + 3;
      return { x1: ca.x + ux * t, y1: ca.y + uy * t, x2: cb.x - ux * (t + 4), y2: cb.y - uy * (t + 4) };
    }
    /** Which sides an edge leaves and enters: left→right flow when the target is ahead, top/bottom when stacked. */
    edgeSides(a, b) {
      if (b.x >= a.x + this.NW * 0.6) return ['r', 'l'];
      if (b.x + this.NW * 0.6 <= a.x) return ['l', 'r'];
      return b.y > a.y ? ['b', 't'] : ['t', 'b'];
    }
    /**
     * Card mode: right-angle routes with rounded corners. Edges sharing a side are spread along it (sorted by the
     * other end) so they never pile into one point, and the bend sits next to the busier end so fan-ins merge
     * into one trunk. Returns [{ e, i, pts }] where pts is the polyline (port to arrow tip).
     */
    cardRoutes() {
      const W = this.NW, H = this.NH, groups = {}, list = [];
      const inDeg = {}, outDeg = {};
      this.edges.forEach((e, i) => {
        const a = this.nodeById(e.from), b = this.nodeById(e.to);
        if (!a || !b) return;
        const [sa, sb] = this.edgeSides(a, b);
        const r = { e, i, a, b, sa, sb };
        list.push(r);
        (groups[e.from + sa] = groups[e.from + sa] || []).push([r, 'a']);
        (groups[e.to + sb] = groups[e.to + sb] || []).push([r, 'b']);
        inDeg[e.to] = (inDeg[e.to] || 0) + 1;
        outDeg[e.from] = (outDeg[e.from] || 0) + 1;
      });
      Object.values(groups).forEach((g) => {
        const side = g[0][1] === 'a' ? g[0][0].sa : g[0][0].sb, vert = side === 'l' || side === 'r';
        const other = ([r, end]) => (end === 'a' ? r.b : r.a);
        g.sort((p, q) => (vert ? other(p).y - other(q).y : other(p).x - other(q).x));
        const span = (vert ? H : W) * 0.56, step = g.length > 1 ? span / (g.length - 1) : 0;
        g.forEach(([r, end], k) => {
          const off = g.length > 1 ? -span / 2 + k * step : 0, n = end === 'a' ? r.a : r.b;
          r[end + 'p'] = side === 'r' ? [n.x + W, n.y + H / 2 + off] : side === 'l' ? [n.x, n.y + H / 2 + off]
            : side === 'b' ? [n.x + W / 2 + off, n.y + H] : [n.x + W / 2 + off, n.y];
        });
      });
      const DIR = { r: [1, 0], l: [-1, 0], b: [0, 1], t: [0, -1] };
      return list.map((r) => {
        const [x1, y1] = r.ap, din = DIR[r.sb];
        const x2 = r.bp[0] + din[0] * 3, y2 = r.bp[1] + din[1] * 3; // the arrow tip stops just off the card
        let pts;
        if (r.sa === 'l' || r.sa === 'r') {
          const dir = Math.sign(x2 - x1) || 1, ind = inDeg[r.e.to], outd = outDeg[r.e.from];
          const room = Math.abs(x2 - x1), near = Math.min(34, room / 2);
          const mx = ind > 1 && ind >= outd ? x2 - dir * near : outd > 1 ? x1 + dir * near : (x1 + x2) / 2;
          pts = [[x1, y1], [mx, y1], [mx, y2], [x2, y2]];
        } else {
          const my = (y1 + y2) / 2;
          pts = [[x1, y1], [x1, my], [x2, my], [x2, y2]];
        }
        return { e: r.e, i: r.i, pts, dir: din };
      });
    }
    /** Numbered problem markers on components: { nodeId: { n, sev: 'bad' | 'warn' } }. */
    setPins(pins) {
      const key = JSON.stringify(pins || {});
      if (key === this._pinKey) return;
      this._pinKey = key;
      this.pins = pins || {};
      this.layer.querySelectorAll('.node').forEach((el) => {
        const old = el.querySelector('.pin');
        if (old) old.remove();
        const h = this.pinHtml(el.dataset.id);
        if (h) el.insertAdjacentHTML('beforeend', h);
      });
    }
    pinHtml(id) {
      const p = this.pins && this.pins[id];
      return p ? '<button class="pin pin-' + p.sev + ' latin" data-n="' + p.n + '" title="ملاحظة رقم ' + p.n + ': دوس تشوفها" aria-label="ملاحظة رقم ' + p.n + '">' + p.n + '</button>' : '';
    }
    focusNode(id) {
      if (this.running || this.linkFrom) id = null;
      this._focus = id;
      this.el.classList.toggle('focus', !!id);
      const near = new Set(id ? [id] : []);
      this.eg.querySelectorAll('g.edge').forEach((g) => {
        const on = !!id && (g.dataset.from === id || g.dataset.to === id);
        g.classList.toggle('hl', on);
        if (on) { near.add(g.dataset.from); near.add(g.dataset.to); }
      });
      this.layer.querySelectorAll('.node').forEach((el) => el.classList.toggle('near', near.has(el.dataset.id)));
    }
    renderEdges() {
      let h = '';
      if (this.cards) {
        this.routes = {};
        const ortho = (pts) => {
          let d = 'M' + pts[0][0] + ' ' + pts[0][1];
          for (let k = 1; k < pts.length - 1; k++) {
            const [px, py] = pts[k - 1], [cx, cy] = pts[k], [nx, ny] = pts[k + 1];
            const l1 = Math.hypot(cx - px, cy - py), l2 = Math.hypot(nx - cx, ny - cy), rr = Math.min(12, l1 / 2, l2 / 2);
            if (rr < 0.5) { d += 'L' + cx + ' ' + cy; continue; }
            d += 'L' + (cx - ((cx - px) / l1) * rr) + ' ' + (cy - ((cy - py) / l1) * rr) + 'Q' + cx + ' ' + cy + ' ' + (cx + ((nx - cx) / l2) * rr) + ' ' + (cy + ((ny - cy) / l2) * rr);
          }
          const last = pts[pts.length - 1];
          return d + 'L' + last[0] + ' ' + last[1];
        };
        this.cardRoutes().forEach(({ e, i, pts, dir }) => {
          this.routes[e.from + '>' + e.to] = pts;
          const [x, y] = pts[pts.length - 1], ux = -dir[0], uy = -dir[1], L = 9, Wd = 5;
          const bx = x - ux * L, by = y - uy * L;
          const tip = 'M' + x + ' ' + y + 'L' + (bx - uy * Wd) + ' ' + (by + ux * Wd) + 'L' + (bx + uy * Wd) + ' ' + (by - ux * Wd) + 'Z';
          // the line stops at the arrow's base so its end doesn't poke through the tip
          const line = pts.slice(0, -1).concat([[bx + ux * 1, by + uy * 1]]);
          const ft = ' data-from="' + esc(e.from) + '" data-to="' + esc(e.to) + '"';
          h += '<g class="edge"' + ft + '><path class="edge-hit" data-i="' + i + '" d="' + ortho(pts) + '"/><path class="edge-line" data-testid="board-edge" d="' + ortho(line) + '"/><path class="edge-head" d="' + tip + '"/></g>';
        });
        this.eg.innerHTML = h;
        if (this._focus) this.focusNode(this._focus);
        return;
      }
      this.edges.forEach((e, i) => {
        const a = this.nodeById(e.from), b = this.nodeById(e.to);
        if (!a || !b) return;
        const g = this.edgeGeom(a, b);
        const d = 'M' + g.x1 + ' ' + g.y1 + 'L' + g.x2 + ' ' + g.y2;
        h += '<path class="edge-hit" data-i="' + i + '" d="' + d + '"/><path class="edge-line" data-testid="board-edge" d="' + d + '" marker-end="url(#ah' + this.id + ')"/>';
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
      const full = this.tools === 'full';
      const typing = (t) => !!t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName || '') || t.isContentEditable);
      this._key = (e) => {
        if (this.destroyed || typing(e.target)) return;
        if (document.querySelector('.overlay, .tour-card')) return;
        const mod = e.ctrlKey || e.metaKey;
        if (e.key === 'Escape') {
          this.cancelLink();
          this.toggleKeys(false);
          if (full && this.tool !== 'select') this.setTool('select');
          else if (this.selCount()) this.setSelection([], []);
          return;
        }
        if (this.running) return;
        if (mod && !e.altKey && e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); return; }
        if (mod && !e.altKey && e.code === 'KeyY') { e.preventDefault(); this.redo(); return; }
        if (full && mod && e.code === 'KeyD') { e.preventDefault(); this.duplicate(); return; }
        if ((e.key === 'Delete' || e.key === 'Backspace') && this.selCount()) { e.preventDefault(); this.deleteSelected(); return; }
        if (full && mod && e.code === 'KeyA') { e.preventDefault(); this.selectAll(); return; }
        if (full && (e.code === 'Equal' || e.code === 'NumpadAdd')) { e.preventDefault(); this.zoomAt(this.z * 1.2); return; }
        if (full && (e.code === 'Minus' || e.code === 'NumpadSubtract')) { e.preventDefault(); this.zoomAt(this.z / 1.2); return; }
        if (mod || e.altKey) return;
        const ARROW = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (full && ARROW && this.selCount()) { e.preventDefault(); const st = e.shiftKey ? 50 : 10; this.nudge(ARROW[0] * st, ARROW[1] * st); return; }
        // letter shortcuts use e.code so they also work on an Arabic keyboard layout
        if (!full && !this._hover) return;
        if (full && e.shiftKey && e.code === 'Digit0') { e.preventDefault(); this.zoomAt(1); return; }
        if (full && e.shiftKey && e.code === 'Digit1') { e.preventDefault(); this.fit(); return; }
        if (full && (e.key === '?' || (e.shiftKey && e.code === 'Slash'))) { e.preventDefault(); this.toggleKeys(); return; }
        if (e.shiftKey) return;
        const t = TOOLS.find((x) => x[4].includes(e.code));
        if (!t || (!full && t[0] !== 'select' && t[0] !== 'hand')) return;
        this.setTool(t[0]);
      };
      window.addEventListener('keydown', this._key);

      this.el.addEventListener('pointerenter', () => { this._hover = true; });
      this.el.addEventListener('pointerleave', () => { this._hover = false; });
      this._keyPan = (e) => {
        if (this.destroyed || !this._hover || typing(e.target)) return;
        if (e.code === 'Space') { if (e.type === 'keydown') e.preventDefault(); this._space = e.type === 'keydown'; this.el.classList.toggle('hand', this._space || this.tool === 'hand'); }
      };
      window.addEventListener('keydown', this._keyPan);
      window.addEventListener('keyup', this._keyPan);
      this.el.querySelectorAll('.bt').forEach((b) => b.addEventListener('click', () => {
        if (b.dataset.tool === 'home') this.setPan(0, 0); else this.setTool(b.dataset.tool);
      }));
      this.el.querySelectorAll('.tb').forEach((b) => b.addEventListener('click', () => {
        SD.sfx('click');
        if (b.dataset.tool) this.setTool(b.dataset.tool); else this.act(b.dataset.act);
      }));
      const kx = this.el.querySelector('.kp-x');
      if (kx) kx.addEventListener('click', () => this.toggleKeys(false));
      this.el.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });
      if (full) {
        // Ctrl/Cmd + wheel (and trackpad pinch) zooms around the cursor; plain wheel pans on full-screen canvases
        this.el.addEventListener('wheel', (e) => {
          if (e.target.closest('.kbd-panel')) return;
          const r = this.el.getBoundingClientRect();
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            this.zoomAt(this.z * Math.exp(-clamp(e.deltaY, -100, 100) * 0.002), e.clientX - r.left, e.clientY - r.top);
          } else if (this.wheelPan) {
            e.preventDefault();
            this.setPan(this.pan.x - e.deltaX, this.pan.y - e.deltaY);
          }
        }, { passive: false });
      }

      this.el.addEventListener('dblclick', (e) => {
        if (this.running) return;
        const nt = e.target.closest('.snote');
        if (nt) { this.selectNote(nt.dataset.nid); this.editSticky(nt.dataset.nid); return; }
        // tldraw-like: double click on empty canvas drops a note
        if (full && this.tool === 'select' && !e.target.closest('.node, .tbox, .kbd-panel, .edge-hit')) { const p = this.local(e); this.addSticky(p.x, p.y); }
      });

      this.el.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.btools, .tbox, .kbd-panel')) return;
        if (e.target.closest('.snote.editing')) return;
        if (e.button === 1 || (e.button === 0 && (this.tool === 'hand' || this._space))) { this.beginPan(e); return; }
        if (e.button !== 0) return;
        if (this.running) return;
        if (this.tool === 'eraser') { this.beginErase(e); return; }
        const nodeEl = e.target.closest('.node');
        const noteEl = e.target.closest('.snote');
        if (this.tool === 'rect' && !nodeEl) { this.beginRect(e); return; }
        if (noteEl && e.target.closest('.rz')) { this.beginResize(e, noteEl.dataset.nid); return; }
        if (this.tool === 'note' && !nodeEl && !noteEl) {
          const p = this.local(e);
          e.preventDefault();
          this.addSticky(p.x, p.y);
          this.setTool('select');
          return;
        }
        if (noteEl) {
          if (e.target.closest('.del')) { this.removeSticky(noteEl.dataset.nid); return; }
          this.cancelLink();
          this.beginMove(e, null, noteEl.dataset.nid);
          return;
        }
        const hit = e.target.closest('.edge-hit');
        if (hit) { this.removeEdge(parseInt(hit.dataset.i, 10)); return; }
        if (e.target.closest('.del') && nodeEl) { this.removeNode(nodeEl.dataset.id); return; }
        if (e.target.closest('.port') && nodeEl) { this.beginLink(nodeEl.dataset.id, e); return; }
        if (this.linkFrom) {
          if (nodeEl && nodeEl.dataset.id !== this.linkFrom) this.connect(this.linkFrom, nodeEl.dataset.id);
          this.cancelLink();
          return;
        }
        if (this.tool === 'connect') {
          if (nodeEl) { this.select(nodeEl.dataset.id); this.beginLink(nodeEl.dataset.id, e); } else this.select(null);
          return;
        }
        if (!nodeEl) { this.beginMarquee(e); return; }
        this.beginMove(e, nodeEl.dataset.id, null);
      });
      this.el.addEventListener('pointermove', (e) => {
        if (this.linkFrom && !this._dragging) this.moveTemp(e);
      });
    }
    beginErase(e) {
      e.preventDefault();
      this._mute = true;
      let any = false;
      const erase = (ev) => {
        const t = document.elementFromPoint(ev.clientX, ev.clientY);
        if (!t || !this.el.contains(t)) return;
        const nd = t.closest('.node'), nt = t.closest('.snote'), eh = t.closest('.edge-hit');
        if (nd && nd.dataset.id !== 'client') { this.removeNode(nd.dataset.id); any = true; }
        else if (nt) { this.removeSticky(nt.dataset.nid); any = true; }
        else if (eh) { this.removeEdge(parseInt(eh.dataset.i, 10)); any = true; }
      };
      erase(e);
      const up = () => {
        window.removeEventListener('pointermove', erase);
        window.removeEventListener('pointerup', up);
        this._mute = false;
        if (any) this.changed();
      };
      window.addEventListener('pointermove', erase);
      window.addEventListener('pointerup', up);
    }
    /** Rectangle tool: drag to draw a frame (a click drops a default size one). */
    beginRect(e) {
      e.preventDefault();
      const p0 = this.local(e);
      const t = { id: this.newNoteId(), kind: 'rect', x: snap(p0.x), y: snap(p0.y), w: 0, h: 0, text: '' };
      const ghost = document.createElement('div');
      ghost.className = 'snote srect drawing';
      this.layer.appendChild(ghost);
      const mv = (ev) => {
        const p = this.local(ev);
        t.x = snap(Math.min(p0.x, p.x)); t.y = snap(Math.min(p0.y, p.y));
        t.w = snap(Math.abs(p.x - p0.x)); t.h = snap(Math.abs(p.y - p0.y));
        Object.assign(ghost.style, { left: t.x + 'px', top: t.y + 'px', width: t.w + 'px', height: t.h + 'px' });
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        ghost.remove();
        if (t.w < 30 || t.h < 30) { t.x = snap(p0.x - 120); t.y = snap(p0.y - 80); t.w = 240; t.h = 160; }
        this.stickies.push(t);
        this.render();
        this.setTool('select');
        this.selectNote(t.id);
        SD.sfx('drop');
        this.changed();
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    }
    beginResize(e, id) {
      e.preventDefault();
      const t = this.stickies.find((x) => x.id === id);
      if (!t) return;
      this.selectNote(id);
      const el = this.layer.querySelector('[data-nid="' + id + '"]');
      const p0 = this.local(e), w0 = t.w, h0 = t.h;
      let moved = false;
      const mv = (ev) => {
        const p = this.local(ev);
        t.w = Math.max(60, snap(w0 + p.x - p0.x));
        t.h = Math.max(40, snap(h0 + p.y - p0.y));
        moved = true;
        el.style.width = t.w + 'px';
        el.style.height = t.h + 'px';
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        if (moved) this.changed();
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    }
    /** Rubber-band selection: drag on empty canvas draws a box and selects everything it touches (Shift adds). */
    beginMarquee(e) {
      e.preventDefault();
      const r = this.el.getBoundingClientRect();
      const sx = e.clientX - r.left, sy = e.clientY - r.top;
      const add = e.shiftKey;
      const baseN = add ? [...this.selN] : [], baseS = add ? [...this.selS] : [];
      let box = null, moved = false;
      const mv = (ev) => {
        const cx = ev.clientX - r.left, cy = ev.clientY - r.top;
        if (!moved && Math.hypot(cx - sx, cy - sy) < 4) return;
        moved = true;
        if (!box) { box = document.createElement('div'); box.className = 'marquee'; this.el.appendChild(box); }
        const x0 = Math.min(sx, cx), y0 = Math.min(sy, cy), w = Math.abs(cx - sx), h = Math.abs(cy - sy);
        Object.assign(box.style, { left: x0 + 'px', top: y0 + 'px', width: w + 'px', height: h + 'px' });
        // to world coords
        const wx0 = (x0 - this.pan.x) / this.z, wy0 = (y0 - this.pan.y) / this.z, wx1 = wx0 + w / this.z, wy1 = wy0 + h / this.z;
        const hit = (x, y, ww, hh) => x < wx1 && x + ww > wx0 && y < wy1 && y + hh > wy0;
        const ns = this.nodes.filter((n) => hit(n.x, n.y, this.NW, this.NH)).map((n) => n.id);
        const ss = this.stickies.filter((t) => {
          if (t.kind === 'rect') return t.x >= wx0 && t.y >= wy0 && t.x + t.w <= wx1 && t.y + t.h <= wy1; // frames: only when fully inside
          const el = this.layer.querySelector('[data-nid="' + t.id + '"]');
          return hit(t.x, t.y, el ? el.offsetWidth : 120, el ? el.offsetHeight : 36);
        }).map((t) => t.id);
        this.selN = new Set(baseN.concat(ns));
        this.selS = new Set(baseS.concat(ss));
        this.syncSelRefs();
        this.paintSel();
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        if (box) box.remove();
        if (!moved) { if (!add) this.setSelection([], []); return; }
        this.onSelect(this.selected ? this.nodeById(this.selected) : null);
        if (this.selCount() > 1) SD.sfx('pick');
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    }
    /** Drag a node (nid) or sticky (sid); everything selected moves together. Shift+click toggles it in the selection. */
    beginMove(e, nid, sid) {
      const inSel = nid ? this.selN.has(nid) : this.selS.has(sid);
      if (e.shiftKey) {
        const N = new Set(this.selN), S = new Set(this.selS);
        const set = nid ? N : S, id = nid || sid;
        if (set.has(id)) set.delete(id); else set.add(id);
        this.setSelection([...N], [...S]);
        if (!(nid ? this.selN.has(nid) : this.selS.has(sid))) return;
      } else if (!inSel) {
        if (nid) this.select(nid); else this.selectNote(sid);
      }
      if (nid) SD.sfx('pick');
      const items = this.nodes.filter((n) => this.selN.has(n.id)).map((o) => ({ o, x: o.x, y: o.y, el: this.layer.querySelector('[data-id="' + o.id + '"]') }))
        .concat(this.stickies.filter((t) => this.selS.has(t.id)).map((o) => ({ o, x: o.x, y: o.y, el: this.layer.querySelector('[data-nid="' + o.id + '"]') })));
      const hasNodes = items.some((i) => i.o.type);
      const p0 = this.local(e);
      let moved = false, ldx = 0, ldy = 0;
      const mv = (ev) => {
        const p = this.local(ev);
        const dx = snap(p.x - p0.x), dy = snap(p.y - p0.y);
        if (dx === ldx && dy === ldy) return;
        ldx = dx; ldy = dy; moved = true;
        items.forEach((i) => { i.o.x = i.x + dx; i.o.y = i.y + dy; if (i.el) { i.el.style.left = i.o.x + 'px'; i.el.style.top = i.o.y + 'px'; } });
        if (hasNodes) this.renderEdges();
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        if (moved) { if (hasNodes) SD.sfx('drop'); this.changed(); }
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    }
    local(e) {
      const r = this.el.getBoundingClientRect();
      return { x: (e.clientX - r.left - this.pan.x) / this.z, y: (e.clientY - r.top - this.pan.y) / this.z };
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
      // card mode: ride the drawn route (port to arrow tip) instead of a straight line between centers
      const pts = this.cards && this.routes[id + '>' + a.to];
      let path = null, dist = Math.hypot(cb.x - c.x, cb.y - c.y);
      if (pts) {
        const segs = [];
        let len = 0;
        for (let k = 1; k < pts.length; k++) { const l = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); segs.push(l); len += l; }
        path = { pts, segs, len: len || 1 };
        dist = len;
      }
      this.dots.push({
        type: d.type, async: d.async, from: c, to: cb, toId: a.to, parentId: id, t: 0, path,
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
      ctx.setTransform(dpr * this.z, 0, 0, dpr * this.z, this.pan.x * dpr, this.pan.y * dpr);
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
      else if (d.path) {
        let rest = d.t * d.path.len, k = 0;
        while (k < d.path.segs.length - 1 && rest > d.path.segs[k]) { rest -= d.path.segs[k]; k++; }
        const a = d.path.pts[k], b = d.path.pts[k + 1], f = d.path.segs[k] ? Math.min(1, rest / d.path.segs[k]) : 1;
        x = a[0] + (b[0] - a[0]) * f; y = a[1] + (b[1] - a[1]) * f;
      } else { x = d.from.x + (d.to.x - d.from.x) * d.t; y = d.from.y + (d.to.y - d.from.y) * d.t; }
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
        ghost.className = 'ghost node cat-' + c.cat + (board.cards ? ' card' : '');
        ghost.style.position = 'fixed';
        ghost.innerHTML = board.cards
          ? '<span class="tile">' + SD.icon(c.icon, 20) + '</span><span class="txt"><span class="nl">' + c.label + '</span></span>'
          : SD.icon(c.icon, 22) + '<span class="nl">' + c.label + '</span>';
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
      // ...but never drop through a floating panel that covers the board (toolbox, zoom, playground panels)
      const t = document.elementFromPoint(ev.clientX, ev.clientY);
      if (t && t.closest('.tbox, .zbox, .kbd-panel, .fl')) return;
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
