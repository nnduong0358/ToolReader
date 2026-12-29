# Data Model: ToolReader

Mô hình nội dung trung lập với định dạng. Đơn vị hiển thị chỉ gồm `TextBlock` và `ImageBlock`,
trong một dòng nội dung có thứ tự. Mỗi tài liệu có byte nguồn riêng, phiên bản chuẩn hóa,
phần mục lục và tài nguyên; thao tác đọc sử dụng projection thay vì sửa nội dung chuẩn hóa.

## 1. Quan hệ chính

```mermaid
erDiagram
    Document ||--o{ ContentRevision : has
    Document }o--|| SourceBlob : references
    ContentRevision ||--o{ ContentView : contains
    ContentView ||--o{ ContentBatch : ordered
    ContentBatch ||--o{ Block : contains
    Block }o--o| Asset : references
    ContentRevision ||--o{ TableOfContentsEntry : indexes
    Document ||--o| ReadingState : tracks
    Document ||--o{ Bookmark : has
    Document ||--o| ReadingPreferences : overrides
    Document }o--o{ LibraryGroup : classified
    Document ||--o| Dictionary : has
    Dictionary ||--o{ ReplacementRule : contains
    Document ||--o{ ImportJob : processes
    Document ||--o| DriveDocument : syncs
    SyncAccount ||--o{ SyncOperation : owns
    SyncOperation ||--o{ Transfer : requires
```

## 2. Định danh, nguồn và phiên bản

| Entity | Trường chính | Quy tắc |
|---|---|---|
| `Document` | `id` UUID, `sourceHash`, `format`, `originalFilename`, `displayName`, `bytes`, `addedAt`, `lastOpenedAt`, `activeRevisionId?`, `localState`, `syncEnabled`, `groupIds`, `encodingOverride?`, `globalDictionaryEnabled` | `id` ổn định trên nhiều máy. Có thể nhiều mục cùng hash nhưng tiến độ riêng; cùng tên khác hash là các mục riêng. `activeRevisionId` chỉ trỏ bản commit hợp lệ. |
| `SourceBlob` | `hash` SHA-256, `byteLength`, `mime`, `storageKey`, `storageBackend`, `verifiedAt` | Bất biến, địa chỉ theo nội dung, giữ nguyên byte file. Dedupe chỉ vật lý; không gộp trạng thái đọc. |
| `CompanionResource` | `documentId`, `normalizedPath`, `hash`, `mediaType`, `originalReference` | Tài nguyên ảnh đi kèm EPUB/MD/HTML/file ngoài được cung cấp/cho phép. Đường dẫn canonical không vượt root; không sửa nguồn. |
| `ContentRevision` | `id`, `documentId`, `sourceHash`, `companionManifestHash`, `schemaVersion`, `adapterVersion`, `encodingProfile`, `derivedRepresentationHashes?`, `state`, `views[]`, `warnings[]`, `manifestHash`, `createdAt` | Mỗi lần đổi encoding hoặc normalize lại tạo revision mới. Tổ hợp dữ liệu nguồn và version có thể dùng để nhận diện nội dung tương đương; không dùng timestamp làm identity nội dung. Revision portable đồng bộ là nguồn locator ổn định. |
| `ContentView` | `id`, `revisionId`, `mode: reflow/fixed`, `status: complete/partial/unavailable`, `blockCount`, `batchCount`, `textLayer?`, `capabilities`, `pageCount?`, `warnings` | Văn bản dàn lại và trang gốc có thể cùng tồn tại. `partial` phải chỉ rõ page/region fallback. Chỉ view khả dụng được chọn. |
| `ContentBatch` | `revisionId`, `viewId`, `index`, `startOrder`, `endOrder`, `blockCount`, `sourceRange`, `textLength`, `blocks[]` | IDB key `(revisionId,viewId,index)`, ordered, no gaps/overlap. Khoảng 256 KiB text/metadata target, tối đa 1 MiB serialized; ảnh lưu tham chiếu. |
| `Asset` | `hash`, `byteLength`, `mime`, `width?`, `height?`, `sourceRef`, `storageKey`, `fallbackAssetHash?`, `status` | Ảnh byte gốc bám hash kể cả định dạng browser chưa render được; rendition raster là asset riêng; nhiều ImageBlock có thể tham chiếu một Asset. |

