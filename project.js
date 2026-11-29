// מצב עריכה (?edit בכתובת, נפתח מעמוד הניהול covers.html): העמוד נראה כמו באתר,
// ועליו כלים לעריכת הגריד. במצב הזה מדלגים על הכניסה, ההגדלה בלחיצה והסמן המיוחד
const EDIT_MODE = new URLSearchParams(location.search).has("edit");
if (EDIT_MODE) {
  const editorScript = document.createElement("script");
  editorScript.src = "admin-edit.js?v=" + (new URL(document.currentScript.src).searchParams.get("v") || Date.now());
  document.body.appendChild(editorScript);
}

// ===== כניסה לעמוד: 4 דימויים של הפרויקט עולים על המסך (כמו באתר crxtianhub.com) =====
// מסך שחור מעל העמוד. כל דימוי מתחיל כריבוע קטן בתחתית, עולה למקום שלו ונפתח,
// אחד אחרי השני. אחרי שכולם עלו, כל דימוי עף למקום שלו בעמוד והרקע השחור נעלם.
// לחיצה, גלילה או מקש מדלגים לשלב הזה.
// הדימויים: הדימוי הגדול של העמוד ו-3 הדימויים הראשונים שמתחתיו.
(function () {
  const projectPage = document.querySelector(".project-page");
  if (!projectPage || EDIT_MODE || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // הדימויים בעמוד שאליהם 4 הדימויים יעופו בסוף
  const targets = [...projectPage.querySelectorAll(".project-intro__image, .project-images__image")].slice(0, 4);
  const sources = targets.map(el => el.tagName === "VIDEO" ? el.getAttribute("poster") : el.getAttribute("src"));
  if (sources.length === 0) return;
  targets.forEach(img => img.removeAttribute("loading")); // שיהיו טעונים כשהדימויים מגיעים אליהם

  const entry = document.createElement("div");
  entry.className = "pw";
  entry.setAttribute("aria-hidden", "true");
  sources.forEach(function (src, index) {
    const item = document.createElement("figure");
    item.className = "pw__item";
    item.style.setProperty("--pw-index", index); // כל דימוי מתחיל קצת אחרי הקודם
    item.innerHTML = `<span class="pw__number">${String(index + 1).padStart(2, "0")}_</span>` +
                     `<img class="pw__image" src="${src}" alt="">`;
    entry.appendChild(item);
  });
  document.body.appendChild(entry);
  document.body.classList.add("is-entering");
  // פסים בצבע אחיד בקצוות של דימוי (למשל שוליים לבנים של כרטיס): חותכים אותם, כדי שכל ריבוע יהיה מלא
  entry.querySelectorAll(".pw__image").forEach(trimBorders);

  // כמה זמן עד שהדימוי האחרון סיים לעלות (המספרים מ-styles.css), ועוד רגע של עצירה
  const style = getComputedStyle(document.documentElement);
  const ms = name => parseFloat(style.getPropertyValue(name));
  const showFor = ms("--pw-entry-delay") + (sources.length - 1) * ms("--pw-entry-stagger") +
                  ms("--pw-entry-duration") + ms("--pw-hold");

  // כל דימוי עף מהמקום שלו במסך הכניסה למקום שלו בעמוד, והרקע השחור נעלם
  let done = false;
  function finish() {
    if (done) return;
    done = true;
    window.scrollTo(0, 0);
    document.body.classList.remove("is-entering");
    const items = [...entry.querySelectorAll(".pw__item")];
    const from = items.map(item => item.querySelector(".pw__image").getBoundingClientRect());
    const to = targets.map(img => img.getBoundingClientRect());
    const easing = style.getPropertyValue("--pw-fly-easing").trim();

    // FLIP: שמים כל דימוי ישר בגודל ובמקום של היעד, ואז מתחילים אותו
    // מהגודל והמקום שהיה בו (בעזרת transform ו-clip-path) ונותנים לו לחזור ליעד
    items.forEach(function (item, i) {
      const f = from[i], t = to[i];
      item.classList.add("is-flying");
      Object.assign(item.style, { left: t.left + "px", top: t.top + "px",
                                  width: t.width + "px", height: t.height + "px" });
      const scale = Math.max(f.width / t.width, f.height / t.height);
      const insetX = Math.max(0, (t.width - f.width / scale) / 2);
      const insetY = Math.max(0, (t.height - f.height / scale) / 2);
      const moveX = (f.left + f.width / 2) - (t.left + t.width / 2);
      const moveY = (f.top + f.height / 2) - (t.top + t.height / 2);
      item.animate([
        { transform: `translate(${moveX}px, ${moveY}px) scale(${scale})`,
          clipPath: `inset(${insetY}px ${insetX}px)` },
        { transform: "none", clipPath: "inset(0px 0px)" },
      ], { duration: ms("--pw-leave-duration"), easing, fill: "both" });
    });
    entry.classList.add("is-settling");
    setTimeout(() => entry.remove(), ms("--pw-leave-duration") + 50);
  }

  const timer = setTimeout(finish, showFor);
  const skip = () => { clearTimeout(timer); finish(); };
  entry.addEventListener("click", skip);
  window.addEventListener("wheel", skip, { once: true, passive: true });
  window.addEventListener("keydown", skip, { once: true });
})();

// ===== מפה קטנה של העמוד (minimap) =====
// בעמודי הפרויקטים: כשמתחילים לגלול, בפינה מופיעה גרסה קטנה של כל הדימויים בעמוד,
// ומסגרת לבנה מסמנת את מה שרואים עכשיו על המסך. לחיצה על המפה קופצת לאותו מקום.
// מתחת למפה יש כפתור "Next project" לפרויקט הבא.

const page = document.querySelector(".project-page");

// הסדר של עמודי הפרויקטים, כמו בגריד בעמוד הבית. "Next project" מוביל לבא אחריו
const PROJECT_ORDER = ["manyone", "modern-warfare", "hevel", "eat-and-drink", "sabra", "sela", "1984-2025", "poster-1", "vc-bezalel", "poster-3", "portrait", "poster-2", "lifta"];

// ===== לאן מוביל "Next project" (בפוטר ומתחת למפה) =====
// לפרויקט הבא לפי הסדר בגריד של עמוד הבית.
// אם נכנסו לעמוד מתוך קטגוריה בעמוד הבית (בכתובת יש ?category=...), מוביל לפרויקט הבא
// באותה קטגוריה. אם זה היה האחרון בקטגוריה, ממשיכים לפי הסדר הרגיל.
function setupNextProject() {
  const current = location.pathname.split("/").pop().replace(".html", "");
  const category = new URLSearchParams(location.search).get("category");
  // אותו מספר גרסה כמו בקישור ל-project.js, כדי שהדפדפן יטען את העמוד הבא בגרסה החדשה
  const versionMatch = (document.querySelector('script[src*="project.js"]') || {}).src?.match(/v=([^&]+)/);
  const version = versionMatch ? versionMatch[1] : "";

  // projects: רשימה של { slug, categories } לפי הסדר בעמוד הבית
  function pointLinks(projects) {
    const index = projects.findIndex(p => p.slug === current);
    let next = null, keepCategory = false;
    if (category) {
      next = projects.slice(index + 1).find(p => p.categories.includes(category));
      keepCategory = !!next;
    }
    if (!next) next = projects[(index + 1) % projects.length];
    if (!next) return;
    const params = new URLSearchParams();
    if (version) params.set("v", version);
    if (keepCategory) params.set("category", category);
    const href = next.slug + ".html" + (params.toString() ? "?" + params : "");
    document.querySelectorAll(".site-footer__next").forEach(link => { link.href = href; });
  }

  // קודם לפי הרשימה שבקוד, ואז לפי עמוד הבית עצמו (שם הסדר והקטגוריות הכי עדכניים)
  pointLinks(PROJECT_ORDER.map(slug => ({ slug, categories: [] })));
  fetch("./" + (version ? "?v=" + version : ""))
    .then(response => response.text())
    .then(function (html) {
      const home = new DOMParser().parseFromString(html, "text/html");
      const projects = [...home.querySelectorAll(".home-gallery__item")].map(item => ({
        slug: (item.getAttribute("href") || "").split(/[?#]/)[0].replace(".html", ""),
        categories: (item.dataset.categories || "").split(" ").filter(Boolean),
      })).filter(p => p.slug);
      if (projects.length) pointLinks(projects);
    })
    .catch(function () {});
}

if (page) {
  // בונים את המפה: עותק מוקטן של כל התוכן של העמוד
  const minimap = document.createElement("div");
  minimap.className = "minimap";
  minimap.setAttribute("aria-hidden", "true");

  const content = document.createElement("div");
  content.className = "minimap__content";
  const copy = page.cloneNode(true);
  copy.querySelectorAll("img").forEach(img => img.removeAttribute("loading"));
  // בעותק המוקטן סרטונים לא מתנגנים ולא נטענים: רואים רק את תמונת הפתיחה שלהם
  copy.querySelectorAll("video").forEach(function (video) {
    video.removeAttribute("autoplay");
    video.removeAttribute("data-autoplay");
    video.removeAttribute("src");
    video.preload = "none";
  });
  content.appendChild(copy);

  const frame = document.createElement("div");
  frame.className = "minimap__frame";

  minimap.appendChild(content);
  minimap.appendChild(frame);

  // המפה בפינה הימנית התחתונה. ("Next project" נמצא בפוטר: ראו setupNextProject למטה)
  const dock = document.createElement("div");
  dock.className = "project-dock";
  dock.appendChild(minimap);

  // מתחת למפה: מתג (טוגל) שמדליק ומכבה אותה (העיצוב מהפיגמה).
  // דולק = הריבוע הלבן מימין והמפה מופיעה. כבוי = הריבוע משמאל, אפור, והמפה נעלמת.
  // הבחירה נשמרת בדפדפן, כך שהיא נשארת גם בעמודים הבאים
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "minimap-toggle";
  toggle.innerHTML = '<span class="minimap-toggle__knob"></span>';
  // המתג עצמו יושב ישר בעמוד (לא בתוך הפאנל). בפאנל יש במקומו ריבוע ריק באותו גודל
  const toggleSpace = document.createElement("div");
  toggleSpace.className = "minimap-toggle-space";
  dock.appendChild(toggleSpace);
  let mapOn = true;
  try { mapOn = localStorage.getItem("minimap") !== "off"; } catch (e) {}
  function showMapState() {
    dock.classList.toggle("is-map-off", !mapOn);
    toggle.classList.toggle("is-off", !mapOn);
    toggle.setAttribute("aria-pressed", String(mapOn));
    toggle.setAttribute("aria-label", mapOn ? "hide page map" : "show page map");
    toggle.title = mapOn ? "hide map" : "show map";
  }
  toggle.addEventListener("click", function () {
    mapOn = !mapOn;
    try { localStorage.setItem("minimap", mapOn ? "on" : "off"); } catch (e) {}
    showMapState();
  });
  showMapState();
  document.body.appendChild(dock);
  document.body.appendChild(toggle);
  setupNextProject();

  // אחרי כמה פיקסלים של גלילה המפה מופיעה
  const SHOW_AFTER_SCROLL = 10;


  // הגובה הרגיל של המפה (מ-styles.css). בעמוד קצר המפה מתקצרת (ראו למטה)
  let fullMapHeight = minimap.clientHeight;
  window.addEventListener("resize", function () {
    minimap.style.height = "";
    fullMapHeight = minimap.clientHeight;
  });

  function updateMinimap() {
    const mapWidth = content.clientWidth; // העותק צר קצת מהמסגרת (כמו בפיגמה)
    const pageBox = page.getBoundingClientRect();
    const pageTop = pageBox.top + window.scrollY;

    // פי כמה המפה קטנה מהעמוד האמיתי
    const scale = mapWidth / pageBox.width;
    copy.style.width = pageBox.width + "px";
    copy.style.transform = `scale(${scale})`;

    // המסגרת: החלק של העמוד שרואים עכשיו על המסך
    const frameTop = (window.scrollY - pageTop) * scale;
    const frameHeight = window.innerHeight * scale;
    // עד איפה המסגרת יכולה להגיע (בסוף העמוד היא יורדת קצת מתחת לתמונות)
    const lastFrameBottom = (document.documentElement.scrollHeight - pageTop) * scale;
    const contentHeight = Math.max(pageBox.height * scale, lastFrameBottom);

    // בעמוד קצר המפה בגובה של מה שיש בה, כדי שלא יישאר רווח ריק בינה לבין המתג
    const mapHeight = Math.min(fullMapHeight, contentHeight);
    minimap.style.height = mapHeight + "px";

    // כשהעמוד ארוך מהמפה, המפה עצמה זזה כדי שהמסגרת תישאר בתוכה
    const maxShift = Math.max(0, contentHeight - mapHeight);
    const shift = Math.min(maxShift, Math.max(0, frameTop - (mapHeight - frameHeight) / 2));
    content.style.transform = `translateY(${-shift}px)`;
    frame.style.transform = `translateY(${frameTop - shift}px)`;
    frame.style.height = frameHeight + "px";

    dock.classList.toggle("is-visible", window.scrollY > SHOW_AFTER_SCROLL);
    toggle.classList.toggle("is-visible", window.scrollY > SHOW_AFTER_SCROLL);
    minimap.dataset.scale = scale;
    minimap.dataset.shift = shift;
  }

  // לחיצה על המפה: גוללים כך שהמקום שנלחץ יהיה באמצע המסך
  minimap.addEventListener("click", function (event) {
    const scale = Number(minimap.dataset.scale);
    const shift = Number(minimap.dataset.shift);
    const clickY = event.clientY - minimap.getBoundingClientRect().top + shift;
    const pageTop = page.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: pageTop + clickY / scale - window.innerHeight / 2, behavior: "smooth" });
  });

  window.addEventListener("scroll", updateMinimap, { passive: true });
  window.addEventListener("resize", updateMinimap);
  window.addEventListener("load", updateMinimap); // אחרי שכל הדימויים נטענו, העמוד באורך הסופי
  updateMinimap();
}

// ===== חיתוך פסים אחידים בקצוות של דימוי (לבן, שחור או כל צבע אחיד) =====
// בודקים כל צד: כל עוד השורה / העמודה כמעט כולה באותו צבע כמו הפינה, היא פס ולא חלק מהתמונה.
// חותכים עד 15% מכל צד לכל היותר, ומחליפים את הדימוי בגרסה החתוכה
function trimBorders(img) {
  function trim() {
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) return;
    const scale = Math.min(1, 300 / Math.max(w, h)); // בודקים על גרסה קטנה (מהיר)
    const sw = Math.max(1, Math.round(w * scale)), sh = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = sw; canvas.height = sh;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, sw, sh);
    let data;
    try { data = ctx.getImageData(0, 0, sw, sh).data; } catch (e) { return; }
    const px = (x, y) => { const i = (y * sw + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
    const corner = px(0, 0);
    const near = c => Math.abs(c[0] - corner[0]) + Math.abs(c[1] - corner[1]) + Math.abs(c[2] - corner[2]) < 60;
    const rowIsBorder = y => { let n = 0; for (let x = 0; x < sw; x++) if (near(px(x, y))) n++; return n > sw * 0.9; };
    const colIsBorder = x => { let n = 0; for (let y = 0; y < sh; y++) if (near(px(x, y))) n++; return n > sh * 0.9; };
    const maxX = Math.floor(sw * 0.15), maxY = Math.floor(sh * 0.15);
    let left = 0, right = 0, top = 0, bottom = 0;
    while (left < maxX && colIsBorder(left)) left++;
    while (right < maxX && colIsBorder(sw - 1 - right)) right++;
    while (top < maxY && rowIsBorder(top)) top++;
    while (bottom < maxY && rowIsBorder(sh - 1 - bottom)) bottom++;
    if (left + right + top + bottom === 0) return;
    // חותכים מהתמונה המלאה (באיכות מלאה), עם עוד פיקסל ליתר ביטחון
    const pad = side => side ? side + 1 : 0; // צד שיש בו פס: עוד פיקסל ליתר ביטחון
    const sx = pad(left) / scale, sy = pad(top) / scale;
    const cw = w - sx - pad(right) / scale, ch = h - sy - pad(bottom) / scale;
    if (cw < w * 0.5 || ch < h * 0.5) return;
    const out = document.createElement("canvas");
    out.width = Math.round(cw); out.height = Math.round(ch);
    out.getContext("2d").drawImage(img, sx, sy, cw, ch, 0, 0, out.width, out.height);
    img.src = out.toDataURL("image/jpeg", 0.9);
  }
  if (img.complete && img.naturalWidth) trim(); else img.addEventListener("load", trim, { once: true });
}

// ===== הכפתורים של דימוי פתוח (משותף לדימוי הגדול ולפיד) =====
// (Close) למעלה מימין, כמו בחלון ה-info. למטה באמצע: חץ לקודם, המספר (07 / 20) וחץ לבא
function addViewerControls(viewer, onPrev, onNext, onClose) {
  const controls = document.createElement("div");
  controls.className = "viewer-controls";
  controls.innerHTML =
    '<button class="viewer-close" type="button">(Close)</button>' +
    '<div class="viewer-bar">' +
      '<button class="viewer-arrow viewer-arrow--prev" type="button" aria-label="previous"><img src="images/arrow-right.png" alt=""></button>' +
      '<span class="viewer-count"></span>' +
      '<button class="viewer-arrow viewer-arrow--next" type="button" aria-label="next"><img src="images/arrow-right.png" alt=""></button>' +
    '</div>';
  viewer.appendChild(controls);
  const press = action => event => { event.stopPropagation(); action(); };
  controls.querySelector(".viewer-close").addEventListener("click", press(onClose));
  controls.querySelector(".viewer-arrow--prev").addEventListener("click", press(onPrev));
  controls.querySelector(".viewer-arrow--next").addEventListener("click", press(onNext));
  // למטה: איזה דימוי זה מתוך כמה, למשל 07/20
  const count = controls.querySelector(".viewer-count");
  const two = n => String(n).padStart(2, "0");
  return function setCount(index, total) {
    count.innerHTML = total > 1 ? `${two(index + 1)}<span class="viewer-count__slash">/</span>${two(total)}` : "";
  };
}

// ===== זום בשתי אצבעות על דימוי פתוח (טלפון) =====
// רק הדימוי גדל (עד פי 5), לא כל האתר. כשהוא מוגדל, אצבע אחת מזיזה אותו.
// מקטינים חזרה עד הסוף = הוא חוזר למקום. בדימוי הבא (או בסגירה) הזום מתאפס
function enablePinch(viewer, getTarget) {
  let scale = 1, x = 0, y = 0, start = null, usedTwoFingers = false;
  const apply = () => { getTarget().style.transform = scale === 1 ? "" : `translate(${x}px, ${y}px) scale(${scale})`; };
  const distance = touches => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  const middle = touches => ({ x: (touches[0].clientX + touches[1].clientX) / 2, y: (touches[0].clientY + touches[1].clientY) / 2 });

  viewer.addEventListener("touchstart", function (event) {
    if (event.touches.length === 2) {
      usedTwoFingers = true;
      start = { d: distance(event.touches), s: scale, m: middle(event.touches), x, y };
      getTarget().classList.add("is-pinching");
    } else if (event.touches.length === 1) {
      usedTwoFingers = false;
      start = scale > 1 ? { px: event.touches[0].clientX, py: event.touches[0].clientY, x, y } : null;
    }
  }, { passive: true });
  viewer.addEventListener("touchmove", function (event) {
    if (!start) return;
    event.preventDefault();
    if (event.touches.length === 2 && start.d) {
      const m = middle(event.touches);
      scale = Math.min(5, Math.max(1, start.s * distance(event.touches) / start.d));
      x = start.x + (m.x - start.m.x);
      y = start.y + (m.y - start.m.y);
    } else if (event.touches.length === 1 && start.px !== undefined) {
      x = start.x + (event.touches[0].clientX - start.px);
      y = start.y + (event.touches[0].clientY - start.py);
    }
    apply();
  }, { passive: false });
  viewer.addEventListener("touchend", function (event) {
    if (event.touches.length) return;
    start = null;
    getTarget().classList.remove("is-pinching");
    if (scale < 1.05) { scale = 1; x = 0; y = 0; apply(); }
  });
  viewer.addEventListener("gesturestart", event => event.preventDefault()); // אייפון: לא להגדיל את כל העמוד
  return {
    reset() { scale = 1; x = 0; y = 0; apply(); },
    busy: () => scale > 1 || usedTwoFingers, // אז החלקה ונגיעה לא מעבירות דימוי
  };
}

// ===== לחיצה על דימוי: הוא נפתח בגדול על כל המסך =====
// הדימוי נפתח בדיוק עם החיתוך שיש לו בעמוד (אותה צורה, אותו זום ואותה הטיה),
// רק גדול, על רקע שחור. כשהוא פתוח מדפדפים בין כל הדימויים של העמוד:
// לחיצה על הצד הימני של המסך = הדימוי הבא, על הצד השמאלי = הקודם (וגם החיצים במקלדת,
// או החלקה הצידה בטלפון). לחיצה על הרקע השחור, Esc או גלילה סוגרים
(function () {
  const projectPage = document.querySelector(".project-page");
  if (!projectPage || EDIT_MODE) return;

  const viewer = document.createElement("div");
  viewer.className = "image-viewer";
  viewer.innerHTML = '<div class="image-viewer__box"><img class="image-viewer__image" alt=""></div>';
  document.body.appendChild(viewer);
  const viewerBox = viewer.querySelector(".image-viewer__box");
  const viewerImage = viewer.querySelector("img");

  // כל הדימויים בעמוד, לפי הסדר (בלי סרטונים, שמתנגנים במקום)
  const images = [...projectPage.querySelectorAll(".project-intro__image, .project-images__image")]
    .filter(el => el.tagName === "IMG" && !el.closest(".minimap") && !el.closest(".project-feed"));
  let currentIndex = 0;

  function open(img) {
    currentIndex = Math.max(0, images.indexOf(img));
    // הצורה של המשבצת בעמוד (או של הדימוי עצמו, אם אין לו משבצת)
    const slot = img.closest(".tile, .project-intro__frame") || img;
    const box = slot.getBoundingClientRect();
    viewerBox.style.setProperty("--viewer-ratio", box.width / box.height);
    viewerImage.src = img.tagName === "VIDEO" ? img.poster : (img.currentSrc || img.src); // סרטון: תמונת הפתיחה שלו
    viewerImage.style.cssText = img.style.cssText;                // אותו חיתוך, זום והטיה (--dx, --dy, --rot, --zoom)
    setCount(currentIndex, images.length);
    pinch.reset();
    viewer.classList.add("is-open");
  }

  function close() {
    viewer.classList.remove("is-open");
  }

  // מעבר לדימוי הבא (+1) או הקודם (-1). אחרי האחרון חוזרים לראשון
  function step(direction) {
    if (!images.length) return;
    open(images[(currentIndex + direction + images.length) % images.length]);
  }
  const setCount = addViewerControls(viewer, () => step(-1), () => step(1), close);
  const pinch = enablePinch(viewer, () => viewerBox);

  projectPage.querySelectorAll(".project-intro__image, .project-images__image").forEach(function (img) {
    if (img.closest(".project-feed")) return; // בפיד לחיצה פותחת את הפוסט (ראו למטה)
    img.addEventListener("click", function () {
      if (img.tagName === "VIDEO") {
        // סרטון: מתנגן בעמוד בלי סאונד (הדפדפנים לא מרשים סאונד לבד).
        // לחיצה ראשונה מדליקה את הסאונד, ואחר כך לחיצה עוצרת או מפעילה אותו
        if (img.muted && !img.paused) {
          img.muted = false;
          return;
        }
        if (img.paused) {
          img.muted = false;
          delete img.dataset.userPaused;
          img.play().catch(function () {});
        } else {
          img.dataset.userPaused = "true"; // שהקוד שמפעיל סרטונים לבד לא יפעיל אותו שוב
          img.pause();
        }
        return;
      }
      open(img);
    });
  });

  // לחיצה על הדימוי: צד ימין של המסך = הבא, צד שמאל = הקודם. לחיצה על הרקע: סגירה
  viewer.addEventListener("click", function (event) {
    if (swiped) { swiped = false; return; }
    if (!event.target.closest(".image-viewer__box")) { close(); return; }
    if (pinch.busy()) return; // מוגדל: נגיעה לא מעבירה דימוי
    step(event.clientX < window.innerWidth / 2 ? -1 : 1);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") close();
    if (!viewer.classList.contains("is-open")) return;
    if (event.key === "ArrowRight") step(1);
    if (event.key === "ArrowLeft") step(-1);
  });
  // בטלפון: החלקה שמאלה = הבא, החלקה ימינה = הקודם
  let touchX = null, swiped = false;
  viewer.addEventListener("touchstart", event => { touchX = event.touches[0].clientX; }, { passive: true });
  viewer.addEventListener("touchend", function (event) {
    if (touchX === null) return;
    const dx = event.changedTouches[0].clientX - touchX;
    touchX = null;
    if (pinch.busy()) return; // בזמן זום: אצבע אחת מזיזה את הדימוי, לא מעבירה
    if (Math.abs(dx) > 40) { swiped = true; step(dx < 0 ? 1 : -1); setTimeout(() => { swiped = false; }, 400); }
  });
  window.addEventListener("wheel", close, { passive: true });
})();

// ===== סידור שורות בטקסט של הפרויקט =====
// אף פעם לא נשארת מילה לבד בשורה, והשורות מתחלפות כמה שאפשר: קצרה, ארוכה, קצרה, ארוכה.
// הסידור מחושב מחדש בכל גודל מסך (גם בטלפון).
(function () {
  const SHORT_LINE = 0.72; // שורה "קצרה" היא בערך 72% מהרוחב
  const blocks = [...document.querySelectorAll(".project-intro__description")];
  if (!blocks.length || EDIT_MODE) return; // במצב עריכה הטקסט נשאר כמו שהוא, כדי שאפשר יהיה לערוך אותו

  // שומרים את המילים המקוריות של כל טקסט (בלי שבירות שורה ידניות). שורת הקרדיט נשארת כמו שהיא
  blocks.forEach(function (block) {
    const credit = block.querySelector(".project-intro__credit");
    if (credit) credit.remove();
    // רווחים בתוך תגיות (למשל <span class="text-arabic" lang="ar">) מוחלפים זמנית בסימן מיוחד,
    // כדי שהתגית לא תתפרק לכמה "מילים"
    block.dataset.words = JSON.stringify(
      block.innerHTML.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, tag => tag.replace(/\s+/g, "\u0001"))
        .trim().split(/\s+/).filter(Boolean));
    block.credit = credit;
  });

  function balance(block) {
    const words = JSON.parse(block.dataset.words);
    const maxWidth = block.clientWidth - 2;

    // מודדים כל מילה ואת הרווח, באותו פונט של הטקסט
    const probe = document.createElement("span");
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap";
    block.appendChild(probe);
    const html = text => text.replace(/\u0001/g, " "); // הרווחים בתוך התגיות חוזרים
    const width = words.map(w => { probe.innerHTML = html(w); return probe.getBoundingClientRect().width; });
    probe.innerHTML = "a&nbsp;a"; const withSpace = probe.getBoundingClientRect().width;
    probe.innerHTML = "aa"; const space = withSpace - probe.getBoundingClientRect().width;
    probe.remove();

    const lineWidth = (i, j) => width.slice(i, j).reduce((a, b) => a + b, 0) + space * (j - i - 1);

    // מחפשים את החלוקה הכי טובה לשורות: כל שורה לפחות 2 מילים ולא רחבה מהטקסט,
    // והשורות קרובות לסירוגין לאורך "קצר" ו"ארוך". הזיכרון (cache) לפי מיקום ושורה זוגית/אי־זוגית
    const n = words.length;
    const cache = new Map();
    function solve(i, lineNo) {
      const key = i * 2 + (lineNo % 2);
      if (cache.has(key)) return cache.get(key);
      if (i === n) return { cost: 0, breaks: [] };
      let result = { cost: Infinity, breaks: [] };
      for (let j = i + 2; j <= n; j++) {
        if (n - j === 1) continue;
        const w = lineWidth(i, j);
        if (w > maxWidth) break;
        const target = (lineNo % 2 === 0 ? SHORT_LINE : 1) * maxWidth;
        const cost = j === n ? 0 : Math.pow((target - w) / maxWidth, 2) * 100;
        const rest = solve(j, lineNo + 1);
        if (cost + rest.cost < result.cost) result = { cost: cost + rest.cost, breaks: [j, ...rest.breaks] };
      }
      cache.set(key, result);
      return result;
    }

    const { breaks, cost } = solve(0, 0);
    if (!isFinite(cost)) {                    // אם אי אפשר (טקסט קצר מאוד), רק מחברים את שתי המילים האחרונות
      block.innerHTML = html(words.slice(0, -1).join(" ") + "&nbsp;" + words[words.length - 1]);
    } else {
      let start = 0;
      block.innerHTML = breaks.map(end => {
        const line = html(words.slice(start, end).join(" "));
        start = end;
        return `<span class="balanced-line">${line}</span>`;
      }).join("");
    }
    if (block.credit) block.appendChild(block.credit);
  }

  const run = () => blocks.forEach(balance);
  document.fonts.ready.then(run);
  let timer;
  window.addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(run, 100); });
})();

