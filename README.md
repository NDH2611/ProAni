

---
<!-- proani-7f-operations -->
# ProAni

Website cá nhân hai tài khoản, gồm tranh, nhật ký, album và giọng nói. Frontend HTML/CSS/JavaScript, PHP API, MariaDB, mã hóa Sodium; Docker Compose để vận hành server và cô lập database. Dữ liệu cá nhân không nằm trong Git.

## Bản v1.0.2

- **Đăng nhập:** ProAni dùng một cửa tại `/ProAni/_passkey/`. Chọn **Hòa** hoặc **Hương**, sau đó chọn **Xác thực Passkey** hoặc **Xác thực mã**. Mã khôi phục dùng một lần có 32 ký tự. Mã Google Authenticator 6 số khả dụng cho đúng tài khoản sau khi tin cậy trình duyệt. Quick Access và duyệt QR đã được gỡ. Link `/quick` cũ dẫn đến cửa đăng nhập.
- **Cấp lại thông tin xác thực:** Khi Funnel và các container Home đã dừng, chạy `deploy/passkey-admin.ps1 -Action RotateAll` và nhập `ROTATE BOTH` để thu hồi Passkey cũ và cấp mã đăng ký Passkey, khóa Authenticator và tám mã khôi phục mới cho mỗi tài khoản. Lệnh in thông tin riêng của từng người vào PowerShell trên Home Server. Lưu riêng các mã trước khi đóng cửa sổ. Để chỉ cấp lại mã khôi phục cho một người, dùng `-Action Recovery -Account hoa` hoặc `huong`.
- **Đăng ký lại:** Mở ProAni qua HTTPS, chọn đúng tài khoản và dùng mã đăng ký một lần tại **Đăng ký Passkey bằng mã cấp riêng**. Thêm khóa Authenticator mới vào ứng dụng điện thoại theo chế độ dựa trên thời gian, SHA-1, 6 chữ số, chu kỳ 30 giây. Để bật mã 6 số trên trình duyệt đó, xác thực bằng Passkey hoặc mã khôi phục, mở lại `/ProAni/_passkey/` trong cùng trình duyệt và bấm **Bật Authenticator cho trình duyệt này**. Sau khi khóa phiên Gateway, có thể thử lại bằng mã 6 số. Ngày gặp, PIN và đồng ý chia sẻ trong ứng dụng tiếp tục áp dụng.
- **Ảnh và voice:** Container web dùng khóa ghi cục bộ trên Linux, ngoài thư mục media gắn từ Windows. File được mã hóa và chỉ hiện sau khi đã ghi đủ nội dung và metadata. Khi metadata của file cũ bị thiếu, tải lại đúng file để hệ thống xác thực nội dung và phục hồi metadata từ bản mã còn nguyên.
- **Home:** Chạy `deploy/proani.ps1 -Action Start` để dựng Gateway và web. [Cloudflare Worker](deploy/cloudflare-worker.mjs) trong repo đưa mọi đường dẫn về Home. Worker cũ vẫn hoạt động vì Gateway xử lý link `/quick` cũ. Xem [ghi chú phát hành v1.0.2](docs/releases/v1.0.2.md).

## Bản v1.0.1 (lịch sử)

- **Full Security** ở `/ProAni/_passkey/` dùng Gateway Password và Passkey hoặc Google Authenticator. Mã Authenticator 6 số hiển thị khi nhập. Chế độ mã khôi phục che ký tự.
- **Quick Access** ở `/ProAni/quick` mở bằng QR được duyệt trên thiết bị đã đăng nhập, hoặc bằng Google Authenticator sau khi tin cậy trình duyệt. Để thiết lập, chọn **Bật Google Authenticator** và xác thực Full Security một lần. Quyền tin cậy có hiệu lực tối đa 7 ngày, hết hiệu lực khi Gateway khởi động lại hoặc khi chọn quên trình duyệt.
- **Quyền riêng tư** mở trực tiếp khi đã có phiên Gateway. Nếu cần xác thực, cổng đưa người dùng về đúng trang Quyền riêng tư sau xác thực. Phiên đăng nhập ứng dụng và quy trình đồng ý vẫn áp dụng.
- **Giao diện cổng** có hai cửa, ổ khóa trái tim, đuốc 12 khung hình đã tách nền và căn chân lửa, cùng hiệu ứng ánh sáng khi rê chuột hoặc dùng bàn phím. Bộ lọc khúc xạ bẻ cong cảnh xung quanh trong lúc khung cửa đứng yên.
- [Cloudflare Worker](deploy/cloudflare-worker.mjs) chuyển hướng `/quick` đến Quick Access trên Home. Phiên bản này tiếp tục dùng Home Server và các dịch vụ miễn phí hiện có.

