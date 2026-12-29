# Quickstart – Kiểm chứng triển khai ToolReader

ToolReader đã có mã nguồn và build PWA dùng trong Chrome. Tiêu chí nghiệm thu đầy đủ nằm ở [spec.md](spec.md) SC-001–SC-012. Kết quả kiểm thử thực tế nằm trong `tests/e2e/results/`.

## 1. Chuẩn bị và chạy

- Node.js 22.12+ (LTS phù hợp Vite), npm và Chrome ổn định trên máy tính. Dùng thiết bị Chrome Android,
  iPhone và iPad thật để kiểm tra mobile. Máy nghiệm thu desktop CPU 4 lõi, RAM 8 GiB, SSD, hồ sơ Chrome mới.
- Package lock và asset engine manifest cố định version. Bộ chuyển đổi Word chính là x2t WASM v9.3.2+4; thông tin nguồn và license nằm trong `public/engines/x2t/NOTICE.md`.
  Widevine/DRM, OCR và chuyển đổi server không thuộc scope. Corpus phải là file kiểm thử hợp pháp có expected
  text, ảnh, thứ tự và hash nguồn. Tạo fixtures synthetic hoặc file do người dùng cho phép.
- Drive test cần Google Cloud project đã bật Drive API, OAuth Web application client ID, authorized JS
  origins localhost và HTTPS test/production đúng. Cấu hình client ID công khai qua `VITE_GOOGLE_CLIENT_ID`.
  Xem [thiết lập Google Drive từng bước](google-drive.md) và cách chuyển dữ liệu bằng tệp sao lưu ZIP.

Từ thư mục gốc dự án:

```bash
npm ci
npm run dev
npm run typecheck
npm run test
npm run build
npm run preview
```

Mở `http://localhost:4173` sau `npm run preview` để sử dụng bản build. Sau lần tải đầu tiên, Chrome có thể mở ứng dụng offline. Trong thư viện chọn **Chuẩn bị DOC offline** để tải bộ chuyển đổi DOC/RTF một lần. Google Drive nhận OAuth Client ID công khai trực tiếp trên trang Drive hoặc qua biến môi trường `VITE_GOOGLE_CLIENT_ID`. File nguồn và nội dung chuẩn hóa được lưu trên thiết bị. Dev phục vụ thử giao diện. Build/preview hoặc HTTPS test host dùng để kiểm Service Worker và cache engine.
Host static phải phục vụ asset/SPA route phù hợp, có header COOP/COEP đúng trên `/converter/` khi sử dụng
engine yêu cầu cross-origin isolation. Kiểm preview/host thực sự trả header và service worker cache giữ
header. Mobile dùng URL HTTPS có thể truy cập trong cùng mạng/host test. Kiểm tra thường ngày dùng `npm run typecheck`, `npm run test`, `npm run build` và các bài Chrome nhỏ phù hợp thay đổi. Bộ lệnh dưới đây phục vụ nghiệm thu chi tiết khi cần.

```bash
npm run test:contract
npm run test:e2e
npm run test:perf
```

Playwright chạy Chrome thực (`channel: chrome`). Benchmark dung lượng lớn là kiểm thử tùy chọn, chỉ chạy khi cần đo hiệu năng. Để chạy benchmark định dạng lớn, tạo fixtures bằng `python3 tests/fixtures/generate.py --large` (cần Pillow và ReportLab, thêm `--word` và LibreOffice để tạo mẫu DOC lớn) hoặc đặt `TOOLREADER_FIXTURE_DIR` tới thư mục đã tạo. Test OAuth Drive thật bằng hai hồ sơ Chrome và xác thực theo thao tác người dùng.
Không lưu client secret/token vào repo hay fixture.

## 2. Kiểm chứng sớm trước triển khai adapter đầy đủ

