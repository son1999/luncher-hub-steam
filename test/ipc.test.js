const { test } = require('node:test');
const assert = require('node:assert');
const { registerIpc } = require('../src/main/ipc.js');

function fakeIpcMain() {
  const handlers = new Map();
  return {
    handle: (ten, fn) => handlers.set(ten, fn),
    _goi: (ten, payload) => handlers.get(ten)(null, payload),
    _co: (ten) => handlers.has(ten),
  };
}

function deps(overrides) {
  return Object.assign({
    accountStore: {
      listAccounts: () => [{ id: 'a', label: 'A', steamId64: '1', accountName: 'a' }],
      removeAccount: () => true,
      updateAccount: () => ({ id: 'a', label: 'Moi' }),
      addAccount: (d) => ({ id: 'moi', label: d.label }),
      getSecret: () => 'bi-mat',
      getPrefs: () => ({ pinned: [], sort: 'name', activeFilter: null, activeAccountId: null }),
      setPrefs: (p) => Object.assign({ pinned: [], sort: 'name', activeFilter: null, activeAccountId: null }, p),
    },
    auth: {
      beginQr: async () => ({ sessionId: 's1', qrUrl: 'u', expiresAt: 0 }),
      beginCredentials: async () => ({ sessionId: 's1', status: 'pending' }),
      submitGuard: async () => {},
      waitFor: async () => ({ refreshToken: 'r', accessToken: 'a', accountName: 'n', steamId64: '1' }),
      cancel: () => true,
      layAccessToken: async (rt) => `access-tu-${rt}`,
      hanCuaToken: () => Date.now() + 3600000,
    },
    library: { refreshLibrary: async () => ({ games: [], errors: [], accountStates: {} }) },
    switcher: { start: async () => ({ status: 'launching' }), confirm: () => {} },
    cache: { get: () => [], set: () => {} },
    send: () => {},
  }, overrides);
}

const KENH_BAT_BUOC = [
  'accounts:list', 'accounts:remove', 'accounts:update',
  'auth:qr:begin', 'auth:qr:cancel', 'auth:credentials', 'auth:guard:submit',
  'auth:finish', 'auth:reauth',
  'library:refresh', 'library:cached',
  'prefs:get', 'prefs:set',
  'switch:start', 'switch:confirm',
];

test('dang ky du moi kenh trong hop dong IPC cua spec', () => {
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: deps() });
  for (const ten of KENH_BAT_BUOC) {
    assert.ok(ipc._co(ten), `thieu kenh ${ten}`);
  }
});

test('accounts:list khong bao gio tra ra truong bi mat', async () => {
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: deps() });
  const kq = await ipc._goi('accounts:list');
  const xau = JSON.stringify(kq);
  assert.ok(!xau.includes('bi-mat'));
  assert.ok(!xau.includes('enc'));
});

test('switch:start bao loi ro khi tai khoan khong ton tai', async () => {
  const d = deps();
  d.accountStore.listAccounts = () => [];
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: d });
  await assert.rejects(
    ipc._goi('switch:start', { accountId: 'khong-co', appid: 620 }),
    /khong tim thay/i
  );
});

test('library:refresh ghi ket qua vao cache', async () => {
  const ipc = fakeIpcMain();
  let daGhi = null;
  registerIpc({ ipcMain: ipc, deps: deps({ cache: { get: () => [], set: (v) => { daGhi = v; } } }) });
  await ipc._goi('library:refresh');
  assert.deepStrictEqual(daGhi, []);
});

test('library:refresh danh dau needsReauth cho tai khoan token chet', async () => {
  const d = deps();
  const daCapNhat = [];
  d.library = { refreshLibrary: async () => ({ games: [], errors: [], accountStates: { a: 'needs_reauth' } }) };
  d.accountStore.updateAccount = (id, patch) => { daCapNhat.push([id, patch]); return null; };
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: d });
  await ipc._goi('library:refresh');
  assert.deepStrictEqual(daCapNhat, [['a', { needsReauth: true }]]);
});

test('switch:start truyen mat khau giai ma xuong switcher', async () => {
  const d = deps();
  let daNhan = null;
  d.switcher = { start: async (payload) => { daNhan = payload; return { status: 'launching' }; }, confirm: () => {} };
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: d });
  await ipc._goi('switch:start', { accountId: 'a', appid: 620 });
  assert.strictEqual(daNhan.password, 'bi-mat');
  assert.strictEqual(daNhan.appid, 620);
});

test('auth:finish lay ten tai khoan lam nhan khi nguoi dung khong dat', async () => {
  const d = deps();
  let daThem = null;
  d.accountStore.addAccount = (data) => { daThem = data; return { id: 'moi' }; };
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: d });
  await ipc._goi('auth:finish', { sessionId: 's1' });
  assert.strictEqual(daThem.label, 'n');
  assert.strictEqual(daThem.refreshToken, 'r');
});