Các thông tin trường sync vừa là dữ liệu domain, vừa có field-level revision trong `SyncOperation`
để phân biệt thay đổi độc lập; thời điểm hiển thị không dùng để loại bỏ concurrent update.

## 3. Canonical block schema

Mô tả kiểu dưới đây là contract dữ liệu wire TypeScript (JSON-serializable), được dùng cho disk,
worker message và normalized bundle. Kiểu scalar locator/order được kiểm tra ở runtime khi import.

```ts
type XmlLocator = { kind: 'xml'; part: string; path: string; charStart?: number; charEnd?: number };
type PdfLocator = { kind: 'pdf'; page: number; rect?: [number, number, number, number]; itemStart?: number; itemEnd?: number };
type SourceLocator =
  | { kind: 'txt'; byteStart: number; byteEnd: number; decodedStart: number }
  | XmlLocator
  | { kind: 'markup'; resourcePath: string; nodePath: string; charStart?: number; charEnd?: number }
  | PdfLocator
  | { kind: 'converted'; originalFormat: 'doc' | 'docx' | 'rtf' | 'odt'; derivedHash: string; locator: XmlLocator | PdfLocator }
  | { kind: 'ebook'; section: string; path: string; charStart?: number; charEnd?: number };

type BlockBase = {
  id: string;
  order: number;
  source: SourceLocator;
  groupId?: string;
  chapterId?: string;
  layout?: { flow: 'inline' | 'block'; align?: 'start' | 'center' | 'end' };
};
type TextBlock = BlockBase & {
  kind: 'text';
  role: 'paragraph' | 'heading' | 'list-item' | 'table-cell' | 'quote' | 'preformatted' | 'note' | 'caption' | 'separator';
  text: string; // decoded Unicode, before replacement
  runs?: Array<{ start: number; end: number; bold?: boolean; italic?: boolean; underline?: boolean; href?: string }>;
  headingLevel?: number;
  paragraphPart?: 'start' | 'middle' | 'end' | 'whole';
  tableCell?: { row: number; column: number; rowSpan?: number; columnSpan?: number };
  sourceMapRef?: string;
};
type ImageBlock = BlockBase & {
  kind: 'image';
  asset: { kind: 'stored'; hash: string; renditionHash?: string }
       | { kind: 'pdf-page'; pdfBlobHash: string; page: number; viewport: { width: number; height: number; rotation: number } }
       | { kind: 'missing'; originalReference: string; reason: string };
  alt?: string;
  width?: number;
  height?: number;
  sourceRect?: [number, number, number, number];
  status: 'ready' | 'unavailable';
};
type ContentBlock = TextBlock | ImageBlock;
```

- `order` là số nguyên tăng dần, bắt đầu 0 trong mỗi view. ID lấy từ locator nguồn + ordinal
  tách fragment/ảnh + view, tránh xung đột trong một revision. Tính ổn định cùng revision được đảm bảo
  bằng bundle portable, bản normalize mới có thể thay đổi ID và cần anchor migration.
- `text` giữ decoded content trước thay thế, Unicode có thể chưa NFC. Grapheme cluster và mapping giữ
  vị trí khi tạo normalized search view. Offset trong block/run dùng UTF-16 code units thống nhất với
  JS DOM selection, chỉ hợp lệ ở ranh giới grapheme; mapping NFC/source byte lưu riêng, không dùng
  byte offset thay cho character offset. Với run đánh dấu, thuật toán cắt/split phải cập nhật offset.
- `groupId` và `paragraphPart` cho phép ghép text fragment cùng đoạn: text trước, ImageBlock inline,
  text sau. Không ghép ảnh giữa đoạn thành ảnh cuối chương. Table/cell/heading/list metadata làm rõ
  cấu trúc, không thêm kiểu block thứ ba. Từ và ảnh có thứ tự theo source, ảnh floating tại anchor.
- `ImageBlock.stored` dùng original asset và rendition tùy cần; độ rộng/cao là gợi ý tránh layout shift,
  render fit viewport, ảnh zoom lấy bản phù hợp. Ảnh không khả dụng có placeholder đúng vị trí, cảnh báo
  và nguồn tham chiếu. Ảnh nhúng hợp lệ không được báo complete nếu thiếu mà chưa giải quyết.
