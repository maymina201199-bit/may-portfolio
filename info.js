// ===== חלון המידע (info) והחץ של הקטגוריות בטלפון =====
// לחיצה על "info" פותחת את החלון מימין. (Close), מקש Esc או לחיצה מחוץ לחלון סוגרים אותו.
// התוכן של החלון כתוב רק בעמוד הבית (index.html). בעמודים אחרים לוקחים אותו משם.
(function () {
  // ----- החץ בטלפון: פותח וסוגר את רשימת הקטגוריות, ובחירה בקטגוריה סוגרת אותה -----
  const menu = document.querySelector(".home-menu");
  const menuToggle = document.querySelector(".home-menu__toggle");
  if (menu && menuToggle) {
    const setMenuOpen = open => {
      menu.classList.toggle("is-open", open);
      menuToggle.setAttribute("aria-expanded", String(open));
    };
    menuToggle.addEventListener("click", () => setMenuOpen(!menu.classList.contains("is-open")));
    menu.querySelectorAll(".home-menu__list button, .home-menu__label").forEach(b => b.addEventListener("click", () => setMenuOpen(false)));
  }

  // ----- בטלפון, בעמוד פרויקט: שם הפרויקט במקום השורה של "works" (בלי החץ), ולידו באפור
  // התחום של הפרויקט, או הקטגוריה שלו כשאין תחום (למשל "social media") -----
  const title = document.querySelector(".project-meta--title");
  if (menu && menu.classList.contains("project-menu") && title) {
    const field = document.querySelector(".project-meta--field") || menu.querySelector(".home-menu__item--current");
    const row = document.createElement("span");
    row.className = "home-menu__project";
    row.textContent = title.textContent.trim();
    if (field && field.textContent.trim()) {
      const gray = document.createElement("span");
      gray.className = "home-menu__project-field";
      gray.textContent = field.textContent.trim();
      row.append(" ", gray);
    }
    menu.prepend(row);
    document.body.classList.add("has-project-row");
  }

  // ----- חלון המידע -----
  const openButton = document.querySelector(".info-open");
  if (!openButton) return;
  const existing = document.getElementById("info-panel");
  if (existing) { setup(existing); return; }

  // בעמוד פרויקט: מביאים את החלון מעמוד הבית (באותה גרסה כמו קובץ ה-JavaScript הזה)
  const version = ((document.querySelector('script[src*="info.js"]') || {}).src || "").match(/v=([^&]+)/);
  fetch("./" + (version ? "?v=" + version[1] : ""))
    .then(response => response.text())
    .then(function (html) {
      const home = new DOMParser().parseFromString(html, "text/html");
      const panel = home.getElementById("info-panel");
      if (!panel) return;
      document.body.appendChild(document.importNode(panel, true));
      setup(document.getElementById("info-panel"));
    })
    .catch(function () {});

  function setup(panel) {
    function openPanel() {
      panel.hidden = false;
      panel.scrollTop = 0;
      openButton.setAttribute("aria-expanded", "true");
    }
    function closePanel() {
      panel.hidden = true;
      openButton.setAttribute("aria-expanded", "false");
    }

    openButton.addEventListener("click", function (event) {
      event.stopPropagation();
      if (panel.hidden) openPanel(); else closePanel();
    });
    panel.querySelectorAll(".info-close").forEach(button => button.addEventListener("click", closePanel));
    document.addEventListener("keydown", event => { if (event.key === "Escape" && !panel.hidden) closePanel(); });
    // לחיצה מחוץ לחלון סוגרת אותו (ולא פותחת את מה שמתחת)
    document.addEventListener("click", function (event) {
      if (panel.hidden || panel.contains(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      closePanel();
    }, true);
  }
})();
