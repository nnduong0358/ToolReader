# Contract – Import, adapter và normalized content

## Public entrypoints của content engine

| Operation | Input | Output / behavior |
|---|---|---|
| `inspectSource` | `File/Blob`, tên, tài nguyên đi kèm đã chọn | `format`, `size`, `needsEngine`, `encodingCandidates?`, `warnings`; kiểm chữ ký/manifest, không execute nội dung. |
| `startImport` | doc id hoặc tạo mới, file handle/Blob, options gồm encoding override, companion resources, overwrite/reimport intent nếu có | job id, state queued; giữ source bytes, không sửa file người dùng. Duplicate hash thông báo cho quyết định mở mục cũ/tạo độc lập. |
| `getImportState` / `cancelImport` / `retryImport` | job id, encoding/resource override nếu retry | progress, trạng thái cuối/đang xử lý, stage ref và error có recovery action; cancel không phá revision ready. |
| `openContent` | documentId, view mode, optional revision/anchor | manifest, capabilities, TOC, object handle đọc batch/asset; missing local data trả trạng thái cần tải. |
| `loadBlocks` | revision/view, batch/index range, request id | ordered block batch (xem data-model); chỉ gửi range yêu cầu. |
| `loadAsset` | hash hoặc PDF page asset, target size/zoom, abort signal | verified Blob/bitmap hoặc page render handle, metadata; missing/error kèm locator. |
| `closeContent` | reader handle | hủy tác vụ và giải phóng URLs/bitmaps/worker/page cache không còn dùng. |

## Adapter boundary

Mỗi format adapter có `probe`, `parse` (worker) và `dispose`. `parse` nhận nguồn bất biến qua byte range
reader/Blob, companion resource resolver, encoding options, abort signal, giới hạn kích thước tài nguyên
và progress sink. Trả event stream theo thứ tự đã định, không phụ thuộc DOM UI. Adapter được đăng ký
bằng format/aliases, lazy module và engine capability. Normalizer dùng chung cho mọi adapter.

```text
probe -> manifest-start -> [asset-declared | asset-chunk | block-batch | toc | warning | progress]*
      -> manifest-end -> validated | failed | cancelled
```

| Event | Payload invariant |
|---|---|
| `manifest-start` | job/revision, source hash/format, adapter/schema version, encoding candidate/chosen, view/capabilities. |
| `asset-declared` / `asset-chunk` | blob hash (có thể finalize sau stream), media type, source locator/relation, chunks offset, declared/actual length. Store verify SHA-256. Không gắn image blob base64 vào block. |
| `block-batch` | view id, index, start/end order, `ContentBlock[]` theo data-model. Order tăng, mỗi ID duy nhất, fragment không tách grapheme, không tràn size limit. Image reference phải resolve trước commit (hoặc status missing có lý do). |
| `toc` | ordered headings/navigation -> locator, origin, level. Loại link nội bộ không hợp lệ và warning. |
| `warning` | machine code + user-readable message + source locator + severity + recovery path. |
| `progress` | phase, completed/total nếu biết, percent nếu đo được, cancellable. |
| `manifest-end` | totals, asset inventory/hash, view status, warnings, hash batches, source maps/provenance. |

Mỗi message có `jobId, requestId, protocolVersion`; producer tôn trọng backpressure, consumer xác nhận batch
đã lưu trước batch tiếp theo khi vượt window. Chỉ chuyển ownership buffer một lần. Cancellation dừng
producer, dispose engine, đóng handles; kết quả đến muộn của stage cũ bị bỏ. Partial preview load batch đã
commit checkpoint của stage, có nhãn đang nhập. Sau readiness validate và publish manifest transaction.

### Fidelity invariants

1. Source file SHA-256 và độ dài giữ nguyên sau mọi thao tác. Reference ảnh valid phải resolve đúng original
   asset/rendition hoặc page provider; kiểm inventory và đường dẫn, không có silent drop.
