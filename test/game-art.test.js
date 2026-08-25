const { test } = require('node:test');
const assert = require('node:assert');
const { artUrls, fallbackColors } = require('../src/shared/game-art.js');

test('artUrls tra ve poster doc truoc, header sau', () => {
  const urls = artUrls(620);
  assert.strictEqual(urls.length, 2);
  assert.ok(urls[0].endsWith('/620/library_600x900.jpg'), urls[0]);
  assert.ok(urls[1].endsWith('/620/header_460x215.jpg'), urls[1]);
});

test('artUrls nhan ca chuoi lan so', () => {
  assert.deepStrictEqual(artUrls('620'), artUrls(620));
});

test('fallbackColors on dinh voi cung appid', () => {
  assert.deepStrictEqual(fallbackColors(620), fallbackColors(620));
});

test('fallbackColors khac nhau giua cac appid gan nhau', () => {
  assert.notDeepStrictEqual(fallbackColors(620), fallbackColors(621));
});
