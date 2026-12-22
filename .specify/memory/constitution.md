<!--
Sync Impact Report
- Version change: unversioned scaffold → 1.0.0 (initial ratification)
- Principles established:
  - I. Đọc offline trên Chrome
  - II. Giao diện tập trung vào trải nghiệm đọc
  - III. Hiệu năng với tài liệu lớn
  - IV. Bảo toàn nội dung và hỗ trợ tiếng Việt
  - V. Truy cập tài liệu qua Google Drive trên nhiều máy
- Sections added: Phạm vi sản phẩm và chức năng tham khảo; Quy trình phát triển và kiểm chứng
- Sections removed: None
- Deferred TODOs: None
-->

# ToolReader Constitution

## Core Principles

### I. Đọc offline trên Chrome

- ToolReader PHẢI hoạt động trên trình duyệt Google Chrome và ưu tiên khả năng đọc offline.
- Sau khi ứng dụng và tài liệu cần đọc đã có sẵn trên máy, người dùng PHẢI có thể
  mở lại tài liệu, đọc, thay đổi cài đặt đọc và sử dụng chức năng đổi từ mà không cần Internet.
- Các thao tác đọc và xử lý tài liệu cục bộ KHÔNG ĐƯỢC phụ thuộc vào máy chủ hay tài nguyên
  bên ngoài tại thời điểm đọc.

### II. Giao diện tập trung vào trải nghiệm đọc

- Trang đọc PHẢI có bố cục sạch, dễ đọc, dành phần lớn không gian cho nội dung truyện.
  Các nút điều khiển PHẢI dễ tiếp cận và hạn chế che khuất nội dung.
- Người dùng PHẢI có thể tùy chỉnh giao diện đọc, bao gồm phông chữ hỗ trợ tiếng Việt,
  cỡ chữ, giãn dòng, màu chữ và màu nền. Cài đặt PHẢI được lưu để sử dụng lại.
- Chức năng đổi từ nhanh PHẢI cho phép chọn từ hoặc cụm từ ngay trên trang đọc,
  nhập nội dung thay thế và thấy kết quả mà không phải rời khỏi trang đọc.
  Người dùng PHẢI có thể sửa, xóa quy tắc thay thế và khôi phục nội dung hiển thị ban đầu.
- Thay đổi cài đặt hoặc áp dụng quy tắc thay thế PHẢI giữ vị trí đọc tương ứng.

### III. Hiệu năng với tài liệu lớn

- Việc nhập, giải mã, xử lý và hiển thị tài liệu lớn PHẢI duy trì khả năng phản hồi của
  giao diện. Tài liệu PHẢI được xử lý theo cách hạn chế công việc nặng trên luồng giao diện
  và tránh giữ hoặc dựng đồng thời toàn bộ nội dung khi không cần thiết.
- Luồng mở file, cuộn trang và đổi từ PHẢI được kiểm chứng bằng tài liệu lớn đại diện cho
  nhu cầu sử dụng thực tế, kể cả tài liệu có ảnh nhúng.
- Đặc tả của tính năng liên quan đến hiệu năng PHẢI xác định kích thước tài liệu, môi trường
  Chrome và các ngưỡng đo được cho thời gian mở nội dung đầu tiên, độ phản hồi khi đọc và
  mức sử dụng bộ nhớ. Những ngưỡng này PHẢI được dùng khi nghiệm thu thay đổi.

### IV. Bảo toàn nội dung và hỗ trợ tiếng Việt

- ToolReader PHẢI giữ nguyên tài liệu gốc trong quá trình nhập, đọc và lưu trữ.
  Các quy tắc đổi từ PHẢI tác động vào nội dung hiển thị và có thể hoàn tác.
- Với mỗi định dạng được hỗ trợ có ảnh nhúng, ứng dụng PHẢI bảo toàn dữ liệu ảnh,
  thứ tự và vị trí tương ứng của ảnh trong nội dung khi đọc, mở lại và chuyển giữa các máy.
  Ảnh nhúng PHẢI hiển thị được khi đọc offline.
- File TXT PHẢI hỗ trợ UTF-8 có hoặc không có BOM và các bảng mã tiếng Việt cũ phổ biến,
  bao gồm Windows-1258, TCVN3 (ABC), VNI và VIQR. Văn bản tiếng Việt PHẢI hiển thị đúng dấu.
- Ứng dụng PHẢI hỗ trợ nhận diện bảng mã và cho phép người dùng chọn hoặc đổi bảng mã
  khi kết quả nhận diện chưa chính xác, đồng thời giữ nguyên dữ liệu gốc để giải mã lại.
  Lỗi giải mã hoặc thành phần tài liệu không đọc được PHẢI được báo rõ cho người dùng.

### V. Truy cập tài liệu qua Google Drive trên nhiều máy