// ===== הפעלה אוטומטית של סרטונים (כמו בעמוד הבית) =====
(function () {
  function playAllVideos() {
    document.querySelectorAll("video[autoplay]").forEach(function (video) {
      video.muted = true;
      if (video.paused && !video.dataset.userPaused) video.play().catch(function () {});
    });
  }
  playAllVideos();
  document.addEventListener("touchstart", playAllVideos, { once: true, passive: true });
  document.addEventListener("click", playAllVideos, { once: true });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) playAllVideos(); });
})();

// ===== פיד של סושיאל (Manyone וכו'): לחיצה על פוסט פותחת אותו בגדול, כמו באינסטגרם =====
// סרטון (data-video, או סרטון שמתנגן בפיד): מתנגן בגדול, עם סאונד. לחיצה עוצרת / מפעילה.
// קרוסלה (data-carousel = רשימת התמונות): עוברים בין התמונות בלחיצה על הצד הימני / השמאלי,
// בחיצים במקלדת או בהחלקה בטלפון, ולמטה יש פס התקדמות (פס לכל תמונה).
// תמונה רגילה: פשוט גדולה. לחיצה מחוץ לפוסט, Esc או גלילה סוגרים
(function () {
  const feed = document.querySelector(".project-page .project-feed");
  if (!feed || EDIT_MODE) return;

  const viewer = document.createElement("div");
  viewer.className = "feed-viewer";
  viewer.innerHTML = '<div class="feed-viewer__post"><div class="feed-viewer__media"></div><div class="feed-viewer__bars"></div></div>';
  document.body.appendChild(viewer);
  const post = viewer.querySelector(".feed-viewer__post");
  const mediaBox = viewer.querySelector(".feed-viewer__media");
  const bars = viewer.querySelector(".feed-viewer__bars");
  const POST_RATIO = 455 / 568;
  let slides = [], slide = 0, video = null;

  // הגודל של הפוסט: הכי גדול שנכנס במסך, בצורה של התמונה / הסרטון
  const setRatio = ratio => post.style.setProperty("--post-ratio", ratio || POST_RATIO);

  function open(figure) {
    pinch.reset();
    const media = figure.querySelector(".project-images__image");
    const carousel = (figure.dataset.carousel || "").split(",").map(s => s.trim()).filter(Boolean);
    const videoSrc = figure.dataset.video || (media.tagName === "VIDEO" ? media.getAttribute("src") : "");
    mediaBox.innerHTML = "";
    bars.innerHTML = "";
    video = null;
    slides = [];
    if (carousel.length) {
      viewer.dataset.kind = "carousel";
      slides = carousel;
      slide = 0;
      carousel.forEach(() => bars.insertAdjacentHTML("beforeend", "<span></span>"));
      showSlide();
    } else if (videoSrc) {
      viewer.dataset.kind = "video";
      video = document.createElement("video");
      video.src = videoSrc;
      video.loop = true;
      video.playsInline = true;
      video.poster = media.tagName === "VIDEO" ? media.poster : media.currentSrc || media.src;
      video.addEventListener("loadedmetadata", () => setRatio(video.videoWidth / video.videoHeight));
      video.addEventListener("play", () => viewer.dispatchEvent(new Event("mediachange")));
      video.addEventListener("pause", () => viewer.dispatchEvent(new Event("mediachange")));
      mediaBox.appendChild(video);
      setRatio(media.tagName === "VIDEO" && media.videoWidth ? media.videoWidth / media.videoHeight : POST_RATIO);
      video.play().catch(function () { video.muted = true; video.play().catch(function () {}); }); // אם הדפדפן חוסם סאונד: בלי סאונד
    } else {
      viewer.dataset.kind = "image";
      const img = document.createElement("img");
      img.src = media.currentSrc || media.src;
      img.alt = media.alt || "";
      img.addEventListener("load", () => setRatio(img.naturalWidth / img.naturalHeight));
      mediaBox.appendChild(img);
      setRatio(POST_RATIO);
    }
    viewer.classList.add("is-open");
  }

  // הקרוסלה: התמונה (או הסרטון) הנוכחית, והפסים עד אליה מלאים (כמו באינסטגרם).
  // בקרוסלה יכולים להיות גם תמונות וגם סרטונים: סרטון מתנגן עם סאונד כשמגיעים אליו
  const isVideo = path => /\.(mp4|mov|m4v|webm)(\?|$)/i.test(path);
  function showSlide() {
    if (video) video.pause();
    mediaBox.innerHTML = "";
    video = null;
    if (isVideo(slides[slide])) {
      video = document.createElement("video");
      video.src = slides[slide];
      video.loop = true;
      video.playsInline = true;
      video.addEventListener("loadedmetadata", () => setRatio(video.videoWidth / video.videoHeight));
      mediaBox.appendChild(video);
      video.play().catch(function () { video.muted = true; video.play().catch(function () {}); });
    } else {
      const img = document.createElement("img");
      img.src = slides[slide];
      img.alt = "";
      img.addEventListener("load", () => setRatio(img.naturalWidth / img.naturalHeight));
      mediaBox.appendChild(img);
    }
    [...bars.children].forEach((bar, i) => bar.classList.toggle("is-on", i <= slide));
    // טוענים מראש את התמונה הבאה, כדי שהמעבר יהיה מיידי
    if (slides[slide + 1] && !isVideo(slides[slide + 1])) new Image().src = slides[slide + 1];
  }
  function step(direction) {
    if (!slides.length) return;
    const next = slide + direction;
    if (next < 0 || next >= slides.length) return; // כמו באינסטגרם: לא מסתובבים מהאחרונה לראשונה
    slide = next;
    showSlide();
  }

  function close() {
    if (!viewer.classList.contains("is-open")) return;
    viewer.classList.remove("is-open");
    if (video) video.pause();
    mediaBox.innerHTML = "";
    video = null;
  }

  const posts = [...feed.querySelectorAll(":scope > .tile")];
  let currentPost = 0;
  posts.forEach(function (figure, index) {
    figure.addEventListener("click", () => { currentPost = index; open(figure); setCount(currentPost, posts.length); });
  });
  // החיצים בצדדים: הפוסט הקודם / הבא בפיד (אחרי האחרון חוזרים לראשון)
  function stepPost(direction) {
    if (video) video.pause();
    currentPost = (currentPost + direction + posts.length) % posts.length;
    open(posts[currentPost]);
    setCount(currentPost, posts.length);
  }
  const setCount = addViewerControls(viewer, () => stepPost(-1), () => stepPost(1), close);
  const pinch = enablePinch(viewer, () => post);

  viewer.addEventListener("click", function (event) {
    if (swiped) { swiped = false; return; }
    if (!event.target.closest(".feed-viewer__post")) { close(); return; }
    if (viewer.dataset.kind === "video" && video) {
      if (video.paused) video.play().catch(function () {}); else video.pause();
    } else if (viewer.dataset.kind === "carousel") {
      if (pinch.busy()) return;
      const box = post.getBoundingClientRect();
      step(event.clientX < box.left + box.width / 2 ? -1 : 1);
    } else close();
  });
  document.addEventListener("keydown", function (event) {
    if (!viewer.classList.contains("is-open")) return;
    if (event.key === "Escape") close();
    if (event.key === "ArrowRight") step(1);
    if (event.key === "ArrowLeft") step(-1);
  });
  let touchX = null, swiped = false;
  viewer.addEventListener("touchstart", event => { touchX = event.touches[0].clientX; }, { passive: true });
  viewer.addEventListener("touchend", function (event) {
    if (touchX === null) return;
    const dx = event.changedTouches[0].clientX - touchX;
    touchX = null;
    if (pinch.busy()) return;
    if (Math.abs(dx) > 40 && slides.length) { swiped = true; step(dx < 0 ? 1 : -1); setTimeout(() => { swiped = false; }, 400); }
  });
  window.addEventListener("wheel", close, { passive: true });
})();

