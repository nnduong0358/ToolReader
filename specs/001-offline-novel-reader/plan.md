# Implementation Plan: ToolReader – Đọc truyện offline đa định dạng

**Branch**: `001-offline-novel-reader` (định danh do Spec Kit xác định, workspace chưa có nhánh Git thực) | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Summary

Xây dựng một PWA nhẹ chạy trực tiếp trong Chrome trên máy tính, điện thoại và máy tính bảng.
Ứng dụng xử lý file trên thiết bị, lưu thư viện offline và sử dụng Google Drive tùy chọn để
chuyển truyện, ảnh, vị trí đọc, cấu hình, dấu trang và từ điển giữa các máy.

Mỗi định dạng có bộ nhập riêng và xuất về cùng mô hình `TextBlock` + `ImageBlock` có thứ tự,
định vị nguồn, mục lục và tài nguyên ảnh. Reader chỉ đọc mô hình này. PDF bố cục cố định
được biểu diễn bằng khối ảnh trang có tham chiếu PDF gốc, kèm văn bản định vị khi có.
DOC nhị phân được chuyển cục bộ sang DOCX bằng LibreOffice WebAssembly, rồi dùng chung bộ
nhập DOCX. Các engine nặng được tải độc lập, chạy trong worker và giải phóng khi hoàn tất.

## Technical Context

**Language/Version**: TypeScript 5.9+ strict, ES modules, Node.js 22.12+ build-time; npm lockfile.

**Primary Dependencies**: Preact 10.x stable + Vite + CSS native; Workbox (vite-plugin-pwa `injectManifest`);
TanStack Virtual core; Dexie (IndexedDB); `@zip.js/zip.js`, `saxes`, `parse5`, `markdown-it`;
`pdfjs-dist` (PDF.js); bản Writer WebAssembly ZetaOffice/LibreOffice + `zetajs` (legacy DOC/RTF/ODT);
`chardet`, TextDecoder và bảng chuyển mã tiếng Việt; `@noble/hashes` (hash SHA-256 gia tăng);
parser `foliate-js` cố định commit cho MOBI/AZW3/FB2 giai đoạn sau; Google Identity Services (GIS)
và Drive REST v3. Các phiên bản tương thích được cố định trong lockfile và manifest asset khi triển khai.

**Storage**: IndexedDB qua Dexie cho thư viện, metadata, lô block, index, tùy chỉnh, revision và outbox;
OPFS cho file gốc/ảnh lớn và file tạm, fallback Blob trong IndexedDB khi OPFS không khả dụng;
Cache Storage cho phiên bản app/engine/font. Drive là bản sao file nguyên gốc và nhật ký đồng bộ.

**Testing**: Vitest + kiểm thử fixture hợp lệ/bất thường cho adapter, normalization, text mapping,
phân trang, căn chỉnh, xung đột/khôi phục; Playwright chạy Chrome thực và Chromium dev;
Drive mock lỗi/gián đoạn và nghiệm thu có tài khoản thử nghiệm trên hai hồ sơ Chrome;
DevTools/trace đo thời gian, khung hình và bộ nhớ; kiểm thử cảm ứng thiết bị thật Android/iOS/iPadOS.

**Target Platform**: Chrome ổn định trên Windows, macOS, Linux; Chrome Android trên điện thoại/tablet;
Chrome iOS/iPadOS theo khả năng web API thực tế. HTTPS (localhost cho phát triển). Responsive từ 360 CSS px.

**Project Type**: Một SPA/PWA tĩnh, có thể cài đặt, không cần backend ứng dụng trong luồng đọc hoặc Drive.

**Performance Goals**: SC-001–SC-003 giữ nguyên (TXT 50 MiB ≤5s; EPUB/DOCX/PDF ~100 MiB ≤10s;
mở lại ≤3s trong 4/5 lần; p95 tương tác ≤200ms, 95% khung ≤33ms; đổi từ đang nhìn ≤1s;
RAM tăng thêm ≤1,5 GiB trong môi trường desktop spec). Budget app shell JS+CSS ban đầu ≤150 KiB gzip
không tính module nhập định dạng, font, worker và engine theo yêu cầu; tối ưu mobile bằng cửa sổ block nhỏ.
Đo riêng thời gian cold-start và bộ nhớ DOC/WASM trên corpus, lấy kết quả làm điều kiện nghiệm thu DOC.

