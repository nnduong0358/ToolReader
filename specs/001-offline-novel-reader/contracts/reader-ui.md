# Contract – ToolReader UI và reader projection

## Màn hình / entrypoints

| Màn hình | Route logic | Tương tác chính |
|---|---|---|
| Thư viện | `/` | Nhập file/multi-file, near-recent, tiến độ, tên/nhóm/sắp xếp/lọc, cloud/offline status, dung lượng. |
| Trang đọc | `/read/:documentId` | Mở tại anchor, thanh công cụ ẩn/hiện, chương, scroll/pagination, search, bookmark, đổi từ, ảnh zoom, PDF view. |
| Cài đặt / từ điển | overlay hoặc `/settings` / `/dictionary` | Cấu hình chung/riêng, 100–50000 từ/trang, theme, rule CRUD, undo, import/export, reset. |
| Drive | `/drive` | Connect, account, chọn sync, nhận danh sách file, tải xuống, trạng thái/chờ xác thực, conflict resolution. |
| Sao lưu | `/backup` | Chọn metadata/full, review/confirm, tiến độ, validate/restore. |
| Converter | `/converter/` (khi cần isolation) | Job status, progress/cancel, kết quả local và quay lại reader/library. |

Các route SPA dùng static host history fallback hoặc router tương đương được cache navigation offline;
route converter có entry/header riêng. Refresh trực tiếp route read phải mở cùng origin và cùng doc id.

## Interaction contracts

| Action | Input | Kết quả kỳ vọng |
|---|---|---|
| Open/reopen | doc id | Load active revision/view và restore anchor; record recent sau thành công; state pending/importing/error/remote-only có hành động. |
| Reader viewport | width/height, font/layout, orientation | Virtual window load theo block/batch; giữ source anchor trên cùng, ResizeObserver đo lại height; ảnh giữ tỷ lệ và không vượt vùng đọc. |
| Reading mode | scroll hoặc page, `wordsPerPage` (default 500, min 100 max 50000) / PDF fixed | Tái tạo page index lười và giữ anchor. Controls cho trang trước/sau/jump, total khi sẵn sàng; spinner/label lúc tính. Không áp dụng số từ/trang lên PDF fixed. |
| Navigate | TOC target, page index, bookmark, search hit | Resolve target anchor, load vùng cần, đưa vào viewport, highlight nếu thích hợp; target hỏng thông báo và giữ trang hiện tại. |
| Change preferences | scope global/doc + patch | Validate; update preview, store patch, giữ anchor, rebuild layout/page cache nếu ảnh hưởng, đồng bộ nếu đang chọn. |
| Save position | source anchor và progress | Debounce/throttle để tránh mỗi scroll ghi db, commit khi đổi trang, visibility/pagehide và chuyển doc khi có thể; không dựa chỉ vào unload. Đồng bộ queue pending. |
| Quick replace | selection + rule source/replacement + scope/match options | Map selection về source range, edit original selected text hoặc người dùng nhập source; preview hiện ngay, apply rule update; không kích hoạt chain. |
| Toggle/undo | dictionary/rule/viewOriginal | Invalidate projection đúng revision, update visible text trước, giữ anchor và ảnh, lưu rule state. |
| Search | query, previous/next | Scan batch projected text NFC + case fold, giữ dấu; kết quả incremental + anchor. PDF fixed tìm trong text layer nếu có. Cancel khi query đổi. |
| Bookmark | create/delete/open anchor | Lưu tên và anchor, open vị trí tương ứng, xóa xác nhận phù hợp. |
| Image zoom | ImageBlock or page image | Modal lớn, giữ aspect, pinch/+/−/pan, đóng bằng nút hoặc Escape, quay đúng anchor. Page provider rerender độ phân giải phù hợp zoom. |
| PDF view switch | fixed/reflow capability | Chuyển tới vị trí page/source tương ứng; cảnh báo nếu một page fallback hoặc reflow unavailable. PDF scanned dùng page provider. |

Projection/word counting cần đáp ứng FR-014–025: thay thế literal left-to-right theo cùng scope/length,
khớp qua fragment cùng logical text, không qua ảnh hoặc paragraph boundary. Từ/ảnh luôn giữ order.
Phân trang dựa trên display words sau thay, không tách giữa đơn vị và không tách grapheme. Trang cuối
ít từ hơn; image chỉ ở vị trí nguồn tương ứng, tại ranh giới thuộc trang trước, ảnh đầu thuộc trang đầu;
ảnh-only có trang riêng. Chuỗi Latin/Việt đếm nhóm letter/digit theo whitespace, Hán đếm theo ký tự Hán,
dấu câu/ảnh không tính. Tìm kiếm và anchor dùng source↔display map; thay từ có thể làm đổi số trang nhưng
vị trí đọc tương ứng được giữ. Với text layer PDF trang gốc, chỉ hỗ trợ chọn/tìm tại page rect; quy tắc
thay tác động reflow khi có, không thể thay rendering chữ của trang gốc mà vẫn giữ bố cục gốc.

## Responsive layout / accessibility

- Mục tiêu độ rộng viewport 360/390/768/1024 CSS px và desktop lớn hơn. Desktop có sidebar TOC và
  thanh cài đặt có thể ẩn, tablet sidebar khi đủ rộng hoặc drawer, điện thoại dùng drawer/sheet,
  thanh điều khiển trên/dưới với safe-area. Text vùng đọc width co lại, user width là max-width.
- Theme CSS variables, giao diện sáng/tối/sepia và màu tùy chỉnh. Font hỗ trợ dấu Việt và chữ Hán,
  fallback platform/local asset; không tải font ngoài tại lúc đọc offline.
- Touch targets tối thiểu 44 CSS px, bàn phím Tab/Enter/Escape, focus rõ và trở về trigger sau dialog.
  Các control có tên accessible, trạng thái `aria-live` phù hợp tiến độ; nút rõ tiếng Việt.
- Native selection (mouse/touch), action đổi từ trong vùng tiện thao tác; không chặn long-press bằng
  custom gesture toàn trang. Ảnh zoom hỗ trợ pointer/pinch và nút thay thế, không vô hiệu hóa browser zoom.
- Không tràn ngang vùng text hoặc control, ngoại trừ image/page zoom có chủ đích và vùng bảng cuộn riêng
  khi cần giữ cấu trúc. Khi rotate/resize, cùng locator vẫn có thể đọc. Fullscreen chỉ bật khi API khả dụng;
  các thiết bị không có fullscreen vẫn dùng chế độ ẩn điều khiển.

## State and failure behavior

Tất cả view phân biệt `loading/partial/ready/remote-only/error`, trạng thái `offline/sync-pending/needs-auth`
độc lập với trạng thái đọc local. Progress, warning ảnh/encoding, storage đầy, DOC engine unavailable phải
có diễn giải và nút tương ứng. Library recent/metadata đã lưu không bị xóa bởi lỗi parse hay Drive.
Không dùng dữ liệu tài liệu để chạy HTML/script. Khi app update hoặc chuyển converter, giữ source anchor,
đóng job an toàn trước reload. SC-007, SC-009, SC-012 dùng contract này để nghiệm thu.
