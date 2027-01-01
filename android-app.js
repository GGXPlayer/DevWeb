(() => {
  document.documentElement.classList.add("android-app");
  window.DEVWEB_PLATFORM = "android";

  const RELEASE_URL = "https://api.github.com/repos/GGXPlayer/DevWeb/releases/tags/android-latest";
  let latestRelease = null;
  let checking = false;

  function installedVersion() {
    return document.querySelector('meta[name="devweb-version"]')?.content || "unknown";
  }

  function compareVersions(a, b) {
    const parse = value => String(value).replace(/^v/i, "").split(".").map(part => Number.parseInt(part, 10) || 0);
    const left = parse(a), right = parse(b);
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
      const difference = (left[i] || 0) - (right[i] || 0);
      if (difference) return difference;
    }
    return 0;
  }

  function updateStatus(message) {
    document.querySelectorAll("[data-android-update-status]").forEach(node => { node.textContent = message; });
  }

  function showDownload(show) {
    document.querySelectorAll("[data-android-update-download]").forEach(node => { node.hidden = !show; });
  }

  async function checkForAndroidUpdate(manual = false) {
    if (checking) return;
    checking = true;
    document.querySelectorAll("[data-android-update-check]").forEach(node => { node.disabled = true; });
    updateStatus("Checking for Android updates…");
    showDownload(false);
    try {
      const response = await fetch(RELEASE_URL, { headers: { Accept: "application/vnd.github+json" }, cache: "no-store" });
      if (response.status === 404) {
        updateStatus("The permanent Android update channel is not set up yet. Check back after the first signed release.");
        return;
      }
      if (!response.ok) throw new Error("GitHub returned " + response.status);
      const release = await response.json();
      const apk = (release.assets || []).find(asset => asset.name === "DevWeb-Android.apk" && asset.browser_download_url);
      if (!apk) throw new Error("The latest Android release does not contain its APK yet.");
      const isPreview = /preview/i.test(String(release.name || "") + " " + String(release.tag_name || ""));
      latestRelease = { version: (release.name || "").match(/v?\d+\.\d+\.\d+/)?.[0] || release.tag_name, url: apk.browser_download_url, isPreview };
      const current = installedVersion();
      if (compareVersions(latestRelease.version, current) > 0) {
        updateStatus("Update available: " + latestRelease.version + " (installed: " + current + "). Download the APK, then approve installation in Android." + (latestRelease.isPreview ? " This is a preview build; Android may require the existing app to be removed first if its signing certificate differs." : ""));
        showDownload(true);
      } else {
        updateStatus("DevWeb is up to date (version " + current + ").");
      }
    } catch (error) {
      updateStatus("Could not check for updates: " + error.message);
      if (manual) showDownload(false);
    } finally {
      checking = false;
      document.querySelectorAll("[data-android-update-check]").forEach(node => { node.disabled = false; });
    }
  }

  function downloadAndroidUpdate() {
    if (!latestRelease?.url) return;
    const link = document.createElement("a");
    link.href = latestRelease.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.download = "DevWeb-Android.apk";
    document.body.appendChild(link);
    link.click();
    link.remove();
    updateStatus("APK download opened. When it finishes, open it and follow Android's installation prompt.");
  }

  function addUpdaterPanel(parent, heading) {
    if (!parent) return;
    const panel = document.createElement("div");
    panel.className = "panel android-update-panel";
    const title = document.createElement("h2");
    title.textContent = heading;
    const version = document.createElement("p");
    version.className = "muted";
    version.textContent = "Installed Android version: " + installedVersion();
    const status = document.createElement("p");
    status.className = "muted";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.dataset.androidUpdateStatus = "";
    status.textContent = "Automatic update check will run when DevWeb opens.";
    const actions = document.createElement("div");
    actions.className = "button-row";
    const check = document.createElement("button");
    check.type = "button";
    check.textContent = "Check for updates";
    check.dataset.androidUpdateCheck = "";
    check.addEventListener("click", () => checkForAndroidUpdate(true));
    const download = document.createElement("button");
    download.type = "button";
    download.className = "secondary";
    download.textContent = "Download update";
    download.dataset.androidUpdateDownload = "";
    download.hidden = true;
    download.addEventListener("click", downloadAndroidUpdate);
    actions.append(check, download);
    panel.append(title, version, status, actions);
    parent.appendChild(panel);
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".desktop-only").forEach(node => { node.hidden = true; });
    const websitePanel = [...document.querySelectorAll("#home .panel")].find(node => node.querySelector("h2")?.textContent.trim() === "Websites");
    if (websitePanel) {
      websitePanel.innerHTML = '<h2>Built-in web browser</h2><p class="muted">Available on Desktop / PC only. The Android app keeps its focus on coding, projects and developer tools.</p>';
      websitePanel.classList.add("android-desktop-note");
    }

    const about = document.getElementById("about");
    if (about) {
      const versionLine = about.querySelector(".panel p.muted strong");
      if (versionLine) versionLine.textContent = installedVersion();
      const note = document.createElement("p");
      note.className = "muted";
      note.textContent = "The embedded website browser and desktop software updater are available on Desktop / PC only.";
      about.appendChild(note);
      addUpdaterPanel(about, "Android app updates");
    }
    addUpdaterPanel(document.getElementById("settings"), "Android app updates");
    checkForAndroidUpdate(false);
  });
})();