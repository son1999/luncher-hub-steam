# Nova Hub — Design System

### Hệ thống thiết kế cho ứng dụng Game Hub (Desktop)

> **Bối cảnh:** Nova Hub là launcher/thư viện game desktop — nơi người chơi quản lý thư viện, theo dõi bạn bè đang online, tải game mới và xem game nào đang chạy "live" ngay lúc này. Điểm khác biệt của hệ thống này là khái niệm **trạng thái sống (liveness)** — mọi thứ trong UI đều có thể ở trạng thái "đang hoạt động", và thiết kế phải làm rõ điều đó bằng thị giác, không chỉ bằng chữ.

---

## 1. Triết lý thiết kế

| Nguyên tắc                         | Ý nghĩa                                                                                                                                       |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tối màu, không tối chết**        | Nền tối để game art (thumbnail, trailer, cover) là thứ sáng nhất trên màn hình — UI lùi lại làm khung, không cạnh tranh màu sắc với nội dung. |
| **Ánh sáng = trạng thái**          | Glow, ring, pulse không phải trang trí — mỗi hiệu ứng sáng đều mã hoá một trạng thái thật (đang chơi, đang tải, bạn bè online).               |
| **Dữ liệu là dữ liệu**             | Số liệu (giờ chơi, %, dung lượng, phiên bản) luôn dùng font mono, tách biệt rõ với văn bản thường.                                            |
| **Một điểm nhấn, còn lại im lặng** | Hệ màu có đúng 2 accent màu (Pulse Violet, Circuit Cyan) — không thêm màu thứ ba trừ trạng thái lỗi/cảnh báo.                                 |

---

## 2. Design Tokens

### 2.1 Màu sắc (Color)

**Nền & bề mặt**

| Token                     | Hex             | Dùng cho                      |
| ------------------------- | --------------- | ----------------------------- |
| `color/bg/void`           | `#0B0D12`       | Nền gốc toàn app              |
| `color/bg/surface`        | `#171A21`       | Card, sidebar, panel          |
| `color/bg/surface-raised` | `#20242E`       | Modal, dropdown, popover      |
| `color/bg/overlay`        | `#0B0D12` @ 72% | Lớp phủ khi mở modal/lightbox |

**Accent**

| Token                       | Hex       | Dùng cho                                      |
| --------------------------- | --------- | --------------------------------------------- |
| `color/accent/pulse-violet` | `#7C5CFF` | Hành động chính, tab active, focus ring       |
| `color/accent/circuit-cyan` | `#35E6C6` | Trạng thái "đang chơi / live", thành tích mới |
| `color/accent/ember-red`    | `#FF4F64` | Lỗi, gỡ cài đặt, cảnh báo dung lượng          |
| `color/accent/amber`        | `#FFB454` | Cảnh báo nhẹ (update available, cache đầy)    |

**Chữ & viền**

| Token                   | Hex       | Dùng cho              |
| ----------------------- | --------- | --------------------- |
| `color/text/high`       | `#EDEFF4` | Tiêu đề, tên game     |
| `color/text/muted`      | `#8B93A7` | Mô tả phụ, metadata   |
| `color/text/faint`      | `#565D70` | Placeholder, disabled |
| `color/border/hairline` | `#2A2F3A` | Viền card, divider    |

> **Không dùng** đen tuyền `#000000` hay trắng tuyền `#FFFFFF` ở bất kỳ đâu — luôn qua các token trên để giữ đúng "nhiệt độ" xanh-tím của hệ màu.

### 2.2 Typography

| Vai trò         | Font            | Trọng lượng     | Dùng cho                                                                            |
| --------------- | --------------- | --------------- | ----------------------------------------------------------------------------------- |
| **Display**     | `Unbounded`     | 700 / 800       | Tiêu đề section lớn, tên game trên hero banner — dùng tiết chế, không dùng cho body |
| **UI / Body**   | `Inter`         | 400 / 500 / 600 | Toàn bộ giao diện, mô tả, nút bấm                                                   |
| **Mono / Data** | `IBM Plex Mono` | 500             | Giờ chơi, %, dung lượng, version, achievement ID                                    |

**Type scale**

| Token             | Size / Line-height | Font          | Dùng cho                             |
| ----------------- | ------------------ | ------------- | ------------------------------------ |
| `type/display-xl` | 40px / 44px        | Unbounded 800 | Tên game trên Store hero             |
| `type/display-md` | 28px / 34px        | Unbounded 700 | Tiêu đề section ("Thư viện của bạn") |
| `type/heading`    | 18px / 24px        | Inter 600     | Tên card, tiêu đề modal              |
| `type/body`       | 14px / 20px        | Inter 400     | Nội dung chính                       |
| `type/caption`    | 12px / 16px        | Inter 500     | Nhãn phụ, tag                        |
| `type/data`       | 13px / 18px        | Plex Mono 500 | Số liệu, đếm giờ, % tải              |

