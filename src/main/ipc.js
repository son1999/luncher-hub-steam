function registerIpc({ ipcMain, deps }) {
  const { accountStore, auth, library, switcher, cache, send } = deps;
  const daDangKy = [];

  function dat(ten, fn) {
    ipcMain.handle(ten, fn);
    daDangKy.push(ten);
  }

  dat('accounts:list', () => accountStore.listAccounts());
  dat('accounts:remove', (_e, id) => accountStore.removeAccount(id));
  dat('accounts:update', (_e, { id, patch }) => accountStore.updateAccount(id, patch));

  dat('auth:qr:begin', async () => auth.beginQr());
  dat('auth:qr:cancel', (_e, sessionId) => auth.cancel(sessionId));
  dat('auth:credentials', async (_e, payload) => auth.beginCredentials(payload));
  dat('auth:guard:submit', async (_e, { sessionId, code }) => auth.submitGuard(sessionId, code));

  // Cho phien xong roi luu tai khoan. Tach khoi beginXxx de renderer khong
  // phai giu ket noi mo trong luc nguoi dung di quet ma.
  dat('auth:finish', async (_e, { sessionId, label, password, sharedSecret, identitySecret }) => {
    const kq = await auth.waitFor(sessionId);
    return accountStore.addAccount({
      label: label || kq.accountName,
      accountName: kq.accountName,
      steamId64: kq.steamId64,
      refreshToken: kq.refreshToken,
      password: password || null,
      sharedSecret: sharedSecret || null,
      identitySecret: identitySecret || null,
      tokenExpiresAt: 0,
    });
  });

  dat('auth:reauth', async (_e, { accountId, sessionId }) => {
    const kq = await auth.waitFor(sessionId);
    return accountStore.updateAccount(accountId, {
      refreshToken: kq.refreshToken,
      needsReauth: false,
    });
  });

  dat('library:refresh', async () => {
    const accounts = accountStore.listAccounts();
    const kq = await library.refreshLibrary(accounts, async (acc) => {
      const refreshToken = accountStore.getSecret(acc.id, 'refreshToken');
      if (!refreshToken) throw new Error('Chua co token. Can dang nhap lai tai khoan nay.');
      return auth.layAccessToken(refreshToken);
    });
    cache.set(kq.games);
    for (const [id, trangThai] of Object.entries(kq.accountStates)) {
      if (trangThai === 'needs_reauth') accountStore.updateAccount(id, { needsReauth: true });
    }
    return kq;
  });

  dat('library:cached', () => cache.get());

  dat('prefs:get', () => accountStore.getPrefs());
  dat('prefs:set', (_e, patch) => accountStore.setPrefs(patch));

  dat('switch:start', async (_e, { accountId, appid }) => {
    const acc = accountStore.listAccounts().find((a) => a.id === accountId);
    if (!acc) throw new Error('Khong tim thay tai khoan.');
    const password = accountStore.getSecret(accountId, 'password');
    return switcher.start({ account: acc, password, appid }, (p) => send('switch:progress', p));
  });

  dat('switch:confirm', (_e, { appid }) => {
    switcher.confirm(appid);
    return true;
  });

  return daDangKy;
}

module.exports = { registerIpc };
