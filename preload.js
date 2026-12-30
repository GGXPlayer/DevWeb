const { contextBridge, ipcRenderer } = require("electron");

const allowedStatuses = new Set([
    "development", "unsupported", "checking", "current",
    "available", "downloading", "downloaded", "installing", "error"
]);

contextBridge.exposeInMainWorld("devWebUpdater", {
    setWindowTheme: theme => {
        if (["light", "dark", "neon", "red", "orange", "yellow", "green", "light-green", "blue", "light-blue", "purple", "magenta"].includes(theme)) ipcRenderer.send("devweb-window:theme", theme);
    },
    checkForUpdates: tag => ipcRenderer.invoke("devweb-updater:check", tag),
    listReleases: () => ipcRenderer.invoke("devweb-updater:list"),
    downloadUpdate: () => ipcRenderer.invoke("devweb-updater:download"),
    installUpdate: () => ipcRenderer.invoke("devweb-updater:install"),
    onStatus: callback => {
        if (typeof callback !== "function") return () => {};
        const listener = (_event, payload) => {
            if (payload && allowedStatuses.has(payload.status)) callback(payload);
        };
        ipcRenderer.on("devweb-updater:status", listener);
        return () => ipcRenderer.removeListener("devweb-updater:status", listener);
    }
});

let pendingAuthCallback = null;
let authCallbackListener = null;
ipcRenderer.on("devweb-auth:callback", (_event, url) => {
    if (typeof url !== "string" || !url.startsWith("devweb://auth/callback")) return;
    if (authCallbackListener) authCallbackListener(url);
    else pendingAuthCallback = url;
});

contextBridge.exposeInMainWorld("devWebAuth", {
    openExternal: url => ipcRenderer.invoke("devweb-auth:open-external", url),
    onAuthCallback: callback => {
        if (typeof callback !== "function") return () => {};
        authCallbackListener = callback;
        if (pendingAuthCallback) {
            const pending = pendingAuthCallback;
            pendingAuthCallback = null;
            callback(pending);
        }
        return () => {
            if (authCallbackListener === callback) authCallbackListener = null;
        };
    }
});