## Kiến trúc

```mermaid
flowchart TD
    A[Trình duyệt] --> B[Cloudflare Worker: redirect 302]
    B --> C[Tailscale Funnel: HTTPS]
    C --> D[Security Gateway]
    D --> E[Apache / PHP API]
    E --> F[(MariaDB riêng)]
    E --> G[Kho media mã hóa]
    F --> H[Backup offline mã hóa]
    G --> H
```

Worker chuyển hướng trình duyệt. Gateway xác thực qua Passkey, mã khôi phục hoặc Google Authenticator trên trình duyệt đã tin cậy. Bên trong ứng dụng vẫn có ngày gặp, PIN, session và CSRF. Server mã hóa media và giữ nguyên byte. Oracle được hoãn. Home Server là nguồn ghi duy nhất hiện tại.

## Yêu cầu và thiết lập

Windows, Git, PowerShell, XAMPP (PHP CLI), Docker Desktop với Compose hỗ trợ `!reset`, Node.js 22, Tailscale Personal, Cloudflare Workers Free. Clone repo và checkout nhánh `main` cho bản Home hiện tại. Không đưa cấu hình `.local.php`, khóa, token hay dữ liệu thật vào Git. Không sử dụng cấu hình mẫu làm bí mật production. Xem [hướng dẫn triển khai](docs/home-secure-edge.md) và [backup](docs/backup-and-release.md) để thiết lập từ môi trường đã có database và backup hợp lệ. Repo không chứa tài khoản thực tế.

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

Xem [checklist phát hành](docs/release-checklist.md). Repo công khai không đồng nghĩa có quyền phân phối tất cả asset. Chưa xác minh giấy phép, không tuyên bố tất cả asset có giấy phép mở. Các hạng mục còn theo dõi gồm kiểm thử phục hồi dữ liệu thật, tự động backup, audit lịch sử Git và pháp lý. Không chia sẻ dữ liệu riêng tư trong giai đoạn pilot. Không nâng cấp dịch vụ trả phí nếu chưa chủ động quyết định.

---

# Home Server nghiệm thu trước Oracle

Phần dưới đây lưu lại các mốc triển khai và nghiệm thu trước v1.0.1. Xem mục **Bản v1.0.1** ở trên để biết luồng xác thực hiện tại.

