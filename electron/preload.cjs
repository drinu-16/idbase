const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("idbaseDesktop", {
  loadSync: () => ipcRenderer.sendSync("db:load"),
  save: (json) => ipcRenderer.send("db:save", json),
  writeFile: (path, data) => ipcRenderer.invoke("file:write", path, data),
  removeFile: (path) => ipcRenderer.invoke("file:remove", path),
});
