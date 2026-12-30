(() => {
  document.documentElement.classList.add("android-app");
  window.DEVWEB_PLATFORM = "android";
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".desktop-only").forEach(node => { node.hidden = true; });
    const websitePanel = [...document.querySelectorAll("#home .panel")].find(node => node.querySelector("h2")?.textContent.trim() === "Websites");
    if (websitePanel) {
      websitePanel.innerHTML = '<h2>Built-in web browser</h2><p class="muted">Available on Desktop / PC only. The Android app keeps its focus on coding, projects and developer tools.</p>';
      websitePanel.classList.add("android-desktop-note");
    }
    const about = document.getElementById("about");
    if (about) {
      const note = document.createElement("p");
      note.className = "muted";
      note.textContent = "The embedded website browser and desktop software updater are available on Desktop / PC only.";
      about.appendChild(note);
    }
  });
})();
