/* v3 «ساعة الذروة»: the world map. عم حسين's shop grows from 1 user to 1M; each station is a moment in the story and
 * owns the current lessons that teach its fix (see docs/plan-practical-reference.md 2.2). Lessons that are not on the
 * 0 → 1M path are extras (ملحقات): open, optional, never blocking.
 *
 *   SD.WORLD.stations            ordered stations
 *   SD.WORLD.extras              lesson ids off the main line
 *   SD.WORLD.state(st)           'done' | 'now' | 'next'
 *   SD.WORLD.current()           the station the learner is on
 *   SD.WORLD.usersReached()      users of the last fully done station (the story clock)
 */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});

  const stations = [
    { id: 'sd01', code: 'SD 01', users: 1, ev: 'أول زبون', icon: 'user', line: 'client',
      head: 'عم حسين عايز الناس تطلب أونلاين', call: 'نص يومي بيروح في الرد على التليفون! عايز صفحة الناس تطلب منها.',
      lessons: ['bigpicture', 'journey', 'mvp'] },
    { id: 'sd02', code: 'SD 02', users: 100, ev: 'الداتا لوحدها', icon: 'db', line: 'db',
      head: 'الأوردرات بتضيع لما السيرفر يقفل', call: 'السيرفر عمل restart والأوردرات بتاعة امبارح راحت!',
      lessons: ['storage', 'sqlnosql', 'apidesign'] },
    { id: 'sd03', code: 'SD 03', users: 1000, ev: 'عرض فيسبوك', icon: 'lb', line: 'lb',
      head: 'العرض نزل على فيسبوك والموقع اتخنق', call: 'الحق يا بشمهندس! المنيو بياخد دقيقة يفتح!',
      lessons: ['lb', 'docker'] },
    { id: 'sd04', code: 'SD 04', users: 10000, ev: 'فطار رمضان', icon: 'cache', line: 'cache',
      head: 'كل الناس بتطلب في نفس الدقيقة', call: 'قبل المغرب بربع ساعة الموقع بيقف. كله بيفتح المنيو!',
      lessons: ['replication', 'cache'] },
    { id: 'sd05', code: 'SD 05', users: 100000, ev: 'فرع إسكندرية', icon: 'globe', line: 'cdn',
      head: 'زباين إسكندرية بيستنوا الصور', call: 'فتحنا فرع إسكندرية، والناس هناك بتقول الصور بطيئة.',
      lessons: ['cdn'] },
    { id: 'sd06', code: 'SD 06', users: 500000, ev: 'وقعنا ساعة', icon: 'warn', line: 'server',
      head: 'التطبيق وقع ومحدش عارف ليه', call: 'التطبيق وقع ساعة كاملة، ومحدش عارف حصل إيه!',
      lessons: ['failures', 'observability', 'retry', 'slo'] },
    { id: 'sd07', code: 'SD 07', users: 1000000, ev: 'فيديو TikTok', icon: 'queue', line: 'queue',
      head: 'فيديو عم حسين ضرب', call: 'الفيديو بتاعي جاب مليون view! والأوردرات بتضيع!',
      lessons: ['queue', 'async', 'sharding'] },
    { id: 'sd08', code: 'SD 08', users: 0, ev: 'ليلة العيد', icon: 'trophy', line: 'client', finale: true,
      head: 'كل حاجة مع بعض', call: 'ليلة العيد: زحمة ×5، وميزانية، وأعطال. جاهز؟',
      lessons: ['capstone'] },
  ];
  const onLine = new Set(stations.flatMap((s) => s.lessons));

  const lessonsOf = (st) => st.lessons.map((id) => SD.LESSONS.find((l) => l.id === id)).filter(Boolean);
  const isDone = (id) => !!(SD.progress && SD.progress.done[id]);

  function state(st) {
    const ls = lessonsOf(st);
    if (ls.length && ls.every((l) => isDone(l.id))) return 'done';
    return current() === st ? 'now' : 'next';
  }
  function current() {
    const nl = SD.nextLesson && SD.nextLesson();
    if (nl) { const s = stations.find((x) => x.lessons.includes(nl.id)); if (s) return s; }
    return stations.find((s) => lessonsOf(s).some((l) => !isDone(l.id))) || stations[stations.length - 1];
  }
  function usersReached() {
    let u = 0;
    for (const s of stations) { if (s.finale) break; if (lessonsOf(s).every((l) => isDone(l.id))) u = s.users; else break; }
    return u;
  }
  const fmt = (n) => n >= 1000000 ? (n / 1000000) + 'M' : n >= 1000 ? (n / 1000) + 'K' : String(n);
  const fmtFull = (n) => n.toLocaleString('en-US');

  SD.WORLD = {
    stations,
    get extras() { return (SD.LESSONS || []).filter((l) => !onLine.has(l.id)); },
    lessonsOf, state, current, usersReached, fmt, fmtFull,
  };
})();
