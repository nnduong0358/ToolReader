# Feature Specification: ToolReader – Đọc truyện offline đa định dạng

**Feature Branch**: Chưa tạo nhánh Git

**Created**: 2026-12-22

**Status**: Draft

**Input**: Người dùng chấp thuận toàn bộ đề xuất ToolReader về thư viện cá nhân, giao diện đọc,
đổi từ nhanh, hiệu năng, đồng bộ Google Drive và sao lưu. Bổ sung hỗ trợ TXT, DOC, DOCX, PDF,
EPUB, Markdown và các định dạng khác, giữ thứ tự chữ và ảnh, nhận diện bảng mã tiếng Việt và
chữ Hán, nhận diện chương, lưu vị trí đọc và file gần đây, phóng to ảnh và đặt số từ mỗi trang.
Bổ sung trong bước lập kế hoạch: giao diện thích ứng điện thoại và máy tính bảng, kiến trúc nội dung thống nhất.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Mở và đọc truyện TXT offline (Priority: P1)

Là người đọc, tôi muốn mở một file TXT trong Chrome, kể cả khi không có mạng, để đọc truyện
với tiếng Việt hoặc chữ Hán hiển thị đúng và không bị gián đoạn khi file lớn.

**Why this priority**: Đọc TXT offline đúng bảng mã là chức năng cốt lõi của ToolReader.

**Independent Test**: Sau khi ToolReader sẵn sàng hoạt động offline, ngắt mạng, nhập file TXT
Unicode và các bảng mã cũ, đọc, cuộn và mở lại ứng dụng.

**Acceptance Scenarios**:

1. **Given** ToolReader đã sẵn sàng offline, **When** chọn hoặc kéo thả file TXT từ máy,
   **Then** nội dung đọc được hiển thị và file được lưu trong thư viện cục bộ.
2. **Given** các file TXT dùng UTF-8, Windows-1258, TCVN3, VNI, VIQR hoặc bảng mã chữ Hán,
   **When** nhập từng file, **Then** hệ thống nhận diện bảng mã, hiển thị nội dung và cho phép
   chọn lại bảng mã nếu kết quả chưa chính xác.
3. **Given** tài liệu TXT dung lượng 50 MiB, **When** mở và cuộn trong lúc ứng dụng xử lý,
   **Then** người dùng có thể đọc nội dung đã sẵn sàng, dùng nút điều khiển và theo dõi trạng
   thái tải theo các ngưỡng hiệu năng tại SC-001 đến SC-003.
4. **Given** tài liệu đã lưu cục bộ, **When** đóng Chrome rồi mở lại ToolReader trong trạng thái
   offline, **Then** tài liệu vẫn đọc được tại vị trí đã lưu.

---

### User Story 2 - Đọc theo chương và tùy chỉnh trang đọc (Priority: P1)

Là người đọc, tôi muốn có trang đọc sạch và dễ tùy chỉnh, tự nhận diện chương, tìm kiếm,
đánh dấu và lựa chọn cách cuộn hoặc phân trang theo số từ mình đặt.

**Why this priority**: Đây là trải nghiệm người dùng sử dụng trong suốt thời gian đọc truyện.

**Independent Test**: Nhập truyện chứa nhiều tiêu đề chương, thay đổi giao diện và chế độ đọc,
điều hướng, đánh dấu và mở lại để kiểm tra cài đặt và vị trí.

**Acceptance Scenarios**:

1. **Given** truyện có tiêu đề trên dòng riêng như `Chương 1`, `Chapter 2` hoặc `第3章`,
   **When** mở tài liệu, **Then** mục lục hiển thị đúng thứ tự và có thể đi tới từng chương.
2. **Given** truyện không có mục lục hoặc tiêu đề chương phù hợp, **When** đọc,
   **Then** toàn bộ nội dung vẫn có thể cuộn, phân trang, tìm kiếm và đánh dấu.
3. **Given** đang đọc giữa một chương, **When** chỉnh phông chữ, cỡ chữ, giãn dòng,
   độ rộng, căn chỉnh, màu chữ hoặc chọn nền sáng, tối, sepia, **Then** thay đổi có hiệu lực,
   vị trí nội dung tương ứng được giữ và cài đặt được lưu cho lần mở sau.
4. **Given** truyện có văn bản có thể dàn lại, **When** chọn phân trang và đặt 500 từ/trang,
   **Then** các trang được chia theo số từ, điều hướng trước/sau được và không mất hoặc lặp nội dung.
   Khi đổi số từ/trang hoặc chuyển về cuộn liên tục, vị trí đọc tương ứng được giữ.
5. **Given** truyện đã mở, **When** tìm một cụm từ, chuyển giữa các kết quả hoặc mở một dấu
   trang đã lưu, **Then** ứng dụng đưa người đọc tới đúng đoạn nội dung và làm rõ vị trí đích.
6. **Given** đang đọc, **When** bật toàn màn hình hoặc ẩn thanh công cụ,
   **Then** vùng đọc được mở rộng và người dùng vẫn có thể gọi lại các điều khiển.
7. **Given** truyện đã sẵn sàng trên điện thoại hoặc máy tính bảng, **When** mở trên Chrome,
   đổi hướng màn hình, chạm vào điều khiển, chọn chữ hoặc phóng to ảnh, **Then** vùng đọc và
   cài đặt thích ứng độ rộng, không tràn ngang ngoài vùng ảnh được chủ động phóng to hoặc trang PDF,
   thao tác chạm hoạt động và vị trí đọc tương ứng được giữ.

---

### User Story 3 - Đổi từ nhanh và quản lý từ điển (Priority: P1)

Là người đọc, tôi muốn chọn ngay tên hoặc cụm từ trên trang đọc để đổi theo cách gọi ưa thích,
áp dụng cho cả truyện hoặc nhiều truyện, và có thể xem lại nội dung gốc.

**Why this priority**: Đây là chức năng khác biệt đã được xác định trong phạm vi tham khảo Sáng Tác Việt.

**Independent Test**: Mở truyện có một tên xuất hiện nhiều lần, tạo quy tắc thay thế bằng thao tác
chọn từ, kiểm tra các lần xuất hiện, phạm vi áp dụng, hoàn tác và nhập/xuất từ điển khi offline.

**Acceptance Scenarios**:

1. **Given** cụm từ `Diệp Phàm` xuất hiện nhiều lần, **When** chọn cụm từ và lưu quy tắc
   đổi thành `Ye Fan` cho truyện hiện tại, **Then** toàn bộ các lần khớp trong truyện được
   hiển thị theo nội dung thay thế, kể cả phần được mở sau, và vị trí đọc được giữ.