### 2.3 Spacing (base 4px)

`4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96`

### 2.4 Bo góc (Radius)

| Token         | Giá trị | Dùng cho                  |
| ------------- | ------- | ------------------------- |
| `radius/sm`   | 6px     | Chip, badge               |
| `radius/md`   | 10px    | Button, input             |
| `radius/lg`   | 16px    | Game tile, card           |
| `radius/pill` | 999px   | Status badge, avatar ring |

### 2.5 Elevation — "Glow Shadow"

Thay vì đổ bóng đen truyền thống, Nova Hub dùng **bóng nhuốm màu accent** — cường độ tăng theo mức độ "sống" của phần tử.

| Token             | Giá trị                            | Dùng cho                     |
| ----------------- | ---------------------------------- | ---------------------------- |
| `elevation/1`     | `0 2px 8px rgba(0,0,0,0.35)`       | Card ở trạng thái tĩnh       |
| `elevation/hover` | `0 4px 16px rgba(124,92,255,0.25)` | Hover trên card/button       |
| `elevation/live`  | `0 0 24px rgba(53,230,198,0.35)`   | Game đang chạy, badge "Live" |
| `elevation/modal` | `0 12px 40px rgba(0,0,0,0.5)`      | Modal, popover               |

### 2.6 Motion

| Token          | Thời lượng / Easing               | Dùng cho                     |
| -------------- | --------------------------------- | ---------------------------- |
| `motion/micro` | 150ms ease-out                    | Hover, focus                 |
| `motion/panel` | 250ms cubic-bezier(0.2,0.8,0.2,1) | Mở/đóng sidebar, tab switch  |
| `motion/press` | 400ms spring (tension 300)        | Nhấn nút "Play" — nảy nhẹ    |
| `motion/pulse` | 2000ms ease-in-out loop           | Nhịp glow của game đang live |

---

## 3. Signature Element — "Pulse Edge"

Đây là chi tiết nhận diện riêng của Nova Hub: một **viền gradient 2px phát sáng, chạy vòng quanh game tile** khi game đó đang được chạy thật (không phải hover, không phải trang trí). Viền chuyển từ Circuit Cyan → Pulse Violet, nhịp độ chậm 2 giây/chu kỳ, mô phỏng nhịp tim — người dùng liếc qua thư viện là biết ngay game nào đang "sống".

```
┌ ⚡ ───────────────── ⚡ ┐
│                         │
│      [Game Cover]       │   ← Pulse Edge: 2px gradient
│                         │      cyan → violet, 2s loop
└ ⚡ ───────────────── ⚡ ┘
     ▸ Đang chơi · 01:42:07
```

Quy tắc: **chỉ dùng cho 1 trạng thái duy nhất** (đang chạy). Không tái sử dụng hiệu ứng này cho hover, cho tải xong, hay cho bất kỳ trạng thái nào khác — nếu không nó sẽ mất ý nghĩa mã hoá thông tin.

---

## 4. Components

### 4.1 Button

| Variant   | Nền                                | Chữ          | Dùng khi                              |
| --------- | ---------------------------------- | ------------ | ------------------------------------- |
| Primary   | `pulse-violet`                     | `#0B0D12`    | Hành động chính: Play, Install, Buy   |
| Secondary | `surface-raised` + viền hairline   | `text/high`  | Hành động phụ: Settings, Uninstall    |
| Ghost     | trong suốt                         | `text/muted` | Hành động ít quan trọng: Cancel, Skip |
| Danger    | `ember-red` (viền, nền trong suốt) | `ember-red`  | Xoá, gỡ cài đặt                       |

**States:** Default → Hover (`elevation/hover` + sáng nền 6%) → Active (scale 0.97, `motion/press`) → Disabled (opacity 40%, không tương tác) → Loading (spinner mono thay label, giữ nguyên kích thước).

### 4.2 Game Tile (Card)

- Bo góc `radius/lg`, ảnh cover phủ full, gradient tối dần từ dưới lên để chữ luôn đọc được trên mọi ảnh.
- Hover: nâng nhẹ (`translateY(-4px)`) + `elevation/hover`, hiện nút Play đè lên giữa ảnh.
- Đang chạy: kích hoạt **Pulse Edge**, đồng thời hiện dòng thời gian chơi bằng `type/data`.
- Đang tải: progress bar mỏng 3px ở cạnh dưới, màu `amber`, kèm % bằng `type/data`.

