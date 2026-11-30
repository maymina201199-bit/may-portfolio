// ===== העתקה: הסמן משתנה לאייקון של העתקה (מהפיגמה) =====
// מתי: כשהעכבר על המייל או על הטלפון, או על טקסט מסומן (משפט, פסקה) וקצת מסביבו.
// יוצאים קצת מהאזור של הסימון: חוזר הסמן הרגיל, ולחיצה שם מבטלת את הסימון (כמו תמיד).
// מעל הסימון עצמו האייקון שחור (שלא ייעלם באפור של הסימון), מסביבו לבן.
// לחיצה מעתיקה (המייל / הטלפון / הטקסט המסומן), ובמקום הסמן מופיע "copied!" ל-2 שניות.
// אחר כך חוזר הסמן הרגיל, עד שהעכבר יוצא ונכנס שוב. גם Cmd+C מציג "copied!".
// בטלפון: נגיעה במייל (או בפרטי הקשר) מעתיקה אותו, ובמקום הנגיעה מופיע האייקון של ההעתקה
// ואחריו "copied!" (setupTouch למטה).
(function () {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) { setupTouch(); return; }
  if (new URLSearchParams(location.search).has("edit")) return; // במצב עריכה בוחרים טקסט כדי לכתוב

  const COPIED_TIME = 2000;
  const cursor = document.createElement("div");
  cursor.className = "copy-cursor";
  cursor.innerHTML = '<img class="copy-cursor__icon" src="images/cursor-copy.svg" alt=""><span class="copy-cursor__text">copied!</span>';
  document.body.appendChild(cursor);

  let mouseX = -100, mouseY = -100;
  let copiedUntil = 0;     // עד מתי מציגים "copied!"
  let resting = false;     // אחרי העתקה: סמן רגיל עד שהעכבר יוצא מהמקום

  // המייל והטלפון (בעמוד הבית ובעמודי הפרויקטים)
  // (גם המייל והטלפון שבחלון ה-info: כל קישור mailto: או tel:)
  const contactOf = target => target && target.closest && target.closest('.project-contact, a[href^="mailto:"], a[href^="tel:"]');
  // האם יש טקסט מסומן
  function hasSelection() {
    const selection = window.getSelection();
    return !!selection && !selection.isCollapsed && !!selection.toString().trim();
  }
  // לחיצה על קישור או כפתור עובדת כרגיל, גם כשיש טקסט מסומן
  const isControl = target => target && target.closest && target.closest("a, button, input, textarea, select, video");
  // האם העכבר על הטקסט המסומן (margin = כמה פיקסלים מסביב עוד נחשבים "על הסימון")
  const NEAR = 24;
  function overSelection(margin = 0) {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim()) return false;
    for (let i = 0; i < selection.rangeCount; i++) {
      for (const box of selection.getRangeAt(i).getClientRects()) {
        if (mouseX >= box.left - margin && mouseX <= box.right + margin && mouseY >= box.top - margin && mouseY <= box.bottom + margin) return true;
      }
    }
    return false;
  }

  function update(target) {
    const now = Date.now();
    const onContact = !!contactOf(target);
    const onCopyable = onContact || (overSelection(NEAR) && !isControl(target));
    cursor.dataset.on = !onContact && overSelection() ? "selection" : "";
    if (!onCopyable) resting = false;
    let state = "";
    if (now < copiedUntil) state = "copied";
    else if (onCopyable && !resting) state = "icon";
    cursor.dataset.state = state;
    document.body.classList.toggle("has-copy-cursor", state !== "");
  }

  function showCopied() {
    copiedUntil = Date.now() + COPIED_TIME;
    resting = true;
    update(document.elementFromPoint(mouseX, mouseY));
    setTimeout(() => update(document.elementFromPoint(mouseX, mouseY)), COPIED_TIME + 20);
  }
  function copy(text) {
    if (!text) return;
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {});
    showCopied();
  }

  document.addEventListener("mousemove", function (event) {
    mouseX = event.clientX;
    mouseY = event.clientY;
    cursor.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
    update(event.target);
  });
  document.addEventListener("mouseleave", () => { cursor.dataset.state = ""; document.body.classList.remove("has-copy-cursor"); });
  document.addEventListener("selectionchange", () => update(document.elementFromPoint(mouseX, mouseY)));

  // לחיצה על המייל או על הטלפון: מעתיקים במקום לפתוח את תוכנת המייל / החיוג
  document.addEventListener("click", function (event) {
    const contact = contactOf(event.target);
    if (!contact) return;
    event.preventDefault();
    const href = contact.getAttribute("href") || "";
    copy(href.startsWith("mailto:") ? href.slice(7) : contact.textContent.trim());
  });
  // לחיצה על הטקסט המסומן (או קרוב אליו): מעתיקים אותו, ואז הסימון יורד.
  // לחיצה רחוקה ממנו: רגילה (הסימון מתבטל, בלי להעתיק)
  document.addEventListener("mousedown", function (event) {
    if (event.button !== 0 || contactOf(event.target) || isControl(event.target) || !hasSelection() || !overSelection(NEAR)) return;
    event.preventDefault();
    const text = window.getSelection().toString().trim();
    copy(text);
    window.getSelection().removeAllRanges();
  });
  // Cmd+C / Ctrl+C
  document.addEventListener("copy", () => { if (window.getSelection().toString().trim()) showCopied(); });
})();

// ===== בטלפון: נגיעה במייל או בפרטי הקשר מעתיקה, ובמקום הנגיעה מופיע האייקון ואז "copied!" =====
function setupTouch() {
  if (new URLSearchParams(location.search).has("edit")) return;
  const ICON_TIME = 700;     // כמה זמן רואים את האייקון
  const COPIED_TIME = 1500;  // ואחריו "copied!"
  const cursor = document.createElement("div");
  cursor.className = "copy-cursor";
  cursor.innerHTML = '<img class="copy-cursor__icon" src="images/cursor-copy.svg" alt=""><span class="copy-cursor__text">copied!</span>';
  document.body.appendChild(cursor);
  let timers = [];

  document.addEventListener("click", function (event) {
    const link = event.target.closest && event.target.closest('.project-contact, a[href^="mailto:"], a[href^="tel:"]');
    if (!link) return;
    event.preventDefault();
    const href = link.getAttribute("href") || "";
    const text = href.startsWith("mailto:") ? href.slice(7) : link.textContent.trim();
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {});

    timers.forEach(clearTimeout);
    cursor.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    cursor.dataset.state = "icon";
    document.body.classList.add("has-copy-cursor");
    timers = [
      setTimeout(() => { cursor.dataset.state = "copied"; }, ICON_TIME),
      setTimeout(() => { cursor.dataset.state = ""; document.body.classList.remove("has-copy-cursor"); }, ICON_TIME + COPIED_TIME),
    ];
  });
}
