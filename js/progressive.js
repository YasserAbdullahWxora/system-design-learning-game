/* Progressive workspace model (v2): which UI pieces and components each lesson unlocks, the lesson -> mission link,
 * "NEW" tracking, and the failed-run / skip logic. Pure data + helpers: the UI lives in build.js / lessons.js / guide.js.
 * Everything here is "open" for dev/free profiles and Test Mode (no forcing). */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});

  /* lesson -> UI pieces (data-piece names in the Build page) and components it unlocks.
   * Components are unlocked by COMP[t].unlock (data.js); `comps` here is for display (NEW badges, unlock cards). */
  SD.UNLOCKS = [
    { lesson: 'bigpicture', pieces: ['goals', 'budget', 'time', 'run', 'hints'], comps: [] },
    { lesson: 'mvp', pieces: [], comps: ['app', 'db'] },
    { lesson: 'cache', pieces: ['latency', 'bottleneck', 'peak'], comps: ['cache'] },
    { lesson: 'cdn', pieces: ['geo'], comps: ['cdn'] },
    { lesson: 'lb', pieces: ['spof', 'warnings', 'chaos'], comps: ['lb'] },
    { lesson: 'replication', pieces: [], comps: ['replica'] },
    { lesson: 'queue', pieces: [], comps: ['queue', 'worker', 'storage'] },
  ];

  /* lesson -> the Build level that is its mission (the next lesson stays locked for students until it has 1 star) */
  SD.LESSON_MISSION = { mvp: 'mvp', lb: 'lb', cache: 'cache', cdn: 'cdn', replication: 'scale', queue: 'upload', capstone: 'capstone' };
  SD.SKIP_AFTER_FAILS = 2;

  /* one explanation per UI piece: used by the NEW mini-tour and by every "explain again" (?) button */
  SD.PIECE_HELP = {
    goals: { sel: '#goalsPanel', mood: 'happy', title: 'المتطلبات: ده المطلوب منك', text: 'كل مربع هدف. لما كلهم يبقوا أخضر تبقى حققت المطلوب. بيتحدثوا لايف وإنت بتبني.' },
    budget: { sel: '#budgetCard', mood: 'think', title: 'ميزانية العميل', text: 'كل component بيكلف فلوس، والعميل معاه مبلغ محدد. لو عديته، لازم تشيل حاجة أو تبدلها بأرخص.' },
    time: { sel: '#timeCard', mood: 'think', title: 'وقت البناء', text: 'الوقت كمان قيد: كل component ووصلة بياخدوا أيام شغل، وكل ما التصميم يتعقد بيطول أكتر. لازم تخلص قبل الـ deadline.' },
    run: { sel: '#run', mood: 'happy', title: 'شغّل Run', text: 'لما تخلص دوس Run: هتشوف الـ traffic بيمشي في تصميمك وبعدين ذروة ضغط، وممكن Chaos Monkey يضرب component.' },
    hints: { sel: '#hintPanel', mood: 'think', title: 'تلميحات', text: 'لو علقت، التلميحات بتوجهك خطوة خطوة، وبعد كام محاولة بيظهر حل مقترح.' },
    metrics: { sel: '#metsPanel', details: true, mood: 'think', title: 'المقاييس', text: 'لوحة العدادات لتصميمك: السرعة، الاعتمادية، التعقيد، التكلفة. كل رقم بيقولك حاجة.' },
    warnings: { sel: '#warnPanel', details: true, mood: 'worry', title: 'الملاحظات', text: 'هنا بنقولك على أخطر مشكلة في تصميمك دلوقتي. حاول تحلها قبل Run.' },
    spof: { sel: '#spof', details: true, mood: 'worry', title: 'SPOF: نقط الضعف', text: 'أي component موجود مرة واحدة ولو وقع الموقع يقف. العداد ده بيعدهم، حاول تنزله.' },
    peak: { sel: '#bPeak', mood: 'think', title: 'ذروة الضغط', text: 'بعد Run بيجي وقت الذروة: الحمل بيزيد فجأة وبنشوف تصميمك هيستحمل ولا لأ.' },
    latency: { sel: '#metsPanel', details: true, mood: 'think', title: 'Latency', text: 'الـ latency هو الوقت اللي الطلب بياخده لحد الرد. الـ Cache بيقلله بكتير.' },
    bottleneck: { sel: '#metsPanel', details: true, mood: 'worry', title: 'الاختناق (bottleneck)', text: 'الـ component اللي بيوصل لأقصى طاقته أولاً بيبقى أحمر على الـ board. ده اللي لازم تقويه.' },
    geo: { sel: '#bGeo', mood: 'think', title: 'المسافة الجغرافية', text: 'المستخدم البعيد بياخد وقت أطول. الـ CDN بيقرّب الملفات الثابتة منه.' },
    chaos: { sel: '#bChaos', mood: 'worry', title: 'Chaos Monkey', text: 'في الآخر حاجة بتقع عن قصد علشان نشوف تصميمك هيعدي ولا لأ. التكرار (redundancy) هو الحل.' },
    tradeoff: { sel: '#tradePanel', mood: 'think', title: 'الـ Trade-offs', text: 'كل قرار بيكسب حاجة ويدفع تمنها في حاجة تانية: سعة أكبر يعني تكلفة وتعقيد ووقت أكتر. بتختار تحت قيود الميزانية والوقت.' },
    pgload: { sel: '#loadPanel', mood: 'happy', title: 'الحمل المتوقع', text: 'هنا بتحط المتطلبات: كام طلب في الثانية، نوع الاستخدام، وقد إيه الذروة. غيّرها وشوف تصميمك هيستحمل ولا لأ.' },
    pganalysis: { sel: '#analysisPanel', mood: 'think', title: 'التحليل', text: 'نتيجة تصميمك تحت الحمل ده: نسبة النجاح، الـ latency، أعلى استخدام، نقط الضعف، ووقت البناء التقريبي.' },
    pgcost: { sel: '#costPanel', mood: 'think', title: 'التكلفة الشهرية', text: 'تقدير تقريبي لإيجار كل component على Cloud، وتكلفة كل مليون طلب. أرقام للتوضيح مش عروض أسعار.' },
    palette: { sel: '#palPanel', mood: 'happy', title: 'الـ Components', text: 'اسحب أي component من هنا وسيبه على الـ board (أو دوس عليه مرة). المقفول بيتفتح بدرس.' },
    board: { sel: '#boardWrap', mood: 'think', title: 'الـ Board: ابني هنا', text: 'وصّل المكونات: اسحب الدايرة الزرقا اللي بتظهر على الـ component ناحية التاني. دوس على أي خط علشان تمسحه.' },
    story: { sel: '#storyBox', mood: 'think', title: 'السيناريو', text: 'بيحكيلك الموقف: حجم المستخدمين والمشكلة والميزانية. اقراه الأول علشان تعرف بتحل ايه.' },
  };

  /* ---------- openness ---------- */
  // everything is open for dev/free profiles and Test Mode; only the student path is gated
  SD.openAll = () => !!SD.dev || (SD.profile && SD.profile.level !== 'student');
  const pieceEntry = (name) => SD.UNLOCKS.find((u) => u.pieces.indexOf(name) >= 0);
  SD.pieceOpen = function (name) {
    if (SD.openAll()) return true;
    const e = pieceEntry(name);
    if (!e) return true; // not gated by any lesson
    if (!SD.LESSONS.some((l) => l.id === e.lesson)) return true; // that lesson is not built yet
    return !!SD.progress.done[e.lesson];
  };
  // (the first-lesson pieces are explained by the main Build tour, so they never get a NEW badge)
  SD.isNewPiece = (name) => !SD.openAll() && !!pieceEntry(name) && pieceEntry(name).lesson !== 'bigpicture' && SD.pieceOpen(name) && !SD.progress.seenUnlock[name];
  SD.markSeen = function (names) {
    let ch = false;
    [].concat(names).forEach((n) => { if (!SD.progress.seenUnlock[n]) { SD.progress.seenUnlock[n] = true; ch = true; } });
    if (ch && !SD.dev) SD.save();
  };
  // components newly unlocked by finished lessons and not yet seen on the Build page
  SD.newComps = () => (SD.openAll() ? [] : SD.PALETTE.filter((t) => SD.COMP[t].unlock && SD.progress.done[SD.COMP[t].unlock] && !SD.progress.seenUnlock['c:' + t]));

  /* ---------- missions, failed runs, skip ---------- */
  SD.missionLevel = (lessonId) => SD.LEVELS.find((l) => l.id === SD.LESSON_MISSION[lessonId]) || null;
  SD.missionDone = function (lessonId) {
    const lv = SD.missionLevel(lessonId);
    return !lv || (SD.progress.stars[lv.id] || 0) >= 1 || !!SD.progress.skipped[lv.id];
  };
  // a finished lesson whose mission is still pending (what the learner should do next in Build)
  SD.pendingMission = () => {
    for (const L of SD.LESSONS) if (SD.progress.done[L.id] && !SD.missionDone(L.id)) return SD.missionLevel(L.id);
    return null;
  };
  SD.recordFail = function (levelId) {
    if (SD.dev) return 0;
    SD.progress.fails[levelId] = (SD.progress.fails[levelId] || 0) + 1;
    SD.save();
    return SD.progress.fails[levelId];
  };
  SD.canSkipMission = (levelId) => !SD.openAll() && (SD.progress.fails[levelId] || 0) >= SD.SKIP_AFTER_FAILS && (SD.progress.stars[levelId] || 0) < 1;
  SD.skipMission = function (levelId) {
    if (!SD.canSkipMission(levelId)) return false;
    SD.progress.skipped[levelId] = true;
    SD.save();
    return true;
  };
  // why is lesson i locked, and where should the learner go? ({text, go} or null when open)
  SD.lockReason = function (i) {
    if (SD.lessonOpen(i)) return null;
    const prev = SD.LESSONS[i - 1];
    if (prev && SD.progress.done[prev.id] && !SD.missionDone(prev.id)) {
      const lv = SD.missionLevel(prev.id);
      return { text: 'اخلّص مهمة «' + lv.title + '» في Build الأول (نجمة واحدة).', go: 'build/' + lv.id, label: 'روح للمهمة' };
    }
    return { text: 'خلص الدرس اللي قبله الأول.', go: prev ? 'lesson/' + prev.id : null, label: 'روح للدرس' };
  };
})();