2. **Given** hai truyện có cùng cụm từ, **When** tạo quy tắc riêng cho một truyện,
   **Then** truyện còn lại giữ nội dung ban đầu. Một quy tắc dùng chung được áp dụng cho
   các truyện đã bật từ điển chung.
3. **Given** một cụm từ có quy tắc chung và quy tắc riêng, **When** cả hai đang bật,
   **Then** quy tắc riêng được ưu tiên và kết quả ổn định sau khi mở lại.
4. **Given** quy tắc đã lưu, **When** sửa, tắt, xóa, hoàn tác hoặc bật chế độ xem gốc,
   **Then** nội dung hiển thị cập nhật tương ứng, nguồn tài liệu được bảo toàn.
5. **Given** có từ điển đã xuất, **When** nhập lại khi offline, **Then** người đọc có thể
   xem trước các quy tắc, xử lý trùng/xung đột và sử dụng lại các quy tắc đã chọn.

---

### User Story 4 - Đọc truyện đa định dạng và ảnh nhúng (Priority: P2)

Là người đọc, tôi muốn mở truyện DOC, DOCX, PDF, EPUB, MD và HTML, xem chữ lẫn ảnh theo
thứ tự của tài liệu, kể cả khi đang offline và khi phóng to ảnh.

**Why this priority**: Truyện được lưu dưới nhiều định dạng, bao gồm tài liệu có minh họa.

**Independent Test**: Nhập bộ tài liệu đại diện của từng định dạng với ảnh ở đầu, giữa, cuối,
tiêu đề chương và đoạn văn đã biết. Đọc trên Chrome khi offline, đối chiếu thứ tự và phóng to ảnh.

**Acceptance Scenarios**:

1. **Given** DOC, DOCX, EPUB, MD hoặc HTML có tiêu đề, văn bản và ảnh nhúng hoặc tập ảnh đi kèm
   đã được người dùng cung cấp, **When** mở file, **Then** các phần nội dung xuất hiện đúng thứ
   tự, ảnh hiển thị trực tiếp tại vị trí tương ứng và mục lục có thể dùng để điều hướng.
2. **Given** một ảnh nhúng đang hiển thị, **When** click ảnh, **Then** ảnh được mở ở chế độ
   phóng to, có thể thu phóng và đóng để trở về đúng vị trí ban đầu.
3. **Given** tài liệu PDF, **When** mở trong chế độ trang gốc, **Then** số trang, bố cục,
   chữ và ảnh trong mỗi trang được giữ. Người đọc có thể zoom, chuyển trang và khôi phục trang
   đang đọc sau khi đóng ứng dụng.
4. **Given** PDF có văn bản và thứ tự đọc xác định được, **When** chọn chế độ đọc văn bản,
   **Then** người dùng có thể tùy chỉnh chữ, chọn số từ/trang, tìm kiếm và đổi từ, với nội dung
   và ảnh theo thứ tự đọc. Nếu không xác định được thứ tự đọc đáng tin cậy, ứng dụng cung cấp
   chế độ trang gốc và thông báo giới hạn của chế độ văn bản.
5. **Given** PDF chỉ gồm ảnh quét, **When** mở, **Then** các trang ảnh vẫn đọc và phóng to được,
   vị trí đọc được lưu và ứng dụng thông báo các chức năng cần văn bản nhận diện chưa khả dụng.
6. **Given** có ảnh nhúng trong tài liệu dung lượng lớn, **When** mở và đọc offline,
   **Then** ảnh tiếp tục hiển thị đầy đủ tại vị trí tương ứng theo các ngưỡng SC-001 đến SC-003.

---

### User Story 5 - Quản lý thư viện cá nhân (Priority: P2)

Là người đọc có nhiều file truyện, tôi muốn có thư viện tìm kiếm được, phân loại, sắp xếp,
xem file gần đây và tiến độ để nhanh chóng đọc tiếp hoặc quản lý dung lượng cục bộ.

**Why this priority**: Khi thư viện tăng lên, việc tìm và mở lại từng file thủ công trở nên bất tiện.

**Independent Test**: Nhập nhiều truyện, chỉnh tên hiển thị và phân loại, đọc một phần từng truyện,
đóng/mở lại, tìm kiếm, sắp xếp, kiểm tra lịch sử và gỡ bản cục bộ.

**Acceptance Scenarios**:

1. **Given** nhiều file truyện, **When** nhập cùng lúc hoặc lần lượt,
   **Then** mỗi file thành một mục trong thư viện với tên, định dạng và trạng thái đọc rõ ràng.
2. **Given** thư viện đã có truyện, **When** tìm theo tên, lọc theo nhóm hoặc định dạng,
   hoặc sắp xếp theo tên, lần mở gần nhất hay tiến độ, **Then** danh sách phản ánh đúng lựa chọn.
3. **Given** đã đọc một phần và mở nhiều truyện, **When** mở lại ToolReader,
   **Then** danh sách gần đây được sắp theo lần mở gần nhất, hiển thị tiến độ và mở tiếp tại vị trí đã lưu.
4. **Given** có hai file cùng tên nhưng khác nội dung, **When** nhập cả hai, **Then** chúng
   được nhận biết riêng biệt. Nếu là cùng nội dung, ứng dụng thông báo đã có trong thư viện
   và cho phép mở mục hiện có hoặc giữ một bản độc lập.
5. **Given** muốn giải phóng dung lượng, **When** yêu cầu xóa bản truyện trong thư viện,
   **Then** người dùng thấy phạm vi ảnh hưởng và xác nhận trước khi xóa. File gốc bên ngoài
   ToolReader và bản trên Drive vẫn được bảo toàn khi chỉ xóa bản cục bộ.

---

### User Story 6 - Đọc tiếp trên máy khác qua Google Drive (Priority: P2)

Là người đọc sử dụng nhiều máy tính, tôi muốn lưu truyện lên Google Drive để mở lại thư viện,
tiếp tục tại vị trí đã đọc và dùng các cài đặt, từ điển, dấu trang của mình.

**Why this priority**: Truy cập xuyên thiết bị là yêu cầu sản phẩm. Thư viện cục bộ vẫn có thể sử dụng
độc lập khi chưa kết nối Drive.

**Independent Test**: Trên máy A, kết nối Drive, tải truyện và dữ liệu đọc đã chọn. Trên máy B với
một hồ sơ Chrome độc lập, kết nối cùng tài khoản, tải truyện, đọc offline và kiểm tra đồng bộ lại.