- `pdf-page` là ảnh logic của page, không cần lưu raster toàn trang: page provider đọc PDF byte gốc
  và render theo viewport/zoom. `pdfBlobHash` là hash PDF gốc hoặc PDF rendition do converter tạo;
  rendition cần được lưu và truyền trong bundle portable, raw source hash của tài liệu vẫn riêng. PDF có text layer `PdfPageText` riêng như dưới đây, không lặp text vào
  fixed flow. Reflow PDF là dòng block khác cùng source page/rect, chỉ complete nếu trật tự được xác minh.

| Entity | Fields | Validation |
|---|---|---|
| `PdfPageText` | `(revisionId,viewId,page)`, `items[] {text,rect,rotation,sourceOrdinal}`, `readingOrderStatus`, `textMap` | Page 1-based; bbox hữu hạn trong tọa độ trang PDF đã quy ước; text layer không chạy script. Search result dẫn tới page/rect. Reflow chỉ khi order/ảnh đáng tin cậy. |
| `SourceMap` | `revisionId`, `blockId`, compact ranges `{decodedStart,decodedEnd,sourceLocator,sourceOffsets?}` | Mỗi segment có coverage và hướng xác định; normalization/encoding có thể N:M. Không tự đổi byte source. |
| `TableOfContentsEntry` | `id`, `revisionId`, `label`, `level`, `order`, `parentId?`, `targetAnchor`, `origin: authored/detected` | Target resolve được; ưu tiên authored/nav/heading; fallback pattern đầu dòng; cấp và thứ tự hợp lệ. |

Ví dụ một đoạn DOCX có ảnh xen giữa câu tạo chuỗi block như sau:

```json
[
  {"id":"p7-a","order":0,"kind":"text","role":"paragraph","text":"Diệp Phàm bước vào.","groupId":"p7","paragraphPart":"start","source":{"kind":"xml","part":"word/document.xml","path":"p[7]/r[1]"}},
  {"id":"p7-img","order":1,"kind":"image","asset":{"kind":"stored","hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"},"alt":"Minh họa","status":"ready","groupId":"p7","layout":{"flow":"inline"},"source":{"kind":"xml","part":"word/document.xml","path":"p[7]/r[2]/drawing[1]"}},
  {"id":"p7-b","order":2,"kind":"text","role":"paragraph","text":" Cánh cửa khép lại.","groupId":"p7","paragraphPart":"end","source":{"kind":"xml","part":"word/document.xml","path":"p[7]/r[3]"}}
]
```

Hash trong ví dụ là giá trị minh họa. Mọi asset thật phải đối chiếu hash/size.

## 4. Reader projection, tiến độ, cài đặt và từ điển

| Entity | Fields chính | Validation và hành vi |
|---|---|---|
| `ReadingAnchor` | `sourceHash`, `revisionId`, `viewId`, `blockId?`, `sourceLocator`, `textOffset?`, `affinity: before/after`, `quoteBefore?`, `quoteAfter?`, `positionRatio?` | Anchor theo nội dung nguồn, không lấy scroll pixel/số trang làm identity. Ảnh dùng block/locator và vị trí tương đối, PDF dùng page/rect. Quote giới hạn độ dài và chỉ dùng để migrate cùng tài liệu. |
| `ReadingState` | `documentId`, `anchor`, `progressRatio`, `status: unread/reading/finished`, `updatedAt`, `revisionHeads` | Ratio 0..1 dựa trên thứ tự source; trong reflow dựa trên chiều dài/đơn vị nguồn và block ảnh theo thứ tự; trong PDF fixed page + fraction. Chuyển mode tìm cùng source locator. |
| `Bookmark` | `id`, `documentId`, `label`, `anchor`, `createdAt`, `updatedAt`, `deleted?`, `revisionHeads` | CRUD độc lập; khi target không tìm được, giữ bookmark và thông báo vị trí gần nhất. |
| `ReadingPreferences` | `scope: global/document`, `documentId?`, fontFamily/fontSize/lineHeight/paragraphSpacing/contentWidth/alignment, textColor/backgroundColor, theme, mode, wordsPerPage, toolbarAutoHide, `revisionHeads` | `wordsPerPage` integer 100..50000, default 500; theme sáng/tối/sepia; override theo tài liệu từng field, reset theo global. Font/color/range validation. |
| `Dictionary` | `id`, `scope: global/document`, `documentId?`, `enabled`, `currentRevision` | Một từ điển chung và một riêng trên mỗi mục truyện; bật từ điển chung theo doc. |
| `ReplacementRule` | `id`, `dictionaryId`, `sourceText`, `replacementText`, `caseSensitive`, `wholeWord`, `enabled`, `revisionHeads`, `deleted?` | Source nonempty; replacement may be empty; mặc định phân biệt hoa thường; key uniqueness theo scope/normalized source/match options đối với rule enabled. Concurrent duplicate trở thành conflict cần giải quyết. |
| `RuleUndo` | `dictionaryId`, `changeId`, `previousValues`, `currentHeads` | Undo phát mutation mới, không xóa lịch sử sync; nếu head đã đổi phải kiểm tra conflict. |
| `LibraryGroup` | `id`, `name`, `createdAt`, `revisionHeads`, `deleted?` | Xóa group gỡ membership; không xóa doc. |
| `RecentEntry` | `documentId`, `lastOpenedAt`, `removed?`, `revisionHeads` | Tối đa một mục hiện hữu mỗi doc, sắp thứ tự thời điểm, giữ khi gỡ history đến khi người dùng mở lại. |
| `LibraryMembership` | `(groupId,documentId)`, `present`, `revisionHeads` | Một key độc lập mỗi quan hệ để merge thay đổi khác nhóm/truyện. |