// ===== הסמן מעל דימויים וסרטונים (האייקונים מהפיגמה) =====
// מעל דימוי: פלוס (לחיצה מגדילה). בדימוי הגדול: הריבוע עם החץ מעמוד הבית, שמצביע ימינה (הבא)
// או שמאלה (הקודם) לפי הצד של המסך. על הרקע השחור מסביב: מינוס (לחיצה סוגרת).
// מעל סרטון: שני קווים כשהוא מתנגן (לחיצה עוצרת), משולש כשהוא עצור (לחיצה מפעילה).
// כמו הסמן בעמוד הבית: קווים לבנים שהופכים לשחורים על רקע בהיר
(function () {
  if (EDIT_MODE || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return; // רק במחשב עם עכבר

  const cursor = document.createElement("div");
  cursor.className = "media-cursor";
  cursor.innerHTML = '<img class="media-cursor__icon" alt=""><span class="media-cursor__arrow"><img src="images/arrow-right.png" alt=""></span>';
  document.body.appendChild(cursor);
  const icon = cursor.querySelector(".media-cursor__icon");

  const ICONS = {
    "zoom-in": "images/cursor-zoom-in.svg",
    "zoom-out": "images/cursor-zoom-out.svg",
    play: "images/cursor-play.svg",
    pause: "images/cursor-pause.svg",
  };
  let current = "";
  let lastTarget = null;

  function update(target) {
    lastTarget = target;
    let kind = "";
    const feedViewer = target && target.closest && target.closest(".feed-viewer.is-open");
    if (target && target.closest && target.closest(".viewer-controls button")) {
      kind = ""; // על (Close) ועל החיצים: העכבר הרגיל
    } else if (feedViewer) {
      // בפוסט הפתוח: קרוסלה = חץ לצד, סרטון = עצירה / הפעלה, מחוץ לפוסט = סגירה
      const postBox = target.closest(".feed-viewer__post");
      const playing = feedViewer.querySelector("video");
      if (postBox && feedViewer.dataset.kind === "carousel") {
        const box = postBox.getBoundingClientRect();
        kind = mouseX < box.left + box.width / 2 ? "prev" : "next";
      } else if (postBox && playing) kind = playing.paused ? "play" : "pause";
      else kind = "zoom-out";
    } else if (target && target.closest(".project-page .project-feed > .tile")) {
      kind = "zoom-in"; // פוסט בפיד: לחיצה פותחת אותו
    } else if (target && target.closest(".image-viewer.is-open .image-viewer__box")) {
      kind = mouseX < window.innerWidth / 2 ? "prev" : "next";
    } else if (target && target.closest(".image-viewer.is-open")) {
      kind = "zoom-out";
    } else if (target && !target.closest(".minimap")) {
      const media = target.closest(".project-page .project-intro__image, .project-page .project-images__image");
      if (media) kind = media.tagName === "VIDEO" ? (media.paused ? "play" : "pause") : "zoom-in";
    }
    if (kind !== current) {
      current = kind;
      cursor.dataset.kind = kind;
      if (ICONS[kind]) icon.src = ICONS[kind];
    }
    document.body.classList.toggle("has-media-cursor", kind !== "");
  }

  let mouseX = 0, mouseY = 0;
  document.addEventListener("mousemove", function (event) {
    mouseX = event.clientX;
    mouseY = event.clientY;
    cursor.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
    update(event.target);
  });
  // אחרי לחיצה (עצירה/הפעלה, פתיחה/סגירה) האייקון מתעדכן מיד לפי מה שמתחת לעכבר
  document.addEventListener("click", function () {
    setTimeout(() => update(document.elementFromPoint(mouseX, mouseY)), 0);
  });
  document.addEventListener("mouseleave", () => update(null));
  document.querySelectorAll("video").forEach(function (video) {
    video.addEventListener("play", () => update(lastTarget));
    video.addEventListener("pause", () => update(lastTarget));
  });
  const feedViewer = document.querySelector(".feed-viewer");
  if (feedViewer) feedViewer.addEventListener("mediachange", () => update(lastTarget));
})();

// ===== סרטונים בפיד: נטענים ומתנגנים רק כשהם קרובים למסך =====
// (data-autoplay במקום autoplay) כך שהעמוד לא מוריד את כל הסרטונים בבת אחת.
// סרטון שיוצא מהמסך נעצר, וכשחוזרים אליו הוא ממשיך. סרטון שעצרו בלחיצה נשאר עצור.
(function () {
  const videos = [...document.querySelectorAll(".project-page video[data-autoplay]")].filter(v => !v.closest(".minimap"));
  if (!videos.length || !("IntersectionObserver" in window)) {
    videos.forEach(video => { video.muted = true; video.play().catch(function () {}); });
    return;
  }
  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      const video = entry.target;
      if (entry.isIntersecting) {
        if (!video.dataset.userPaused) {
          video.muted = true;
          video.play().catch(function () {});
        }
      } else if (!video.paused) {
        video.pause();
      }
    });
  }, { rootMargin: "300px 0px" }); // מתחילים לטעון קצת לפני שהסרטון נכנס למסך
  videos.forEach(video => observer.observe(video));
})();