- Người dùng PHẢI có thể tải file truyện lên Google Drive từ ToolReader và truy cập lại
  những file đã tải lên từ ToolReader trên các máy tính khác bằng tài khoản được cấp quyền.
- Quá trình tải lên và tải xuống PHẢI bảo toàn tài liệu gốc, bao gồm cả dữ liệu ảnh nhúng.
  Tài liệu đã tải xuống và lưu cục bộ PHẢI đọc được khi ngoại tuyến.
- Việc kết nối Google Drive PHẢI là tùy chọn. Khi mất mạng hoặc gặp lỗi xác thực, truyền file,
  ứng dụng PHẢI thông báo trạng thái rõ ràng, bảo toàn dữ liệu cục bộ và cho phép thử lại.
- ToolReader PHẢI chỉ truy cập các tài liệu Google Drive thuộc phạm vi quyền người dùng
  đã cấp, bảo vệ thông tin xác thực và chỉ tải tài liệu lên theo thao tác hoặc cấu hình
  được người dùng cho phép.

## Phạm vi sản phẩm và chức năng tham khảo

ToolReader là ứng dụng đọc file truyện cá nhân trên Chrome. Mọi tính năng PHẢI phục vụ
nhu cầu đọc, tùy chỉnh nội dung hiển thị, quản lý tài liệu cục bộ hoặc truy cập tài liệu qua
Google Drive. Danh sách định dạng tài liệu và chi tiết đồng bộ PHẢI được xác định trong
đặc tả tính năng phù hợp với các nguyên tắc trên.

Sáng Tác Việt là nguồn tham khảo giới hạn trong ba chức năng:

- Trang đọc truyện và cách tiếp cận điều khiển khi đọc.
- Cài đặt hiển thị văn bản, chẳng hạn cỡ chữ, màu sắc và giãn dòng.
- Đổi từ nhanh, áp dụng cách gọi tên hoặc cụm từ ưa thích khi đọc và quản lý quy tắc thay thế.

Thiết kế của ToolReader PHẢI có giao diện riêng và phù hợp với luồng đọc tài liệu offline.
Phạm vi tham khảo dựa trên [Sáng Tác Việt](https://sangtacviet.vip/) và
[tài liệu hướng dẫn sử dụng](https://sangtacviet.vip/manhtan.pdf).

## Quy trình phát triển và kiểm chứng

- Đặc tả, kế hoạch và công việc triển khai PHẢI chỉ rõ những nguyên tắc liên quan,
  tiêu chí nghiệm thu và cách kiểm chứng trước khi triển khai.
- Các thay đổi liên quan đến nhập, giải mã hoặc hiển thị file PHẢI được kiểm chứng với
  văn bản tiếng Việt Unicode, các bảng mã cũ được hỗ trợ và ảnh nhúng đối với định dạng
  có ảnh. Kiểm chứng PHẢI bao gồm việc bảo toàn nội dung và file gốc.
- Các thay đổi liên quan đến giao diện đọc PHẢI được kiểm chứng trên Chrome, bao gồm
  cài đặt hiển thị, thao tác đổi từ và việc duy trì vị trí đọc khi có thay đổi.
- Các thay đổi liên quan đến lưu trữ và Google Drive PHẢI được kiểm chứng với luồng tải lên,
  mở file trên máy khác, tải xuống, đọc offline và phục hồi sau gián đoạn kết nối.
- Khi thay đổi ảnh hưởng đến hiệu năng hoặc khả năng đọc offline, PHẢI kiểm chứng lại
  các tiêu chí tương ứng bằng tài liệu đại diện trước khi nghiệm thu.

## Governance

- Constitution là chuẩn ưu tiên khi lập đặc tả, lên kế hoạch, triển khai và rà soát ToolReader.
  Mọi thay đổi PHẢI tuân thủ các nguyên tắc liên quan và được đánh giá khi nghiệm thu.
- Mọi sửa đổi constitution PHẢI nêu lý do, tác động đến tính năng và kế hoạch xử lý
  những phần bị ảnh hưởng, đồng thời được chủ dự án phê duyệt.
- Phiên bản tuân theo Semantic Versioning. MAJOR dành cho việc xóa hoặc thay đổi nguyên tắc
  theo hướng không tương thích. MINOR dành cho nguyên tắc mới hoặc mở rộng yêu cầu có ý nghĩa.
  PATCH dành cho chỉnh sửa cách diễn đạt, lỗi chính tả hoặc làm rõ yêu cầu hiện có.
- Khi sửa đổi constitution, PHẢI cập nhật phiên bản và ngày sửa đổi, kiểm tra các đặc tả,
  kế hoạch và công việc chịu ảnh hưởng, đồng thời ghi nhận những điểm cần điều chỉnh.

**Version**: 1.0.0 | **Ratified**: 2026-12-22 | **Last Amended**: 2026-12-22
