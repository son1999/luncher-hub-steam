# Kế hoạch triển khai: Đăng nhập bằng token Steam + giao diện mới

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thay việc nhập API key và SteamID64 thủ công bằng đăng nhập QR hoặc credentials qua `steam-session`, đồng thời làm lại giao diện theo hướng poster art với lọc, sắp xếp, ghim và tiến trình switch hiển thị rõ.

**Architecture:** Tiến trình chính tách thành các module theo trách nhiệm (`store`, `secrets`, `auth`, `library`, `switcher`, `ipc`), mọi lời gọi `steam-session` khoanh gọn trong `auth.js` để khi Valve đổi giao thức chỉ một file phải sửa. Logic thuần tuý đặt ở `src/shared/` với wrapper UMD nên dùng được đồng thời ở tiến trình chính, renderer và test runner. Renderer dùng thẻ `<script>` thường vì Chromium chặn ES module trên `file://`.

**Tech Stack:** Electron 31, Node 24 (`node:test` có sẵn), `electron-store`, `steam-session@1.9.4`, `steam-totp@2.1.2`, `qrcode@1.5.4`.

**Spec:** `docs/superpowers/specs/2026-08-25-qr-login-va-giao-dien-moi-design.md`

## Global Constraints

- Không bí mật nào rời tiến trình chính. Renderer chỉ nhận mã TOTP đã sinh, không bao giờ nhận `shared_secret` hay `identity_secret`.
- Mọi bí mật mã hoá bằng `safeStorage` trước khi ghi store. Không ghi plain text trong bất kỳ trường hợp nào.
- `contextIsolation: true`, `nodeIntegration: false` giữ nguyên.
- Ghim phiên bản chặt cho ba phụ thuộc mới: `steam-session@1.9.4`, `steam-totp@2.1.2`, `qrcode@1.5.4`.
- Không dùng `import`/`export` trong `src/renderer/` — Chromium chặn ES module trên `file://`.
- Không lưu URL ảnh vào cache; ảnh dựng từ `appid` theo quy tắc cố định.
- Luồng chơi game chỉ chạy trên Windows. Máy phát triển là macOS nên các task đánh dấu **[CẦN WINDOWS]** phải do người dùng tự chạy và báo kết quả.
- Mỗi task kết thúc bằng một commit riêng.

---

## Cấu trúc file

**Tạo mới:**

| File | Trách nhiệm |
|---|---|
| `src/shared/umd.js` | Ghi chú mẫu wrapper UMD (tài liệu, không phải code chạy) |
| `src/shared/game-art.js` | Dựng URL ảnh theo `appid` và màu dự phòng |
| `src/shared/library-merge.js` | Gộp thư viện nhiều tài khoản theo `appid` |
| `src/shared/library-view.js` | Lọc theo tài khoản, tìm kiếm, sắp xếp, đưa game ghim lên đầu |
| `src/main/secrets.js` | Mã hoá/giải mã bí mật, nhận `safeStorage` qua tham số |
| `src/main/store.js` | Đọc ghi store, lược bí mật trước khi trả ra renderer |
| `src/main/auth.js` | Bọc `steam-session`: QR, credentials, TOTP, làm mới token |
| `src/main/library.js` | Gọi Steam Web API bằng `access_token` |
| `src/main/switcher.js` | Tắt Steam, ghi registry, mở client, phát tiến trình |
| `src/main/ipc.js` | Khai báo toàn bộ kênh IPC ở một chỗ |
| `src/main/demo-data.js` | Dữ liệu giả cho `HUB_DEMO=1` |
| `src/renderer/css/tokens.css` | Biến màu, thang chữ, khoảng cách |
| `src/renderer/css/app.css` | Bố cục và thành phần |
| `src/renderer/js/util.js` | `escapeHtml`, tạo phần tử, gắn ảnh có dự phòng |
| `src/renderer/js/state.js` | Trạng thái ứng dụng |
| `src/renderer/js/accounts.js` | Sidebar tài khoản |
| `src/renderer/js/library.js` | Grid poster |
| `src/renderer/js/auth-view.js` | Màn hình thêm tài khoản |
| `src/renderer/js/switcher.js` | Lớp phủ tiến trình |
| `src/renderer/js/app.js` | Khởi tạo và nối các phần |
| `test/*.test.js` | Kiểm thử cho các module thuần tuý |

**Sửa:** `main.js` (rút còn khởi tạo), `preload.js` (kênh mới), `package.json` (script test, phụ thuộc), `src/renderer/index.html` (viết lại), `README.md` (cập nhật cuối).

**Xoá:** `src/renderer/style.css`, `src/renderer/renderer.js` (thay bằng cấu trúc mới, ở task cuối cùng của phần giao diện).

---

### Task 1: Dựng test runner và module ảnh game

Task này vừa dựng hạ tầng kiểm thử vừa giao module thuần tuý đầu tiên, vì một test runner không có gì để chạy thì không kiểm chứng được.

**Files:**
- Create: `src/shared/game-art.js`
- Create: `test/game-art.test.js`
- Modify: `package.json` (thêm script `test`)

**Interfaces:**
- Consumes: không có
- Produces: `artUrls(appid: number|string) -> string[]` (hai URL, poster dọc trước, header sau); `fallbackColors(appid: number|string) -> [string, string]` (hai màu CSS cho gradient dự phòng)

- [ ] **Step 1: Thêm script test vào package.json**

Trong `"scripts"`, thêm dòng:

```json
"test": "node --test \"test/**/*.test.js\""
```

- [ ] **Step 2: Viết test thất bại**

Tạo `test/game-art.test.js`:

```js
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
```

- [ ] **Step 3: Chạy test để xác nhận nó fail**

Run: `npm test`
Expected: FAIL với `Cannot find module '../src/shared/game-art.js'`

- [ ] **Step 4: Viết module tối thiểu cho test pass**

Tạo `src/shared/game-art.js`. Wrapper UMD ở đây là mẫu dùng lại cho mọi file trong `src/shared/`:

```js
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else ((root.App = root.App || {}).gameArt = api);
})(typeof self !== 'undefined' ? self : globalThis, function () {
  const CDN = 'https://cdn.cloudflare.steamstatic.com/steam/apps';

  // Poster doc truoc vi no la thu ta muon hien; header la duong lui khi
  // game cu hoac indie khong co poster.
  function artUrls(appid) {
    const id = String(appid);
    return [`${CDN}/${id}/library_600x900.jpg`, `${CDN}/${id}/header_460x215.jpg`];
  }

  // Goc vang kim cho hai appid lien nhau ra hai mau cach xa nhau.
  function fallbackColors(appid) {
    const hue = Math.round((Number(appid) * 137.508) % 360);
    return [`hsl(${hue} 30% 20%)`, `hsl(${(hue + 40) % 360} 26% 11%)`];
  }

  return { artUrls, fallbackColors };
});
```

- [ ] **Step 5: Chạy test để xác nhận pass**

Run: `npm test`
Expected: PASS, 4 test

- [ ] **Step 6: Commit**

```bash
git add package.json src/shared/game-art.js test/game-art.test.js
git commit -m "feat: dung test runner va module anh game"
```

---

### Task 2: Gộp thư viện nhiều tài khoản

**Files:**
- Create: `src/shared/library-merge.js`
- Create: `test/library-merge.test.js`

**Interfaces:**
- Consumes: không có
- Produces: `mergeLibraries(perAccount: Array<{accountId: string, games: Array<{appid: number, name: string}>}>) -> Array<{appid: number, name: string, ownedBy: string[]}>`

- [ ] **Step 1: Viết test thất bại**

Tạo `test/library-merge.test.js`:

```js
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
```

- [ ] **Step 2: Chạy test để xác nhận nó fail**

Run: `npm test`
Expected: FAIL với `Cannot find module '../src/shared/library-merge.js'`

- [ ] **Step 3: Viết module tối thiểu**

Tạo `src/shared/library-merge.js`:

```js
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else ((root.App = root.App || {}).libraryMerge = api);
})(typeof self !== 'undefined' ? self : globalThis, function () {
  function mergeLibraries(perAccount) {
    const merged = new Map();
    for (const { accountId, games } of perAccount) {
      for (const g of games) {
        if (!merged.has(g.appid)) {
          merged.set(g.appid, { appid: g.appid, name: g.name, ownedBy: [] });
        }
        const entry = merged.get(g.appid);
        // Mot acc co the tra ve game trung; chu so huu phai la tap hop.
        if (!entry.ownedBy.includes(accountId)) entry.ownedBy.push(accountId);
      }
    }
    return Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }

  return { mergeLibraries };
});
```

- [ ] **Step 4: Chạy test để xác nhận pass**

Run: `npm test`
Expected: PASS, 8 test

- [ ] **Step 5: Commit**

```bash
git add src/shared/library-merge.js test/library-merge.test.js
git commit -m "feat: gop thu vien nhieu tai khoan theo appid"
```

---

### Task 3: Lọc, tìm kiếm, sắp xếp và ghim

**Files:**
- Create: `src/shared/library-view.js`
- Create: `test/library-view.test.js`

**Interfaces:**
- Consumes: `mergeLibraries` sinh ra kiểu `{appid, name, ownedBy}` mà module này nhận vào
- Produces: `viewGames(games, opts) -> Array` với `opts = {query?: string, filterAccountId?: string|null, sort?: 'name'|'owners', pinned?: number[]}`

- [ ] **Step 1: Viết test thất bại**

Tạo `test/library-view.test.js`:

```js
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
```

- [ ] **Step 2: Chạy test để xác nhận nó fail**

Run: `npm test`
Expected: FAIL với `Cannot find module '../src/shared/library-view.js'`

- [ ] **Step 3: Viết module tối thiểu**

Tạo `src/shared/library-view.js`:

```js
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else ((root.App = root.App || {}).libraryView = api);
})(typeof self !== 'undefined' ? self : globalThis, function () {
  function viewGames(games, opts) {
    const o = opts || {};
    const query = (o.query || '').trim().toLowerCase();
    const filterAccountId = o.filterAccountId || null;
    const sort = o.sort === 'owners' ? 'owners' : 'name';
    const pinned = new Set(o.pinned || []);

    // filter() da tra ve mang moi nen sort() ben duoi khong dung vao mang goc.
    const out = games.filter((g) => {
      if (filterAccountId && !g.ownedBy.includes(filterAccountId)) return false;
      if (query && !g.name.toLowerCase().includes(query)) return false;
      return true;
    });

    out.sort((a, b) => {
      const pa = pinned.has(a.appid) ? 0 : 1;
      const pb = pinned.has(b.appid) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      if (sort === 'owners' && a.ownedBy.length !== b.ownedBy.length) {
        return b.ownedBy.length - a.ownedBy.length;
      }
      return a.name.localeCompare(b.name, 'vi');
    });

    return out;
  }

  return { viewGames };
});
```

- [ ] **Step 4: Chạy test để xác nhận pass**

Run: `npm test`
Expected: PASS, 15 test

- [ ] **Step 5: Commit**

```bash
git add src/shared/library-view.js test/library-view.test.js
git commit -m "feat: loc, tim kiem, sap xep va ghim game"
```

---

### Task 4: Mã hoá bí mật

`main.js` hiện có một lỗi thầm lặng đáng sửa: `encryptPassword()` trả `null` khi `safeStorage` không khả dụng, nên mật khẩu biến mất không một lời báo. Module mới ném lỗi thay vì nuốt.

**Files:**
- Create: `src/main/secrets.js`
- Create: `test/secrets.test.js`

**Interfaces:**
- Consumes: không có
- Produces: `createSecrets(safeStorage) -> { encrypt(plain: string|null) -> string|null, decrypt(encoded: string|null) -> string|null }`. Nhận `safeStorage` qua tham số để test được mà không cần Electron.

- [ ] **Step 1: Viết test thất bại**

Tạo `test/secrets.test.js`:

```js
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
```

- [ ] **Step 2: Chạy test để xác nhận nó fail**

Run: `npm test`
Expected: FAIL với `Cannot find module '../src/main/secrets.js'`

- [ ] **Step 3: Viết module tối thiểu**