| Spike | Cách chạy / quan sát | Điều kiện |
|---|---|---|
| DOC legacy | Trên Chrome máy tính và offline-ready, dùng bộ chuyển đổi x2t WASM đã pin, mở DOC 6/95 và 97–2003 (≥2 mỗi nhóm), xuất DOCX cục bộ và parse dữ liệu; test Word có ảnh PNG/JPEG/EMF/WMF, font Việt legacy, textbox, floating, bảng, note. Đối chiếu ảnh/text nguồn qua Word/LibreOffice desktop và hash; thử cancel/corrupt/password/macro. | Ghi build, license, filter, popup/isolation, network, wall time/peak RAM, fidelity. SC-005 nguyên nguồn, đủ chữ/ảnh theo mode; nếu chưa đạt, sửa build/parser hoặc thử engine thay thế trước nghiệm thu DOC. Mobile phải xem được bundle dù convert trực tiếp unavailable. |
| DOCX | File nhỏ có text–image–text cùng đoạn, floating, VML, ảnh lặp, bảng/footnote, ảnh vector; file 100 MiB có 100 ảnh, 100.000 từ. | Ảnh đúng order; original hash giữ; target mở/đọc SC-001–003 và SC-005. |
| PDF | PDF text + image, multi-column, scanned, xoay, mask/vector, 200 trang 100 MiB. Thử fixed/reflow/zoom/search, cache/range. | Tất cả trang gốc đúng và ảnh không thiếu; reflow đủ text/ảnh hoặc nêu page fallback; giữ locator và memory giới hạn. |
| Codec | TXT Unicode BOM/no BOM, UTF-16 LE/BE, Windows-1258, TCVN3, VNI, VIQR, GB18030/GBK, Big5, mẫu mixed Việt/Hán, ranh giới chunk. | ≥3 mẫu mỗi nhóm FR-006, đúng encoding tự động theo SC-004, tất cả chuẩn khi chọn tay, không đổi raw hash. |

Lưu báo cáo kết quả spike trong bộ kiểm thử khi có triển khai. Khả năng DOC trên mobile, bộ nhớ Writer
và chuyển đổi hình phức tạp phải được kiểm chứng bằng thiết bị/file thực, không coi demo upstream là nghiệm thu.

## 3. Local/offline và reader

1. Mở URL lần đầu, kiểm trạng thái tải đủ app và engine chính. Cài PWA khi platform hỗ trợ.
   Đợi trạng thái offline-ready của TXT, DOCX, PDF, DOC, EPUB, HTML, MD; Chrome DevTools Application kiểm
   manifest/SW chính xác, asset cache/headers đầy đủ. Đóng và mở lại. Tắt network bằng DevTools offline
   và trên thiết bị thật bật chế độ máy bay.
2. Nhập file TXT nhỏ, TXT 50 MiB, DOC/DOCX/PDF/EPUB/MD/HTML cùng file có ảnh đi kèm đã cung cấp.
   Chọn lại encoding nếu cần. Xác minh ảnh nội tuyến đứng đúng sau/trước đoạn; mở ảnh zoom rồi đóng.
   Truyện vẫn có thể đọc tiếp khi parse đang chạy và không tạo request ngoài.
3. Mở truyện chứa chương tiếng Việt, Anh, Hán, có từ khóa giữa câu và nhóm không có mục lục; bấm TOC,
   chuyển chương, tìm kết quả và đánh dấu. Chỉnh font/cỡ chữ/giãn dòng/theme, chuyển mode, set 100/500/5000/50000
   từ/trang. Đổi width/xoay màn hình, khôi phục đúng source anchor, không mất/lặp text/ảnh.
4. Chọn `Diệp Phàm` đổi thành `Ye Fan`; tạo rule riêng, chung, overlap, empty replacement, case options;
   xác minh ưu tiên đúng theo FR-022–023, không chain match, ảnh không đổi, các đoạn chưa mở vẫn áp dụng.
   Toggle/show original/undo, export/import từ điển, tìm kiếm theo nội dung hiển thị và kiểm bookmark.
5. Đóng Chrome giữa lúc đọc sau khi state commit, mở PWA offline. Thư viện recent, progress, settings,
   bookmark, rule, ảnh cùng vị trí đúng. Mở 2 tab cùng tài liệu để thử race state; xác nhận kho còn nhất quán.
6. Lặp import khi file corrupt, ảnh missing, file cùng tên khác hash, duplicate exact hash, quota full,
   tắt app khi nhập; xác minh trạng thái, cancel/retry, manifest cũ/source hash không mất. Kiểm xóa bản
   local và membership, giữ file gốc bên ngoài và ảnh còn ref. Thử phiên bản app mới, reload sau update
   an toàn; khi offline, route read/bookmark vẫn hoạt động.

## 4. Hiệu năng

- Môi trường SC-001–SC-003 và mẫu: TXT 50 MiB ≥1 triệu từ, EPUB/DOCX 100 MiB ≥100 ảnh và ≥100.000 từ,
  PDF 100 MiB ≥200 trang. DOC có corpus spike riêng gồm file lớn có ảnh, báo cold converter/peak RAM.
- Chạy 5 lượt mỗi mẫu trong hồ sơ test đã offline-ready, phân biệt cold import và reopen đã normalize.
  Thu performance trace từ hành động open đến text có thể đọc, phản hồi các thao tác, frame intervals khi
  cuộn liên tục 30s, thời gian update visible text sau rule, peak memory tăng thêm so baseline các tiến
  trình Chrome phục vụ ToolReader. Đo thời gian open first content và reopen theo SC-001 cụ thể.
