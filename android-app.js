(() => {
  document.documentElement.classList.add("android-app");
  window.DEVWEB_PLATFORM = "android";
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".desktop-only").forEach(node => { node.hidden = true; });
    const websitePanel = [...document.querySelectorAll("#home .panel")].find(node => node.querySelector("h2")?.textContent.trim() === "Websites");
    if (websitePanel) websitePanel.hidden = true;
  });
})();