## Lệnh vận hành (PowerShell tại C:\xampp\htdocs\ProAni)

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Start
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Start -Public
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Stop
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Status
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Backup
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\verify-latest.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\final-home-check.ps1 -Recovery
```

Docker Desktop cần chạy; Funnel dùng quyền phù hợp, không tự khởi động Windows. Backup thủ công làm website offline; Start để chạy lại. Không chạy Apache XAMPP đồng thời với Docker đang ghi dữ liệu. Không chia sẻ mật khẩu hoặc link riêng tư trong README.

## Phục hồi

`recovery-drill.ps1` đọc snapshot hoàn chỉnh mới nhất, giải mã trong thư mục ACL riêng ngoài webroot, kiểm tra hash media và privacy nếu có, tạo MariaDB project mới, so sánh chính xác hai tài khoản và bốn sách với snapshot. Không chạy gateway, không publish port, không dùng volume production. Dọn project/volume riêng sau kiểm tra. Nếu lỗi, thư mục recovery riêng có thể còn lại và chứa dữ liệu nhạy cảm; không đưa lên Git, kiểm tra và xóa thủ công sau khi chắc chắn không còn container sử dụng. Không chạy song song với backup. Kiểm tra snapshot không chứng minh dữ liệu mới hơn snapshot được phục hồi.

## Điều kiện phát hành còn mở

- Passkey chưa triển khai: cần thư viện WebAuthn được duy trì, challenge một lần, xác minh RP ID/origin, đăng ký có xác thực mạnh, kiểm tra user verification, recovery và chống replay. Worker redirect không giữ cùng origin khi chuyển server. Không coi Basic Auth là Passkey/MFA. Giữ Funnel tắt khi không thử nghiệm.
- Quota hiện tại đã áp dụng trong media backend; lệnh review chỉ đọc và đo dung lượng, không đổi quota. Đo lại cloud khi triển khai Oracle.
- Task Scheduler đã đăng ký, nhưng kiểm tra cấu hình hoặc LastTaskResult=0 không chứng minh đã tạo snapshot. Cần quan sát mốc snapshot mới sau lần chạy đúng điều kiện AC/idle/offline. Không ép chạy hoặc tự đánh thức máy.
- Quét Git chỉ tìm mẫu phổ biến trong text <=8 MiB, bao gồm các refs local. Không đọc được binary, không chứng minh không có bí mật, không kiểm tra refs từ xa chưa fetch. Nếu có secret thật: thu hồi/đổi ngay, kiểm tra lịch sử và bản sao, không chỉ xóa file ở HEAD. Không gửi giá trị secret lên chat.
- Kiểm tra quyền sử dụng từng asset, đặc biệt hình nhân vật/sticker. Không có giấy phép rõ ràng thì thay bằng tài nguyên tự tạo hoặc có quyền; không tự nhận đã được cấp phép. Repo public không đồng nghĩa asset được phép phân phối.
- Quyền riêng tư: thống nhất mục đích, đồng ý, quyền truy cập/xóa/rút đồng ý, thời hạn lưu, backup và thông báo sự cố với người dùng; kiểm tra pháp luật Việt Nam hiện hành, kể cả xử lý/lưu trữ xuyên biên giới trước khi chuyển cloud. Chưa chứng nhận tuân thủ pháp lý.
- Bản backup trên cùng ổ không bảo vệ khỏi hỏng/mất ổ. Giữ bản sao mã hóa độc lập và passphrase ngoài máy khi có điều kiện.
- Oracle và failover giữa hai máy chủ chưa thực hiện. Không merge/release chính thức khi còn điều kiện bảo mật, quyền riêng tư hoặc bản quyền chưa giải quyết.

---

# Stage 7H — nghiệm thu bảo mật và quyền dữ liệu

## Lệnh mới (PowerShell, trong C:\xampp\htdocs\ProAni)

| Việc | Lệnh |
|---|---|
| Kiểm thử tổng hợp, không dừng server | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\stage7h-check.ps1` |
| Xem bằng chứng backup tự động | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\scheduled-backup-review.ps1` |
| Kiểm tra bảng quyền tài nguyên | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\asset-rights-review.ps1` |
| Thử Passkey riêng trên localhost | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-lab.ps1` |
| Xác minh backup gần nhất | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\verify-latest.ps1` |

## Backup tự động

Giữ lịch đã đăng ký, không tự bật Docker hay dừng server. Khi đủ 7 ngày từ lần thành công gần nhất, máy cắm điện, người dùng đã đăng nhập, máy rảnh, Docker Desktop đang mở, Apache XAMPP và Docker web/gate đã tắt, lịch có thể bật riêng DB để backup và dừng DB sau đó. Sau lần chạy theo lịch thành công, script ghi `last-scheduled-success.json` ngoài repo cùng tên snapshot và thời điểm, không chứa mật khẩu. Kiểm tra marker cùng LastTaskResult, LastRunTime; marker không tự chứng minh chạy không có người can thiệp. Kết quả PENDING/REVIEW không phải PASS. Nếu muốn nghiệm thu chạy tự động, giữ đúng điều kiện vào kỳ lịch tiếp theo, không chỉnh đồng hồ hoặc xóa stamp để ép backup. Không cần giữ Docker thường trực chỉ để chờ backup; có thể dùng backup thủ công khi cần. Xác minh bản mới nhất và giữ bản độc lập ngoài ổ C.

