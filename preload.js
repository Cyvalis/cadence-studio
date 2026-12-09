const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("cadence", {
  loadState: () => ipcRenderer.invoke("state:load"),
  saveState: state => ipcRenderer.invoke("state:save", state),
  openDataFolder: () => ipcRenderer.invoke("storage:open"),
  exportBackup: state => ipcRenderer.invoke("storage:export", state),
  importBackup: () => ipcRenderer.invoke("storage:import"),
  getOllamaModels: () => ipcRenderer.invoke("ollama:models"),
  askOllama: payload => ipcRenderer.invoke("ollama:chat", payload),
  checkForUpdates: () => ipcRenderer.invoke("updates:check"),
  downloadUpdate: () => ipcRenderer.invoke("updates:download"),
  installUpdate: () => ipcRenderer.invoke("updates:install"),
  getVersion: () => ipcRenderer.invoke("app:version"),
  onUpdateStatus: callback => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on("updates:status", listener);
    return () => ipcRenderer.removeListener("updates:status", listener);
  }
});
