const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  shell
} = require("electron");
const { autoUpdater } = require("electron-updater");
const fs = require("node:fs/promises");
const path = require("node:path");
const http = require("node:http");

const isDev = !app.isPackaged;
let mainWindow;
let updateState = { status: "idle", message: "Updates not checked yet" };

const DEFAULT_STATE = {
  schemaVersion: 2,
  updatedAt: null,
  energyMode: "Normal",
  currentWeek: "",
  activeTab: "overview",
  preSeason: [
    { id: "brand", title: "Lock in 2027 content pillars and voice", done: false },
    { id: "profiles", title: "Refresh Twitch, TikTok and Instagram profiles", done: false },
    { id: "workflow", title: "Set up Pro Tools templates and recording workflow", done: false },
    { id: "assets", title: "Prepare reusable stream and reel visual assets", done: false },
    { id: "calendar", title: "Define weekly quotas and recovery rules", done: false }
  ],
  songs: [
    { id: "song1", name: "April Cover", releaseMonth: "April", status: "Planning", progress: 0, tasks: ["Choose song and arrangement", "Track drums", "Track guitars and bass", "Record vocals", "Edit, mix and film", "Publish full cover"] },
    { id: "song2", name: "August Cover", releaseMonth: "August", status: "Queued", progress: 0, tasks: ["Choose song and arrangement", "Track drums", "Track guitars and bass", "Record vocals", "Edit, mix and film", "Publish full cover"] },
    { id: "song3", name: "December Cover", releaseMonth: "December", status: "Queued", progress: 0, tasks: ["Choose song and arrangement", "Track drums", "Track guitars and bass", "Record vocals", "Edit, mix and film", "Publish full cover"] }
  ],
  waterfall: {
    downstream: [
      "Isolated drums playthrough",
      "Guitar breakdown / lead riff",
      "Bass + vocal buildup",
      "Split-screen comparison",
      "Tracking outtakes"
    ],
    completed: {},
    bridgeIdeas: ["Candid monthly photo dump", "20–30 second standalone riff reel"]
  },
  quotas: {
    streams: 2,
    shortForm: 2,
    musicProgress: 2,
    community: 1
  },
  weeklyProgress: { streams: 0, shortForm: 0, musicProgress: 0, community: 0 },
  archivedWeeks: [],
  streamHooks: [],
  pivotLogs: [],
  chatHistory: [],
  contentItems: [],
  streamPillars: [
    { name: "Silly Incremental / Clicker Games", detail: "Low-focus, high-chat beat-the-clock challenges. Nodebuster, Digseum, The Gnorp Apologue, Rusty's Retirement." },
    { name: "Watch Me Cook a Cover", detail: "60–90 minute Pro Tools tracking or mixing sessions. Let chat pick takes, tones and arrangement choices." },
    { name: "Chat-Driven Minecraft", detail: "One- or two-stream challenges, odd datapacks, cozy playlist building. Avoid sprawling solo projects." },
    { name: "Tarkov PvE with Viewer Stakes", detail: "Viewer-picked terrible builds, zero-to-hero rules and boss-hunt predictions. Keep routine grinding off-stream." }
  ]
};

function dataPaths() {
  const base = app.getPath("userData");
  return {
    base,
    state: path.join(base, "cadence-state.json"),
    backups: path.join(base, "backups")
  };
}

async function ensureStorage() {
  const p = dataPaths();
  await fs.mkdir(p.backups, { recursive: true });
  try {
    await fs.access(p.state);
  } catch {
    await fs.writeFile(p.state, JSON.stringify(DEFAULT_STATE, null, 2), "utf8");
  }
}

function migrateState(parsed) {
  const state = { ...structuredClone(DEFAULT_STATE), ...parsed };
  state.schemaVersion = 2;
  state.contentItems = Array.isArray(state.contentItems) ? state.contentItems : [];
  state.songs = Array.isArray(state.songs) ? state.songs.map(song => ({
    ...song,
    taskDone: song.taskDone && typeof song.taskDone === "object" ? song.taskDone : {}
  })) : structuredClone(DEFAULT_STATE.songs);
  state.archivedWeeks = Array.isArray(state.archivedWeeks) ? state.archivedWeeks : [];
  return state;
}

async function readState() {
  await ensureStorage();
  const p = dataPaths();
  try {
    const parsed = JSON.parse(await fs.readFile(p.state, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid state file");
    const migrated = migrateState(parsed);
    if (parsed.schemaVersion !== 2) await writeState(migrated);
    return migrated;
  } catch (error) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await fs.rename(p.state, path.join(p.backups, "cadence-corrupt-" + stamp + ".json")).catch(() => {});
    const backups = (await fs.readdir(p.backups)).filter(n => n === "cadence-last-good.json" || /^cadence-\\d{4}-\\d{2}-\\d{2}\\.json$/.test(n)).sort((a, b) => a === "cadence-last-good.json" ? -1 : b === "cadence-last-good.json" ? 1 : b.localeCompare(a));
    for (const name of backups) {
      try {
        const backup = JSON.parse(await fs.readFile(path.join(p.backups, name), "utf8"));
        if (backup && typeof backup === "object" && Array.isArray(backup.songs)) {
          const restored = migrateState(backup);
          await writeState(restored);
          return restored;
        }
      } catch {}
    }
    const fresh = structuredClone(DEFAULT_STATE);
    await writeState(fresh);
    return fresh;
  }
}

async function writeState(state) {
  await ensureStorage();
  if (!state || typeof state !== "object" || Array.isArray(state)) throw new Error("Invalid application state.");
  const safe = { ...migrateState(state), schemaVersion: 2, updatedAt: new Date().toISOString() };
  const p = dataPaths();
  const temp = `${p.state}.tmp`;
  try { await fs.copyFile(p.state, path.join(p.backups, "cadence-last-good.json")); } catch {}
  await fs.writeFile(temp, JSON.stringify(safe, null, 2), "utf8");
  await fs.rename(temp, p.state);
  return safe;
}

async function dailyBackup() {
  await ensureStorage();
  const p = dataPaths();
  const today = new Date().toISOString().slice(0, 10);
  const target = path.join(p.backups, `cadence-${today}.json`);
  try {
    await fs.access(target);
  } catch {
    try {
      await fs.copyFile(p.state, target);
    } catch {}
  }
  const names = (await fs.readdir(p.backups))
    .filter(n => /^cadence-\d{4}-\d{2}-\d{2}\.json$/.test(n))
    .sort()
    .reverse();
  for (const old of names.slice(30)) {
    await fs.unlink(path.join(p.backups, old)).catch(() => {});
  }
}

function sendUpdateState() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("updates:status", updateState);
  }
}

