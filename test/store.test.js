const { test } = require('node:test');
const assert = require('node:assert');
const { createAccountStore } = require('../src/main/store.js');

function fakeStore(initial) {
  const data = Object.assign({}, initial);
  return {
    get: (k, d) => (k in data ? data[k] : d),
    set: (k, v) => { data[k] = v; },
    _raw: () => data,
  };
}

const fakeSecrets = {
  encrypt: (s) => (s ? 'enc:' + s : null),
  decrypt: (s) => (s ? String(s).slice(4) : null),
};

function setup(initial) {
  const store = fakeStore(initial);
  return { store, api: createAccountStore({ store, secrets: fakeSecrets }) };
}

test('them tai khoan roi liet ke lai thay no', () => {
  const { api } = setup();
  api.addAccount({ label: 'Acc chinh', accountName: 'sonnt', steamId64: '765', refreshToken: 'tok' });
  const list = api.listAccounts();
  assert.strictEqual(list.length, 1);
  assert.strictEqual(list[0].label, 'Acc chinh');
});

test('danh sach tra ra khong chua bat ky truong bi mat nao', () => {
  const { api } = setup();
  api.addAccount({
    label: 'A', accountName: 'a', steamId64: '1',
    refreshToken: 'tok', password: 'pw', sharedSecret: 'ss', identitySecret: 'is',
  });
  const acc = api.listAccounts()[0];
  const loRi = Object.keys(acc).filter((k) => k.startsWith('enc'));
  assert.deepStrictEqual(loRi, []);
  assert.strictEqual(acc.password, undefined);
  assert.strictEqual(acc.sharedSecret, undefined);
});

test('bi mat duoc ghi xuong store o dang da ma hoa', () => {
  const { store, api } = setup();
  api.addAccount({ label: 'A', accountName: 'a', steamId64: '1', password: 'pw' });
  const raw = JSON.stringify(store._raw());
  assert.ok(!raw.includes('"pw"'), 'mat khau tho khong duoc xuat hien trong store');
  assert.ok(raw.includes('enc:pw'));
});

test('getSecret giai ma dung truong duoc hoi', () => {
  const { api } = setup();
  const acc = api.addAccount({ label: 'A', accountName: 'a', steamId64: '1', sharedSecret: 'ss' });
  assert.strictEqual(api.getSecret(acc.id, 'sharedSecret'), 'ss');
  assert.strictEqual(api.getSecret(acc.id, 'password'), null);
});

test('getSecret tu choi ten truong la', () => {
  const { api } = setup();
  const acc = api.addAccount({ label: 'A', accountName: 'a', steamId64: '1' });
  assert.throws(() => api.getSecret(acc.id, 'label'), /khong phai truong bi mat/);
});

test('xoa tai khoan dang duoc loc thi reset activeFilter', () => {
  const { api } = setup();
  const acc = api.addAccount({ label: 'A', accountName: 'a', steamId64: '1' });
  api.setPrefs({ activeFilter: acc.id });
  api.removeAccount(acc.id);
  assert.strictEqual(api.getPrefs().activeFilter, null);
});

test('xoa tai khoan khac khong dung toi activeFilter dang co', () => {
  const { api } = setup();
  const giu = api.addAccount({ label: 'A', accountName: 'a', steamId64: '1' });
  const xoa = api.addAccount({ label: 'B', accountName: 'b', steamId64: '2' });
  api.setPrefs({ activeFilter: giu.id });
  api.removeAccount(xoa.id);
  assert.strictEqual(api.getPrefs().activeFilter, giu.id);
});

test('prefs co gia tri mac dinh khi store rong', () => {
  const { api } = setup();
  assert.deepStrictEqual(api.getPrefs(), { pinned: [], sort: 'name', activeFilter: null, activeAccountId: null });
});

test('setPrefs chi va phan duoc truyen', () => {
  const { api } = setup();
  api.setPrefs({ sort: 'owners' });
  api.setPrefs({ pinned: [620] });
  assert.deepStrictEqual(api.getPrefs(), { pinned: [620], sort: 'owners', activeFilter: null, activeAccountId: null });
});

test('updateAccount doi nhan ma khong dung den bi mat', () => {
  const { api } = setup();
  const acc = api.addAccount({ label: 'Cu', accountName: 'a', steamId64: '1', password: 'pw' });
  api.updateAccount(acc.id, { label: 'Moi' });
  assert.strictEqual(api.listAccounts()[0].label, 'Moi');
  assert.strictEqual(api.getSecret(acc.id, 'password'), 'pw');
});

test('updateAccount voi id khong ton tai tra ve null', () => {
  const { api } = setup();
  assert.strictEqual(api.updateAccount('khong-co', { label: 'X' }), null);
});

test('hai tai khoan them lien tiep co id khac nhau', () => {
  const { api } = setup();
  const a = api.addAccount({ label: 'A', accountName: 'a', steamId64: '1' });
  const b = api.addAccount({ label: 'B', accountName: 'b', steamId64: '2' });
  assert.notStrictEqual(a.id, b.id);
});

test('accessToken cung la truong bi mat duoc ma hoa', () => {
  const { store, api } = setup();
  const acc = api.addAccount({
    label: 'A', accountName: 'a', steamId64: '1', accessToken: 'at-123',
  });
  assert.strictEqual(api.getSecret(acc.id, 'accessToken'), 'at-123');
  assert.ok(!JSON.stringify(store._raw()).includes('"at-123"'));
});
