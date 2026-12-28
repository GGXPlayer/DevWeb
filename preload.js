const { contextBridge, ipcRenderer } = require("electron");

const allowedStatuses = new Set([
    "development", "unsupported", "checking", "current",
    "available", "downloading", "downloaded", "installing", "error"
]);

contextBridge.exposeInMainWorld("devWebUpdater", {
    checkForUpdates: () => ipcRenderer.invoke("devweb-updater:check"),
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
