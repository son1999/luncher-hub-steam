const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron');
const { execFile, exec } = require('child_process');
const path = require('path');
const https = require('https');
const Store = require('electron-store');

// ---------------------------------------------------------------------------
// Persistent storage (accounts + cached library). Passwords are encrypted at
// rest with Electron's OS-level safeStorage (DPAPI on Windows) - never stored
// in plain text on disk.
// ---------------------------------------------------------------------------
const store = new Store({ name: 'steam-hub-data' });

function getAccounts() {
  return store.get('accounts', []);
}

function saveAccounts(accounts) {
  store.set('accounts', accounts);
}

function encryptPassword(plain) {
  if (!plain) return null;
  if (!safeStorage.isEncryptionAvailable()) return null; // fallback: caller must type password each time
  return safeStorage.encryptString(plain).toString('base64');
}

function decryptPassword(encoded) {
  if (!encoded) return null;
  try {
    return safeStorage.decryptString(Buffer.from(encoded, 'base64'));
  } catch (e) {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Steam Web API - fetch owned games for one account.
// Each account needs its own Web API key (steamcommunity.com/dev/apikey)
// and its steamid64. Game Details Privacy must be "Public" for this to work
// (Steam Web API cannot read a private library even with a key).
// ---------------------------------------------------------------------------
function fetchOwnedGames(apiKey, steamId64) {
  return new Promise((resolve, reject) => {
    const url = `https://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/?key=${encodeURIComponent(
      apiKey
    )}&steamid=${encodeURIComponent(steamId64)}&format=json&include_appinfo=true&include_played_free_games=true`;

    https
      .get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            const games = (json.response && json.response.games) || [];
            resolve(
              games.map((g) => ({
                appid: g.appid,
                name: g.name,
                icon: g.img_icon_url
                  ? `https://media.steampowered.com/steamcommunity/public/images/apps/${g.appid}/${g.img_icon_url}.jpg`
                  : null,
              }))
            );
          } catch (e) {
            reject(new Error('Khong doc duoc phan hoi tu Steam API (kiem tra API key / SteamID / Game Details Privacy).'));
          }
        });
      })
      .on('error', reject);
  });
}

// ---------------------------------------------------------------------------
// Windows-only Steam process + registry control.
// Steam must be fully closed before the AutoLoginUser registry value change
// takes effect on next launch, otherwise it keeps the currently active session.
// ---------------------------------------------------------------------------
function killSteam() {
  return new Promise((resolve) => {
    exec('taskkill /IM steam.exe /F /T', () => resolve()); // ignore errors (may already be closed)
  });
}

function setAutoLoginUser(username) {
  return new Promise((resolve, reject) => {
    execFile(
      'reg',
      ['add', 'HKCU\\Software\\Valve\\Steam', '/v', 'AutoLoginUser', '/t', 'REG_SZ', '/d', username, '/f'],
      (err) => (err ? reject(err) : resolve())
    );
  });
}

function findSteamExe() {
  // Common default install path; user can override via account.steamExePath if needed later.
  return 'C:\\Program Files (x86)\\Steam\\steam.exe';
}

function launchSteamWithLogin(username, password) {
  return new Promise((resolve, reject) => {
    const steamExe = findSteamExe();
    const args = password ? ['-login', username, password] : [];
    execFile(steamExe, args, (err) => {
      // execFile's callback fires on process EXIT for some launchers, or immediately
      // once steam.exe hands off to the running client - either way we don't treat
      // a non-zero/late exit as fatal, Steam's own updater often behaves this way.
      resolve();
    });
  });
}

function launchGame(appid) {
  shell.openExternal(`steam://run/${appid}`);
}

// ---------------------------------------------------------------------------
// Window
// ---------------------------------------------------------------------------
function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0f1216',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ---------------------------------------------------------------------------
// IPC: Accounts CRUD
// ---------------------------------------------------------------------------
ipcMain.handle('accounts:list', () => {
  return getAccounts().map(({ encryptedPassword, ...rest }) => rest); // never send password blob to renderer
});

ipcMain.handle('accounts:add', (_e, account) => {
  const accounts = getAccounts();
  const encryptedPassword = account.password ? encryptPassword(account.password) : null;
  accounts.push({
    id: `${Date.now()}`,
    label: account.label,
    username: account.username,
    steamId64: account.steamId64,
    apiKey: account.apiKey,
    hasGuard: !!account.hasGuard,
    rememberPassword: !!account.rememberPassword,
    encryptedPassword,
  });
  saveAccounts(accounts);
  return true;
});

ipcMain.handle('accounts:remove', (_e, id) => {
  saveAccounts(getAccounts().filter((a) => a.id !== id));
  return true;
});

// ---------------------------------------------------------------------------
// IPC: Library - fetch + merge games across all accounts
// ---------------------------------------------------------------------------
ipcMain.handle('library:refresh', async () => {
  const accounts = getAccounts();
  const merged = new Map(); // appid -> { appid, name, icon, ownedBy: [accountId,...] }
  const errors = [];

  for (const acc of accounts) {
    if (!acc.apiKey || !acc.steamId64) {
      errors.push(`${acc.label}: thieu API key hoac SteamID64, bo qua.`);
      continue;
    }
    try {
      const games = await fetchOwnedGames(acc.apiKey, acc.steamId64);
      for (const g of games) {
        if (!merged.has(g.appid)) {
          merged.set(g.appid, { ...g, ownedBy: [] });
        }
        merged.get(g.appid).ownedBy.push(acc.id);
      }
    } catch (e) {
      errors.push(`${acc.label}: ${e.message}`);
    }
  }

  const gameList = Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name));
  store.set('libraryCache', gameList);
  return { games: gameList, errors };
});

ipcMain.handle('library:cached', () => {
  return store.get('libraryCache', []);
});

// ---------------------------------------------------------------------------
// IPC: Switch account + launch game
// step 1 (switch:start) closes Steam, sets registry, relaunches Steam.
//   - if the chosen account has no Guard -> returns { status: 'launching' }
//     and the renderer proceeds straight to switch:confirm after a short delay.
//   - if it has Guard -> returns { status: 'needs_guard' } and the renderer
//     shows a prompt asking the user to enter the code in the Steam window,
//     then call switch:confirm once they've done so.
// ---------------------------------------------------------------------------
ipcMain.handle('switch:start', async (_e, { accountId, appid }) => {
  const accounts = getAccounts();
  const acc = accounts.find((a) => a.id === accountId);
  if (!acc) throw new Error('Khong tim thay tai khoan.');

  await killSteam();
  await setAutoLoginUser(acc.username);

  const password = acc.rememberPassword ? null : decryptPassword(acc.encryptedPassword);
  await launchSteamWithLogin(acc.username, password);

  return { status: acc.hasGuard ? 'needs_guard' : 'launching', appid };
});

ipcMain.handle('switch:confirm', (_e, { appid }) => {
  launchGame(appid);
  return true;
});
