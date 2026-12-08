# Stage 7C — Home Server có cổng xác thực (pilot)

> Tài liệu lịch sử của Stage 7C. Bản hiện tại dùng TOTP. Xem [cài đặt và vận hành Home Server](home-operations.md) để biết quy trình áp dụng cho v1.0.3.

## Phạm vi

- Giữ nguyên UI, API, cơ chế mã hóa, hai tài khoản ngày gặp/PIN và XAMPP. Thêm một cổng Node không phụ thuộc npm package, chỉ chạy cùng Docker khi chủ động bật Home Server.
- Cổng kiểm tra 2 mật khẩu độc lập do CSPRNG sinh (32 byte, biểu diễn 64 ký tự hex), lưu SHA-256 của token ngẫu nhiên ngoài repository; không lưu token gốc, không ghi log request. Không được chọn mật khẩu yếu thay cho token. Đây là lớp HTTP Basic qua TLS, **không phải Passkey hay MFA**; token có thể bị đánh cắp bằng phishing. Trình duyệt có thể nhớ Basic credentials tới khi đóng trình duyệt; logout ProAni chỉ kết thúc phiên ứng dụng. Không chia sẻ token qua link, không đưa vào URL, Git, ảnh chụp hoặc chat. Dùng trình quản lý mật khẩu và kênh riêng để chuyển cho đúng người.
- Chỉ cổng 127.0.0.1:18081 được publish, web và database không publish port. Không mở port router. HTTPS được đánh dấu trong Apache riêng của profile này vì TLS kết thúc tại Tailscale Funnel. Không dùng HTTP ngoài localhost; không expose port web/db/XAMPP. Cổng loại bỏ Authorization và các header danh tính/forwarded từ client trước khi gửi đến web, không cache dữ liệu riêng. Static assets chỉ cache riêng trong browser 1 giờ. PHP vẫn kiểm tra phiên và CSRF.
- Docker: web 768 MiB / 1 CPU; DB 512 MiB / 0.75 CPU; gate 128 MiB / 0.35 CPU (giới hạn container, chưa tính Docker Desktop/WSL). Không tự restart, không bật scheduler hay tunnel khi cài. Tắt Docker Desktop khi không sử dụng.

## 1. Kiểm thử fixture (không dùng dữ liệu thật)

Bật Docker Desktop, chạy từ `C:\xampp\htdocs\ProAni`:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\test-home-gate.ps1
```

Test tạo project và volume ngẫu nhiên riêng, sinh 2 user thử, kiểm tra gate, guest, Secure/HttpOnly/SameSite, hai login, 4 sách, quota, CSRF, upload/download ảnh nguyên byte. Cleanup chỉ xóa volume/project fixture. Nếu fail, gửi log không chứa token; không public. Chạy trên Docker Compose phiên bản hỗ trợ `!reset` (bộ test kiểm tra config kết quả trước khi up). Không chạy đồng thời với home-runtime thật trên port 18081.

## 2. Chuẩn bị runtime thật từ bản backup mới (chỉ sau khi fixture PASS)

Dừng Apache XAMPP; giữ MySQL chạy và dừng mọi nguồn ghi khác. Chưa dùng backup cũ để chuyển hệ thống nếu đã thêm dữ liệu. Tạo bản backup mã hóa mới bằng công cụ Stage 6:

```powershell
$backup = 'C:\xampp\proani-private\backups\home-cutover-' + (Get-Date -Format yyyyMMdd-HHmmss)
New-Item -ItemType Directory -Force (Split-Path $backup) | Out-Null
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\backup.ps1 -Mode create -Source $backup
# Nếu lệnh trên thành công:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\backup.ps1 -Mode verify -Source $backup
# Chỉ chạy tiếp nếu cả hai PASS:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\home-control.ps1 -Action Prepare -Backup $backup
```

Chuẩn bị từ backup đã xác thực, kiểm tra metadata và hash media; tạo runtime riêng ngoài htdocs, ACL Windows giới hạn; giữ khóa mã hóa hiện có, tạo mật khẩu DB mới cho Docker. Quota tạm giới hạn tối đa 107.73 GiB; đây chưa phải quota dự phòng động. Hai token cổng sẽ hiện **một lần** trên console. Lưu an toàn, không gửi log chứa token. Không tự xóa bản backup gốc. Nếu lỗi chuẩn bị, giữ thư mục partial, không chạy Start; không tự xóa thư mục có dữ liệu nếu chưa xác nhận. Quota còn phải được tính từ dung lượng thực tế khi deploy.

## 3. Bật/tắt Home Server (chỉ local)

Bật Docker Desktop, đảm bảo XAMPP Apache vẫn tắt. Runtime Docker trở thành bản ghi riêng, không có đồng bộ ngược XAMPP; sau khi nhập dữ liệu, không dùng XAMPP để sửa sách song song. Lệnh Start không tự bật Funnel:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\home-control.ps1 -Action Start
```

