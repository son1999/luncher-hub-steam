const { test } = require('node:test');
const assert = require('node:assert');
const { createLibrary } = require('../src/main/library.js');

function fakeFetch(phanHoi) {
  return async (url) => {
    const kq = typeof phanHoi === 'function' ? phanHoi(url) : phanHoi;
    return {
      ok: kq.status === undefined || kq.status === 200,
      status: kq.status || 200,
      text: async () => (typeof kq.body === 'string' ? kq.body : JSON.stringify(kq.body)),
    };
  };
}

const HAI_GAME = { response: { games: [
  { appid: 620, name: 'Portal 2' },
  { appid: 400, name: 'Portal' },
] } };

test('doc duoc danh sach game tu phan hoi hop le', async () => {
  const lib = createLibrary({ fetchImpl: fakeFetch({ body: HAI_GAME }) });
  const games = await lib.fetchOwnedGames('tok', '765');
  assert.strictEqual(games.length, 2);
  assert.strictEqual(games[0].name, 'Portal 2');
});

test('gui access_token chu khong gui key', async () => {
  let urlDaGoi = null;
  const lib = createLibrary({ fetchImpl: fakeFetch((u) => { urlDaGoi = u; return { body: HAI_GAME }; }) });
  await lib.fetchOwnedGames('tok-123', '765');
  assert.ok(urlDaGoi.includes('access_token=tok-123'), urlDaGoi);
  assert.ok(!urlDaGoi.includes('key='), 'khong duoc dung API key nua');
});

test('thu vien rong tra ve mang rong chu khong nem loi', async () => {
  const lib = createLibrary({ fetchImpl: fakeFetch({ body: { response: {} } }) });
  assert.deepStrictEqual(await lib.fetchOwnedGames('tok', '765'), []);
});

test('HTTP 401 bao loi token het han', async () => {
  const lib = createLibrary({ fetchImpl: fakeFetch({ status: 401, body: '' }) });
  await assert.rejects(lib.fetchOwnedGames('tok', '765'), /het han|401/i);
});

test('phan hoi khong phai JSON bao loi ro rang', async () => {
  const lib = createLibrary({ fetchImpl: fakeFetch({ body: '<html>loi</html>' }) });
  await assert.rejects(lib.fetchOwnedGames('tok', '765'), /khong doc duoc/i);
});

test('refreshLibrary gop game cua nhieu tai khoan', async () => {
  const lib = createLibrary({ fetchImpl: fakeFetch({ body: HAI_GAME }) });
  const kq = await lib.refreshLibrary(
    [{ id: 'a', steamId64: '1', label: 'A' }, { id: 'b', steamId64: '2', label: 'B' }],
    async () => 'tok'
  );
  assert.strictEqual(kq.games.length, 2);
  assert.deepStrictEqual(kq.games[0].ownedBy, ['a', 'b']);
  assert.deepStrictEqual(kq.errors, []);
});

test('mot tai khoan hong khong lam hong ca lan dong bo', async () => {
  const lib = createLibrary({ fetchImpl: fakeFetch({ body: HAI_GAME }) });
  const kq = await lib.refreshLibrary(
    [{ id: 'a', steamId64: '1', label: 'A' }, { id: 'b', steamId64: '2', label: 'B' }],
    async (acc) => { if (acc.id === 'b') throw new Error('token chet'); return 'tok'; }
  );
  assert.strictEqual(kq.games.length, 2);
  assert.deepStrictEqual(kq.games[0].ownedBy, ['a']);
  assert.strictEqual(kq.errors.length, 1);
  assert.strictEqual(kq.errors[0].accountId, 'b');
});

test('token het han duoc danh dau needs_reauth chu khong phai loi chung', async () => {
  const lib = createLibrary({ fetchImpl: fakeFetch({ status: 401, body: '' }) });
  const kq = await lib.refreshLibrary([{ id: 'a', steamId64: '1', label: 'A' }], async () => 'tok');
  assert.strictEqual(kq.accountStates.a, 'needs_reauth');
});

test('tai khoan dong bo duoc thi trang thai la ok', async () => {
  const lib = createLibrary({ fetchImpl: fakeFetch({ body: HAI_GAME }) });
  const kq = await lib.refreshLibrary([{ id: 'a', steamId64: '1', label: 'A' }], async () => 'tok');
  assert.strictEqual(kq.accountStates.a, 'ok');
});

test('loi khac 401 duoc danh dau la error chu khong phai needs_reauth', async () => {
  const lib = createLibrary({ fetchImpl: fakeFetch({ status: 500, body: '' }) });
  const kq = await lib.refreshLibrary([{ id: 'a', steamId64: '1', label: 'A' }], async () => 'tok');
  assert.strictEqual(kq.accountStates.a, 'error');
});
