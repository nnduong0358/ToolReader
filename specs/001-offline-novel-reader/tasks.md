---

description: "Danh sách task triển khai ToolReader theo phase, thứ tự phụ thuộc và tiêu chí nghiệm thu"
---

# Tasks: ToolReader – Đọc truyện offline đa định dạng

**Input**: Tài liệu thiết kế tại `specs/001-offline-novel-reader/`.

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [document-adapter.md](contracts/document-adapter.md), [reader-ui.md](contracts/reader-ui.md), [drive-sync.md](contracts/drive-sync.md), [quickstart.md](quickstart.md), constitution v1.0.0.

**Tests**: Bao gồm các task kiểm thử được yêu cầu trong đặc tả, constitution và kế hoạch nghiệm thu. Viết kiểm thử hành vi trước phần triển khai tương ứng, xác nhận lỗi kỳ vọng, rồi kiểm chứng trên Chrome. Các kết quả đo, corpus và điều kiện nghiệm thu theo spec/quickstart.

**Organization**: 11 phase; Phase 3–10 lần lượt triển khai US1–US8 theo ưu tiên, có checkpoint nghiệm thu từng lát cắt. FR-001–039 và SC-001–012 đều thuộc phạm vi triển khai.

## Format: `[ID] [P?] [Story] Description`

- `[P]` là task có thể chạy song song với các task cùng nhóm độc lập sau khi các tiền đề được nêu đã hoàn tất.
- `[USn]` ánh xạ tới User Story trong spec. Task nền tảng, setup và nghiệm thu chung không có nhãn story.
- Đường dẫn file triển khai tính từ root repository. Citation `data-model.md` và `Entity.field` trong mỗi task xác định ràng buộc trường cần hiện thực và kiểm tra tại runtime; dùng tài liệu đó làm chuẩn.
- Mỗi task có đầu ra cụ thể. Task kiểm chứng chỉ được đánh dấu hoàn thành khi đã chạy kiểm tra tương ứng và ghi kết quả thực tế.

## Path Conventions

- `src/`: ứng dụng PWA, content engine, worker, storage, sync và UI theo plan.
- `public/`: icons, font/engine asset được pin phiên bản và license notices; `converter/`: entry chuyển đổi Word cô lập.
- `tests/`: fixture, unit, contract, integration, e2e và spike theo plan. File kiểm thử dùng dữ liệu synthetic hoặc file người dùng cho phép.
- `specs/001-offline-novel-reader/`: tài liệu thiết kế và các tiêu chí nghiệm thu hiện hành.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Khởi tạo một ứng dụng TypeScript + Vite + Preact, có build/test scripts và môi trường phục vụ PWA thống nhất.

