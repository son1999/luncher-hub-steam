// Moi loi goi steam-session nam trong file nay. Thu vien do dung lai giao
// thuc tu quan sat chu khong phai SDK chinh thuc, nen khoanh vung de khi no
// hong thi chi mot cho phai sua.
// Token cua Steam la JWT; truong exp cho biet no song den bao gio. Doc duoc
// han thi khong phai goi API chi de biet token con dung duoc khong.
function hanCuaToken(token) {
  if (!token || typeof token !== 'string') return 0;
  const phan = token.split('.');
  if (phan.length < 2) return 0;
  try {
    const payload = JSON.parse(Buffer.from(phan[1], 'base64').toString('utf8'));
    return payload.exp ? payload.exp * 1000 : 0;
  } catch (e) {
    return 0;
  }
}

function createAuth({ createSession, totp, qr, now }) {
  const dongHo = now || (() => Date.now());
  const phienDangMo = new Map();

  function moiPhien(session) {
    const id = `s${dongHo()}-${Math.random().toString(36).slice(2, 8)}`;

    const ketQua = new Promise((resolve, reject) => {
      session.on('authenticated', () => {
        resolve({
          refreshToken: session.refreshToken,
          accessToken: session.accessToken,
          accessTokenExpiresAt: hanCuaToken(session.accessToken),
          accountName: session.accountName,
          steamId64: session.steamID.getSteamID64(),
        });
        phienDangMo.delete(id);
      });
      session.on('error', (e) => {
        reject(e);
        phienDangMo.delete(id);
      });
      session.on('timeout', () => {
        reject(new Error('Phien dang nhap het gio cho. Thu lai.'));
        phienDangMo.delete(id);
      });
    });

    // Khong de promise bi tu choi ma khong ai bat -> canh bao cua Node.
    ketQua.catch(() => {});

    phienDangMo.set(id, { session, ketQua });
    return id;
  }

  function lay(sessionId) {
    const ban = phienDangMo.get(sessionId);
    if (!ban) throw new Error('Phien dang nhap khong con ton tai.');
    return ban;
  }

  async function beginQr() {
    const session = createSession('WebBrowser');
    const sessionId = moiPhien(session);
    const kq = await session.startWithQR();
    // Ve ma ngay o tien trinh chinh roi gui anh sang; renderer khong can
    // thu vien QR nao, va CSP van chan duoc script tu xa.
    const qrDataUrl = await qr.toDataURL(kq.qrChallengeUrl);
    return {
      sessionId,
      qrUrl: kq.qrChallengeUrl,
      qrDataUrl,
      expiresAt: dongHo() + 2 * 60 * 1000,
    };
  }

  async function beginCredentials({ accountName, password, sharedSecret }) {
    const session = createSession('WebBrowser');
    const sessionId = moiPhien(session);
    const kq = await session.startWithCredentials({
      accountName,
      password,
      // Chi sinh ma khi that su co seed. Khong bao gio bia ma.
      steamGuardCode: sharedSecret ? totp.generateAuthCode(sharedSecret) : undefined,
    });
    return { sessionId, status: kq && kq.actionRequired ? 'needs_guard' : 'pending' };
  }

  async function submitGuard(sessionId, code) {
    await lay(sessionId).session.submitSteamGuardCode(code);
  }

  function waitFor(sessionId) {
    return lay(sessionId).ketQua;
  }

  // refresh_token va access_token la hai thu khac nhau: refresh_token chi
  // dung de doi lay access_token, gui thang no vao Web API thi Steam tra 401.
  // Phien o day song rat ngan nen khong dua vao phienDangMo.
  async function layAccessToken(refreshToken) {
    const session = createSession('WebBrowser');
    session.refreshToken = refreshToken;
    await session.refreshAccessToken();
    return session.accessToken;
  }

  function cancel(sessionId) {
    const ban = phienDangMo.get(sessionId);
    if (!ban) return false;
    phienDangMo.delete(sessionId);
    Promise.resolve(ban.session.cancelLoginAttempt()).catch(() => {});
    return true;
  }

  return {
    beginQr,
    beginCredentials,
    submitGuard,
    waitFor,
    layAccessToken,
    hanCuaToken,
    cancel,
    activeCount: () => phienDangMo.size,
  };
}

module.exports = { createAuth, hanCuaToken };