Tạo `src/main/secrets.js`:

```js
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
```

- [ ] **Step 4: Chạy test để xác nhận pass**

Run: `npm test`
Expected: PASS, 20 test

- [ ] **Step 5: Commit**

```bash
git add src/main/secrets.js test/secrets.test.js
git commit -m "feat: ma hoa bi mat qua safeStorage, bao loi thay vi nuot im lang"
```

---

### Task 5: Kho dữ liệu tài khoản và tuỳ chọn

**Files:**
- Create: `src/main/store.js`
- Create: `test/store.test.js`

**Interfaces:**
- Consumes: `createSecrets` từ Task 4
- Produces: `createAccountStore({ store, secrets })` trả về:
  - `listAccounts() -> Array` (đã lược mọi trường `enc*`)
  - `addAccount(data) -> account` với `data = {label, accountName, steamId64, avatarUrl, refreshToken, password, sharedSecret, identitySecret, tokenExpiresAt}`
  - `removeAccount(id) -> boolean`
  - `updateAccount(id, patch) -> account|null`
  - `getSecret(id, field) -> string|null` với `field` thuộc `'refreshToken'|'password'|'sharedSecret'|'identitySecret'`
  - `getPrefs() -> {pinned, sort, activeFilter}`
  - `setPrefs(patch) -> prefs`

  `store` là bất kỳ đối tượng nào có `get(key, default)` và `set(key, value)`, nên `electron-store` dùng được trực tiếp và test dùng bản giả.

- [ ] **Step 1: Viết test thất bại**

Tạo `test/store.test.js`:

```js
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
  assert.deepStrictEqual(api.getPrefs(), { pinned: [], sort: 'name', activeFilter: null });
});

test('setPrefs chi vá phan duoc truyen', () => {
  const { api } = setup();
  api.setPrefs({ sort: 'owners' });
  api.setPrefs({ pinned: [620] });
  assert.deepStrictEqual(api.getPrefs(), { pinned: [620], sort: 'owners', activeFilter: null });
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
```

- [ ] **Step 2: Chạy test để xác nhận nó fail**

Run: `npm test`
Expected: FAIL với `Cannot find module '../src/main/store.js'`

- [ ] **Step 3: Viết module tối thiểu**

Tạo `src/main/store.js`:

```js
const SECRET_FIELDS = {
  refreshToken: 'encRefreshToken',
  password: 'encPassword',
  sharedSecret: 'encSharedSecret',
  identitySecret: 'encIdentitySecret',
};

const PREFS_MAC_DINH = { pinned: [], sort: 'name', activeFilter: null };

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
    const prefs = getPrefs();
    if (prefs.activeFilter === id) setPrefs({ activeFilter: null });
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
```

- [ ] **Step 4: Chạy test để xác nhận pass**

Run: `npm test`
Expected: PASS, 31 test

- [ ] **Step 5: Commit**

```bash
git add src/main/store.js test/store.test.js
git commit -m "feat: kho tai khoan va tuy chon, bi mat khong roi tien trinh chinh"
```

---

### Task 6: Spike A — xác minh access_token đọc được thư viện

**[CẦN TÀI KHOẢN THẬT]** Chạy được trên macOS, không cần Windows. Đây là câu hỏi số 1 ở mục 13 của spec. Nếu nó sai, toàn bộ Task 8 trở đi phải đổi hướng, nên phải trả lời trước.

**Files:**
- Create: `scripts/spike-token.js`
- Modify: `package.json` (thêm ba phụ thuộc)

**Interfaces:**
- Consumes: không có
- Produces: một câu trả lời có/không, ghi vào cuối file spec. Script này là đồ dùng một lần, không phải code sản phẩm.

- [ ] **Step 1: Cài ba phụ thuộc mới, ghim phiên bản chính xác**

```bash
npm install --save-exact steam-session@1.9.4 steam-totp@2.1.2 qrcode@1.5.4
```

- [ ] **Step 2: Viết script spike**

Tạo `scripts/spike-token.js`. Script hỏi thông tin qua stdin chứ không nhận qua tham số dòng lệnh, để mật khẩu không rơi vào lịch sử shell:

```js
// Do dung mot lan de tra loi cau hoi: access_token tu steam-session co goi
// duoc GetOwnedGames khong, va voi EAuthTokenPlatformType nao.
// Chay: node scripts/spike-token.js
const readline = require('node:readline/promises');
const { LoginSession, EAuthTokenPlatformType } = require('steam-session');
const SteamTotp = require('steam-totp');

async function thu(tenPlatform, accountName, password, sharedSecret) {
  const session = new LoginSession(EAuthTokenPlatformType[tenPlatform]);

  const xong = new Promise((resolve, reject) => {
    session.on('authenticated', () => resolve());
    session.on('error', reject);
    session.on('timeout', () => reject(new Error('het gio cho')));
  });

  await session.startWithCredentials({
    accountName,
    password,
    steamGuardCode: sharedSecret ? SteamTotp.generateAuthCode(sharedSecret) : undefined,
  });

  await xong;

  const steamId = session.steamID.getSteamID64();
  const url =
    'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/' +
    `?access_token=${encodeURIComponent(session.accessToken)}` +
    `&steamid=${steamId}&include_appinfo=true&include_played_free_games=true`;

  const res = await fetch(url);
  const text = await res.text();
  let soGame = null;
  try {
    soGame = (JSON.parse(text).response || {}).games?.length ?? null;
  } catch (e) {
    soGame = null;
  }

  return { tenPlatform, steamId, http: res.status, soGame, mau: text.slice(0, 200) };
}

(async () => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const accountName = await rl.question('Ten tai khoan Steam: ');
  const password = await rl.question('Mat khau (se hien ra man hinh, khong luu vao history): ');
  const sharedSecret = await rl.question('shared_secret (Enter de bo qua): ');
  rl.close();

  for (const platform of ['WebBrowser', 'MobileApp', 'SteamClient']) {
    try {
      const kq = await thu(platform, accountName, password, sharedSecret.trim() || null);
      console.log(`\n[${platform}] HTTP ${kq.http} — so game: ${kq.soGame}`);
      if (kq.soGame === null) console.log(`  phan hoi: ${kq.mau}`);
    } catch (e) {
      console.log(`\n[${platform}] LOI: ${e.message}`);
    }
  }
})();
```

- [ ] **Step 3: Người dùng chạy script và báo kết quả**

Run: `node scripts/spike-token.js`
Expected: ít nhất một platform trả `HTTP 200` kèm số game lớn hơn 0.

Nếu tài khoản có Steam Guard mà không nhập `shared_secret`, script sẽ báo lỗi cần mã — đó cũng là thông tin hữu ích, không phải hỏng.

- [ ] **Step 4: Ghi kết quả vào spec**

Thêm vào cuối `docs/superpowers/specs/2026-08-25-qr-login-va-giao-dien-moi-design.md` một mục `## 15. Kết quả spike` ghi rõ platform nào chạy được và số game trả về. Nếu **không** platform nào chạy, ghi rõ điều đó và dừng lại hỏi người dùng trước khi làm tiếp — Task 8 sẽ phải giữ lại đường API key.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json scripts/spike-token.js docs/superpowers/specs/
git commit -m "spike: xac minh access_token doc duoc thu vien qua GetOwnedGames"
```

---

### Task 7: Bọc steam-session

Toàn bộ tiếp xúc với `steam-session` nằm trong file này. Khi Valve đổi giao thức, đây là file duy nhất phải sửa. `createSession` và `totp` được tiêm vào để test chạy được mà không cần mạng hay tài khoản thật.

**Files:**
- Create: `src/main/auth.js`
- Create: `test/auth.test.js`

**Interfaces:**
- Consumes: không có
- Produces: `createAuth({ createSession, totp, now? })` trả về:
  - `beginQr() -> Promise<{sessionId, qrUrl, expiresAt}>`
  - `beginCredentials({accountName, password, sharedSecret}) -> Promise<{sessionId, status}>` với `status` thuộc `'pending'|'needs_guard'`
  - `submitGuard(sessionId, code) -> Promise<void>`
  - `waitFor(sessionId) -> Promise<{refreshToken, accessToken, accountName, steamId64}>`
  - `cancel(sessionId) -> boolean`
  - `activeCount() -> number`

  `createSession(platform)` phải trả về đối tượng giống `LoginSession`: có `on`, `startWithQR`, `startWithCredentials`, `submitSteamGuardCode`, `cancelLoginAttempt`, và sau khi xác thực thì có `refreshToken`, `accessToken`, `accountName`, `steamID`.

- [ ] **Step 1: Viết test thất bại**

Tạo `test/auth.test.js`:

```js
const { test } = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const { createAuth } = require('../src/main/auth.js');

class FakeSession extends EventEmitter {
  constructor() {
    super();
    this.daHuy = false;
    this.maDaNop = null;
  }
  async startWithQR() {
    return { qrChallengeUrl: 'https://s.team/q/1/123' };
  }
  async startWithCredentials(opts) {
    this.optsDaNhan = opts;
    return { actionRequired: this.canGuard === true, validActions: [] };
  }
  async submitSteamGuardCode(code) { this.maDaNop = code; }
  async cancelLoginAttempt() { this.daHuy = true; }
  xacThucXong() {
    this.refreshToken = 'refresh-abc';
    this.accessToken = 'access-xyz';
    this.accountName = 'sonnt';
    this.steamID = { getSteamID64: () => '76561198000000000' };
    this.emit('authenticated');
  }
}

function setup() {
  const daTao = [];
  const auth = createAuth({
    createSession: () => { const s = new FakeSession(); daTao.push(s); return s; },
    totp: { generateAuthCode: (secret) => `MA-${secret}` },
  });
  return { auth, daTao };
}

test('beginQr tra ve url thach thuc de ve ma', async () => {
  const { auth } = setup();
  const kq = await auth.beginQr();
  assert.strictEqual(kq.qrUrl, 'https://s.team/q/1/123');
  assert.ok(kq.sessionId);
});

test('waitFor tra ve token sau khi phien xac thuc xong', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginQr();
  const cho = auth.waitFor(sessionId);
  daTao[0].xacThucXong();
  const kq = await cho;
  assert.strictEqual(kq.refreshToken, 'refresh-abc');
  assert.strictEqual(kq.accessToken, 'access-xyz');
  assert.strictEqual(kq.accountName, 'sonnt');
  assert.strictEqual(kq.steamId64, '76561198000000000');
});

test('co sharedSecret thi tu sinh ma guard, khong hoi nguoi dung', async () => {
  const { auth, daTao } = setup();
  await auth.beginCredentials({ accountName: 'a', password: 'p', sharedSecret: 'SS' });
  assert.strictEqual(daTao[0].optsDaNhan.steamGuardCode, 'MA-SS');
});

test('khong co sharedSecret thi khong tu bia ma guard', async () => {
  const { auth, daTao } = setup();
  await auth.beginCredentials({ accountName: 'a', password: 'p' });
  assert.strictEqual(daTao[0].optsDaNhan.steamGuardCode, undefined);
});

test('submitGuard chuyen ma xuong phien', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginCredentials({ accountName: 'a', password: 'p' });
  await auth.submitGuard(sessionId, '12345');
  assert.strictEqual(daTao[0].maDaNop, '12345');
});

test('loi tu phien lam waitFor that bai', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginQr();
  const cho = auth.waitFor(sessionId);
  daTao[0].emit('error', new Error('mat ket noi'));
  await assert.rejects(cho, /mat ket noi/);
});

test('het gio lam waitFor that bai voi thong bao ro rang', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginQr();
  const cho = auth.waitFor(sessionId);
  daTao[0].emit('timeout');
  await assert.rejects(cho, /het gio/);
});

test('cancel huy phien va don khoi bo nho', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginQr();
  assert.strictEqual(auth.activeCount(), 1);
  assert.strictEqual(auth.cancel(sessionId), true);
  assert.strictEqual(daTao[0].daHuy, true);
  assert.strictEqual(auth.activeCount(), 0);
});

test('cancel voi id la tra ve false', () => {
  const { auth } = setup();
  assert.strictEqual(auth.cancel('khong-co'), false);
});