**Constraints**: Đọc/import cục bộ sau khi các gói engine chính đã tải đủ; không gửi file để chuyển đổi.
Giữ nguyên byte nguồn, thứ tự chữ/ảnh, nội dung Unicode tiếng Việt/Hán, không chạy script từ file.
WASM legacy nặng tải khi cần, lưu sẵn để offline. Drive tùy chọn, chỉ truyền khi được cấp quyền;
người dùng kết nối lại khi token hết hạn. Hỗ trợ resize/xoay màn hình, touch, bàn phím, giảm dùng RAM.

**Scale/Scope**: 12 định dạng theo nhóm spec (kèm alias), thư viện 100+ truyện và truyện hàng triệu từ,
ảnh nhúng lớn; dữ liệu trên một người dùng với nhiều thiết bị. Bộ nhập DOC/DOCX/PDF được ưu tiên kiểm chứng.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Nguyên tắc | Kiểm tra trước nghiên cứu | Thiết kế sau Phase 1 |
|---|---|---|
| I. Offline Chrome | Đạt: kiến trúc PWA local-first | App shell, parser, worker, font, WASM cùng origin; xác minh cache đầy đủ; GIS chỉ khi kết nối Drive. |
| II. Trải nghiệm đọc | Đạt: một Reader và tùy chọn hiển thị | UI responsive, anchor nguồn, thay từ trên view, phân trang theo từ, zoom ảnh, mục lục, điều khiển cảm ứng. |
| III. Tài liệu lớn | Đạt: giữ SC-001–003 | Lô block, virtualized UI, ZIP theo entry, PDF range, asset riêng, giới hạn render/job, fixture và trace; DOC là rủi ro cần spike. |
| IV. Nội dung/tiếng Việt | Đạt: nguồn bất biến, adapter từng định dạng | Mapping nguồn, text/image blocks, codec legacy, ảnh gốc riêng, PDF page fallback, kiểm tra mất ảnh và trạng thái lỗi. |
| V. Google Drive | Đạt: tích hợp tùy chọn | Scope hẹp, hash, outbox bền vững, resumable upload, revision DAG, tải cục bộ đã xác minh, không token dài hạn trong storage. |

Không phát hiện vi phạm thiết kế constitution. Khả năng chạy engine DOC với bộ file thực, giấy phép phân phối,
chất lượng trích ảnh PDF và các ngưỡng SC là điều kiện kiểm chứng triển khai. Chưa có kết quả benchmark thực tế.

## Project Structure

### Documentation (this feature)

```text
specs/001-offline-novel-reader/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── document-adapter.md
│   ├── reader-ui.md
│   └── drive-sync.md
├── checklists/requirements.md
└── tasks.md                # Phase 2, tạo bởi speckit-tasks
```

### Source Code (repository root)

