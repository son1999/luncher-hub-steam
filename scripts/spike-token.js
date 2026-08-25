// Do dung mot lan de tra loi cau hoi: access_token tu steam-session co goi
// duoc GetOwnedGames khong, va voi EAuthTokenPlatformType nao.
// Chay: node scripts/spike-token.js
const readline = require('node:readline/promises');
const { LoginSession, EAuthTokenPlatformType } = require('steam-session');
const SteamTotp = require('steam-totp');

async function thu(tenPlatform, accountName, password, sharedSecret) {
  const session = new LoginSession(EAuthTokenPlatformType[tenPlatform]);

  const xong = new Promise((resolve, reject) => {
    session.on('authenticated', () => resolve());
    session.on('error', reject);
    session.on('timeout', () => reject(new Error('het gio cho')));
  });

  await session.startWithCredentials({
    accountName,
    password,
    steamGuardCode: sharedSecret ? SteamTotp.generateAuthCode(sharedSecret) : undefined,
  });

  await xong;

  const steamId = session.steamID.getSteamID64();
  const url =
    'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/' +
    `?access_token=${encodeURIComponent(session.accessToken)}` +
    `&steamid=${steamId}&include_appinfo=true&include_played_free_games=true`;

  const res = await fetch(url);
  const text = await res.text();
  let soGame = null;
  try {
    const json = JSON.parse(text);
    soGame = (json.response && json.response.games) ? json.response.games.length : 0;
  } catch (e) {
    soGame = null;
  }

  return { steamId, http: res.status, soGame, mau: text.slice(0, 200) };
}

(async () => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const accountName = await rl.question('Ten tai khoan Steam: ');
  const password = await rl.question('Mat khau (hien ra man hinh, khong luu vao history): ');
  const sharedSecret = await rl.question('shared_secret (Enter de bo qua): ');
  rl.close();

  for (const platform of ['WebBrowser', 'MobileApp', 'SteamClient']) {
    try {
      const kq = await thu(platform, accountName, password, sharedSecret.trim() || null);
      console.log(`\n[${platform}] steamID ${kq.steamId} — HTTP ${kq.http} — so game: ${kq.soGame}`);
      if (kq.soGame === null || kq.soGame === 0) console.log(`  phan hoi: ${kq.mau}`);
    } catch (e) {
      console.log(`\n[${platform}] LOI: ${e.message}`);
    }
  }
  process.exit(0);
})();