test('phien duoc don sau khi xac thuc xong', async () => {
  const { auth, daTao } = setup();
  const { sessionId } = await auth.beginQr();
  const cho = auth.waitFor(sessionId);
  daTao[0].xacThucXong();
  await cho;
  assert.strictEqual(auth.activeCount(), 0);
});
```

- [ ] **Step 2: Chạy test để xác nhận nó fail**

Run: `npm test`
Expected: FAIL với `Cannot find module '../src/main/auth.js'`

- [ ] **Step 3: Viết module tối thiểu**

Tạo `src/main/auth.js`:

```js
// Moi loi goi steam-session nam trong file nay. Thu vien do dung lai giao
// thuc tu quan sat chu khong phai SDK chinh thuc, nen khoanh vung de khi no
// hong thi chi mot cho phai sua.
function createAuth({ createSession, totp, now }) {
  const dongHo = now || (() => Date.now());
  const phienDangMo = new Map();

  function moiPhien(session) {
    const id = `s${dongHo()}-${Math.random().toString(36).slice(2, 8)}`;

    const ketQua = new Promise((resolve, reject) => {
      session.on('authenticated', () => {
        resolve({
          refreshToken: session.refreshToken,
          accessToken: session.accessToken,
          accountName: session.accountName,
          steamId64: session.steamID.getSteamID64(),
        });
        phienDangMo.delete(id);
      });
      session.on('error', (e) => {
        reject(e);
        phienDangMo.delete(id);
      });
      session.on('timeout', () => {
        reject(new Error('Phien dang nhap het gio cho. Thu lai.'));
        phienDangMo.delete(id);
      });
    });

    // Khong de promise bi tu choi ma khong ai bat -> canh bao cua Node.
    ketQua.catch(() => {});

    phienDangMo.set(id, { session, ketQua });
    return id;
  }

  function lay(sessionId) {
    const ban = phienDangMo.get(sessionId);
    if (!ban) throw new Error('Phien dang nhap khong con ton tai.');
    return ban;
  }

  async function beginQr() {
    const session = createSession('WebBrowser');
    const sessionId = moiPhien(session);
    const kq = await session.startWithQR();
    return { sessionId, qrUrl: kq.qrChallengeUrl, expiresAt: dongHo() + 2 * 60 * 1000 };
  }

  async function beginCredentials({ accountName, password, sharedSecret }) {
    const session = createSession('WebBrowser');
    const sessionId = moiPhien(session);
    const kq = await session.startWithCredentials({
      accountName,
      password,
      // Chi sinh ma khi that su co seed. Khong bao gio bia ma.
      steamGuardCode: sharedSecret ? totp.generateAuthCode(sharedSecret) : undefined,
    });
    return { sessionId, status: kq && kq.actionRequired ? 'needs_guard' : 'pending' };
  }

  async function submitGuard(sessionId, code) {
    await lay(sessionId).session.submitSteamGuardCode(code);
  }

  function waitFor(sessionId) {
    return lay(sessionId).ketQua;
  }

  function cancel(sessionId) {
    const ban = phienDangMo.get(sessionId);
    if (!ban) return false;
    phienDangMo.delete(sessionId);
    Promise.resolve(ban.session.cancelLoginAttempt()).catch(() => {});
    return true;
  }

  return {
    beginQr,
    beginCredentials,
    submitGuard,
    waitFor,
    cancel,
    activeCount: () => phienDangMo.size,
  };
}

module.exports = { createAuth };
```

- [ ] **Step 4: Chạy test để xác nhận pass**

Run: `npm test`
Expected: PASS, 41 test

- [ ] **Step 5: Commit**

```bash
git add src/main/auth.js test/auth.test.js
git commit -m "feat: boc steam-session cho dang nhap QR va credentials"
```

---

### Task 8: Gọi Steam Web API bằng access_token

**Files:**
- Create: `src/main/library.js`
- Create: `test/library.test.js`

**Interfaces:**
- Consumes: `mergeLibraries` từ Task 2
- Produces: `createLibrary({ fetchImpl })` trả về:
  - `fetchOwnedGames(accessToken, steamId64) -> Promise<Array<{appid, name}>>`
  - `refreshLibrary(accounts, layToken) -> Promise<{games, errors, accountStates}>` với `layToken(account) -> Promise<string>` và `accountStates` là `{[accountId]: 'ok'|'needs_reauth'|'error'}`

- [ ] **Step 1: Viết test thất bại**

Tạo `test/library.test.js`:

```js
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
  assert.ok(kq.errors[0].accountId === 'b');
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
```

- [ ] **Step 2: Chạy test để xác nhận nó fail**

Run: `npm test`
Expected: FAIL với `Cannot find module '../src/main/library.js'`

- [ ] **Step 3: Viết module tối thiểu**

Tạo `src/main/library.js`:

```js
const { mergeLibraries } = require('../shared/library-merge.js');

const API = 'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/';

class TokenHetHanError extends Error {}

function createLibrary({ fetchImpl }) {
  const goi = fetchImpl || fetch;

  async function fetchOwnedGames(accessToken, steamId64) {
    const url =
      `${API}?access_token=${encodeURIComponent(accessToken)}` +
      `&steamid=${encodeURIComponent(steamId64)}` +
      '&include_appinfo=true&include_played_free_games=true';

    const res = await goi(url);

    if (res.status === 401 || res.status === 403) {
      throw new TokenHetHanError('Token het han hoac bi thu hoi. Can dang nhap lai.');
    }
    if (!res.ok) {
      throw new Error(`Steam tra ve HTTP ${res.status}.`);
    }

    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      throw new Error('Khong doc duoc phan hoi tu Steam (khong phai JSON).');
    }

    const games = (json.response && json.response.games) || [];
    return games.map((g) => ({ appid: g.appid, name: g.name }));
  }

  async function refreshLibrary(accounts, layToken) {
    const perAccount = [];
    const errors = [];
    const accountStates = {};

    for (const acc of accounts) {
      try {
        const token = await layToken(acc);
        const games = await fetchOwnedGames(token, acc.steamId64);
        perAccount.push({ accountId: acc.id, games });
        accountStates[acc.id] = 'ok';
      } catch (e) {
        // Mot tai khoan hong khong duoc lam hong ca lan dong bo.
        accountStates[acc.id] = e instanceof TokenHetHanError ? 'needs_reauth' : 'error';
        errors.push({ accountId: acc.id, label: acc.label, message: e.message });
      }
    }

    return { games: mergeLibraries(perAccount), errors, accountStates };
  }

  return { fetchOwnedGames, refreshLibrary, TokenHetHanError };
}

module.exports = { createLibrary, TokenHetHanError };
```

- [ ] **Step 4: Chạy test để xác nhận pass**

Run: `npm test`
Expected: PASS, 50 test

- [ ] **Step 5: Commit**

```bash
git add src/main/library.js test/library.test.js
git commit -m "feat: doc thu vien bang access_token, tach loi token het han"
```

---

### Task 9: Chuyển tài khoản có phát tiến trình

Code hiện tại chạy `taskkill` trên mọi nền tảng. Trên macOS lệnh đó thất bại im lặng rồi luồng vẫn chạy tiếp như không có gì, nên người dùng thấy app "đang chuyển" mãi mà chẳng có gì xảy ra. Module mới chặn sớm với thông báo rõ ràng.

**Files:**
- Create: `src/main/switcher.js`
- Create: `test/switcher.test.js`

**Interfaces:**
- Consumes: không có
- Produces: `createSwitcher({ runCommand, runFile, openExternal, platform, steamExePath })` trả về:
  - `start({ account, password, appid }, onProgress) -> Promise<{status: 'launching'|'needs_guard'}>`
  - `confirm(appid) -> void`
  - `BUOC` — mảng nhãn bốn bước, renderer dùng để vẽ sẵn khung tiến trình

  `onProgress({step, total, label})` được gọi trước mỗi bước.

- [ ] **Step 1: Viết test thất bại**

Tạo `test/switcher.test.js`:

```js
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
```

- [ ] **Step 2: Chạy test để xác nhận nó fail**

Run: `npm test`
Expected: FAIL với `Cannot find module '../src/main/switcher.js'`

- [ ] **Step 3: Viết module tối thiểu**

Tạo `src/main/switcher.js`:

```js
const BUOC = [
  'Dang tat Steam',
  'Dang doi tai khoan',
  'Dang mo lai Steam',
  'Dang mo game',
];

function createSwitcher({ runCommand, runFile, openExternal, platform, steamExePath }) {
  async function start({ account, password, appid }, onProgress) {
    if (platform !== 'win32') {
      throw new Error(
        'Chuyen tai khoan chi chay duoc tren Windows. App dang chay tren ' +
        `${platform}, khong co registry Steam va steam.exe de thao tac.`
      );
    }

    const bao = (step) => onProgress({ step, total: BUOC.length, label: BUOC[step - 1] });

    bao(1);
    // Steam phai dong han truoc, neu khong no giu nguyen phien dang chay va
    // AutoLoginUser moi khong co tac dung.
    await runCommand('taskkill /IM steam.exe /F /T');

    bao(2);
    await runFile('reg', [
      'add', 'HKCU\\Software\\Valve\\Steam', '/v', 'AutoLoginUser',
      '/t', 'REG_SZ', '/d', account.accountName, '/f',
    ]);

    bao(3);
    await runFile(steamExePath, password ? ['-login', account.accountName, password] : []);

    if (account.hasGuard) {
      return { status: 'needs_guard' };
    }

    bao(4);
    openExternal(`steam://run/${appid}`);
    return { status: 'launching' };
  }

  function confirm(appid) {
    openExternal(`steam://run/${appid}`);
  }

  return { start, confirm, BUOC };
}

module.exports = { createSwitcher, BUOC };
```

- [ ] **Step 4: Chạy test để xác nhận pass**

Run: `npm test`
Expected: PASS, 59 test

- [ ] **Step 5: Commit**

```bash
git add src/main/switcher.js test/switcher.test.js
git commit -m "feat: chuyen tai khoan phat tien trinh, chan som tren nen tang sai"
```

---

### Task 10: Nối IPC và rút gọn main.js

**Files:**
- Create: `src/main/ipc.js`
- Create: `test/ipc.test.js`
- Modify: `main.js` (rút còn khởi tạo và nối module)
- Modify: `preload.js` (kênh mới)

**Interfaces:**
- Consumes: mọi module từ Task 4-9
- Produces: `registerIpc({ ipcMain, deps }) -> string[]` trả về danh sách tên kênh đã đăng ký, để test kiểm được hợp đồng IPC mà không cần chạy Electron.

- [ ] **Step 1: Viết test thất bại**

Tạo `test/ipc.test.js`:

```js
const { test } = require('node:test');
const assert = require('node:assert');
const { registerIpc } = require('../src/main/ipc.js');

function fakeIpcMain() {
  const handlers = new Map();
  return {
    handle: (ten, fn) => handlers.set(ten, fn),
    _goi: (ten, payload) => handlers.get(ten)(null, payload),
    _co: (ten) => handlers.has(ten),
  };
}

function deps(overrides) {
  return Object.assign({
    accountStore: {
      listAccounts: () => [{ id: 'a', label: 'A', steamId64: '1', accountName: 'a' }],
      removeAccount: () => true,
      updateAccount: () => ({ id: 'a', label: 'Moi' }),
      addAccount: (d) => ({ id: 'moi', label: d.label }),
      getSecret: () => 'bi-mat',
      getPrefs: () => ({ pinned: [], sort: 'name', activeFilter: null }),
      setPrefs: (p) => Object.assign({ pinned: [], sort: 'name', activeFilter: null }, p),
    },
    auth: {
      beginQr: async () => ({ sessionId: 's1', qrUrl: 'u', expiresAt: 0 }),
      beginCredentials: async () => ({ sessionId: 's1', status: 'pending' }),
      submitGuard: async () => {},
      waitFor: async () => ({ refreshToken: 'r', accessToken: 'a', accountName: 'n', steamId64: '1' }),
      cancel: () => true,
    },
    library: { refreshLibrary: async () => ({ games: [], errors: [], accountStates: {} }) },
    switcher: { start: async () => ({ status: 'launching' }), confirm: () => {} },
    cache: { get: () => [], set: () => {} },
    send: () => {},
  }, overrides);
}

