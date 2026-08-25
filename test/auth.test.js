const { test } = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const { createAuth } = require('../src/main/auth.js');

class FakeSession extends EventEmitter {
  constructor() {
    super();
    this.daHuy = false;
    this.maDaNop = null;
  }
  async startWithQR() {
    return { qrChallengeUrl: 'https://s.team/q/1/123' };
  }
  async startWithCredentials(opts) {
    this.optsDaNhan = opts;
    return { actionRequired: this.canGuard === true, validActions: [] };
  }
  async submitSteamGuardCode(code) { this.maDaNop = code; }
  async refreshAccessToken() {
    if (this.refreshToken === 'token-chet') throw new Error('refresh token het han');
    this.accessToken = `access-tu-${this.refreshToken}`;
  }
  async cancelLoginAttempt() { this.daHuy = true; }
  xacThucXong() {
    this.refreshToken = 'refresh-abc';
    this.accessToken = 'access-xyz';
    this.accountName = 'sonnt';
    this.steamID = { getSteamID64: () => '76561198000000000' };
    this.emit('authenticated');
  }
}

function setup() {
  const daTao = [];
  const auth = createAuth({
    createSession: () => { const s = new FakeSession(); daTao.push(s); return s; },
    totp: { generateAuthCode: (secret) => `MA-${secret}` },
    qr: { toDataURL: async (text) => `data:image/png;base64,QR(${text})` },
  });
  return { auth, daTao };
}

test('beginQr tra ve url thach thuc de ve ma', async () => {
  const { auth } = setup();
  const kq = await auth.beginQr();
  assert.strictEqual(kq.qrUrl, 'https://s.team/q/1/123');
  assert.ok(kq.sessionId);
});

test('beginQr ve san anh QR o tien trinh chinh', async () => {
  const { auth } = setup();
  const kq = await auth.beginQr();
  assert.strictEqual(kq.qrDataUrl, 'data:image/png;base64,QR(https://s.team/q/1/123)');
});

test('waitFor tra ve token sau khi phien xac thuc xong', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginQr();
  const cho = auth.waitFor(sessionId);
  daTao[0].xacThucXong();
  const kq = await cho;
  assert.strictEqual(kq.refreshToken, 'refresh-abc');
  assert.strictEqual(kq.accessToken, 'access-xyz');
  assert.strictEqual(kq.accountName, 'sonnt');
  assert.strictEqual(kq.steamId64, '76561198000000000');
});

test('co sharedSecret thi tu sinh ma guard, khong hoi nguoi dung', async () => {
  const { auth, daTao } = setup();
  await auth.beginCredentials({ accountName: 'a', password: 'p', sharedSecret: 'SS' });
  assert.strictEqual(daTao[0].optsDaNhan.steamGuardCode, 'MA-SS');
});

test('khong co sharedSecret thi khong tu bia ma guard', async () => {
  const { auth, daTao } = setup();
  await auth.beginCredentials({ accountName: 'a', password: 'p' });
  assert.strictEqual(daTao[0].optsDaNhan.steamGuardCode, undefined);
});

test('submitGuard chuyen ma xuong phien', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginCredentials({ accountName: 'a', password: 'p' });
  await auth.submitGuard(sessionId, '12345');
  assert.strictEqual(daTao[0].maDaNop, '12345');
});

test('loi tu phien lam waitFor that bai', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginQr();
  const cho = auth.waitFor(sessionId);
  daTao[0].emit('error', new Error('mat ket noi'));
  await assert.rejects(cho, /mat ket noi/);
});

test('het gio lam waitFor that bai voi thong bao ro rang', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginQr();
  const cho = auth.waitFor(sessionId);
  daTao[0].emit('timeout');
  await assert.rejects(cho, /het gio/);
});

test('cancel huy phien va don khoi bo nho', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginQr();
  assert.strictEqual(auth.activeCount(), 1);
  assert.strictEqual(auth.cancel(sessionId), true);
  assert.strictEqual(daTao[0].daHuy, true);
  assert.strictEqual(auth.activeCount(), 0);
});

test('cancel voi id la tra ve false', () => {
  const { auth } = setup();
  assert.strictEqual(auth.cancel('khong-co'), false);
});

test('phien duoc don sau khi xac thuc xong', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginQr();
  const cho = auth.waitFor(sessionId);
  daTao[0].xacThucXong();
  await cho;
  assert.strictEqual(auth.activeCount(), 0);
});

test('waitFor voi id khong ton tai bao loi ro rang', () => {
  const { auth } = setup();
  assert.throws(() => auth.waitFor('khong-co'), /khong con ton tai/);
});

test('doi refresh token lay access token moi', async () => {
  const { auth } = setup();
  const token = await auth.layAccessToken('refresh-abc');
  assert.strictEqual(token, 'access-tu-refresh-abc');
});

test('refresh token chet thi bao loi chu khong tra token rong', async () => {
  const { auth } = setup();
  await assert.rejects(auth.layAccessToken('token-chet'), /het han/);
});

test('layAccessToken khong de lai phien treo trong bo nho', async () => {
  const { auth } = setup();
  await auth.layAccessToken('refresh-abc');
  assert.strictEqual(auth.activeCount(), 0);
});

test('doc han dung tu JWT', () => {
  const { auth } = setup();
  // JWT gia: phan payload chua exp = 2000000000 (nam 2033)
  const payload = Buffer.from(JSON.stringify({ exp: 2000000000 })).toString('base64url');
  assert.strictEqual(auth.hanCuaToken(`x.${payload}.y`), 2000000000 * 1000);
});

test('token khong phai JWT thi coi nhu het han ngay', () => {
  const { auth } = setup();
  assert.strictEqual(auth.hanCuaToken('rac'), 0);
  assert.strictEqual(auth.hanCuaToken(null), 0);
});

test('waitFor tra ve ca han cua access token', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginQr();
  const cho = auth.waitFor(sessionId);
  daTao[0].xacThucXong();
  const kq = await cho;
  assert.ok('accessTokenExpiresAt' in kq);
});
