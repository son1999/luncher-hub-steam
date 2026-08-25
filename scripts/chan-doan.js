// Chan doan luong doc thu vien voi tai khoan that trong store.
// Chay: npx electron scripts/chan-doan.js
// Chi doc, khong ghi gi. Khong in token ra man hinh.
const { app, safeStorage } = require('electron');
const path = require('node:path');
const Store = require('electron-store');
const { LoginSession, EAuthTokenPlatformType } = require('steam-session');

// safeStorage tren macOS gan khoa Keychain voi ten app. Chay electron truc
// tiep thi ten la "Electron" nen khong mo duoc du lieu do app that ghi ra.
app.setName('steam-multi-account-hub');

function xemJwt(token) {
  try {
    const phan = token.split('.');
    if (phan.length < 2) return '(khong phai JWT)';
    const payload = JSON.parse(Buffer.from(phan[1], 'base64').toString('utf8'));
    return {
      aud: payload.aud,
      iss: payload.iss,
      het_han: payload.exp ? new Date(payload.exp * 1000).toISOString() : null,
      con_han: payload.exp ? (payload.exp * 1000 > Date.now() ? 'CON HAN' : 'HET HAN') : '?',
    };
  } catch (e) {
    return `(khong doc duoc: ${e.message})`;
  }
}

app.whenReady().then(async () => {
  // Chay electron truc tiep thi app name khac voi khi chay "electron .",
  // nen userData tro sang thu muc khac. Tro thang vao thu muc that.
  const thuMuc = path.join(app.getPath('appData'), 'steam-multi-account-hub');
  console.log('Doc store tai:', thuMuc);
  const store = new Store({ name: 'steam-hub-data', cwd: thuMuc });
  const accounts = store.get('accounts', []);
  console.log(`\nSo tai khoan trong store: ${accounts.length}`);

  for (const acc of accounts) {
    console.log(`\n=== ${acc.label} (${acc.accountName}) steamID ${acc.steamId64} ===`);
    console.log(`needsReauth trong store: ${acc.needsReauth}`);

    let refreshToken;
    try {
      refreshToken = safeStorage.decryptString(Buffer.from(acc.encRefreshToken, 'base64'));
    } catch (e) {
      console.log(`KHONG GIAI MA DUOC refresh token: ${e.message}`);
      continue;
    }
    console.log('refresh token:', xemJwt(refreshToken));

    // Duong chinh thuc cua Steam: doi refresh token lay access token.
    try {
      const body = new URLSearchParams({
        refresh_token: refreshToken,
        steamid: acc.steamId64,
      });
      const res = await fetch(
        'https://api.steampowered.com/IAuthenticationService/GenerateAccessTokenForApp/v1/',
        { method: 'POST', body }
      );
      const text = await res.text();
      console.log(`\n[GenerateAccessTokenForApp] HTTP ${res.status}`);
      let accessToken = null;
      try {
        accessToken = JSON.parse(text).response.access_token;
      } catch (e) {}
      if (!accessToken) console.log('  phan hoi tho:', JSON.stringify(text.slice(0, 400)));
      if (accessToken) {
        console.log('  access token:', xemJwt(accessToken));
        const url =
          'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/' +
          `?access_token=${encodeURIComponent(accessToken)}` +
          `&steamid=${acc.steamId64}&include_appinfo=true&include_played_free_games=true`;
        const r2 = await fetch(url);
        const t2 = await r2.text();
        let so = '(khong parse duoc)';
        try {
          const j = JSON.parse(t2);
          so = j.response && j.response.games ? j.response.games.length : 0;
        } catch (e) {}
        console.log(`  GetOwnedGames HTTP ${r2.status} — so game: ${so}`);
        if (so === 0 || typeof so === 'string') console.log('  phan hoi:', t2.slice(0, 300));
      }
    } catch (e) {
      console.log('[GenerateAccessTokenForApp] LOI:', e.message);
    }

    for (const [ten, tham] of [
      ['khong steamid', { refresh_token: refreshToken }],
      ['renewal_type=0', { refresh_token: refreshToken, steamid: acc.steamId64, renewal_type: '0' }],
    ]) {
      try {
        const r = await fetch(
          'https://api.steampowered.com/IAuthenticationService/GenerateAccessTokenForApp/v1/',
          { method: 'POST', body: new URLSearchParams(tham) }
        );
        const t = await r.text();
        console.log(`[GenerateAccessTokenForApp ${ten}] HTTP ${r.status} — ${JSON.stringify(t.slice(0, 200))}`);
      } catch (e) {
        console.log(`[GenerateAccessTokenForApp ${ten}] LOI:`, e.message);
      }
    }

    // Thu gui thang refresh token nhu access token, de xac nhan no sai.
    try {
      const url =
        'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/' +
        `?access_token=${encodeURIComponent(refreshToken)}&steamid=${acc.steamId64}`;
      const r = await fetch(url);
      console.log(`\n[gui thang refresh token] HTTP ${r.status} (mong doi 401)`);
    } catch (e) {
      console.log('[gui thang refresh token] LOI:', e.message);
    }

    for (const ten of ['WebBrowser']) {
      try {
        const s = new LoginSession(EAuthTokenPlatformType[ten]);
        s.refreshToken = refreshToken;
        await s.refreshAccessToken();
        console.log(`\n[${ten}] doi token OK. access token:`, xemJwt(s.accessToken));

        const url =
          'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/' +
          `?access_token=${encodeURIComponent(s.accessToken)}` +
          `&steamid=${acc.steamId64}&include_appinfo=true&include_played_free_games=true`;
        const res = await fetch(url);
        const text = await res.text();
        let soGame = '(khong parse duoc)';
        try {
          const j = JSON.parse(text);
          soGame = j.response && j.response.games ? j.response.games.length : 0;
        } catch (e) {}
        console.log(`[${ten}] GetOwnedGames HTTP ${res.status} — so game: ${soGame}`);
        if (soGame === 0 || soGame === '(khong parse duoc)') {
          console.log(`[${ten}] phan hoi tho: ${text.slice(0, 300)}`);
        }
      } catch (e) {
        console.log(`\n[${ten}] LOI: ${e.message}`);
      }
    }
  }

  app.quit();
});