const KENH_BAT_BUOC = [
  'accounts:list', 'accounts:remove', 'accounts:update',
  'auth:qr:begin', 'auth:qr:cancel', 'auth:credentials', 'auth:guard:submit', 'auth:reauth',
  'library:refresh', 'library:cached',
  'prefs:get', 'prefs:set',
  'switch:start', 'switch:confirm',
];

test('dang ky du moi kenh trong hop dong IPC cua spec', () => {
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: deps() });
  for (const ten of KENH_BAT_BUOC) {
    assert.ok(ipc._co(ten), `thieu kenh ${ten}`);
  }
});

test('accounts:list khong bao gio tra ra truong bi mat', async () => {
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: deps() });
  const kq = await ipc._goi('accounts:list');
  const xau = JSON.stringify(kq);
  assert.ok(!xau.includes('bi-mat'));
  assert.ok(!xau.includes('enc'));
});

test('switch:start bao loi ro khi tai khoan khong ton tai', async () => {
  const ipc = fakeIpcMain();
  registerIpc({ ipcMain: ipc, deps: deps({
    accountStore: Object.assign(deps().accountStore, { listAccounts: () => [] }),
  }) });
  await assert.rejects(
    ipc._goi('switch:start', { accountId: 'khong-co', appid: 620 }),
    /khong tim thay/i
  );
});

test('library:refresh ghi ket qua vao cache', async () => {
  const ipc = fakeIpcMain();
  let daGhi = null;
  registerIpc({ ipcMain: ipc, deps: deps({ cache: { get: () => [], set: (v) => { daGhi = v; } } }) });
  await ipc._goi('library:refresh');
  assert.deepStrictEqual(daGhi, []);
});
```

- [ ] **Step 2: Chạy test để xác nhận nó fail**

Run: `npm test`
Expected: FAIL với `Cannot find module '../src/main/ipc.js'`

- [ ] **Step 3: Viết src/main/ipc.js**

```js
function registerIpc({ ipcMain, deps }) {
  const { accountStore, auth, library, switcher, cache, send } = deps;
  const daDangKy = [];

  function dat(ten, fn) {
    ipcMain.handle(ten, fn);
    daDangKy.push(ten);
  }

  dat('accounts:list', () => accountStore.listAccounts());
  dat('accounts:remove', (_e, id) => accountStore.removeAccount(id));
  dat('accounts:update', (_e, { id, patch }) => accountStore.updateAccount(id, patch));

  dat('auth:qr:begin', async () => auth.beginQr());
  dat('auth:qr:cancel', (_e, sessionId) => auth.cancel(sessionId));
  dat('auth:credentials', async (_e, payload) => auth.beginCredentials(payload));
  dat('auth:guard:submit', async (_e, { sessionId, code }) => auth.submitGuard(sessionId, code));

  // Cho phien xong roi luu tai khoan. Tach khoi beginXxx de renderer khong
  // phai giu ket noi mo trong luc nguoi dung di quet ma.
  dat('auth:finish', async (_e, { sessionId, label, password, sharedSecret, identitySecret }) => {
    const kq = await auth.waitFor(sessionId);
    return accountStore.addAccount({
      label: label || kq.accountName,
      accountName: kq.accountName,
      steamId64: kq.steamId64,
      refreshToken: kq.refreshToken,
      password: password || null,
      sharedSecret: sharedSecret || null,
      identitySecret: identitySecret || null,
      tokenExpiresAt: 0,
    });
  });

  dat('auth:reauth', async (_e, { accountId, sessionId }) => {
    const kq = await auth.waitFor(sessionId);
    return accountStore.updateAccount(accountId, {
      refreshToken: kq.refreshToken,
      needsReauth: false,
    });
  });

  dat('library:refresh', async () => {
    const accounts = accountStore.listAccounts();
    const kq = await library.refreshLibrary(accounts, async (acc) => {
      const token = accountStore.getSecret(acc.id, 'refreshToken');
      if (!token) throw new Error('Chua co token. Can dang nhap lai tai khoan nay.');
      return token;
    });
    cache.set(kq.games);
    for (const [id, trangThai] of Object.entries(kq.accountStates)) {
      if (trangThai === 'needs_reauth') accountStore.updateAccount(id, { needsReauth: true });
    }
    return kq;
  });

  dat('library:cached', () => cache.get());

  dat('prefs:get', () => accountStore.getPrefs());
  dat('prefs:set', (_e, patch) => accountStore.setPrefs(patch));

  dat('switch:start', async (_e, { accountId, appid }) => {
    const acc = accountStore.listAccounts().find((a) => a.id === accountId);
    if (!acc) throw new Error('Khong tim thay tai khoan.');
    const password = accountStore.getSecret(accountId, 'password');
    return switcher.start({ account: acc, password, appid }, (p) => send('switch:progress', p));
  });

  dat('switch:confirm', (_e, { appid }) => {
    switcher.confirm(appid);
    return true;
  });

  return daDangKy;
}

module.exports = { registerIpc };
```

Lưu ý: `auth:finish` không nằm trong danh sách kênh của spec mục 9 vì lúc viết spec chưa tách bước chờ. Cập nhật spec ở Step 6.

- [ ] **Step 4: Viết lại preload.js**

```js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hub', {
  accounts: {
    list: () => ipcRenderer.invoke('accounts:list'),
    remove: (id) => ipcRenderer.invoke('accounts:remove', id),
    update: (id, patch) => ipcRenderer.invoke('accounts:update', { id, patch }),
  },
  auth: {
    beginQr: () => ipcRenderer.invoke('auth:qr:begin'),
    cancelQr: (sessionId) => ipcRenderer.invoke('auth:qr:cancel', sessionId),
    credentials: (payload) => ipcRenderer.invoke('auth:credentials', payload),
    submitGuard: (sessionId, code) => ipcRenderer.invoke('auth:guard:submit', { sessionId, code }),
    finish: (payload) => ipcRenderer.invoke('auth:finish', payload),
    reauth: (payload) => ipcRenderer.invoke('auth:reauth', payload),
  },
  library: {
    refresh: () => ipcRenderer.invoke('library:refresh'),
    cached: () => ipcRenderer.invoke('library:cached'),
  },
  prefs: {
    get: () => ipcRenderer.invoke('prefs:get'),
    set: (patch) => ipcRenderer.invoke('prefs:set', patch),
  },
  switcher: {
    start: (payload) => ipcRenderer.invoke('switch:start', payload),
    confirm: (payload) => ipcRenderer.invoke('switch:confirm', payload),
  },
  // Chi cho phep dang ky lang nghe, khong lo ipcRenderer ra ngoai.
  onSwitchProgress: (cb) => {
    const handler = (_e, p) => cb(p);
    ipcRenderer.on('switch:progress', handler);
    return () => ipcRenderer.removeListener('switch:progress', handler);
  },
});
```

- [ ] **Step 5: Viết lại main.js cho gọn**

```js
const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron');
const { execFile, exec } = require('node:child_process');
const path = require('node:path');
const Store = require('electron-store');
const SteamTotp = require('steam-totp');
const { LoginSession, EAuthTokenPlatformType } = require('steam-session');

const { createSecrets } = require('./src/main/secrets.js');
const { createAccountStore } = require('./src/main/store.js');
const { createAuth } = require('./src/main/auth.js');
const { createLibrary } = require('./src/main/library.js');
const { createSwitcher } = require('./src/main/switcher.js');
const { registerIpc } = require('./src/main/ipc.js');

const store = new Store({ name: 'steam-hub-data' });
let cuaSo = null;

function chayLenh(cmd) {
  return new Promise((resolve) => exec(cmd, () => resolve()));
}

function chayFile(file, args) {
  return new Promise((resolve) => execFile(file, args, () => resolve()));
}

function taoCuaSo() {
  cuaSo = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 940,
    minHeight: 620,
    backgroundColor: '#0b0c0e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  cuaSo.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  const secrets = createSecrets(safeStorage);
  const accountStore = createAccountStore({ store, secrets });

  const auth = createAuth({
    createSession: (platform) => new LoginSession(EAuthTokenPlatformType[platform]),
    totp: SteamTotp,
  });

  const library = createLibrary({ fetchImpl: fetch });

  const switcher = createSwitcher({
    runCommand: chayLenh,
    runFile: chayFile,
    openExternal: (url) => shell.openExternal(url),
    platform: process.platform,
    steamExePath: 'C:\\Program Files (x86)\\Steam\\steam.exe',
  });

  registerIpc({
    ipcMain,
    deps: {
      accountStore,
      auth,
      library,
      switcher,
      cache: {
        get: () => store.get('libraryCache', []),
        set: (v) => store.set('libraryCache', v),
      },
      send: (kenh, payload) => cuaSo && cuaSo.webContents.send(kenh, payload),
    },
  });

  taoCuaSo();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
```

- [ ] **Step 6: Chạy test và cập nhật spec**

Run: `npm test`
Expected: PASS, 63 test

Sửa mục 9 của spec: thêm dòng `auth:finish(payload)` vào bảng hợp đồng IPC.

- [ ] **Step 7: Commit**

```bash
git add main.js preload.js src/main/ipc.js test/ipc.test.js docs/superpowers/specs/
git commit -m "feat: noi IPC theo module, rut gon main.js"
```

---

### Task 11: Nền giao diện, chế độ demo và ảnh chụp tự động

Trước khi vẽ gì, phải nhìn thấy được thứ mình vẽ. Task này dựng vỏ giao diện mới cùng hai cờ dev: `HUB_DEMO=1` nạp dữ liệu giả, `HUB_SHOT=<đường dẫn>` chụp cửa sổ rồi thoát. Ảnh chụp là cách kiểm chứng chính cho mọi task giao diện phía sau.

**Files:**
- Create: `src/main/demo-data.js`, `src/renderer/css/tokens.css`, `src/renderer/css/app.css`, `src/renderer/js/util.js`, `src/renderer/js/state.js`, `src/renderer/js/app.js`
- Create: `test/util.test.js`
- Modify: `main.js` (hai cờ dev), `src/renderer/index.html` (viết lại)

**Interfaces:**
- Consumes: `artUrls`, `fallbackColors` từ Task 1
- Produces:
  - `window.App.util`: `escapeHtml(s) -> string`, `el(tag, props, children) -> HTMLElement`, `ganAnhGame(imgEl, appid, name) -> void` (thử lần lượt các URL, hết thì vẽ gradient kèm tên)
  - `window.App.state`: `{ accounts, games, prefs, query, dangTai, loi }` cùng `datState(patch)` và `dangKyThayDoi(cb)`
  - `demoData()` trả `{accounts, games}` cho chế độ demo

- [ ] **Step 1: Viết test thất bại cho util**

Tạo `test/util.test.js`:

```js
const { test } = require('node:test');
const assert = require('node:assert');

// util.js chay trong trinh duyet nen gan vao window; nap bang cach gia lap.
global.self = global;
require('../src/renderer/js/util.js');
const { escapeHtml } = global.App.util;

test('escape cac ky tu nguy hiem trong ten game', () => {
  assert.strictEqual(escapeHtml('<script>'), '&lt;script&gt;');
  assert.strictEqual(escapeHtml('Tom & Jerry'), 'Tom &amp; Jerry');
  assert.strictEqual(escapeHtml(`"nhay" 'don'`), '&quot;nhay&quot; &#39;don&#39;');
});

test('escape chap nhan gia tri khong phai chuoi', () => {
  assert.strictEqual(escapeHtml(620), '620');
  assert.strictEqual(escapeHtml(null), 'null');
});
```

- [ ] **Step 2: Chạy test để xác nhận nó fail**

Run: `npm test`
Expected: FAIL với `Cannot find module '../src/renderer/js/util.js'`

- [ ] **Step 3: Viết tokens.css**

Bảng màu gần như đơn sắc, để poster art là nguồn màu duy nhất trên màn hình. Màu chỉ xuất hiện khi mang nghĩa.

```css
:root {
  --nen: #0b0c0e;
  --nen-noi: #131519;
  --nen-cao: #1b1e24;
  --vien: #262a31;
  --vien-sang: #363c45;

  --chu: #eceff3;
  --chu-mo: #8b939f;
  --chu-rat-mo: #5d646e;

  --nhan-manh: #ffffff;
  --nhan-manh-chu: #0b0c0e;
  --canh-bao: #e0a340;
  --loi: #e05c48;

  --ban-kinh: 10px;
  --ban-kinh-lon: 14px;
  --khoang: 8px;

  /* Font he thong: khong tai tu mang, khong chan render lan dau. */
  --font: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  --font-so: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace;
}
```

- [ ] **Step 4: Viết app.css phần khung**

```css
* { box-sizing: border-box; }

body {
  margin: 0;
  background: var(--nen);
  color: var(--chu);
  font-family: var(--font);
  font-size: 14px;
  overflow: hidden;
}

.vo {
  display: grid;
  grid-template-columns: 248px 1fr;
  height: 100vh;
}

.canh {
  background: var(--nen-noi);
  border-right: 1px solid var(--vien);
  display: flex;
  flex-direction: column;
  padding: 16px 12px;
  gap: 12px;
}

.canh-tieu-de {
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--chu-rat-mo);
  padding: 0 4px;
}