**Acceptance Scenarios**:

1. **Given** chưa kết nối Google Drive, **When** dùng ToolReader offline,
   **Then** toàn bộ chức năng đọc, thư viện, cài đặt và đổi từ cục bộ vẫn hoạt động.
2. **Given** đã cấp quyền Drive trên máy A, **When** chọn tải truyện lên,
   **Then** file được lưu nguyên vẹn, trạng thái đồng bộ hiển thị và mục truyện có thể được tìm thấy
   trên máy B khi kết nối cùng tài khoản được cấp quyền.
3. **Given** máy A đã đồng bộ vị trí đọc, cài đặt, dấu trang, từ điển và thông tin thư viện,
   **When** đồng bộ trên máy B, **Then** các dữ liệu tương ứng được phục hồi và truyện mở tiếp ở
   vị trí đã lưu. File được chọn tải xuống có thể đọc lại khi mất mạng.
4. **Given** hai máy đã sửa cùng một quy tắc thay thế, dấu trang, cài đặt hoặc vị trí đọc khi offline,
   **When** cả hai trở lại online, **Then** các thay đổi độc lập được hợp nhất và ứng dụng hiển thị
   lựa chọn xử lý khi hai thay đổi của cùng mục xung đột, giữ cả hai giá trị cho tới khi giải quyết.
5. **Given** đang tải file hoặc đồng bộ, **When** mất mạng, hết quyền hoặc Drive báo lỗi,
   **Then** dữ liệu cục bộ còn nguyên, trạng thái lỗi được thông báo và người dùng có thể thử lại.
   Thử lại cùng thao tác không tạo thêm bản trùng ngoài ý muốn.

---

### User Story 7 - Sao lưu và khôi phục dữ liệu thư viện (Priority: P3)

Là người đọc, tôi muốn có bản sao lưu để chuyển dữ liệu sang hồ sơ Chrome mới hoặc phục hồi
sau khi dữ liệu ứng dụng bị mất.

**Why this priority**: Giúp bảo toàn công sức tùy chỉnh và tổ chức thư viện trong thời gian dài.

**Independent Test**: Xuất bản sao lưu với file truyện và dữ liệu đọc, nhập vào một hồ sơ Chrome
mới trong trạng thái offline và đối chiếu dữ liệu.

**Acceptance Scenarios**:

1. **Given** có truyện, tiến độ, cài đặt, lịch sử đọc, nhóm, dấu trang và từ điển,
   **When** xuất toàn bộ bản sao lưu có kèm file gốc và nhập trên hồ sơ mới,
   **Then** thư viện, file truyện, ảnh nhúng và dữ liệu đọc được khôi phục đầy đủ.
2. **Given** chọn sao lưu chỉ dữ liệu thư viện, **When** nhập trên hồ sơ đã có file tương ứng,
   **Then** dữ liệu đọc được ghép với đúng tài liệu. Với file còn thiếu, ứng dụng chỉ rõ
   trạng thái và cho phép người dùng bổ sung đúng file gốc.
3. **Given** hồ sơ đích đã có dữ liệu hoặc bản sao lưu không hợp lệ,
   **When** nhập, **Then** ứng dụng cho biết các mục sẽ được phục hồi, cho phép giải quyết
   xung đột và giữ dữ liệu đích nếu việc nhập thất bại.

---

### User Story 8 - Mở thêm định dạng truyện phổ biến (Priority: P3)

Là người đọc có các ebook và tài liệu ở định dạng khác, tôi muốn đọc thêm MOBI, AZW3, RTF,
ODT và FB2 bằng cùng trải nghiệm thư viện và đọc offline.

**Why this priority**: Mở rộng khả năng tái sử dụng các bộ truyện đã có sau khi hoàn thiện định dạng chính.

**Independent Test**: Nhập file hợp lệ của từng định dạng mở rộng có văn bản, chương hoặc ảnh nhúng,
đọc offline và thử lưu vị trí, tìm kiếm, cài đặt và đổi từ.

**Acceptance Scenarios**:

1. **Given** file MOBI, AZW3, RTF, ODT hoặc FB2 không có khóa bảo vệ nội dung,
   **When** nhập, **Then** văn bản và ảnh được hiển thị theo thứ tự, chương có thể điều hướng
   nếu hiện diện và người dùng có thể sử dụng các chức năng đọc văn bản của ToolReader.
2. **Given** định dạng chưa được hỗ trợ ở phiên bản đang dùng hoặc tài liệu có khóa bảo vệ,
   **When** nhập, **Then** ứng dụng chỉ rõ lý do, giữ nguyên file và cho phép tiếp tục đọc truyện khác.

### Edge Cases

- File rỗng, hỏng, sai phần mở rộng, bị mã hóa, thiếu mật khẩu, có DRM hoặc chứa dữ liệu không hỗ trợ.
  Ứng dụng thông báo đúng tình trạng, cho phép hủy hoặc thử lại và giữ nguyên file nguồn.
- Văn bản chỉ có ASCII, lẫn chữ Hán/tiếng Việt hoặc nhiều bảng mã có thể cho kết quả nhận diện giống nhau.
  Người dùng được xem trước và chọn bảng mã thay thế. File pha bảng mã trong cùng một luồng byte có thể cần
  xử lý ngoài ứng dụng, lỗi giải mã phải được chỉ rõ và không tự ghi đè file.
- Tên chương trùng, chương không đánh số, từ `Chương` nằm giữa câu, mục lục có liên kết hỏng.
  Có thể đọc bình thường và điều hướng các mục hợp lệ, tiêu đề nhận diện theo cả dòng hoặc cấu trúc tiêu đề.
- Ảnh cực lớn, ảnh đứng riêng một trang, ảnh hỏng, đường dẫn ảnh tương đối bị thiếu hoặc ảnh chỉ có trên mạng.
  Phần đọc còn lại vẫn sử dụng được và vị trí ảnh thiếu hiển thị thông báo. Khi đã cung cấp tài nguyên ảnh,
  ứng dụng lưu lại để có thể đọc offline. Ảnh nhúng hợp lệ phải giữ đúng vị trí.
- PDF có nhiều cột, bảng, chú thích, trang xoay hoặc văn bản là ảnh. Chế độ trang gốc là phương án đọc đầy đủ
  khi không thể xác định thứ tự văn bản. PDF quét chưa có nhận dạng chữ vẫn xem được bằng hình ảnh trang.
