// ===== חלון המידע (info) =====
// לחיצה על "info" פותחת את החלון מימין. (Close), מקש Esc או לחיצה מחוץ לחלון סוגרים אותו.
(function () {
  const panel = document.getElementById("info-panel");
  const openButton = document.querySelector(".info-open");
  if (!panel || !openButton) return;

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
})();