- [X] T001 Khởi tạo root project bằng TypeScript 5.9+ strict, Preact, Vite, npm; khai báo dependency core/version tương thích theo plan.md, pin lockfile; dependency riêng từng định dạng thêm theo adapter phase và tạo scripts `dev`, `build`, `preview`, `typecheck`, `test`, `test:contract`, `test:e2e`, `test:perf` trong `package.json`, `package-lock.json`, `tsconfig.json`.
- [X] T002 [P] Tạo entry PWA và root app tại `index.html`, `src/main.tsx`, `src/app/App.tsx`; cấu hình route SPA `/`, `/read/:documentId`, `/settings`, `/dictionary`, `/drive`, `/backup` và error boundary bằng `src/app/routes.tsx`.
- [X] T003 [P] Cấu hình Vite module/worker splitting, build static, preview, route `converter/` và response header COOP/COEP dành cho converter theo R4, trong `vite.config.ts`, `converter/index.html`, `converter/main.ts`.
- [X] T004 [P] Cấu hình Vitest, Playwright Chrome thực/Chromium, test offline và viewport mobile, test artifacts riêng local trong `vitest.config.ts`, `playwright.config.ts`, `tests/e2e/support/browser.ts`, `tests/unit/app-smoke.test.ts` (smoke test scaffold).
- [X] T005 [P] Tạo corpus manifest và fixture generator cho Unicode/legacy, Word cũ/DOCX, PDF, EPUB, MD/HTML, media, file hỏng và tài liệu lớn theo quickstart/SC-001–006 trong `tests/fixtures/manifest.json`, `tests/fixtures/generate.ts`; lưu expected text/order/source hash, số mẫu và provenance cho mỗi fixture.
- [X] T006 [P] Tạo responsive design tokens, typography font tiếng Việt/Hán, theme sáng/tối/sepia, safe-area, control focus/touch và styles cơ sở trong `src/app/styles.css`, `public/fonts/manifest.json`; font dùng cục bộ hoặc fallback hệ thống.
- [X] T007 [P] Tạo web app manifest, app icons và cấu hình public client ID tùy chọn với typings trong `public/manifest.webmanifest`, `public/icons/icon.svg`, `.env.example`, `src/app/env.ts`; không yêu cầu OAuth cho đọc offline.
- [X] T008 Xác nhận scaffold bằng `npm ci`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run preview` theo `package.json` và `vite.config.ts`; sửa lỗi build/config trước khi đi tiếp.

**Checkpoint**: App shell chạy trên Chrome, build và test scripts tồn tại, có thể triển khai trên một origin HTTPS/localhost.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Hoàn thiện contract text/image block, kho file bất biến, pipeline import lô, cache offline và kiểm chứng sớm DOC/DOCX/PDF/encoding.

### Tests và mô hình chung

- [ ] T009 [P] Viết contract tests cho schema canonical, order/ID/locator, batch size, manifest readiness, missing asset, phiên bản schema, raw file hash, source↔display mapping trong `tests/contract/content-model.test.ts` theo data-model.md và document-adapter.md.
- [ ] T010 [P] Viết integration tests cho OPFS/Blob fallback, staging/commit, orphan cleanup, quota, interrupted import, duplicate hash và concurrent tabs trong `tests/integration/storage-recovery.test.ts`.
- [X] T011 [P] Định nghĩa, validate kiểu locator và anchor chuẩn trong `src/content/locators.ts` theo `data-model.md` (`SourceLocator.kind`, `SourceLocator.byteStart`, `SourceLocator.byteEnd`, `SourceLocator.decodedStart`, `SourceLocator.resourcePath`, `SourceLocator.nodePath`, `SourceLocator.charStart`, `SourceLocator.charEnd`, `SourceLocator.originalFormat`, `SourceLocator.derivedHash`, `SourceLocator.locator`, `SourceLocator.section`, `SourceLocator.path`, `XmlLocator.kind`, `XmlLocator.part`, `XmlLocator.path`, `XmlLocator.charStart`, `XmlLocator.charEnd`, `PdfLocator.kind`, `PdfLocator.page`, `PdfLocator.rect`, `PdfLocator.itemStart`, `PdfLocator.itemEnd`, `ReadingAnchor.sourceHash`, `ReadingAnchor.revisionId`, `ReadingAnchor.viewId`, `ReadingAnchor.blockId`, `ReadingAnchor.sourceLocator`, `ReadingAnchor.textOffset`, `ReadingAnchor.affinity`, `ReadingAnchor.quoteBefore`, `ReadingAnchor.quoteAfter`, `ReadingAnchor.positionRatio`).
- [X] T012 Hiện thực type `ContentBlock` dạng union và runtime validation của text/image, group, run, source span trong `src/content/model.ts` theo `data-model.md` (`BlockBase.id`, `BlockBase.order`, `BlockBase.source`, `BlockBase.groupId`, `BlockBase.chapterId`, `BlockBase.layout`, `BlockBase.layout.flow`, `BlockBase.layout.align`, `TextBlock.kind`, `TextBlock.role`, `TextBlock.text`, `TextBlock.runs`, `TextBlock.runs.start`, `TextBlock.runs.end`, `TextBlock.runs.bold`, `TextBlock.runs.italic`, `TextBlock.runs.underline`, `TextBlock.runs.href`, `TextBlock.headingLevel`, `TextBlock.paragraphPart`, `TextBlock.tableCell`, `TextBlock.tableCell.row`, `TextBlock.tableCell.column`, `TextBlock.tableCell.rowSpan`, `TextBlock.tableCell.columnSpan`, `TextBlock.sourceMapRef`, `ImageBlock.kind`, `ImageBlock.asset`, `ImageBlock.asset.kind`, `ImageBlock.asset.hash`, `ImageBlock.asset.renditionHash`, `ImageBlock.asset.pdfBlobHash`, `ImageBlock.asset.page`, `ImageBlock.asset.viewport`, `ImageBlock.asset.viewport.width`, `ImageBlock.asset.viewport.height`, `ImageBlock.asset.viewport.rotation`, `ImageBlock.asset.originalReference`, `ImageBlock.asset.reason`, `ImageBlock.alt`, `ImageBlock.width`, `ImageBlock.height`, `ImageBlock.sourceRect`, `ImageBlock.status`).
- [X] T013 [P] Định nghĩa metadata revision/view/batch, schema version và TOC contract trong `src/content/revision.ts` theo `data-model.md` (`ContentRevision.id`, `ContentRevision.documentId`, `ContentRevision.sourceHash`, `ContentRevision.companionManifestHash`, `ContentRevision.schemaVersion`, `ContentRevision.adapterVersion`, `ContentRevision.encodingProfile`, `ContentRevision.derivedRepresentationHashes`, `ContentRevision.state`, `ContentRevision.views`, `ContentRevision.warnings`, `ContentRevision.manifestHash`, `ContentRevision.createdAt`, `ContentView.id`, `ContentView.revisionId`, `ContentView.mode`, `ContentView.status`, `ContentView.blockCount`, `ContentView.batchCount`, `ContentView.textLayer`, `ContentView.capabilities`, `ContentView.pageCount`, `ContentView.warnings`, `ContentBatch.revisionId`, `ContentBatch.viewId`, `ContentBatch.index`, `ContentBatch.startOrder`, `ContentBatch.endOrder`, `ContentBatch.blockCount`, `ContentBatch.sourceRange`, `ContentBatch.textLength`, `ContentBatch.blocks`, `TableOfContentsEntry.id`, `TableOfContentsEntry.revisionId`, `TableOfContentsEntry.label`, `TableOfContentsEntry.level`, `TableOfContentsEntry.order`, `TableOfContentsEntry.parentId`, `TableOfContentsEntry.targetAnchor`, `TableOfContentsEntry.origin`).
- [X] T014 [P] Định nghĩa document, source blob, companion resource và asset model, kiểm tra identity/hash/length/path, nguồn bất biến trong `src/storage/document-model.ts` theo `data-model.md` (`Document.id`, `Document.sourceHash`, `Document.format`, `Document.originalFilename`, `Document.displayName`, `Document.bytes`, `Document.addedAt`, `Document.lastOpenedAt`, `Document.activeRevisionId`, `Document.localState`, `Document.syncEnabled`, `Document.groupIds`, `Document.encodingOverride`, `Document.globalDictionaryEnabled`, `SourceBlob.hash`, `SourceBlob.byteLength`, `SourceBlob.mime`, `SourceBlob.storageKey`, `SourceBlob.storageBackend`, `SourceBlob.verifiedAt`, `CompanionResource.documentId`, `CompanionResource.normalizedPath`, `CompanionResource.hash`, `CompanionResource.mediaType`, `CompanionResource.originalReference`, `Asset.hash`, `Asset.byteLength`, `Asset.mime`, `Asset.width`, `Asset.height`, `Asset.sourceRef`, `Asset.storageKey`, `Asset.fallbackAssetHash`, `Asset.status`).
- [X] T015 [P] Định nghĩa state machine import/stage/blob ref và lỗi có hành động khôi phục theo document-adapter.md trong `src/storage/job-model.ts`, `src/content/errors.ts`; áp dụng `data-model.md` (`ImportJob.id`, `ImportJob.documentId`, `ImportJob.inputHash`, `ImportJob.format`, `ImportJob.state`, `ImportJob.progress`, `ImportJob.stageId`, `ImportJob.error`, `ImportJob.adapterVersion`, `ImportJob.cancelRequested`, `ImportJob.createdAt`, `ImportJob.updatedAt`, `StorageStage.id`, `StorageStage.ownerJobId`, `StorageStage.reservedBytes`, `StorageStage.writtenRefs`, `StorageStage.state`, `StorageStage.leaseUntil`, `StorageStage.commitId`, `BlobReference.hash`, `BlobReference.ownerType`, `BlobReference.ownerId`, `BlobReference.purpose`).
- [X] T016 Tạo Dexie database, keys/indexes và versioned migrations cho các entity chung; repository commit/query theo doc/revision/view/order và sourceHash trong `src/storage/db.ts`, `src/storage/document-repository.ts`, `src/storage/content-repository.ts`.
- [X] T017 [P] Hiện thực OPFS read/write theo stream/range và IndexedDB Blob fallback, probe storage/quota/persist, incremental SHA-256, verify bytes/length và dọn file tạm trong `src/storage/blob-store.ts`, `src/storage/quota.ts`, `src/workers/hash.worker.ts` (FR-007, FR-039).
- [X] T018 Hiện thực staging journal, checkpoint từng batch, transactional publication của active revision, lease/Web Locks + IDB compare-revision, recovery/quota/garbage collection không xóa blob đang dùng, trong `src/storage/staging.ts`, `src/storage/recovery.ts`, `src/storage/locks.ts` (FR-005, FR-007, FR-039; SC-005).
- [X] T019 [P] Hiện thực normalizer chia batch, thứ tự block/fragment, Unicode NFC mapping không sửa source, kiểm inventory/hash/refs/size và source map trong `src/content/normalize/normalizer.ts`, `src/content/normalize/source-map.ts` theo `data-model.md` (`SourceMap.revisionId`, `SourceMap.blockId`, `SourceMap.ranges`, `SourceMap.ranges.decodedStart`, `SourceMap.ranges.decodedEnd`, `SourceMap.ranges.sourceLocator`, `SourceMap.ranges.sourceOffsets`, `ContentBatch.blocks`, `ContentBatch.sourceRange`).
- [X] T020 Tạo registry, source probe/magic bytes/manifest, lazy adapter contract `inspectSource`, `parse`, `dispose`, message version, ordered events, backpressure, cancel và lỗi theo [document-adapter.md](contracts/document-adapter.md) trong `src/content/adapters/registry.ts`, `src/content/adapters/adapter.ts`, `src/workers/import-protocol.ts` (FR-002–005, FR-036).
- [X] T021 Triển khai worker import/range reader, nguồn raw staging có hash, dedupe nhận biết, job coordinator `startImport/getImportState/cancelImport/retryImport`, progress, preview checkpoint có lease, bỏ stale messages và commit sau validation trong `src/workers/import.worker.ts`, `src/content/import-coordinator.ts` (FR-002, FR-005, FR-007, FR-029, FR-039).
- [X] T022 Triển khai `openContent`, `loadBlocks`, `loadAsset`, `closeContent` theo contract với batched reads, verified asset handle, image/PDF provider hook, source revision/capability, remote-only state và resource disposal trong `src/content/content-service.ts`, `src/content/asset-provider.ts` (FR-007–010).
- [X] T023 [P] Tạo asset version manifest theo format, Workbox injectManifest, app/worker/font/engine caching, offline readiness theo engine, progress/retry/cache lifecycle và safe update; không cache GIS/Drive response trong `src/pwa/service-worker.ts`, `src/pwa/engine-manifest.ts`, `src/pwa/offline-readiness.ts`, `public/engines/manifest.json` (FR-001, FR-036, FR-039).

### Kiểm chứng sớm (spikes theo quickstart §2)

Các spike làm trên corpus trước khi xây adapter hoàn chỉnh. T024–T027 có thể chạy độc lập sau khi setup, test harness và contract input/output cần thiết sẵn sàng, dùng riêng file thử nghiệm. Nếu bộ chuyển đổi chưa đạt, ghi nguyên nhân và phương án trong kết quả để sửa trong US4; các chức năng độc lập vẫn tiếp tục.

- [ ] T024 [P] Chạy spike DOC cũ thật (Word 6/95, 97–2003, ít nhất 2 mẫu mỗi nhóm), pin/probe Writer WASM/ZetaJS headless, xác minh license, COOP/COEP/offline cache, UNO DOC→DOCX, ảnh inline/floating/EMF/WMF và font Việt, cancel/failed/password/macro; đối chiếu raw hash, ảnh/text với bản tham chiếu, ghi thời gian/RAM và thiết bị hỗ trợ trong `tests/integration/spikes/legacy-word.spike.ts`, `tests/fixtures/legacy-word/qualification.json` (R4, SC-005).
- [ ] T025 [P] Chạy spike ZIP/SAX DOCX giữ text–image–text, floating/VML, per-part relationship, table/footnote, ảnh vector, file ~100 MiB; ghi fidelity/order/hash và trace trong `tests/integration/spikes/docx.spike.ts`, `tests/fixtures/docx/qualification.json` (R3, SC-001–003, SC-005).
- [ ] T026 [P] Chạy spike PDF.js local worker/range, fixed pages, text and image extraction, multi-column/scanned/rotation/mask, 200 trang ~100 MiB; đối chiếu page/text/image, xác định khi reflow phải fallback và lưu trace trong `tests/integration/spikes/pdf.spike.ts`, `tests/fixtures/pdf/qualification.json` (R5, SC-001–003, SC-005).
- [ ] T027 [P] Chạy spike encoding detection/decoding bằng BOM/TextDecoder/chardet + mapping Việt, Việt/Hán và ranh giới chunk; đối chiếu từng candidate với expected text/hash và ghi cases nhập nhằng trong `tests/integration/spikes/encodings.spike.ts`, `tests/fixtures/encodings/qualification.json` (R7, SC-004).
- [ ] T028 Chạy foundation contract/integration tests T009–T010, kiểm Workbox offline reload/cache header, commit failed/ready, file quota và kiểm SC liên quan bằng `tests/contract/content-model.test.ts`, `tests/integration/storage-recovery.test.ts`, `tests/e2e/pwa-foundation.spec.ts`; fix kết quả lỗi trong các module nền tảng.

**Checkpoint**: Mô hình nội dung, storage, worker, app shell/offline và import contract sẵn sàng cho user story; các rủi ro DOC/DOCX/PDF đã có kết quả kiểm chứng ban đầu. Hỗ trợ định dạng được xác nhận nghiệm thu trong US4/US8.

---

## Phase 3: User Story 1 - Mở và đọc truyện TXT offline (Priority: P1) 🎯 MVP

**Goal**: v0.1 tối thiểu mở và đọc TXT trong Chrome, bảng mã Việt/Hán đúng, import cục bộ, đọc và mở tiếp khi offline. FR-001–003, FR-005–007, FR-018, FR-026, FR-028, FR-029, FR-039.

**Independent Test**: Sau khi cài cache format TXT, tắt mạng; nhập UTF-8, UTF-16, Windows-1258, TCVN3, VNI, VIQR, GB18030/GBK và Big5, thử override, đọc TXT 50 MiB khi parse dần, đóng/mở lại Chrome đúng vị trí và giữ hash. SC-001–004, SC-005 phần TXT.

### Tests for User Story 1

- [X] T029 [P] [US1] Viết test codec và TXT adapter cho tối thiểu 3 mẫu mỗi nhóm FR-006, chunk boundary, BOM, lỗi giải mã, candidate/override, source locator và text equality trong `tests/unit/encoding.test.ts`, `tests/contract/txt-adapter.test.ts`.
- [ ] T030 [P] [US1] Viết luồng E2E import TXT offline, kéo thả/multi-file, progress/cancel/retry, read re-open, nguồn bất biến và kiểm mẫu 50 MiB trong `tests/e2e/txt-offline.spec.ts`.

### Implementation for User Story 1

- [X] T031 [P] [US1] Hiện thực streaming codec Unicode/Windows-1258/UTF-16/GB18030/GBK/Big5 và mapping TCVN3, VNI, VIQR theo R7, giữ state qua ranh giới chunk và byte/source mapping; đối chiếu golden fixtures từ spike trong `src/content/codecs/native.ts`, `src/content/codecs/vietnamese-legacy.ts`, `src/content/codecs/decode-stream.ts` (FR-006, FR-007).
- [X] T032 [US1] Hiện thực BOM/strict detection, chardet ranking + heuristic tiếng Việt/Hán, lấy mẫu/xem trước/báo mơ hồ, validate lựa chọn tay trong `src/content/codecs/detect.ts` (FR-006; data-model.md `ContentRevision.encodingProfile`, `Document.encodingOverride`).
- [X] T033 [US1] Triển khai TXT adapter phát text blocks/file locators theo dòng/chunk, đăng ký format TXT và probe; xử lý file rỗng/hỏng/unsupported, checkpoint lô/cancel và không rewrite raw source trong `src/content/adapters/txt.ts`, `src/content/adapters/registry.ts` (FR-003, FR-005–007, FR-039).
- [X] T034 [P] [US1] Tạo reading-state và recent repository/schema, lưu source anchors/progress và last opened thành công với debounce/checkpoint, commit khi chuyển truyện/visibility; multi-tab state nhất quán trong `src/storage/reading-repository.ts`, `src/storage/recent-repository.ts`, `src/storage/db.ts` (data-model.md `ReadingState.documentId`, `ReadingState.anchor`, `ReadingState.progressRatio`, `ReadingState.status`, `ReadingState.updatedAt`, `ReadingState.revisionHeads`, `RecentEntry.documentId`, `RecentEntry.lastOpenedAt`, `RecentEntry.removed`, `RecentEntry.revisionHeads`; FR-018, FR-028).
- [X] T035 [P] [US1] Tạo trang nhập file cục bộ trong `src/features/library/ImportPanel.tsx`, `src/features/library/EncodingDialog.tsx`: native file picker, drop multiple, xem encoding/candidate preview, chọn lại reset override, duplicate hash chọn rõ mục, progress/cancel/retry/quota và thông báo lỗi (FR-002, FR-005–006, FR-029, FR-039).
- [X] T036 [US1] Hiện thực Reader tối thiểu dùng TanStack Virtual core trên batch text/image contract, cache cửa sổ nhỏ, placeholder partial, vùng đọc có thể thao tác khi import, anchor restore khi mở lại/đổi encoding và dispose worker/object URL trong `src/features/reader/Reader.tsx`, `src/features/reader/VirtualContent.tsx`, `src/features/reader/reading-anchor.ts` (FR-007, FR-011, FR-018, FR-039).
- [X] T037 [US1] Tạo thư viện cục bộ tối thiểu/recent/open tiếp, kết nối route import/reader và trạng thái offline-ready theo format TXT; kiểm update offline trong `src/features/library/LibraryPage.tsx`, `src/app/routes.tsx`, `src/pwa/engine-manifest.ts` (FR-001, FR-026, FR-028).
- [X] T038 [US1] Chạy `tests/unit/encoding.test.ts`, `tests/contract/txt-adapter.test.ts`, `tests/e2e/txt-offline.spec.ts` và ghi kết quả SC-001–005 phần TXT tại `tests/e2e/results/txt-acceptance.json`; xử lý các lỗi liên quan codec, offline và resume trước checkpoint.

**Checkpoint**: Có MVP đọc TXT cục bộ, hỗ trợ đủ encoding chỉ định ở FR-006, nội dung hiển thị dần và có thể mở tiếp offline.

---

## Phase 4: User Story 2 - Đọc theo chương và tùy chỉnh trang đọc (Priority: P1)

**Goal**: Hoàn thiện v0.1 với mục lục, trang đọc responsive, phân trang theo số từ, cài đặt chung/riêng, tìm kiếm, dấu trang và phục hồi vị trí. FR-011–020.

**Independent Test**: Mở truyện có/không có chương; thử mục lục, 100/500/5000/50000 từ/trang, cỡ chữ/theme, nền chung/riêng, search, bookmark, ẩn toolbar/fullscreen/screen rotation; đóng mở lại đúng anchor. SC-006, SC-007 và phần US2 của SC-012.

### Tests for User Story 2

- [ ] T039 [P] [US2] Viết unit/contract test TOC authored/detected, ≥30 heading và 10 false positives, CJK counting, grapheme/fragment boundaries, ảnh biên trang, text-only/image-only, page count và anchor migration trong `tests/unit/toc.test.ts`, `tests/unit/pagination.test.ts`, `tests/contract/reader-projection.test.ts` (SC-006, SC-007).
- [ ] T040 [P] [US2] Viết E2E reader responsive 360/390/768/1024px hướng dọc/ngang, cài đặt riêng/chung, mode/word count, search/bookmark và reopen offline trong `tests/e2e/reader-controls.spec.ts` (SC-007, SC-012 phần US2).

### Implementation for User Story 2

- [X] T041 [P] [US2] Hiện thực TOC builder ưu tiên authored/heading/nav, fallback mẫu đầu dòng Chương/Chapter/第…章, validate cấp/thứ tự/target, bỏ link hỏng và nhận diện chapter hiện tại trong `src/content/normalize/toc.ts`; tích hợp producer TXT trong tác vụ T049 (FR-012, FR-013; data-model.md `TableOfContentsEntry.targetAnchor`, `TableOfContentsEntry.origin`, `TableOfContentsEntry.level`, `TableOfContentsEntry.order`).
- [ ] T042 [P] [US2] Hiện thực projected spans mặc định, source-display range/locator mapping, UTF-16 grapheme boundaries, anchor migrate theo byte/section/page/quote/progress trong `src/content/projection/offset-map.ts`, `src/content/projection/text-projection.ts` (FR-018, FR-019; data-model.md `ReadingAnchor.textOffset`, `ReadingAnchor.affinity`, `SourceMap.ranges`, projection key revision/view/rule/mode).
- [X] T043 [US2] Tiện ích đếm từ theo FR-015 + page index lazy/prefix count, giữ ảnh đúng boundary, trang chỉ ảnh, last page, jump/total khi hoàn tất và invalidate theo projection/word setting trong `src/content/projection/word-count.ts`, `src/content/projection/pagination.ts` (data-model.md `ReadingPreferences.wordsPerPage`, `ReadingAnchor.sourceLocator`).
- [X] T044 [P] [US2] Tạo repository/model và validation toàn bộ cài đặt chung/riêng, override theo field/reset/mode/wordsPerPage trong `src/features/settings/preferences-model.ts`, `src/storage/preferences-repository.ts` theo `data-model.md` (`ReadingPreferences.scope`, `ReadingPreferences.documentId`, `ReadingPreferences.fontFamily`, `ReadingPreferences.fontSize`, `ReadingPreferences.lineHeight`, `ReadingPreferences.paragraphSpacing`, `ReadingPreferences.contentWidth`, `ReadingPreferences.alignment`, `ReadingPreferences.textColor`, `ReadingPreferences.backgroundColor`, `ReadingPreferences.theme`, `ReadingPreferences.mode`, `ReadingPreferences.wordsPerPage`, `ReadingPreferences.toolbarAutoHide`, `ReadingPreferences.revisionHeads`) (FR-014–017).
- [X] T045 [P] [US2] Tạo CRUD dấu trang dựa source anchor, giữ bookmark/migrate vị trí khi target thay đổi trong `src/storage/bookmark-repository.ts`, `src/features/reader/BookmarkPanel.tsx` theo `data-model.md` (`Bookmark.id`, `Bookmark.documentId`, `Bookmark.label`, `Bookmark.anchor`, `Bookmark.createdAt`, `Bookmark.updatedAt`, `Bookmark.deleted`, `Bookmark.revisionHeads`) (FR-020).
- [X] T046 [US2] Hiện thực search worker quét batch projected text NFC + case-fold giữ dấu, kết quả incremental/count/next-prev, cancel khi query đổi, source hit mapping qua offsets trong `src/workers/search.worker.ts`, `src/content/projection/search.ts`, `src/features/reader/SearchPanel.tsx` (FR-019).
- [X] T047 [P] [US2] Xây TOC panel và pagination controls, chương/trang trước-sau/jump/page index trạng thái calculating, hiện target/active chapter, khả năng đọc không có chương trong `src/features/reader/TocPanel.tsx`, `src/features/reader/PageControls.tsx` (FR-012–015).
- [X] T048 [P] [US2] Xây SettingsPanel / ReaderToolbar responsive, theme/fonts/spacing/width/alignment/word setting, fullscreen theo capability và auto-hide, accessible keyboard/touch trong `src/features/settings/SettingsPanel.tsx`, `src/features/reader/ReaderToolbar.tsx`, `src/features/reader/reader.css` (FR-011, FR-014–017).
- [X] T049 [US2] Tích hợp TOC builder ở normalize/TXT, reader layout cuộn/phân trang, bookmark/search/settings/toolbar và offset-based restore khi resize, rotate, mode thay đổi; migrate Dexie schema US2 trong `src/content/normalize/normalizer.ts`, `src/features/reader/Reader.tsx`, `src/features/reader/reading-anchor.ts`, `src/storage/db.ts` (FR-011–020).
- [ ] T050 [US2] Chạy test TOC/pagination/projection và reader controls, thử cài đặt/rotation/reopen Chrome offline, ghi kết quả SC-006, SC-007 và SC-012 phần US2 trong `tests/e2e/results/reader-acceptance.json`, sửa lỗi tương ứng.

**Checkpoint**: v0.1 hoàn thiện. Trang đọc có TOC, hai mode, page size tùy chỉnh, tùy chọn đọc và tìm/đánh dấu hoạt động offline trên viewport desktop/mobile.

---

## Phase 5: User Story 3 - Đổi từ nhanh và quản lý từ điển (Priority: P1)

**Goal**: v0.2 đổi cụm từ ngay trên Reader, quản lý từ điển chung/riêng và áp dụng trên projection có mapping nguồn. FR-021–025; tích hợp FR-015, FR-018, FR-019.

**Independent Test**: Truyện có ≥1.000 lần `Diệp Phàm`, đổi thành `Ye Fan`, thử rule chung/riêng, overlap, case, whole-word, empty replacement, toggle/undo/xem gốc và export/import offline. Kiểm đoạn chưa mở, page index/search/anchor, source hash và truyện ngoài phạm vi. SC-007, SC-008.

### Tests for User Story 3

- [ ] T051 [P] [US3] Viết test rule scope/unique/options, ≥10 case overlap, carry qua text fragment, ảnh/chapter boundary, replace once, empty replacement, source↔display mapping và page/search invalidate trong `tests/unit/replacement.test.ts`, `tests/contract/dictionary.test.ts`.
- [ ] T052 [P] [US3] Viết test E2E chọn chữ mouse/long-press, đổi nhanh, live preview, reopen, CRUD, undo/import/export và hash gốc trong `tests/e2e/quick-replace.spec.ts` (SC-007, SC-008).

### Implementation for User Story 3

- [X] T053 [US3] Tạo dictionary/rule/undo schema, validate source/options/uniqueness/range scope và mutation history; thêm Dexie version và repository trong `src/features/dictionary/dictionary-model.ts`, `src/storage/dictionary-repository.ts`, `src/storage/db.ts` theo `data-model.md` (`Dictionary.id`, `Dictionary.scope`, `Dictionary.documentId`, `Dictionary.enabled`, `Dictionary.currentRevision`, `ReplacementRule.id`, `ReplacementRule.dictionaryId`, `ReplacementRule.sourceText`, `ReplacementRule.replacementText`, `ReplacementRule.caseSensitive`, `ReplacementRule.wholeWord`, `ReplacementRule.enabled`, `ReplacementRule.revisionHeads`, `ReplacementRule.deleted`, `RuleUndo.dictionaryId`, `RuleUndo.changeId`, `RuleUndo.previousValues`, `RuleUndo.currentHeads`, `Document.globalDictionaryEnabled`) (FR-022–025).
- [X] T054 [US3] Hiện thực literal matcher một lượt trên text nguồn, NFC/case options, whole-word theo ngôn ngữ, longest match/scope precedence, carry qua fragment cùng flow, giữ ảnh và không match qua ảnh/đoạn/chương, trong `src/content/projection/replacement.ts` (FR-022, FR-023).
- [ ] T055 [US3] Hiện thực cached mapped spans theo rule revision, mapping selection về source, deletion/insert affinity, view original, ưu tiên visible update rồi lazy projection phần sau, invalidate search/page caches; integrate `src/content/projection/text-projection.ts`, `src/content/projection/offset-map.ts`, `src/content/projection/pagination.ts`, `src/workers/projection.worker.ts` (FR-015, FR-018–019, FR-021–024; SC-002).
- [X] T056 [P] [US3] Tạo QuickReplace dialog và selection action cho chuột/cảm ứng, source editable, replacement, scope/case/whole-word, preview tại chỗ và focus return trong `src/features/reader/QuickReplace.tsx`, `src/features/reader/selection.ts` (FR-021, FR-023).
- [X] T057 [P] [US3] Xây DictionaryPage quản lý rule list/search/add/edit/toggle/delete, bật/tắt từ điển chung theo truyện, undo và show-original controls trong `src/features/dictionary/DictionaryPage.tsx`, `src/features/dictionary/RuleEditor.tsx` (FR-022–024).
- [X] T058 [US3] Hiện thực export/import từ điển theo scope, versioned JSON validation, preview rule conflict/duplicate và lựa chọn, commit trong `src/features/dictionary/dictionary-transfer.ts`, `src/features/dictionary/DictionaryImportDialog.tsx` (FR-025).
- [X] T059 [US3] Kết nối selection/dialog/rules với Reader, settings/route và projection, tự lưu vị trí sau thay từ, cập nhật page/search hits, load rules trước reopen trong `src/features/reader/Reader.tsx`, `src/features/reader/reading-anchor.ts`, `src/app/routes.tsx` (FR-021–025).
- [ ] T060 [US3] Chạy replacement/dictionary contract và E2E offline, kiểm ≥1.000 occurrences và ≥10 tình huống SC-008, kiểm source hash/anchor và thời gian visible replacement; ghi `tests/e2e/results/dictionary-acceptance.json`.

**Checkpoint**: v0.2 có tính năng đổi từ nhanh đầy đủ, giữ source và vị trí đọc, quản lý/xuất nhập từ điển offline.

---

## Phase 6: User Story 4 - Đọc truyện đa định dạng và ảnh nhúng (Priority: P2)

**Goal**: v0.3 hỗ trợ DOC, DOCX, PDF, EPUB, Markdown, HTML và ảnh trong cùng TextBlock/ImageBlock model, bảo toàn file gốc và đọc offline. Ưu tiên DOCX/DOC/PDF (FR-001–003, FR-005, FR-007–010, FR-012, FR-036, FR-039).

**Independent Test**: Nhập ≥2 mẫu/định dạng chính, DOC có cả Word 6/95 và 97–2003, ảnh inline/floating/bảng/anchor, EPUB spine, HTML/MD resource; PDF text/mixed/scanned, fixed/reflow, zoom/select/search; tắt mạng, mở lại đúng vị trí, kiểm ảnh/text order/hash, file lớn SC-001–003 và SC-005.

### Tests for User Story 4

- [ ] T061 [P] [US4] Viết contract tests DOCX order/runs/rel per-part, table/note, inline/floating/VML, fallback vector, legacy font, duplicate/missing image và DOC converter state/hash/fidelity theo spike trong `tests/contract/docx-adapter.test.ts`, `tests/integration/legacy-word.test.ts`.
- [ ] T062 [P] [US4] Viết tests PDF ranges/pages, scanned/rotation, fixed page text layer, reflow text/image geometry và order-uncertain fallback, cancellation/zoom/memory trong `tests/contract/pdf-adapter.test.ts`, `tests/integration/pdf-render.test.ts`.
- [ ] T063 [P] [US4] Viết contract tests EPUB OPF/NCX/spine/supplement, HTML/Markdown AST/inline HTML, relative/data resources, missing/remote consent, script/path/ZIP bomb/malformed file và order/hashes trong `tests/contract/epub-adapter.test.ts`, `tests/contract/markup-adapters.test.ts`, `tests/unit/archive-safety.test.ts`.
- [ ] T064 [P] [US4] Viết E2E đa định dạng offline, image zoom/touch, missing resource bổ sung, PDF fixed/reflow/anchor và corpus lớn trong `tests/e2e/multi-format.spec.ts` (SC-005, SC-007, SC-012).

### Implementation for User Story 4

- [X] T065 [P] [US4] Tạo shared ZIP reader theo entry/range và XML stream helpers, validate path/count/actual inflated size/CRC/XML content, giới hạn memory và archive bomb trong `src/content/adapters/archive-reader.ts`, `src/content/adapters/xml-reader.ts` (FR-005, FR-007, FR-036, FR-039).
- [X] T066 [P] [US4] Tạo safe markup/resource resolver theo parse5 allowlist, link/image/relative/embedded/data resolver, consent cho remote asset, missing placeholder và byte-preserving companion staging trong `src/content/adapters/markup-walker.ts`, `src/content/adapters/resource-resolver.ts` (FR-007, FR-008, FR-036; data-model.md `CompanionResource.normalizedPath`, `Asset.status`, `ImageBlock.asset.originalReference`, `ImageBlock.asset.reason`).
- [ ] T067 [US4] Hiện thực DOCX package/root/part relationships, styles/heading/numbering, media inventory và per-part relationship resolution dùng ZIP/XML helpers trong `src/content/adapters/docx/package.ts`, `src/content/adapters/docx/styles.ts` (FR-007, FR-012; R3).
- [ ] T068 [US4] Hiện thực DOCX walker tuần tự paragraph/run/table/cell/note/textbox/header/footer, run formatting/safe links, legacy font conversion theo run, inline/floating/VML/alternate content; emit text–image–text cùng group/anchor, không duplicate asset; warning phần chưa decode trong `src/content/adapters/docx/walker.ts`, `src/content/adapters/docx/images.ts` (FR-006–008).
- [ ] T069 [US4] Tích hợp DOCX adapter, ordered asset/block checkpoint, TOC, inventory validate, unsupported vector/complex presentation xử lý rendition local qua hook converter, xuất view khả dụng và lỗi rõ trong `src/content/adapters/docx.ts` (FR-003, FR-005, FR-007, FR-008, FR-012, FR-039).
- [X] T070 [P] [US4] Pin Writer WASM/ZetaJS build đã qua spike hoặc sửa/thử build thay thế theo R4; ship full local assets, font/filters, license notices, offline pack/header manifest trong `public/engines/manifest.json`, `public/engines/writer/manifest.json`, `public/engines/writer/LICENSES.md` (FR-001, FR-003).
- [ ] T071 [US4] Hiện thực converter headless job UNO load source read-only, macro/link/network disabled, save DOCX tạm filter đúng; derivedHash + optional PDF/raster rendition cho ảnh/structure khó, cancel/dispose/cleanup/peak handling trong `src/workers/legacy-converter.worker.ts`, `src/workers/legacy-converter-client.ts` (FR-003, FR-007–008, FR-036).
- [ ] T072 [US4] Hiện thực isolated route converter, crossOriginIsolated/probe, lưu job+anchor trước chuyển, progress/error/retry, mobile unsupported-device và quay lại từ shared store; DOC adapter chuyển DOCX vào chung pipeline, provenance converted, raw DOC vẫn riêng trong `converter/main.ts`, `src/content/adapters/legacy-word.ts`, `src/features/library/ConverterStatus.tsx` (FR-001, FR-003, FR-005, FR-007–008).
- [X] T073 [P] [US4] Gói PDF.js local worker/CMaps/font/WASM/ICC assets và PDF runtime lazy load theo version; range transport đọc blob nguồn, page task cancellation/disposal, pixel/DPR cap trong `public/engines/pdf/manifest.json`, `src/workers/pdf-client.ts`, `src/content/adapters/pdf/range-transport.ts` (FR-001, FR-010, FR-039).
- [X] T074 [US4] Hiện thực PDF fixed adapter logical page ImageBlock, viewport/page count/rotation/rect và text layer có source mapping/search/select trong `src/content/adapters/pdf/fixed.ts`, `src/content/adapters/pdf/page-text.ts` theo `data-model.md` (`PdfPageText.revisionId`, `PdfPageText.viewId`, `PdfPageText.page`, `PdfPageText.items`, `PdfPageText.items.text`, `PdfPageText.items.rect`, `PdfPageText.items.rotation`, `PdfPageText.items.sourceOrdinal`, `PdfPageText.readingOrderStatus`, `PdfPageText.textMap`, `ImageBlock.asset.pdfBlobHash`, `ImageBlock.asset.page`, `ImageBlock.asset.viewport`) (FR-010).
- [ ] T075 [US4] Hiện thực PDF reflow từ text/struct tree/operator geometry, đọc thứ tự text/image và asset crop xác minh được, lưu source rect/page; fallback fixed page/whole view và warning khi không chắc, scanned/không text; PDF adapter chọn capabilities đúng trong `src/content/adapters/pdf/reflow.ts`, `src/content/adapters/pdf.ts` (FR-007–010, FR-012).
- [ ] T076 [P] [US4] Hiện thực EPUB adapter container/OPF manifest, spine/nav/NCX, supplementary links, XHTML + relative assets theo order; fixed layout fallback, TOC authored và DRM/error checks trong `src/content/adapters/epub.ts` (FR-003, FR-005, FR-007–008, FR-012).
- [X] T077 [P] [US4] Hiện thực HTML adapter AST walker và Markdown token adapter bao gồm inline HTML xử lý inert, ảnh đi kèm và consent, heading/link an toàn theo common resolver trong `src/content/adapters/html.ts`, `src/content/adapters/markdown.ts` (FR-003, FR-007–008, FR-012, FR-036).
- [ ] T078 [US4] Hiện thực render ImageBlock inline/correct group, placeholder vị trí ảnh thiếu + bổ sung tài nguyên, lazy URL/bitmap cleanup; ImageViewer zoom/pan/pinch/close, accessible keyboard/touch và giữ anchor trong `src/features/reader/ImageBlockView.tsx`, `src/components/ImageViewer.tsx`, `src/features/library/CompanionResourceDialog.tsx` (FR-008, FR-009).
- [X] T079 [US4] Hiện thực PDF page provider UI window/canvas/text layer, page navigation/zoom/search/select theo viewport, reflow/fixed mode switch và locator tương ứng, disabled word-count/font-reflow controls cho fixed, thông báo PDF scanned/order warning; dùng chung renderer trong `src/features/reader/PdfPageView.tsx`, `src/features/reader/Reader.tsx`, `src/features/reader/reading-anchor.ts`, `src/content/asset-provider.ts` (FR-010, FR-014–019, FR-039).
- [X] T080 [US4] Đăng ký DOC/DOCX/PDF/EPUB/MD/HTML adapters và aliases trong registry, nối companion-resource/encoding UI, bộ asset manifest readiness đầy đủ, service worker cache pack và validation header offline converter, schema PDF page text/source maps trong `src/content/adapters/registry.ts`, `src/features/library/ImportPanel.tsx`, `src/pwa/engine-manifest.ts`, `src/pwa/service-worker.ts`, `src/storage/db.ts` (FR-001–003, FR-005–010).
- [ ] T081 [US4] Chạy tests đa định dạng và corpus Word legacy/DOCX/PDF/EPUB/HTML/MD; xác minh ảnh/hash/fidelity, cancel/reopen/zoom và desktop SC-001–003, SC-005; thử engine trực tiếp trên mobile, ghi khả năng/hạn chế đúng FR-001; sửa kết quả chưa đạt trước khi chấp nhận định dạng trong `tests/e2e/results/formats-acceptance.json`.

**Checkpoint**: v0.3 đủ nhóm định dạng chính, tất cả cùng schema text/image, PDF fixed/reflow phù hợp và ảnh nhúng được bảo toàn. DOC phải có kết quả corpus thực đạt fidelity và converter local trước khi xác nhận hỗ trợ hoàn chỉnh.

---

## Phase 7: User Story 5 - Quản lý thư viện cá nhân (Priority: P2)

**Goal**: v0.4 quản lý thư viện nhiều truyện, tìm/lọc/sắp xếp, recent, nhóm, trùng file, tiến độ và dung lượng cục bộ. FR-026–030.

**Independent Test**: Với thư viện 100 truyện, nhập file cùng tên khác hash/file cùng hash, mở nhiều truyện, tìm/lọc/sắp/group, gỡ history, xóa bản local; xác minh tiến độ, file gốc/ảnh dùng chung/bản cloud được giữ theo phạm vi. SC-009 phần thư viện.

### Tests for User Story 5

- [ ] T082 [P] [US5] Viết integration và E2E test 100 mục, duplicate identity/open existing/new independent, membership/remove recent, sort/filter/search, xác nhận xóa và ảnh shared retention trong `tests/integration/library.test.ts`, `tests/e2e/library-management.spec.ts` (SC-009).

### Implementation for User Story 5

- [X] T083 [P] [US5] Tạo repository nhóm và membership nhiều-nhiều, key độc lập, rename/delete group chỉ gỡ membership, lọc indexed; áp dụng `data-model.md` (`LibraryGroup.id`, `LibraryGroup.name`, `LibraryGroup.createdAt`, `LibraryGroup.revisionHeads`, `LibraryGroup.deleted`, `LibraryMembership.groupId`, `LibraryMembership.documentId`, `LibraryMembership.present`, `LibraryMembership.revisionHeads`, `Document.groupIds`) trong `src/storage/groups-repository.ts`, `src/features/library/group-model.ts` (FR-027).
- [X] T084 [P] [US5] Hiện thực search tên, sort/filter theo nhóm/format/state, tên/ngày nhập/recent/progress, rename display name, cập nhật recent và remove history giữ doc trong `src/features/library/library-query.ts`, `src/storage/recent-repository.ts` (FR-026–028).
- [X] T085 [US5] Hoàn thiện dedupe raw hash và doc identity trên coordinator/repository, open existing/tạo mục độc lập, cùng tên khác nội dung; xác định nguồn vật lý/tình trạng local/usage với shared refs trong `src/storage/document-repository.ts`, `src/content/import-coordinator.ts`, `src/features/library/DuplicateDialog.tsx` (FR-029, FR-030).
- [X] T086 [US5] Hiện thực remove document/local download và scope confirmation, giữ remote-only metadata đã sync, không xóa raw file bên ngoài/Drive, GC chỉ khi hết reference/lease, recent và membership cleanup trong `src/storage/library-removal.ts`, `src/features/library/RemoveDocumentDialog.tsx` (FR-030; data-model.md `Document.localState`, `Document.activeRevisionId`, `BlobReference.hash`, `BlobReference.ownerId`).
- [X] T087 [US5] Xây library grid/list responsive, trạng thái/tiến độ, recent, nhóm, search/sort/filter, dung lượng và rename/delete UI trong `src/features/library/LibraryPage.tsx`, `src/features/library/LibraryFilters.tsx`, `src/features/library/LibraryGroups.tsx` (FR-026–030).
- [X] T088 [US5] Tích hợp các repo/schema US5, cập nhật data on-open/import/remove, kiểm nhóm, recent và query hoạt động offline trong `src/storage/db.ts`, `src/features/library/LibraryPage.tsx`, `src/features/library/ImportPanel.tsx` (FR-026–030).
- [ ] T089 [US5] Chạy library integration/E2E 100 mục, kiểm nhóm/recent/duplicate/usage đúng, file ngoài/ảnh dùng chung không mất khi xóa bản local, ghi `tests/e2e/results/library-acceptance.json` (SC-009 phần thư viện).

**Checkpoint**: v0.4 có thư viện cá nhân đầy đủ, tiếp tục hoạt động độc lập với Google Drive.

---

## Phase 8: User Story 6 - Đọc tiếp trên máy khác qua Google Drive (Priority: P2)

**Goal**: v0.5 Drive tùy chọn, đồng bộ nguồn/ảnh/bundle đã chuẩn hóa và dữ liệu đọc, retry idempotent, xung đột nhiều thiết bị giữ cả giá trị. FR-031–036, FR-007, FR-030.

**Independent Test**: Hồ sơ Chrome A tải lên truyện DOC/DOCX/PDF/TXT và metadata đã chọn, hồ sơ B tải xuống, đọc tiếp offline ngay cùng anchor/settings/dictionary và ảnh (DOC bundle không chạy lại converter). Thay đổi offline độc lập và xung đột, mất mạng/quota/401, retry/no duplicate, đổi tài khoản. SC-010 và hash SC-005.

### Tests for User Story 6

- [ ] T090 [P] [US6] Viết Drive contract tests token account partition, scope, discover pagination, generated ID/multipart/resumable/range, 308/404/409/401/403/429/5xx, session expiry/lost response/remote changed, hash mismatch và queue retry bằng mock REST trong `tests/contract/drive-sync.test.ts`, `tests/integration/drive-transfers.test.ts`.
- [ ] T091 [P] [US6] Viết integration tests immutable ops DAG, parent missing/cycle, dedupe/replay, independent field merge, concurrent head/resolve/tombstone, concurrent rule uniqueness, outbox transaction/stop-sync/account-switch/portable manifest trong `tests/integration/sync-revisions.test.ts`, `tests/contract/portable-content.test.ts`.
- [ ] T092 [P] [US6] Viết E2E mock hai Chrome profile + manual real Drive test harness, chọn scope tài liệu, metadata, retry/cancel, download DOC normalized bundle và conflict UI, offline sau disconnect, dấu trang/anchor/settings trong `tests/e2e/drive-sync.spec.ts`, `tests/e2e/support/drive-real.ts` (SC-010).

### Implementation for User Story 6

- [X] T093 [P] [US6] Hiện thực GIS token model lazy online connect với `drive.file`/`drive.appdata`, authorized origin/client ID config, token RAM, about.get permissionId, reconnect/401/disconnect, no secret/cache/log; model account đúng partition trong `src/sync/auth.ts`, `src/sync/account-model.ts` theo `data-model.md` (`SyncAccount.accountKey`, `SyncAccount.emailLabel`, `SyncAccount.folderId`, `SyncAccount.enabled`, `SyncAccount.lastSuccessAt`, `SyncAccount.state`) (FR-031, FR-036).
- [ ] T094 [P] [US6] Hiện thực Drive REST client và discover paginated folder/raw/normalized/appData entries bằng appProperties, account/document/hash identity, permission/remote revision state và generated IDs, typed errors, trong `src/sync/drive-client.ts`, `src/sync/discovery.ts`, `src/sync/drive-document-model.ts` theo `data-model.md` (`DriveDocument.accountKey`, `DriveDocument.documentId`, `DriveDocument.remoteSourceId`, `DriveDocument.sourceHash`, `DriveDocument.normalizedManifestId`, `DriveDocument.assetIds`, `DriveDocument.remoteState`, `DriveDocument.lastVerifiedAt`) (FR-032, FR-034–036).
- [X] T095 [P] [US6] Hiện thực portable manifest exporter/parser/validator, include canonical batches/TOC/source map/companion/original assets/derived PDF rendition, schema/adapter versions, validate references and SHA-256/length trước publish/commit, trong `src/content/portable-manifest.ts`, `src/sync/portable-content.ts` theo `data-model.md` (`PortableContentManifest.documentId`, `PortableContentManifest.sourceHash`, `PortableContentManifest.revisionId`, `PortableContentManifest.schemaVersion`, `PortableContentManifest.adapterVersion`, `PortableContentManifest.views`, `PortableContentManifest.batches`, `PortableContentManifest.batches.path`, `PortableContentManifest.batches.hash`, `PortableContentManifest.batches.byteLength`, `PortableContentManifest.assets`, `PortableContentManifest.assets.hash`, `PortableContentManifest.assets.byteLength`, `PortableContentManifest.assets.mime`, `PortableContentManifest.derivedPayloads`, `PortableContentManifest.derivedPayloads.hash`, `PortableContentManifest.derivedPayloads.byteLength`, `PortableContentManifest.derivedPayloads.mime`, `PortableContentManifest.tocHash`, `PortableContentManifest.sourceMapHashes`, `PortableContentManifest.companionResources`, `PortableContentManifest.manifestHash`) (FR-007, FR-008, FR-032, FR-034).
- [ ] T096 [P] [US6] Định nghĩa transfer state/retry policy và account-local durable repo, validate range/hash/remote ID/session visibility, trong `src/sync/transfer-model.ts`, `src/storage/transfer-repository.ts`, `src/storage/db.ts` theo `data-model.md` (`Transfer.id`, `Transfer.accountKey`, `Transfer.direction`, `Transfer.payloadHash`, `Transfer.expectedBytes`, `Transfer.remoteId`, `Transfer.sessionUri`, `Transfer.offset`, `Transfer.remoteRevision`, `Transfer.state`, `Transfer.retryAt`, `Transfer.error`) (FR-035, FR-036).
- [X] T097 [US6] Hiện thực multipart và resumable upload source/asset/batches, reserve/persist ID trước create, chunk/range/status probe, 308 resume, 404 session mới cùng ID, 409 verify ID+hash, backoff/401/403/cancel, trong `src/sync/upload.ts` theo drive-sync.md (FR-032, FR-035).
- [X] T098 [US6] Hiện thực download alt=media/Range resume khi revision khớp, verify whole hash/length, stage/cleanup và giữ dữ liệu cũ khi remote changed/unreadable trong `src/sync/download.ts` (FR-032, FR-035; SC-005).
- [X] T099 [P] [US6] Định nghĩa immutable operation/head/conflict model, schema/account validation, field-level entity key, parents DAG và tombstone semantics trong `src/sync/revision-model.ts` theo `data-model.md` (`SyncOperation.opId`, `SyncOperation.accountKey`, `SyncOperation.deviceId`, `SyncOperation.entityKey`, `SyncOperation.kind`, `SyncOperation.parents`, `SyncOperation.value`, `SyncOperation.createdAt`, `SyncOperation.state`, `SyncHead.accountKey`, `SyncHead.entityKey`, `SyncHead.headOpIds`, `SyncConflict.id`, `SyncConflict.entityKey`, `SyncConflict.headOpIds`, `SyncConflict.displayVariants`, `SyncConflict.state`, `SyncConflict.resolutionOpId`) (FR-033–034).
- [ ] T100 [US6] Hiện thực immutable op store/outbox, sync account partition, head/parent indexes, device identity, transaction atomic local metadata+operation, initial baseline ops khi bật sync, pending parent/quarantine, trong `src/storage/sync-repository.ts`, `src/storage/db.ts` (FR-033, FR-034).
- [X] T101 [US6] Hiện thực merge DAG field-level, dedupe/op integrity, independent keys, concurrent heads giữ cả variants, tombstone conflict, resolution gồm tất cả heads, replay không rollback và conflict mới sau resolve; duplicate rule uniqueness trong `src/sync/revision-merge.ts` (FR-034; data-model.md `SyncOperation.parents`, `SyncHead.headOpIds`, `SyncConflict.resolutionOpId`, `ReplacementRule.sourceText`, `ReplacementRule.enabled`).
- [ ] T102 [US6] Kết nối local edits document/group/membership/recent/reading/preferences/bookmark/dictionary/rule/undo với sync mutations cùng transaction và scope personal-data, duy trì field revision heads, khi chưa sync vẫn ghi local; implement `src/sync/mutations.ts`, cập nhật `src/storage/document-repository.ts`, `src/storage/groups-repository.ts`, `src/storage/recent-repository.ts`, `src/storage/reading-repository.ts`, `src/storage/preferences-repository.ts`, `src/storage/bookmark-repository.ts`, `src/storage/dictionary-repository.ts`, `src/storage/library-removal.ts` (FR-030, FR-033, FR-034, FR-036).
- [ ] T103 [US6] Hiện thực journal immutable op/batch publish/read appDataFolder theo account và paginated discovery, dependencies replay, operation complete sau xác nhận remote existence/hash; dừng các mục ngừng sync, quarantine incompatible schema trong `src/sync/journal.ts` (FR-033–036).
- [ ] T104 [US6] Hiện thực sync orchestrator queue, publish raw/assets/bundle trước manifest, download verify bundle rồi publish local revision, local/remote-only identity và source cap, per-account locks, resume on online/visibility/manual, no duplicate upload, retry/cancel và progress trong `src/sync/coordinator.ts`, `src/sync/document-sync.ts` (FR-031–036). Bundle hợp lệ đọc DOC trực tiếp không khởi tạo converter.
- [X] T105 [P] [US6] Xây Drive page account connect/disconnect/visible status, chọn tải tài liệu/personal-data, remote library và manual sync, transfer progress/pause/retry/auth/error trong `src/features/drive/DrivePage.tsx`, `src/features/drive/SyncControls.tsx`, `src/features/drive/TransferList.tsx` (FR-031–035).
- [X] T106 [P] [US6] Xây ConflictPanel hiển thị concurrent values cho reading prefs/anchor/bookmark/rule/field, chọn hoặc sửa resolution, giữ conflict chưa xử lý và hiện xung đột mới khi heads đổi trong `src/features/drive/ConflictPanel.tsx` (FR-034).
- [X] T107 [US6] Tích hợp chọn sync multi-doc, remote-only download/open/offline badge, last success/error, remove local giữ metadata/cloud, conflict indication và route; bind UI với coordinator, giữ app local usable khi token hết trong `src/features/library/LibraryPage.tsx`, `src/features/reader/Reader.tsx`, `src/features/drive/DrivePage.tsx`, `src/app/routes.tsx` (FR-026, FR-030–036).
- [ ] T108 [US6] Chạy mocked Drive tests T090–T092, 2 profile, lost response/retry/merge/reconnect/quota/disconnect và remote-only open đã verify, sửa lỗi đồng bộ; ghi `tests/e2e/results/drive-mock-acceptance.json`.
- [ ] T109 [US6] Chạy luồng Drive thật theo quickstart §6 bằng OAuth project/test account được cấp quyền: 10 lượt hai thiết bị/hồ sơ, ≥5 lần lỗi/xung đột, byte/hash gốc, ảnh/bundle, anchor/prefs/rules, offline reopen và không trùng khi retry; ghi `tests/e2e/results/drive-real-acceptance.json` (SC-005, SC-010). Nếu môi trường chưa có quyền/tài khoản test, ghi kết quả kiểm chứng đã có và blocker cụ thể để tiếp tục kiểm chứng khi quyền sẵn sàng.

**Checkpoint**: v0.5 đồng bộ file và dữ liệu đọc giữa thiết bị, xử lý xung đột/retry. Chỉ xác nhận SC-010 khi đã có kết quả thử Drive thật theo yêu cầu, ngoài các test mock.

---

## Phase 9: User Story 7 - Sao lưu và khôi phục dữ liệu thư viện (Priority: P3)

**Goal**: Khôi phục thư viện cá nhân và cả file/ảnh/bundle đã chọn offline, hỗ trợ metadata-only, preview/merge và bảo toàn dữ liệu đích. FR-037–038.

**Independent Test**: Xuất metadata-only hoặc full backup, nhập vào hồ sơ mới offline; thử file thiếu/trùng hash, conflict, archive lỗi/unsafe, import gián đoạn; so dữ liệu, source hash, assets, anchors, rule và không chứa credentials. SC-011, SC-005.

### Tests for User Story 7

- [ ] T110 [P] [US7] Viết tests format versioned ZIP manifest/entry validation, missing/corrupt/hash, path traversal, quota failure, conflict/matching same hash và metadata-only/full restore staged trong `tests/contract/backup.test.ts`, `tests/integration/backup-recovery.test.ts`.
- [ ] T111 [P] [US7] Viết E2E xuất/nhập offline ở hồ sơ sạch/hiện có, kiểm preview/missing file/merge và dữ liệu đích khi lỗi, giữ nguồn/ảnh/bundle/reading metadata, trong `tests/e2e/backup-restore.spec.ts` (SC-011).

### Implementation for User Story 7

- [ ] T112 [US7] Tạo backup schema/manifest validation, metadata snapshots và heads, danh sách payload/path/hash/length/missing; lọc credentials/session URI theo drive-sync.md trong `src/features/backup/backup-model.ts` theo `data-model.md` (`BackupManifest.schemaVersion`, `BackupManifest.createdAt`, `BackupManifest.mode`, `BackupManifest.documents`, `BackupManifest.payloads`, `BackupManifest.payloads.hash`, `BackupManifest.payloads.length`, `BackupManifest.payloads.path`, `BackupManifest.missingHashes`), cùng metadata snapshots/heads nêu trong entity (FR-037–038).
- [ ] T113 [US7] Hiện thực stream ZIP export metadata-only/full, enumerate doc refs/raw/companion/image/bundle, kiểm reported missing payload/dung lượng, local file download và progress/cancel, trong `src/features/backup/export-backup.ts` (FR-037; SC-005).
- [X] T114 [US7] Hiện thực inspect/validate import ZIP trước commit, path/size/schema/hash/reference/credentials checking, staging lease và lỗi, trong `src/features/backup/inspect-backup.ts` (FR-038).
- [ ] T115 [US7] Hiện thực restore preview/selection/match documentId+sourceHash, nhiều doc cùng hash cần người dùng chọn; missing nguồn có thể gắn file đúng hash, hợp nhất metadata/revision heads và conflict, atomic commit generation/refs, rollback/GC on failure trong `src/features/backup/restore-backup.ts` (FR-038).
- [X] T116 [US7] Xây BackupPage và progress/export mode/missing report, restore preview conflicts, bổ sung file và confirm flow, kết nối route trong `src/features/backup/BackupPage.tsx`, `src/features/backup/RestorePreview.tsx`, `src/app/routes.tsx` (FR-037–038).
- [ ] T117 [US7] Chạy ≥5 lượt backup hợp lệ offline, kiểm file hash/asset/metadata, restore không có nguồn/duplicate, hỏng và interrupted import giữ thư viện đích; ghi kết quả `tests/e2e/results/backup-acceptance.json` (SC-005, SC-011).

**Checkpoint**: Người dùng sao lưu và phục hồi toàn bộ dữ liệu ToolReader đã chọn, kể cả nội dung DOC đã chuẩn hóa và trạng thái đọc.

---

## Phase 10: User Story 8 - Mở thêm định dạng truyện phổ biến (Priority: P3)

**Goal**: Hoàn tất nhóm mở rộng của v1.0 gồm MOBI, AZW3, RTF, ODT và FB2 không DRM bằng cùng adapter/reader pipeline. FR-004–005, FR-007–008, FR-012.

**Independent Test**: Nhập ≥2 mẫu/định dạng mở rộng có chữ/chương/ảnh, thử offline, tìm/đổi từ, cài đặt/anchor, zoom, file khóa/unsupported, backup và đồng bộ. SC-005 và phần liên quan SC-007, SC-008, SC-010, SC-011.

### Tests for User Story 8

- [ ] T118 [P] [US8] Viết fixture/contract test MOBI/AZW3/FB2 non-DRM, section order/chapters/resources/image positions, unsupported/DRM/malformed; RTF/ODT Unicode + legacy fonts + images/metadata và hash preservation trong `tests/contract/ebook-adapters.test.ts`, `tests/integration/extended-word.test.ts`.
- [ ] T119 [P] [US8] Viết E2E nhóm mở rộng offline, search/settings/replace/anchor/zoom, roundtrip bundle qua backup/Drive mock trong `tests/e2e/extended-formats.spec.ts` (SC-005).

### Implementation for User Story 8

- [X] T120 [P] [US8] Pin phiên bản/commit parser foliate-js tương thích theo R6 trong `package.json`, `package-lock.json`, khai báo source/license/assets, tạo adapter MOBI/AZW3/FB2 parse chapter/sections/resources, phát block theo schema (không dùng renderer iframe), kiểm DRM/error và bộ nhớ bằng `src/content/adapters/extended/folio.ts`, `src/content/adapters/extended/ebook.ts`, `public/engines/ebooks/manifest.json` (FR-004, FR-005, FR-007–008, FR-012).
- [X] T121 [P] [US8] Mở rộng legacy Word converter sang RTF/ODT (filter phù hợp), dùng DOCX adapter chung, giữ raw source và converted locator/asset, hỗ trợ fallback/read normalized bundle theo device trong `src/content/adapters/extended/office.ts`, `src/workers/legacy-converter.worker.ts` (FR-004–005, FR-007–008).
- [X] T122 [US8] Đăng ký format mở rộng, probe alias/capability, adapter assets/cache readiness, thư viện format filter và trạng thái unsupported/locked, reuse projection/reader/backup/Drive theo contract trong `src/content/adapters/registry.ts`, `src/pwa/engine-manifest.ts`, `src/features/library/LibraryFilters.tsx` (FR-001, FR-004, FR-005).
- [ ] T123 [US8] Chạy contract test và E2E ≥2 file mỗi format mở rộng, đối chiếu nguyên text/ảnh/hash/TOC và reuse projection, đọc offline/backup/Drive bundle; ghi `tests/e2e/results/extended-formats-acceptance.json` (SC-005 cùng tiêu chí liên quan).

**Checkpoint**: Toàn bộ 12 định dạng chính + mở rộng (và alias) được nối vào reader thống nhất, nhóm nào hỗ trợ phải đạt corpus nghiệm thu tương ứng.

---

## Phase 11: Polish & Cross-Cutting Concerns

**Purpose**: Nghiệm thu v1.0 về hiệu năng, khả năng dùng trên màn hình nhỏ, bảo toàn nội dung, offline, Drive và dữ liệu phục hồi. Hoàn tất từng FR/SC và sửa các lỗi phát hiện.

- [ ] T124 [P] Thực thi performance harness SC-001–003 với 5 lượt/mẫu TXT 50 MiB, DOCX/EPUB ~100 MiB + 100 ảnh, PDF ~100 MiB/200 trang, đo first content (≤5s TXT, ≤10s định dạng rich), reopen ≤3s, tương tác p95 ≤200ms, 95% frame ≤33ms, rule ≤1s, peak thêm ≤1,5 GiB; DOC đo cold converter/RAM riêng; ghi trace và app-shell JS/CSS gzip ≤150 KiB target trong `tests/e2e/performance.spec.ts`, `tests/e2e/results/performance.json` (FR-039).
- [ ] T125 Tối ưu theo kết quả T124 các hotspot thực tế (batch/read window, worker cancel/backpressure, index cache, image/canvas memory, lazy engine, startup), chạy lại cùng corpus/trace; sửa module tương ứng trong `src/content/import-coordinator.ts`, `src/content/projection/text-projection.ts`, `src/content/projection/pagination.ts`, `src/features/reader/VirtualContent.tsx`, `src/content/asset-provider.ts` và cập nhật `tests/e2e/results/performance.json` đến khi đạt ngưỡng, không giảm fidelity (SC-001–003).
- [ ] T126 [P] Kiểm chứng Chrome mobile/tablet thực Android/iPhone/iPad và Playwright widths 360/390/768/1024 portrait/landscape, install/offline, touch targets ≥44px, rotate anchor, long press/zoom, drawer/keyboard/safe-area, OPFS fallback và DOC bundle fallback; ghi `tests/e2e/mobile.spec.ts`, `tests/e2e/results/mobile-acceptance.json` (SC-012, FR-001, FR-011).
- [ ] T127 [P] Kiểm chứng 20 lượt thay font/theme/mode/words/rule + reopen, 10/10 zoom close giữ anchor, 9/10 người lần đầu hoàn tất luồng trong 3 phút, thư viện 100 mục; ghi kiểm chứng tại `tests/e2e/results/reader-library-usability.json` và xử lý lỗi UX/responsive thực tế (SC-007, SC-009, SC-012).
- [ ] T128 [P] Rà soát lỗi an toàn và dữ liệu của toàn pipeline bằng corpus hỏng/DRM/ZIP path traversal/zip bomb/script/macro/unsafe URL/thiếu ảnh/quota, storage lease/ref, token/session URI không log/backup, app update offline header/cache; chạy test liên quan và bổ sung case regression khi phát hiện lỗi trong `tests/integration/security-and-recovery.test.ts`, `tests/e2e/results/security-recovery.json` (FR-005, FR-007–008, FR-030, FR-035–038).
- [X] T129 Rà soát pinned dependencies/engine license notices, HTTPS SPA/SW cache update và converter isolation headers, test build preview/offline-ready đầy đủ; sửa config/manifest khi cần trong `package.json`, `package-lock.json`, `vite.config.ts`, `public/engines/manifest.json`, `src/pwa/service-worker.ts` (FR-001).
- [ ] T130 Chạy full `npm run typecheck`, `npm run test`, `npm run test:contract`, `npm run test:e2e`, `npm run test:perf`, `npm run build` và nghiệm thu trên build Chrome theo quickstart; xác nhận roundtrip source hash/ảnh/text của ≥2 mẫu cho từng định dạng (import/đọc, backup/restore, truyền Drive), các lỗi đã sửa qua regression trong `tests/e2e/results/regression-summary.json`.
- [X] T131 Đối chiếu bằng chứng nghiệm thu từng FR-001–039, SC-001–012, 8 user story và constitution; ghi kết quả/điểm chưa đạt hoặc blocker thực tế (thiết bị, corpus, quyền Drive, engine), kèm liên kết test/trace trong `tests/e2e/results/release-acceptance.json`; xử lý các regression còn tái hiện trước khi công nhận v1.0.

**Checkpoint**: v1.0 có bằng chứng nghiệm thu chức năng, benchmark và thử trên thiết bị/Tài khoản Drive phù hợp. Trạng thái nghiệm thu mỗi SC dựa trên số đo và kiểm thử thực tế.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: T001 mở đầu; T002–T007 sau T001 có thể triển khai trên file riêng; T008 xác nhận build/test.
- **Phase 2 (Foundation)**: sau setup. Viết tests T009–T010 trước; locator T011 → model T012 → revision T013; T014–T015 độc lập sau locator. T016 schema sau type/model; T017 blob và T018 stage trước publish/normalizer/coordinator; T019–T023 cung cấp canonical pipeline/engine cache. T024–T027 có thể spike độc lập khi tooling/corpus/contract tương ứng sẵn sàng. T028 là checkpoint nền tảng.
- **Phase 3–10**: đều cần T028. Thứ tự mặc định P1 → P2 → P3 theo spec, riêng các adapter/parser và dịch vụ độc lập có thể tiến hành song song như bên dưới.
- **Phase 11**: sau phần chức năng cần kiểm chứng. Các trace/test độc lập có thể chạy riêng, việc sửa lỗi theo số đo và nghiệm thu cuối sau những kiểm chứng tương ứng.

### User Story Dependencies

```mermaid
flowchart TD
    Setup[Phase 1 Setup] --> Foundation[Phase 2 Foundation + spikes]
    Foundation --> US1[US1 TXT offline]
    US1 --> US2[US2 Reader / TOC / settings]
    US2 --> US3[US3 Đổi từ]
    Foundation --> Parser4[US4 Bộ nhập định dạng]
    Parser4 --> US4[US4 Đọc đa định dạng]
    US3 --> US4
    US1 --> Core5[US5 Repository / truy vấn thư viện]
    Core5 --> US5[US5 Thư viện đầy đủ]
    US4 --> US5
    US2 --> US6[US6 Drive]
    US3 --> US6
    US4 --> US6
    US5 --> US6
    US5 --> US7[US7 Sao lưu]
    US6 --> US7
    US4 --> US8[US8 Định dạng mở rộng]
    US6 --> US8
    US7 --> US8
    US8 --> Polish[Phase 11 Nghiệm thu]
