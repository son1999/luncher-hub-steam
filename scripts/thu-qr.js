// Tra loi dut diem: access token vua nhan duoc tu QR login co doc duoc
// thu vien game khong.
// Chay: node scripts/thu-qr.js
// Khong ghi gi vao store, khong in token ra man hinh.
const QRCode = require('qrcode');
const { LoginSession, EAuthTokenPlatformType } = require('steam-session');

const ERESULT = {
  1: 'OK', 2: 'Fail', 5: 'InvalidPassword', 8: 'InvalidParam', 15: 'AccessDenied',
  16: 'Timeout', 20: 'ServiceUnavailable', 25: 'LimitExceeded', 26: 'Revoked',
  27: 'Expired', 65: 'RateLimitExceeded', 84: 'RateLimitExceeded',
};

function xemLoi(res) {
  const er = res.headers.get('x-eresult');
  const msg = res.headers.get('x-error_message');
  if (!er && !msg) return '';
  return ` — x-eresult=${er} (${ERESULT[er] || 'khong ro'})${msg ? ` ${msg}` : ''}`;
}

function xemJwt(token) {
  try {
    const p = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString('utf8'));
    return { aud: p.aud, het_han: p.exp ? new Date(p.exp * 1000).toISOString() : null };
  } catch (e) {
    return '(khong doc duoc)';
  }
}

async function thuDocThuVien(nhan, accessToken, steamId) {
  const url =
    'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/' +
    `?access_token=${encodeURIComponent(accessToken)}` +
    `&steamid=${steamId}&include_appinfo=true&include_played_free_games=true`;
  const res = await fetch(url);
  const text = await res.text();
  let so = null;
  try {
    const j = JSON.parse(text);
    so = j.response && j.response.games ? j.response.games.length : 0;
  } catch (e) {}
  console.log(`\n[${nhan}] GetOwnedGames HTTP ${res.status}${xemLoi(res)} — so game: ${so}`);
  if (!so) console.log(`  phan hoi: ${text.slice(0, 300)}`);
  return so;
}

(async () => {
  const platform = process.argv[2] || 'WebBrowser';
  console.log(`Dang mo phien dang nhap QR (platform: ${platform})...\n`);

  const session = new LoginSession(EAuthTokenPlatformType[platform]);
  const xong = new Promise((resolve, reject) => {
    session.on('authenticated', resolve);
    session.on('error', reject);
    session.on('timeout', () => reject(new Error('Het gio cho quet ma.')));
  });

  const kq = await session.startWithQR();
  console.log(await QRCode.toString(kq.qrChallengeUrl, { type: 'terminal', small: true }));
  console.log('Quet ma tren bang Steam Mobile, roi cho o day...\n');

  await xong;

  const steamId = session.steamID.getSteamID64();
  console.log(`Dang nhap OK. Tai khoan: ${session.accountName} — steamID ${steamId}`);
  console.log('access token:', xemJwt(session.accessToken));
  console.log('refresh token:', xemJwt(session.refreshToken));

  const so = await thuDocThuVien('access token vua nhan', session.accessToken, steamId);

  // Cau hoi tiep theo: sau 24h app co tu gia han duoc khong, hay bat nguoi
  // dung quet lai ma QR.
  try {
    await session.refreshAccessToken();
    const so2 = await thuDocThuVien('access token sau khi gia han', session.accessToken, steamId);
    console.log(so2 > 0
      ? '\nGia han token: CHAY DUOC. App tu gia han moi 24h, khong phai quet lai.'
      : '\nGia han token: doi duoc token nhung khong doc duoc thu vien.');
  } catch (e) {
    console.log(`\nGia han token: KHONG CHAY DUOC (${e.message}).`);
    console.log('Nghia la moi 24h nguoi dung phai quet lai ma QR.');
  }

  console.log('\n================ KET LUAN ================');
  if (so > 0) {
    console.log(`Access token doc duoc thu vien: ${so} game. Huong thiet ke dung.`);
  } else {
    console.log('Access token KHONG doc duoc thu vien. Can doi huong sang Web API key.');
  }
  console.log('==========================================');
  process.exit(0);
})().catch((e) => {
  console.error('\nLOI:', e.message);
  process.exit(1);
});
