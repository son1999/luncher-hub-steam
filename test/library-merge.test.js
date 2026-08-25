const { test } = require('node:test');
const assert = require('node:assert');
const { mergeLibraries } = require('../src/shared/library-merge.js');

test('gop game trung thanh mot muc voi hai chu so huu', () => {
  const out = mergeLibraries([
    { accountId: 'a', games: [{ appid: 620, name: 'Portal 2' }] },
    { accountId: 'b', games: [{ appid: 620, name: 'Portal 2' }] },
  ]);
  assert.strictEqual(out.length, 1);
  assert.deepStrictEqual(out[0].ownedBy, ['a', 'b']);
});

test('khong nhan doi chu so huu khi mot acc tra ve game trung', () => {
  const out = mergeLibraries([
    { accountId: 'a', games: [{ appid: 620, name: 'Portal 2' }, { appid: 620, name: 'Portal 2' }] },
  ]);
  assert.deepStrictEqual(out[0].ownedBy, ['a']);
});

test('sap xep theo ten', () => {
  const out = mergeLibraries([
    { accountId: 'a', games: [{ appid: 2, name: 'Zeta' }, { appid: 1, name: 'Alpha' }] },
  ]);
  assert.deepStrictEqual(out.map((g) => g.name), ['Alpha', 'Zeta']);
});

test('danh sach rong tra ve mang rong', () => {
  assert.deepStrictEqual(mergeLibraries([]), []);
});
