/* Inline SVG icons only (design system: no icon fonts, no emojis). */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  const P = {
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    lb: '<path d="M12 3v6M12 9L5 15M12 9l7 6M12 9v12"/><path d="M3 15h4v6H3zM17 15h4v6h-4zM10 15h4v6h-4z"/>',
    app: '<rect x="3" y="4" width="18" height="7"/><rect x="3" y="13" width="18" height="7"/><path d="M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6"/>',
    cache: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    db: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    replica: '<ellipse cx="9" cy="6" rx="6" ry="2.5"/><path d="M3 6v10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V6"/><path d="M17 9h4v10c0 1.4-2.7 2.5-6 2.5"/><path d="M15 3h6v6"/>',
    queue: '<path d="M3 5h18v4H3zM3 11h12v4H3zM3 17h18v4H3z"/><path d="M18 11l3 2-3 2"/>',
    worker: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    storage: '<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
    lock: '<rect x="5" y="11" width="14" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    x: '<path d="M5 5l14 14M19 5L5 19"/>',
    play: '<path d="M6 4l14 8-14 8z"/>',
    stop: '<rect x="5" y="5" width="14" height="14"/>',
    vol: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    moon: '<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>',
    back: '<path d="M10 5l7 7-7 7M17 12H3"/>',
    next: '<path d="M14 5l-7 7 7 7M7 12h14"/>',
    star: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.4 6.1 20.6l1.2-6.6L2.5 9.4l6.6-.9z"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
    warn: '<path d="M12 3L2 21h20z"/><path d="M12 10v5M12 18h.01"/>',
    book: '<path d="M4 4h7a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H4zM20 4h-6M20 4v14h-6"/>',
    hammer: '<path d="M14 6l4 4M3 21l9-9M12 12l-2-2 6-6 4 4-6 6z"/>',
    trophy: '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3v2a4 4 0 0 0 4 4M17 6h4v2a4 4 0 0 1-4 4M12 15v4M8 21h8"/>',
    skull: '<path d="M12 3a8 8 0 0 0-8 8c0 3 1.5 4.5 3 5.5V21h10v-4.5c1.5-1 3-2.5 3-5.5a8 8 0 0 0-8-8z"/><path d="M9 12h.01M15 12h.01M10 17v3M14 17v3"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    reset: '<path d="M4 4v6h6M4 10a8 8 0 1 1-1 5"/>',
    cut: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8 8l12 10M8 16L20 6"/>',
    home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    flag: '<path d="M5 21V4M5 4h13l-3 4 3 4H5"/>',
    spark: '<path d="M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4.5a1.5 1.5 0 0 1 3 0V11M14 10V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2.5-4.5a1.5 1.5 0 0 1 2.5-1.5L8 14"/>',
    pointer: '<path d="M5 3l14 7-6 2-2 6z"/>',
    center: '<circle cx="12" cy="12" r="3"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01"/>',
    note: '<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5M8 9h8M8 13h5"/>',
    eraser: '<path d="M8 20h12M4.5 15.5l9-9a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 19H8z"/><path d="M9 11l5 5"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    copy: '<rect x="8" y="8" width="13" height="13"/><path d="M16 8V3H3v13h5"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    square: '<rect x="4" y="4" width="16" height="16"/>',
    fullscreen: '<path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6"/>',
    exitfs: '<path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    panel: '<rect x="3" y="4" width="18" height="16"/><path d="M15 4v16"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  };
  SD.icon = function (name, size, cls) {
    const s = size || 22;
    return (
      '<svg class="ic ' + (cls || '') + '" width="' + s + '" height="' + s +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' + (P[name] || '') + '</svg>'
    );
  };
  SD.iconFilled = function (name, size, cls) {
    return SD.icon(name, size, (cls || '') + ' filled').replace('fill="none"', 'fill="currentColor"');
  };

  /* Mascot (v2): the Yehia Tech companion. Same signature as the old robot: SD.robot(mood, size).
     The art is a sprite sheet per pose (5 columns x N rows of square frames). We render a <span role="img">
     whose background is the sheet; CSS steps through the frames (loop poses loop, one-shot poses play once and
     rest on a still frame; reduced-motion = still frame only). Box is square: size * 1.3 px.
     Old moods: happy|think|worry|idle. New: wave welcome celebrate point laptop laptop-thinking laptop-happy angry surprised walking idle thumbs-up. */
  const POSES = {
    happy: 'thumbs-up', think: 'thinking', worry: 'surprised', idle: 'idle',
    wave: 'wave', welcome: 'welcome', celebrate: 'celebrate', point: 'point-right', 'point-right': 'point-right',
    laptop: 'laptop-happy', 'laptop-thinking': 'laptop-thinking', 'laptop-happy': 'laptop-happy',
    angry: 'angry', surprised: 'surprised', walking: 'walking', 'thumbs-up': 'thumbs-up', thinking: 'thinking',
  };
  // frames, fps, loop?, still frame (from the Yehia Tech sheet contract)
  const SHEET = {
    idle: [30, 15, 1, 0], welcome: [30, 20, 0, 20], wave: [30, 20, 0, 8], 'thumbs-up': [25, 20, 0, 14], 'point-right': [30, 12, 0, 10],
    thinking: [30, 15, 1, 3], walking: [30, 36, 1, 0], 'laptop-thinking': [30, 10, 1, 0], 'laptop-happy': [30, 14, 0, 11],
    'laptop-angry': [30, 20, 0, 14], surprised: [30, 20, 0, 14], angry: [25, 20, 0, 14], celebrate: [30, 20, 0, 15],
  };
  const ALT = {
    wave: 'يحيى بيسلم عليك', welcome: 'يحيى بيرحب بيك', celebrate: 'يحيى بيحتفل', 'point-right': 'يحيى بيشاور',
    'laptop-happy': 'يحيى على اللابتوب', 'laptop-thinking': 'يحيى بيفكر على اللابتوب', angry: 'يحيى متضايق',
    surprised: 'يحيى مستغرب', walking: 'يحيى ماشي', idle: 'يحيى', 'thumbs-up': 'يحيى مبسوط', thinking: 'يحيى بيفكر',
  };
  SD.COMPANION_POSES = POSES;
  // Still images (one calm frame per pose, cut from the Yehia Tech sheets): nothing moves, so the learner is not distracted.
  // assets/companion/still/<pose>.webp  (384px)  and  assets/companion/face.webp (head only, smiling: used in the header).
  SD.robot = function (mood, size) {
    const pose = POSES[mood || 'idle'] || 'idle';
    const box = Math.round((size || 72) * 1.3);
    return '<span class="companion companion-' + pose + '" role="img" aria-label="' + ALT[pose] + '" style="--ch:' + box + 'px;background-image:url(assets/companion/still/' + pose + '.webp)"></span>';
  };
  SD.companionFace = function (size) {
    return '<img class="companion-face" src="assets/companion/face.webp" alt="يحيى" width="' + (size || 40) + '" height="' + (size || 40) + '" decoding="async" draggable="false">';
  };
})();