test('library:refresh doi refresh token sang access token truoc khi goi API', async () => {
  const d = deps();
  const tokenDaDung = [];
  d.library = {
    refreshLibrary: async (accounts, layToken) => {
      for (const acc of accounts) tokenDaDung.push(await layToken(acc));
      return { games: [], errors: [], accountStates: {} };
    },
  };
  d.accountStore.getSecret = () => 'refresh-abc';
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: d });
  await ipc._goi('library:refresh');
  assert.deepStrictEqual(tokenDaDung, ['access-tu-refresh-abc']);
});

test('dung access token da luu khi no con han, khong goi doi token', async () => {
  const d = deps();
  let daGoiDoiToken = false;
  d.auth.layAccessToken = async () => { daGoiDoiToken = true; return 'khong-nen-dung'; };
  d.accountStore.listAccounts = () => [
    { id: 'a', label: 'A', steamId64: '1', accountName: 'a', tokenExpiresAt: Date.now() + 3600000 },
  ];
  d.accountStore.getSecret = (id, f) => (f === 'accessToken' ? 'at-con-han' : 'rt');
  const tokenDaDung = [];
  d.library = {
    refreshLibrary: async (accounts, layToken) => {
      for (const acc of accounts) tokenDaDung.push(await layToken(acc));
      return { games: [], errors: [], accountStates: {} };
    },
  };
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: d });
  await ipc._goi('library:refresh');
  assert.deepStrictEqual(tokenDaDung, ['at-con-han']);
  assert.strictEqual(daGoiDoiToken, false, 'khong duoc goi doi token khi con han');
});

test('access token het han thi doi tu refresh token', async () => {
  const d = deps();
  d.auth.layAccessToken = async (rt) => `at-moi-tu-${rt}`;
  d.accountStore.listAccounts = () => [
    { id: 'a', label: 'A', steamId64: '1', accountName: 'a', tokenExpiresAt: Date.now() - 1000 },
  ];
  d.accountStore.getSecret = (id, f) => (f === 'accessToken' ? 'at-het-han' : 'rt-abc');
  const tokenDaDung = [];
  d.library = {
    refreshLibrary: async (accounts, layToken) => {
      for (const acc of accounts) tokenDaDung.push(await layToken(acc));
      return { games: [], errors: [], accountStates: {} };
    },
  };
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: d });
  await ipc._goi('library:refresh');
  assert.deepStrictEqual(tokenDaDung, ['at-moi-tu-rt-abc']);
});

test('auth:finish luu ca access token va han cua no', async () => {
  const d = deps();
  let daThem = null;
  d.auth.waitFor = async () => ({
    refreshToken: 'r', accessToken: 'a', accessTokenExpiresAt: 1234, accountName: 'n', steamId64: '1',
  });
  d.accountStore.addAccount = (data) => { daThem = data; return { id: 'moi' }; };
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: d });
  await ipc._goi('auth:finish', { sessionId: 's1' });
  assert.strictEqual(daThem.accessToken, 'a');
  assert.strictEqual(daThem.tokenExpiresAt, 1234);
});

test('auth:reauth cap nhat tai khoan cu chu khong tao tai khoan moi', async () => {
  const d = deps();
  let daThem = false;
  let daCapNhat = null;
  d.accountStore.addAccount = () => { daThem = true; return { id: 'moi' }; };
  d.accountStore.updateAccount = (id, patch) => { daCapNhat = [id, patch]; return { id }; };
  d.auth.waitFor = async () => ({
    refreshToken: 'r2', accessToken: 'a2', accessTokenExpiresAt: 999, accountName: 'n', steamId64: '1',
  });
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: d });
  await ipc._goi('auth:reauth', { accountId: 'a', sessionId: 's1' });
  assert.strictEqual(daThem, false, 'khong duoc tao tai khoan moi khi dang nhap lai');
  assert.strictEqual(daCapNhat[0], 'a');
  assert.strictEqual(daCapNhat[1].accessToken, 'a2');
  assert.strictEqual(daCapNhat[1].needsReauth, false);
});

test('auth:reauth cap nhat luon cac seed neu nguoi dung nhap moi', async () => {
  const d = deps();
  let daCapNhat = null;
  d.accountStore.updateAccount = (id, patch) => { daCapNhat = patch; return { id }; };
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: d });
  await ipc._goi('auth:reauth', { accountId: 'a', sessionId: 's1', sharedSecret: 'ss-moi' });
  assert.strictEqual(daCapNhat.sharedSecret, 'ss-moi');
});

test('auth:reauth khong xoa seed cu khi nguoi dung khong nhap gi', async () => {
  const d = deps();
  let daCapNhat = null;
  d.accountStore.updateAccount = (id, patch) => { daCapNhat = patch; return { id }; };
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: d });
  await ipc._goi('auth:reauth', { accountId: 'a', sessionId: 's1' });
  assert.ok(!('sharedSecret' in daCapNhat), 'khong duoc ghi de seed cu bang null');
});
