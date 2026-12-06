

---
<!-- proani-7f-operations -->
# ProAni

Website cá nhân hai tài khoản, gồm tranh, nhật ký, album và giọng nói. Frontend HTML/CSS/JavaScript, PHP API, MariaDB, mã hóa Sodium; Docker Compose để vận hành server và cô lập database. Dữ liệu cá nhân không nằm trong Git.

## Kiến trúc

```mermaid
flowchart TD
    A[Trình duyệt] --> B[Cloudflare Worker: redirect 302]
    B --> C[Tailscale Funnel: HTTPS]
    C --> D[Security Gateway: Basic token]
    D --> E[Apache / PHP API]
    E --> F[(MariaDB riêng)]
    E --> G[Kho media mã hóa]
    F --> H[Backup offline mã hóa]
    G --> H
```

Worker chỉ chuyển hướng, không proxy dữ liệu. Funnel không phải xác thực. Gateway dùng token riêng từng tài khoản, bên trong vẫn có ngày gặp, PIN, session và CSRF. Media giữ nguyên byte; mã hóa phía server, không phải E2EE. Passkey chưa triển khai. Oracle được hoãn; Home Server là nguồn ghi duy nhất hiện tại.

## Yêu cầu và thiết lập

Windows, Git, PowerShell, XAMPP (PHP CLI), Docker Desktop với Compose hỗ trợ `!reset`, Node.js 22, Tailscale Personal, Cloudflare Workers Free. Clone repo, checkout `feature/backend-api` cho bản pilot hiện tại. Không đưa cấu hình `.local.php`, khóa, token hay dữ liệu thật vào Git. Không sử dụng cấu hình mẫu làm bí mật production. Xem [hướng dẫn triển khai](docs/home-secure-edge.md) và [backup](docs/backup-and-release.md) để thiết lập từ môi trường đã có database và backup hợp lệ. Repo không chứa tài khoản thực tế.

## Vận hành hàng ngày

Mở PowerShell (Administrator nếu thao tác Funnel), chạy:

```powershell
Set-Location C:\xampp\htdocs\ProAni
```

Mở Docker Desktop bằng tay. Tắt Apache XAMPP khi Docker là nguồn ghi. Không sửa dữ liệu XAMPP cũ. Không mở port router, không public phpMyAdmin hoặc DB. Tắt tự khởi động Docker Desktop/Tailscale trong settings nếu không cần.

| Công việc | Lệnh PowerShell |
|---|---|
| Bật local | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Start` |
| Bật public (chỉ pilot có kiểm soát) | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Start -Public` |
| Tắt | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Stop` |
| Trạng thái | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Status` |
| Thiết lập backup | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action ConfigureBackup` |
| Backup thủ công | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Backup` |
| Xác minh backup mới nhất | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\verify-latest.ps1` |
| Benchmark | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Benchmark` |
| Audit | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Audit` |
| Regression | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\release-check.ps1` |

**Lưu ý:** trước khi Stop hoặc Backup, nhấn Ctrl+C trong cửa sổ Start -Public để giải phóng lock và tắt Funnel; kiểm tra `funnel status`. Stop không xóa volume. Thoát Docker Desktop bằng tay khi không còn dự án sử dụng. Không chạy `docker compose down -v` cho runtime thật. Local URL: `http://127.0.0.1:18081/ProAni/` (Secure Cookie có thể bị giới hạn trên HTTP). URL Internet lấy từ console tài khoản của chính mình, không công khai hostname thật trong repo.

## Backup và phục hồi

Dùng mật khẩu backup riêng từ 16 ký tự ASCII không có dấu cách, lưu offline, không gửi qua chat. DPAPI chỉ giải mã được trong ngữ cảnh Windows đã cấu hình; không thay thế bản giữ mật khẩu offline. Backup thủ công làm website offline và dừng container sau khi hoàn thành. Khởi động lại bằng Start nếu muốn. Lịch kiểm tra hàng ngày có khoảng cách tối thiểu 7 ngày giữa các backup, máy rảnh và AC, không đánh thức máy, không tự mở Docker. Lịch mới có thể bật riêng DB nếu Docker Desktop đã mở và cả web/gate đang tắt; không tự bật Docker hay dừng website đang chạy. Có thể bỏ qua nhiều tuần; chưa xác nhận hoạt động tự động. Kiểm tra Task Scheduler và snapshot thực tế, không suy luận thành công từ lịch đăng ký.

Backup ngoài webroot `C:\xampp\proani-private\backups-incremental`. Hard link dùng lại ciphertext không đổi, không bảo vệ khỏi hỏng ổ cứng. Giữ thêm bản độc lập ngoài máy. Khôi phục phải vào runtime/DB mới, xác minh số bản ghi và hash ảnh trước khi chuyển nguồn ghi; không ghi đè runtime hiện tại. Xem [quy trình backup/restore](docs/backup-and-release.md). Chuyển Oracle: dừng nguồn ghi, backup mới, verify, phục hồi cách ly, kiểm thử, đổi đích Worker; failback cũng theo chiều ngược lại. Không tự động failover.

## Đổi token bảo mật

Tắt Funnel và server bằng Stop, giữ Docker Desktop mở. Chạy `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\rotate-gate.ps1 -Account hoa` (hoặc `huong`). Xác nhận ROTATE, lưu token mới ngoài Git. Bật lại server và kiểm tra token cũ bị từ chối. Công cụ chỉ đổi token ngoài, không thu hồi PIN/session bên trong. Chưa nghiệm thu trên Windows.

## Kiểm thử và hiệu năng

`release-check.ps1 -Live` thêm audit runtime đang chạy; không thực hiện restore hay dừng server. `test-home-gate.ps1` tạo fixture cô lập, cần dừng runtime thật vì dùng cùng cổng. Các log đã xác nhận 18/18 authenticated fixture, 12/12 incremental fixture, 13/13 gate unit, 10/10 Worker unit. Audit lúc ít tải: 160.92 MiB tổng RAM container, 0.03% tổng CPU, trung bình 6.67 ms, P95 23.48 ms trên 10 request khách chưa xác thực. Không bao gồm Docker Desktop/WSL/Tailscale, không đại diện tải ảnh hoặc hiệu năng Internet.

## Xử lý lỗi

- Không nhận `tailscale`: dùng `& 'C:\Program Files\Tailscale\tailscale.exe' status` hoặc thêm thư mục vào PATH phiên hiện tại.
- HTTP 401 chưa đăng nhập là đúng; không tắt Security Gateway. HTTP 302 Worker là chuyển hướng; Preview iframe có thể bị chặn.
- Docker không sẵn sàng: mở Desktop, kiểm tra `docker info`. Nếu lỗi backup, giữ snapshot cũ; không xóa volume hay runtime.
- Nếu lỗi PowerShell HOME, không gán `$home` vì trùng biến hệ thống; Stage 7F sửa script backup.

## Bảo mật, quyền riêng tư và bản quyền

Xem [checklist phát hành](docs/release-checklist.md). Repo công khai không đồng nghĩa có quyền phân phối tất cả asset. Chưa xác minh giấy phép, không tuyên bố tất cả asset có giấy phép mở. Chưa hoàn tất Passkey, kiểm thử phục hồi dữ liệu thật, tự động backup, audit lịch sử Git và pháp lý. Không chia sẻ dữ liệu riêng tư trong giai đoạn pilot. Không nâng cấp dịch vụ trả phí nếu chưa chủ động quyết định.