### 4.3 Status Badge (Presence)

| Trạng thái | Màu chấm                             | Nhãn                     |
| ---------- | ------------------------------------ | ------------------------ |
| Online     | `circuit-cyan` (tĩnh)                | "Trực tuyến"             |
| Đang chơi  | `circuit-cyan` (nhịp `motion/pulse`) | "Đang chơi — [Tên game]" |
| Away       | `amber`                              | "Vắng mặt"               |
| Offline    | `text/faint`                         | "Ngoại tuyến"            |

Đặt như một vòng ring quanh avatar (`radius/pill`, dày 2px), không phải chấm rời rạc — giữ nhất quán với ngôn ngữ "viền phát sáng = trạng thái sống".

### 4.4 Tag / Genre Chip

Nền `surface-raised`, chữ `caption`, bo `radius/sm`. Không tô màu theo thể loại (tránh loạn màu) — chỉ dùng 1 màu trung tính, để 2 accent chính giữ được sức nặng.

### 4.5 Toast / Notification

Trượt vào từ góc dưới-phải, nền `surface-raised`, viền trái 3px màu theo loại: cyan (thành công/tải xong), amber (cảnh báo), ember (lỗi). Tự đóng sau 5s trừ loại lỗi.

### 4.6 Modal

Nền `surface-raised`, `elevation/modal`, overlay phủ `bg/overlay`. Dùng cho: chi tiết game, xác nhận mua, xác nhận gỡ cài đặt. Luôn có nút đóng góc trên-phải và phím tắt `Esc`.

---

## 5. Patterns (Bố cục màn hình)

### 5.1 Khung tổng thể

```
┌──────┬─────────────────────────────────────┐
│      │  🔍 Tìm kiếm            👤 Avatar    │ ← Top bar, 56px
│ Nav  ├─────────────────────────────────────┤
│ Rail │                                     │
│ 72px │        Nội dung chính               │
│      │   (Library / Store / Friends)       │
│      │                                     │
└──────┴─────────────────────────────────────┘
```

- **Nav Rail** (trái, cố định): icon-only, 72px, active tab có thanh chỉ báo `pulse-violet` 3px bên trái.
- **Top bar**: search full-width khi focus, avatar có presence ring.

### 5.2 Library Grid

Lưới card responsive (min 220px/card), sắp theo: **Đang chơi** → **Chơi gần đây** → **Tất cả** (A-Z). Game đang live luôn ghim lên đầu bất kể sắp xếp.

### 5.3 Now Playing Mini-bar

Khi có game đang chạy, một thanh mỏng cố định ở đáy màn hình (không che nội dung) hiện: cover nhỏ + tên game + thời gian chơi (`type/data`) + nút "Kết thúc phiên". Nền dùng `elevation/live` để tự thân nó cũng "sống".

### 5.4 Download Manager

Danh sách hàng dọc, mỗi hàng: tên game, progress bar `amber`, tốc độ tải bằng `type/data` (vd. `42.3 MB/s`), nút tạm dừng dạng ghost.

---

## 6. Accessibility

- Tỉ lệ tương phản chữ/nền tối thiểu 4.5:1 — `text/muted` trên `bg/surface` đã kiểm tra đạt AA.
- Focus ring luôn hiện rõ: viền 2px `pulse-violet`, không bao giờ tắt outline mặc định mà không thay thế.
- Pulse Edge và các hiệu ứng nhịp (`motion/pulse`) phải tôn trọng `prefers-reduced-motion` — khi bật, chuyển thành viền tĩnh màu cyan, không nhịp.
- Không truyền tải trạng thái chỉ bằng màu sắc — mỗi badge/trạng thái đều có nhãn chữ đi kèm.

---

## 7. Do's & Don'ts

| ✅ Nên                                               | ❌ Tránh                                                   |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| Dùng Pulse Edge chỉ cho game đang chạy thật          | Dùng hiệu ứng phát sáng cho hover hoặc trang trí thuần tuý |
| Dùng font mono cho mọi con số                        | Trộn số liệu vào font Inter khiến khó quét nhanh           |
| Giữ đúng 2 accent màu (violet/cyan) + 2 màu cảnh báo | Thêm màu thứ ba cho "cho đẹp"                              |
| Để ảnh game là điểm sáng nhất khung hình             | Đặt nền card sáng hơn ảnh cover, làm loãng thị giác        |

---

_Tài liệu này là bản nền (v1.0) — mở rộng thêm khi có component mới (vd. leaderboard, cloud-save indicator) theo đúng nguyên tắc "ánh sáng = trạng thái" ở trên._
