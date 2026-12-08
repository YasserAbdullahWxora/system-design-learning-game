/* v3 intro: the story is the comic «زحمة يا عم حسين!» in v3/comic (the «سهلة يا عم حسين» flipbook engine with System Design
 * pages; script: docs/intro-sd-script.md). #/intro just opens it. Seen flag: localStorage sd3:intro (set by the comic). */
(function () {
  const SD = (globalThis.SD = globalThis.SD || {});
  SD.v3 = SD.v3 || {};
  SD.v3.introSeen = () => { try { return localStorage.getItem('sd3:intro') === '1'; } catch (e) { return false; } };
  SD.v3.intro = {
    render(root) { root.innerHTML = ''; location.replace('v3/comic/index.html'); }, // relative to <base href="../">
    destroy() {},
  };
})();