- Số từ/trang ngoài khoảng cho phép, văn bản rất ngắn, chương rất dài, ảnh liền kề, văn bản chữ Hán không
  có dấu cách. Ứng dụng kiểm tra giá trị, bảo toàn thứ tự nội dung và điều hướng được đến trang cuối.
- Các quy tắc thay thế chồng lấn, phân biệt hoa thường, nội dung thay thế trùng với một từ nguồn khác.
  Quy tắc dùng chính đoạn gốc làm đầu vào cho một lượt, ưu tiên phạm vi riêng và cụm khớp dài hơn khi
  cùng vị trí/cùng phạm vi, kết quả không tự kích hoạt chuỗi thay thế lặp vô hạn.
- Người dùng mở đồng thời một truyện ở nhiều cửa sổ hoặc máy khác nhau. Lưu vị trí và chỉnh sửa dữ liệu
  giữ trạng thái hợp lệ, có thể xử lý xung đột khi dữ liệu cùng mục khác nhau giữa các máy.
- Chrome hết dung lượng, bị tắt đột ngột, người dùng ngắt giữa lúc nhập/tải file, Drive đầy hoặc quyền
  bị thu hồi. File đã lưu thành công và siêu dữ liệu đã xác nhận vẫn giữ nguyên, trạng thái chưa hoàn tất
  được hiển thị và thao tác thử lại hoặc hủy có kết quả nhất quán.

## Requirements *(mandatory)*

Các yêu cầu áp dụng theo constitution v1.0.0. Ưu tiên P1–P3 xác định trình tự triển khai; các chức
năng P2 và P3 vẫn thuộc phạm vi nghiệm thu tổng thể.

### Functional Requirements

**Phạm vi đọc offline và nhập tài liệu**

- **FR-001**: ToolReader PHẢI hoạt động trên Chrome máy tính, điện thoại và máy tính bảng, cho phép
  cài đặt/khởi chạy như ứng dụng độc lập khi nền tảng hỗ trợ. Giao diện đọc, thư viện, đổi từ,
  cài đặt và đồng bộ PHẢI thích ứng kích thước màn hình và thao tác chạm. Sau lần thiết lập ban đầu, người dùng PHẢI có thể mở ToolReader, nhập và đọc file
  cục bộ, xem ảnh nhúng, tìm kiếm, phân trang, đổi từ, quản lý thư viện và sao lưu khi offline.
  Trên thiết bị di động có giới hạn tài nguyên khiến bộ chuyển đổi nặng không chạy được, ứng dụng
  PHẢI báo rõ và vẫn đọc được bản nội dung đã xử lý trên máy khác sau khi tải về.
- **FR-002**: Hệ thống PHẢI hỗ trợ chọn file và kéo thả một hoặc nhiều file từ máy tính. Người dùng có
  thể tiếp tục đọc trong khi nhập tài liệu lớn và xem trạng thái nhập, hủy hoặc thử lại khi có lỗi.
- **FR-003**: Phạm vi định dạng chính PHẢI gồm `.txt`, `.doc` (Word nhị phân), `.docx`, `.pdf`, `.epub`,
  `.md`/`.markdown` và `.html`/`.htm`. Mỗi định dạng PHẢI có các luồng đọc offline và lưu vị trí phù hợp.
- **FR-004**: Phạm vi định dạng mở rộng PHẢI gồm `.mobi`, `.azw3`, `.rtf`, `.odt` và `.fb2` không có DRM,
  với cùng yêu cầu bảo toàn nội dung và chức năng đọc văn bản. Các định dạng này được triển khai sau nhóm
  chính và vẫn thuộc phạm vi đặc tả tổng thể.
- **FR-005**: Hệ thống PHẢI nhận biết file lỗi, định dạng không hỗ trợ, file bị khóa hoặc cần mật khẩu và
  thông báo lý do. File đã nhập thành công PHẢI sẵn sàng mở lại từ thư viện, giữ nguyên dữ liệu nguồn.
- **FR-006**: ToolReader PHẢI nhận diện encoding TXT, bao gồm UTF-8 có/không BOM, UTF-16 LE/BE,
  Windows-1258, TCVN3 (ABC), VNI, VIQR, GB18030/GBK và Big5. Hệ thống PHẢI hiển thị bảng mã đang dùng,
  cung cấp xem trước và chọn lại bảng mã, ghi nhớ lựa chọn theo file và cho phép bỏ lựa chọn thủ công.
- **FR-007**: Nội dung đọc PHẢI giữ nguyên thứ tự đoạn văn, tiêu đề, chữ có dấu, ký tự Hán và ảnh trong tài liệu.
  Các đoạn nhấn mạnh, liên kết và cấu trúc tiêu đề có ý nghĩa đọc PHẢI được thể hiện khi định dạng cung cấp.
  Việc nhập, đọc, đổi từ, tải lên/tải xuống và sao lưu PHẢI giữ nguyên byte của file gốc.
- **FR-008**: Ảnh nhúng và ảnh đi kèm MD/HTML đã được cung cấp PHẢI hiển thị inline đúng thứ tự và vị trí
  tương ứng. Hệ thống PHẢI giữ tài nguyên ảnh đó để mở lại offline và trên thiết bị khác. Khi ảnh bị hỏng
  hoặc còn thiếu, hệ thống PHẢI báo tại vị trí ảnh hoặc trong trạng thái tài liệu; cho phép bổ sung ảnh
  đi kèm mà không sửa file gốc.
- **FR-009**: Khi click ảnh hợp lệ, người dùng PHẢI có thể mở chế độ phóng to, thu/phóng, di chuyển phần
  ảnh khi cần và đóng để quay lại vị trí đọc. Ảnh giữ đúng tỷ lệ khung hình và không làm mất đoạn văn.
- **FR-010**: Đối với PDF, hệ thống PHẢI có chế độ trang gốc giữ bố cục, số trang, chữ và ảnh của nguồn,
  hỗ trợ thu phóng, chuyển trang, tìm kiếm/chọn chữ khi có lớp văn bản và ghi nhớ trang cùng vị trí.
  PDF có thứ tự đọc và ảnh xác định được PHẢI có chế độ đọc văn bản hỗ trợ các chức năng dàn lại nội dung.
  Khi chỉ có ảnh quét hoặc thứ tự đọc không xác định được, phải thông báo giới hạn và cho đọc trang gốc.

**Trải nghiệm đọc, mục lục và phân trang**

