const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron');
const { execFile, exec } = require('node:child_process');
const path = require('node:path');
const Store = require('electron-store');
const SteamTotp = require('steam-totp');
const { LoginSession, EAuthTokenPlatformType } = require('steam-session');

const { createSecrets } = require('./src/main/secrets.js');
const { createAccountStore } = require('./src/main/store.js');
const { createAuth } = require('./src/main/auth.js');
const { createLibrary } = require('./src/main/library.js');
const { createSwitcher } = require('./src/main/switcher.js');
const { registerIpc } = require('./src/main/ipc.js');

const store = new Store({ name: 'steam-hub-data' });
let cuaSo = null;

function chayLenh(cmd) {
  return new Promise((resolve) => exec(cmd, () => resolve()));
}

function chayFile(file, args) {
  // execFile goi callback khi tien trinh thoat, ma steam.exe thuong ban giao
  // cho client dang chay roi thoat ngay. Khong coi exit code la loi.
  return new Promise((resolve) => execFile(file, args, () => resolve()));
}

function taoCuaSo() {
  cuaSo = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 940,
    minHeight: 620,
    backgroundColor: '#0b0c0e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  cuaSo.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  const secrets = createSecrets(safeStorage);
  const accountStore = createAccountStore({ store, secrets });

  const auth = createAuth({
    createSession: (platform) => new LoginSession(EAuthTokenPlatformType[platform]),
    totp: SteamTotp,
  });

  const library = createLibrary({ fetchImpl: fetch });

  const switcher = createSwitcher({
    runCommand: chayLenh,
    runFile: chayFile,
    openExternal: (url) => shell.openExternal(url),
    platform: process.platform,
    steamExePath: 'C:\\Program Files (x86)\\Steam\\steam.exe',
  });

  registerIpc({
    ipcMain,
    deps: {
      accountStore,
      auth,
      library,
      switcher,
      cache: {
        get: () => store.get('libraryCache', []),
        set: (v) => store.set('libraryCache', v),
      },
      send: (kenh, payload) => cuaSo && cuaSo.webContents.send(kenh, payload),
    },
  });

  taoCuaSo();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