## Quyền riêng tư

Sau khi cập nhật image Docker bằng Start (Funnel phải tắt; không bật XAMPP Apache), đăng nhập ProAni rồi mở `/ProAni/assets/privacy.html` trong cùng origin/tab. Trang riêng không sửa giao diện sách. Thông báo v2 mô tả lưu tại Windows và dịch vụ kết nối Tailscale/Cloudflare; đồng ý cũ không được tự chuyển sang v2. Hai người tự đọc và xác nhận, không thay mặt nhau. Trang hỗ trợ đồng ý, rút lại, gửi yêu cầu và xuất JSON sách chung bằng session + CSRF hiện có. Không tự động chặn việc xử lý sau khi rút lại, không xóa tự động, không xuất ảnh gốc qua trang này. Yêu cầu xóa/hạn chế cần người quản trị xử lý thủ công, gồm ngừng xử lý liên quan, đánh giá quyền của hai người, kiểm tra bản sao, ghi nhận hành động và phản hồi. Không đưa nội dung yêu cầu, ảnh hay thông tin cá nhân vào Git. Dữ liệu gốc có thể có metadata vị trí; chỉ tải ảnh người có quyền đã đồng ý. Không quảng cáo hoặc phân tích hành vi trong ứng dụng; mã hóa tại server, không E2EE.

Nguồn pháp lý cần đối chiếu (Việt Nam, ngày rà soát 07/12/2026):
- Luật 91/2025/QH15: https://vanban.chinhphu.vn/?classid=1&docid=214590&orggroupid=1&pageid=27160
- Nghị định 356/2025/NĐ-CP: https://vanban.chinhphu.vn/default.aspx?docid=216387&pageid=27160
- Thông tin hiệu lực nghị định: https://congbao.chinhphu.vn/van-ban/nghi-dinh-so-356-2025-nd-cp-468371.htm

Cả hai có hiệu lực từ 01/01/2026. Đây là hướng dẫn vận hành, không chứng nhận tuân thủ. Cần xác định phạm vi áp dụng cho hoạt động cá nhân, vai trò xử lý dữ liệu, nghĩa vụ khi dùng dịch vụ bên ngoài/chuyển dữ liệu, xử lý sự cố và quyền dữ liệu theo hoàn cảnh thực tế. Trước Oracle cần đánh giá lại thông báo, nơi lưu, truyền dữ liệu và nhà cung cấp.

## Tài nguyên và bản quyền

`docs/asset-rights.csv` liệt kê 33 file đã phát hiện trong log Stage 7G. Trạng thái tất cả là UNVERIFIED, không có giấy phép được giả định. Điền nguồn chính xác, giấy phép/quyền phân phối và chứng cứ cho từng file; phiên bản tối ưu/cắt từ ảnh gốc cần quyền phù hợp cả với tác phẩm gốc và bản chỉnh sửa. Ảnh nhân vật, biểu tượng và ảnh tìm được trên Internet không tự trở thành tài nguyên tự do. Nếu không chứng minh quyền thì thay thế bằng tài nguyên tự tạo/có phép hoặc loại bỏ trước khi phát hành; kiểm tra cả lịch sử repo công khai nếu cần. Không xóa/thay ảnh tự động trong gói này vì chưa được duyệt về thiết kế. Báo cáo zero của script cũng không thay thế kiểm tra chứng cứ thực tế.

## Passkey — thử nghiệm cách ly, chưa tích hợp sản xuất

Lab chỉ lắng nghe 127.0.0.1:18783, dùng RP ID localhost và origin http://localhost:18783, một tài khoản giả, credential trong RAM, challenge một lần 120 giây, yêu cầu user verification. Dùng SimpleWebAuthn server 14.1.0 (Node 22+), cài vào thư mục TEMP ngoài Git, không chạy npm install scripts; kiểm tra npm audit trước khi mở lab. Cần kết nối npm registry; dependency chưa tải/test được trong môi trường tạo ZIP. Không public lab, không chuyển port sang Funnel, không dùng tài khoản thật. Mở http://localhost:18783/ rồi bấm đăng ký, xác thực và kiểm tra replay. Ctrl+C để tắt; nếu cần xóa credential thử trong trình quản lý passkey thiết bị. Lab không cấp quyền truy cập ProAni và không thay đổi Gateway hiện tại.

