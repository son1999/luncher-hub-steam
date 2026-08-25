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
      // Giu luon access token vua nhan duoc. Di xin lai tu refresh token la
      // buoc hay hong nhat trong ca luong, tranh duoc thi tranh.
      accessToken: kq.accessToken,
      tokenExpiresAt: kq.accessTokenExpiresAt || 0,
      password: password || null,
      sharedSecret: sharedSecret || null,
      identitySecret: identitySecret || null,
    });
  });

  dat('auth:reauth', async (_e, { accountId, sessionId, password, sharedSecret, identitySecret }) => {
    const kq = await auth.waitFor(sessionId);
    const patch = {
      refreshToken: kq.refreshToken,
      accessToken: kq.accessToken,
      tokenExpiresAt: kq.accessTokenExpiresAt || 0,
      needsReauth: false,
    };
    // Chi ghi de seed khi nguoi dung that su nhap moi. Truyen null vao day
    // se xoa mat seed cu ho da luu tu truoc.
    if (password) patch.password = password;
    if (sharedSecret) patch.sharedSecret = sharedSecret;
    if (identitySecret) patch.identitySecret = identitySecret;
    return accountStore.updateAccount(accountId, patch);
  });

  dat('library:refresh', async () => {
    const accounts = accountStore.listAccounts();
    const kq = await library.refreshLibrary(accounts, async (acc) => {
      // Con han thi dung thang, khoi phai xin lai.
      const daCo = accountStore.getSecret(acc.id, 'accessToken');
      if (daCo && acc.tokenExpiresAt > Date.now()) return daCo;

      const refreshToken = accountStore.getSecret(acc.id, 'refreshToken');
      if (!refreshToken) throw new Error('Chua co token. Can dang nhap lai tai khoan nay.');

      const moi = await auth.layAccessToken(refreshToken);
      accountStore.updateAccount(acc.id, {
        accessToken: moi,
        tokenExpiresAt: auth.hanCuaToken(moi),
      });
      return moi;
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