`Projection` là cache có thể tái tạo: key `(revisionId,viewId,ruleRevision,mode)` cho projected spans,
`{sourceBlockId,sourceStart/sourceEnd,displayStart/displayEnd}`; không thay thế source. Khi khớp cụm từ
qua run hoặc fragment chia bởi lô vì kích thước, nối logic các phần text cùng flow với carry cần thiết,
không khớp xuyên ảnh, đoạn/chapter boundary. Khi display token được rút gọn/xóa, anchor bám ranh giới
source theo `affinity`; đổi chữ không chuyển sang đoạn khác. Search case-fold + NFC giữ diacritics,
map match display về anchor. Page index key thêm `wordsPerPage`, đếm từ hiển thị FR-015 và giữ source
ranges/asset order; page index được tính lười bằng prefix counts, invalidate theo revision, rule changes.

Khi đổi encoding hoặc adapter version, thử đối chiếu locator nguồn (TXT byte), sau đó đoạn quote/ngữ cảnh
cùng section/page, cuối cùng vị trí gần nhất theo progress và thông báo nếu không thể định vị chính xác.
Đồng bộ cùng revision dùng cùng locator; tải bundle ưu tiên trước khi re-normalize để không lệch source.

## 5. Import, storage và phục hồi

| Entity | Fields | Hành vi |
|---|---|---|
| `ImportJob` | `id`, `documentId`, `inputHash?`, `format`, `state`, `progress`, `stageId`, `error?`, `adapterVersion`, `cancelRequested`, `createdAt`, `updatedAt` | queued → staging → parsing → validating → ready/failed/cancelled. Jobs cần chuyển DOC route maintain journal. Retry reuse source đã verify; tạo stage mới nếu cần. |
| `StorageStage` | `id`, `ownerJobId`, `reservedBytes`, `writtenRefs[]`, `state`, `leaseUntil`, `commitId?` | writing → verified → committed hoặc abandoned. Ghi blob trước, verify, commit refs/active revision transaction, rồi cleanup. Preview chỉ đọc stage còn lease + committed batch checkpoint. |
| `BlobReference` | `(hash,ownerType,ownerId)`, `purpose` | Giữ ref cho tài liệu/revision/asset/backup/job, gc chỉ sau không còn ref/lease; không dùng refcount không atomic. |
| `BackupManifest` | `schemaVersion`, `createdAt`, `mode`, `documents`, metadata snapshots/heads, `payloads[] {hash,length,path}`, `missingHashes[]` | Zip entry path validated, kiểm hash trước commit, không token/URI xác thực, merge giữ conflict. Dữ liệu thiếu phải thông báo. Full backup có toàn bộ file nguồn đã chọn và ảnh đi kèm, bundle normalized cần giữ nếu muốn đọc DOC lại không convert. |

