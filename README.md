# Steam Multi-Account Hub (MVP)

App desktop (Electron) gộp thư viện game của nhiều tài khoản Steam làm một, bấm Play sẽ tự động switch sang tài khoản sở hữu game đó rồi mở game.

## Chạy thử

```bash
npm install
npm start
```

> Yêu cầu chạy trên **Windows** — app thao tác trực tiếp registry `HKCU\Software\Valve\Steam` và tiến trình `steam.exe`, chưa hỗ trợ macOS/Linux.

## Chuẩn bị dữ liệu cho mỗi tài khoản

Với mỗi trong 10 account, bạn cần:

1. **SteamID64** — đăng nhập account đó trên trình duyệt, vào steamcommunity.com, xem link profile hoặc dùng steamid.io để tra ra dãy số 17 chữ số.
2. **Web API Key** — đăng nhập account đó, vào `https://steamcommunity.com/dev/apikey`, đăng ký 1 key (miễn phí, domain điền `localhost` là được).
3. **Game Details Privacy = Public** — vào Steam client → Profile → Edit Profile → Privacy Settings → "Game details" phải để **Public**, nếu không Web API sẽ không trả về danh sách game dù bạn có key đúng.
4. Nếu account **chưa từng tick "Remember Password"** trong Steam client trên máy này, bạn cần nhập password khi thêm account trong app (được mã hoá bằng Electron `safeStorage`, dùng Windows DPAPI, không lưu plain text).

## Cách hoạt động khi bấm Play

1. App tắt `steam.exe` đang chạy.
2. Set registry `AutoLoginUser` = username của account sở hữu game.
3. Mở lại `steam.exe` (kèm `-login user pass` nếu chưa Remember Password).
4. Nếu account có bật Steam Guard → app dừng lại, bạn nhập mã trong cửa sổ Steam, xong bấm "Đã đăng nhập xong" trong app.
5. App gọi `steam://run/<appid>` để mở game.

## Giới hạn thật cần biết

- **Không thể chạy song song 2 Steam session khác nhau** trên cùng máy — mỗi lần Play về bản chất là đăng xuất/đăng nhập lại Steam, mất khoảng 5–15 giây.
- **Steam Guard không thể tự động 100%** nếu không dùng shared-secret của Mobile Authenticator (kỹ thuật TOTP) — điều này khả thi nhưng rủi ro bảo mật cao hơn nên MVP này chưa làm, để bạn tự cân nhắc.
- Đường dẫn Steam mặc định trong code là `C:\Program Files (x86)\Steam\steam.exe` — nếu bạn cài chỗ khác, sửa hàm `findSteamExe()` trong `main.js`.
- Đây là công cụ cá nhân dùng cho tài khoản của chính bạn; việc tự động hoá đăng nhập không vi phạm gì nếu chỉ dùng nội bộ, nhưng đừng chia sẻ file dữ liệu (`steam-hub-data`) chứa mật khẩu đã mã hoá cho người khác vì nó được mã hoá theo máy/user Windows hiện tại.

## Đề xuất thay thế nhẹ nhàng hơn

Nếu 10 account thực ra là để **chia sẻ game cho nhau chơi**, Steam có tính năng chính thức **Family Sharing** (tối đa 5 máy được uỷ quyền chơi thư viện của 1 account) — có thể giải quyết bài toán gốc mà không cần switch liên tục.
