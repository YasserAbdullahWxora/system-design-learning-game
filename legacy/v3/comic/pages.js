/* =========================================================
   «زحمة يا عم حسين!» — the System Design intro (issue 2), built on the
   «سهلة يا عم حسين» comic engine (same helpers, panels, camera and bubbles).
   Script: docs/intro-sd-script.md
   World art is inline SVG in Yehia's style (thick ink outline, flat colours):
   «عالم الويب», a world made of web things.
   ========================================================= */
(function () {
  const INK = "#17131f", O = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
  const Y = (p) => `../../assets/story/yehia/${p}.png`, H = (p) => `../../assets/story/hussein/${p}.png`;

  /* ---------- our own icons (no emoji): flat fills + ink outline, game palette ---------- */
  const I = {
    briefcase: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="15" width="36" height="25" rx="5" fill="#ffc91f" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M17 15v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M6 25h36" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><rect x="20" y="22" width="8" height="7" rx="2" fill="#fff" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    rocket: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 26l-6 8 7 1M33 26l6 8-7 1" fill="#ff9cc2" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 31q5 13 10 0" fill="#f5a524" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 5c8 6 11 15 9 25H15C13 20 16 11 24 5z" fill="#fff" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="24" cy="18" r="4.5" fill="#8ecbff" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    heart: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 41S6 30 6 18a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 12-18 23-18 23z" fill="#ff9cc2" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M13 17a4 4 0 0 1 4-4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg></span>`,
    question: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 8h32a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H22l-9 7v-7H8a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4z" fill="#c9d7ff" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 17a4 4 0 1 1 6 3.5c-1.5 1-2 2-2 3.5" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="24" cy="28.5" r="1.9" fill="#17131f"/></svg></span>`,
    bowl: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 9q-2-3 0-6M28 9q-2-3 0-6" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M9 22c2-6 8-9 15-9s13 3 15 9z" fill="#ef4444" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M15 17q3-3 6 0M25 15q3-3 6 0" fill="none" stroke="#ffc91f" stroke-width="3" stroke-linecap="round"/><path d="M6 22h36c0 10-8 17-18 17S6 32 6 22z" fill="#fff" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    phone: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 6c-5 2-8 6-6 14 3 10 11 18 21 21 8 2 12-1 14-6l-7-7c-2 1-4 3-6 2-5-2-9-6-11-11-1-2 1-4 2-6z" fill="#ef4444" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    eye: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M3 24s8-13 21-13 21 13 21 13-8 13-21 13S3 24 3 24z" fill="#fff" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="24" cy="24" r="7" fill="#8b6bff" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="26.5" cy="21.5" r="2.2" fill="#fff"/></svg></span>`,
    tap: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 12l-4-4M24 8V3M34 12l4-4" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 42V19a4 4 0 0 1 8 0v8l7 2a4 4 0 0 1 3 5l-2 8z" fill="#f8a57b" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    check: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="5" width="38" height="38" rx="10" fill="#6fe08a" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 25l7 7 13-15" fill="none" stroke="#17131f" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`,
    tea: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 42h32" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M13.4 22h19.2l-2 18H15.4z" fill="#f5a524"/><path d="M12 12h22l-3 28H15z" fill="rgba(191,226,255,.45)" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 10c2-5 7-5 8-1-2 2-5 3-8 1z" fill="#6fe08a" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    pencil: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 40l3-10L32 9l7 7-21 21z" fill="#ffc91f" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 13l7 7" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M8 40l3-10 7 7z" fill="#f8a57b" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    news: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="8" width="36" height="32" rx="4" fill="#bfe2ff" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><rect x="11" y="13" width="12" height="10" rx="2" fill="#fff" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 14h9M28 20h9M11 28h26M11 34h18" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    shirt: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M17 7l-11 6 4 9 5-2v20h18V20l5 2 4-9-11-6c-1 4-4 6-7 6s-6-2-7-6z" fill="#ff9cc2" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    cap: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 22v9c0 3 6 6 12 6s12-3 12-6v-9l-12 5z" fill="#8b6bff" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M3 18l21-9 21 9-21 9z" fill="#3a3348" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M41 19v11" fill="none" stroke="#ffc91f" stroke-width="3" stroke-linecap="round"/><circle cx="41" cy="32" r="2.6" fill="#ffc91f" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    sparkle: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4l4 14 14 4-14 4-4 14-4-14-14-4 14-4z" fill="#ffc91f" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    trophy: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 9H7c0 7 3 10 8 10M34 9h7c0 7-3 10-8 10" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 26v7" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 42h16l-2-9H18z" fill="#f5a524" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 6h20v10a10 10 0 0 1-20 0z" fill="#ffc91f" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    flower: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><g fill="#ff9cc2" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"><circle cx="24" cy="12" r="7"/><circle cx="35" cy="21" r="7"/><circle cx="31" cy="34" r="7"/><circle cx="17" cy="34" r="7"/><circle cx="13" cy="21" r="7"/></g><circle cx="24" cy="24" r="6" fill="#ffc91f" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    leaf: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 40C8 18 22 8 42 6c0 22-12 34-34 34z" fill="#6fe08a" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M8 40L30 18" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
    bulb: `<span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5a13 13 0 0 0-8 23c2 2 3 4 3 6h10c0-2 1-4 3-6a13 13 0 0 0-8-23z" fill="#ffc91f" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 39h10M21 44h6" fill="none" stroke="#17131f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`,
  };
  I.down = I.tap.replace('class="ic"', 'class="ic down"');

  const person = (x, y, s, body, hair) => `
    <g transform="translate(${x} ${y}) scale(${s})">
      <path d="M-22 60 Q-26 10 0 8 Q26 10 22 60 Z" fill="${body}" ${O}/>
      <circle cx="0" cy="-8" r="17" fill="#f8a57b" ${O}/>
      <path d="M-17 -12 Q-14 -30 0 -27 Q16 -30 17 -12 Q8 -20 0 -18 Q-8 -20 -17 -12 Z" fill="${hair}" ${O}/>
      <circle cx="-6" cy="-6" r="2.4" fill="${INK}"/><circle cx="6" cy="-6" r="2.4" fill="${INK}"/>
    </g>`;

  const phone = (x, y, s, ring) => `
    <g transform="translate(${x} ${y}) scale(${s})"><g ${ring ? 'class="phone-ring"' : ""}>
      <path d="M-46 40 L-34 -4 L34 -4 L46 40 Z" fill="#ef4444" ${O}/>
      <circle cx="0" cy="18" r="15" fill="#fffaf0" ${O}/>
      <circle cx="0" cy="18" r="5" fill="${INK}"/>
      <path d="M-52 -14 Q-52 -34 -32 -34 L32 -34 Q52 -34 52 -14 L40 -10 Q36 -22 24 -20 L-24 -20 Q-36 -22 -40 -10 Z" fill="#ef4444" ${O}/>
      ${ring ? `<path d="M-66 -40 L-78 -52 M66 -40 L78 -52 M-70 -20 L-86 -22 M70 -20 L86 -22" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>` : ""}
    </g></g>`;

  /* =========================================================
     «عالم الويب» — a world built from web things
     browser-window houses · a koshary-bowl shop with a pot dome · { } clouds ·
     cursor birds · a loading-bar road · < > stars at night
     ========================================================= */
  const SKY = { day: "#8ecbff", night: "#17131f", dawn: "#c9d7ff" };

  const browserHouse = (x, y, w, h, c, lit) => `
    <g>
      <path d="M${x + 8} ${y} l8 -14 h${w * 0.38} l8 14 Z" fill="${c}" ${O}/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#fff" ${O}/>
      <path d="M${x} ${y + 9} q0 -9 9 -9 h${w - 18} q9 0 9 9 v9 h-${w} Z" fill="${c}" ${O}/>
      <circle cx="${x + 10}" cy="${y + 9}" r="3" fill="#ef4444"/><circle cx="${x + 19}" cy="${y + 9}" r="3" fill="#ffc91f"/><circle cx="${x + 28}" cy="${y + 9}" r="3" fill="#6fe08a"/>
      ${[0, 1].map((r) => [0, 1].map((k) => `<rect x="${x + 10 + k * (w / 2 - 4)}" y="${y + 28 + r * 30}" width="${w / 2 - 16}" height="20" rx="4" fill="${lit ? "#ffe08a" : c}" opacity="${lit ? 1 : 0.55}" ${O} stroke-width="3.5"/>`).join("")).join("")}
    </g>`;

  const cloud = (x, y, s) => `
    <g class="drift" style="animation-duration:${9 + s * 4}s">
      <text x="${x}" y="${y}" font-family="Mono, monospace" font-weight="700" font-size="${34 * s}" fill="#fff" stroke="${INK}" stroke-width="${4 * s}" paint-order="stroke" direction="ltr">{ }</text>
    </g>`;

  const cursorBird = (x, y, s) => `
    <g class="flap" transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 L0 18 L5 13 L9 21 L12 19 L8 12 L15 12 Z" fill="#fff" ${O} stroke-width="3"/></g>`;

  const kosharyShop = (lit) => `
    <g>
      <!-- steam -->
      <path class="steam-s" d="M175 52 q-8 -10 0 -20 q8 -10 0 -20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <path class="steam-s s2" d="M200 46 q-8 -10 0 -20 q8 -10 0 -20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <path class="steam-s s3" d="M225 52 q-8 -10 0 -20 q8 -10 0 -20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <!-- pot dome -->
      <path d="M128 72 h-12 q-6 0 -6 6 v6 q0 6 6 6 h12 M272 72 h12 q6 0 6 6 v6 q0 6 -6 6 h-12" fill="#b9b6c8" ${O}/>
      <rect x="128" y="62" width="144" height="70" rx="12" fill="#c9c6d8" ${O}/>
      <ellipse cx="200" cy="62" rx="76" ry="11" fill="#e9e6f4" ${O}/>
      <circle cx="200" cy="50" r="7" fill="${INK}"/>
      <!-- the sign is an HTML tag -->
      <rect x="108" y="84" width="186" height="32" rx="16" fill="#ffc91f" ${O}/>
      <path d="M131 92 L121 100 L131 108 M263 110 L270 90 M274 92 L284 100 L274 108" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="202" y="106" font-family="Cairo" font-weight="900" font-size="16" fill="${INK}" text-anchor="middle" direction="rtl" textLength="112" lengthAdjust="spacingAndGlyphs">كشري عم حسين</text>
      <!-- the bowl building -->
      <path d="M86 128 H314 Q310 214 200 214 Q90 214 86 128 Z" fill="#fff" ${O}/>
      <path d="M88 140 H312" stroke="#ef4444" stroke-width="10"/>
      <path d="M86 128 H314" ${O}/>
      <rect x="182" y="160" width="36" height="54" rx="16" fill="#7a4a2c" ${O}/>
      <circle cx="210" cy="190" r="3" fill="${INK}"/>
      <rect x="112" y="156" width="46" height="30" rx="8" fill="${lit ? "#ffe08a" : "#8ecbff"}" ${O}/>
      <rect x="242" y="156" width="46" height="30" rx="8" fill="${lit ? "#ffe08a" : "#8ecbff"}" ${O}/>
    </g>`;

  const loadingRoad = (night) => `
    <rect x="-6" y="212" width="412" height="22" rx="11" fill="${night ? "#2b2540" : "#fff"}" ${O}/>
    <rect x="0" y="217" width="0" height="12" rx="6" fill="#ffc91f"><animate attributeName="width" values="0;400;400" keyTimes="0;.8;1" dur="5s" repeatCount="indefinite"/></rect>`;

  function webWorld(mode = "day", opts = {}) {
    const night = mode === "night", dawn = mode === "dawn";
    return `
    <svg class="scene" viewBox="0 0 400 236" preserveAspectRatio="${opts.fit || "xMidYMid slice"}">
      <rect width="400" height="236" fill="${SKY[mode]}"/>
      ${dawn ? `<rect y="120" width="400" height="60" fill="#ffc4dc"/><rect y="160" width="400" height="80" fill="#ffe08a"/>` : ""}
      ${night
        ? ["<", ">", "/", "<", ">", "{", "}", "/"].map((g, i) => `<text class="twinkle" style="animation-delay:${i * 0.35}s" x="${20 + i * 48}" y="${24 + (i % 3) * 22}" font-family="Mono, monospace" font-weight="700" font-size="16" fill="#ffe08a" direction="ltr">${g}</text>`).join("") +
          `<path d="M352 18 a20 20 0 1 0 14 34 a16 16 0 1 1 -14 -34 Z" fill="#ffe08a" ${O} stroke-width="4"/>`
        : `<g class="spin" style="transform-origin:${dawn ? "200px 150px" : "352px 34px"}"><circle cx="${dawn ? 200 : 352}" cy="${dawn ? 150 : 34}" r="${dawn ? 46 : 20}" fill="#ffc91f" ${O}/><circle cx="${dawn ? 200 : 352}" cy="${dawn ? 150 : 34}" r="${dawn ? 58 : 29}" fill="none" stroke="${INK}" stroke-width="4" stroke-dasharray="7 9"/></g>
           ${cloud(30, 40, 1)}${cloud(250, 30, 0.8)}${dawn ? "" : cursorBird(140, 20, 0.9) + cursorBird(165, 34, 0.7)}`}
      ${browserHouse(6, 104, 74, 108, "#ff9cc2", night)}
      ${browserHouse(322, 96, 72, 116, "#8b6bff", night)}
      ${kosharyShop(night)}
      ${loadingRoad(night)}
      ${opts.people ? `${person(64, 186, 0.62, "#6fe08a", INK)}${person(332, 188, 0.62, "#ffc91f", "#5a3a22")}${person(360, 192, 0.58, "#f5a524", INK)}` : ""}
    </svg>`;
  }

  window.__comicArt = { webWorld, I, Y, H, O, INK };   // shared with cover-options.html

  const ART = (n, alt) => `<img class="art" src="../../assets/story/panels/${n}.png" alt="${alt}">`;
  const SND = (window.SFX || { play() {}, flip() {}, hiss() {}, ringStart() {}, ringStop() {}, ringBurst() {} });
  const page1 = { answered: false };   // the phone keeps ringing until the call is answered

  /* ---------- reader state (name), kept between visits ---------- */
  const ST = Object.assign({ name: "" }, JSON.parse(localStorage.getItem("sd3-comic") || "{}"));
  const save = () => (localStorage.setItem("sd3-comic", JSON.stringify(ST)), localStorage.setItem("sd3:name", ST.name));
  const paint = () => document.querySelectorAll("[data-name]").forEach((e) => (e.textContent = ST.name || "بطل"));
  setTimeout(paint, 0);
  const NAME = `<bdi data-name>${ST.name || "بطل"}</bdi>`;
  const stops = [[90, 78], [72, 62], [52, 74], [32, 62], [14, 44], [34, 24], [58, 30], [80, 18]];

  /* ---------- 6 pages ---------- */
  /* ---------- comic building blocks (story v3) ---------- */
  const B = (who, txt, side = "r") => `<div class="bub flowbub t-${side}"><span class="who">${who}</span>${txt}</div>`;
  const B2 = (a, b) => `<div class="twobubs">${B(...a)}${B(...b)}</div>`;
  const CAPT = (t) => `<div class="cap">${t}</div>`;
  const HOOK = (t) => `<div class="pnl hook">${t}</div>`;
  /* a picture panel: top = caption/bubbles above the picture, extra = anything after, cls = "hot" (hover rings the phone) / "likes" */
  const P = (img, alt, top = "", extra = "", cls = "") => `<div class="pnl photo ${cls}">${top}${ART(img, alt)}${extra}${cls === "hot" ? `<span class="hot-hint">${I.phone}</span>` : ""}</div>`;
  /* the phone that only rings when you hover / tap it */
  const HOTPHONE = () => `
    <div class="hotphone inset burst-pink" role="button" aria-label="التليفون بيرن">
      <span class="vib v1"></span><span class="vib v2"></span><span class="vib v3"></span><span class="vib v4"></span>
      <svg viewBox="0 0 200 170" class="hp">${phone(100, 100, 1.15, false)}</svg>
      <div class="sfx white rr">ترررن!</div>
    </div>`;
  /* page 4: Hussein's phone gallery — the old photo is still going around */
  const OLDPHOTOS = () => `
    <div class="pnl gallery" style="background-color:var(--sky-soft)">
      <div class="cap" style="position:static;align-self:flex-start">على موبايل الزباين…</div>
      <div class="g-row">
        <div class="g-ph old"><span class="g-tag">قديمة</span><div class="g-t">منيو</div><div class="g-p">الكبير <b>45</b></div></div>
        <div class="g-ph new"><span class="g-tag">جديدة</span><div class="g-t">منيو</div><div class="g-p">الكبير <b>50</b></div></div>
      </div>
      <div class="g-msg">${I.phone} «شوف الصورة دي: الكبير بـ45!» 🙄</div>
    </div>`;
  /* page 7: x-ray view of a news page — hover a part to light its name */
  const XRAY = () => `
    <div class="pnl xray2">
      <div class="lp-bub xr-bub">بص جوه الصفحة… كل حتة ليها <b>اسم</b>!</div>
      <div class="xr-page"><div class="xr-url"><i></i><i></i><i></i><span>jareeda.news</span></div>
        <div class="part p-h1"><div class="lbl"><code class="tg">&lt;h1&gt;</code><span>العنوان الرئيسي</span></div><div class="txt">الكشري أكلة الموسم!</div></div>
        <div class="part p-h2"><div class="lbl"><code class="tg">&lt;h2&gt;</code><span>عنوان فرعي</span></div><div class="txt">طابور قدام محل عم حسين</div></div>
        <div class="part p-p"><div class="lbl"><code class="tg">&lt;p&gt;</code><span>فقرة: الكلام العادي</span></div><div class="txt">من الصبح والناس واقفة مستنية طبق الكشري.</div></div>
      </div>
    </div>`;
  /* page 8: what Yehia wrote on the napkin */
  const NAPKIN = () => `
    <div class="pnl napkin">
      <div class="nk-line"><code class="mini">h1</code><span class="nk-h1">كشري عم حسين</span></div>
      <div class="nk-line"><code class="mini">h2</code><span class="nk-h2">المنيو</span></div>
      <div class="nk-line"><code class="mini">p</code><span class="nk-p">الكبير <s>45</s> <b>50</b></span></div>
    </div>`;
  /* ---------- Mickey-style panels (v4): the picture fills the panel, bubbles sit ON the picture ---------- */
  const AR = { s1_web_street: 1.787, s1_old_shop: 1.327, p1_hussein_phone: 1.327, s2_queue: 1.327, s2_ladle_ear: 1, s2_exhausted: 1.327, h2_idea: 1.787,
    s3_photo_menu: 1.327, s3_posting: 1, s3_relax: 1.327, h3_lentils: 1.787, s4_cross_price: 1.327, p1_hussein_tired: 1, s4_customer_phone: 1, s4_holding_head: 1, h4_door: 1.787,
    p2_yehia_enters: 1.787, s5_show_phone: 1.327, s5_yehia_smile: 1, h5_confused: 1.787, s6_printed_sign: 1.327, s6_letter_board: 1.327, s6_lightbulb: 1,
    s7_xray_glasses: 1.327, h7_html: 1.787, s8_napkin: 1.327, p2_hussein_asks: 1, s8_hug: 1.327, h8_point_reader: 1.787, p5_together: 1.787, s10_month_later: 1.787, s10_highfive: .753, s7_talk: 1.787, p3_hussein_texting: 1, p3_night_desk: 1.787, p3_yehia_realizes: 1, s7_amazed: 1 };
  /* things drawn on a picture; every x / y / w is a % of the picture itself
     ["b", text, x, y, w, [tailX, tailY], kind]  speech bubble (kind: "tel" = voice from a phone, "shout")
     ["n", text, x, y, w]                         narration box
     ["w", text, x, y, rotate, size, colour]       sound word */
  function over(items, ar) {
    return items.map(([k, txt, x, y, a, b, c]) => {
      if (k === "s") return `<div class="shopsign" style="left:${x}%;top:${y}%;width:${a}%">${txt}</div>`;
      if (k === "n") return `<div class="nb" style="left:${x}%;top:${y}%;width:${a}%">${txt}</div>`;
      if (k === "w") return `<div class="sw" style="left:${x}%;top:${y}%;--r:${a}deg;--s:${b};--c:${c || "#ff4d4d"}">${txt}</div>`;
      let tail = "";
      if (b) {
        const cx = x + a / 2, cy = y + 4, dx = (b[0] - cx) * ar, dy = b[1] - cy, L = Math.hypot(dx, dy) || 1, hw = 2.6;
        const px = (-dy / L) * hw / ar, py = (dx / L) * hw;
        tail = `<svg class="tail ${c || ""}" data-t="${b[0]},${b[1]}" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="${cx + px},${cy + py} ${cx - px},${cy - py} ${b[0]},${b[1]}"/></svg>`;
      }
      return `${tail}<div class="sb ${c || ""}" style="left:${x}%;top:${y}%;width:${a}%">${txt}</div>`;
    }).join("");
  }
  const M = (img, alt, items = [], o = {}) => ({ ar: o.lay || AR[img], html:
    `<div class="pnl mk ${o.cls || ""}" style="--ar:${AR[img]};--ox:${(o.ox ?? 50) / 100};--oy:${(o.oy ?? 35) / 100}"><div class="mk-in${o.flip ? " flip" : ""}">${ART(img, alt)}${over(items, AR[img])}</div>${o.extra || ""}</div>` });
  const XP = (html, ar) => ({ ar, html });
  /* rows of panels; each row's height follows the pictures' own shapes so they are barely cropped */
  const PAGE = (rows, extra = "") => {
    const hs = rows.map((r) => 1 / r.reduce((t, q) => t + q.ar, 0));
    return `<div class="pg mkpage" style="grid-template-rows:${hs.map((h) => (h * 10).toFixed(3) + "fr").join(" ")}${extra ? " auto" : ""}">${rows.map((r) => r.length === 1 ? r[0].html
      : `<div class="mrow" style="grid-template-columns:${r.map((q) => q.ar + "fr").join(" ")}">${r.map((q) => q.html).join("")}</div>`).join("")}${extra}</div>`;
  };
  /* keep every bubble inside the part of the picture you can actually see, and aim its tail from the bubble's centre */
  function fitBubbles(pg) {
    pg.querySelectorAll(".pnl.mk").forEach((pn) => {
      const inn = pn.querySelector(".mk-in"), W = inn.offsetWidth, Hh = inn.offsetHeight;
      if (!W || !Hh) return;
      const vx0 = -inn.offsetLeft, vy0 = -inn.offsetTop, vx1 = vx0 + pn.clientWidth, vy1 = vy0 + pn.clientHeight, m = pn.clientWidth * .025;
      inn.querySelectorAll(".sb, .nb").forEach((b) => {
        b.style.translate = "";
        const l = b.offsetLeft, t = b.offsetTop, w = b.offsetWidth, h = b.offsetHeight;
        let dx = 0, dy = 0;
        if (l < vx0 + m) dx = vx0 + m - l; if (l + w + dx > vx1 - m) dx = vx1 - m - l - w;
        if (t < vy0 + m) dy = vy0 + m - t; if (t + h + dy > vy1 - m) dy = vy1 - m - t - h;
        b.style.translate = `${dx}px ${dy}px`;
        const tail = b.previousElementSibling;
        if (tail && tail.classList.contains("tail")) {
          const [tx, ty] = tail.dataset.t.split(",").map(Number);
          const cx = l + dx + w / 2, cy = t + dy + h / 2, X = tx / 100 * W, Y = ty / 100 * Hh;
          const vx = X - cx, vy = Y - cy, D = Math.hypot(vx, vy) || 1, ux = vx / D, uy = vy / D;
          const edge = Math.min(Math.abs(w / 2 / (ux || 1e-6)), Math.abs(h / 2 / (uy || 1e-6)));
          const len = Math.min(D, edge + Math.min(W, Hh) * .085);          // a short tail: it points, it does not reach the face
          const ex = cx + ux * len, ey = cy + uy * len, bw = Math.min(w, h) * .2;
          const p = (x, y) => `${(x / W * 100).toFixed(2)},${(y / Hh * 100).toFixed(2)}`;
          tail.querySelector("polygon").setAttribute("points", `${p(cx - uy * bw, cy + ux * bw)} ${p(cx + uy * bw, cy - ux * bw)} ${p(ex, ey)}`);
        }
      });
    });
  }
  const fitAll = () => document.querySelectorAll(".pg.mkpage").forEach(fitBubbles);
  window.addEventListener("resize", () => setTimeout(fitAll, 250));
  if (document.fonts) document.fonts.ready.then(() => setTimeout(fitAll, 50));
  setTimeout(fitAll, 300);
  /* page 6: a real page — change ONE word, and every phone shows the new price at once */
  const LIVEPAGE = () => {
    const num = `<span class="lp-num"><span class="old">45</span><span class="new">50</span></span>`;
    return `<div class="pnl livepage">
      <div class="lp-bub">إنما الصفحة الحقيقية: تغيّر <b>كلمة واحدة</b>… والكل يشوف الجديد على طول!</div>
      <div class="lp-page"><div class="lp-url"><i></i><i></i><i></i></div>
        <div class="lp-body"><div class="lp-h">كشري عم حسين</div><div class="lp-p">الكبير ${num} جنيه<i class="lp-caret"></i></div></div></div>
      <div class="lp-arrows"><span></span><span></span><span></span></div>
      <div class="lp-phones">${[0, 1, 2].map((i) => `<div class="lp-ph" style="--d:${(i * .18).toFixed(2)}s"><div class="lp-sc"><b>كشري عم حسين</b><span>الكبير ${num}</span></div></div>`).join("")}</div>
    </div>`;
  };
  /* hover / tap toys */
  function bindToys(pg) {
    /* live page: plays when the camera reaches it, replays on hover */
    pg.querySelectorAll(".livepage").forEach((el) => {
      const play = () => { if (el._busy) return; el._busy = true; el.classList.remove("go"); void el.offsetWidth; el.classList.add("go");
        setTimeout(() => SND.play("key", { rate: 1.1 }), 700); setTimeout(() => SND.play("key", { rate: 1.25 }), 950); setTimeout(() => SND.play("sparkle", { vol: .5 }), 1700);
        setTimeout(() => (el._busy = false), 3200); };
      el.addEventListener("panelfocus", () => setTimeout(play, 600));
      el.addEventListener("mouseenter", play);
    });
    setTimeout(() => fitBubbles(pg), 60);
    const ring = (el) => { if (el._ringing) return; el._ringing = true; el.classList.add("ringing"); SND.ringBurst(.035); setTimeout(() => { el.classList.remove("ringing"); el._ringing = false; }, 1100); };
    /* only the phone itself rings: three rings by itself the first time you see it, then whenever you hover it */
    pg.querySelectorAll(".hotphone").forEach((el) => {
      el.addEventListener("mouseenter", () => ring(el)); el.addEventListener("click", (e) => { e.stopPropagation(); ring(el); });

    });
    pg.querySelectorAll(".pnl.likes").forEach((el) => el.addEventListener("mouseenter", () => { el.classList.remove("burst-on"); void el.offsetWidth; el.classList.add("burst-on"); SND.play("sparkle"); }));
    pg.querySelectorAll(".xray2 .part").forEach((p, k) => p.addEventListener("mouseenter", () => SND.play("click", { rate: [1.25, 1, .8][k] })));
  }


  /* ================= System Design live panels (they play when the camera reaches them, replay on hover) ================= */
  /* page 3: the «اطلب» button that sends the order nowhere */
  const ORDERBTN = () => `<div class="pnl livebtn">
      <div class="lp-bub">زرار «اطلب»… <b>بيبعت الأوردر لمين؟</b></div>
      <div class="lb-row">
        <div class="lp-page lb-phone"><div class="lp-url"><i></i><i></i><i></i></div>
          <div class="lp-body"><div class="lp-h">كشري عم حسين</div><div class="lb-p">الكبير 50 جنيه</div><span class="lb-btn">اطلب</span></div><span class="lb-tap"></span></div>
        <div class="lb-void">${[0, 1, 2].map((i) => `<span class="lb-tk" style="--d:${(i * .55).toFixed(2)}s">أوردر <b>؟</b></span>`).join("")}</div>
      </div>
      <div class="lb-count"><span>داسوا «اطلب»: <b class="c1">0</b></span><span class="no">وصل المحل: <b>0</b></span></div>
    </div>`;
  /* page 6: what Yehia draws on the napkin — the order goes to the counter, gets written down, a receipt comes back */
  const SDNAP = () => `<div class="pnl napkin sdnap">
      <div class="sn-hd">على المنديل:</div>
      <div class="sn-track">
        <span class="sn-line"></span>
        <div class="sn-st st-c"><span class="sn-dot c">${I.tap}</span><b>الموبايل</b><code>Client</code></div>
        <div class="sn-st st-s"><span class="sn-dot s">${I.bowl}</span><b>الكاونتر</b><code>Server</code></div>
        <div class="sn-st st-d"><span class="sn-dot d">${I.news}</span><b>الدفتر</b><code>Database</code></div>
        <span class="sn-tk"><b>أوردر</b><i class="go">رايح</i><i class="back">إيصال ✓</i></span>
      </div>
      <div class="sn-lbls"><span class="req">Request ←</span><span class="res">→ Response</span></div>
    </div>`;
  /* page 7: the line from the first customer to a million */
  const LINE = [["1", "أول زبون"], ["100", "الداتا لوحدها"], ["1K", "عرض فيسبوك"], ["10K", "فطار رمضان"], ["100K", "فرع إسكندرية"], ["500K", "وقعنا ساعة"], ["1M", "فيديو TikTok"], ["", "ليلة العيد"]];
  const MAP = () => `<div class="pnl flow mapp sdmap" style="background-color:var(--paper)">
      <div class="nb static">من <b>أول زبون</b>… لـ<b>مليون</b>. كل محطة مشكلة حقيقية، وليها حل هتجربه بإيدك.</div>
      <div class="map" style="flex:1;min-height:0">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${stops.map(([x, y]) => x + "," + y).join(" ")}" fill="none" stroke="#17131f" stroke-dasharray="3 2.4" vector-effect="non-scaling-stroke" style="stroke-width:3px"/></svg>
        ${stops.map(([x, y], i) => `<div class="stop ${i === 0 ? "now" : i === 7 ? "goal" : ""}" style="left:${x}%;top:${y}%">${i === 7 ? I.trophy : LINE[i][0]}<span class="stl">${LINE[i][1]}</span></div>`).join("")}
      </div>
    </div>`;
  function bindSD(pg, api, idx) {
    bindToys(pg, api, idx);
    pg.querySelectorAll(".livebtn").forEach((el) => {
      const c1 = el.querySelector(".c1");
      const play = () => { if (el._busy) return; el._busy = true; el.classList.remove("go"); void el.offsetWidth; el.classList.add("go");
        [300, 850, 1400].forEach((t) => setTimeout(() => SND.play("click", { rate: 1.2 }), t));
        let n = 0; const tick = setInterval(() => { n = Math.min(37, n + 2); c1.textContent = n; if (n >= 37) clearInterval(tick); }, 70);
        setTimeout(() => SND.play("bong", { vol: .6 }), 2700);
        setTimeout(() => (el._busy = false), 3400); };
      el.addEventListener("panelfocus", () => setTimeout(play, 600));
      el.addEventListener("mouseenter", play);
    });
    pg.querySelectorAll(".sdnap").forEach((el) => {
      const play = () => { if (el._busy) return; el._busy = true; el.classList.remove("go"); void el.offsetWidth; el.classList.add("go");
        SND.play("swipe", { vol: .5 }); setTimeout(() => SND.play("stamp", { vol: .6 }), 1500); setTimeout(() => SND.play("key"), 2600); setTimeout(() => SND.play("correct", { vol: .6 }), 4300);
        setTimeout(() => (el._busy = false), 4600); };
      el.addEventListener("panelfocus", () => setTimeout(play, 600));
      el.addEventListener("mouseenter", play);
    });
  }
  const done = () => { try { localStorage.setItem("sd3:intro", "1"); } catch (e) {} };

  window.COMIC = {
    title: "زحمة يا عم حسين",
    pages: [
      /* 0 — COVER */
      { num: false,
        html: `
        <div class="pg cover">
          <div class="rays"></div>
          <div class="mast"><span><span class="y">يحيى تك</span> كوميكس</span><span class="tag">العدد ٢ · System Design</span></div>
          <h1>زحمة يا<span>عم حسين!</span></h1>
          <div class="floaties" aria-hidden="true">
            ${[["Server", "y", 4, 13, 0], ["1M", "l", 80, 13, 1.2], ["Cache", "m", 3, 26, 2.1], ["DB", "p", 84, 26, .6]]
              .map(([t, c, x, y, d]) => `<button class="tagchip c-${c}" style="left:${x}%;top:${y}%;animation-delay:-${d}s" tabindex="-1">${t}</button>`).join("")}
          </div>
          <div class="heroes">
            <img class="hussein" src="${H("hold_koshary")}" alt="عم حسين" style="left:4%;height:86%">
            <img class="yehia" src="${Y("thumbs_up_v2")}" alt="يحيى" style="right:6%;height:74%">
          </div>
          <button class="plate-steam" aria-label="بخار الكشري" tabindex="-1">
            <svg viewBox="0 0 60 70"><path class="wisp" d="M14 66 q-9 -11 0 -22 q9 -11 0 -22 q-9 -11 0 -20"/><path class="wisp w2" d="M30 66 q-9 -11 0 -22 q9 -11 0 -22 q-9 -11 0 -20"/><path class="wisp w3" d="M46 66 q-9 -11 0 -22 q9 -11 0 -22 q-9 -11 0 -20"/></svg>
          </button>
          <label class="namecard">
            <span>مهندس الوردية:</span>
            <input class="nm-in" maxlength="16" placeholder="اكتب اسمك" autocomplete="off">
          </label>
          <div class="floor"><b>من أول زبون لمليون ← الشابتر ١</b></div>
        </div>`,
        init(pg) {
          const inp = pg.querySelector(".nm-in");
          inp.value = ST.name;
          inp.addEventListener("input", () => { ST.name = inp.value.trim(); save(); paint(); });
          inp.addEventListener("keydown", (e) => { e.stopPropagation(); SND.play("key", { rate: .9 + Math.random() * .3 }); if (e.key === "Enter") document.querySelector("#next").click(); });
          pg.querySelectorAll(".tagchip").forEach((c) => c.addEventListener("click", (e) => {
            e.stopPropagation(); c.classList.remove("boing"); void c.offsetWidth; c.classList.add("boing"); SND.play("boing", { rate: .85 + Math.random() * .5 });
          }));
          const steam = pg.querySelector(".plate-steam");
          steam.addEventListener("click", (e) => { e.stopPropagation(); steam.classList.remove("puff"); void steam.offsetWidth; steam.classList.add("puff"); SND.hiss(1.1); });
          pg.querySelectorAll(".heroes img").forEach((im) => im.addEventListener("click", () => { im.classList.remove("hop"); void im.offsetWidth; im.classList.add("hop"); SND.play("plop", { rate: 1.2 }); }));
          pg.addEventListener("mousemove", (e) => {
            const r = pg.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5;
            pg.querySelector(".floaties").style.transform = `translate(${dx * -14}px, ${dy * -10}px)`;
          });
        } },

      /* 1 — الموقع شغّال */
      { html: PAGE([
          [M("s10_month_later", "عم حسين مرتاح والتليفون بيرن", [["n", "من شهر… كشري عم حسين بقى ليه <b>موقع</b>.", 2, 2, 36], ["b", "الكبير بكام؟", 66, 14, 30, [86, 44], "tel"], ["b", "شوفه على <b>الموقع</b> يا فندم!", 26, 20, 32, [60, 36]]], { oy: 30 })],
          [M("s3_relax", "عم حسين بيشرب شاي", [["n", "الأسعار على الموقع… والتليفون هادي.", 50, 3, 46], ["n", "لحد ما الزباين عايزين حاجة جديدة…", 46, 82, 50]]),
           M("s2_queue", "طابور الزباين", [["b", "كل المطاعم بقت <b>أونلاين</b>!", 60, 3, 36, [72, 28]], ["b", "أونلاين؟! يعني إيه؟", 3, 3, 28, [17, 26]]])],
        ]), init: bindSD },

      /* 2 — التليفون مابيبطّلش */
      { html: PAGE([
          [M("p1_hussein_phone", "عم حسين بيرد على التليفون", [["b", "عايز 2 كشري… ينفع <b>أطلب من الموقع</b>؟", 60, 3, 38, [60, 22], "tel"], ["b", "لأ يا حبيبي، <b>كلّمني</b> أنا!", 3, 34, 34, [48, 42]]]),
           M("s2_ladle_ear", "عم حسين حاطط المغرفة على ودنه", [["b", "أيوه… 2 كشري… لأ 3… <b>مين معايا</b>؟!", 46, 4, 52, [40, 38]], ["w", "ترررن!", 58, 44, -10, .9]])],
          [M("h2_idea", "عم حسين جاتله فكرة", [["b", "<b>جاتلي فكرة!!</b>", 4, 8, 32, [50, 44], "shout"]], { oy: 30 })],
        ]), init: bindSD },

      /* 3 — فكرة عم حسين */
      { html: PAGE([
          [M("p3_hussein_texting", "عم حسين بيعدّل الصفحة على الموبايل", [["b", "هحط زرار <b>«اطلب»</b> في الصفحة… والناس تطلب لوحدها!", 2, 3, 52, [44, 34]]], { oy: 20 }), XP(ORDERBTN(), 1.15)],
          [M("s3_posting", "عم حسين مبسوط بالزرار", [["b", "خلاص! اطلبوا من <b>الموقع</b>!", 2, 60, 52, [30, 44]]], { cls: "likes" }),
           M("s2_exhausted", "عم حسين مستني", [["n", "يوم… يومين…", 62, 3, 34], ["b", "غريبة… <b>ولا أوردر</b> وصل؟!", 2, 5, 46, [22, 48]]])],
        ]), init: bindSD },

      /* 4 — فين الأوردرات؟ */
      { html: PAGE([
          [M("p1_hussein_tired", "عم حسين وزبون متعصب على التليفون", [["b", "أنا طالب من <b>امبارح</b>! فين الكشري؟!", 44, 2, 54, [80, 72], "tel"], ["b", "طالب منين يا حاج؟!", 52, 36, 46, [46, 56]]]),
           M("s4_holding_head", "عم حسين ماسك راسه", [["b", "الناس بتدوس «اطلب»… <b>والأوردرات بتروح فين؟!</b>", 50, 2, 48, [50, 40]], ["w", "ترررن!", 64, 30, 12, .85]])],
          [M("h4_door", "الباب بيتفتح ويحيى داخل", [["b", "سلام عليكم يا عم حسين!", 60, 3, 38, [60, 24]], ["w", "دينج!", 64, 16, -8, .75]])],
        ]), init: bindSD },

      /* 5 — يحيى يدخل */
      { html: PAGE([
          [M("p2_yehia_enters", "يحيى داخل المحل", [["b", "إيه يا عم حسين، مالك مهدود كده؟!", 24, 8, 34, [26, 38]]], { oy: 30 })],
          [M("s5_show_phone", "عم حسين بيوري يحيى الموبايل", [["b", "حطيت زرار <b>«اطلب»</b>، والناس بتدوس… <b>ومفيش ولا أوردر</b> بيوصل!", 2, 58, 64, [26, 46]]]),
           M("s5_yehia_smile", "يحيى بيبتسم", [["b", "فهمت… الزرار ده <b>بيبعت لمين</b>؟", 58, 3, 40, [66, 24]]])],
          [M("h5_confused", "عم حسين متلخبط", [["b", "بيبعت… لـ… <b>الموقع</b>؟!", 4, 18, 34, [50, 50]]], { oy: 40 })],
        ]), init: bindSD },

      /* 6 — البون بيروح فين؟ */
      { html: PAGE([
          [M("s8_napkin", "يحيى بيرسم على منديل", [["b", "الصفحة زي <b>المنيو اللي على الحيطة</b>: بتعرض بس… محدش واقف وراها يستلم.", 2, 2, 40, [37, 44]]]), XP(SDNAP(), 1.05)],
          [M("s7_talk", "عم حسين ويحيى بيتكلموا", [["b", "يعني محتاج حد <b>يستلم البون</b>؟", 56, 3, 40, [72, 36]], ["b", "أيوه: <bdi><b>Server</b></bdi> يستلمه… و<bdi><b>Database</b></bdi> يكتبه في دفتر مابيضيعش.", 4, 8, 44, [22, 38]]], { oy: 0 })],
          [M("s6_lightbulb", "عم حسين فهم", [["b", "يعني الأوردر <bdi><b>Request</b></bdi> رايح… و<bdi><b>Response</b></bdi> راجع بإيصال!", 46, 3, 52, [44, 40]]]),
           M("s8_hug", "عم حسين بيحضن يحيى", [["b", "بالظبط!", 66, 30, 26, [60, 26]], ["b", "حبيبي يا بشمهندس!", 2, 34, 32, [42, 28]]])],
        ]), init: bindSD },

      /* 7 — طب ولو كتروا؟ */
      { html: PAGE([
          [M("p2_hussein_asks", "عم حسين بيسأل", [["b", "طب ولو جالي <b>مليون زبون</b>؟", 2, 3, 56, [32, 42]]]),
           M("p3_yehia_realizes", "يحيى بيفكر", [["b", "مليون؟! ساعتها هتحصل <b>مشكلة ورا مشكلة</b>…", 2, 3, 56, [45, 36]]])],
          [XP(MAP(), 1.6)],
        ]), init: bindSD },

      /* 8 — دورك */
      { html: PAGE([
          [M("h8_point_reader", "يحيى بيشاور على القارئ", [["b", "بس المحل ده… <b>مش أنا</b> اللي هشغّله لوحدي!", 4, 10, 38, [56, 46]]], { oy: 30 })],
          [M("p5_together", "يحيى وعم حسين قدام المحل", [["s", "كشري عم حسين", 31, 6, 38], ["b", `<b>إنت</b> مهندس الوردية يا ${NAME}… وأنا معاك خطوة بخطوة!`, 64, 3, 34, [60, 40]], ["b", "مستنيك يا بشمهندس!", 3, 16, 28, [38, 40]]], { oy: 30, flip: true })],
        ]), init: bindSD },

      /* 9 — أول أوردر + يلا نبدأ */
      { html: PAGE([
          [M("p3_night_desk", "يحيى بالليل قدام اللابتوب", [["n", "وبالليل… <b>أول أوردر أونلاين</b> وصل!", 3, 4, 40], ["w", "دينج!", 70, 18, -8, .8]], { oy: 40 })],
          [M("s10_highfive", "يحيى وعم حسين بيضربوا كف في كف", [], { oy: 88, extra: `<div class="te-over">النهاية</div><div class="te-btn"><span class="te-sub">…ودي الوردية بتاعتك!</span><button class="start-btn">يلا نبدأ ←</button></div>` })],
        ]),
        onShow: done,
        init(pg, api, idx) {
          bindSD(pg, api, idx);
          pg.querySelector(".start-btn").addEventListener("click", () => {
            done(); SND.play("tada");
            const colors = ["#ffc91f", "#ff9cc2", "#8ecbff", "#6fe08a", "#8b6bff"];
            for (let k = 0; k < 60; k++) { const c = document.createElement("i"); c.className = "confetti"; c.style.left = Math.random() * 100 + "vw"; c.style.background = colors[k % 5]; c.style.animationDuration = 1.6 + Math.random() * 1.6 + "s"; document.body.appendChild(c); setTimeout(() => c.remove(), 3600); }
            document.querySelector(".endcard").classList.add("on");
          });
        } },
    ],
  };
})();
