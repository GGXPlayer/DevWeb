const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const fs = require("fs/promises");

let mainWindow;
let availableUpdate = null;
let downloadedInstaller = null;
let updateBusy = false;

function sendUpdaterStatus(status, message, extra = {}) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("devweb-updater:status", { status, message, ...extra });
    }
}

function compareVersions(a, b) {
    const clean = value => String(value || "").replace(/^v/i, "").split(/[+-]/)[0].split(".").map(part => Number(part) || 0);
    const left = clean(a);
    const right = clean(b);
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
        const difference = (left[i] || 0) - (right[i] || 0);
        if (difference) return difference;
    }
    return 0;
}

async function checkForUpdates() {
    if (!app.isPackaged) {
        sendUpdaterStatus("development", "Automatic updates are available in the installed desktop app.");
        return { status: "development" };
    }
    if (process.platform !== "win32") {
        sendUpdaterStatus("unsupported", "In-app installer updates are currently supported on Windows. Use the Downloads page for this platform.");
        return { status: "unsupported" };
    }
    if (updateBusy) return { status: "busy" };
    try {
        sendUpdaterStatus("checking", "Checking for updates…");
        const response = await fetch("https://api.github.com/repos/GGXPlayer/DevWeb/releases/latest", {
            headers: { "Accept": "application/vnd.github+json", "User-Agent": "Dev-Web-Updater" },
            signal: AbortSignal.timeout(20000)
        });
        if (!response.ok) throw new Error("Update service returned HTTP " + response.status);
        const release = await response.json();
        const latestVersion = String(release.tag_name || "").replace(/^v/i, "");
        if (!latestVersion || compareVersions(latestVersion, app.getVersion()) <= 0) {
            availableUpdate = null;
            downloadedInstaller = null;
            sendUpdaterStatus("current", "Dev Web is up to date (v" + app.getVersion() + ").");
            return { status: "current", version: app.getVersion() };
        }
        const asset = (release.assets || []).find(item => {
            const name = String(item.name || "").toLowerCase();
            return name.includes("windows") && name.includes("setup") && name.endsWith(".exe") && item.browser_download_url;
        });
        if (!asset) throw new Error("The latest release does not contain a Windows setup installer yet.");
        availableUpdate = { version: latestVersion, url: asset.browser_download_url, name: asset.name, size: asset.size || 0 };
        downloadedInstaller = null;
        sendUpdaterStatus("available", "Dev Web v" + latestVersion + " is available.", { version: latestVersion, size: asset.size || 0 });
        return { status: "available", version: latestVersion, size: asset.size || 0 };
    } catch (error) {
        sendUpdaterStatus("error", "Could not check for updates: " + error.message);
        return { status: "error", message: error.message };
    }
}

async function downloadUpdate() {
    if (process.platform !== "win32" || !availableUpdate) {
        return { status: "error", message: "There is no Windows update ready to download." };
    }
    if (updateBusy) return { status: "busy" };
    updateBusy = true;
    try {
        sendUpdaterStatus("downloading", "Downloading Dev Web v" + availableUpdate.version + "…");
        const response = await fetch(availableUpdate.url, {
            redirect: "follow",
            headers: { "User-Agent": "Dev-Web-Updater" },
            signal: AbortSignal.timeout(180000)
        });
        if (!response.ok) throw new Error("Download returned HTTP " + response.status);
        const finalUrl = new URL(response.url);
        if (finalUrl.protocol !== "https:" || !["github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"].includes(finalUrl.hostname)) {
            throw new Error("The download location could not be verified.");
        }
        const data = Buffer.from(await response.arrayBuffer());
        if (data.length < 1024 * 1024 || data.subarray(0, 2).toString("ascii") !== "MZ") {
            throw new Error("The downloaded file does not look like a valid Windows installer.");
        }
        const filePath = path.join(app.getPath("temp"), "Dev-Web-Setup-" + availableUpdate.version + ".exe");
        await fs.writeFile(filePath, data, { mode: 0o600 });
        downloadedInstaller = filePath;
        sendUpdaterStatus("downloaded", "Update downloaded. Choose Install and restart to run the installer.", { version: availableUpdate.version });
        return { status: "downloaded", version: availableUpdate.version };
    } catch (error) {
        sendUpdaterStatus("error", "Update download failed: " + error.message);
        return { status: "error", message: error.message };
    } finally {
        updateBusy = false;
    }
}

async function installUpdate() {
    if (process.platform !== "win32" || !downloadedInstaller) {
        return { status: "error", message: "Download the update before installing it." };
    }
    const installer = downloadedInstaller;
    const openError = await shell.openPath(installer);
    if (openError) {
        sendUpdaterStatus("error", "Could not start the installer: " + openError);
        return { status: "error", message: openError };
    }
    sendUpdaterStatus("installing", "The installer is opening. Follow its prompts to finish updating Dev Web.");
    setTimeout(() => app.quit(), 700);
    return { status: "installing" };
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400, height: 900, minWidth: 900, minHeight: 600,
        backgroundColor: "#15171c",
        titleBarStyle: "hidden",
        titleBarOverlay: { color: "#20232a", symbolColor: "#eeeeee", height: 34 },
        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webviewTag: true
        }
    });
    mainWindow.loadFile("index.html");
    mainWindow.webContents.once("did-finish-load", () => {
        if (app.isPackaged) setTimeout(() => checkForUpdates(), 4500);
    });
    mainWindow.on("closed", () => { mainWindow = null; });
}

ipcMain.on("devweb-window:theme", (_event, theme) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const palettes = {
        light: { color: "#ffffff", symbolColor: "#202638" },
        dark: { color: "#20232a", symbolColor: "#eeeeee" },
        neon: { color: "#211a3b", symbolColor: "#f3efff" }
    };
    const palette = palettes[theme] || palettes.dark;
    mainWindow.setTitleBarOverlay({ ...palette, height: 34 });
});

ipcMain.handle("devweb-updater:check", () => checkForUpdates());
ipcMain.handle("devweb-updater:download", () => downloadUpdate());
ipcMain.handle("devweb-updater:install", () => installUpdate());

app.whenReady().then(createWindow);
app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
});
