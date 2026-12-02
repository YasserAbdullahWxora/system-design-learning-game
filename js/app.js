/* App shell: progress, router, header, home, toasts, confetti. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.views = SD.views || {};
  const $ = (s, r) => (r || document).querySelector(s);
  SD.dev = /[?&]dev\b/.test(location.search);

  /* ---------- progress ---------- */
  const KEY = 'sd:progress';
  SD.progress = { done: {}, stars: {}, xp: 0 };
  try { Object.assign(SD.progress, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  SD.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(SD.progress)); } catch (e) {}
    header();
  };
  SD.lessonOpen = (i) => SD.dev || i === 0 || !!SD.progress.done[SD.LESSONS[i - 1].id];
  SD.levelOpen = (i) => SD.dev || i === 0 || (SD.progress.stars[SD.LEVELS[i - 1].id] || 0) >= 1;
  SD.doneCount = () => SD.LESSONS.filter((l) => SD.progress.done[l.id]).length;
  SD.totalStars = () => SD.LEVELS.reduce((s, l) => s + (SD.progress.stars[l.id] || 0), 0);
  // (replica used to unlock from the old Replication lesson: keep honoring that progress)
  SD.compUnlocked = (t) => !SD.COMP[t].unlock || !!SD.progress.done[SD.COMP[t].unlock] || SD.dev || (t === 'replica' && !!SD.progress.done.replication);
  SD.nextLesson = () => SD.LESSONS.find((l, i) => !SD.progress.done[l.id] && SD.lessonOpen(i));
  SD.completeLesson = function (id, correct, total) {
    const first = !SD.progress.done[id];
    const xp = first ? 50 + correct * 10 : 0;
    SD.progress.done[id] = true;
    SD.progress.xp += xp;
    SD.save();
    return { first, xp };
  };
  SD.saveLevel = function (id, stars) {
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
      '<button class="' + on('playground') + '" data-go="playground">' + SD.icon('grid', 16) + 'Playground</button></nav>' +
      '<div class="top-right"><span class="stat" title="XP">' + SD.icon('bolt', 16) + '<span class="latin">' + SD.progress.xp + ' XP</span></span>' +
      '<span class="stat" title="النجوم">' + SD.icon('star', 16) + '<span class="latin">' + SD.totalStars() + '/' + SD.LEVELS.length * 3 + '</span></span>' +
      '<button class="top-btn" id="snd" aria-label="الصوت">' + SD.icon(SD.isMuted() ? 'mute' : 'vol', 18) + '</button>' +
      '<button class="top-btn" id="thm" aria-label="الثيم">' + SD.icon(document.documentElement.classList.contains('dark') ? 'sun' : 'moon', 18) + '</button></div></div>';
    el.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { SD.sfx('click'); SD.go(b.dataset.go); }));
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
        '<button class="yt-btn primary" style="align-self:flex-start">' + SD.icon('hammer', 16) + 'ابدأ البناء</button></div>' +
        '<div class="yt-card yt-card-strong track" data-go="playground"><div class="big-ic">' + SD.icon('grid', 34) + '</div><h2>Playground</h2>' +
        '<p style="margin:0">ساحة حرة: ابني أي تصميم من غير ميزانية ولا أهداف، افتح Use cases جاهزة (URL Shortener، منصة فيديو، متجر)، واعمل components بتاعتك.</p>' +
        '<div class="meta"><span>' + SD.USECASES.length + ' use cases جاهزة</span></div>' +
        '<button class="yt-btn" style="align-self:flex-start;margin-top:auto">' + SD.icon('grid', 16) + 'افتح الـ Playground</button></div></div>' +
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

  /* ---------- router ---------- */
  let current = null;
  function parse() {
    const p = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
    if (p[0] === 'learn') return { name: 'learn', view: 'learn' };
    if (p[0] === 'lesson') return { name: 'learn', view: 'lesson', arg: p[1] };
    if (p[0] === 'build' && p[1]) return { name: 'build', view: 'workspace', arg: p[1] };
    if (p[0] === 'build') return { name: 'build', view: 'levels' };
    if (p[0] === 'playground') return { name: 'playground', view: 'playground' };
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
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
