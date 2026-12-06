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
