// IDBase desktop: runs the app fully on this PC. Data is saved in the user's AppData folder.
const { app, BrowserWindow, ipcMain, protocol, net, shell, Menu } = require("electron");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
  { scheme: "idbfile", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

const DIST = path.join(__dirname, "..", "dist");
const dataDir = () => app.getPath("userData");
const dbFile = () => path.join(dataDir(), "idbase-data.json");
const filesDir = () => path.join(dataDir(), "files");

function safeJoin(base, rel) {
  const p = path.normalize(path.join(base, rel));
  if (!p.startsWith(base)) throw new Error("Invalid path");
  return p;
}

ipcMain.on("db:load", (e) => {
  try {
    e.returnValue = fs.existsSync(dbFile()) ? fs.readFileSync(dbFile(), "utf8") : null;
  } catch {
    e.returnValue = null;
  }
});
ipcMain.on("db:save", (_e, json) => {
  const tmp = dbFile() + ".tmp";
  fs.writeFileSync(tmp, json);
  if (fs.existsSync(dbFile())) fs.copyFileSync(dbFile(), dbFile() + ".bak");
  fs.renameSync(tmp, dbFile());
});
ipcMain.handle("file:write", (_e, rel, data) => {
  const p = safeJoin(filesDir(), rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, Buffer.from(data));
});
ipcMain.handle("file:remove", (_e, rel) => {
  const p = safeJoin(filesDir(), rel);
  if (fs.existsSync(p)) fs.unlinkSync(p);
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    backgroundColor: "#0f172a",
    title: "IDBase",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("app://")) return { action: "allow" };
    shell.openExternal(url);
    return { action: "deny" };
  });
  win.loadURL("app://local/");
}

app.whenReady().then(() => {
  protocol.handle("app", (req) => {
    const { pathname } = new URL(req.url);
    let file = safeJoin(DIST, decodeURIComponent(pathname));
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, "index.html");
    return net.fetch(pathToFileURL(file).toString());
  });
  protocol.handle("idbfile", (req) => {
    const { pathname } = new URL(req.url);
    const file = safeJoin(filesDir(), decodeURIComponent(pathname));
    return net.fetch(pathToFileURL(file).toString());
  });

  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "File",
        submenu: [
          { label: "Open data folder (for backups)", click: () => shell.openPath(dataDir()) },
          { type: "separator" },
          { role: "quit" },
        ],
      },
      { role: "editMenu" },
      { role: "viewMenu" },
    ]),
  );

  createWindow();
  app.on("activate", () => BrowserWindow.getAllWindows().length === 0 && createWindow());
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