Tài liệu: https://simplewebauthn.dev/docs/packages/server ; https://www.npmjs.com/package/@simplewebauthn/server?activeTab=versions

Production cần đăng ký có xác thực lại/ủy quyền quản trị, lưu public key và counter an toàn, challenge gắn phiên/tài khoản, xác minh origin/RP ID, chính sách phục hồi và thu hồi, negative tests, kiểm thử hai tài khoản thật qua HTTPS. Worker hiện chỉ redirect nên credential localhost hoặc hostname Tailscale này không tự dùng được trên hostname khác khi chuyển Oracle. Không đánh dấu Passkey production hoàn thành từ kết quả lab.

## Điều kiện phát hành

Không mở thêm dữ liệu riêng tư trong giai đoạn pilot nếu chưa chốt quyền riêng tư và quyền tài nguyên. Git scan heuristic không đảm bảo sạch tuyệt đối; đã có 67 object bị bỏ qua, cần xem xét phạm vi và giữ secret ngoài Git. Bản recovery đã so sánh 2 tài khoản, 4 sách; media thật 0 object, bài test fixture có ảnh gốc. Quota local đã đạt 107.73 GiB theo kiểm tra trước; đo lại trước Oracle. Backup theo lịch, Passkey production, quyền tài nguyên và pháp lý vẫn có cổng nghiệm thu riêng. Oracle, failover/failback thực tế và release cuối tạm hoãn.

---

# ProAni v1.0.0 — Home Server release candidate

## Scope

v1.0.0: private personal use by two authorized people on the Windows Home Server. Docker + MariaDB + PHP + Node gateway, Tailscale Funnel HTTPS and Cloudflare redirect. The PC must be on, connected and the server running; no uptime guarantee. Oracle migration, cloud quota, a new HTTPS origin and controlled failover/failback remain deferred. Do not run two writable servers. Oracle is not required for v1.0.0.

## Copyright & Disclaimer / Bản quyền

ProAni là dự án cá nhân phục vụ học tập, nghiên cứu và thực hành phát triển web, cơ sở dữ liệu, mạng máy tính, an toàn thông tin. Không sử dụng cho kinh doanh, quảng cáo hoặc thu lợi nhuận. Hình ảnh, nhân vật, biểu tượng và tài nguyên của bên thứ ba thuộc chủ sở hữu tương ứng; dự án không tuyên bố quyền sở hữu. Việc sử dụng, chỉnh sửa và phân phối vẫn phụ thuộc giấy phép và pháp luật. Mục đích học tập không tự động cấp quyền sử dụng hoặc phân phối. Tài nguyên có vấn đề về quyền sẽ được xem xét, thay thế hoặc gỡ bỏ.

ProAni is a personal, non-commercial project for learning, research and technical practice. Third-party images, characters, icons and assets remain the property of their respective rights holders. No ownership or license is claimed. Use, modification and distribution remain subject to applicable rights and law. Educational purpose alone does not grant a license. Affected assets may be replaced or removed.

The 33 known local UI assets are **UNVERIFIED**, not declared licensed. See `docs/asset-rights.csv`. `deploy/private-assets.ps1 -Action Prepare` copies and checks all 33 files outside Git at `C:\xampp\proani-private\ui-assets`, retains ignored local build copies and stages removal from the Git index. This preserves the local visuals but does not erase assets from old public Git history, forks, caches or clones. Do not publish those assets or a public tag pointing to that history without rights. Restrict the existing repository (Settings → General → Danger Zone → Change repository visibility → Private) before pushing the final release, or later create a separate clean source-only public repository without old history. No force push or history rewrite is performed by the release tool. Restricting GitHub does not itself confer rights to use the assets in the private site. Obtain permission or replace any resource without adequate rights before distributing/using it beyond permitted scope. Keep the separate asset copy securely backed up; not included in regular data snapshots. Do not apply any source-code license to third-party assets.