.chinh {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.thanh-tren {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--vien);
}

.o-tim {
  flex: 1;
  max-width: 320px;
  background: var(--nen-cao);
  border: 1px solid var(--vien);
  border-radius: var(--ban-kinh);
  padding: 9px 12px;
  color: var(--chu);
  font-family: var(--font);
  font-size: 13px;
}
.o-tim:focus { outline: none; border-color: var(--vien-sang); }
.o-tim::placeholder { color: var(--chu-rat-mo); }

.vung-cuon {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.nut {
  background: var(--nen-cao);
  border: 1px solid var(--vien);
  color: var(--chu-mo);
  border-radius: var(--ban-kinh);
  padding: 8px 12px;
  font-family: var(--font);
  font-size: 13px;
  cursor: pointer;
}
.nut:hover { color: var(--chu); border-color: var(--vien-sang); }

.nut-chinh {
  background: var(--nhan-manh);
  color: var(--nhan-manh-chu);
  border: none;
  border-radius: var(--ban-kinh);
  padding: 9px 16px;
  font-family: var(--font);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
```

- [ ] **Step 5: Viết util.js**

```js
(function (root) {
  const App = (root.App = root.App || {});
  const gameArt = App.gameArt;

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function el(tag, props, children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'class') node.className = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v);
    }
    for (const con of children || []) {
      node.appendChild(typeof con === 'string' ? document.createTextNode(con) : con);
    }
    return node;
  }

  // Thu lan luot poster doc roi header. Het duong thi ve gradient kem ten,
  // de mat mang van doc duoc thu vien.
  function ganAnhGame(imgEl, appid, name) {
    const urls = gameArt.artUrls(appid);
    let i = 0;
    function thu() {
      if (i >= urls.length) {
        const [c1, c2] = gameArt.fallbackColors(appid);
        imgEl.removeAttribute('src');
        imgEl.style.background = `linear-gradient(160deg, ${c1}, ${c2})`;
        imgEl.setAttribute('data-khong-anh', name);
        return;
      }
      imgEl.src = urls[i++];
    }
    imgEl.addEventListener('error', thu);
    thu();
  }

  App.util = { escapeHtml, el, ganAnhGame };
})(typeof self !== 'undefined' ? self : globalThis);

if (typeof module === 'object' && module.exports) module.exports = globalThis.App.util;
```

Lưu ý: `util.js` phụ thuộc `App.gameArt`, nên trong `index.html` thẻ `game-art.js` phải đứng trước.

- [ ] **Step 6: Viết state.js**

```js
(function (root) {
  const App = (root.App = root.App || {});
  const nguoiNghe = [];

  const state = {
    accounts: [],
    games: [],
    prefs: { pinned: [], sort: 'name', activeFilter: null },
    query: '',
    dangTai: false,
    loi: [],
  };

  function datState(patch) {
    Object.assign(state, patch);
    for (const cb of nguoiNghe) cb(state);
  }

  function dangKyThayDoi(cb) {
    nguoiNghe.push(cb);
  }

  App.state = state;
  App.datState = datState;
  App.dangKyThayDoi = dangKyThayDoi;
})(typeof self !== 'undefined' ? self : globalThis);
```

- [ ] **Step 7: Viết index.html mới**

Thứ tự thẻ script quan trọng: module chia sẻ trước, rồi util, rồi state, rồi các view, cuối cùng là app.js.

```html
<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8" />
<meta http-equiv="Content-Security-Policy"
      content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://cdn.cloudflare.steamstatic.com https://media.steampowered.com https://avatars.steamstatic.com; connect-src 'none'" />
<title>Steam Multi-Account Hub</title>
<link rel="stylesheet" href="css/tokens.css" />
<link rel="stylesheet" href="css/app.css" />
</head>
<body>
  <div class="vo">
    <aside class="canh">
      <div class="canh-tieu-de">Tài khoản</div>
      <div id="danhSachAcc" class="canh-danh-sach"></div>
      <button id="nutThemAcc" class="nut">+ Thêm tài khoản</button>
      <button id="nutDongBo" class="nut">↻ Đồng bộ thư viện</button>
    </aside>

    <main class="chinh">
      <div class="thanh-tren">
        <input id="oTim" class="o-tim" type="text" placeholder="Tìm game…" />
        <button id="nutSapXep" class="nut">Sắp theo tên</button>
        <span id="dongTrangThai" class="chu-mo"></span>
      </div>
      <div class="vung-cuon">
        <div id="luoiGame" class="luoi-game"></div>
      </div>
    </main>
  </div>

  <div id="lopPhu" class="lop-phu an"></div>

  <script src="../shared/game-art.js"></script>
  <script src="../shared/library-merge.js"></script>
  <script src="../shared/library-view.js"></script>
  <script src="js/util.js"></script>
  <script src="js/state.js"></script>
  <script src="js/app.js"></script>
</body>
</html>
```

- [ ] **Step 8: Viết app.js khởi tạo tối thiểu**

```js
(function () {
  const { state, datState } = App;

  async function khoiTao() {
    const [accounts, games, prefs] = await Promise.all([
      window.hub.accounts.list(),
      window.hub.library.cached(),
      window.hub.prefs.get(),
    ]);
    datState({ accounts, games, prefs });
    document.getElementById('dongTrangThai').textContent =
      games.length ? `${games.length} game` : 'Chưa đồng bộ';
  }

  khoiTao();
})();
```

- [ ] **Step 9: Viết demo-data.js**

```js
const TEN_GAME = [
  'Portal 2', 'Hades', 'Celeste', 'Hollow Knight', 'Stardew Valley',
  'Disco Elysium', 'Factorio', 'Terraria', 'Hades II', 'Balatro',
  'Dead Cells', 'Slay the Spire', 'Outer Wilds', 'Subnautica', 'RimWorld',
  'Cuphead', 'Undertale', 'Baba Is You', 'Return of the Obra Dinn', 'Inscryption',
  'Vampire Survivors', 'Noita', 'Katana ZERO', 'Hyper Light Drifter', 'Tunic',
];

const APPID = [
  620, 1145360, 504230, 367520, 413150, 632470, 427520, 105600, 1145350, 2379780,
  588650, 646570, 753640, 264710, 294100, 268910, 391540, 736260, 1123930, 1092790,
  1794680, 881100, 460950, 257850, 553420,
];

function demoData() {
  const accounts = [
    { id: 'demo-1', label: 'Acc chính', accountName: 'sonnt', steamId64: '1', needsReauth: false },
    { id: 'demo-2', label: 'Acc phụ 2', accountName: 'sonnt2', steamId64: '2', needsReauth: false },
    { id: 'demo-3', label: 'Acc phụ 3', accountName: 'sonnt3', steamId64: '3', needsReauth: true },
  ];

  const games = TEN_GAME.map((name, i) => {
    const chuSoHuu = ['demo-1'];
    if (i % 3 === 0) chuSoHuu.push('demo-2');
    if (i % 5 === 0) chuSoHuu.push('demo-3');
    return { appid: APPID[i], name, ownedBy: chuSoHuu };
  });

  return { accounts, games };
}

module.exports = { demoData };
```

- [ ] **Step 10: Thêm hai cờ dev vào main.js**

Trong `app.whenReady()`, sau khi tạo `accountStore`, chèn:

```js
  const demo = process.env.HUB_DEMO === '1' ? require('./src/main/demo-data.js').demoData() : null;
```

Rồi trong `registerIpc`, bọc hai nguồn dữ liệu:

```js
      accountStore: demo
        ? Object.assign({}, accountStore, { listAccounts: () => demo.accounts })
        : accountStore,
      cache: {
        get: () => (demo ? demo.games : store.get('libraryCache', [])),
        set: (v) => { if (!demo) store.set('libraryCache', v); },
      },
```

Và sau `taoCuaSo()`:

```js
  if (process.env.HUB_SHOT) {
    cuaSo.webContents.once('did-finish-load', async () => {
      // Cho anh poster tai xong truoc khi chup.
      await new Promise((r) => setTimeout(r, 2500));
      const anh = await cuaSo.webContents.capturePage();
      require('node:fs').writeFileSync(process.env.HUB_SHOT, anh.toPNG());
      app.quit();
    });
  }
```

- [ ] **Step 11: Chạy test và chụp ảnh kiểm chứng**

Run: `npm test`
Expected: PASS, 65 test

Run: `HUB_DEMO=1 HUB_SHOT=/tmp/hub-vo.png npm start`
Expected: file `/tmp/hub-vo.png` xuất hiện, cho thấy vỏ hai cột với sidebar và thanh trên, chưa có poster.

- [ ] **Step 12: Commit**

```bash
git add src/renderer src/main/demo-data.js main.js test/util.test.js
git commit -m "feat: vo giao dien moi, che do demo va chup anh tu dong"
```

---

### Task 12: Lưới poster

**Files:**
- Create: `src/renderer/js/library.js`
- Modify: `src/renderer/css/app.css` (thêm phần lưới), `src/renderer/index.html` (thêm thẻ script), `src/renderer/js/app.js` (gọi vẽ)

**Interfaces:**
- Consumes: `App.util.el`, `App.util.ganAnhGame`, `App.libraryView.viewGames`, `App.state`
- Produces: `window.App.library = { veLuoi(container) }` — đọc `App.state` và vẽ lại toàn bộ lưới

- [ ] **Step 1: Thêm CSS cho lưới poster**

```css
.luoi-game {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
  gap: 18px;
}

.the-game {
  position: relative;
  border-radius: var(--ban-kinh);
  overflow: hidden;
  background: var(--nen-cao);
  aspect-ratio: 2 / 3;
  cursor: pointer;
}

.the-game img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Khong co anh: gradient sinh tu appid, ten game de len tren. */
.the-game img[data-khong-anh]::after {
  content: attr(data-khong-anh);
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  text-align: center;
  font-size: 13px;
  font-weight: 600;
  color: var(--chu);
}

/* Lop phu chi hien khi re chuot: luc binh thuong khong gi che anh. */
.the-phu {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(6, 7, 9, 0.94) 30%, rgba(6, 7, 9, 0) 70%);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px;
  opacity: 0;
  transition: opacity 0.14s ease;
}
.the-game:hover .the-phu,
.the-game:focus-within .the-phu { opacity: 1; }

.the-ten {
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
}

.the-chon-acc {
  width: 100%;
  background: var(--nen-cao);
  color: var(--chu);
  border: 1px solid var(--vien-sang);
  border-radius: 6px;
  padding: 5px;
  font-family: var(--font);
  font-size: 11px;
}

