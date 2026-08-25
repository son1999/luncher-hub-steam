const { test } = require('node:test');
const assert = require('node:assert');
const { createSecrets } = require('../src/main/secrets.js');

function fakeSafeStorage(available) {
  return {
    isEncryptionAvailable: () => available !== false,
    encryptString: (s) => Buffer.from('enc:' + s, 'utf8'),
    decryptString: (buf) => {
      const s = buf.toString('utf8');
      if (!s.startsWith('enc:')) throw new Error('blob hong');
      return s.slice(4);
    },
  };
}

test('ma hoa roi giai ma tra lai dung chuoi goc', () => {
  const { encrypt, decrypt } = createSecrets(fakeSafeStorage(true));
  assert.strictEqual(decrypt(encrypt('mat-khau-cua-toi')), 'mat-khau-cua-toi');
});

test('gia tri rong tra ve null chu khong ma hoa', () => {
  const { encrypt } = createSecrets(fakeSafeStorage(true));
  assert.strictEqual(encrypt(null), null);
  assert.strictEqual(encrypt(''), null);
  assert.strictEqual(encrypt(undefined), null);
});

test('nem loi khi safeStorage khong kha dung thay vi nuot im lang', () => {
  const { encrypt } = createSecrets(fakeSafeStorage(false));
  assert.throws(() => encrypt('bi-mat'), /safeStorage/);
});

test('giai ma blob hong tra ve null chu khong nem', () => {
  const { decrypt } = createSecrets(fakeSafeStorage(true));
  assert.strictEqual(decrypt(Buffer.from('rac', 'utf8').toString('base64')), null);
});

test('giai ma null tra ve null', () => {
  const { decrypt } = createSecrets(fakeSafeStorage(true));
  assert.strictEqual(decrypt(null), null);
});
