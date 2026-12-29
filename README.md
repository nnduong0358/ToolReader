Start tool:
    cd build\ToolReader
    node server.mjs


## Đồng bộ toàn bộ thư viện

1. Mở Google Drive trong ToolReader ở địa chỉ từng dùng để nhập truyện. Với bản phát triển, địa chỉ thường là http://localhost:5173.
2. Dùng đúng tài khoản Google và OAuth Client ID của lần trước. Nếu chưa thiết lập, xem “Thiết lập Google Drive một lần”. Khi dùng cả hai bản, thêm http://localhost:5173 và http://localhost:4173 vào Authorized JavaScript origins của cùng OAuth client.
3. Chọn “Kết nối Google Drive”. Chờ thông báo đồng bộ xong rồi kết nối trên bản còn lại. Thư viện cục bộ của hai cổng vẫn tách biệt.

Khi kết nối, toàn bộ truyện đã nhập xong sẽ tự tải lên tài khoản đã chọn. ToolReader kiểm tra truyện mới khi nhập xong, khi trở lại ứng dụng, khi có mạng và mỗi phút khi trang đang hiển thị. Để bảo đảm tiến độ đọc đã lên Drive trước khi đóng trang, chọn “Đồng bộ ngay”. Mở truyện chỉ có trên Drive để tải về đọc ngoại tuyến.

Trình duyệt nhớ Client ID công khai. Với localhost, các cổng trong cùng hồ sơ trình duyệt dùng chung ID này nếu cookie được bật và cổng mới chưa lưu ID khác. Không đổi giữa localhost và 127.0.0.1. Dùng “Đổi Client ID” nếu cần. Tải lại trang trong cùng tab sẽ tự khôi phục phiên Google nếu phiên còn hạn. Phiên được mã hóa trong sessionStorage của tab. Khi hết hạn, bị thu hồi quyền hoặc ngắt kết nối, cần bấm kết nối lại. Dùng “Ngắt kết nối” trước khi rời máy dùng chung.

## Quyền riêng tư trên Drive

- Cập nhật ToolReader trên mọi thiết bị trước khi đồng bộ. Bản cũ có thể tiếp tục tải lên tệp chưa mã hóa.
- Truyện mới và nhật ký mới được mã hóa AES-256-GCM trên máy trước khi tải lên. Tên hiển thị trên Drive là chuỗi ngẫu nhiên đuôi .bin. Tên thật chỉ hiện sau khi giải mã trong ToolReader. Số lượng, thời gian và dung lượng tệp vẫn có thể quan sát được.
- Khóa nằm trong vùng appDataFolder ẩn của ứng dụng trên Google Drive. Cần cùng tài khoản và cùng ứng dụng Google để đọc trên máy khác. Người truy cập được tài khoản qua ToolReader có thể đọc truyện. Không xóa dữ liệu ứng dụng ẩn. Hãy giữ một bản sao lưu riêng ở nơi an toàn.
- Với tệp cũ do ToolReader tải lên, kết nối Drive và chờ đồng bộ. ToolReader tạo bản mã hóa, tải lại để kiểm tra, sau đó hiện “Chuyển bản cũ vào Thùng rác”. Chỉ bấm xác nhận sau khi kiểm tra. Cần đủ dung lượng để giữ cả hai bản trong thời gian chuyển đổi.
- Tên bản cũ có thể vẫn hiện trong Thùng rác hoặc nhật ký hoạt động của Drive. Nhật ký đồng bộ cũ trong vùng ẩn, thư viện trên máy, ZIP sao lưu thủ công và tệp tự đưa lên Drive không được mã hóa bởi tính năng này.

## Quản lý truyện

- Trong Thư viện, bấm ⋯ trên bìa. “Gỡ bản cục bộ” giải phóng dung lượng của truyện đã đồng bộ. Với truyện chưa đồng bộ, “Xóa khỏi thư viện” xóa ngay bản trên máy cùng dữ liệu đọc của truyện đó.
- Trong Google Drive → Thư viện trên Drive, chọn “Xóa trên Drive” và xác nhận. Tệp gốc và các gói nội dung của truyện sẽ chuyển vào Thùng rác Drive. Bản đã tải về máy và nhật ký đồng bộ được giữ lại.