- **FR-011**: Trang đọc PHẢI có vùng nội dung chính với điều khiển dễ tiếp cận, giao diện tiếng Việt,
  chế độ toàn màn hình khi nền tảng hỗ trợ, tùy chọn tự ẩn/hiện thanh công cụ và khả năng thao tác
  bằng chuột, bàn phím hoặc cảm ứng. Giao diện PHẢI thích ứng màn hình dọc/ngang, không làm tràn
  ngang vùng đọc văn bản, ngoại trừ thao tác phóng to ảnh hoặc trang bố cục cố định có chủ đích.
- **FR-012**: Hệ thống PHẢI sử dụng mục lục sẵn có trong tài liệu nếu hợp lệ. Khi thiếu mục lục,
  PHẢI nhận diện mục theo cấu trúc tiêu đề hoặc dòng bắt đầu chương như `Chương 1`, `Chapter 1`, `第1章`,
  có hoặc không có tiêu đề theo sau. Không tạo mục chương từ từ khóa nằm giữa đoạn văn thông thường.
- **FR-013**: Người dùng PHẢI mở mục lục, nhảy đến mục bất kỳ, chuyển chương trước/sau và thấy chương
  hiện tại nếu mục lục có sẵn. Nếu không có chương, người dùng vẫn có thể điều hướng toàn bộ nội dung.
- **FR-014**: Người dùng PHẢI chọn được cuộn liên tục hoặc phân trang đối với nội dung có thể dàn lại.
  Chế độ phân trang PHẢI hỗ trợ trang trước/sau, số trang hiện tại, tổng số trang khi đã tính xong và
  đi đến một trang cụ thể. Khi tổng số trang đang được tính, PHẢI hiển thị trạng thái phù hợp.
- **FR-015**: Chế độ phân trang nội dung văn bản PHẢI có cài đặt số từ mỗi trang từ 100 đến 50.000,
  mặc định 500. Số từ được tính theo các đơn vị chữ/số cách nhau bằng khoảng trắng đối với tiếng Việt
  và văn bản Latin, còn mỗi ký tự Hán liền nhau được tính là một đơn vị. Dấu câu độc lập và ảnh không
  tính là từ. Trang cuối có thể ít từ hơn. Không được cắt giữa một đơn vị từ hoặc làm mất/lặp nội dung.
  Số từ được đếm trên nội dung hiển thị sau khi áp dụng quy tắc đổi từ. Ảnh đứng giữa các từ PHẢI ở
  đúng vị trí tương ứng, ảnh ở ranh giới hai trang đi với trang chứa từ đứng trước, ảnh đầu tài liệu
  đi với trang đầu. Tài liệu chỉ có ảnh vẫn được điều hướng, mỗi ảnh đứng riêng một trang. Với PDF
  trang gốc, số trang do tài liệu quyết định và cài đặt số từ/trang khả dụng trong chế độ đọc văn bản.
- **FR-016**: Cài đặt đọc PHẢI gồm phông chữ hỗ trợ tiếng Việt/chữ Hán, cỡ chữ, giãn dòng, khoảng cách
  đoạn, chiều rộng vùng văn bản, căn chỉnh, màu chữ, màu nền và các giao diện sáng, tối, sepia.
  Đối với PDF trang gốc, các tùy chỉnh liên quan đến bố cục chữ khả dụng trong chế độ văn bản, còn trang
  gốc giữ bố cục nguồn.
- **FR-017**: Cài đặt đọc PHẢI được lưu mặc định cho toàn ứng dụng. Người dùng PHẢI có thể đặt cấu hình
  riêng cho từng truyện hoặc trở về mặc định chung, gồm chế độ đọc và số từ/trang.
- **FR-018**: Hệ thống PHẢI tự lưu vị trí đọc và tiến độ từng tài liệu, cập nhật khi cuộn hoặc chuyển
  trang ổn định, và mở lại đúng đoạn văn hoặc trang/ảnh tương ứng kể cả khi đổi cỡ chữ, bảng mã,
  chế độ phân trang hoặc quy tắc thay thế. Vị trí cũng được lưu khi chuyển sang truyện khác.
- **FR-019**: Người dùng PHẢI có thể tìm một từ/cụm từ trong nội dung văn bản đang đọc, thấy số kết quả
  khi hoàn tất tìm, chuyển kết quả trước/sau và đi đến vị trí kết quả. Tìm kiếm mặc định không phân biệt
  hoa thường, giữ phân biệt dấu tiếng Việt và nhận diện các biểu diễn Unicode tương đương.
- **FR-020**: Người dùng PHẢI thêm, đặt tên, mở và xóa dấu trang tại vị trí đọc. Vị trí dấu trang dựa
  trên nội dung tương ứng để vẫn dùng được sau khi thay đổi hiển thị hoặc đồng bộ.

**Đổi từ nhanh và từ điển**

- **FR-021**: Từ đoạn văn có thể chọn, người dùng PHẢI chọn từ hoặc cụm từ và mở hộp đổi nhanh ngay
  trong trang đọc, có thể chỉnh phần từ nguồn, nhập từ thay thế, chọn phạm vi và xem kết quả tại chỗ.
- **FR-022**: Quy tắc thay thế PHẢI áp dụng cho mọi đoạn văn khớp trong phạm vi đã chọn, bao gồm nội dung
  chưa mở. Người dùng PHẢI có thể chọn từ điển riêng từng truyện hoặc từ điển chung và bật/tắt từ điển chung
  cho từng truyện. Quy tắc riêng được ưu tiên khi cùng vị trí khớp với quy tắc chung.
- **FR-023**: Quy tắc PHẢI hỗ trợ khớp cụm từ dạng văn bản thông thường, mặc định phân biệt hoa thường,
  cùng tùy chọn bỏ phân biệt hoa thường và khớp nguyên từ (ranh giới từ theo ngôn ngữ). Các chuỗi nguồn
  rỗng không hợp lệ, từ thay thế rỗng được phép khi người dùng chủ động muốn bỏ cụm từ. Khi có khớp chồng lấn, xử lý theo thứ tự từ đầu đến cuối văn bản; tại cùng vị trí ưu tiên quy tắc
  riêng, sau đó ưu tiên cụm dài hơn trong cùng phạm vi. Một phạm vi chỉ có một quy tắc đang bật cho
  cùng cụm nguồn và tùy chọn khớp. Chỉ áp dụng một lượt trên văn bản gốc.
