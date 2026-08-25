const { test } = require('node:test');
const assert = require('node:assert');
const { createSwitcher } = require('../src/main/switcher.js');

function setup(overrides) {
  const nhatKy = [];
  const sw = createSwitcher(Object.assign({
    platform: 'win32',
    steamExePath: 'C:\\Steam\\steam.exe',
    runCommand: async (cmd) => { nhatKy.push(['cmd', cmd]); },
    runFile: async (file, args) => { nhatKy.push(['file', file, args]); },
    openExternal: (url) => { nhatKy.push(['open', url]); },
  }, overrides));
  return { sw, nhatKy };
}

const ACC = { id: 'a', accountName: 'sonnt', hasGuard: false };

test('tu choi chay tren nen tang khong phai Windows voi thong bao ro', async () => {
  const { sw } = setup({ platform: 'darwin' });
  await assert.rejects(sw.start({ account: ACC, appid: 620 }, () => {}), /Windows/);
});

test('tat Steam truoc khi ghi registry', async () => {
  const { sw, nhatKy } = setup();
  await sw.start({ account: ACC, appid: 620 }, () => {});
  const iKill = nhatKy.findIndex((d) => d[0] === 'cmd' && d[1].includes('taskkill'));
  const iReg = nhatKy.findIndex((d) => d[0] === 'file' && d[1] === 'reg');
  assert.ok(iKill >= 0 && iReg >= 0);
  assert.ok(iKill < iReg, 'phai tat Steam truoc khi doi AutoLoginUser');
});

test('ghi dung AutoLoginUser cua tai khoan duoc chon', async () => {
  const { sw, nhatKy } = setup();
  await sw.start({ account: ACC, appid: 620 }, () => {});
  const reg = nhatKy.find((d) => d[1] === 'reg');
  assert.deepStrictEqual(reg[2], [
    'add', 'HKCU\\Software\\Valve\\Steam', '/v', 'AutoLoginUser',
    '/t', 'REG_SZ', '/d', 'sonnt', '/f',
  ]);
});

test('co mat khau thi truyen -login, khong co thi khong truyen', async () => {
  const co = setup();
  await co.sw.start({ account: ACC, password: 'pw', appid: 620 }, () => {});
  const lanhCo = co.nhatKy.find((d) => d[1] === 'C:\\Steam\\steam.exe');
  assert.deepStrictEqual(lanhCo[2], ['-login', 'sonnt', 'pw']);

  const khong = setup();
  await khong.sw.start({ account: ACC, appid: 620 }, () => {});
  const lanhKhong = khong.nhatKy.find((d) => d[1] === 'C:\\Steam\\steam.exe');
  assert.deepStrictEqual(lanhKhong[2], []);
});

test('phat du bon buoc theo dung thu tu', async () => {
  const { sw } = setup();
  const buoc = [];
  await sw.start({ account: ACC, appid: 620 }, (p) => buoc.push(p.step));
  assert.deepStrictEqual(buoc, [1, 2, 3, 4]);
});

test('moi buoc deu kem nhan doc duoc va tong so buoc', async () => {
  const { sw } = setup();
  const nhan = [];
  await sw.start({ account: ACC, appid: 620 }, (p) => nhan.push(p));
  assert.strictEqual(nhan[0].total, 4);
  assert.ok(nhan[0].label.length > 0);
});

test('tai khoan co Guard thi dung lai truoc khi mo game', async () => {
  const { sw, nhatKy } = setup();
  const kq = await sw.start(
    { account: { id: 'a', accountName: 'sonnt', hasGuard: true }, appid: 620 },
    () => {}
  );
  assert.strictEqual(kq.status, 'needs_guard');
  assert.ok(!nhatKy.some((d) => d[0] === 'open'), 'chua duoc mo game khi con cho Guard');
});

test('tai khoan khong Guard thi mo thang game', async () => {
  const { sw, nhatKy } = setup();
  const kq = await sw.start({ account: ACC, appid: 620 }, () => {});
  assert.strictEqual(kq.status, 'launching');
  assert.ok(nhatKy.some((d) => d[0] === 'open' && d[1] === 'steam://run/620'));
});

test('confirm mo game theo appid', () => {
  const { sw, nhatKy } = setup();
  sw.confirm(620);
  assert.deepStrictEqual(nhatKy.at(-1), ['open', 'steam://run/620']);
});
