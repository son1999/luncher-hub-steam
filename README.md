# Steam Multi-Account Hub

App desktop (Electron) gộp thư viện game của nhiều tài khoản Steam làm một. Bấm Chơi thì app tự chuyển sang tài khoản sở hữu game đó rồi mở game.

## Chạy thử

```bash
npm install
npm start
```

> Phần **chơi game chỉ chạy trên Windows** — app thao tác trực tiếp registry `HKCU\Software\Valve\Steam` và tiến trình `steam.exe`. Trên macOS và Linux, giao diện vẫn mở và xem được thư viện, nhưng bấm Chơi sẽ báo lỗi rõ ràng thay vì im lặng không làm gì.

## Thêm tài khoản

Có hai đường, chọn cái nào cũng được:

**Quét mã QR.** App hiện mã, bạn mở Steam Mobile quét là xong. Cần app mobile đang đăng nhập chính tài khoản đó.

**Tên tài khoản và mật khẩu.** Nhập ngay trong app. Nếu điền thêm `shared_secret`, app tự sinh mã Steam Guard và bạn không phải chạm vào điện thoại.

Cả hai đường đều tự lấy SteamID64 và tên tài khoản từ phiên đăng nhập, nên **không cần Web API Key, không cần tra SteamID64, và không cần đặt Game Details Privacy thành Public** như các bản trước. Thư viện để riêng tư vẫn đọc được, vì app dùng token của chính chủ tài khoản.

## Cảnh báo bảo mật

`shared_secret` và `identity_secret` là chìa khoá **vĩnh viễn** của lớp bảo vệ hai bước. Ai có chúng cùng mật khẩu là vào được tài khoản, và khác với token, chúng không tự hết hạn.

App mã hoá mọi bí mật bằng `safeStorage` (DPAPI trên Windows) trước khi ghi xuống đĩa, và không bí mật nào rời khỏi tiến trình chính — giao diện chỉ nhận mã đã sinh, không bao giờ nhận seed. Dù vậy:

- **Không sao chép file `steam-hub-data` cho bất kỳ ai.**
- Không đồng bộ nó lên cloud, không đưa vào git.
- Nếu nghi ngờ máy bị xâm nhập, gỡ và gắn lại Mobile Authenticator để đổi seed.

Đây là công cụ cá nhân dùng cho tài khoản của chính bạn.

## Cách hoạt động khi bấm Chơi

Bốn bước, app hiện tiến trình từng bước:

1. Tắt `steam.exe`.
2. Ghi registry `AutoLoginUser` = tên tài khoản sở hữu game.
3. Mở lại `steam.exe` (kèm `-login user pass` nếu cần).
4. Gọi `steam://run/<appid>` để mở game.

Steam Guard chỉ hỏi mã khi đăng nhập trên **máy chưa được uỷ quyền**. Sau lần đầu thành công của mỗi tài khoản trên máy đó, các lần chuyển sau thường vào thẳng.

## Giới hạn thật cần biết

- **Không thể chạy song song hai phiên Steam khác nhau** trên cùng một máy. Mỗi lần bấm Chơi về bản chất là đăng xuất rồi đăng nhập lại, mất khoảng 5 đến 15 giây.
- Token đăng nhập có hạn khoảng 200 ngày. Hết hạn thì thẻ tài khoản hiện nút đăng nhập lại.
- Đường dẫn Steam mặc định là `C:\Program Files (x86)\Steam\steam.exe`. Cài chỗ khác thì sửa `steamExePath` trong `main.js`.
- `steam-session` và `steam-totp` dựng lại giao thức Steam từ quan sát chứ không phải SDK chính thức của Valve, nên có thể hỏng khi Valve đổi giao thức. Phiên bản được ghim chặt vì lý do đó.

## Giao diện

Giao diện theo hệ thống thiết kế **Nova Hub v1.0** (`DESIGN.md`): nền tối Void, đúng hai
màu nhấn Pulse Violet và Circuit Cyan, ba font Unbounded / Inter / IBM Plex Mono, và
nguyên tắc "ánh sáng = trạng thái".

Ba font được **đóng gói sẵn trong app** (`src/renderer/fonts/`, chỉ subset latin,
latin-ext và vietnamese, tổng khoảng 800 KB) nên app hiển thị đúng chữ tiếng Việt kể cả
khi không có mạng.

**Pulse Edge** — viền gradient cyan → violet nhấp nháy 2 giây một nhịp — chỉ dùng cho đúng
một trạng thái: tài khoản đang đăng nhập trong Steam client. Không tái sử dụng cho hover
hay bất kỳ trạng thái nào khác, nếu không nó mất ý nghĩa mã hoá thông tin.

## Cờ dành cho phát triển

```bash
HUB_DEMO=1 npm start                          # nap du lieu gia, khong ghi vao store that
HUB_SHOT=/tmp/anh.png npm start               # chup cua so roi thoat
HUB_SHOT_CLICK="#nutThemAcc" ...              # bam mot nut truoc khi chup
HUB_SHOT_HOVER=".the-game" ...                # di chuot that toi phan tu (de chup :hover)
HUB_SHOT_EVAL="..." ...                       # chay JS truoc khi chup (vd. cuon trang)
HUB_SHOT_DELAY=7000 ...                       # doi bao lau truoc khi chup, mac dinh 4500ms
```

## Kiểm thử

```bash
npm test
```

Kiểm thử phủ phần logic thuần tuý: gộp thư viện, lọc, sắp xếp, ghim, mã hoá bí mật, kho tài khoản, lớp bọc `steam-session`, đọc thư viện, chuyển tài khoản và hợp đồng IPC. Phần cần tài khoản Steam thật hoặc máy Windows thì kiểm bằng tay.

## Đề xuất thay thế nhẹ nhàng hơn

Nếu nhiều tài khoản thực ra là để **chia sẻ game cho nhau chơi**, Steam có tính năng chính thức **Family Sharing** — có thể giải quyết bài toán gốc mà không cần chuyển tài khoản liên tục.
