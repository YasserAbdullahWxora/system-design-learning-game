/* v3 «ساعة الذروة»: the companion. In v3 the old Yehia Tech sheet companion (SD.robot / SD.companionFace, js/icons.js)
 * is replaced everywhere by the story cast (assets/story): every screen, popup, hint and result that calls SD.robot gets
 * يحيى in the same flat-ink style as عم حسين. Moods keep their meaning; only the picture changes.
 *
 *   SD.robot(mood, size)     → <img class="v3-robot"> (full body, height ≈ size × 1.45)
 *   SD.companionFace(size)   → يحيى's face
 *   SD.v3.cast(who, pose, h) → any cast picture (who: yehia | hussein)
 */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  const meta = document.querySelector('meta[name="sd-version"]');
  if (!meta || meta.content !== 'v3') return;
  SD.v3 = SD.v3 || {};

  /* sheet pose (SD.COMPANION_POSES maps moods to these) → story pose */
  const POSE = {
    idle: 'idle', welcome: 'present', wave: 'present', 'thumbs-up': 'thumbs_up', 'point-right': 'point', thinking: 'think', walking: 'walk',
    'laptop-thinking': 'think', 'laptop-happy': 'thumbs_up', 'laptop-angry': 'shrug', surprised: 'shrug', angry: 'shrug', celebrate: 'cheer',
  };
  const ALT = { cheer: 'يحيى مبسوط', thumbs_up: 'يحيى مبسوط', think: 'يحيى بيفكر', point: 'يحيى بيشاور', present: 'يحيى بيرحب بيك', shrug: 'يحيى مستغرب', walk: 'يحيى ماشي', idle: 'يحيى' };

  SD.v3.pose = (mood) => POSE[(SD.COMPANION_POSES || {})[mood || 'idle'] || mood] || 'idle';
  SD.v3.cast = (who, pose, h, cls) => '<img class="char v3-cast ' + (cls || '') + '" src="assets/story/' + who + '/' + pose + '.png" style="--h:' + h + 'px;height:' + h + 'px;width:auto" alt="' + (who === 'hussein' ? 'عم حسين' : ALT[pose] || 'يحيى') + '" draggable="false">';

  SD.robot = function (mood, size) {
    const sheet = (SD.COMPANION_POSES || {})[mood || 'idle'] || 'idle';
    const pose = POSE[sheet] || 'idle';
    const h = Math.round((size || 72) * 1.45);
    return '<img class="v3-robot" data-pose="' + sheet + '" src="assets/story/yehia/' + pose + '.png" alt="' + ALT[pose] + '" style="height:' + h + 'px;width:auto" draggable="false">';
  };
  SD.companionFace = function (size) {
    const s = size || 40;
    return '<img class="companion-face v3-face" src="assets/story/yehia/face_happy.png" alt="يحيى" width="' + s + '" height="' + s + '" decoding="async" draggable="false">';
  };
})();
