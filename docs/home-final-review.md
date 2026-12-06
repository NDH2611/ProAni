# Home Server nghiệm thu trước Oracle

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