Backend lưu trữ chọn theo probe. Dexie tables tối thiểu cho các entity trên, indexes theo `sourceHash`, tên
hiển thị normalized, group membership, recent date, documentId/revision/viewId/order, dictionary/scope,
account/state, parent relation. Không lưu toàn bộ asset qua base64 hoặc JSON block. IndexedDB có blobs fallback;
đường dẫn OPFS chỉ từ hash/job id, không từ tên người dùng. Tạo khóa/IDB transaction khi đổi active manifest.
Ứng dụng startup kiểm stage dở, recover nếu còn đủ file, hoặc mark failed/retry; revision ready cũ vẫn tồn tại.

## 6. Drive, operation và conflict

| Entity | Fields | Validation và trạng thái |
|---|---|---|
| `SyncAccount` | `accountKey` (Drive user permissionId), `emailLabel?`, `folderId?`, `enabled`, `lastSuccessAt?`, `state: offline/needs-auth/ready/error` | Account partition cho remote IDs, transfers, ops. Phiên còn hiệu lực được bọc bằng AES-GCM trong sessionStorage của tab. Đăng xuất xóa phiên và giữ thư viện trên máy. |
| `DriveDocument` | `(accountKey,documentId)`, `remoteSourceId`, `sourceHash`, `normalizedManifestId?`, `assetIds[]`, `remoteState`, `lastVerifiedAt` | Remote association stable, các ID chỉ hợp lệ với account/project, hash check trước ready. Remote file mất/quyền bị thu hồi giữ local, báo trạng thái. |
| `PortableContentManifest` | `documentId`, `sourceHash`, `revisionId`, `schemaVersion`, `adapterVersion`, `views[]`, `batches[] {path,hash,byteLength}`, `assets[] {hash,byteLength,mime}`, `derivedPayloads[] {hash,byteLength,mime}`, `tocHash`, `sourceMapHashes`, `companionResources`, `manifestHash` | Chỉ publish sau khi mọi payload đã sẵn sàng. Batches portable theo format schema, không chứa token; PDF page refs cần PDF blob tương ứng (raw hoặc rendition). Máy tải về validate trước mở, migrate nếu schema cũ có hỗ trợ. |
| `SyncOperation` | `opId` UUID, `accountKey`, `deviceId` UUID, `entityKey`, `kind`, `parents[]`, `value` hoặc tombstone, `createdAt`, `state` | `entityKey` gồm doc và field/member/item id, ví dụ `document:d1:preferences:fontSize`, `bookmark:b1`, `rule:r1`, `reading:d1`. Op immutable, unique; parents là observed heads của entity key, tombstone thuộc metadata. |
| `SyncHead` | `(accountKey,entityKey)`, `headOpIds[]` | Một head áp dụng; nhiều head khác giá trị conflict, giữ tất cả. Op nhận trước parent chờ dependency, replay không trùng. Dữ liệu concurrent khác key hợp nhất. |
| `SyncConflict` | `id`, `entityKey`, `headOpIds`, `displayVariants`, `state`, `resolutionOpId?` | Resolution tạo op mới có tất cả heads làm parents. Nếu xuất hiện concurrent head mới sau resolve, conflict lại. Không dùng timestamp để chọn thắng. |
| `Transfer` | `id`, `accountKey`, `direction`, `payloadHash`, `expectedBytes`, `remoteId`, `sessionUri?`, `offset`, `remoteRevision?`, `state`, `retryAt?`, `error?` | queued → needs-auth/transferring → verifying → complete; paused/error/cancelled giữ progress phù hợp. URI private, không log/backup. Retry same remote ID và hash, range download phải cùng revision. |

Commit thao tác đọc/sửa metadata với local heads mới và outbox trong cùng IDB transaction khi đã chọn sync.
Khi bật sync sau thời gian offline, tạo baseline operations cho dữ liệu hiện tại chưa có remote head rồi
replay các op nhận từ Drive. Nếu đã có account remote, so sánh heads và preserve conflicts; thay đổi cài
đặt/từ điển chung chỉ đưa vào sync khi tùy chọn cá nhân bật. Outbox operation được coi hoàn thành khi file
immutable hoặc batch chứa operation đã tồn tại trên Drive và đã xác nhận, không phải chỉ khi request gửi đi.
Hai thiết bị tạo cùng nội dung asset có thể lưu file vật lý trùng nhưng nhận diện cùng hash và một payload
logic; retry cùng thao tác phải reuse ID. Không tự xóa remote file của người dùng. Dữ liệu remote version
không tương thích được giữ và báo lỗi nâng cấp, không ghi đè. Xem [drive-sync](contracts/drive-sync.md).
