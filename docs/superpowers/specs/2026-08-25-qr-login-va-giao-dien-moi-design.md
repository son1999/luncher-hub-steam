# Thiết kế: Đăng nhập bằng token Steam + giao diện mới

Ngày: 2026-08-25
Trạng thái: chờ duyệt

## 1. Bối cảnh

App hiện tại là một MVP chạy được nhưng chưa từng được dùng thật (store rỗng: 0 tài
khoản, 0 game cache). Hai vấn đề lớn:

**Nạp tài khoản quá cực.** Mỗi tài khoản đòi bốn thao tác thủ công: lấy Web API Key ở
`/dev/apikey`, tra SteamID64, đặt Game Details Privacy thành Public, và nhập mật khẩu.
Nhân với 10 tài khoản. Riêng yêu cầu Public là nguyên nhân âm thầm khiến đồng bộ trả về
rỗng mà không báo lý do.

**Giao diện chưa thành hình.** Ảnh game đang lấy từ `img_icon_url` (32x32) kéo giãn lên ô
cao 90px nên vỡ nhoè. Sidebar chỉ để xem và xoá, không bấm được. Bấm Play xong là sáu
giây im lặng không phản hồi. Lỗi đồng bộ bị dồn vào một dòng chữ nhỏ dễ bỏ sót.

## 2. Mục tiêu

1. Bỏ hoàn toàn API key, SteamID64 và yêu cầu profile public khỏi luồng nạp tài khoản.
2. Đọc được thư viện của cả tài khoản để private.
3. Tự sinh mã Steam Guard ở mặt web, không phải mở điện thoại. Ở mặt client desktop,
   xem mục 4.2 — mức tự động hoá phụ thuộc kết quả spike.
4. Làm lại ngôn ngữ thị giác theo hướng poster art làm chủ đạo.
5. Lọc theo tài khoản, sắp xếp, ghim game.
6. Hiển thị tiến trình switch theo từng bước thật.
7. Trạng thái rỗng, đang tải và lỗi được xử lý tử tế.

## 3. Ngoài phạm vi

- Chạy song song hai phiên Steam. Không khả thi về mặt kỹ thuật, không bàn.
- Hoán đổi trực tiếp `loginusers.vdf` / `ssfn` (hướng C đã bị loại): định dạng nội bộ
  không tài liệu, hỏng thì làm sai lệch dữ liệu đăng nhập của mọi tài khoản trên máy.
- Hỗ trợ macOS/Linux cho luồng chơi game. App vẫn chỉ chơi được trên Windows.
- Di trú dữ liệu cũ. Store rỗng nên không cần lớp tương thích ngược.

## 4. Ràng buộc quan trọng

### 4.1 Hai mặt xác thực tách rời

Đây là điều chi phối toàn bộ thiết kế và rất dễ hiểu nhầm.

| | Mặt web | Mặt client desktop |
|---|---|---|
| Dùng để | Đọc thư viện game | Thật sự chơi được game |
| Cơ chế | `refresh_token` / `access_token` | Registry `AutoLoginUser` + `steam.exe` |
| QR, TOTP có giúp không | Có | Không trực tiếp |

Token lấy từ QR **không** nạp được vào `steam.exe`. Đăng nhập thành công ở mặt web không
làm client desktop đăng nhập theo. Mọi kỳ vọng ngược lại đều sai.

### 4.2 Steam Guard ở mặt client

`steam.exe` chỉ nhận `-login <user> <pass>`; không có tham số nào truyền mã Guard vào.
Nên TOTP tự động **chỉ chắc chắn** giải quyết được mặt web.

Điểm nhẹ nhõm: Steam Guard chỉ hỏi mã khi đăng nhập trên máy chưa được uỷ quyền. Sau lần
đầu thành công trên máy đó, các lần switch sau bằng `AutoLoginUser` thường vào thẳng.

### 4.3 Không kiểm chứng được trên máy phát triển

