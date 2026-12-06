# Điều kiện phát hành

Home Server đang ở mức pilot. Không xác nhận hoàn tất pháp lý hoặc bảo mật sản xuất.

- [x] Docker fixture: hai tài khoản, cookie Secure/HttpOnly/Strict, CSRF, ảnh nguyên byte (18/18 theo log Windows).
- [x] HTTPS, chuyển hướng Cloudflare 302, guest Funnel 401 theo log Windows.
- [x] Backup tăng dần fixture (12/12 theo log Windows).
- [ ] Backup Docker thật và xác minh snapshot mới. Không dựa vào marker đơn thuần.
- [ ] Phục hồi DB và media vào môi trường cách ly từ snapshot thật; đối chiếu số bản ghi và ảnh.
- [ ] Lịch backup chạy được trong điều kiện máy rảnh, nguồn AC; kiểm tra LastTaskResult và ngày backup mới nhất.
- [ ] Passkey/WebAuthn hoặc cơ chế MFA được kiểm thử; rotation/revocation token. Basic token 256 bit không phải MFA.
- [ ] Kiểm tra giới hạn dung lượng thực tế, tài nguyên toàn máy và tốc độ tải ảnh.
- [ ] Quét bí mật trong source và toàn bộ lịch sử Git; không đưa log, token, dữ liệu thật lên repo public. Kiểm tra thủ công kết quả công cụ quét; nếu phát hiện bí mật phải thu hồi/đổi trước.
- [ ] Xác minh giấy phép từng asset và quyền phân phối. `tests/audit-assets.ps1` chỉ lập danh sách, không chứng minh giấy phép. Thay hoặc gỡ asset không rõ quyền trước khi chia sẻ repo/website.
- [ ] Quyền riêng tư: đồng ý rõ ràng, mục đích, thời hạn lưu, xuất dữ liệu, xử lý yêu cầu xóa/rút lại đồng ý và bản backup. API hiện ghi nhận yêu cầu, chưa tự thực thi xóa. Rà soát quy định Việt Nam hiện hành trước phát hành.
- [ ] Oracle: xác nhận tài nguyên miễn phí, dung lượng, ARM64, quyền truy cập file Linux, HTTPS và phục hồi trên cloud. Chỉ một nguồn ghi; không chạy hai server ghi song song. Redirect Cloudflare không tự failover và không giữ origin cho Passkey.

Nếu chưa hoàn tất các mục bảo mật/quyền riêng tư, tắt Funnel khi không thực hiện thử nghiệm có kiểm soát. Không tải thêm ảnh riêng tư. Không cam kết dịch vụ miễn phí vĩnh viễn.