```

| Story | Tiền đề tích hợp chính | Lát cắt kiểm thử độc lập |
|---|---|---|
| US1 | Foundation | TXT source → canonical blocks → Reader → mở lại offline. |
| US2 | US1 | Truyện fixture đã nhập; TOC/settings/pagination/search/bookmarks dùng projection. |
| US3 | US2 | Quy tắc đổi từ qua source-display mapping; thử riêng và dùng chung trên fixture local. |
| US4 | Foundation cho parser, US1–3 cho UI/projection, spike tương ứng cho engine | Nhập từng format vào cùng block contract, xem ảnh/PDF và offline. |
| US5 | US1 cho local import/state; sau US4 cho thư viện đầy đủ các format | Data/repository có thể dùng fixture; thư viện đủ chức năng trên 100 doc. |
| US6 | US2–US5 cho dữ liệu đọc/bundle/repository | Hai Chrome profile dùng cùng account + kiểm offline, xung đột, retry. |
| US7 | US5 và portable manifest/conflict merge của US6 | Sao lưu toàn bộ dữ liệu local, khôi phục vào profile sạch hoặc đang có dữ liệu. |
| US8 | US4 parser/converter/reader; US6–US7 khi test bundle/sao lưu | Mỗi định dạng mở rộng có bộ mẫu và nghiệm thu riêng. |

### Within Each User Story

1. Viết test yêu cầu của story, kiểm lỗi kỳ vọng trước khi thêm logic tương ứng; các test dùng fixture có sẵn và hợp đồng thiết kế.
2. Tạo/validate model và repository trước service, adapter/worker trước wiring UI, test page/service trước integration hoàn chỉnh.
3. Các task tích hợp sửa file chung (`src/storage/db.ts`, `src/app/routes.tsx`, `src/content/adapters/registry.ts`, `src/features/reader/Reader.tsx`, `src/pwa/engine-manifest.ts`) theo thứ tự trong phase; checkpoint chạy lại luồng đã có.
4. Đánh dấu task khi đầu ra đã kiểm chứng. Nếu cần thiết bị thật, quyền thử Drive hoặc corpus đặc thù mà chưa có, ghi cụ thể phần nghiệm thu đang chờ, tiếp tục công việc không phụ thuộc các điều kiện đó và hoàn tất khi điều kiện sẵn sàng.

### Parallel Opportunities

Các nhóm dưới đây là các task độc lập về file và đầu vào khi tiền đề tương ứng đã hoàn tất. Các test được viết trước triển khai, vẫn chạy lại sau integration. Việc chạy đồng thời không bắt buộc, có thể thực hiện tuần tự theo ID.

| Phase/Story | Ví dụ các task có thể triển khai song song | Điều kiện |
|---|---|---|
| Setup | T002 / T003 / T004 / T005 / T006 / T007 | Sau T001; chỉ sửa file phạm vi được ghi. |
| Foundation | T009 / T010; T013 / T014 / T015; T024 / T025 / T026 / T027 | Sau type cơ sở tương ứng và tooling/corpus độc lập. |
| US1 | T029 / T030; T034 / T035 | Sau T028; T034/T035 có thể phát triển riêng với model/job contracts đã có. |
| US2 | T039 / T040; T041 / T044 / T045; T047 / T048 | Sau foundation/US1; các component lấy contract từ spec/data-model. |
| US3 | T051 / T052; T056 / T057 | Sau US2, model rule T053 có sẵn trước UI. |
| US4 | T061 / T062 / T063 / T064; T065 / T066; T076 / T077 | Sau test suite story; parser EPUB/markup cần helper tương ứng T065/T066. DOC & PDF engine spike có thể chạy sớm. |
| US5 | T083 / T084 | Sau T082; các repository file độc lập trên mô hình doc/state đã có. |
| US6 | T090 / T091 / T092; T093 / T094 / T095 / T096 / T099; T105 / T106 | Sau model nền liên quan; UI Drive và conflict dùng service contract đã thiết kế. |
| US7 | T110 / T111 | Sau model/data sync đầy đủ; test khác loại trên file riêng. |
| US8 | T118 / T119; T120 / T121 | Sau spike/adapter common, parser ebook và converter extension file riêng. |
| Polish | T124 / T126 / T127 / T128 | Hồ sơ test/fixture/thiết bị độc lập, dùng build cùng phiên bản. T125 sau benchmark T124. |

---

## Parallel Example: User Story 1

```text
T029: tests/unit/encoding.test.ts và tests/contract/txt-adapter.test.ts
T030: tests/e2e/txt-offline.spec.ts