Máy đang dùng là macOS. Toàn bộ luồng registry và `steam.exe` không chạy được ở đây, và
mọi thứ liên quan tới token cần tài khoản Steam thật. Hệ quả: phần giao diện kiểm chứng
được bằng dữ liệu giả, phần xác thực và switch **chỉ kiểm chứng được trên máy Windows của
người dùng, với tài khoản thật**. Kế hoạch thực thi phải tính đến việc này.

## 5. Rủi ro

| Rủi ro | Mức | Cách xử lý |
|---|---|---|
| `identity_secret` tự phê duyệt phiên (hướng B) không còn hoạt động | Cao | Spike ngay đầu dự án, trước khi xây gì phụ thuộc vào nó |
| `access_token` không dùng được cho `GetOwnedGames` | Trung bình | Spike cùng lúc; nếu hỏng thì giữ lại đường API key làm dự phòng |
| `steam-session` hỏng khi Valve đổi giao thức | Trung bình | Ghim phiên bản, khoanh mọi lời gọi vào một module duy nhất để dễ thay |
| Lộ `shared_secret` / `identity_secret` | Cao | Mã hoá bằng `safeStorage`, không bao giờ gửi sang renderer, cảnh báo rõ trong README |
| `refresh_token` hết hạn (khoảng 200 ngày) | Thấp | Phát hiện khi đồng bộ, đánh dấu tài khoản cần đăng nhập lại |

## 6. Kiến trúc

### 6.1 Module ở tiến trình chính

Hiện `main.js` đang gánh mọi thứ trong một file. Tách theo trách nhiệm:

    main.js                 khởi tạo app, cửa sổ, nối các IPC handler
    src/main/store.js       đọc/ghi store, mã hoá và giải mã bí mật
    src/main/auth.js        bọc steam-session: QR, credentials, TOTP, làm mới token
    src/main/library.js     gọi Steam Web API, gộp thư viện nhiều tài khoản
    src/main/switcher.js    kill steam.exe, ghi registry, mở client, phát tiến trình
    src/main/ipc.js         khai báo toàn bộ kênh IPC ở một chỗ

Mọi lời gọi `steam-session` nằm gọn trong `auth.js`. Khi thư viện này hỏng vì Valve đổi
giao thức, chỉ một file cần sửa.

### 6.2 Module ở renderer

Electron nạp trang qua `file://`, mà Chromium chặn ES module trên giao thức này. Nên các
file dùng thẻ `<script>` thường theo thứ tự, chia sẻ qua một namespace `window.App`, không
dùng `import`.

    src/renderer/index.html
    src/renderer/css/tokens.css      biến màu, thang chữ, khoảng cách
    src/renderer/css/app.css         bố cục và thành phần
    src/renderer/js/util.js          escapeHtml, tạo phần tử, tiện ích ảnh
    src/renderer/js/state.js         trạng thái ứng dụng, lọc và sắp xếp
    src/renderer/js/accounts.js      sidebar tài khoản
    src/renderer/js/library.js       grid poster
    src/renderer/js/auth-view.js     màn hình thêm tài khoản (QR và credentials)
    src/renderer/js/switcher.js      lớp phủ tiến trình switch
    src/renderer/js/app.js           khởi tạo, nối các phần

## 7. Mô hình dữ liệu

Store `steam-hub-data`:

    accounts: [
      {
        id:              string,
        label:           string,
        accountName:     string,      // từ Steam trả về, không phải người dùng gõ
        steamId64:       string,      // từ token, không phải người dùng gõ
        avatarUrl:       string|null,
        encRefreshToken: string,      // safeStorage
        encAccessToken:  string,      // safeStorage, giu luon token nhan duoc luc dang nhap
        encPassword:     string|null, // safeStorage, cho mặt client desktop
        encSharedSecret: string|null, // safeStorage, sinh mã TOTP
        encIdentitySecret: string|null, // safeStorage, chỉ khi bật hướng B
        tokenExpiresAt:  number,
        needsReauth:     boolean,
        addedAt:         number
      }
    ]
    libraryCache: [ { appid, name, ownedBy: [accountId] } ]
    prefs: { pinned: [appid], sort: 'name'|'owners', activeFilter: accountId|null }

