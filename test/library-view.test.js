const { test } = require('node:test');
const assert = require('node:assert');
const { viewGames } = require('../src/shared/library-view.js');

const GAMES = [
  { appid: 1, name: 'Alpha', ownedBy: ['a'] },
  { appid: 2, name: 'Beta', ownedBy: ['a', 'b'] },
  { appid: 3, name: 'Gamma', ownedBy: ['b'] },
];

test('khong tuy chon thi tra ve tat ca theo ten', () => {
  assert.deepStrictEqual(viewGames(GAMES, {}).map((g) => g.name), ['Alpha', 'Beta', 'Gamma']);
});

test('loc theo tai khoan', () => {
  const out = viewGames(GAMES, { filterAccountId: 'b' });
  assert.deepStrictEqual(out.map((g) => g.name), ['Beta', 'Gamma']);
});

test('tim kiem khong phan biet hoa thuong', () => {
  assert.deepStrictEqual(viewGames(GAMES, { query: 'BET' }).map((g) => g.name), ['Beta']);
});

test('game ghim luon len dau du sap theo ten', () => {
  const out = viewGames(GAMES, { pinned: [3] });
  assert.deepStrictEqual(out.map((g) => g.name), ['Gamma', 'Alpha', 'Beta']);
});

test('sap theo so chu so huu giam dan', () => {
  const out = viewGames(GAMES, { sort: 'owners' });
  assert.strictEqual(out[0].name, 'Beta');
});

test('khong lam thay doi mang goc', () => {
  const truoc = GAMES.map((g) => g.name);
  viewGames(GAMES, { sort: 'owners', pinned: [3] });
  assert.deepStrictEqual(GAMES.map((g) => g.name), truoc);
});

test('loc va tim kiem ket hop', () => {
  const out = viewGames(GAMES, { filterAccountId: 'a', query: 'a' });
  assert.deepStrictEqual(out.map((g) => g.name), ['Alpha', 'Beta']);
});