// ===== בטלפון: הכפתורים של העמוד (כמו "explore the IG page") מיד אחרי הטקסט =====
// במחשב הם יושבים במקום חופשי בעמוד. בטלפון מעבירים אותם אל מתחת לטקסט, ובחזרה כשהמסך מתרחב
(function () {
  if (typeof EDIT_MODE !== "undefined" && EDIT_MODE) return;
  // העמוד האמיתי (הראשון), לא העותק שבתוך המפה הקטנה
  const realPage = document.querySelector(".project-page");
  if (!realPage) return;
  const buttons = [...realPage.querySelectorAll(":scope > .page-button")];
  const description = realPage.querySelector(".project-intro__description");
  const intro = realPage.querySelector(".project-intro");
  if (!buttons.length || !description || !intro) return;
  const phone = window.matchMedia("(max-width: 700px), (hover: none) and (max-height: 500px)");
  function place() {
    let after = phone.matches ? description : intro;
    buttons.forEach(function (button) { after.after(button); after = button; });
  }
  place();
  phone.addEventListener("change", place);
})();

// ===== בטלפון: סידור מיוחד של הדימויים בחלק מהעמודים =====
// רק בטלפון. במחשב הכול נשאר בגריד הרגיל, בדיוק כמו שהיה.
// המספרים הם המקום של הדימוי בגריד של העמוד (1 = הדימוי הראשון אחרי הדימוי הגדול של הפתיחה).
//   מספר        = דימוי רגיל, ברוחב מלא
//   swipe(...)  = שורה אחת שמחליקים בה הצידה, עם חיצים ומספר (03 / 08) מתחתיה
//   pairs(...)  = גריד של 2 דימויים בשורה
//   { tile: 3, width: "80%", align: "center", natural: true } = דימוי ברוחב אחר (natural: בצורה של התמונה עצמה)
//   { template: "שם" } = חלק נוסף מהעמוד עצמו (<template data-mobile-block="שם">), למשל טקסט, קישורים או סרטון
// hideIntro: בלי הדימוי הגדול של הפתיחה
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const swipe = (...items) => ({ swipe: items.flat() });
// pairs({ ratio: 9 / 16 }, 1, 3): שני דימויים באותה צורה בדיוק (אותו גובה)
const pairs = (...items) => {
  const options = typeof items[0] === "object" && !Array.isArray(items[0]) ? items.shift() : {};
  return { pairs: items.flat(), ratio: options.ratio };
};
const MOBILE_LAYOUT = {
  "modern-warfare": { blocks: [1, swipe(range(2, 24))] },
  "eat-and-drink":  { blocks: [1, 2, 3, swipe(range(4, 11)), 12, 13, 14, 15] },
  "hevel":          { hideIntro: true, blocks: [1, swipe(2, 3, 4), 8, swipe(5, 6, 7, 9), 10, 11, 12] },
  // כמו העמוד הישן ב-myportfolio (רק על רקע שחור)
  "sela": { hideIntro: true, blocks: [
    { template: "sela-text" }, { template: "sela-video" },
    { tile: 3, width: "87%", align: "center", natural: true }, 1, 2,
    { template: "sela-process" },
    { tile: 4, width: "71%", natural: true }, { tile: 5, width: "76%" },
  ] },
  // 1 = הים, 3 = הבחורה עם הבקבוק (זה ליד זה, באותו גובה), 2 = האופניים (ברוחב מלא)
  // (7 = האיור עם הצבעים: לא מופיע בטלפון)
  "sabra":          { blocks: [pairs({ ratio: 9 / 16 }, 1, 3), { tile: 2, natural: true }, swipe(4, 5, 6), pairs(range(8, 14))] },
};