- Đạt: ít nhất 4/5 lượt open TXT ≤5s, EPUB/DOCX/PDF ≤10s, reopen ≤3s; p95 phản hồi ≤200ms, 95% khung ≤33ms,
  update visible replacement ≤1s ở 4/5 lượt, peak thêm ≤1,5 GiB, không crash. Kiểm tra devtools thấy chỉ
  viewport block/ảnh đang dùng, workers/canvas bị hủy khi đổi tài liệu. Đo initial JS/CSS target ≤150 KiB gzip.
- Không giảm fidelity hoặc bỏ file ảnh để cải thiện số đo. Đối chiếu hash, inventory và order cùng lượt.

## 5. Mobile / tablet

1. Dùng Playwright viewport 360, 390, 768, 1024 CSS px (dọc/ngang); Chrome Android phone/tablet và Chrome
   iPhone/iPad thật. Kiểm tra cài/mở web app khi platform hỗ trợ, online first và offline relaunch.
2. Thư viện, TOC drawer, settings, page-word input, search, long-press chọn từ, edit, bookmark, image pinch
   và close đều hoàn tất bằng touch. Text không overflow ngang, vùng fixed/zoom/bảng cuộn riêng có chủ đích;
   thanh điều khiển phù hợp safe-area, keyboard không che form, rotate/resize giữ locator. Fullscreen fallback
   ẩn toolbar khi platform chưa hỗ trợ fullscreen.
3. Thử OPFS không khả dụng/bị từ chối (dùng Blob fallback), quota/low-memory; đo RAM/time mở ảnh và import
   từng format. Thử DOC converter trực tiếp trên từng thiết bị; nếu không đủ tài nguyên, xác minh error code,
   dùng bundle từ máy tính qua Drive và đọc offline không khởi tạo converter. Xác nhận toàn bộ SC-012.

## 6. Google Drive và đa thiết bị (khi có cấu hình/tài khoản thử)

1. Hồ sơ A nhập TXT và DOC/DOCX/PDF có ảnh, chỉnh tiến độ, config chung/riêng, bookmark, nhóm và từ điển.
   Kết nối Google Drive, chọn sync tài liệu/dữ liệu cá nhân. Kiểm tra file raw, normalized bundle, ảnh/manifest,
   status, scopes đúng account. So hash byte source với bản trước upload. Manual sync và foreground resume.
2. Hồ sơ B trên máy khác hoặc mobile kết nối cùng account/OAuth app; discover folder/file, tải về, xác minh
   hash và bundle, tắt Internet, đọc ngay vị trí và ảnh, không chạy DOC converter với normalized revision ready.
   Kiểm metadata đúng scope; local-only doc trên A không xuất hiện trên B.
3. Ngắt online ở cả hai sau một lần sync: A sửa font, B thêm bookmark (hai key khác nhau), đồng mạng lại,
   cả hai thay đổi tồn tại. Sửa cùng rule/reading position khác nhau ở A và B, sync rồi giữ cả hai head,
   cho người đọc chọn giải quyết; sau sync hai máy thống nhất. Replay op data phải không duplicate.
4. Mô phỏng lost response, chunk upload gián đoạn, session expired/401/429/403/quota/Drive file moved or removed,
   download sai hash/revision, retry same logical op ID; kiểm request status/resume, local ready không biến mất,
   remote không sinh file trùng do retry. Dùng account B khác để xác minh không trộn outbox/token.
5. Disconnect Drive và mở lại offline; local file/metadata vẫn dùng được. Kiểm SC-010 10 lượt và ít nhất 5
   tình huống lỗi/xung đột. Chi tiết [drive-sync contract](contracts/drive-sync.md).

## 7. Backup, khôi phục và review cuối

Xuất full backup gồm file gốc/ảnh, normalized bundle và dữ liệu đọc, rồi nhập trong Chrome profile sạch khi
mất mạng. Đối chiếu hash, TOC, recent, progress, prefs, rules, bookmark. Xuất metadata-only, nhập vào profile
có file đúng hash hoặc file thiếu, thử ghép tài liệu và resolve conflict. Thử archive sai manifest/hash,
path traversal, quota/gián đoạn, kiểm state đang có vẫn hợp lệ. Ít nhất 5 lượt hợp lệ theo SC-011.
Nghiệm thu bộ định dạng mở rộng với ≥2 mẫu mỗi format theo SC-005 và kiểm toàn bộ luồng reader, sync, backup.
Thử 100 mục thư viện và 9/10 người lần đầu theo SC-009. Đối chiếu toàn bộ FR-001–039 và SC-001–012
trước khi công bố tính năng, bao gồm điều kiện DOC legacy và ảnh, tài liệu chưa đạt phải có trạng thái rõ.
