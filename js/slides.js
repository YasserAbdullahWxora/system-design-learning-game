/* Slide lessons (v2): short visual slides instead of walls of text.
 *   SD.slides.mount(host, slides, { onDone, doneLabel })
 *   slide = { mood, title, visual: () => html, text: html }
 * Helpers build the pictures from the same icons and node style as the Build board, so the drawings feel like the app. */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  const $ = (s, r) => (r || document).querySelector(s);
  const S = (SD.slides = {});

  S.node = (icon, label, cat, size) => '<div class="sl-node cat-' + (cat || 'edge') + '"><span class="pi">' + SD.icon(icon, size || 28) + '</span><b>' + label + '</b></div>';
  S.arrow = () => '<span class="sl-arrow" aria-hidden="true">' + SD.icon('next', 22).replace('<svg ', '<svg style="transform:scaleX(-1)" ') + '</span>';
  S.chip = (t, cls) => '<span class="jv-chip ' + (cls || '') + '" dir="ltr">' + t + '</span>';
  S.flow = (items) => '<div class="sl-chain jv-flow" dir="ltr">' + items.join(S.arrow()) + '</div>';
  S.code = (t) => '<pre class="jv-code" dir="ltr">' + t + '</pre>';
  S.tiles = (arr) => '<div class="sl-steps">' + arr.map((c, i) => '<div class="sl-step"><span class="sl-n latin">' + (i + 1) + '</span>' + SD.icon(c[0], 30) + '<b>' + c[1] + '</b></div>').join('') + '</div>';
  S.lt = (t) => '<bdi class="latin">' + t + '</bdi>'; // latin term inside arabic text

  S.mount = function (host, slides, opts) {
    opts = opts || {};
    let i = 0;
    function draw() {
      const s = slides[i], last = i === slides.length - 1;
      host.innerHTML = '<div class="yt-card lesson-card slide">' +
        '<div class="slide-dots">' + slides.map((_, k) => '<i class="' + (k < i ? 'done' : k === i ? 'cur' : '') + '"></i>').join('') + '</div>' +
        '<div class="slide-main"><div class="slide-fig">' + SD.robot(s.mood || 'think', 110) + '</div>' +
        '<div class="slide-txt"><h2>' + s.title + '</h2>' + (s.visual ? '<div class="jv-visual">' + s.visual() + '</div>' : '') + '<p class="sl-p">' + s.text + '</p></div></div>' +
        '<div class="lesson-nav slide-nav"><button class="yt-btn primary' + (last ? ' lg' : '') + '" id="slnx">' + (last ? (opts.doneLabel || 'يلا نختبر نفسك') : 'التالي') + ' ' + SD.icon('next', 18) + '</button>' +
        (i ? '<button class="yt-btn" id="slpv">السابق</button>' : '') + '</div></div>';
      $('#slnx', host).onclick = () => { SD.sfx(last ? 'ok' : 'click'); if (last) opts.onDone && opts.onDone(); else { i++; draw(); } };
      if ($('#slpv', host)) $('#slpv', host).onclick = () => { SD.sfx('click'); i--; draw(); };
    }
    draw();
    return { destroy() {} };
  };
})();