```text
src/
├── app/                    # App shell, routes, readiness, error boundary
├── components/             # Điều khiển UI dùng chung, dialogs, image viewer
├── features/
│   ├── library/             # Danh sách, nhóm, lịch sử, nhập file, tiến độ
│   ├── reader/              # Reader chung, virtual window, TOC, selection, search, pagination
│   ├── settings/            # Theme, font, layout, cấu hình riêng/chung
│   ├── dictionary/          # Quản lý quy tắc, preview, undo, nhập/xuất
│   ├── drive/               # Connect, outbox, truyền file, đồng bộ/conflicts
│   └── backup/              # Xuất/nhập, kiểm tra manifest và phục hồi
├── content/
│   ├── model.ts             # Canonical block types, locators, schema version
│   ├── normalize/          # Sắp block, NFC/index mapping, chương, validation
│   ├── adapters/           # txt, docx, legacy-word, pdf, epub, html, markdown, extended
│   ├── codecs/             # Nhận diện, giải mã UTF/GB/Big5/Windows và legacy Việt
│   └── projection/         # Thay từ, ánh xạ offsets, phân trang và tìm kiếm
├── workers/                # Import/analysis/hash, PDF worker bridge, legacy converter bridge
├── storage/                # Dexie schema, OPFS/Blob, commit/staging, quota/cleanup
├── sync/                   # Drive client, revisions, immutable ops, transfers
└── pwa/                    # Service worker, cache manifest, install/offline readiness
public/
├── icons/
└── engines/                # Asset engine đã pin, font, CMaps/WASM, license notices
converter/                 # Entry tách biệt nếu Writer WASM yêu cầu COOP/COEP
tests/
├── fixtures/               # File gốc, bản đối chiếu và ảnh theo từng format/encoding
├── unit/
├── contract/
├── integration/
└── e2e/                    # Chrome/offline/mobile/Drive/error/performance
```

**Structure Decision**: Một ứng dụng static tại repo root. Phân lớp domain content/storage/sync và UI
feature. `converter/` là entry build độc lập trong cùng origin để giới hạn ảnh hưởng của engine legacy
nếu cần cross-origin isolation; chỉ giao tiếp bằng job/result đã lưu cục bộ. Không có dịch vụ xử lý file online.

## Architecture

```mermaid
flowchart TD
    S[File cục bộ hoặc Drive] --> I[Import coordinator / staging]
    I --> A[Adapter theo định dạng trong worker]
    A -->|DOC / RTF / ODT| W[Writer WASM]
    W -->|DOCX tạm| A
    A --> N[Normalizer và kiểm chứng thứ tự]
    N --> T[Kho canonical blocks / mục lục]
    I --> O[Kho byte nguồn bất biến]
    N --> G[Kho tài nguyên ảnh]
    T --> P[Projection: đổi từ, tìm kiếm, phân trang]
    P --> R[Reader và ảnh phóng to]
    G --> R
    O -->|PDF page provider| R
    R --> M[Tiến độ, cấu hình, dấu trang, từ điển]
    O --> Q[Drive sync / backup]
    G --> Q
    T --> Q
    M --> Q
```

1. **Nhập và định dạng:** phát hiện bằng chữ ký/manifest/loại file, đọc file theo stream hoặc range,
   lưu nguồn nguyên byte (hash SHA-256) và tạo job có thể hủy. Adapter không truyền HTML thô vào UI.
2. **Chuẩn hóa:** adapter phát lô `TextBlock`/`ImageBlock` có thứ tự và provenance, TOC, tài nguyên,
   cảnh báo, view. Text giữ run nhấn mạnh/link an toàn, paragraph/heading/group và locator ổn định;
   ảnh được tách khỏi base64 và giữ kích thước, alt, vị trí ảnh. Ảnh trong cùng đoạn tách text tại vị trí
   xuất hiện và giữ group để render liền mạch. Ảnh nổi Word gắn với anchor nguồn.
3. **Lưu trữ:** staging file/asset trong OPFS, xác minh hash, commit manifest và block/index trong IDB.
   Bản staged được đọc sớm theo checkpoint có bảo vệ, trạng thái ready chỉ khi hoàn tất. Job lỗi không
   đụng generation đã commit của tài liệu. Đọc lại dùng normalized data, không parse lại file.
4. **Projection:** đọc theo lô, đổi từ một lượt trên text logic bằng quy tắc ưu tiên spec, tạo mapping
   display↔source. Search, phân trang, bookmark và anchor đều dùng mapping. Text/image là các block duy
   nhất của dòng đọc; UI chọn cách render reflow hoặc page. PDF trang gốc dùng ảnh logic render từ byte
   gốc và layer chữ định vị riêng, không chuyển toàn bộ PDF thành hàng trăm bitmap từ đầu.