(function () {
  const pageName = location.pathname.split("/").pop().replace(".html", "");
  const layout = MOBILE_LAYOUT[pageName];
  if (!layout || EDIT_MODE) return;
  const page = document.querySelector(".project-page");
  const grid = page && page.querySelector(":scope > .project-images");
  if (!grid) return;
  const tiles = [...grid.querySelectorAll(":scope > .tile")];
  const tileAt = n => tiles[n - 1];
  if (layout.hideIntro) document.body.classList.add("mobile-no-intro");

  const two = n => String(n).padStart(2, "0");
  // הצורה (רוחב חלקי גובה) של משבצת, כמו בגריד: שוכב 5:4, עומד 4:5, או הצורה שלה
  function tileRatio(tile) {
    const style = tile.dataset.gridStyle || tile.getAttribute("style") || "";
    const w = parseFloat((style.match(/--w:\s*([\d.]+)/) || [])[1]);
    const h = parseFloat((style.match(/--h:\s*([\d.]+)/) || [])[1]);
    if (w && h) return w / h;
    if (tile.dataset.shape === "port") return 0.8;
    if (tile.dataset.shape === "orig") return parseFloat(tile.dataset.ratio) || 1.25;
    return 1.25;
  }
  const GRID_PROPS = ["grid-column", "grid-row", "height", "left", "top", "width", "position"];

  // שורה שמחליקים בה: כל הדימויים באותו רוחב ובאותה צורה (של הדימוי הראשון בשורה)
  function buildSwipe(group) {
    const box = document.createElement("div");
    box.className = "swipe";
    box.innerHTML =
      '<div class="swipe__track"></div>' +
      '<div class="swipe__bar">' +
        '<button class="viewer-arrow viewer-arrow--prev" type="button" aria-label="previous"><img src="images/arrow-right.png" alt=""></button>' +
        '<span class="viewer-count"></span>' +
        '<button class="viewer-arrow viewer-arrow--next" type="button" aria-label="next"><img src="images/arrow-right.png" alt=""></button>' +
      '</div>';
    const track = box.querySelector(".swipe__track");
    const count = box.querySelector(".viewer-count");
    const slides = group.map(tileAt).filter(Boolean);
    const current = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    const showCount = () => { count.innerHTML = `${two(current() + 1)}<span class="viewer-count__slash">/</span>${two(slides.length)}`; };
    const go = direction => track.scrollTo({ left: ((current() + direction + slides.length) % slides.length) * track.clientWidth, behavior: "smooth" });
    box.querySelector(".viewer-arrow--prev").addEventListener("click", () => go(-1));
    box.querySelector(".viewer-arrow--next").addEventListener("click", () => go(1));
    track.addEventListener("scroll", showCount, { passive: true });
    return { box, track, slides, showCount };
  }

  const holder = document.createElement("div");
  holder.className = "mobile-layout";
  holder.hidden = true;
  grid.after(holder);
  let built = null;

  function moveOut(tile, into) {
    if (tile.dataset.gridStyle === undefined) tile.dataset.gridStyle = tile.getAttribute("style") || "";
    GRID_PROPS.forEach(prop => tile.style.removeProperty(prop));
    into.appendChild(tile);
  }

  const phone = window.matchMedia("(max-width: 700px), (hover: none) and (max-height: 500px)");
  function place() {
    if (phone.matches) {
      holder.innerHTML = "";
      built = [];
      layout.blocks.forEach(function (block) {
        if (typeof block === "number") {
          if (tileAt(block)) moveOut(tileAt(block), holder);
        } else if (block.tile) {
          const tile = tileAt(block.tile);
          if (!tile) return;
          moveOut(tile, holder);
          if (block.width) tile.style.setProperty("--mobile-width", block.width);
          if (block.align === "center") tile.classList.add("is-centered");
          if (block.natural) {
            const img = tile.querySelector(".project-images__image");
            const ratio = img && parseFloat(img.style.getPropertyValue("--photo-ratio"));
            if (ratio) tile.style.setProperty("--mobile-ratio", ratio);
          }
        } else if (block.template) {
          const template = document.querySelector(`template[data-mobile-block="${block.template}"]`);
          if (template) holder.appendChild(template.content.cloneNode(true));
        } else if (block.swipe) {
          const s = buildSwipe(block.swipe);
          holder.appendChild(s.box);
          s.slides.forEach(tile => { moveOut(tile, s.track); tile.classList.add("swipe__slide"); });
          // כל השורה בצורה של הדימוי הראשון בה
          if (s.slides[0]) s.box.style.setProperty("--swipe-ratio", tileRatio(s.slides[0]));
          built.push(s);
        } else if (block.pairs) {
          const box = document.createElement("div");
          box.className = "mobile-pairs";
          if (block.ratio) box.style.setProperty("--pair-ratio", block.ratio);
          holder.appendChild(box);
          block.pairs.map(tileAt).filter(Boolean).forEach(tile => moveOut(tile, box));
        }
      });
      holder.hidden = false;
      grid.classList.add("is-moved-out");
      built.forEach(s => s.showCount());
    } else {
      tiles.forEach(function (tile) {
        if (tile.dataset.gridStyle === undefined) return;
        tile.setAttribute("style", tile.dataset.gridStyle);
        delete tile.dataset.gridStyle;
        tile.classList.remove("swipe__slide");
        grid.appendChild(tile); // לפי הסדר המקורי
      });
      holder.hidden = true;
      holder.innerHTML = "";
      grid.classList.remove("is-moved-out");
      if (window.packGrid && grid.classList.contains("project-grid")) window.packGrid(grid);
    }
  }
  place();
  phone.addEventListener("change", place);
})();

