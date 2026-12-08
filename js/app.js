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
  const VIEW_KEY = 'sd:view';
  SD.view = 'learner';
  try { SD.view = localStorage.getItem(VIEW_KEY) === 'admin' ? 'admin' : 'learner'; } catch (e) {}
  SD.isAdmin = () => SD.view === 'admin';
  SD.dev = urlDev || (storedTest && SD.view === 'admin');
  SD.setTestMode = function (on) {
    storedTest = !!on;
    SD.dev = urlDev || (storedTest && SD.view === 'admin');
    try { localStorage.setItem(MODE_KEY, on ? 'test' : 'normal'); } catch (e) {}
  };
  SD.setView = function (v) {
    SD.view = v === 'admin' ? 'admin' : 'learner';
    SD.dev = urlDev || (storedTest && SD.view === 'admin');
    try { localStorage.setItem(VIEW_KEY, SD.view); } catch (e) {}
    SD.toast(SD.view === 'admin' ? 'عرض الأدمن: أدوات التحكم ظاهرة.' : 'عرض المتعلّم: ده اللي المستخدم بيشوفه.');
    render();
  };
  /* the learner's name: only its first letter shows in the header avatar */
  const NAME_KEY = 'sd2:name';
  SD.userName = () => { try { return localStorage.getItem(NAME_KEY) || 'Yasser'; } catch (e) { return 'Yasser'; } };
  SD.setUserName = (n) => { try { localStorage.setItem(NAME_KEY, String(n || '').trim().slice(0, 24) || 'Yasser'); } catch (e) {} };

  /* ---------- learner profile (set by the first-run wizard) ---------- */
  SD.PROFILES = {
    student: { title: 'لسه ببدأ', icon: 'book', note: 'مسار واحد مرتب من الأساسيات لـ MVP لـ Scale، خطوة خطوة.', desc: 'طالب أو لسه ببدأ في الباك إند. هنمشيك في مسار واحد مرتب من الأساسيات لحد Scale.' },
    dev: { title: 'باك إند وعايز أتعلم System Design', icon: 'hammer', note: 'مسارات حسب نوع الحل (داتابيز، سيرفر، حافة وشبكة، Async)، وكلها مفتوحة.', desc: 'شغال باك إند وعارف الأساسيات. اختار المسار اللي محتاجه: حلول الداتابيز أو السيرفر أو الحافة أو الـ Async.' },
    free: { title: 'عايز أراجع حتت بعينها', icon: 'spark', note: 'كل الدروس والمستويات مفتوحة، اختار اللي يهمك.', desc: 'عايز تراجع MVP أو الـ Load Balancer أو الـ Cache أو الـ CDN. كل حاجة مفتوحة تروحلها مباشرة.' },
  };
  SD.profile = { level: 'student', chosen: false };
  try { Object.assign(SD.profile, JSON.parse(localStorage.getItem('sd2:profile')) || {}); } catch (e) {}
  if (!SD.PROFILES[SD.profile.level]) SD.profile.level = 'student';
  const lvl = () => SD.profile.level;

  /* ---------- progress ---------- */
  const KEY = 'sd2:progress';
  // seenUnlock: UI pieces/components the learner has already seen (drives the NEW badges); fails/skipped: mission attempts (progressive.js)
  SD.progress = { done: {}, stars: {}, xp: 0, seenUnlock: {}, fails: {}, skipped: {}, duels: {} };
  try { Object.assign(SD.progress, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  ['seenUnlock', 'fails', 'skipped', 'duels'].forEach((k) => { if (!SD.progress[k] || typeof SD.progress[k] !== 'object') SD.progress[k] = {}; });
  SD.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(SD.progress)); } catch (e) {}
    header();
  };
  SD.lessonOpen = (i) => {
    // dev / free / Test Mode: every lesson is open (the learner picks the track). Only the student path is sequential.
    if (SD.openAll()) return true;
    // student: the next lesson needs the previous lesson done AND its Build mission passed (or skipped after failed runs)
    if (i === 0) return true;
    const prev = SD.LESSONS[i - 1];
    return !!SD.progress.done[prev.id] && SD.missionDone(prev.id);
  };
  SD.levelOpen = (i) => SD.openAll() || i === 0 || (SD.progress.stars[SD.LEVELS[i - 1].id] || 0) >= 1 || !!SD.progress.skipped[SD.LEVELS[i - 1].id];
  SD.doneCount = () => SD.LESSONS.filter((l) => SD.progress.done[l.id]).length;
  SD.totalStars = () => SD.LEVELS.reduce((s, l) => s + (SD.progress.stars[l.id] || 0), 0);
  // (replica used to unlock from the old Replication lesson: keep honoring that progress)
  SD.compUnlocked = (t) => !SD.COMP[t].unlock || !!SD.progress.done[SD.COMP[t].unlock] || SD.openAll() || (t === 'replica' && !!SD.progress.done.redundancy);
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
  SD.solveDuel = function (id) { // a decision duel solved: +20 XP the first time (not recorded in Test Mode)
    const first = !SD.progress.duels[id];
    if (SD.dev) return { first, xp: 0 };
    if (first) { SD.progress.duels[id] = true; SD.progress.xp += 20; SD.save(); }
    return { first, xp: first ? 20 : 0 };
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

  /* ---------- versions (v1 = frozen original in /v1, v2 = current root, v3 = /v3: same code, «ساعة الذروة» screens) ----------
     v3/index.html sets <base href="../">, so every path here is relative to the root for both v2 and v3. */
  SD.version = (document.querySelector('meta[name="sd-version"]') || {}).content || 'v1';
  SD.VERSIONS = [
    { id: 'v1', label: 'Version 1 (الأصلية)', href: 'v1/index.html' },
    { id: 'v2', label: 'Version 2', href: 'index.html' },
    { id: 'v3', label: 'Version 3 (ساعة الذروة)', href: 'v3/index.html' },
  ];
  SD.v3 = SD.v3 || {};

  /* ---------- header ---------- */
  let route = { name: 'home' };

  /* v3 «ساعة الذروة»: the header is the top strip of the dispatch board.
   *   brand  = a station roundel + the world's name
   *   nav    = each way to play has its own metro line color
   *   now    = the station you are on and the users you are heading to (click = home)
   *   meter  = XP and stars in one mono readout
   *   line   = under the strip, the whole route 1 → 1M fills in as stations are done */
  /* the mark: a clock face (rush hour) whose hand is a metro line climbing from 1 user to 1M */
  const V3_MARK = '<svg class="v3-mark" viewBox="0 0 40 40" aria-hidden="true">' +
    '<g stroke="#141226" stroke-width="2.4" stroke-linecap="round"><path d="M20 4.5v3.2M35.5 20h-3.2M20 35.5v-3.2M4.5 20h3.2"/></g>' +
    '<path d="M10 28.5 L17 21.5 L22 24 L30 12" fill="none" stroke="#141226" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M10 28.5 L17 21.5 L22 24 L30 12" fill="none" stroke="#e8553a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<g fill="#fffdf6" stroke="#141226" stroke-width="2"><circle cx="10" cy="28.5" r="2.6"/><circle cx="17" cy="21.5" r="2.6"/><circle cx="22" cy="24" r="2.6"/></g>' +
    '<circle cx="30" cy="12" r="4" fill="#2bd47d" stroke="#141226" stroke-width="2.2"/></svg>';

  function v3Head(on) {
    const W = SD.WORLD, cur = W.current(), reached = W.usersReached();
    const nav = (id, ic, label, c) => '<button class="' + on(id) + '" data-go="' + id + '" style="--c:var(--v3-' + c + ')"><i class="ln"></i>' + SD.icon(ic, 16) + label + '</button>';
    return '<div class="topbar-in">' +
      '<button class="brand v3-brand" data-go="home" aria-label="ساعة الذروة: الرئيسية"><span class="v3-roundel">' + V3_MARK + '</span>' +
        '<span class="v3-bt"><b>ساعة الذروة</b><small>SYSTEM DESIGN</small></span></button>' +
      '<nav class="nav v3-nav">' + nav('home', 'home', 'الرئيسية', 'brand') + nav('learn', 'book', 'تعلّم', 'client') + nav('build', 'hammer', 'ابني', 'server') + nav('playground', 'spark', 'Playground', 'cache') + '</nav>' +
      '<div class="top-right">' +
      '<button class="v3-now" data-go="home" title="المحطة اللي إنت عندها"><i class="v3-led"></i><span class="code">' + cur.code + '</span><span class="ev">' + cur.ev + '</span>' +
        (cur.finale ? '' : '<span class="u" title="مستخدمين وصلتلهم / المحطة الجاية">' + W.fmt(reached) + '<i>→</i>' + W.fmt(cur.users) + '</span>') + '</button>' +
      '<span class="v3-meter"><span title="XP">' + SD.icon('bolt', 14) + '<b>' + SD.progress.xp + '</b><small>XP</small></span>' +
        '<span title="النجوم">' + SD.icon('star', 14) + '<b>' + SD.totalStars() + '</b><small>/' + SD.LEVELS.length * 3 + '</small></span></span>';
  }
  function v3Line() {
    const W = SD.WORLD, sts = W.stations, n = sts.length;
    const done = sts.filter((s) => W.state(s) === 'done').length;
    return '<div class="v3-line" aria-hidden="true"><span class="fill" style="width:' + (Math.min(done, n - 1) / (n - 1) * 100) + '%"></span>' +
      sts.map((s, i) => '<i class="' + W.state(s) + '" style="right:' + (i / (n - 1) * 100) + '%" title="' + s.code + ' · ' + s.ev + '"></i>').join('') + '</div>';
  }

  function header() {
    const el = $('#topbar');
    if (!el) return;
    const on = (n) => (route.name === n ? 'on' : '');
    const admin = SD.isAdmin(), dark = document.documentElement.classList.contains('dark'), name = SD.userName();
    const ck = (cur) => '<i class="ck' + (cur ? ' on' : '') + '">✓</i>';
    const v3 = SD.version === 'v3' && SD.WORLD;
    el.classList.toggle('v3-top', !!v3);
    el.innerHTML =
      (v3 ? v3Head(on) :
      '<div class="topbar-in"><button class="brand" data-go="home"><span class="logo logo-companion">' + SD.companionFace(40) + '</span><span class="latin">System Design</span><span class="badge yellow">Game</span></button>' +
      '<nav class="nav"><button class="' + on('home') + '" data-go="home">' + SD.icon('home', 16) + 'الرئيسية</button>' +
      '<button class="' + on('learn') + '" data-go="learn">' + SD.icon('book', 16) + 'تعلّم</button>' +
      '<button class="' + on('build') + '" data-go="build">' + SD.icon('hammer', 16) + 'ابني</button>' +
      '<button class="' + on('playground') + '" data-go="playground">' + SD.icon('spark', 16) + 'Playground</button></nav>' +
      '<div class="top-right">' +
      '<span class="stat" title="XP">' + SD.icon('bolt', 16) + '<span class="latin">' + SD.progress.xp + ' XP</span></span>' +
      '<span class="stat" title="النجوم">' + SD.icon('star', 16) + '<span class="latin">' + SD.totalStars() + '/' + SD.LEVELS.length * 3 + '</span></span>') +
      /* admin tools: only in the admin view */
      (admin ? '<div class="adm"><button class="top-select' + (SD.dev ? ' test' : '') + '" id="adm" aria-haspopup="true" title="أدوات الأدمن">' + '<span class="latin">' + SD.version.toUpperCase() + '</span> · ' + (SD.dev ? 'Test · ' : '') + 'Admin ▾</button><div class="adm-menu" id="admMenu" hidden>' +
        '<button data-a="reguide">' + SD.icon('help', 16) + 'أعد التوجيه (الصفحة الحالية)</button>' +
        '<div class="adm-sec">الوضع</div>' +
        '<button data-a="mode:normal" class="' + (SD.dev ? '' : 'cur') + '">' + SD.icon('check', 16) + 'Normal</button>' +
        '<button data-a="mode:test" class="' + (SD.dev ? 'cur' : '') + '" title="كل حاجة مفتوحة ومفيش progress بيتسجل">' + SD.icon('check', 16) + 'Test Mode (كل حاجة مفتوحة)</button>' +
        '<div class="adm-sec">النسخة</div>' +
        SD.VERSIONS.map((v) => '<button data-a="ver:' + v.id + '" class="' + (v.id === SD.version ? 'cur' : '') + '">' + SD.icon('check', 16) + v.label + '</button>').join('') +
        '<div class="adm-sec">Admin</div>' +
        '<button data-a="story" title="كوميك «زحمة يا عم حسين!» (v3/comic)">' + SD.icon('book', 16) + 'Story intro POC</button>' +
        '<button data-a="wizard">' + SD.icon('help', 16) + 'اعرض الـ Wizard (اختيار المستوى)</button>' +
        '<button data-a="tour">' + SD.icon('flag', 16) + 'اعرض جولة Build تاني</button>' +
        '<button data-a="reset-l1">' + SD.icon('reset', 16) + 'ابدأ الدرس 1 (الصورة الكبيرة) من الأول</button>' +
        '<button data-a="reset-unlocks">' + SD.icon('bulb', 16) + 'رجّع شارات NEW والجولات</button>' +
        '<button data-a="progress">' + SD.icon('trophy', 16) + 'امسح التقدم بس (XP والنجوم والدروس)</button>' +
        '<button data-a="all" class="danger">' + SD.icon('reset', 16) + 'امسح كل حاجة وابدأ من الأول</button></div></div>' : '') +
      /* admin / learner view switch */
      '<div class="vw-seg" role="group" aria-label="العرض"><button data-view="learner" class="' + (admin ? '' : 'on') + '">Learner</button><button data-view="admin" class="' + (admin ? 'on' : '') + '">Admin</button></div>' +
      /* the user: a yellow-framed square with the first letter; sound and colors live in its menu */
      '<div class="adm usr"><button class="usr-btn" id="usr" aria-haspopup="true" aria-label="حسابي: ' + name + '" title="' + name + '">' + (name.charAt(0) || 'Y').toUpperCase() + '</button><div class="adm-menu usr-menu" id="usrMenu" hidden>' +
      '<div class="usr-head"><b>' + name + '</b><small>' + (SD.PROFILES[SD.profile.level] ? SD.PROFILES[SD.profile.level].title : '') + '</small></div>' +
      '<div class="adm-sec">الصوت</div>' +
      '<button data-u="sound">' + SD.icon(SD.isMuted() ? 'mute' : 'vol', 16) + (SD.isMuted() ? 'تشغيل الصوت' : 'كتم الصوت') + '</button>' +
      '<div class="adm-sec">الألوان</div>' +
      '<button data-u="light">' + SD.icon('sun', 16) + 'فاتح' + ck(!dark) + '</button>' +
      '<button data-u="dark">' + SD.icon('moon', 16) + 'غامق' + ck(dark) + '</button>' +
      '<div class="adm-sec">حسابي</div>' +
      '<button data-u="name">' + SD.icon('user', 16) + 'غيّر اسمك</button>' +
      '<button data-u="level">' + SD.icon('book', 16) + 'غيّر مستواك</button></div></div>' +
      '</div></div>' + (v3 ? v3Line() : '');
    el.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { SD.sfx('click'); SD.go(b.dataset.go); }));
    el.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => { if (b.dataset.view !== SD.view) { SD.sfx('click'); SD.setView(b.dataset.view); } }));

    /* dropdowns: one open at a time, closed by a click outside */
    const menus = [['#adm', '#admMenu'], ['#usr', '#usrMenu']].map((p) => [$(p[0]), $(p[1])]).filter((p) => p[0]);
    menus.forEach(([btn, menu]) => (btn.onclick = (e) => { e.stopPropagation(); const open = menu.hidden; menus.forEach((m) => (m[1].hidden = true)); menu.hidden = !open; }));
    const closeMenu = (e) => { if (!e.target.closest || !e.target.closest('.adm')) menus.forEach((m) => (m[1].hidden = true)); };
    document.removeEventListener('pointerdown', SD._admClose);
    SD._admClose = closeMenu;
    document.addEventListener('pointerdown', closeMenu);

    /* user menu */
    const um = $('#usrMenu');
    um.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      const a = b.dataset.u;
      if (a === 'sound') { SD.setMuted(!SD.isMuted()); header(); $('#usrMenu').hidden = false; }
      else if (a === 'light' || a === 'dark') {
        document.documentElement.classList.toggle('dark', a === 'dark');
        try { localStorage.setItem('sd:theme', a); } catch (e) {}
        SD.sfx('click');
        header();
        $('#usrMenu').hidden = false;
      } else if (a === 'name') {
        um.hidden = true;
        const n = window.prompt('اسمك إيه؟ (أول حرف منه بيظهر في الهيدر)', SD.userName());
        if (n != null) { SD.setUserName(n); header(); }
      } else if (a === 'level') { um.hidden = true; SD.wizard(true); }
    }));

    /* admin menu */
    const menu = $('#admMenu');
    if (!menu) return;
    const wipe = (all) => {
      try {
        Object.keys(localStorage).filter((k) => k.indexOf('sd2:') === 0 && k !== 'sd:theme' && k !== 'sd:mode' && (all || k === 'sd2:progress')).forEach((k) => localStorage.removeItem(k));
      } catch (e) {}
      location.hash = '#/home';
      location.reload();
    };
    menu.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      menu.hidden = true;
      const a = b.dataset.a;
      if (a === 'reguide') { SD.sfx('click'); SD.reguide(); }
      else if (a.indexOf('mode:') === 0) {
        SD.setTestMode(a === 'mode:test');
        SD.sfx('click');
        SD.toast(SD.dev ? 'Test Mode: كل حاجة مفتوحة، ومفيش progress بيتسجل.' : 'رجعت للوضع العادي.');
        render(); // re-render so locks update
      } else if (a.indexOf('ver:') === 0) {
        const v = SD.VERSIONS.find((x) => 'ver:' + x.id === a);
        if (v && v.id !== SD.version) location.href = v.href + location.search;
      } else if (a === 'story') {
        // the comic intro (v3/comic); its skip / last buttons bring you back to this page
        location.href = 'v3/comic/index.html?back=' + encodeURIComponent(location.pathname + location.hash);
      } else if (a === 'reset-l1') {
        delete SD.progress.done.bigpicture;
        if (!SD.dev) SD.save();
        SD.toast('الدرس 1 اتفتح من الأول.');
        SD.go('lesson/bigpicture');
        if (location.hash === '#/lesson/bigpicture') render();
      } else if (a === 'reset-unlocks') {
        SD.progress.seenUnlock = {};
        try { Object.keys(localStorage).filter((k) => k.indexOf('sd2:tour:') === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) {}
        if (!SD.dev) SD.save();
        SD.toast('الشارات والجولات هتظهر تاني.');
      } else if (a === 'wizard') SD.wizard(true);
      else if (a === 'tour') { try { localStorage.removeItem('sd2:tour:v2'); } catch (e) {} SD.go(SD.LEVELS.length ? 'build/' + SD.LEVELS[0].id : 'build'); if (location.hash === '#/build/' + SD.LEVELS[0].id) render(); }
      else if (a === 'progress') { if (window.confirm('هيتمسح الـ XP والنجوم والدروس المخلصة. التصميمات المحفوظة هتفضل. تكمل؟')) wipe(false); }
      else if (a === 'all') { if (window.confirm('هيتمسح كل التقدم والتصميمات والإعدادات، وتبدأ من الأول (مع الـ wizard والجولة). تكمل؟')) wipe(true); }
    }));
  }

  /* "أعد التوجيه": restart the guide of the page the learner is on. Each view registers its own in SD.pageGuide. */
  SD.reguide = function () {
    if (typeof SD.pageGuide === 'function') return SD.pageGuide();
    if (SD.profile.level === 'student') return SD.go('lesson/bigpicture'); // home / learn: the guided first lesson
    SD.wizard(true);
  };
  /* "I want to explore": open everything (free profile) without losing progress; one click goes back to the guided path */
  SD.setExplore = function (on) {
    SD.profile = on ? { level: 'free', chosen: true, explore: true } : { level: 'student', chosen: true };
    try { localStorage.setItem('sd2:profile', JSON.stringify(SD.profile)); } catch (e) {}
    SD.toast(on ? 'وضع الاستكشاف: كل حاجة مفتوحة. تقدر ترجع للمسار الموجّه في أي وقت.' : 'رجعت للمسار الموجّه.', 'good');
    render();
  };

  /* ---------- home ---------- */
  SD.views.home = {
    render(root) {
      const ld = SD.doneCount(), lt = SD.LESSONS.length, st = SD.totalStars(), sm = SD.LEVELS.length * 3;
      const nl = SD.nextLesson(), pm = SD.openAll() ? null : SD.pendingMission();
      /* one state decides everything in the hero: the companion's pose and line, and the single main button */
      let pose, line, cta;
      if (pm) {
        pose = 'laptop'; cta = { label: 'جرّب المهمة: ' + pm.title, go: 'build/' + pm.id, icon: 'hammer' };
        line = 'خلصت الدرس! دلوقتي جرّب اللي اتعلمته في Build، وأنا معاك.';
      } else if (nl && !ld) {
        pose = 'welcome'; cta = { label: 'ابدأ أول درس', go: 'lesson/' + nl.id, icon: 'play' };
        line = 'أهلاً! أنا يحيى. هنبني سوا أول تصميم من صفحة فاضية، وأنا هشاور لك على كل حاجة.';
      } else if (nl) {
        pose = 'point'; cta = { label: 'كمّل: ' + nl.title, go: 'lesson/' + nl.id, icon: 'play' };
        line = 'كملنا ' + ld + ' من ' + lt + ' درس. الدرس الجاي جاهز: ' + (nl.need ? nl.need + '.' : nl.sub + '.');
      } else {
        pose = 'celebrate'; cta = { label: 'جرّب Playground', go: 'playground', icon: 'spark' };
        line = 'خلصت المسار كله! ابني اللي نفسك فيه في الـ Playground وشوف هيستحمل ولا لأ.';
      }
      const ctaBtn = (cls) => '<button class="yt-btn primary ' + cls + '" data-cta>' + SD.icon(cta.icon, 20) + cta.label + '</button>';

      /* the path: a duolingo-style chain of lesson nodes (one ordered chain for students, grouped tracks for everyone else) */
      const nodeBtn = (L) => {
        const i = SD.LESSONS.indexOf(L), done = !!SD.progress.done[L.id], open = SD.lessonOpen(i);
        const cur = nl && nl.id === L.id, mis = pm && SD.LESSON_MISSION[L.id] === pm.id;
        const cls = done ? 'done' : open ? 'open' : 'locked';
        return '<button class="pm-node ' + cls + (cur || mis ? ' cur' : '') + '" data-lesson="' + L.id + '" title="' + L.title + '"><span class="pm-dot">' + SD.icon(done ? 'check' : open ? L.icon : 'lock', 22) + '</span><b>' + L.title + '</b></button>';
      };
      const groups = SD.pathGroups(SD.profile.level).filter((g) => g.lessons.length);
      const pathHtml = SD.profile.level === 'student'
        ? '<div class="pm-chain">' + SD.LESSONS.map(nodeBtn).join('') + '</div>'
        : groups.map((g) => '<div class="pm-group"><span class="pm-gt">' + SD.icon(g.icon, 16) + g.title + '</span><div class="pm-chain">' + g.lessons.map(nodeBtn).join('') + '</div></div>').join('');

      root.innerHTML =
        '<div class="view home2">' +
        /* hero: the companion points at the one thing to do next */
        '<section class="h2-hero"><div class="h2-fig">' + SD.robot(pose, 190) + '</div>' +
        '<div class="h2-say"><h1>اتعلّم <mark>System Design</mark> وإنت بتلعب</h1><p class="h2-line">' + line + '</p>' +
        '<div class="h2-cta">' + ctaBtn('lg') + (SD.profile.level === 'student' && !SD.profile.explore ? '<button class="yt-btn" id="h2-explore" title="يفتح كل الدروس والمكونات">أنا عايز أستكشف</button>' : '') + '</div>' +
        '<div class="h2-prog"><div class="progress"><i style="width:' + (100 * ld) / lt + '%"></i></div><span>' + ld + ' من ' + lt + ' درس</span></div></div></section>' +
        /* stats */
        '<section class="h2-stats"><div class="h2-stat">' + SD.icon('bolt', 22) + '<b class="latin">' + SD.progress.xp + '</b><span>XP</span></div>' +
        '<div class="h2-stat">' + SD.icon('star', 22) + '<b class="latin">' + st + '/' + sm + '</b><span>نجمة</span></div>' +
        '<div class="h2-stat">' + SD.icon('book', 22) + '<b class="latin">' + ld + '/' + lt + '</b><span>درس</span></div></section>' +
        /* path */
        '<section class="yt-card h2-path"><div class="h2-sec"><h2>' + SD.icon('flag', 22) + 'رحلتك</h2><button class="yt-btn sm" data-go="learn">كل الدروس</button></div>' + pathHtml + '</section>' +
        /* where to go */
        '<section class="h2-tracks"><button class="yt-card yt-card-strong track learn" data-go="learn"><span class="big-ic">' + SD.icon('book', 30) + '</span><h3>تعلّم</h3><p>درس قصير بيبدأ بمتطلب وبيعلّمك الحل (pattern) اللي بيحققه، وتطبيق بإيدك.</p></button>' +
        '<button class="yt-card yt-card-strong track build" data-go="build"><span class="big-ic">' + SD.icon('hammer', 30) + '</span><h3>ابني</h3><p>سيناريوهات بميزانية ووقت وأهداف. ابني التصميم وشغّله تحت ضغط.</p></button>' +
        '<button class="yt-card yt-card-strong track play" data-go="playground"><span class="big-ic">' + SD.icon('spark', 30) + '</span><h3>Playground</h3><p>حدد الحمل بنفسك وابني أي حاجة، وشوف هتقع فين وهتدفع كام.</p></button></section>' +
        /* the same single action again at the bottom */
        '<section class="h2-end"><div class="h2-mini">' + SD.robot('thumbs-up', 70) + '</div><p>' + (nl || pm ? 'مفيش تصميم مثالي: كل قرار فيه تمن. يلا نكمل؟' : 'جاهز لتصميم جديد؟') + '</p>' + ctaBtn('') + '</section>' +
        '</div>';

      const goCta = () => { SD.sfx('click'); SD.go(cta.go); };
      root.querySelectorAll('[data-cta]').forEach((b) => (b.onclick = goCta));
      root.querySelectorAll('[data-go]').forEach((el) => (el.onclick = () => { SD.sfx('click'); SD.go(el.dataset.go); }));
      root.querySelectorAll('[data-lesson]').forEach((el) => (el.onclick = () => {
        const i = SD.LESSONS.findIndex((x) => x.id === el.dataset.lesson);
        if (!SD.lessonOpen(i)) { SD.sfx('locked'); const r = SD.lockReason(i); SD.toast(r ? r.text : 'الدرس ده لسه مقفول.', 'bad'); return; }
        SD.sfx('click'); SD.go('lesson/' + el.dataset.lesson);
      }));
      const ex = $('#h2-explore', root);
      if (ex) ex.onclick = () => { SD.sfx('unlock'); SD.setExplore(true); };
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
      try { localStorage.setItem('sd2:profile', JSON.stringify(SD.profile)); } catch (e) {}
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
    if (p[0] === 'lesson') {
      const LEGACY = { basics: 'bigpicture', dns: 'journey', osi: 'journey' }; // lessons that were merged or renamed
      if (LEGACY[p[1]]) p[1] = LEGACY[p[1]];
      const gl = SD.LESSONS.find((l) => l.id === p[1]);
      return { name: 'learn', view: gl && gl.guided ? 'guidedLesson' : 'lesson', arg: p[1] };
    }
    if (p[0] === 'build' && p[1]) return { name: 'build', view: 'workspace', arg: p[1] };
    if (p[0] === 'build') return { name: 'build', view: 'levels' };
    if (p[0] === 'intro' && SD.v3 && SD.v3.intro && SD.version === 'v3') return { name: 'home', view: 'intro' }; // v3 story intro
    return { name: 'home', view: 'home' };
  }
  function render() {
    if (current && current.destroy) current.destroy();
    SD.pageGuide = null; // the next view registers its own guide
    if (SD.guide && SD.guide.active) SD.guide.active.end(true);
    document.querySelectorAll('.overlay, .ghost').forEach((o) => o.remove());
    route = parse();
    header();
    const root = $('#app');
    const v = (SD.version === 'v3' && SD.v3[route.view]) || SD.views[route.view]; // v3 replaces screens one by one
    current = v;
    root.innerHTML = '';
    v.render(root, route.arg);
    window.scrollTo(0, 0);
  }

  function init() {
    try { if (localStorage.getItem('sd:theme') === 'dark') document.documentElement.classList.add('dark'); } catch (e) {}
    window.addEventListener('hashchange', render);
    render();
    if (!SD.profile.chosen && route.view !== 'intro') SD.wizard(false); // the v3 intro opens the wizard when it ends
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
