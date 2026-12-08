/* App shell: progress, router, header, home, toasts, confetti. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.views = SD.views || {};
  const $ = (s, r) => (r || document).querySelector(s);
  /* Test mode: everything is open and nothing is recorded in progress/XP/stars. (?dev forces it on.) */
  const MODE_KEY = 'sd:mode';
  const urlDev = /[?&]dev\b/.test(location.search);
  let storedTest = false;
  try { storedTest = localStorage.getItem(MODE_KEY) === 'test'; } catch (e) {}
  SD.dev = urlDev || storedTest;
  SD.setTestMode = function (on) {
    SD.dev = urlDev || !!on;
    try { localStorage.setItem(MODE_KEY, on ? 'test' : 'normal'); } catch (e) {}
  };

  /* ---------- learner profile (set by the first-run wizard) ---------- */
  SD.PROFILES = {
    student: { title: 'لسه ببدأ', icon: 'book', note: 'هتمشي بالترتيب من الأساسيات للآخر.', desc: 'طالب أو لسه ببدأ في الباك إند. ابدأ من الأساسيات وكمل خطوة خطوة.' },
    dev: { title: 'باك إند وعايز أتعلم System Design', icon: 'hammer', note: 'الأساسيات اختيارية، وبتبدأ من رحلة الموقع (MVP لـ Scale).', desc: 'شغال باك إند وعارف الأساسيات. اتخطى الشرح البديهي وابدأ من رحلة الموقع.' },
    free: { title: 'عايز أراجع حتت بعينها', icon: 'spark', note: 'كل الدروس والمستويات مفتوحة، اختار اللي يهمك.', desc: 'عايز تراجع MVP أو الـ Load Balancer أو الـ Cache أو الـ CDN. كل حاجة مفتوحة تروحلها مباشرة.' },
  };
  SD.profile = { level: 'student', chosen: false };
  try { Object.assign(SD.profile, JSON.parse(localStorage.getItem('sd:profile')) || {}); } catch (e) {}
  if (!SD.PROFILES[SD.profile.level]) SD.profile.level = 'student';
  const lvl = () => SD.profile.level;

  /* ---------- progress ---------- */
  const KEY = 'sd:progress';
  SD.progress = { done: {}, stars: {}, xp: 0 };
  try { Object.assign(SD.progress, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  SD.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(SD.progress)); } catch (e) {}
    header();
  };
  SD.lessonOpen = (i) => {
    if (SD.dev || lvl() === 'free') return true;
    if (lvl() === 'dev') { // the basics never block anything; the journey starts right away
      if (SD.LESSONS[i].group === 'basics') return true;
      let j = i - 1;
      while (j >= 0 && SD.LESSONS[j].group === 'basics') j--;
      return j < 0 || !!SD.progress.done[SD.LESSONS[j].id];
    }
    return i === 0 || !!SD.progress.done[SD.LESSONS[i - 1].id];
  };
  SD.levelOpen = (i) => SD.dev || lvl() === 'free' || i === 0 || (SD.progress.stars[SD.LEVELS[i - 1].id] || 0) >= 1;
  SD.doneCount = () => SD.LESSONS.filter((l) => SD.progress.done[l.id]).length;
  SD.totalStars = () => SD.LEVELS.reduce((s, l) => s + (SD.progress.stars[l.id] || 0), 0);
  // (replica used to unlock from the old Replication lesson: keep honoring that progress)
  SD.compUnlocked = (t) => !SD.COMP[t].unlock || !!SD.progress.done[SD.COMP[t].unlock] || SD.dev || lvl() === 'free' || (t === 'replica' && !!SD.progress.done.redundancy);
  SD.nextLesson = () => SD.LESSONS.find((l, i) => !SD.progress.done[l.id] && SD.lessonOpen(i) && !(lvl() !== 'student' && l.group === 'basics'));
  SD.completeLesson = function (id, correct, total) {
    const first = !SD.progress.done[id];
    if (SD.dev) return { first, xp: 0 }; // test mode: don't record
    const xp = first ? 50 + correct * 10 : 0;
    SD.progress.done[id] = true;
    SD.progress.xp += xp;
    SD.save();
    return { first, xp };
  };
  SD.saveLevel = function (id, stars) {
    if (SD.dev) return 0; // test mode: don't record
    const prev = SD.progress.stars[id] || 0;
    let gain = 0;
    if (stars > prev) { gain = (stars - prev) * 100; SD.progress.stars[id] = stars; SD.progress.xp += gain; }
    SD.save();
    return gain;
  };

  /* ---------- helpers ---------- */
  SD.toast = function (text, kind) {
    const wrap = $('.toast-wrap');
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = text;
    wrap.appendChild(t);
    setTimeout(() => t.remove(), 2800);
  };
  SD.confetti = function () {
    const cols = ['hsl(var(--primary))', 'hsl(var(--accent))', 'hsl(var(--success))', 'hsl(var(--destructive))'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = cols[i % cols.length];
      c.style.animationDuration = 1.8 + Math.random() * 1.8 + 's';
      c.style.animationDelay = Math.random() * 0.4 + 's';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 4200);
    }
  };
  SD.go = (p) => { location.hash = '#/' + p; };

  /* ---------- versions (v1 = frozen original in /v1, v2 = current root) ---------- */
  SD.version = (document.querySelector('meta[name="sd-version"]') || {}).content || 'v1';
  SD.VERSIONS = [
    { id: 'v1', label: 'Version 1 (الأصلية)', href: SD.version === 'v1' ? 'index.html' : 'v1/index.html' },
    { id: 'v2', label: 'Version 2', href: SD.version === 'v2' ? 'index.html' : '../index.html' },
    { id: 'v3', label: 'Version 3 (ساعة الذروة)', href: '../v3/index.html' },
  ];

  /* ---------- header ---------- */
  let route = { name: 'home' };
  function header() {
    const el = $('#topbar');
    if (!el) return;
    const on = (n) => (route.name === n ? 'on' : '');
    el.innerHTML =
      '<div class="topbar-in"><button class="brand" data-go="home"><span class="logo">' + SD.icon('lb', 20) + '</span><span class="latin">System Design</span><span class="badge yellow">Game</span></button>' +
      '<nav class="nav"><button class="' + on('home') + '" data-go="home">' + SD.icon('home', 16) + 'الرئيسية</button>' +
      '<button class="' + on('learn') + '" data-go="learn">' + SD.icon('book', 16) + 'تعلّم</button>' +
      '<button class="' + on('build') + '" data-go="build">' + SD.icon('hammer', 16) + 'ابني</button>' +
      '<button class="' + on('playground') + '" data-go="playground">' + SD.icon('spark', 16) + 'Playground</button></nav>' +
      '<div class="top-right"><div class="adm"><button class="top-select' + (SD.dev ? ' test' : '') + '" id="adm" aria-haspopup="true" title="الإعدادات: الوضع والنسخة والأدمن"><span class="latin">' + SD.version.toUpperCase() + '</span> · ' + (SD.dev ? 'Test' : 'Normal') + ' ▾</button><div class="adm-menu" id="admMenu" hidden>' +
      '<div class="adm-sec">الوضع</div>' +
      '<button data-a="mode:normal" class="' + (SD.dev ? '' : 'cur') + '">' + SD.icon('check', 16) + 'Normal</button>' +
      '<button data-a="mode:test" class="' + (SD.dev ? 'cur' : '') + '" title="كل حاجة مفتوحة ومفيش progress بيتسجل">' + SD.icon('check', 16) + 'Test Mode (كل حاجة مفتوحة)</button>' +
      '<div class="adm-sec">النسخة</div>' +
      SD.VERSIONS.map((v) => '<button data-a="ver:' + v.id + '" class="' + (v.id === SD.version ? 'cur' : '') + '">' + SD.icon('check', 16) + v.label + '</button>').join('') +
      '<div class="adm-sec">Admin</div>' +
      '<button data-a="story" title="كوميك «زحمة يا عم حسين!» (v3/comic)">' + SD.icon('book', 16) + 'Story intro POC</button>' +
      '<button data-a="wizard">' + SD.icon('help', 16) + 'اعرض الـ Wizard (اختيار المستوى)</button>' +
      '<button data-a="tour">' + SD.icon('flag', 16) + 'اعرض جولة Build تاني</button>' +
      '<button data-a="progress">' + SD.icon('trophy', 16) + 'امسح التقدم بس (XP والنجوم والدروس)</button>' +
      '<button data-a="all" class="danger">' + SD.icon('reset', 16) + 'امسح كل حاجة وابدأ من الأول</button></div></div>' +
      '<span class="stat" title="XP">' + SD.icon('bolt', 16) + '<span class="latin">' + SD.progress.xp + ' XP</span></span>' +
      '<span class="stat" title="النجوم">' + SD.icon('star', 16) + '<span class="latin">' + SD.totalStars() + '/' + SD.LEVELS.length * 3 + '</span></span>' +
      '<button class="top-btn" id="snd" aria-label="الصوت">' + SD.icon(SD.isMuted() ? 'mute' : 'vol', 18) + '</button>' +
      '<button class="top-btn" id="thm" aria-label="الثيم">' + SD.icon(document.documentElement.classList.contains('dark') ? 'sun' : 'moon', 18) + '</button></div></div>';
    el.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { SD.sfx('click'); SD.go(b.dataset.go); }));
    const menu = $('#admMenu');
    $('#adm').onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; };
    const closeMenu = (e) => { if (!e.target.closest || !e.target.closest('.adm')) menu.hidden = true; };
    document.removeEventListener('pointerdown', SD._admClose);
    SD._admClose = closeMenu;
    document.addEventListener('pointerdown', closeMenu);
    const wipe = (all) => {
      try {
        Object.keys(localStorage).filter((k) => k.indexOf('sd:') === 0 && k !== 'sd:theme' && k !== 'sd:mode' && (all || k === 'sd:progress')).forEach((k) => localStorage.removeItem(k));
      } catch (e) {}
      location.hash = '#/home';
      location.reload();
    };
    menu.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      menu.hidden = true;
      const a = b.dataset.a;
      if (a.indexOf('mode:') === 0) {
        SD.setTestMode(a === 'mode:test');
        SD.sfx('click');
        SD.toast(SD.dev ? 'Test Mode: كل حاجة مفتوحة، ومفيش progress بيتسجل.' : 'رجعت للوضع العادي.');
        render(); // re-render so locks update
      } else if (a.indexOf('ver:') === 0) {
        const v = SD.VERSIONS.find((x) => 'ver:' + x.id === a);
        if (v && v.id !== SD.version) location.href = v.href + location.search;
      } else if (a === 'story') {
        // the comic intro lives in v3/comic; its skip / last buttons bring you back here
        location.href = '../v3/comic/index.html?back=' + encodeURIComponent(location.pathname + location.hash);
      } else if (a === 'wizard') SD.wizard(true);
      else if (a === 'tour') { try { localStorage.removeItem('sd:tour:v1'); } catch (e) {} SD.go(SD.LEVELS.length ? 'build/' + SD.LEVELS[0].id : 'build'); if (location.hash === '#/build/' + SD.LEVELS[0].id) render(); }
      else if (a === 'progress') { if (window.confirm('هيتمسح الـ XP والنجوم والدروس المخلصة. التصميمات المحفوظة هتفضل. تكمل؟')) wipe(false); }
      else if (a === 'all') { if (window.confirm('هيتمسح كل التقدم والتصميمات والإعدادات، وتبدأ من الأول (مع الـ wizard والجولة). تكمل؟')) wipe(true); }
    }));
    $('#snd').onclick = () => { SD.setMuted(!SD.isMuted()); header(); };
    $('#thm').onclick = () => {
      const d = document.documentElement.classList.toggle('dark');
      try { localStorage.setItem('sd:theme', d ? 'dark' : 'light'); } catch (e) {}
      SD.sfx('click');
      header();
    };
  }

  /* ---------- home ---------- */
  SD.views.home = {
    render(root) {
      const ld = SD.doneCount(), lt = SD.LESSONS.length, st = SD.totalStars(), sm = SD.LEVELS.length * 3;
      root.innerHTML =
        '<div class="view"><div class="hero"><div><h1>اتعلّم <mark>System Design</mark><br>وإنت بتلعب</h1>' +
        '<p class="muted" style="font-size:1.1rem;max-width:34rem">ابني تصميم بالـ drag & drop، شوف الـ traffic بيمشي فيه، وجرّب إيه اللي يقع لما حاجة تضرب. مفيش تصميم مثالي: كل قرار فيه تمن.</p>' +
        '<button class="yt-btn primary lg" id="go-start">' + SD.icon('play', 20) + (ld ? 'كمل اللعب' : 'ابدأ') + '</button></div>' +
        '<div class="figure">' + SD.robot('happy', 150) + '</div></div>' +
        '<div class="tracks"><div class="yt-card yt-card-strong track learn" data-go="learn"><div class="big-ic">' + SD.icon('book', 34) + '</div><h2>تعلّم</h2>' +
        '<p style="margin:0">تبدأ بالأساسيات (DNS، الشبكات، Containers)، وبعدين تبني الموقع خطوة خطوة: MVP، Load Balancer، Cache، CDN، وتتعلم تحمي نقط الضعف. كل درس فيه تطبيق بإيدك.</p>' +
        '<div class="meta"><span>' + ld + ' من ' + lt + ' درس</span><span class="latin">' + Math.round((100 * ld) / lt) + '%</span></div><div class="progress"><i style="width:' + (100 * ld) / lt + '%"></i></div>' +
        '<button class="yt-btn accent" style="align-self:flex-start">' + SD.icon('book', 16) + 'افتح المسار</button></div>' +
        '<div class="yt-card yt-card-strong track build" data-go="build"><div class="big-ic">' + SD.icon('hammer', 34) + '</div><h2>ابني</h2>' +
        '<p style="margin:0">سيناريوهات حقيقية بميزانية وأهداف. ابني التصميم، شغّله تحت ضغط، وشوف الـ Chaos Monkey بيعمل ايه.</p>' +
        '<div class="meta"><span>' + st + ' من ' + sm + ' نجمة</span><span class="latin">' + Math.round((100 * st) / sm) + '%</span></div><div class="progress yellow"><i style="width:' + (100 * st) / sm + '%"></i></div>' +
        '<button class="yt-btn primary" style="align-self:flex-start">' + SD.icon('hammer', 16) + 'ابدأ البناء</button></div></div>' +
        '<div class="yt-card rules"><div class="rule"><b>' + SD.icon('skull', 18) + 'SPOF</b><p>اللعبة بتعد نقاط الضعف في تصميمك لوحدها.</p></div>' +
        '<div class="rule"><b>' + SD.icon('warn', 18) + 'Anti-patterns</b><p>Load Balancer قدام سيرفر واحد؟ هتتنبه.</p></div>' +
        '<div class="rule"><b>' + SD.icon('flag', 18) + 'Over-engineering</b><p>التعقيد الزيادة بيخسّرك نقط في المشاريع البسيطة.</p></div>' +
        '<div class="rule"><b>' + SD.icon('bolt', 18) + 'Chaos</b><p>في الآخر حاجة بتقع. تصميمك هيعدّي؟</p></div></div></div>';
      root.querySelectorAll('[data-go]').forEach((el) => (el.onclick = () => { SD.sfx('click'); SD.go(el.dataset.go); }));
      $('#go-start').onclick = () => {
        SD.sfx('click');
        const nl = SD.nextLesson();
        SD.go(nl ? 'lesson/' + nl.id : 'build');
      };
    },
    destroy() {},
  };

  /* ---------- first-run wizard: who are you? ---------- */
  SD.wizard = function (closable) {
    document.querySelectorAll('.overlay.wiz').forEach((o) => o.remove());
    const ov = document.createElement('div');
    ov.className = 'overlay wiz';
    ov.innerHTML = '<div class="modal"><div style="text-align:center">' + SD.robot('happy', 84) + '</div>' +
      '<h2 style="justify-content:center">أهلاً! إنت فين دلوقتي؟</h2>' +
      '<p class="muted" style="text-align:center;font-weight:700;margin:.2rem 0 1rem">هظبطلك المسار علشان ما تضيعش وقتك في حاجة عارفها. تقدر تغيّره في أي وقت.</p>' +
      Object.keys(SD.PROFILES).map((k, i) => {
        const p = SD.PROFILES[k];
        return '<button class="q-opt wiz-opt' + (closable && k === SD.profile.level ? ' right' : '') + '" data-k="' + k + '"><span class="badge latin">' + (i + 1) + '</span><span><b>' + p.title + '</b><br><small>' + p.desc + '</small></span></button>';
      }).join('') +
      (closable ? '<div class="modal-actions"><button class="yt-btn" id="wx">إلغاء</button></div>' : '') + '</div>';
    document.body.appendChild(ov);
    SD.sfx('unlock');
    ov.querySelectorAll('.wiz-opt').forEach((b) => (b.onclick = () => {
      SD.profile = { level: b.dataset.k, chosen: true };
      try { localStorage.setItem('sd:profile', JSON.stringify(SD.profile)); } catch (e) {}
      ov.remove();
      SD.sfx('goal');
      SD.toast('تمام. مسارك: ' + SD.PROFILES[SD.profile.level].title, 'good');
      if (location.hash.indexOf('#/learn') === 0 || closable) render(); else SD.go('learn');
    }));
    if (closable) {
      $('#wx', ov).onclick = () => ov.remove();
      ov.addEventListener('pointerdown', (e) => { if (e.target === ov) ov.remove(); });
    }
  };

  /* ---------- router ---------- */
  let current = null;
  function parse() {
    const p = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
    if (p[0] === 'playground') return { name: 'playground', view: 'playground' };
    if (p[0] === 'learn') return { name: 'learn', view: 'learn' };
    if (p[0] === 'lesson') return { name: 'learn', view: 'lesson', arg: p[1] };
    if (p[0] === 'build' && p[1]) return { name: 'build', view: 'workspace', arg: p[1] };
    if (p[0] === 'build') return { name: 'build', view: 'levels' };
    return { name: 'home', view: 'home' };
  }
  function render() {
    if (current && current.destroy) current.destroy();
    document.querySelectorAll('.overlay, .ghost').forEach((o) => o.remove());
    route = parse();
    header();
    const root = $('#app');
    const v = SD.views[route.view];
    current = v;
    root.innerHTML = '';
    v.render(root, route.arg);
    window.scrollTo(0, 0);
  }

  function init() {
    try { if (localStorage.getItem('sd:theme') === 'dark') document.documentElement.classList.add('dark'); } catch (e) {}
    window.addEventListener('hashchange', render);
    render();
    if (!SD.profile.chosen) SD.wizard(false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