// ===== בטלפון: סרטון בגריד נפתח על כל המסך עם סאונד (כמו הסרטונים בפיד) =====
// בעמוד הוא ממשיך להתנגן בלי סאונד, עם האייקון של הסרטון בפינה
(function () {
  if (EDIT_MODE) return;
  const page = document.querySelector(".project-page");
  if (!page) return;
  const videoTiles = [...page.querySelectorAll(":scope > .project-images:not(.project-feed) .tile, .mobile-layout .tile")]
    .filter(tile => tile.querySelector("video.project-images__image"));
  if (!videoTiles.length) return;
  const phone = window.matchMedia("(max-width: 700px), (hover: none) and (max-height: 500px)");

  const viewer = document.createElement("div");
  viewer.className = "feed-viewer video-viewer";
  viewer.innerHTML = '<div class="feed-viewer__post"><div class="feed-viewer__media"></div></div>';
  document.body.appendChild(viewer);
  const post = viewer.querySelector(".feed-viewer__post");
  const media = viewer.querySelector(".feed-viewer__media");
  let video = null;
  function close() {
    viewer.classList.remove("is-open");
    if (video) video.pause();
    media.innerHTML = "";
    video = null;
  }
  addViewerControls(viewer, () => {}, () => {}, close);
  viewer.addEventListener("click", function (event) {
    if (!event.target.closest(".feed-viewer__post")) { close(); return; }
    if (video) { if (video.paused) video.play().catch(function () {}); else video.pause(); }
  });

  videoTiles.forEach(function (tile) {
    tile.classList.add("is-video-tile");
    const source = tile.querySelector("video");
    tile.addEventListener("click", function (event) {
      if (!phone.matches) return; // במחשב: כמו קודם (לחיצה מדליקה סאונד / עוצרת)
      event.stopPropagation();
      event.preventDefault();
      video = document.createElement("video");
      video.src = source.currentSrc || source.src;
      video.playsInline = true;
      video.loop = true;
      video.addEventListener("loadedmetadata", () => post.style.setProperty("--post-ratio", video.videoWidth / video.videoHeight));
      media.innerHTML = "";
      media.appendChild(video);
      viewer.classList.add("is-open");
      video.play().catch(function () {});
    }, true);
  });
})();
