# ProAni

ProAni là website cá nhân cho hai tài khoản, gồm tranh, nhật ký, album, bản ghi giọng nói và cây điều ước Wish. Giao diện dùng HTML, CSS và JavaScript. API dùng PHP và MariaDB. Docker Compose chạy các dịch vụ trên Home Server, còn dữ liệu riêng tư nằm ngoài Git.

## Tính năng và phiên bản

- Sau khi máy chủ xác nhận PIN riêng, màn hình laptop chuyển qua đường hầm ánh sáng hồng, tím và vàng kem trong khoảng 2,3 giây rồi mở màn hình chọn nội dung. Hiệu ứng được bỏ qua khi bật giảm chuyển động hoặc tắt hiệu ứng trong ProAni.

- Cửa đăng nhập có ổ khóa trái tim, xích vàng neo vào hai bên tường và vòng ma pháp ProAni. Sau khi xác thực, chìa bay vào, xoay thẳng theo trục lỗ khóa, cắm hết rồi mới vặn. Cạnh kim loại vẫn thấy khi chìa nhìn nghiêng.
- Hai cánh cửa che đuốc khi mở. Cảnh phía sau cửa xoáy vào tâm hồng trên nền trời sao. Chế độ giảm chuyển động chuyển trang ngay sau khi xác thực.
- Đăng nhập Gateway bằng mã Google Authenticator sáu số của từng người. Sau khi qua cổng, ứng dụng vẫn kiểm tra ngày gặp, PIN và quyền truy cập nội dung chia sẻ.

### Cây điều ước Wish

- Chọn màu giấy, viết lời ước hoặc thêm ảnh. Có thể treo tim trống. Chọn **Gấp nhanh** hoặc chơi **Minigame gấp tim** theo 38 bước, rồi bấm **Treo điều ước**.
- Bấm tim trên dây để mở hai cánh. Dải giấy trên dây hiện ảnh và chữ thu nhỏ. Hộp điều ước cho phép sửa nội dung, xem ảnh gốc hoặc xóa ảnh bằng nút **×** ở góc trên bên phải.
- Bấm **Tâm nguyện đã được thực hiện!** để gỡ tim, rồi bấm **Lưu nội dung** để đồng bộ thay đổi với tài khoản còn lại.

### Occasion Tết

- Tết Đinh Mùi mở lúc **00:00 ngày 06/02/2027**, giờ Việt Nam. Đồng hồ cát dùng mốc tuyệt đối do máy chủ cung cấp. Sau khi Docker khởi động lại, trang tính thời gian còn lại theo đồng hồ hệ thống đã đồng bộ của Windows.
- Mỗi tài khoản nhận thưởng một lần, bằng cách nhận chắc **250.000 vnđ** hoặc mở một trong chín bao. Mỗi lượt tráo thủ công có xác suất độc lập **1/3** xuất hiện bao Secret **599.000 vnđ**, tối đa chín lượt. Đăng nhập lại vẫn thấy kết quả đã lưu trong MariaDB.
- Sau khi nhận thưởng, nút **Countdown Tết năm sau** đếm đến mùng 1 Tết gần nhất kể từ Tết 2028. Máy chủ tính mùng 1 theo lịch âm Việt Nam và chuyển sang kỳ tiếp theo lúc 00:00 giờ Việt Nam. Người chơi vẫn có thể xem lại kết quả lì xì đã lưu.

### Occasion Music

- Bấm ô ảnh bìa trên máy phát để mở **Danh sách phát**. Tại đó có thể thêm nhạc, sửa tên ngay trong dòng bài hát, thay ảnh bìa và đổi thứ tự. Hai tài khoản dùng chung danh sách. Khi hết bài, máy phát chuyển sang bài tiếp theo theo thứ tự đã lưu.
- Máy phát có một nút phát hoặc tạm dừng. Khi phát, kim đầu trái tim hạ xuống rãnh giữa và đĩa quay. Trái tim hạt hồng và đế sao phản ứng theo âm thanh.
- Tải MP3, MP4 hoặc M4A tối đa 100 MiB mỗi tệp. Docker Home dùng FFmpeg để lưu phần âm thanh AAC của MP4 hoặc M4A. Có thể thêm ảnh PNG, JPEG hoặc WebP.
- Home lưu nhạc và ảnh bìa trong kho mã hóa `C:\xampp\proani-private\home-runtime\private\media`. Danh sách và thứ tự bài hát được lưu trong MariaDB, cùng với cơ chế sao lưu hiện tại. Có thể xóa bản gốc trên thiết bị sau khi thấy bài trong danh sách và phát thử thành công.