Khi một tài khoản bị xoá, `activeFilter` trỏ tới nó phải được đặt lại về `null`, nếu không
thư viện sẽ lọc theo một tài khoản không còn tồn tại và hiện ra rỗng không rõ lý do.

Các trường `enc*` không bao giờ rời tiến trình chính. IPC `accounts:list` trả về bản đã
lược bỏ, giống cách `main.js` hiện tại đang làm với `encryptedPassword`.

Lưu ý về ảnh: không lưu URL ảnh vào cache. Ảnh dựng từ `appid` theo quy tắc cố định nên
lưu lại chỉ tổ phình dữ liệu.

## 8. Luồng

### 8.1 Thêm tài khoản

Người dùng chọn một trong hai đường:

**Quét QR.** App gọi `steam-session` mở phiên QR, nhận `qrChallengeUrl`, vẽ thành mã bằng
`qrcode`. Mã có thời hạn ngắn nên màn hình tự làm mới khi hết hạn thay vì để người dùng
quét một mã đã chết. Quét xong bằng Steam Mobile là phiên tự xác thực.

**Username và mật khẩu.** Nhập tài khoản, mật khẩu, và nếu có `shared_secret` thì dán vào.
App tự sinh mã Guard bằng TOTP và tự điền, không cần chạm điện thoại. Đường này còn có
lợi thế: app cầm sẵn mật khẩu nên dùng luôn được cho mặt client desktop.

Xác thực xong, app nhận `refresh_token`, `accountName` và `steamID` từ chính phiên đó —
không cần người dùng gõ SteamID64 nữa. Mặc định `label` lấy theo `accountName`, sửa được.

### 8.2 Đồng bộ thư viện

Với mỗi tài khoản: dùng `access_token` đã lưu nếu còn hạn, chỉ đổi từ `refresh_token` khi
đã quá hạn. Bước đổi token là chỗ dễ hỏng nhất trong cả luồng — Steam có thể vô hiệu hoá
refresh token dù nó chưa hết hạn — nên tránh gọi khi không cần. Gọi

    GET https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/
        ?access_token=<token>&steamid=<id>
        &include_appinfo=true&include_played_free_games=true

Vì token thuộc chính chủ tài khoản, thư viện private vẫn đọc được. Gộp theo `appid`, mỗi
game giữ danh sách `ownedBy`.

Tài khoản nào có `refresh_token` hết hạn thì đánh dấu `needsReauth` và hiện nút đăng nhập
lại ngay trên thẻ tài khoản đó, thay vì chỉ nhét thêm một dòng vào chuỗi lỗi.

### 8.3 Bấm Play

Bốn bước, mỗi bước phát một sự kiện `switch:progress` từ tiến trình chính qua
`webContents.send`, renderer hiển thị trên lớp phủ toàn màn hình:

1. Đang tắt Steam — `taskkill /IM steam.exe /F /T`
2. Đang đổi tài khoản — ghi `AutoLoginUser` vào registry
3. Đang mở lại Steam — `steam.exe -login <user> <pass>`
4. Đang mở game — `steam://run/<appid>`

Nếu client hỏi mã Guard, bước 3 dừng lại và lớp phủ hiển thị mã TOTP vừa sinh, kèm nút
chép. Người dùng dán vào cửa sổ Steam rồi bấm tiếp tục.

Nếu spike hướng B thành công, bước này thay bằng tự phê duyệt qua `identity_secret` và
người dùng không phải làm gì.