The original main interface (index.html, animated hearts, images, layout, fonts and effects) is retained byte-for-byte. Existing external image requests remain as before and may disclose connection metadata to their hosts or stop working if the hosts remove the images. The separate privacy notice and Passkey pages are not part of the original interface. No privacy link is added to the occasion screen.

## Daily operations (PowerShell, C:\xampp\htdocs\ProAni)

Keep XAMPP Apache stopped when Docker is authoritative. Start Docker Desktop first. Use Administrator PowerShell for Funnel or Task Scheduler operations. Do not paste any credentials into chat, Git or screenshots.

```powershell
Set-Location C:\xampp\htdocs\ProAni
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Start
# In a separate Administrator PowerShell, foreground Funnel:
& 'C:\Program Files\Tailscale\tailscale.exe' funnel 18081
# Ctrl+C in the Funnel window to stop public access.
# Then run Stop to release ProAni containers only:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Stop
```

`Start -Public` is also available, but it holds the operations lock while the foreground Funnel runs; press Ctrl+C in that window before Stop/Backup. Quit Docker Desktop manually only when no other projects need it. No auto-start is enabled. Disconnect Tailscale from the tray when unused; closing its UI does not necessarily stop its Windows service. Do not expose Apache, DB, XAMPP dashboard, or the Passkey lab directly. The public Cloudflare URL is a redirect; the destination HTTPS hostname is the Passkey RP ID. Do not enter passwords over public HTTP.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Status
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Audit
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Benchmark
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action ConfigureBackup
# Ctrl+C Funnel first; Backup stops web/gate and leaves home stopped.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Backup
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\verify-latest.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\recovery-drill.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\scheduled-backup-review.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\scheduled-drill.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\private-assets.ps1 -Action Restore
```

The temporary scheduled drill runs on demand while plugged in, Docker Desktop open and website offline; it writes separate evidence and never pretends to be a natural unattended trigger. Normal schedule remains daily at 19:00, minimum seven days between successful snapshots, idle and AC only, user logged in, no wake, no automatic Docker start, no interruption of a running website. If conditions are not met the next successful backup may be later than seven days. A drill also updates last-success because it creates a real verified snapshot. Keep an independent encrypted copy on another disk; hard links on one disk are not independent backups. Keep recovery password separately; DPAPI is tied to this Windows account. Never use `down -v` on production. The recovery drill creates an isolated database and compares exact rows; prior live backup contained zero actual media objects. Quota local 107.73 GiB was reviewed; remeasure before Oracle.

## Passkey production candidate (lịch sử v1.0.0)

The new gate requires existing independent 256-bit Basic token plus a real WebAuthn assertion or an Authenticator TOTP, then the existing ProAni date/PIN remains the inner login. A private, persistent per-account state file is mounted only to the gate. Enrollment uses a separate one-time 256-bit code issued locally by the admin; registration does not itself grant access. WebAuthn verification uses SimpleWebAuthn 14.1.0, exact HTTPS origin/RP ID, required user verification and account/session-bound expiring one-time challenges. Authenticated gate session is in RAM for at most 12 hours; cookie Secure, HttpOnly, SameSite=Strict; restart revokes sessions. Browser Basic authentication may remain cached. Use `/ProAni/_passkey/` → Khóa Passkey and close all browser windows on a shared device. No direct local HTTP production login; use the actual HTTPS link. Do not expose the lab.

The state file is in `home-runtime\config\passkeys\state.json`, not in regular application backups. It contains public credentials, counter, unconsumed enrollment hashes, TOTP seeds, hashed recovery codes and attempt state, not private device keys. Keep any separate copy protected; after loss/Oracle migration re-enroll with locally issued codes. Recovery is local administrator-controlled, never a public reset endpoint. If a device is lost, stop Funnel and containers, run Reset for that one account, give new one-time code privately, restart. The other credential remains unchanged. To change Basic password use existing rotate-gate script while stopped. Verify device identity before handing out reset codes. The app's inner session and password remain separate; do not share either user's credentials.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Status
# ONLY when stopped and Funnel off:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Reset -Account hoa
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\rotate-gate.ps1 -Account hoa
```

## Privacy and acceptance