- **FR-024**: Người dùng PHẢI xem, tìm, thêm, sửa, bật/tắt, xóa các quy tắc, hoàn tác thay đổi vừa thực hiện
  và chuyển giữa nội dung đã đổi từ và nội dung nguồn. Quy tắc và phạm vi phải tồn tại qua lần mở sau.
- **FR-025**: Người dùng PHẢI xuất và nhập từ điển chung hoặc từ điển truyện, xem danh sách quy tắc sẽ nhập
  và chọn cách xử lý quy tắc trùng hoặc xung đột. Việc đổi từ PHẢI giữ nguyên nguồn, thứ tự và ảnh nhúng.

**Thư viện truyện**

- **FR-026**: Thư viện PHẢI hiển thị tên truyện, định dạng, tiến độ, trạng thái đọc, thời điểm mở gần nhất,
  trạng thái sẵn sàng offline và trạng thái Drive nếu đã kết nối. Người dùng PHẢI mở đọc mới hoặc đọc tiếp.
- **FR-027**: Người dùng PHẢI có thể đổi tên hiển thị, tạo/đổi tên/xóa nhóm phân loại, đưa truyện vào nhóm,
  tìm truyện theo tên, lọc theo nhóm, định dạng hoặc trạng thái đọc, sắp xếp theo tên, ngày nhập, thời điểm
  mở gần nhất hoặc tiến độ. Xóa nhóm chỉ gỡ phân loại khỏi truyện liên quan.
- **FR-028**: Hệ thống PHẢI lưu danh sách file gần đây, cập nhật khi mở thành công, sắp theo lần mở gần
  nhất và cho phép mở tiếp hoặc gỡ một mục khỏi lịch sử. Gỡ lịch sử không xóa tài liệu.
- **FR-029**: Hệ thống PHẢI phân biệt tài liệu có cùng tên nhưng khác nội dung, nhận diện file giống hệt
  nội dung khi nhập và để người dùng chọn mở mục hiện có hoặc tạo mục độc lập có tiến độ riêng.
- **FR-030**: Người dùng PHẢI quản lý bản lưu cục bộ và xem dung lượng các tài liệu. Xóa hoặc gỡ bản tải
  xuống PHẢI hiển thị phạm vi và yêu cầu xác nhận. Xóa bản tải xuống của tài liệu Drive giữ mục thư viện
  và dữ liệu đọc; xóa mục thư viện chỉ tác động dữ liệu ToolReader đã xác nhận và không xóa file nguồn
  trên máy hay trên Drive. Nếu còn ảnh dùng chung bởi tài liệu khác, ảnh PHẢI được bảo toàn.

**Google Drive và sao lưu**

- **FR-031**: Kết nối Google Drive PHẢI là tùy chọn, dựa trên quyền cấp của người dùng. Ứng dụng PHẢI
  hiển thị tài khoản kết nối và cho phép ngắt kết nối. Tài liệu cục bộ vẫn đọc được sau khi ngắt.
- **FR-032**: Người dùng PHẢI chọn một hoặc nhiều tài liệu để tải lên Google Drive, xem thư viện và
  danh sách truyện liên quan đến ToolReader từ cùng tài khoản trên máy khác, tải tài liệu về và đọc
  offline sau khi việc tải xuống hoàn tất. Các ảnh đi kèm đã cung cấp PHẢI được truyền cùng tài liệu.
- **FR-033**: Khi bật đồng bộ, hệ thống PHẢI đồng bộ thông tin thư viện, nhóm, danh sách mở gần đây, tiến độ,
  vị trí đọc, dấu trang, cấu hình chung/riêng và từ điển chung/riêng của các hồ sơ tài liệu đã chọn đồng bộ.
  Thay đổi cục bộ khi offline PHẢI được giữ lại để đồng bộ khi mạng khả dụng. Người dùng có thể chủ động
  đồng bộ và xem lần thành công gần nhất, trạng thái đang chờ, hoàn tất hoặc lỗi theo tài liệu.
- **FR-034**: Hệ thống PHẢI duy trì nhận diện tài liệu tương ứng trên các máy để mở tiếp đúng bản kể cả với
  file trùng tên. Khi hai máy tạo thay đổi độc lập, PHẢI hợp nhất chúng. Khi thay đổi cùng một mục xung đột,
  PHẢI giữ các giá trị và cho người dùng chọn phiên bản phù hợp; không làm mất thay đổi chưa giải quyết.
- **FR-035**: Các tác vụ truyền file PHẢI có trạng thái, cho phép hủy hoặc thử lại khi mất mạng, hết quyền
  hay hết dung lượng. Thao tác lặp lại PHẢI bảo toàn dữ liệu đã hoàn tất và không tạo file trùng do thử lại.
  Ứng dụng PHẢI báo rõ khi file Drive thay đổi hoặc không còn truy cập được, giữ bản cục bộ nếu đã tải xuống.
- **FR-036**: Dữ liệu truyện và dữ liệu đọc PHẢI ở cục bộ theo mặc định. Kết nối Drive chỉ được dùng trong
  phạm vi quyền người dùng cấp, tác vụ tải lên phải theo thao tác hoặc tùy chọn đồng bộ đã bật. Ứng dụng
  PHẢI bảo vệ thông tin xác thực, xử lý nội dung tài liệu như dữ liệu đọc và không chạy mã lệnh nhúng từ file.
  Tài nguyên ảnh trên mạng chỉ được tải về khi người dùng cho phép.
- **FR-037**: Người dùng PHẢI xuất bản sao lưu thư viện khi offline với hai lựa chọn, chỉ dữ liệu thư viện
  hoặc toàn bộ dữ liệu kèm file truyện gốc và tài nguyên ảnh cục bộ. Dữ liệu thư viện gồm thông tin truyện,
  nhóm, lịch sử, tiến độ, cài đặt, dấu trang và từ điển. File chưa có trên máy PHẢI được báo trước khi xuất.
- **FR-038**: Người dùng PHẢI nhập bản sao lưu vào hồ sơ mới hoặc hiện có, xác định đúng tài liệu liên quan,
  xem trước phần nhập và xử lý xung đột. Khi file nguồn còn thiếu, người dùng được bổ sung hoặc tải lại file.
  Bản sao lưu không hợp lệ hoặc tác vụ nhập bị gián đoạn PHẢI giữ nguyên dữ liệu đã lưu hợp lệ trước đó.
  Thông tin xác thực Drive không được đưa vào bản sao lưu.
