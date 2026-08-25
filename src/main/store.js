const SECRET_FIELDS = {
  refreshToken: 'encRefreshToken',
  accessToken: 'encAccessToken',
  password: 'encPassword',
  sharedSecret: 'encSharedSecret',
  identitySecret: 'encIdentitySecret',
};

const PREFS_MAC_DINH = { pinned: [], sort: 'name', activeFilter: null, activeAccountId: null };

function createAccountStore({ store, secrets }) {
  function doc() {
    return store.get('accounts', []);
  }

  function ghi(accounts) {
    store.set('accounts', accounts);
  }

  // Bo moi truong enc* truoc khi cho du lieu roi tien trinh chinh.
  function congKhai(acc) {
    const out = {};
    for (const [k, v] of Object.entries(acc)) {
      if (!k.startsWith('enc')) out[k] = v;
    }
    return out;
  }

  function listAccounts() {
    return doc().map(congKhai);
  }

  function addAccount(data) {
    const acc = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      label: data.label,
      accountName: data.accountName,
      steamId64: data.steamId64,
      avatarUrl: data.avatarUrl || null,
      tokenExpiresAt: data.tokenExpiresAt || 0,
      needsReauth: false,
      addedAt: Date.now(),
    };
    for (const [ten, cot] of Object.entries(SECRET_FIELDS)) {
      acc[cot] = secrets.encrypt(data[ten] || null);
    }
    const accounts = doc();
    accounts.push(acc);
    ghi(accounts);
    return congKhai(acc);
  }

  function removeAccount(id) {
    const accounts = doc();
    const con = accounts.filter((a) => a.id !== id);
    if (con.length === accounts.length) return false;
    ghi(con);
    // Neu dang loc theo chinh tai khoan vua xoa, thu vien se hien rong ma
    // khong ro ly do. Reset ve null.
    if (getPrefs().activeFilter === id) setPrefs({ activeFilter: null });
    return true;
  }

  function updateAccount(id, patch) {
    const accounts = doc();
    const acc = accounts.find((a) => a.id === id);
    if (!acc) return null;
    for (const [k, v] of Object.entries(patch)) {
      if (k.startsWith('enc') || k === 'id') continue;
      if (k in SECRET_FIELDS) {
        acc[SECRET_FIELDS[k]] = secrets.encrypt(v);
      } else {
        acc[k] = v;
      }
    }
    ghi(accounts);
    return congKhai(acc);
  }

  function getSecret(id, field) {
    const cot = SECRET_FIELDS[field];
    if (!cot) throw new Error(`"${field}" khong phai truong bi mat hop le.`);
    const acc = doc().find((a) => a.id === id);
    if (!acc) return null;
    return secrets.decrypt(acc[cot]);
  }

  function getPrefs() {
    return Object.assign({}, PREFS_MAC_DINH, store.get('prefs', {}));
  }

  function setPrefs(patch) {
    const moi = Object.assign(getPrefs(), patch);
    store.set('prefs', moi);
    return moi;
  }

  return {
    listAccounts, addAccount, removeAccount, updateAccount,
    getSecret, getPrefs, setPrefs,
  };
}

module.exports = { createAccountStore };
