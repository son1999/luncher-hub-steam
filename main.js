const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron');
const { execFile, exec } = require('node:child_process');
const path = require('node:path');
const Store = require('electron-store');
const SteamTotp = require('steam-totp');
const { LoginSession, EAuthTokenPlatformType } = require('steam-session');
const QRCode = require('qrcode');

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

  // Co dev: nap du lieu gia de xem giao dien ma khong can tai khoan that.
  const demo = process.env.HUB_DEMO === '1' ? require('./src/main/demo-data.js').demoData() : null;

  const auth = createAuth({
    createSession: (platform) => new LoginSession(EAuthTokenPlatformType[platform]),
    totp: SteamTotp,
    qr: { toDataURL: (text) => QRCode.toDataURL(text, { width: 260, margin: 1 }) },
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
      // Che do demo phai kin hoan toan: khong doc va cung khong ghi gi vao
      // du lieu that, ke ca prefs.
      accountStore: demo
        ? Object.assign({}, accountStore, {
            listAccounts: () => demo.accounts,
            getPrefs: () => demo.prefs,
            setPrefs: (patch) => Object.assign(demo.prefs, patch),
          })
        : accountStore,
      auth,
      library,
      switcher,
      cache: {
        get: () => (demo ? demo.games : store.get('libraryCache', [])),
        set: (v) => { if (!demo) store.set('libraryCache', v); },
      },
      send: (kenh, payload) => cuaSo && cuaSo.webContents.send(kenh, payload),
    },
  });

  taoCuaSo();

  // Co dev: chup cua so roi thoat, dung de kiem chung giao dien.
  if (process.env.HUB_SHOT) {
    cuaSo.webContents.once('did-finish-load', async () => {
      // Co dev phu: bam mot nut truoc khi chup, de chup duoc cac man hinh
      // chi mo ra sau tuong tac.
      if (process.env.HUB_SHOT_CLICK) {
        await cuaSo.webContents.executeJavaScript(
          `document.querySelector(${JSON.stringify(process.env.HUB_SHOT_CLICK)}).click()`
        );
      }
      if (process.env.HUB_SHOT_EVAL) {
        const kq = await cuaSo.webContents.executeJavaScript(process.env.HUB_SHOT_EVAL);
        console.log('[HUB_SHOT_EVAL]', kq);
      }
      // CSS :hover chi kich hoat boi chuot that, khong the gia bang event.
      if (process.env.HUB_SHOT_HOVER) {
        const hop = await cuaSo.webContents.executeJavaScript(
          `(() => { const e = document.querySelector(${JSON.stringify(process.env.HUB_SHOT_HOVER)});
             if (!e) return null; const r = e.getBoundingClientRect();
             return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })()`
        );
        if (hop) {
          cuaSo.webContents.sendInputEvent({ type: 'mouseMove', x: hop.x, y: hop.y });
          console.log('[HUB_SHOT_HOVER] da di chuot toi', hop.x, hop.y);
        }
      }

      const cho = Number(process.env.HUB_SHOT_DELAY || 4500);
      await new Promise((r) => setTimeout(r, cho)); // cho anh poster tai xong
      const anh = await cuaSo.webContents.capturePage();
      require('node:fs').writeFileSync(process.env.HUB_SHOT, anh.toPNG());
      app.quit();
    });
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