5. **Render:** danh sách virtual theo block/chunk động, ResizeObserver và anchor offset, preload một
   cửa sổ nhỏ, giải phóng canvas/bitmap/object URL ngoài vùng nhìn. Không chuyển toàn truyện thành DOM.
   CSS media/container queries, safe-area, vùng chạm 44px, font fallback offline, ảnh scale theo vùng đọc,
   trên mobile mục lục/settings dạng drawer/sheet, desktop sidebar, giữ anchor khi layout đổi.
6. **Đồng bộ:** queue bền vững chỉ cho bản người dùng chọn; file gốc, ảnh đi kèm và normalized bundle
   portable được lưu cùng manifest hash. Sync bundle giúp đọc DOC trên mobile không cần chuyển đổi lại.
   Metadata đồng bộ bằng operation bất biến và quan hệ cha-con, hợp nhất mục độc lập, giữ song song
   phiên bản xung đột. Xác thực/tải file chỉ hoạt động khi online và quyền hợp lệ.

### Lựa chọn adapter theo nhóm định dạng

| Định dạng | Đường xử lý | Bảo toàn/giới hạn |
|---|---|---|
| TXT | TextDecoder stream + chardet + decoder legacy Việt | byte offset, NFC projection, nhận diện chương |
| DOCX | ZIP đọc từng entry + SAX XML OOXML | thứ tự run/drawing, inline/anchor, quan hệ ảnh per-part, style, table, footnote |
| DOC | Writer WASM → DOCX tạm → DOCX adapter | nguồn DOC giữ nguyên, DOCX tạm kiểm tra fidelity, font legacy theo run; page-render fallback nếu phần phức tạp |
| PDF | PDF.js worker + range reads | fixed page ImageBlock, text/ảnh reflow khi đủ tin cậy, thiếu text/đọc thứ tự không chắc dùng trang gốc |
| EPUB | ZIP + OPF/spine/nav/NCX + XHTML walker | text/ảnh trình tự spine, tài nguyên relative, fixed layout khi cần |
| MD/HTML | markdown-it tokens + parse5 allowlist walker | markdown/inline HTML và ảnh, không thực thi HTML/script/tải URL tự động |
| MOBI/AZW3/FB2 | parser từ foliate-js pin commit | chapter, ảnh, tài nguyên; corpus non-DRM |
| RTF/ODT | Writer WASM → DOCX tạm | dùng adapter chung, nguyên byte file gốc còn nguyên |

Quy tắc chi tiết được mô tả tại [document-adapter](contracts/document-adapter.md) và
[data-model](data-model.md). Quyết định, nguồn và giới hạn kỹ thuật tại [research](research.md).

### Mốc triển khai theo ưu tiên

| Mốc | Lát cắt chức năng và điều kiện xác nhận |
|---|---|
| Kiểm chứng sớm | DOC thật (Word 97–2003 và mẫu Word cũ), DOCX mixed-inline 100 MiB, PDF mixed/scanned; xác minh Writer WASM offline, xuất DOCX, bộ nhớ/cross-origin isolation, và corpus VI legacy. |
| v0.1 | PWA shell responsive, local storage ready, contract block, TXT/encoding, Reader, TOC/pagination, lưu vị trí và settings. |
| v0.2 | Quy tắc đổi từ, mapping nguồn, search, bookmark, import/export từ điển. |
| v0.3 | DOCX, DOC, PDF, EPUB, MD, HTML và ảnh/zoom; nghiệm thu fidelity với file thật, desktop/mobile. |
| v0.4 | Thư viện đầy đủ, recent, nhóm, lọc, dung lượng, dedupe. |
| v0.5 | Drive OAuth, chuyển file, normalized bundle, metadata, xung đột, phục hồi. |
| v1.0 | Sao lưu, MOBI/AZW3/RTF/ODT/FB2, hoàn thiện SC-001–SC-012. |

## Complexity Tracking

Không có vi phạm constitution cần ngoại lệ. Việc dùng Writer WASM cô lập và PDF.js là chi phí kỹ thuật
cần thiết để giữ khả năng đọc offline đa định dạng. Các engine tải độc lập với app shell.