- **FR-039**: Quá trình nhập, giải mã, mở, hiển thị, cuộn và đổi từ trên file lớn PHẢI đáp ứng SC-001 đến
  SC-003. Khi xử lý chưa hoàn tất, thông tin tiến độ hoặc trạng thái PHẢI hiển thị và người đọc vẫn có thể
  thao tác với phần đã sẵn sàng. Lỗi hết dung lượng PHẢI có thông báo và cách tiếp tục hoặc thử lại.

### Key Entities *(include if feature involves data)*

- **Tài liệu truyện**: Định danh ổn định của mục truyện, file nguồn nguyên vẹn, tên hiển thị, định dạng,
  dung lượng, encoding đã chọn nếu có, thời điểm nhập, trạng thái cục bộ và liên kết với file Drive.
  Một mục có nhiều phần nội dung, ảnh, mục chương, dấu trang và một trạng thái đọc hiện tại.
- **Phần nội dung và ảnh**: Đoạn chữ, tiêu đề, trang gốc hoặc ảnh, thứ tự, vị trí trong nguồn,
  tài nguyên đi kèm và trạng thái khả dụng. Ảnh có thể được tham chiếu nhiều lần.
- **Mục lục**: Tiêu đề chương/mục, cấp, thứ tự và vị trí mục tiêu trong tài liệu.
- **Trạng thái đọc**: Vị trí nội dung/trang/ảnh, tiến độ, thời điểm cập nhật, trạng thái đang đọc/đã đọc.
- **Dấu trang**: Tên dấu, tài liệu liên quan, vị trí nội dung và thời điểm cập nhật.
- **Cấu hình đọc**: Cài đặt hiển thị, chế độ đọc, số từ/trang, phạm vi mặc định hoặc theo từng truyện.
- **Nhóm thư viện và lịch sử**: Nhóm do người dùng đặt, thành viên nhóm; thứ tự file mở gần đây.
- **Từ điển và quy tắc thay thế**: Phạm vi chung hoặc riêng, cụm nguồn, chuỗi thay thế, tùy chọn khớp,
  trạng thái bật/tắt và dữ liệu cần để hoàn tác.
- **Kết nối Drive và trạng thái đồng bộ**: Tài khoản được cấp quyền, tài liệu đã chọn đồng bộ,
  trạng thái truyền file, thông tin phiên bản thay đổi và xung đột chưa giải quyết.
- **Bản sao lưu**: Thông tin phiên bản bản sao lưu, danh sách tài liệu, dữ liệu thư viện, cấu hình,
  từ điển và file/tài nguyên ảnh tùy lựa chọn xuất.

## Success Criteria *(mandatory)*

### Measurable Outcomes

Môi trường nghiệm thu hiệu năng là Chrome ổn định 64-bit trên máy tính có tối thiểu CPU 4 lõi,
RAM 8 GiB, SSD và hồ sơ dành cho kiểm thử. Bộ dữ liệu lớn gồm TXT 50 MiB có tối thiểu
1 triệu từ; một EPUB và một DOCX khoảng 100 MiB mỗi file, mỗi file có ít nhất 100 ảnh nhúng
và 100.000 từ; PDF 100 MiB với ít nhất 200 trang có chữ và ảnh. Nghiệm thu các luồng cục bộ
trong trạng thái offline sau khi ứng dụng sẵn sàng, thực hiện 5 lần cho mỗi mẫu bằng cùng môi trường.

- **SC-001**: Trong ít nhất 4/5 lần mở mỗi mẫu lớn, người đọc thấy nội dung đầu tiên có thể đọc
  trong tối đa 5 giây với TXT, tối đa 10 giây với mẫu EPUB, DOCX và PDF. Mở lại bản đã lưu cục bộ
  cho thấy nội dung tại vị trí đọc trong tối đa 3 giây.
- **SC-002**: Trong mỗi mẫu lớn, khi cuộn và xử lý nội dung đồng thời, ít nhất 95% tương tác
  chuyển trang, hiện cài đặt, hủy, đổi chương hoặc cuộn nhận phản hồi trực quan trong 200 ms.
  Trong 30 giây cuộn liên tục đã loại trừ thời gian người dùng dừng, ít nhất 95% khung hình
  được hiển thị trong 33 ms. Đổi một quy tắc trong truyện lớn cập nhật đoạn đang nhìn trong 1 giây
  ở ít nhất 4/5 lượt và những phần đọc tiếp đều phản ánh quy tắc mới.
- **SC-003**: Mỗi lượt mở, đọc và đổi từ trên các mẫu lớn hoàn tất không làm Chrome treo hoặc đóng
  trang đọc. Mức sử dụng bộ nhớ tăng thêm của các tiến trình Chrome phục vụ ToolReader so với trước
  khi mở tài liệu không vượt quá 1,5 GiB trong cả quá trình kiểm thử một mẫu.
- **SC-004**: Bộ mẫu TXT gồm tối thiểu 3 file cho mỗi nhóm bảng mã tại FR-006 có văn bản đối chiếu.
  Ít nhất 95% mẫu có encoding tự nhận diện cho nội dung đúng. 100% mẫu hợp lệ có thể được đọc đúng
  khi chọn thủ công encoding tương ứng và mọi byte gốc được giữ nguyên.
- **SC-005**: Với ít nhất 2 tài liệu hợp lệ đại diện mỗi định dạng chính và mở rộng, 100% nội dung
  chữ có thể trích đọc và ảnh nhúng/đi kèm hợp lệ được giữ đủ và đúng thứ tự theo chế độ đọc phù hợp.
  PDF trang gốc giữ đầy đủ các trang, kể cả trang quét. File gốc sau nhập, đọc, sao lưu và truyền Drive
  có cùng nội dung byte với file trước khi nhập.
- **SC-006**: Với bộ truyện có ít nhất 30 tiêu đề chương thuộc các mẫu tiếng Việt, Anh, Hán và 10 dòng
  văn bản chứa từ khóa giữa câu, 100% tiêu đề hợp lệ được đưa vào mục lục đúng thứ tự, không nhận nhầm
  các dòng giữa câu và điều hướng đúng vị trí. Với 3 truyện không có chương vẫn đọc hết được.
- **SC-007**: Trong 20 lượt kiểm thử lần lượt đổi cỡ chữ, nền, chế độ cuộn/phân trang, số từ/trang
  và quy tắc thay thế, cùng với đóng/mở lại Chrome, vị trí đọc/dấu trang và cấu hình tương ứng
  được phục hồi đúng trong 100% lượt. Kiểm tra các mức 100, 500, 5.000 và 50.000 từ/trang cho thấy không mất,
  lặp hay đảo thứ tự văn bản/ảnh. Phóng to rồi đóng ảnh phải quay về cùng vị trí trong 10/10 lượt.