Import lần đầu chỉ được thực hiện nếu Docker DB trống, dùng prepared statements và đối chiếu các row, không chạy SQL tùy ý trong backup. Thử `http://127.0.0.1:18081/ProAni/` từ máy của m, nhập token cổng rồi login cũ. Local HTTP có thể bị trình duyệt chặn Secure cookie; dùng test fixture (gửi cookie trong HTTP local có kiểm soát), hoặc chỉ kiểm tra UI hoàn chỉnh qua HTTPS sau khi đủ điều kiện public. Không đổi Secure cookie thành không Secure để lách.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\home-control.ps1 -Action Status
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\home-control.ps1 -Action Stop
```

Stop giữ DB volume, không dùng `down -v` cho project thật. Thoát Docker Desktop để giải phóng RAM. Nếu đã bật Funnel, tắt đúng mapping trước khi Stop (xem mục 4). Không dùng XAMPP với dữ liệu cũ sau cutover; cần backup/restore phiên bản mới trước khi chuyển lại. Stage 7D sẽ bổ sung backup runtime Docker, đồng bộ tăng dần, failback và rotation token.

## 4. HTTPS public (chưa kích hoạt tự động)

**Không đưa dữ liệu thật lên Internet trước khi kiểm thử Docker, xác minh nguồn tài nguyên có quyền phân phối, hoàn thiện đánh giá quyền riêng tư và chốt lớp xác thực public.** Cổng Basic token hiện là pilot, Passkey chưa triển khai. Có thể thử TLS với dữ liệu giả riêng sau khi kiểm thử local. Không sử dụng XAMPP port 80 làm đích.

Trên máy host cài Tailscale bản hiện hành từ https://tailscale.com/download, đăng nhập tài khoản Personal, bật MFA cho tài khoản quản trị. Chỉ host cần app. Không cài trên thiết bị người kia. Để kiểm tra cấu hình hiện có: `tailscale funnel status`; không ghi đè Funnel/Serve của dịch vụ khác. Khi đã sẵn sàng, lệnh Funnel cho đúng cổng:

```powershell
tailscale funnel --bg --https=443 http://127.0.0.1:18081
```

Chỉ xác nhận điều khoản HTTPS/Funnel nếu đúng account và gói Free. Lấy URL thật từ output, không đoán. Kiểm thử từ mạng khác: HTTPS hợp lệ, guest nhận 401 trước HTML, sai token bị từ chối, đúng token + login cũ truy cập được, private route vẫn 403, logout hoạt động. Nếu fail, tắt ngay:

```powershell
tailscale funnel --https=443 http://127.0.0.1:18081 off
tailscale funnel status
```

Không dùng `reset` nếu có dịch vụ Tailscale khác. Nếu máy không dùng server, tắt Funnel, thoát Tailscale nếu không cần, dừng Docker. Không tự bật lúc Windows khởi động. Không bật router port forwarding. Tài liệu: https://tailscale.com/docs/reference/tailscale-cli/funnel

## 5. Gateway link cố định (không proxy dữ liệu)

Dùng `deploy/gateway.mjs` đã kiểm thử Stage 7. Tạo Worker Free trong Cloudflare Dashboard, dán nội dung file vào Worker, khai báo biến `ACTIVE_ORIGIN=maintenance` ban đầu. Sau khi test external đạt: `STANDBY_URL=https://<hostname-thuc-te>.ts.net/ProAni/`, `ACTIVE_ORIGIN=standby`. Khi Oracle đủ điều kiện thì đặt `PRIMARY_URL` tương tự và đổi `ACTIVE_ORIGIN=primary` chỉ sau cutover. URL người dùng là địa chỉ workers.dev thực tế được Cloudflare cấp. Worker chỉ 302, không lưu/truyền ảnh hay token; không phải lớp xác thực. Link điều hướng cố định còn origin sau redirect thay đổi, vì vậy trình duyệt có thể hỏi token và login lại; Passkey tương lai cần RP ID đúng origin hoặc kiến trúc origin ổn định. Không bật billing, R2 hoặc Workers Paid. Tài liệu: https://developers.cloudflare.com/workers/configuration/routing/workers-dev/

## 6. Giới hạn cần hoàn thiện trước release

Chưa chạy Docker/PowerShell thực tế ở môi trường tạo ZIP; test trên Windows bắt buộc. Chưa kích hoạt Tailscale hoặc Worker thật. Chưa có Passkey, rotation token, backup tăng dần cho Docker, tự động chuyển server, kiểm thử băng thông, bảo mật đầy đủ, xử lý xóa/consent, bản quyền và nghĩa vụ pháp lý. Không dùng production lâu dài trước khi hoàn thiện backup/recovery. Không bảo đảm miễn phí hoặc hoạt động vĩnh viễn. Cần cập nhật README cuối dự án.
