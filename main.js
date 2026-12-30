const { app, BrowserWindow, ipcMain, shell } = require("electron");
const { spawn } = require("child_process");
const { Readable, Transform } = require("stream");
const { pipeline } = require("stream/promises");
const { createWriteStream } = require("fs");
const path = require("path");
const fs = require("fs/promises");

let mainWindow;
let availableUpdate = null;
let downloadedInstaller = null;
let updateBusy = false;
let pendingAuthCallback = null;
function validAuthUrl(value){try{const u=new URL(value);return u.protocol==="devweb:"&&u.hostname==="auth"&&u.pathname==="/callback";}catch{return false;}}
function deliverAuthUrl(value){if(!validAuthUrl(value))return;if(mainWindow&&!mainWindow.isDestroyed()){if(mainWindow.webContents.isLoading())mainWindow.webContents.once("did-finish-load",()=>mainWindow&&!mainWindow.isDestroyed()&&mainWindow.webContents.send("devweb-auth:callback",value));else mainWindow.webContents.send("devweb-auth:callback",value);}else pendingAuthCallback=value;}
function handleSecondInstance(argv){const url=argv.find(validAuthUrl);if(url)deliverAuthUrl(url);if(mainWindow&&!mainWindow.isDestroyed()){if(mainWindow.isMinimized())mainWindow.restore();mainWindow.focus();}}
const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) app.quit();
else app.setAsDefaultProtocolClient("devweb");app.on("second-instance",(_event,argv)=>handleSecondInstance(argv));app.on("open-url",(event,url)=>{event.preventDefault();deliverAuthUrl(url);});
if(process.argv.some(validAuthUrl))handleSecondInstance(process.argv);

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