- **SC-008**: Với truyện có tối thiểu 1.000 lần xuất hiện cụm từ mục tiêu và bộ 10 tình huống
  quy tắc trùng, chồng lấn, tắt/xóa và phạm vi chung/riêng, toàn bộ đoạn khớp hiển thị đúng,
  không thay đổi truyện ngoài phạm vi. Xuất, nhập và khôi phục nội dung gốc giữ đầy đủ quy tắc đã chọn.
- **SC-009**: Ít nhất 9/10 người thử lần đầu có thể tự nhập một truyện, chọn nền đọc phù hợp, đổi nhanh
  một tên nhân vật, tìm vị trí đọc và mở lại truyện trong tối đa 3 phút mà không cần hướng dẫn trực tiếp.
  Với thư viện 100 truyện, tìm kiếm, phân nhóm, sắp xếp và danh sách gần đây trả kết quả đúng với bộ dữ
  liệu kiểm thử.
- **SC-010**: Trong 10/10 lượt thử với hai máy hoặc hai hồ sơ Chrome độc lập dùng cùng tài khoản Drive,
  tài liệu đã đồng bộ có thể tìm, tải xuống và đọc offline với ảnh, vị trí, dấu trang, cài đặt và từ điển
  tương ứng. Trong ít nhất 5 lượt thử mất mạng hoặc xung đột dữ liệu, các thay đổi đã lưu không bị mất,
  thao tác thử lại không tạo bản trùng ngoài ý muốn.
- **SC-011**: 100% bản sao lưu hợp lệ trong ít nhất 5 lượt xuất/nhập khôi phục đúng dữ liệu đã chọn và
  file gốc có kèm. Trong các lượt thử bản sao lưu hỏng và nhập bị gián đoạn, dữ liệu thư viện đã lưu
  hợp lệ trước đó vẫn đọc và quản lý được.

- **SC-012**: Trên Chrome điện thoại và máy tính bảng, kiểm tra chiều rộng vùng hiển thị 360,
  390, 768 và 1024 CSS px ở hướng dọc/ngang. 100% luồng mở truyện đã xử lý, đọc, đổi nền/cỡ chữ,
  phân trang, đổi từ, mở mục lục, phóng to ảnh và đọc lại offline có thể hoàn tất bằng cảm ứng,
  không tràn ngang ngoài các vùng zoom có chủ đích và không mất vị trí đọc khi xoay màn hình.

## Assumptions

- Người dùng chính là người đọc truyện cá nhân trên Chrome máy tính và thiết bị di động. Ứng dụng
  có thể cài từ Chrome khi nền tảng hỗ trợ,
  sử dụng offline sau lần thiết lập ban đầu. Google Drive cần kết nối mạng khi đăng nhập hoặc truyền dữ liệu.
  Mốc hiệu năng SC-001–SC-003 áp dụng cho môi trường máy tính đã mô tả; nghiệm thu thiết bị di động
  thêm SC-012 và ghi nhận những giới hạn tài nguyên thực tế của từng bộ chuyển đổi.
- Phạm vi chính gồm TXT, DOC, DOCX, EPUB, PDF, Markdown và HTML. MOBI, AZW3 cùng các định dạng bổ sung
  RTF, ODT, FB2 thuộc giai đoạn sau. Tất cả được đưa vào đặc tả để có thể lên kế hoạch theo thứ tự ưu tiên.
- Định dạng tài liệu dùng để nghiệm thu là file hợp lệ có quyền đọc. OCR cho PDF quét, gỡ DRM, dịch tự động,
  lấy truyện trực tuyến và chỉnh sửa file nguồn nằm ngoài phạm vi. Sáng Tác Việt chỉ được tham khảo về trang
  đọc, cài đặt và đổi từ nhanh, ToolReader có giao diện riêng theo constitution v1.0.0.
- PDF hỗ trợ trang gốc đầy đủ, chế độ đọc dàn lại phục vụ các PDF xác định được thứ tự văn bản và ảnh.
  DOC, DOCX, EPUB, Markdown, HTML và các định dạng văn bản mở rộng ưu tiên trật tự nội dung và ảnh
  theo nguồn. Kích thước chữ và cách dàn trang có thể thay đổi theo cài đặt người đọc.
- Với MD/HTML tham chiếu tài nguyên bên ngoài, người dùng cần cung cấp các file ảnh đi kèm hoặc tải tài
  nguyên được phép khi online trước khi đọc offline. File ảnh nhúng trong tài liệu sẵn sàng offline ngay
  khi việc nhập hoàn tất. File nguồn và dữ liệu ảnh đã cung cấp được giữ nguyên.
- Nhận diện encoding có thể có nhiều kết quả hợp lệ cho cùng luồng byte. Xem trước và chọn thủ công là
  cách người dùng xác nhận trường hợp không xác định chắc chắn, bao gồm các file tiếng Việt cũ và chữ Hán.
- Các mặc định số từ/trang, quy tắc khớp chữ và ngưỡng hiệu năng là giá trị đề xuất để nghiệm thu,
  được chọn nhằm có tiêu chí cụ thể theo constitution, có thể được điều chỉnh qua bước clarify/plan.
- Thư viện và bản lưu đọc offline phụ thuộc dung lượng Chrome và hệ điều hành. Người dùng có thể tải
  xuống lại từ Drive hoặc khôi phục bản sao lưu nếu dữ liệu cục bộ bị xóa.
- Đồng bộ Drive chỉ áp dụng cho file và dữ liệu thuộc phạm vi người dùng chọn, giữa các máy dùng tài
  khoản được cấp quyền tương ứng. Cài đặt mặc định và từ điển chung được đồng bộ khi người dùng bật
  đồng bộ dữ liệu cá nhân. Xóa file gốc trực tiếp trên Drive và chia sẻ thư viện giữa người dùng thuộc
  phạm vi quản lý của Drive.
- Trình tự phát hành đề xuất giữ các mốc ban đầu. v0.1 đọc TXT offline và cài đặt, v0.2 đổi từ/từ điển,
  v0.3 đa định dạng chính và ảnh, v0.4 thư viện/tiến độ, v0.5 Drive, v1.0 sao lưu hoàn chỉnh, các định
  dạng mở rộng và tối ưu hiệu năng. Lưu vị trí và thư viện cục bộ tối thiểu có ngay từ v0.1 để đọc lại.