Both users independently log in and read the v4 notice at `/ProAni/assets/privacy.html`, open this separate URL directly in the same authenticated browser after the original date/PIN login. No consent is recorded automatically. The new API policy refuses new book/media/shared-export requests until both current consents exist, and after either withdraws. Login, notice, state, rights requests remain available. In-flight requests and already downloaded copies cannot be revoked; administrator must process deletion, correction, restriction, rights access and backup handling manually. Do not invent consent or submit fake deletion requests on real accounts. Test synthetic withdrawal in the isolated fixture. Shared export contains references, not media bytes; both users must agree. Do not upload anyone's personal data without appropriate authority and consent. Server-side encryption is not E2EE. The routing uses third-party service providers. Review applicable Vietnamese privacy/copyright law and handling duties; this is not a legal compliance certification. Before Oracle, review cross-border processing and update notice. Keep a record of genuine requests and responses outside Git, minimize retention, protect backups and revoke access promptly if needed.

Before finalizing: test actual HTTPS enrollment and authentication with the chosen factor for each separate account/device, verify Basic alone cannot enter app or API, invalid enrollment code rejected, sign out Passkey and ensure it blocks access, restart gate and confirm credentials persist, check login/PIN, consent page and one harmless shared book operation. Both people must independently consent before using real shared content. Verify guest receives 401 and Cloudflare redirects 302; do not use HTTP bypass or turn off verification. The local WebAuthn lab and mock-policy tests do not prove real production WebAuthn. The isolated fixture uses legacy gate mode solely for API/consent regression and is not the production auth test. Real browser and Windows runtime tests remain required. Do not release if tests fail. Natural scheduled backup may remain pending with explicit limitation after successful on-demand task drill; use manual verified backups until natural evidence exists.

## Release workflow (lịch sử v1.0.0)