### Lịch sử phiên bản

| Phiên bản | Thay đổi chính | Tài liệu theo phiên bản |
|---|---|---|
| v1.0.8 | Occasion Music với playlist dùng chung, ảnh bìa, máy phát đĩa và trái tim hạt theo nhạc. | [Ghi chú v1.0.8](docs/releases/v1.0.8.md) |
| v1.0.7.4 | Thu hẹp eo kính và làm rõ dòng cát chảy ở cổ đồng hồ. | [Ghi chú v1.0.7.4](docs/releases/v1.0.7.4.md) |
| v1.0.7.3 | Bo hẹp cổ đồng hồ và nối cát ở ngăn trên với dòng cát chảy. | [Ghi chú v1.0.7.3](docs/releases/v1.0.7.3.md) |
| v1.0.7.2 | Đồng hồ cát thủy tinh liền khối với cát vàng chuyển theo thời gian còn lại. | [Ghi chú v1.0.7.2](docs/releases/v1.0.7.2.md) |
| v1.0.7.1 | Đặt hạn chọn dưới hai nút thao tác ở màn chọn bao lì xì. | [Ghi chú v1.0.7.1](docs/releases/v1.0.7.1.md) |
| v1.0.7 | Hai mốc 72 giờ để bấm nhận và chọn lì xì, tự quay lại countdown nếu hết hạn. | [Ghi chú v1.0.7](docs/releases/v1.0.7.md) |
| v1.0.6.8 | Hai tài khoản xem chung lịch sử lì xì và lưu riêng lựa chọn quay lại countdown. | [Ghi chú v1.0.6.8](docs/releases/v1.0.6.8.md) |
| v1.0.6.7 | Đồng hồ chỉ hiện thời gian và mở lịch sử lì xì ngay tại màn countdown. | [Ghi chú v1.0.6.7](docs/releases/v1.0.6.7.md) |
| v1.0.6.6 | Countdown Tết tự tính mùng 1 và chuyển sang năm kế tiếp khi đến giao thừa. | [Ghi chú v1.0.6.6](docs/releases/v1.0.6.6.md) |
| v1.0.6.5 | Chừa khoảng trống giữa hàng phong ấn và nắp lì xì khi mở. | [Ghi chú v1.0.6.5](docs/releases/v1.0.6.5.md) |
| v1.0.6.4 | Chín phong ấn bay lên xếp thành câu chúc dưới pháo hoa trước khi từng bao mở. | [Ghi chú v1.0.6.4](docs/releases/v1.0.6.4.md) |
| v1.0.6.3 | Cắt miệng chữ V trên bao kết quả cuối để hiện tờ tiền bên trong. | [Ghi chú v1.0.6.3](docs/releases/v1.0.6.3.md) |
| v1.0.6.2 | Giấy tiền hiện trong miệng bao chữ V, pháo hoa giữ nhịp lúc tráo và hai lựa chọn nhận lì xì được căn lại. | [Ghi chú v1.0.6.2](docs/releases/v1.0.6.2.md) |
| v1.0.6.1 | Cát giảm theo tỷ lệ thời gian còn lại, chỉnh giấy tiền của tám bao đối chiếu và sửa build Docker Home. | [Ghi chú v1.0.6.1](docs/releases/v1.0.6.1.md) |
| v1.0.6 | Occasion Tết, đồng hồ cát giao thừa, chín bao lì xì và kết quả lưu theo tài khoản. | [Ghi chú v1.0.6](docs/releases/v1.0.6.md) |
| v1.0.5.2 | Hoàn thiện 38 bước gấp tim, hiệu ứng lật và bóng theo lớp giấy. Căn thanh nút Wish ngang hàng với Tranh và Nhật ký. | [Ghi chú v1.0.5.2](docs/releases/v1.0.5.2.md) |
| v1.0.5.1 | Ra mắt Wish với tim giấy tương tác, chế độ gấp nhanh và minigame, ảnh và lời ước dùng chung. | [Ghi chú v1.0.5.1](docs/releases/v1.0.5.1.md) |
| v1.0.4 | Thêm hiệu ứng đường hầm ánh sáng sau khi xác nhận PIN, rồi mở màn hình chọn nội dung. | [Ghi chú v1.0.4](docs/releases/v1.0.4.md) |
| v1.0.3 | Cửa đăng nhập có xích, vòng ma pháp, chìa khóa xoay theo trục lỗ khóa và hiệu ứng xoáy trên nền sao. | [Ghi chú v1.0.3](docs/releases/v1.0.3.md) |
| v1.0.2 | Gộp về một cửa đăng nhập bằng Google Authenticator sáu số. Sửa lỗi khóa khi tải ảnh và bản ghi âm. | [Ghi chú v1.0.2](docs/releases/v1.0.2.md) |
| v1.0.1 | Bổ sung Full Security, Quick Access, Passkey, Google Authenticator và xác nhận qua QR. | [README tại tag v1.0.1](https://github.com/NDH2611/ProAni/blob/v1.0.1/README.md) |
| v1.0.0 | Phát hành Home Server với Gateway dùng Basic token, PHP API, MariaDB và kho media mã hóa. | [README tại tag v1.0.0](https://github.com/NDH2611/ProAni/blob/v1.0.0/README.md) |

[GitHub Releases](https://github.com/NDH2611/ProAni/releases) lưu các bản đã phát hành. Bản v1.0.1 có Git tag và README riêng theo tag.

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

## Cấu trúc mã nguồn

| Đường dẫn | Vai trò |
|---|---|
| [`index.html`](index.html), [`assets/`](assets/) | Giao diện ứng dụng, màn hình đăng nhập, các dịp, giao diện sách và media |
| [`memory-link.js`](assets/js/memory-link.js), [`memory-link.css`](assets/css/memory-link.css) | Hiệu ứng chuyển cảnh sau khi xác nhận PIN |
| [`wish-tree.js`](assets/js/wish-tree.js), [`wish-tree.css`](assets/css/wish-tree.css) | Cây điều ước, luồng gấp tim và tương tác mở giấy |
| [`api/`](api/) | Xác thực phiên ứng dụng, quyền dữ liệu chia sẻ và API nội dung |
| [`database/`](database/) | Schema và các bước nâng cấp MariaDB |
| [`deploy/passkey-production/`](deploy/passkey-production/) | Cửa đăng nhập và xác thực mã TOTP của Gateway |
| [`deploy/`](deploy/) | Docker Compose, Cloudflare Worker, công cụ vận hành và sao lưu |
| [`tests/`](tests/), [`docs/`](docs/) | Kiểm thử chức năng và tài liệu vận hành |

## Chạy trên Home Server

Cần Windows, Git, PowerShell, Docker Desktop có Docker Compose hỗ trợ `!reset` và Tailscale nếu dùng HTTPS từ bên ngoài. Node.js 22 dùng cho kiểm thử Gateway và công cụ quản trị mã Authenticator trên Windows. Các lệnh bên dưới dành cho runtime Home đã thiết lập. Nếu đây là lần đầu thiết lập hoặc bạn đang chuyển từ XAMPP, dùng quy trình chuẩn bị từ bản backup đã xác minh. [Cài đặt và vận hành Home](docs/home-operations.md#thiết-lập-lần-đầu)

Mở Docker Desktop, dừng Apache XAMPP nếu đang chạy, rồi mở PowerShell tại thư mục repository.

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

### Cập nhật và kiểm tra phiên bản

Dừng Funnel và Home trước, rồi kiểm tra `git status --short`. Khi working tree sạch, cập nhật nhánh `main` bằng `git pull --ff-only`, sau đó chạy lại Home. `git describe --tags --always` cho biết tag hoặc commit đang checkout. File [`VERSION`](VERSION) ghi số phiên bản của mã nguồn.

### Google Authenticator

Nếu cần đổi khóa cho một tài khoản, dừng Funnel và Home trước. Chạy lệnh sau với `hoa` hoặc `huong`, rồi nhập khóa mới vào Google Authenticator của đúng tài khoản.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action TotpReset -Account hoa
```

Google Authenticator dùng mã theo thời gian, sáu chữ số, chu kỳ 30 giây. Giữ khóa thiết lập, PIN và dữ liệu cá nhân ngoài repository. Hai tài khoản tự thực hiện thao tác đồng ý chia sẻ trên trang Quyền riêng tư. [Vận hành quyền riêng tư](docs/privacy-operations.md)

## Sao lưu và quyền riêng tư

Home lưu snapshot mã hóa ngoài thư mục website. Có thể bật lịch bằng `-Action ConfigureBackup`. Lịch chỉ thử chạy khi đủ điều kiện, nên kiểm tra thời điểm bản sao gần nhất và giữ thêm bản sao độc lập. Khi phục hồi, dùng runtime riêng và kiểm tra dữ liệu trước khi chuyển nguồn ghi. [Sao lưu và phục hồi](docs/backup-and-release.md)

Google Authenticator bảo vệ Gateway. Phiên đăng nhập và kiểm tra quyền chia sẻ đặt tại ứng dụng. Media được mã hóa phía máy chủ. Hai tài khoản quản lý đồng ý chia sẻ từ trang Quyền riêng tư. Repository hiện chưa có giấy phép chung. Quyền sử dụng được theo dõi theo từng tài nguyên trong [bảng đối chiếu quyền tài nguyên](docs/asset-rights.csv).

## Kiểm thử

Chạy tại thư mục gốc bằng Node.js. Nếu đã cài PHP có Sodium và Fileinfo, có thể chạy thêm bài kiểm thử media.

```powershell
node .\deploy\passkey-production\policy-test.mjs
node .\deploy\passkey-production\totp-test.mjs
php .\tests\media-unit.php
php .\tests\tet-unit.php
```

Trên Home Server, thử đăng nhập qua link HTTPS bằng từng tài khoản và tải thử một ảnh cùng một đoạn voice. Khi khách chưa có phiên Gateway, yêu cầu trang được chuyển về cửa đăng nhập và yêu cầu API bị từ chối. Khi phục hồi dữ liệu, dùng runtime riêng để kiểm tra trước khi chuyển sang nguồn ghi mới.

## Xử lý lỗi

| Triệu chứng | Kiểm tra |
|---|---|
| URL localhost trả HTTP 401 | Gateway giới hạn theo hostname. Dùng link HTTPS của Home để thử đăng nhập. |
| Mã Authenticator bị từ chối | Chọn đúng tài khoản, bật tự động đồng bộ giờ và dùng mã mới nếu mã hiện tại đã dùng. |
| Docker Hub trả lỗi khi tải PHP hoặc Node | Xem lỗi build trong Docker Desktop. Giữ lại image và volume hiện có. |
| Sao lưu lịch chưa có bản mới | Kiểm tra thời điểm snapshot gần nhất và điều kiện Docker, lịch Windows và trạng thái web/gate. |

## Tài liệu

- [Vận hành Home Server](docs/home-operations.md)
- [Sao lưu và phát hành](docs/backup-and-release.md)
- [Quản lý vòng đời media](docs/media-lifecycle.md)
- [Nguồn tài nguyên hiệu ứng](docs/ANIMATION-SOURCES.txt) và [đối chiếu quyền tài nguyên](docs/asset-rights.csv)

Xem [lịch sử triển khai trước v1.0.3](https://github.com/NDH2611/ProAni/blob/v1.0.2/README.md) để tra các mốc thử nghiệm cũ.
