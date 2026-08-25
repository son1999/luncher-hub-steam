// Nhan safeStorage qua tham so thay vi require('electron') truc tiep, de
// module nay chay duoc trong node:test ma khong can dung Electron.
function createSecrets(safeStorage) {
  function encrypt(plain) {
    if (plain === null || plain === undefined || plain === '') return null;
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error(
        'safeStorage khong kha dung tren may nay. Tu choi ghi bi mat duoi dang plain text.'
      );
    }
    return safeStorage.encryptString(String(plain)).toString('base64');
  }

  function decrypt(encoded) {
    if (!encoded) return null;
    try {
      return safeStorage.decryptString(Buffer.from(encoded, 'base64'));
    } catch (e) {
      // Blob hong thuong do doi may hoac doi user Windows. Coi nhu mat bi mat,
      // tai khoan se bi danh dau needsReauth o tang tren.
      return null;
    }
  }

  return { encrypt, decrypt };
}

module.exports = { createSecrets };