/* ---------- shared card markup (Build page + first lesson) ---------- */
(function () {
  const SD = globalThis.SD;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  SD.ui = {
    // client budget card: { cls: ok|warn|bad, html }
    budget(cost, B) {
      const left = B - cost, over = left < 0;
      const cls = over ? 'bad' : cost / B >= 0.75 ? 'warn' : 'ok';
      return { cls, over, html: '<h3>' + SD.icon('flag', 18) + 'ميزانية العميل' + SD.guide.helpHtml('budget') + '</h3><div class="bud-num"><b>$' + cost + '</b><span>/ $' + B + '</span></div>' +
        '<div class="progress"><i style="width:' + clamp((cost / B) * 100, 0, 100) + '%"></i></div>' +
        '<div class="bud-msg">' + (over ? 'عديت الميزانية بـ $' + -left + '. شيل component أو بدّله بأرخص.' : 'فاضل $' + left + ' بس. العميل معاه $' + B + ' وماينفعش تعديهم.') + '</div>' };
    },
    // time-to-build card (person-days); D = deadline in days (optional)
    time(days, D) {
      const left = D ? Math.round((D - days) * 10) / 10 : 0, over = !!D && left < 0;
      const cls = !D ? 'ok' : over ? 'bad' : days / D >= 0.75 ? 'warn' : 'ok';
      return { cls, over, html: '<h3>' + SD.icon('clock', 18) + 'وقت البناء' + SD.guide.helpHtml('time') + '</h3><div class="bud-num"><b>' + days + ' يوم</b>' + (D ? '<span>/ ' + D + ' يوم</span>' : '') + '</div>' +
        (D ? '<div class="progress"><i style="width:' + clamp((days / D) * 100, 0, 100) + '%"></i></div>' : '') +
        '<div class="bud-msg">' + (!D ? 'وقت تقريبي بأيام شغل المهندس. كل ما التصميم يتعقد بيطول.' : over ? 'عديت الـ deadline بـ ' + -left + ' يوم. بسّط التصميم.' : 'فاضل ' + left + ' يوم قبل الـ deadline.') + '</div>' };
    },
    newBadge: '<span class="new-badge">NEW</span>',
  };
})();