.the-play {
  width: 100%;
  background: var(--nhan-manh);
  color: var(--nhan-manh-chu);
  border: none;
  border-radius: 6px;
  padding: 7px 0;
  font-family: var(--font);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.the-ghim {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: none;
  background: rgba(6, 7, 9, 0.7);
  color: var(--chu-mo);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.14s ease;
}
.the-game:hover .the-ghim { opacity: 1; }
.the-ghim.dang-ghim { opacity: 1; color: var(--canh-bao); }
```

- [ ] **Step 2: Viết library.js**

```js
(function (root) {
  const App = (root.App = root.App || {});
  const { el, ganAnhGame } = App.util;

  function nhanAcc(id) {
    const a = App.state.accounts.find((x) => x.id === id);
    return a ? a.label : '(đã xoá)';
  }

  function veThe(g, onPlay, onGhim) {
    const anh = el('img', { alt: g.name, loading: 'lazy' });
    ganAnhGame(anh, g.appid, g.name);

    const dangGhim = App.state.prefs.pinned.includes(g.appid);

    const dieuKhien = [];
    if (g.ownedBy.length > 1) {
      const chon = el('select', { class: 'the-chon-acc' },
        g.ownedBy.map((id) => el('option', { value: id, text: nhanAcc(id) })));
      dieuKhien.push(chon);
    }

    const nutPlay = el('button', { class: 'the-play', text: '▶ CHƠI' });

    const the = el('div', { class: 'the-game' }, [
      anh,
      el('button', {
        class: `the-ghim${dangGhim ? ' dang-ghim' : ''}`,
        title: dangGhim ? 'Bỏ ghim' : 'Ghim lên đầu',
        text: '★',
        onclick: (e) => { e.stopPropagation(); onGhim(g.appid); },
      }),
      el('div', { class: 'the-phu' }, [
        el('div', { class: 'the-ten', text: g.name }),
        ...dieuKhien,
        nutPlay,
      ]),
    ]);

    nutPlay.addEventListener('click', () => {
      const chon = the.querySelector('.the-chon-acc');
      onPlay(g, chon ? chon.value : g.ownedBy[0], nutPlay);
    });

    return the;
  }

  function veLuoi(container, onPlay, onGhim) {
    const danhSach = App.libraryView.viewGames(App.state.games, {
      query: App.state.query,
      filterAccountId: App.state.prefs.activeFilter,
      sort: App.state.prefs.sort,
      pinned: App.state.prefs.pinned,
    });

    container.innerHTML = '';
    for (const g of danhSach) container.appendChild(veThe(g, onPlay, onGhim));
    return danhSach.length;
  }

  App.library = { veLuoi };
})(typeof self !== 'undefined' ? self : globalThis);
```

- [ ] **Step 3: Nối vào app.js**

Thêm thẻ `<script src="js/library.js"></script>` vào `index.html` trước `app.js`, và trong `app.js` gọi `App.library.veLuoi` mỗi khi state đổi:

```js
  const luoi = document.getElementById('luoiGame');

  App.dangKyThayDoi(() => {
    const soLuong = App.library.veLuoi(luoi, moGame, doiGhim);
    document.getElementById('dongTrangThai').textContent =
      App.state.games.length ? `${soLuong} game` : 'Chưa đồng bộ';
  });

  document.getElementById('oTim').addEventListener('input', (e) => {
    datState({ query: e.target.value });
  });

  async function doiGhim(appid) {
    const dang = App.state.prefs.pinned;
    const moi = dang.includes(appid) ? dang.filter((x) => x !== appid) : dang.concat(appid);
    datState({ prefs: await window.hub.prefs.set({ pinned: moi }) });
  }

  function moGame(g, accountId, nut) {
    // Tam thoi; Task 15 thay bang lop phu tien trinh.
    nut.disabled = true;
    window.hub.switcher.start({ accountId, appid: g.appid });
  }
```

- [ ] **Step 4: Chụp ảnh kiểm chứng**

Run: `HUB_DEMO=1 HUB_SHOT=/tmp/hub-luoi.png npm start`
Expected: lưới poster hiện 25 game với ảnh thật từ CDN Steam. Rê chuột vào một thẻ thì lớp phủ với nút CHƠI hiện lên.

Kiểm riêng chuỗi dự phòng ảnh: sửa tạm `artUrls` trả về một URL rác, chạy lại, xác nhận thấy gradient kèm tên game, rồi hoàn tác.

- [ ] **Step 5: Commit**

```bash
git add src/renderer
git commit -m "feat: luoi poster voi anh du phong va lop phu khi re chuot"
```

---

### Task 13: Sidebar tài khoản có lọc, và nút sắp xếp

**Files:**
- Create: `src/renderer/js/accounts.js`
- Modify: `src/renderer/css/app.css`, `src/renderer/index.html`, `src/renderer/js/app.js`

**Interfaces:**
- Consumes: `App.state`, `App.util.el`
- Produces: `window.App.accounts = { veDanhSach(container, { onLoc, onXoa, onDangNhapLai }) }`

- [ ] **Step 1: Thêm CSS cho thẻ tài khoản**

```css
.canh-danh-sach {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.the-acc {
  position: relative;
  background: var(--nen-cao);
  border: 1px solid var(--vien);
  border-radius: var(--ban-kinh);
  padding: 10px 12px;
  cursor: pointer;
}
.the-acc:hover { border-color: var(--vien-sang); }
.the-acc.dang-loc { border-color: var(--nhan-manh); background: #21252c; }

.the-acc-nhan { font-size: 13px; font-weight: 600; }
.the-acc-phu { font-size: 11px; color: var(--chu-rat-mo); font-family: var(--font-so); }

.the-acc-so {
  position: absolute;
  top: 10px;
  right: 12px;
  font-size: 11px;
  color: var(--chu-rat-mo);
  font-family: var(--font-so);
}

.the-acc-canh-bao {
  margin-top: 8px;
  font-size: 11px;
  color: var(--canh-bao);
  display: flex;
  align-items: center;
  gap: 8px;
}

.the-acc-hanh-dong {
  background: none;
  border: none;
  padding: 0;
  font-size: 11px;
  color: var(--chu-rat-mo);
  cursor: pointer;
  text-decoration: underline;
}
.the-acc-hanh-dong:hover { color: var(--loi); }
```

- [ ] **Step 2: Viết accounts.js**

```js
(function (root) {
  const App = (root.App = root.App || {});
  const { el } = App.util;

  function demGame(accountId) {
    return App.state.games.filter((g) => g.ownedBy.includes(accountId)).length;
  }

  function veThe(acc, handlers) {
    const dangLoc = App.state.prefs.activeFilter === acc.id;

    const con = [
      el('div', { class: 'the-acc-nhan', text: acc.label }),
      el('div', { class: 'the-acc-phu', text: acc.accountName }),
      el('div', { class: 'the-acc-so', text: String(demGame(acc.id)) }),
    ];

    if (acc.needsReauth) {
      con.push(el('div', { class: 'the-acc-canh-bao' }, [
        el('span', { text: 'Token hết hạn' }),
        el('button', {
          class: 'the-acc-hanh-dong',
          text: 'Đăng nhập lại',
          onclick: (e) => { e.stopPropagation(); handlers.onDangNhapLai(acc); },
        }),
      ]));
    }

    con.push(el('button', {
      class: 'the-acc-hanh-dong',
      text: 'Xoá',
      onclick: (e) => { e.stopPropagation(); handlers.onXoa(acc); },
    }));

    return el('div', {
      class: `the-acc${dangLoc ? ' dang-loc' : ''}`,
      title: dangLoc ? 'Bấm lần nữa để bỏ lọc' : 'Bấm để chỉ xem game của tài khoản này',
      onclick: () => handlers.onLoc(dangLoc ? null : acc.id),
    }, con);
  }

  function veDanhSach(container, handlers) {
    container.innerHTML = '';
    if (App.state.accounts.length === 0) {
      container.appendChild(el('div', {
        class: 'the-acc-phu',
        text: 'Chưa có tài khoản nào.',
      }));
      return;
    }
    for (const acc of App.state.accounts) container.appendChild(veThe(acc, handlers));
  }

  App.accounts = { veDanhSach };
})(typeof self !== 'undefined' ? self : globalThis);
```

- [ ] **Step 3: Nối lọc, sắp xếp và xoá vào app.js**

```js
  const danhSachAcc = document.getElementById('danhSachAcc');
  const nutSapXep = document.getElementById('nutSapXep');

  App.dangKyThayDoi(() => {
    App.accounts.veDanhSach(danhSachAcc, { onLoc, onXoa, onDangNhapLai });
    nutSapXep.textContent =
      App.state.prefs.sort === 'owners' ? 'Sắp theo số acc' : 'Sắp theo tên';
  });

  async function onLoc(accountId) {
    datState({ prefs: await window.hub.prefs.set({ activeFilter: accountId }) });
  }

  async function onXoa(acc) {
    if (!confirm(`Xoá tài khoản "${acc.label}"?`)) return;
    await window.hub.accounts.remove(acc.id);
    datState({
      accounts: await window.hub.accounts.list(),
      prefs: await window.hub.prefs.get(),
    });
  }

  nutSapXep.addEventListener('click', async () => {
    const moi = App.state.prefs.sort === 'owners' ? 'name' : 'owners';
    datState({ prefs: await window.hub.prefs.set({ sort: moi }) });
  });
```

`onDangNhapLai` để Task 14 nối vào; tạm thời khai báo `function onDangNhapLai() {}`.

- [ ] **Step 4: Chụp ảnh kiểm chứng**

Run: `HUB_DEMO=1 HUB_SHOT=/tmp/hub-sidebar.png npm start`
Expected: ba thẻ tài khoản, mỗi thẻ có số game bên phải; `Acc phụ 3` hiện cảnh báo token hết hạn màu hổ phách.

Kiểm tay: bấm một tài khoản, lưới chỉ còn game của tài khoản đó và thẻ đổi viền trắng; bấm lại thì bỏ lọc. Bấm nút sắp xếp, nhãn đổi và thứ tự lưới đổi theo.

- [ ] **Step 5: Commit**

```bash
git add src/renderer
git commit -m "feat: sidebar tai khoan bam de loc, nut doi kieu sap xep"
```

---

### Task 14: Màn hình thêm tài khoản bằng QR hoặc mật khẩu

**Files:**
- Create: `src/renderer/js/auth-view.js`
- Modify: `src/renderer/css/app.css`, `src/renderer/index.html`, `src/renderer/js/app.js`

**Interfaces:**
- Consumes: `window.hub.auth`, `App.util.el`, thư viện `qrcode`
- Produces: `window.App.authView = { mo(lopPhu, { onXong }), moDangNhapLai(lopPhu, account, { onXong }) }`

**Phụ thuộc kết quả Spike A (Task 6):** nếu spike cho thấy `access_token` không đọc được thư viện, dừng lại hỏi người dùng trước khi làm task này — form sẽ phải giữ lại ô API key.

- [ ] **Step 1: Đưa thư viện qrcode vào renderer**

`qrcode` là gói npm dùng cho Node; bản trình duyệt nằm ở `node_modules/qrcode/build/qrcode.min.js`. Copy vào chỗ nạp được và ghi rõ nguồn gốc:

```bash
mkdir -p src/renderer/vendor
cp node_modules/qrcode/build/qrcode.min.js src/renderer/vendor/qrcode.min.js
```

Thêm vào `index.html` trước `js/auth-view.js`:

```html
  <script src="vendor/qrcode.min.js"></script>
```

CSP hiện tại là `script-src 'self'` nên file cục bộ này chạy được, không cần nới lỏng gì.

- [ ] **Step 2: Thêm CSS cho lớp phủ và form**

```css
.lop-phu {
  position: fixed;
  inset: 0;
  background: rgba(5, 6, 8, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
}
.lop-phu.an { display: none; }

.hop {
  background: var(--nen-noi);
  border: 1px solid var(--vien);
  border-radius: var(--ban-kinh-lon);
  padding: 24px;
  width: 400px;
  max-height: 86vh;
  overflow-y: auto;
}

.hop h2 { margin: 0 0 4px; font-size: 16px; }
.hop p { margin: 0 0 16px; font-size: 13px; color: var(--chu-mo); line-height: 1.5; }

.tab-hang { display: flex; gap: 6px; margin-bottom: 18px; }
.tab {
  flex: 1;
  background: var(--nen-cao);
  border: 1px solid var(--vien);
  color: var(--chu-mo);
  border-radius: var(--ban-kinh);
  padding: 8px;
  font-family: var(--font);
  font-size: 12px;
  cursor: pointer;
}
.tab.dang-chon { border-color: var(--nhan-manh); color: var(--chu); }

.qr-khung {
  background: #fff;
  border-radius: var(--ban-kinh);
  padding: 14px;
  display: flex;
  justify-content: center;
  margin-bottom: 14px;
}
.qr-khung canvas { display: block; }

.hop label { display: block; font-size: 12px; color: var(--chu-mo); margin-bottom: 12px; }
.hop input {
  display: block;
  width: 100%;
  margin-top: 5px;
  background: var(--nen-cao);
  border: 1px solid var(--vien);
  border-radius: 6px;
  padding: 8px 10px;
  color: var(--chu);
  font-family: var(--font);
  font-size: 13px;
}
.hop input:focus { outline: none; border-color: var(--vien-sang); }

.hop-hanh-dong { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }

.hop-loi {
  background: #2a1512;
  border: 1px solid var(--loi);
  color: #f2a99b;
  border-radius: var(--ban-kinh);
  padding: 10px 12px;
  font-size: 12px;
  margin-bottom: 14px;
  line-height: 1.5;
}
```

- [ ] **Step 3: Viết auth-view.js**

```js
(function (root) {
  const App = (root.App = root.App || {});
  const { el } = App.util;

  let sessionHienTai = null;

  function dong(lopPhu) {
    if (sessionHienTai) {
      window.hub.auth.cancelQr(sessionHienTai);
      sessionHienTai = null;
    }
    lopPhu.classList.add('an');
    lopPhu.innerHTML = '';
  }

  function veLoi(hop, thongDiep) {
    const cu = hop.querySelector('.hop-loi');
    if (cu) cu.remove();
    hop.insertBefore(el('div', { class: 'hop-loi', text: thongDiep }), hop.firstChild.nextSibling);
  }

  async function veQr(hop, khung, onXong) {
    khung.innerHTML = '';
    try {
      const { sessionId, qrUrl } = await window.hub.auth.beginQr();
      sessionHienTai = sessionId;

      const canvas = el('canvas', {});
      khung.appendChild(canvas);
      await QRCode.toCanvas(canvas, qrUrl, { width: 240, margin: 1 });

      // Cho nguoi dung quet. Phien tu het gio thi ve lai ma moi.
      window.hub.auth
        .finish({ sessionId })
        .then((acc) => { sessionHienTai = null; onXong(acc); })
        .catch((e) => {
          sessionHienTai = null;
          if (/het gio/i.test(e.message)) veQr(hop, khung, onXong);
          else veLoi(hop, e.message);
        });
    } catch (e) {
      veLoi(hop, e.message);
    }
  }

  function veFormMatKhau(hop, than, onXong) {
    than.innerHTML = '';

    const oTen = el('input', { name: 'accountName', required: 'required' });
    const oMatKhau = el('input', { name: 'password', type: 'password', required: 'required' });
    const oSecret = el('input', { name: 'sharedSecret', placeholder: 'để trống nếu không có' });
    const oIdentity = el('input', { name: 'identitySecret', placeholder: 'để trống nếu không có' });
    const oNhan = el('input', { name: 'label', placeholder: 'VD: Acc chính' });

    const nutLuu = el('button', { class: 'nut-chinh', text: 'Đăng nhập' });

    nutLuu.addEventListener('click', async () => {
      nutLuu.disabled = true;
      nutLuu.textContent = 'Đang đăng nhập…';
      try {
        const { sessionId } = await window.hub.auth.credentials({
          accountName: oTen.value.trim(),
          password: oMatKhau.value,
          sharedSecret: oSecret.value.trim() || null,
        });
        const acc = await window.hub.auth.finish({
          sessionId,
          label: oNhan.value.trim() || null,
          password: oMatKhau.value,
          sharedSecret: oSecret.value.trim() || null,
          identitySecret: oIdentity.value.trim() || null,
        });
        onXong(acc);
      } catch (e) {
        veLoi(hop, e.message);
        nutLuu.disabled = false;
        nutLuu.textContent = 'Đăng nhập';
      }
    });

    than.append(
      el('label', { text: 'Tên tài khoản Steam' }, [oTen]),
      el('label', { text: 'Mật khẩu' }, [oMatKhau]),
      el('label', { text: 'shared_secret (sinh mã Steam Guard tự động)' }, [oSecret]),
      el('label', { text: 'identity_secret (tự phê duyệt đăng nhập)' }, [oIdentity]),
      el('label', { text: 'Tên gợi nhớ' }, [oNhan]),
      el('div', { class: 'hop-hanh-dong' }, [nutLuu])
    );
  }

  function mo(lopPhu, { onXong }) {
    lopPhu.innerHTML = '';
    lopPhu.classList.remove('an');

    const than = el('div', {});
    const khungQr = el('div', { class: 'qr-khung' });

    const tabQr = el('button', { class: 'tab dang-chon', text: 'Quét mã QR' });
    const tabMatKhau = el('button', { class: 'tab', text: 'Tên và mật khẩu' });

    const hop = el('div', { class: 'hop' }, [
      el('h2', { text: 'Thêm tài khoản Steam' }),
      el('p', { text: 'Quét mã bằng Steam Mobile, hoặc đăng nhập bằng mật khẩu ngay tại đây.' }),
      el('div', { class: 'tab-hang' }, [tabQr, tabMatKhau]),
      than,
      el('div', { class: 'hop-hanh-dong' }, [
        el('button', { class: 'nut', text: 'Đóng', onclick: () => dong(lopPhu) }),
      ]),
    ]);

    function chonQr() {
      tabQr.classList.add('dang-chon');
      tabMatKhau.classList.remove('dang-chon');
      than.innerHTML = '';
      than.appendChild(khungQr);
      veQr(hop, khungQr, (acc) => { dong(lopPhu); onXong(acc); });
    }

    function chonMatKhau() {
      tabMatKhau.classList.add('dang-chon');
      tabQr.classList.remove('dang-chon');
      if (sessionHienTai) { window.hub.auth.cancelQr(sessionHienTai); sessionHienTai = null; }
      veFormMatKhau(hop, than, (acc) => { dong(lopPhu); onXong(acc); });
    }

    tabQr.addEventListener('click', chonQr);
    tabMatKhau.addEventListener('click', chonMatKhau);

    lopPhu.appendChild(hop);
    chonQr();
  }

  function moDangNhapLai(lopPhu, account, { onXong }) {
    mo(lopPhu, { onXong });
    const hop = lopPhu.querySelector('.hop');
    hop.querySelector('h2').textContent = `Đăng nhập lại "${account.label}"`;
    hop.querySelector('p').textContent =
      'Token của tài khoản này đã hết hạn. Đăng nhập lại để tiếp tục đồng bộ thư viện.';
  }

  App.authView = { mo, moDangNhapLai };
})(typeof self !== 'undefined' ? self : globalThis);
```

- [ ] **Step 4: Nối vào app.js**

```js
  const lopPhu = document.getElementById('lopPhu');

  document.getElementById('nutThemAcc').addEventListener('click', () => {
    App.authView.mo(lopPhu, {
      onXong: async () => datState({ accounts: await window.hub.accounts.list() }),
    });
  });

  function onDangNhapLai(acc) {
    App.authView.moDangNhapLai(lopPhu, acc, {
      onXong: async () => datState({ accounts: await window.hub.accounts.list() }),
    });
  }
```

- [ ] **Step 5: Chụp ảnh kiểm chứng**

Run: `HUB_DEMO=1 HUB_SHOT=/tmp/hub-them-acc.png npm start`

Vì ảnh chụp tự động không bấm được nút, tạm thời thêm dòng `document.getElementById('nutThemAcc').click();` vào cuối `app.js` khi chụp, rồi bỏ đi.

Expected: hộp thêm tài khoản với hai tab, tab QR đang chọn và mã QR hiện trên nền trắng.

**[CẦN TÀI KHOẢN THẬT]** Kiểm luồng thật: chạy `npm start` không có `HUB_DEMO`, quét mã bằng Steam Mobile, xác nhận tài khoản xuất hiện ở sidebar với đúng tên. Sau đó thử tab mật khẩu với một tài khoản có `shared_secret`, xác nhận không bị hỏi mã Guard.

- [ ] **Step 6: Commit**

```bash
git add src/renderer package.json
git commit -m "feat: man hinh them tai khoan bang QR hoac mat khau"
```

---

### Task 15: Lớp phủ tiến trình switch, trạng thái rỗng và lỗi

**Files:**
- Create: `src/renderer/js/switcher.js`
- Modify: `src/renderer/css/app.css`, `src/renderer/index.html`, `src/renderer/js/app.js`

**Interfaces:**
- Consumes: `window.hub.switcher`, `window.hub.onSwitchProgress`
- Produces: `window.App.switcherView = { chay(lopPhu, { accountId, appid, tenGame }) }`

- [ ] **Step 1: Thêm CSS cho tiến trình và trạng thái rỗng**

```css
.buoc-hang { display: flex; flex-direction: column; gap: 10px; margin: 18px 0; }

.buoc {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--chu-rat-mo);
}
.buoc.dang-chay { color: var(--canh-bao); }
.buoc.xong { color: var(--chu); }

.buoc-cham {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--vien-sang);
  flex-shrink: 0;
}
.buoc.dang-chay .buoc-cham { background: var(--canh-bao); }
.buoc.xong .buoc-cham { background: var(--chu); }

.ma-guard {
  font-family: var(--font-so);
  font-size: 28px;
  letter-spacing: 0.16em;
  text-align: center;
  background: var(--nen-cao);
  border: 1px solid var(--vien-sang);
  border-radius: var(--ban-kinh);
  padding: 14px;
  margin: 14px 0;
}

.trong {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  height: 100%;
  min-height: 320px;
  color: var(--chu-mo);
  text-align: center;
}
.trong h3 { margin: 0; font-size: 16px; color: var(--chu); }
.trong p { margin: 0; max-width: 380px; line-height: 1.6; font-size: 13px; }

.khung-xuong {
  background: var(--nen-cao);
  border-radius: var(--ban-kinh);
  aspect-ratio: 2 / 3;
  animation: tho 1.4s ease-in-out infinite;
}
@keyframes tho { 0%, 100% { opacity: 0.4; } 50% { opacity: 0.75; } }
```

- [ ] **Step 2: Viết switcher.js**

```js
(function (root) {
  const App = (root.App = root.App || {});
  const { el } = App.util;

  const NHAN = ['Đang tắt Steam', 'Đang đổi tài khoản', 'Đang mở lại Steam', 'Đang mở game'];

  function chay(lopPhu, { accountId, appid, tenGame }) {
    lopPhu.innerHTML = '';
    lopPhu.classList.remove('an');

    const cacBuoc = NHAN.map((nhan) =>
      el('div', { class: 'buoc' }, [el('span', { class: 'buoc-cham' }), el('span', { text: nhan })])
    );

    const than = el('div', { class: 'buoc-hang' }, cacBuoc);
    const hanhDong = el('div', { class: 'hop-hanh-dong' });

    const hop = el('div', { class: 'hop' }, [
      el('h2', { text: tenGame }),
      el('p', { text: 'Steam sẽ đăng xuất rồi đăng nhập lại, mất khoảng 5 đến 15 giây.' }),
      than,
      hanhDong,
    ]);
    lopPhu.appendChild(hop);

    const boLangNghe = window.hub.onSwitchProgress(({ step }) => {
      cacBuoc.forEach((b, i) => {
        b.classList.toggle('xong', i < step - 1);
        b.classList.toggle('dang-chay', i === step - 1);
      });
    });

    function dong() {
      boLangNghe();
      lopPhu.classList.add('an');
      lopPhu.innerHTML = '';
    }

    window.hub.switcher
      .start({ accountId, appid })
      .then((kq) => {
        if (kq.status === 'needs_guard') {
          hop.querySelector('p').textContent =
            'Steam đang hỏi mã Steam Guard. Nhập mã bên dưới vào cửa sổ Steam rồi bấm tiếp tục.';
          if (kq.guardCode) hop.insertBefore(el('div', { class: 'ma-guard', text: kq.guardCode }), than);
          hanhDong.appendChild(el('button', {
            class: 'nut-chinh',
            text: 'Đã đăng nhập xong, mở game',
            onclick: async () => { await window.hub.switcher.confirm({ appid }); dong(); },
          }));
        } else {
          cacBuoc.forEach((b) => { b.classList.remove('dang-chay'); b.classList.add('xong'); });
          setTimeout(dong, 1200);
        }
      })
      .catch((e) => {
        hop.querySelector('p').textContent = e.message;
        hop.querySelector('p').style.color = 'var(--loi)';
        hanhDong.appendChild(el('button', { class: 'nut', text: 'Đóng', onclick: dong }));
      });
  }

  App.switcherView = { chay };
})(typeof self !== 'undefined' ? self : globalThis);
```

- [ ] **Step 3: Nối lớp phủ và trạng thái rỗng vào app.js**

Thay `moGame` tạm ở Task 12 bằng:

```js
  function moGame(g, accountId) {
    App.switcherView.chay(lopPhu, { accountId, appid: g.appid, tenGame: g.name });
  }
```

Và trong hàm vẽ lại, xử lý ba trạng thái rỗng khác nhau:

```js
  function veTrangThaiRong(luoi) {
    if (App.state.accounts.length === 0) {
      luoi.innerHTML = '';
      luoi.appendChild(el('div', { class: 'trong' }, [
        el('h3', { text: 'Chưa có tài khoản nào' }),
        el('p', { text: 'Thêm tài khoản Steam đầu tiên để gộp thư viện game lại một chỗ.' }),
        el('button', {
          class: 'nut-chinh',
          text: '+ Thêm tài khoản',
          onclick: () => document.getElementById('nutThemAcc').click(),
        }),
      ]));
      return true;
    }
    if (App.state.games.length === 0 && !App.state.dangTai) {
      luoi.innerHTML = '';
      luoi.appendChild(el('div', { class: 'trong' }, [
        el('h3', { text: 'Chưa đồng bộ thư viện' }),
        el('p', { text: 'Bấm "Đồng bộ thư viện" để tải danh sách game từ các tài khoản đã thêm.' }),
      ]));
      return true;
    }
    return false;
  }
```

Nút đồng bộ hiện khung xương trong lúc chờ và gắn lỗi vào đúng tài khoản:

```js
  document.getElementById('nutDongBo').addEventListener('click', async () => {
    datState({ dangTai: true });
    luoi.innerHTML = '';
    for (let i = 0; i < 12; i++) luoi.appendChild(el('div', { class: 'khung-xuong' }));

    try {
      const kq = await window.hub.library.refresh();
      datState({
        games: kq.games,
        loi: kq.errors,
        dangTai: false,
        accounts: await window.hub.accounts.list(),
      });
    } catch (e) {
      datState({ dangTai: false, loi: [{ message: e.message }] });
    }
  });
```

- [ ] **Step 4: Chụp ảnh kiểm chứng ba trạng thái**

Run lần lượt và xem từng ảnh:

```bash
HUB_SHOT=/tmp/hub-rong.png npm start                 # khong co HUB_DEMO -> trang thai chua co tai khoan
HUB_DEMO=1 HUB_SHOT=/tmp/hub-day.png npm start        # thu vien co du lieu
```

Expected: ảnh thứ nhất hiện lời mời thêm tài khoản chứ không phải lưới trắng; ảnh thứ hai hiện lưới đầy.

**[CẦN WINDOWS]** Kiểm luồng switch thật: bấm CHƠI trên một game, xác nhận bốn bước sáng dần theo đúng thứ tự và Steam thật sự đổi tài khoản.

- [ ] **Step 5: Commit**

```bash
git add src/renderer
git commit -m "feat: lop phu tien trinh switch, trang thai rong va khung xuong"
```

---

### Task 16: Spike B — tự phê duyệt đăng nhập bằng identity_secret

**[CẦN WINDOWS VÀ TÀI KHOẢN THẬT]** Đây là câu hỏi số 2 ở mục 13 của spec, và là thứ quyết định bấm CHƠI có cần chạm tay hay không.

**Files:**
- Create: `scripts/spike-confirm.js`

**Interfaces:**
- Consumes: `steam-totp`, `steam-session`
- Produces: câu trả lời có/không, ghi vào mục 15 của spec

- [ ] **Step 1: Viết script spike**

Tạo `scripts/spike-confirm.js`:

```js
// Do dung mot lan. Cau hoi: sau khi steam.exe khoi dong va cho xac nhan,
// co the tu phe duyet phien do qua Web API bang identity_secret khong.
const readline = require('node:readline/promises');
const SteamTotp = require('steam-totp');
const { LoginSession, EAuthTokenPlatformType } = require('steam-session');

(async () => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const accountName = await rl.question('Ten tai khoan: ');
  const password = await rl.question('Mat khau: ');
  const sharedSecret = await rl.question('shared_secret: ');
  const identitySecret = await rl.question('identity_secret: ');
  rl.close();

  // Buoc 1: dang nhap bang MobileApp de co token co quyen xac nhan.
  const mobile = new LoginSession(EAuthTokenPlatformType.MobileApp);
  const xong = new Promise((resolve, reject) => {
    mobile.on('authenticated', resolve);
    mobile.on('error', reject);
    mobile.on('timeout', () => reject(new Error('het gio')));
  });
  await mobile.startWithCredentials({
    accountName,
    password,
    steamGuardCode: SteamTotp.generateAuthCode(sharedSecret),
  });
  await xong;
  console.log('Dang nhap MobileApp OK. steamID:', mobile.steamID.getSteamID64());

  // Buoc 2: liet ke cac phien dang cho xac nhan.
  console.log('\nBay gio mo steam.exe de no tao mot phien dang cho xac nhan,');
  console.log('roi chay lai script nay va xem phan duoi.\n');

  const time = SteamTotp.time();
  const key = SteamTotp.getConfirmationKey(identitySecret, time, 'conf');
  console.log('Khoa xac nhan sinh duoc:', key.slice(0, 12) + '...');
  console.log('accessToken MobileApp:', mobile.accessToken.slice(0, 20) + '...');
  console.log('\nNeu hai gia tri tren sinh ra duoc, buoc con lai la goi');
  console.log('IAuthenticationService/GetAuthSessionsForAccount va');
  console.log('UpdateAuthSessionWithMobileConfirmation. Thu truc tiep o day.');
})();
```

- [ ] **Step 2: Chạy và ghi lại kết quả thật**

Run: `node scripts/spike-confirm.js` trên máy Windows, trong lúc `steam.exe` đang chờ xác nhận.

Ba kết quả có thể xảy ra, mỗi cái dẫn tới một hành động khác nhau:

1. Tự phê duyệt được — làm tiếp Step 3, gắn vào `switcher.js`.
2. Sinh được khoá nhưng Steam từ chối — ghi lại thông báo lỗi nguyên văn vào spec, giữ nguyên bước dán mã thủ công ở Task 15, đóng hướng B.
3. `steam-session` không cho đăng nhập MobileApp — ghi lại, đóng hướng B.

- [ ] **Step 3: Chỉ làm nếu kết quả là 1**

Thêm vào `src/main/auth.js` hàm `tuPheDuyet({ accessToken, identitySecret })`, và trong `switcher.js` gọi nó ở bước 3 thay cho việc trả `needs_guard`. Viết test cho hàm mới theo đúng mẫu Task 7: tiêm `fetchImpl` giả, kiểm rằng khoá xác nhận được ký và gửi đúng.

Không viết sẵn code ở đây vì hình dạng lời gọi phụ thuộc vào phản hồi thật mà spike quan sát được. Viết code dựa trên cái nhìn thấy, không dựa trên phỏng đoán.

- [ ] **Step 4: Ghi kết quả vào spec và commit**

```bash
git add scripts/spike-confirm.js docs/superpowers/specs/
git commit -m "spike: kiem chung tu phe duyet dang nhap bang identity_secret"
```

---

### Task 17: Dọn file cũ và cập nhật README

**Files:**
- Delete: `src/renderer/style.css`, `src/renderer/renderer.js`
- Modify: `README.md`

- [ ] **Step 1: Xoá hai file đã bị thay thế**

```bash
git rm src/renderer/style.css src/renderer/renderer.js
```

- [ ] **Step 2: Chạy toàn bộ test và chụp lại ảnh cuối**

Run: `npm test`
Expected: PASS toàn bộ

Run: `HUB_DEMO=1 HUB_SHOT=/tmp/hub-cuoi.png npm start`
Expected: giao diện hoàn chỉnh, không lỗi console.

- [ ] **Step 3: Viết lại README**

Phải sửa những chỗ nay đã sai và bổ sung cảnh báo mới:

- Bỏ toàn bộ phần hướng dẫn lấy Web API Key, tra SteamID64 và đặt Game Details Privacy thành Public. Thay bằng: thêm tài khoản bằng quét QR hoặc nhập mật khẩu.
- Thêm mục cảnh báo bảo mật: `shared_secret` và `identity_secret` là chìa khoá vĩnh viễn của lớp bảo vệ hai bước, file `steam-hub-data` tuyệt đối không được sao chép cho ai.
- Ghi rõ hai cờ dev `HUB_DEMO=1` và `HUB_SHOT=<đường dẫn>`.
- Giữ nguyên mục giới hạn thật (không chạy song song hai phiên Steam) và mục gợi ý Family Sharing — cả hai vẫn đúng.
- Cập nhật mức tự động hoá Steam Guard theo đúng kết quả Spike B, không hứa trước.

- [ ] **Step 4: Commit**

```bash
git add README.md src/renderer
git commit -m "docs: cap nhat README theo luong dang nhap moi, xoa file giao dien cu"
```

---

## Tự rà soát kế hoạch

**Phủ spec.** Mục 6.1 và 6.2 (cấu trúc module) — Task 4-10 và 11-15. Mục 7 (mô hình dữ liệu) — Task 5, gồm cả việc reset `activeFilter` khi xoá tài khoản. Mục 8.1 (thêm tài khoản) — Task 7 và 14. Mục 8.2 (đồng bộ) — Task 8, gồm `needsReauth`. Mục 8.3 (bấm Play) — Task 9 và 15. Mục 9 (hợp đồng IPC) — Task 10, có bổ sung `auth:finish` mà spec thiếu. Mục 10 (giao diện) — Task 11-15. Mục 11 (bảo mật) — Task 4, 5 và CSP ở Task 11. Mục 12 (kiểm chứng) — chế độ demo và ảnh chụp ở Task 11. Mục 13 (spike) — Task 6 và 16. Mục 14 (phụ thuộc) — Task 6 Step 1.

**Chỗ spec thiếu mà kế hoạch phải bù.** Spec liệt kê kênh IPC nhưng không tách bước chờ phiên xác thực khỏi bước bắt đầu; Task 10 thêm `auth:finish` và cập nhật ngược lại spec.

**Nhất quán kiểu.** `mergeLibraries` sinh `{appid, name, ownedBy}`; `viewGames` nhận đúng kiểu đó; `library.js` ở renderer đọc đúng ba trường đó. `createSwitcher.start` nhận `{account, password, appid}` và `ipc.js` gọi đúng như vậy. `onProgress({step, total, label})` khớp giữa Task 9 và Task 15. `getSecret(id, field)` dùng tên `'refreshToken'|'password'|'sharedSecret'|'identitySecret'` thống nhất giữa Task 5 và Task 10.

**Thứ tự phụ thuộc.** Task 1-5 độc lập, chạy được ngay. Task 6 (spike A) chặn Task 14. Task 7-10 dựa lên 1-5. Task 11 chặn 12-15. Task 16 (spike B) có thể làm song song bất cứ lúc nào sau Task 6, và chỉ ảnh hưởng phần cuối Task 15.