Sau khi test contract đã viết, các thao tác local state và UI nhập được thực hiện trên file riêng:
T034: src/storage/reading-repository.ts và src/storage/recent-repository.ts
T035: src/features/library/ImportPanel.tsx và EncodingDialog.tsx
```

Các ví dụ song song riêng cho US2–US8 được ghi trong bảng Parallel Opportunities, với integration tuần tự ở checkpoint từng story.

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 + 2 → chạy scaffold, xác nhận storage/cache/pipeline, ghi kết quả spike định dạng khó.
2. Phase 3 → đọc TXT offline, hỗ trợ đủ encoding và lưu vị trí. Đây là MVP kỹ thuật có thể demo/kiểm chứng độc lập.
3. Kiểm SC-001–005 phần TXT, tiếp tục Phase 4 để hoàn thiện trải nghiệm v0.1.

### Incremental Delivery

| Mốc | Phase hoàn thành | Kết quả |
|---|---|---|
| Foundation | 1–2 | PWA shell, contract blocks, storage, pipeline import job, spike Word/PDF/codec |
| MVP kỹ thuật | 3 | TXT offline và mở lại đúng vị trí |
| v0.1 | 4 | Reader, TOC, cài đặt, phân trang, tìm kiếm, dấu trang, responsive |
| v0.2 | 5 | Đổi từ nhanh và quản lý từ điển |
| v0.3 | 6 | DOC/DOCX/PDF/EPUB/MD/HTML, ảnh/zoom |
| v0.4 | 7 | Thư viện đầy đủ, recent/group/usage/dedupe |
| v0.5 | 8 | Drive, raw + normalized bundle + metadata, conflict/retry |
| v1.0 | 9–11 | Sao lưu, 5 định dạng mở rộng, tối ưu và nghiệm thu full |

### Parallel Team Strategy

Nếu thực hiện song song, sau T028 có thể chia các nhóm độc lập: Reader + projection; adapters DOCX/DOC/PDF/EPUB/markup; storage/query; Drive client/portable content. Các nhóm cùng sử dụng model/contract và chỉ merge những thay đổi trên file chung ở task tích hợp được chỉ định. Với một người triển khai, làm theo thứ tự T001 đến T131 và checkpoint của mỗi phase.

### Coverage Matrix

| Yêu cầu / tiêu chí | Phase triển khai và kiểm chứng |
|---|---|
| FR-001–002, FR-005–007 | 1–3 foundation/TXT, 6 đa định dạng, 10 mở rộng, 11 nghiệm thu |
| FR-003, FR-008–010 | 6 (TXT ở 3), 11 |
| FR-004 | 10, 11 |
| FR-011–020 | 3–4 Reader/anchor; 5 projection; 6 PDF/ảnh; 11 |
| FR-021–025 | 5, 8/9 persistence roundtrip, 11 |
| FR-026–030 | 3 local minimal, 7 thư viện, 8 remote-only, 11 |
| FR-031–036 | 8 Drive; FR-036 áp dụng 1–11 |
| FR-037–038 | 9, 11 |
| FR-039 | 2–6 import/reader; 10 adapters; 11 benchmark |
| SC-001–003 | T025–T026, T038, T060, T081, T124–T125 |
| SC-004 | T027, T029, T038 |
| SC-005 | T024–T026, T038, T081, T109, T117, T123, T128, T131 |
| SC-006 | T039, T050 |
| SC-007 | T039–T040, T050, T052, T060, T064, T081, T127 |
| SC-008 | T051–T052, T060, T123 |
| SC-009 | T082, T089, T127 |
| SC-010 | T090–T092, T108–T109 |
| SC-011 | T110–T111, T117 |
| SC-012 | T040, T050, T064, T081, T126–T127 |

---

## Notes

- **Cập nhật 24/12/2026**: Build và các luồng đọc chính đã được kiểm tra. Người dùng yêu cầu ưu tiên chất lượng code, chỉ cần kiểm thử chức năng thông thường với dữ liệu nhỏ. Các task nghiệm thu chuyên sâu chưa đủ bằng chứng giữ checkbox trống. Kết quả benchmark đã chạy được lưu để tham chiếu; việc đo lại dữ liệu lớn được hoãn. Các giới hạn chức năng và điều kiện xác thực Drive/thiết bị thật được ghi tại [release-acceptance.json](../../tests/e2e/results/release-acceptance.json).

- [P] dùng cho cơ hội triển khai độc lập theo điều kiện trong bảng; checkboxes phản ánh kết quả đã thực hiện, mỗi ID duy nhất theo thứ tự.
- Nguyên tắc: bảo toàn raw source và vị trí ảnh, xử lý local-first, chỉ sync dữ liệu được chọn, kiểm chứng hiệu năng và source fidelity theo constitution.
- Khi engine legacy hoặc mobile có giới hạn, xử lý cụ thể theo contract/FR-001. Ngưỡng nghiệm thu và phạm vi tính năng theo spec/plan; cập nhật yêu cầu theo constitution nếu cần điều chỉnh thực tế.
- Kết quả kiểm thử/thực nghiệm nằm trong các đường dẫn test artifacts đã nêu. Khi Git được thiết lập, có thể commit theo nhóm task logic để dễ kiểm tra.
