const { test } = require('node:test');
const assert = require('node:assert');

// util.js chay trong trinh duyet, gan API vao globalThis.App thay vi export.
require('../src/renderer/js/util.js');
const { escapeHtml } = globalThis.App.util;

test('escape cac ky tu nguy hiem trong ten game', () => {
  assert.strictEqual(escapeHtml('<script>'), '&lt;script&gt;');
  assert.strictEqual(escapeHtml('Tom & Jerry'), 'Tom &amp; Jerry');
  assert.strictEqual(escapeHtml(`"nhay" 'don'`), '&quot;nhay&quot; &#39;don&#39;');
});

test('escape chap nhan gia tri khong phai chuoi', () => {
  assert.strictEqual(escapeHtml(620), '620');
  assert.strictEqual(escapeHtml(null), 'null');
});