function setUpdate(status, message) {
  updateState = { status, message };
  sendUpdateState();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 980,
    minWidth: 1180,
    minHeight: 760,
    backgroundColor: "#111214",
    title: "Cadence Studio",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.loadFile(path.join(__dirname, "index.html"));
  if (isDev) mainWindow.webContents.openDevTools({ mode: "detach" });
}

function ollamaRequest(method, route, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? Buffer.from(JSON.stringify(body)) : null;
    const req = http.request({
      hostname: "127.0.0.1",
      port: 11434,
      path: route,
      method,
      timeout: 120000,
      headers: payload ? {
        "Content-Type": "application/json",
        "Content-Length": payload.length
      } : {}
    }, res => {
      let raw = "";
      res.setEncoding("utf8");
      res.on("data", chunk => raw += chunk);
      res.on("end", () => {
        let parsed;
        try { parsed = JSON.parse(raw); } catch { parsed = { raw }; }
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(parsed);
        else reject(new Error(parsed.error || `Ollama returned HTTP ${res.statusCode}`));
      });
    });
    req.on("timeout", () => req.destroy(new Error("Ollama request timed out.")));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

app.whenReady().then(async () => {
  await ensureStorage();
  await dailyBackup();
  createWindow();

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("checking-for-update", () => setUpdate("checking", "Checking GitHub Releases…"));
  autoUpdater.on("update-available", info => setUpdate("available", `Version ${info.version} is available`));
  autoUpdater.on("update-not-available", () => setUpdate("current", "You are on the latest version"));
  autoUpdater.on("download-progress", p => setUpdate("downloading", `Downloading update · ${Math.round(p.percent)}%`));
  autoUpdater.on("update-downloaded", () => setUpdate("downloaded", "Update ready · restart to install"));
  autoUpdater.on("error", err => setUpdate("error", `Update check failed: ${err.message}`));
  if (!isDev) setTimeout(() => autoUpdater.checkForUpdates().catch(() => {}), 3500);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle("state:load", () => readState());
ipcMain.handle("state:save", async (_event, state) => writeState(state));
ipcMain.handle("storage:open", async () => {
  await ensureStorage();
  return shell.openPath(dataPaths().base);
});
ipcMain.handle("storage:export", async (_event, state) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: "Export Cadence Studio backup",
    defaultPath: `cadence-studio-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: "JSON Backup", extensions: ["json"] }]
  });
  if (result.canceled || !result.filePath) return { canceled: true };
  await fs.writeFile(result.filePath, JSON.stringify(state, null, 2), "utf8");
  return { canceled: false, filePath: result.filePath };
});
ipcMain.handle("storage:import", async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: "Restore Cadence Studio backup",
    properties: ["openFile"],
    filters: [{ name: "JSON Backup", extensions: ["json"] }]
  });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  const parsed = JSON.parse(await fs.readFile(result.filePaths[0], "utf8"));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !Array.isArray(parsed.songs) || !parsed.quotas || typeof parsed.quotas !== "object") {
    throw new Error("This file does not look like a Cadence Studio backup.");
  }
  await writeState(migrateState(parsed));
  return { canceled: false, state: await readState() };
});
ipcMain.handle("ollama:models", async () => {
  const data = await ollamaRequest("GET", "/api/tags");
  return (data.models || []).map(m => ({ name: m.name, size: m.size || 0 }));
});
ipcMain.handle("ollama:chat", async (_event, { model, messages, system }) => {
  if (!model) throw new Error("Choose an Ollama model first.");
  const response = await ollamaRequest("POST", "/api/chat", {
    model,
    stream: false,
    messages: [{ role: "system", content: system }, ...messages]
  });
  return response.message?.content || "Ollama returned an empty response.";
});
ipcMain.handle("updates:check", async () => {
  if (isDev) {
    setUpdate("dev", "Update checks are available in packaged builds.");
    return updateState;
  }
  await autoUpdater.checkForUpdates();
  return updateState;
});
ipcMain.handle("updates:download", async () => {
  setUpdate("downloading", "Downloading update…");
  return autoUpdater.downloadUpdate();
});
ipcMain.handle("updates:install", () => autoUpdater.quitAndInstall());
ipcMain.handle("app:version", () => app.getVersion());