`release-v100.ps1 -Action Prepare` runs the combined preparation, offline real backup drill, isolated fixture, then starts the new Home Server on loopback. Save the two enrollment codes printed once. `release-v100.ps1 -Action Finalize` requires both accounts to have an enrolled Passkey or a tested TOTP, both real current consents, operator confirmation of successful browser tests and restricted repo/rights, checks staged paths and heuristic secret scan, commits to feature branch, pushes, fast-forwards remote main only if possible without force, and tags `v1.0.0`. If remote main has diverged or is protected, use a reviewed pull request; no forced update. No GitHub release binaries are uploaded. Make the existing repository private before final push if old assets remain unlicensed. A private operational release is distinct from a legal certification or public distribution.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\release-v100.ps1 -Action Prepare
# Run after all real browser checks and repository review:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\release-v100.ps1 -Action Finalize
```

Previous Stage 7H / older notes describe historical v2 policy and lab-only authentication; this section supersedes them for v1.0.0. Keep the original 33-file evidence inventory. Version is a release candidate until the tag is actually created and pushed after acceptance.

See `docs/multi-device-login.md` for multi-device enrollment, consent checks, recovery and limitations.

## Multi-device authentication and shared consent (v1.0.0)

This section supersedes the earlier Passkey-only instructions. The original ProAni `index.html`, hearts, images, fonts, effects and layouts are not changed. Only the separate security and privacy pages are updated.

### Login on another browser/device

1. Open the existing HTTPS Cloudflare link. It redirects to the Tailscale HTTPS origin.
2. Enter your own username and existing 64-character Gateway password.
3. Choose a Passkey already available to this browser, OR enter the current six-digit code from your own Authenticator app. A browser does not need Google Password Manager or WebAuthn support to use TOTP. A compatible current browser with cookies, JavaScript and HTTPS is still necessary. Passkeys remain phishing-resistant; TOTP is a portable fallback but can be phished. Never enter codes on an unexpected host.
4. Enter the original date and personal ProAni PIN, unchanged.
5. Open the separate privacy page in the same authenticated browser at `/ProAni/assets/privacy.html`. Check the displayed ProAni username, read the current v4 notice, and choose whether to consent. Each person must independently choose for their own account. If both accept, the page says shared access is allowed. Use the return link or return to the original app. If waiting for the other person, use **Kiem tra lai trang thai** after they finish. A 403 before both have consented, or after withdrawal, is intentional. It is not a broken book or missing data. No automatic consent or access bypass is installed. Older consent versions are not reused because the notice now describes the additional authenticator state.

### Authenticator setup (once per person)

Stop the foreground Funnel with Ctrl+C. Keep Docker Desktop running and stop ProAni containers using the commands below (Administrator PowerShell). Do not run two writable runtimes. Only the administrator can create a setup key while the server is offline. Run `Totp` once per person, type `TOTP` when asked, save the setup key and recovery codes privately; do not post the output or screenshots. Existing Passkeys and Gateway passwords are retained. `Totp` does not overwrite an existing key. If already configured but the key is lost, use `TotpReset` for that account, only after verifying their identity; this revokes its prior TOTP key and recovery codes, not its Passkey.

```powershell
Set-Location C:\xampp\htdocs\ProAni
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Stop
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Totp -Account hoa
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Totp -Account huong
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Start
& 'C:\Program Files\Tailscale\tailscale.exe' funnel 18081
```

Each person adds a manual setup key in an RFC 6238-compatible Authenticator application, with account label ProAni plus their username, time-based (not counter-based), SHA-1, 6 digits, 30 seconds. No account in a new cloud service is required if using an offline authenticator. A current code can be read from the phone while signing in on any compatible browser, including another computer. Wait for the next code if the current one was already used. Keep clocks synchronized. Setup key is not the Gateway password, enrollment code, or six-digit changing code. Recovery codes are eight random 128-bit single-use codes; keep them offline, use only if the authenticator is unavailable. They are not meant for routine login. Resetting a lost authenticator:

```powershell
# With Funnel off and all ProAni containers stopped:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action TotpReset -Account hoa
# Reset only Passkey, retains TOTP:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Reset -Account hoa
```

Server-side TOTP policy: account-specific 160-bit seed, 30-second step, +/-1 window, persisted last accepted step to reject replays, five failed attempts per five minutes per account persisted in state, constant-time comparisons, recovery hashes and atomic state replacement, exact HTTPS Host/Origin, independent session cookie rotated on success. Basic authentication remains required on every request. No new npm dependencies. The private state is stored in the existing ACL-protected `home-runtime\config\passkeys\state.json` and is accessible to the gate and host administrator; TOTP secrets are not end-to-end encrypted or included in ordinary application backup. Keep a protected independent copy or re-enroll if state is lost. Do not add that file, keys or codes to Git. Stopping/restarting gate invalidates existing gate sessions; PHP login is separate. On shared devices use separate browser profiles and log out/close browser sessions. TOTP works without Passkey enrollment and does not replace date/PIN. Never share an account or its codes.

### Verify before tagging v1.0.0

```powershell
Set-Location C:\xampp\htdocs\ProAni
node deploy/passkey-production/policy-test.mjs
node deploy/passkey-production/totp-test.mjs
& C:\xampp\php\php.exe deploy/privacy-notice-test.php
& C:\xampp\php\php.exe deploy/privacy-access-test.php
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Status
# Outputs only current consent status per account, no actual consent records:
Get-Content -Raw .\deploy\privacy-live-check.php | docker exec -i proanihome-web-1 php
```

Expected real consent output: `hoa: ACCEPTED`, `huong: ACCEPTED`, PASS. If PENDING, that individual must open the privacy page, choose for themselves and refresh. Do not submit consent using admin scripts. Test both people's actual factor, browser login, restart persistence, logout, books and media with harmless test data. Test TOTP in an alternative browser, including wrong code rejection and waiting for a fresh code; the Node policy test exercises real HMAC and HTTP against an isolated temporary state but does not prove Windows/HTTPS deployment. Existing Passkey tests use a mock verifier for policy. An earlier real Passkey lab and real production sign-in by one account do not prove both accounts or all browsers. The production release command remains `release-v100.ps1 -Action Finalize` and requires actual browser verification, both consent records, configured Passkey or successfully used TOTP for each account, backup evidence and rights/repository review. Do not finalize if any required check fails. Natural unattended backup, rights and legal compliance retain their documented limitations. Oracle and failover remain deferred.
