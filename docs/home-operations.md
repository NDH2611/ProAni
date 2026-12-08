# Cài đặt và vận hành Home Server

## Yêu cầu

- Windows, Git, PowerShell, Docker Desktop và Docker Compose hỗ trợ `!reset`.
- Node.js cho công cụ quản trị TOTP. PHP CLI tại `C:\xampp\php\php.exe` dùng để chuẩn bị runtime từ backup và chạy các bài kiểm thử PHP của dự án.
- Tailscale trên máy Home nếu truy cập qua HTTPS từ bên ngoài. Cloudflare Worker là tùy chọn để có một link chuyển hướng.
- Home xuất bản Gateway tại `127.0.0.1:18081`. Apache và MariaDB dùng mạng Docker nội bộ. Để Docker là nguồn ghi duy nhất sau khi chuyển dữ liệu, dừng Apache XAMPP trước khi chạy Home.

## Thiết lập lần đầu

Quy trình Home hiện tại khôi phục từ **một backup ProAni đã xác minh**. Nếu chuyển từ XAMPP, dừng Apache và các tác vụ ghi dữ liệu, giữ MariaDB nguồn chạy để tạo backup. Xem [sao lưu và phục hồi](backup-and-release.md). Với một runtime Home đã hoạt động, dùng phần vận hành bên dưới.

1. Mở Docker Desktop. Tại `C:\xampp\htdocs\ProAni`, chạy bước chuẩn bị với đường dẫn tới snapshot của bạn.

   ```powershell
   $snapshot = 'C:\duong-dan\toi\snapshot-da-xac-minh'
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\home-control.ps1 -Action Prepare -Backup $snapshot
   ```

   Kiểm tra lệnh kết thúc thành công và có `C:\xampp\proani-private\home-runtime\prepared.txt` trước khi tiếp tục. `Prepare` yêu cầu runtime đích mới. Nó giữ dữ liệu nguồn và tạo cấu hình Home trong thư mục riêng.

2. Khi Gateway đang dừng, sinh khóa TOTP cho runtime mới. Thay hostname minh họa bằng hostname HTTPS thật mà Tailscale cấp cho Home Server.

   ```powershell
   $origin = 'https://may-home.ten-tailnet.ts.net'
   $totpDir = 'C:\xampp\proani-private\home-runtime\config\passkeys'
   node .\deploy\passkey-production\admin.mjs Init $totpDir $origin
   ```

   `Init` chỉ tạo state khi chưa có `state.json`. Lưu khóa thiết lập riêng của từng tài khoản và nhập vào Google Authenticator theo thời gian, SHA-1, sáu chữ số, 30 giây. Giữ state trong thư mục Home có quyền truy cập giới hạn. Khi quản trị một hostname khác mặc định của dự án, truyền đúng `-Origin` cho `passkey-admin.ps1`.

3. Khởi động lần đầu bằng `home-control.ps1` để nhập snapshot. Sau khi nhập thành công, runtime có marker `ready.txt` và có thể dùng `proani.ps1` cho những lần sau.

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\home-control.ps1 -Action Start
   ```

4. Dùng `proani.ps1 -Action Start -Public` để mở Funnel ở cửa sổ hiện tại. Xem hostname và port thực tế ở output. Gateway kiểm tra hostname theo state TOTP, vì vậy URL HTTPS phải khớp origin đã dùng ở bước 2. Thử xác thực bằng từng tài khoản trước khi chia sẻ link.

   Nếu dùng Cloudflare Worker, cấu hình URL Home trong [`cloudflare-worker.mjs`](../deploy/cloudflare-worker.mjs) cho đúng hostname HTTPS và đường dẫn `/ProAni/`. Worker chỉ chuyển hướng. Dữ liệu ứng dụng đi qua Home Gateway.

## Vận hành hằng ngày

Dùng bảng lệnh trong [README](../README.md#chạy-trên-home-server). Khi Funnel chạy ở foreground, nhấn **Ctrl+C** trong cửa sổ đó trước khi chạy `Stop`, thay khóa TOTP hoặc sao lưu. Giữ volume MariaDB khi dừng hoặc cập nhật. Với các mapping Tailscale khác, xem `tailscale funnel status` để xác định đúng mapping ProAni.

`proani.ps1 -Action Audit` kiểm tra cổng loopback, cấu hình publish port và đo Gateway ở trạng thái khách. Dùng bài kiểm thử đăng nhập HTTPS, đọc sách và tải ảnh/voice để xác minh luồng có phiên.

## Sao lưu

`proani.ps1 -Action ConfigureBackup` đăng ký lịch kiểm tra snapshot theo điều kiện máy rảnh và nguồn điện AC. Lịch có thể bỏ qua nếu Docker chưa mở hoặc web/gate còn chạy. Dùng `-Action Backup` trong cửa sổ bảo trì để dừng web/gate, sao lưu và xác minh snapshot. Home sẽ ở trạng thái dừng sau khi sao lưu. Dùng `-Action Start` để khởi động lại. [Quy trình sao lưu và phục hồi](backup-and-release.md)
