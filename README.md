# ProAni

ProAni là website cá nhân cho hai tài khoản, gồm tranh, nhật ký, album và bản ghi giọng nói. Giao diện dùng HTML, CSS và JavaScript. API dùng PHP và MariaDB. Docker Compose chạy các dịch vụ trên Home Server, còn dữ liệu riêng tư nằm ngoài Git.

## v1.0.3

- Cửa đăng nhập có ổ khóa trái tim, xích vàng neo vào hai bên tường và vòng ma pháp ProAni. Sau khi xác thực, chìa bay vào, xoay thẳng theo trục lỗ khóa, cắm hết rồi mới vặn. Cạnh kim loại vẫn thấy khi chìa nhìn nghiêng.
- Hai cánh cửa che đuốc khi mở. Cảnh phía sau cửa xoáy vào tâm hồng trên nền trời sao. Chế độ giảm chuyển động chuyển trang ngay sau khi xác thực.
- Đăng nhập Gateway bằng mã Google Authenticator sáu số của từng người. Sau khi qua cổng, ứng dụng vẫn kiểm tra ngày gặp, PIN và quyền truy cập nội dung chia sẻ.

[Chi tiết v1.0.3](docs/releases/v1.0.3.md) · [Ghi chú v1.0.2](docs/releases/v1.0.2.md)

## Kiến trúc

```mermaid
flowchart TD
    B[Trình duyệt] --> C[Cloudflare Worker chuyển hướng]
    C --> T[Tailscale Funnel qua HTTPS]
    T --> G[Gateway xác thực TOTP]
    G --> W[Apache và PHP API]
    W --> D[(MariaDB nội bộ)]
    W --> M[Kho media mã hóa]
```

Worker chuyển trình duyệt đến Home Server. Cổng Gateway trên máy chủ bind vào loopback để Funnel chuyển tiếp. Apache và MariaDB giao tiếp trong mạng Docker, còn kho ảnh và voice được lưu ngoài webroot và mã hóa phía máy chủ. Home Server là nơi duy nhất nhận ghi dữ liệu.

## Chạy trên Home Server

Cần Windows, Git, PowerShell, Docker Desktop có Docker Compose hỗ trợ `!reset` và Tailscale nếu dùng HTTPS từ bên ngoài. Node.js dùng cho công cụ quản trị mã Authenticator chạy trên Windows. Các lệnh bên dưới dành cho runtime Home đã thiết lập. Khi chuyển từ XAMPP, chuẩn bị runtime và kiểm tra bản sao lưu trước. [Hướng dẫn chuẩn bị Home](docs/home-secure-edge.md) · [Sao lưu và phục hồi](docs/backup-and-release.md)

Mở Docker Desktop, dừng Apache XAMPP nếu đang chạy, rồi mở PowerShell tại repository:

```powershell
Set-Location C:\xampp\htdocs\ProAni
```

| Việc | Lệnh PowerShell |
|---|---|
| Khởi động Home | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Start` |
| Khởi động Home và Funnel | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Start -Public` |
| Xem trạng thái | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Status` |
| Dừng Home | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Stop` |
| Sao lưu thủ công | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Backup` |
| Xác minh bản sao lưu gần nhất | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\verify-latest.ps1` |

Khi chạy `Start -Public`, giữ cửa sổ đó mở. Nhấn **Ctrl+C** trong cửa sổ Funnel trước khi dừng Home hoặc sao lưu. Sao lưu thủ công khiến website tạm thời ngoại tuyến. Giữ nguyên volume MariaDB khi cập nhật Docker.

### Google Authenticator

Nếu cần đổi khóa cho một tài khoản, dừng Funnel và Home trước. Chạy lệnh sau với `hoa` hoặc `huong`, rồi nhập khóa mới vào Google Authenticator của đúng tài khoản.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action TotpReset -Account hoa
```

Google Authenticator dùng mã theo thời gian, sáu chữ số, chu kỳ 30 giây. Giữ khóa thiết lập, PIN và dữ liệu cá nhân ngoài repository. Hai tài khoản tự thực hiện thao tác đồng ý chia sẻ trên trang Quyền riêng tư. [Vận hành quyền riêng tư](docs/privacy-operations.md)

## Kiểm thử

Chạy tại thư mục gốc bằng Node.js. Nếu đã cài PHP có Sodium và Fileinfo, có thể chạy thêm bài kiểm thử media.

```powershell
node .\deploy\passkey-production\policy-test.mjs
node .\deploy\passkey-production\totp-test.mjs
php .\tests\media-unit.php
```

Trên Home Server, thử đăng nhập qua link HTTPS bằng từng tài khoản và tải thử một ảnh cùng một đoạn voice. Khi khách chưa có phiên Gateway, yêu cầu trang được chuyển về cửa đăng nhập và yêu cầu API bị từ chối. Khi phục hồi dữ liệu, dùng runtime riêng để kiểm tra trước khi chuyển sang nguồn ghi mới.

## Tài liệu

- [Vận hành Home Server](docs/home-operations.md)
- [Sao lưu và phát hành](docs/backup-and-release.md)
- [Quản lý vòng đời media](docs/media-lifecycle.md)
- [Nguồn tài nguyên hiệu ứng](docs/ANIMATION-SOURCES.txt) và [đối chiếu quyền tài nguyên](docs/asset-rights.csv)