async function fetchReleaseList() {
    const response = await fetch("https://api.github.com/repos/GGXPlayer/DevWeb/releases?per_page=100", {
        headers: { "Accept": "application/vnd.github+json", "User-Agent": "Dev-Web-Updater" },
        signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error("Update service returned HTTP " + response.status);
    return response.json();
}

async function listAvailableReleases() {
    try {
        const releases = await fetchReleaseList();
        return releases.filter(release => !release.draft).map(release => {
            const asset = (release.assets || []).find(item => {
                const name = String(item.name || "").toLowerCase();
                return name.includes("windows") && name.includes("setup") && name.endsWith(".exe") && item.browser_download_url;
            });
            return asset ? { tag: release.tag_name, name: release.name || release.tag_name, asset_name: asset.name } : null;
        }).filter(Boolean);
    } catch (error) {
        sendUpdaterStatus("error", "Could not load release versions: " + error.message);
        return [];
    }
}

async function checkForUpdates(targetTag) {
    if (!app.isPackaged) {
        sendUpdaterStatus("development", "Automatic updates are available in the installed desktop app.");
        return { status: "development" };
    }
    if (process.platform !== "win32") {
        sendUpdaterStatus("unsupported", "In-app installer updates are currently supported on Windows. Use Downloads for this platform.");
        return { status: "unsupported" };
    }
    if (updateBusy) return { status: "busy" };
    try {
        sendUpdaterStatus("checking", "Checking " + (targetTag ? "selected release" : "latest release") + "…");
        const url = targetTag
            ? "https://api.github.com/repos/GGXPlayer/DevWeb/releases/tags/" + encodeURIComponent(targetTag)
            : "https://api.github.com/repos/GGXPlayer/DevWeb/releases/latest";
        const response = await fetch(url, {
            headers: { "Accept": "application/vnd.github+json", "User-Agent": "Dev-Web-Updater" },
            signal: AbortSignal.timeout(20000)
        });
        if (!response.ok) throw new Error("Release lookup returned HTTP " + response.status);
        const release = await response.json();
        const version = String(release.tag_name || "").replace(/^v/i, "");
        const comparison = compareVersions(version, app.getVersion());
        if (!version || comparison === 0 || (!targetTag && comparison < 0)) {
            availableUpdate = null;
            downloadedInstaller = null;
            sendUpdaterStatus("current", "Dev Web is already on v" + app.getVersion() + ".");
            return { status: "current", version: app.getVersion() };
        }
        const asset = (release.assets || []).find(item => {
            const name = String(item.name || "").toLowerCase();
            return name.includes("windows") && name.includes("setup") && name.endsWith(".exe") && item.browser_download_url;
        });
        if (!asset) throw new Error("This release does not contain a Windows setup installer.");
        availableUpdate = { version, url: asset.browser_download_url, name: asset.name, size: asset.size || 0 };
        downloadedInstaller = null;
        const direction = comparison < 0 ? "downgrade" : "upgrade";
        const message = direction === "downgrade"
            ? "Dev Web v" + version + " is selected. This will downgrade the installed version."
            : "Dev Web v" + version + " is available to install.";
        sendUpdaterStatus("available", message, { version, direction, size: asset.size || 0 });
        return { status: "available", version, direction, size: asset.size || 0 };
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
    let partialPath = null;
    try {
        const update = availableUpdate;
        sendUpdaterStatus("downloading", "Downloading Dev Web v" + update.version + "…", { percent: 0 });
        const response = await fetch(update.url, {
            redirect: "follow",
            headers: { "User-Agent": "Dev-Web-Updater" },
            signal: AbortSignal.timeout(300000)
        });
        if (!response.ok || !response.body) throw new Error("Download returned HTTP " + response.status);
        const finalUrl = new URL(response.url);
        if (finalUrl.protocol !== "https:" || !["github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"].includes(finalUrl.hostname)) {
            throw new Error("The download location could not be verified.");
        }
        const expectedSize = Number(response.headers.get("content-length")) || update.size || 0;
        const filePath = path.join(app.getPath("temp"), "Dev-Web-Setup-" + update.version + ".exe");
        partialPath = filePath + ".part";
        let received = 0;
        let lastPercent = -1;
        const progress = new Transform({
            transform(chunk, _encoding, callback) {
                received += chunk.length;
                const percent = expectedSize ? Math.min(99, Math.floor(received / expectedSize * 100)) : null;
                if (percent !== null && percent !== lastPercent) {
                    lastPercent = percent;
                    sendUpdaterStatus("downloading", "Downloading Dev Web v" + update.version + "… " + percent + "%", { version: update.version, percent });
                }
                callback(null, chunk);
            }
        });
        await pipeline(Readable.fromWeb(response.body), progress, createWriteStream(partialPath, { flags: "w", mode: 0o600 }));
        if (received < 1024 * 1024 || (expectedSize && received !== expectedSize)) {
            throw new Error("The installer download was incomplete. Please try again.");
        }
        const handle = await fs.open(partialPath, "r");
        try {
            const header = Buffer.alloc(2);
            await handle.read(header, 0, 2, 0);
            if (header.toString("ascii") !== "MZ") throw new Error("The downloaded file is not a valid Windows installer.");
        } finally {
            await handle.close();
        }
        await fs.rename(partialPath, filePath);
        partialPath = null;
        downloadedInstaller = filePath;
        sendUpdaterStatus("downloaded", "Update downloaded and verified. Choose Install and restart.", { version: update.version, percent: 100 });
        return { status: "downloaded", version: update.version };
    } catch (error) {
        if (partialPath) await fs.rm(partialPath, { force: true }).catch(() => {});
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
    if (updateBusy) return { status: "busy" };
    updateBusy = true;
    const installer = downloadedInstaller;
    const executable = process.execPath;
    const helperPath = path.join(app.getPath("temp"), "Dev-Web-Update-" + Date.now() + ".ps1");
    const quotePowerShell = value => "'" + String(value).replace(/'/g, "''") + "'";
    const helper = [
        "$ErrorActionPreference = 'Stop'",
        "$parentId = " + process.pid,
        "$installer = " + quotePowerShell(installer),
        "$app = " + quotePowerShell(executable),
        "while (Get-Process -Id $parentId -ErrorAction SilentlyContinue) { Start-Sleep -Milliseconds 250 }",
        "$result = Start-Process -FilePath $installer -ArgumentList '/S' -Wait -PassThru",
        "if ($result.ExitCode -ne 0) { Start-Process -FilePath $app; exit $result.ExitCode }",
        "Start-Process -FilePath $app",
        "Start-Sleep -Seconds 3",
        "Remove-Item -LiteralPath $installer -Force -ErrorAction SilentlyContinue",
        "Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue"
    ].join("\r\n");
    try {
        await fs.writeFile(helperPath, helper, { encoding: "utf8", mode: 0o600 });
    } catch (error) {
        updateBusy = false;
        return { status: "error", message: "Could not prepare the update: " + error.message };
    }
    const powershell = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
    return await new Promise(resolve => {
        let settled = false;
        const child = spawn(powershell, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", helperPath], {
            detached: true,
            stdio: "ignore",
            windowsHide: true
        });
        child.once("error", async error => {
            if (settled) return;
            settled = true;
            updateBusy = false;
            await fs.rm(helperPath, { force: true }).catch(() => {});
            sendUpdaterStatus("error", "Could not start the update helper: " + error.message);
            resolve({ status: "error", message: error.message });
        });
        child.once("spawn", () => {
            if (settled) return;
            settled = true;
            child.unref();
            sendUpdaterStatus("installing", "Closing Dev Web safely. The installer will wait for the app to exit, update the files, then reopen Dev Web.");
            setTimeout(() => app.quit(), 150);
            resolve({ status: "installing" });
        });
    });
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
        if (pendingAuthCallback) { mainWindow.webContents.send("devweb-auth:callback",pendingAuthCallback); pendingAuthCallback=null; }
        if (app.isPackaged) setTimeout(() => checkForUpdates(), 4500);
    });
    mainWindow.on("closed", () => { mainWindow = null; });
}

ipcMain.handle("devweb-auth:open-external",async(_event,target)=>{let url;try{url=new URL(target);}catch{throw new Error("Invalid sign-in URL.");}if(url.protocol!=="https:")throw new Error("Only HTTPS sign-in links can be opened.");await shell.openExternal(url.toString());return true;});

ipcMain.on("devweb-window:theme", (_event, theme) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const palettes = {
        light: { color: "#ffffff", symbolColor: "#202638" },
        dark: { color: "#20232a", symbolColor: "#eeeeee" },
        neon: { color: "#211a3b", symbolColor: "#f3efff" },
        red: { color: "#321b25", symbolColor: "#ffe4e6" },
        orange: { color: "#352318", symbolColor: "#ffedd5" },
        yellow: { color: "#332d17", symbolColor: "#fef9c3" },
        green: { color: "#183025", symbolColor: "#dcfce7" },
        "light-green": { color: "#26311d", symbolColor: "#ecfccb" },
        blue: { color: "#182846", symbolColor: "#dbeafe" },
        "light-blue": { color: "#183044", symbolColor: "#e0f2fe" },
        purple: { color: "#2c1d3e", symbolColor: "#f3e8ff" },
        magenta: { color: "#351b31", symbolColor: "#fce7f3" }
    };
    const palette = palettes[theme] || palettes.dark;
    mainWindow.setTitleBarOverlay({ ...palette, height: 34 });
});

ipcMain.handle("devweb-updater:check", (_event, tag) => checkForUpdates(tag));
ipcMain.handle("devweb-updater:list", () => listAvailableReleases());
ipcMain.handle("devweb-updater:download", () => downloadUpdate());
ipcMain.handle("devweb-updater:install", () => installUpdate());

if (hasSingleInstanceLock) app.whenReady().then(createWindow);
app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
});