2. Word traversal `w:p`/`w:r`/text/drawing theo thứ tự, relationship theo part. Inline ảnh tách text và giữ
   cùng `groupId`. Floating picture giữ anchor; header/footer/note/table/textbox được biểu diễn theo
   ngữ cảnh nguồn, note có liên kết vị trí, không duplicate ảnh do alternate content. Tên font legacy chọn
   codec theo run khi xác định được; giữ cảnh báo trường hợp nhập nhằng. Unsupported original asset bảo toàn
   và có rendition qua converter hoặc page fallback được chỉ rõ.
3. PDF fixed: mỗi page image block có pdfBlobHash/page/viewport; renderer lấy từ source, text layer liên kết
   page/rect và không bị lặp trong flow. PDF reflow chỉ emit text/image khi order/region đáng tin; fallback
   original page block/whole view có cảnh báo. Không vì ảnh khó trích xuất mà tuyên bố mất ảnh là thành công.
4. EPUB dùng spine order và authored nav, XHTML/HTML/MD walker chỉ token block an toàn, giữ ảnh ngay vị trí
   tham chiếu. Resource resolver xử lý fragment/relative/data; từ chối path traversal, URL nguy hiểm. Tải
   remote image đòi user explicit consent và online, sau đó giữ asset byte cho offline.
5. TXT stream BOM/encoding state, byte offset, lexical/glyph conversion state qua chunk; kiểm encoding candidate
   bằng sample và preview. Encoding override tạo revision thay vì overwrite nguồn. Chia dòng/chunk ổn định
   và TOC pattern neo đầu dòng. Khi source thiếu/font không thể xác định, thông báo cụ thể.
6. Nội dung từ archive kiểm path, size count/actual bytes, CRC, tránh archive bomb. Giới hạn bộ nhớ và output
   không dựa hoàn toàn vào declared size. Không execute macro, file script, JS action PDF, iframe, executable
   href; link an toàn chỉ mở theo thao tác người đọc, nội dung reader cục bộ không tạo network request.

### DOC / RTF / ODT converter sub-contract

- Converter nhận `jobId` tham chiếu source/stage trong cùng origin (không truyền nội dung qua URL), kiểm tra
  crossOriginIsolated, WASM, asset manifest và storage trước khi start; source read-only. Trong entry độc lập
  nếu cần, chỉ tải asset cùng origin cached và không kết nối GIS. Khóa job nặng, set macro disabled/link update
  disabled và hidden to UNO. Nếu phải điều hướng, lưu reader anchor và job trước chuyển route.
- Output `converted docx temp` + hash, metadata engine/filter + original document hash; dùng adapter DOCX để
  parse, ghi `SourceLocator.converted`. Có thể tạo PDF rendition local cho cấu trúc phức tạp để fidelity; lưu rendition theo hash
  trong content store và bundle portable.
- Return ready/failed/cancelled + error code, ghi vào stage store; giải phóng converter worker và virtual FS.
  UI mở lại thư viện/job status. Không để file chuyển đổi thay thế raw DOC. Chuyển đổi lại có thể thay ID
  source derived, dùng anchor migration và lưu normalized bundle portable.
- Với thiết bị không khởi tạo engine, trả `ENGINE_UNSUPPORTED_DEVICE` có hướng dẫn đọc bản đã chuẩn hóa từ
  Drive hoặc nhập qua Chrome máy tính, không báo DOC nguồn bị hỏng.

### Errors

`UNSUPPORTED_FORMAT`, `DRM_OR_ENCRYPTED`, `PASSWORD_REQUIRED`, `INVALID_FILE`, `ENCODING_UNCERTAIN`,
`RESOURCE_MISSING`, `RESOURCE_UNSUPPORTED`, `READ_ORDER_UNCERTAIN`, `ENGINE_NOT_READY_OFFLINE`,
`ENGINE_UNSUPPORTED_DEVICE`, `CONVERTER_FAILED`, `INTEGRITY_FAILED`, `QUOTA_EXCEEDED`, `CANCELLED`,
`SCHEMA_UNSUPPORTED`. Payload `{code, messageVi, retryable, jobId?, locator?, action?}`.
`ENCODING_UNCERTAIN`, `READ_ORDER_UNCERTAIN`, resource warning có thể kèm usable view được mô tả rõ;
trạng thái `ready` chỉ dành revision đã xác minh đủ nguồn và view cho phép đọc theo FR-007–010.