## 9. Hợp đồng IPC

    accounts:list                 -> [account đã lược bí mật]
    accounts:remove(id)           -> true
    accounts:update(id, {label})  -> true
    auth:qr:begin                 -> { sessionId, qrUrl, expiresAt }
    auth:qr:cancel(sessionId)     -> true
    auth:credentials(payload)     -> { status: 'ok'|'needs_guard'|'error', ... }
    auth:guard:submit(sessionId, code) -> { status }
    auth:finish(payload)          -> account (cho phien xac thuc xong roi luu)
    auth:reauth(accountId)        -> như trên, gắn vào tài khoản có sẵn
    library:refresh               -> { games, errors, accountStates }
    library:cached                -> games
    prefs:get / prefs:set         -> prefs
    switch:start({accountId, appid}) -> { status }
    switch:confirm({appid})       -> true

    (main -> renderer)
    auth:qr:updated   khi mã QR được làm mới
    auth:status       khi phiên đăng nhập đổi trạng thái
    switch:progress   { step, total, label }

## 10. Giao diện

**Nguyên tắc màu.** UI gần như đơn sắc để poster art là nguồn màu duy nhất. Nền than
trung tính, không mượn xanh Steam để tránh nhại. Màu chỉ xuất hiện khi mang nghĩa: hổ
phách khi đang chuyển tài khoản, đỏ khi lỗi. Nút Play là khối trắng đặc nổi trên poster.

**Chữ.** Bỏ `@import` Google Fonts hiện tại — nó cần internet và chặn render lần đầu.
Dùng font stack hệ thống, thứ đúng cho một app desktop.

**Ảnh.** `library_600x900.jpg` trên CDN Steam theo `appid`. Nhiều game cũ và indie không
có ảnh này nên cần chuỗi dự phòng: poster dọc, rồi `header.jpg`, rồi ô chữ đặt
tên game trên nền gradient sinh từ `appid`. Mất mạng thì thư viện vẫn hiện đủ tên và bấm
Play được, chỉ mất ảnh.

**Bố cục.** Hai cột. Sidebar thành công cụ lọc thật: bấm một tài khoản để lọc, bấm lại để
bỏ, kèm số game và trạng thái token. Thanh trên gộp ô tìm kiếm, nút sắp xếp (theo tên hoặc
số tài khoản sở hữu) và nút đồng bộ. Grid poster dọc; lớp phủ chứa nút Play và ô chọn tài
khoản chỉ hiện khi rê chuột, lúc bình thường không có gì che ảnh. Game đã ghim nổi lên đầu
với dấu ghim ở góc.

**Trạng thái rỗng và lỗi.** Chưa có tài khoản thì màn hình chính mời thêm tài khoản chứ
không phải một grid trắng. Đang đồng bộ thì hiện khung xương. Lỗi gắn vào đúng thẻ tài
khoản gây lỗi, kèm cách sửa cụ thể.

## 11. Bảo mật

`shared_secret` và `identity_secret` là chìa khoá vĩnh viễn của lớp bảo vệ hai bước — ai
có chúng cùng mật khẩu là vào được tài khoản, và chúng không hết hạn như token. Người dùng
đã cân nhắc và chọn đánh đổi này để có tự động hoá.

Ràng buộc bắt buộc:

- Mọi bí mật mã hoá bằng `safeStorage` (DPAPI trên Windows), không bao giờ ghi plain text.
- Không bí mật nào rời tiến trình chính. Renderer chỉ nhận mã TOTP đã sinh, không nhận seed.
- README phải cảnh báo rõ: file `steam-hub-data` không được sao chép đi đâu.
- `contextIsolation: true`, `nodeIntegration: false` giữ nguyên như hiện tại.
- Thêm CSP vào `index.html`, cho phép ảnh từ CDN Steam và chặn script từ xa.

## 12. Cách kiểm chứng

Vì luồng thật chỉ chạy trên Windows với tài khoản thật, chia làm hai lớp:

**Kiểm chứng được ở máy phát triển.** Thêm cờ dev `HUB_DEMO=1` nạp vài chục game mẫu vào
bộ nhớ, không ghi vào store thật. Dùng để chụp màn hình từng trạng thái giao diện: thư
viện có dữ liệu, trạng thái rỗng, đang tải, lỗi đồng bộ, lớp phủ switch, màn hình QR. Cờ
này không ảnh hưởng gì khi chạy bình thường. Logic thuần tuý — gộp thư viện, lọc, sắp xếp,
ghim, chuỗi dự phòng ảnh — viết được kiểm thử tự động không cần Steam. Project hiện chưa
có test runner nào, nên kế hoạch thực thi phải thêm một bước dựng nó (`node:test` có sẵn
trong Node 24, không cần thêm phụ thuộc).

**Chỉ kiểm chứng được trên máy Windows của người dùng.** Đăng nhập QR, đăng nhập bằng
credentials, TOTP, làm mới token, và toàn bộ luồng switch. Kế hoạch thực thi phải đặt các
mốc để người dùng tự chạy thử và báo lại kết quả.

## 13. Spike cần làm trước

Hai câu hỏi phải trả lời bằng thử nghiệm thật trước khi xây phần phụ thuộc vào chúng:

1. `access_token` từ `steam-session` có gọi được `GetOwnedGames` không, và với
   `EAuthTokenPlatformType` nào? Nếu không, giữ đường API key làm dự phòng.
2. Tự phê duyệt phiên đăng nhập client bằng `identity_secret` (hướng B) có còn hoạt động
   với bản Steam client hiện tại không? Nếu không, giữ bước dán mã TOTP thủ công.

Cả hai cần tài khoản thật và máy Windows.

## 14. Phụ thuộc mới

    steam-session  ^1.9.4   đăng nhập QR và credentials, quản lý token
    steam-totp     ^2.1.2   sinh mã Guard và khoá xác nhận
    qrcode         ^1.5.4   vẽ mã QR

Ghim phiên bản chặt vì cả ba đều dựng lại giao thức từ quan sát chứ không phải SDK chính
thức của Valve.

## 15. Kết quả spike

### Spike A — access_token đọc được thư viện: ĐÚNG

Chạy ngày 2026-08-25 với tài khoản thật qua `scripts/thu-qr.js`:

- Đăng nhập QR với `EAuthTokenPlatformType.WebBrowser` thành công.
- `access_token` có `aud: ['web']`, hạn **24 giờ**.
- `refresh_token` có `aud: ['web', 'renew', 'derive']`, hạn khoảng 7 tháng.
- `GetOwnedGames` bằng `access_token`: HTTP 200, `x-eresult=1 (OK)`, **32 game**.

Kết luận: không cần Web API Key, không cần Game Details Privacy = Public.

### Phát hiện kèm theo: refresh token bị thu hồi khi đăng nhập lại

Refresh token của lần đăng nhập trước đó vẫn còn hạn tới 2027 và đúng audience,
nhưng mọi đường đổi sang access token đều trả `x-eresult=15 (AccessDenied)` — cả
endpoint chính thức `GenerateAccessTokenForApp` lẫn `steam-session.refreshAccessToken()`.
Nguyên nhân nhiều khả năng là Steam thu hồi phiên cũ khi có phiên web mới.

Hệ quả cho thiết kế:

1. Phải **giữ `access_token` nhận được lúc đăng nhập** thay vì vứt đi rồi xin lại —
   bước xin lại là chỗ dễ hỏng nhất trong cả luồng.
2. Đăng nhập lại tài khoản đó ở nơi khác sẽ làm token trong app chết. App phải xử lý
   tử tế: đánh dấu `needsReauth` và mời đăng nhập lại, đúng như mục 8.2 mô tả.

### Còn chưa biết

`refreshAccessToken()` có hoạt động với một refresh token **chưa bị thu hồi** hay không.
Điều này quyết định sau 24 giờ app tự gia hạn được, hay bắt người dùng quét lại mã QR.
Chỉ biết được khi access token đầu tiên hết hạn.

### Spike B — tự phê duyệt bằng identity_secret: CHƯA CHẠY

Cần máy Windows.
