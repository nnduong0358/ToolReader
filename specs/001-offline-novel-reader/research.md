# Research: ToolReader

Nghiên cứu Phase 0 ngày 2026-12-22. Các lựa chọn dựa trên tài liệu thượng nguồn và
constitution v1.0.0. Các chỉ số hiệu năng, độ trung thực của chuyển đổi và tương thích
thiết bị là tiêu chí sẽ kiểm chứng bằng corpus, chưa phải số đo đã đạt.

## R1. Kiến trúc web và giao diện nhẹ

**Decision**: TypeScript strict, Preact + Vite, native CSS, hooks/context, `@tanstack/virtual-core`
cho danh sách block có kích thước thay đổi. Build tĩnh HTTPS, một origin ổn định trên mọi thiết bị.
Node chỉ dùng build/test. Tách feature và worker thành dynamic chunks, font Unicode Việt/Hán
fallback hệ thống cùng font WOFF2 Việt được phân phối local, bộ CJK local theo lựa chọn nếu cần.

**Rationale**: Vite hỗ trợ template Preact/TS và build static. Preact có mô hình component gọn;
reader cần chỉ render cửa sổ block hiện tại, giữ vùng nhìn theo locator nguồn khi đổi kích thước.
TanStack Virtual core độc lập UI, hỗ trợ ước lượng và đo lại kích thước; dùng trực tiếp core,
tránh kéo thêm React compatibility cho riêng tính năng này. CSS grid/flex/media queries,
`dvh`, safe-area và touch controls giúp dùng chung trên Chrome máy tính và mobile.

**Alternatives considered**: Vanilla TS giảm runtime nhưng việc quản lý nhiều trạng thái reader,
dialog và thư viện phức tạp hơn. React/Next phù hợp ứng dụng lớn hơn, hydration/server không cần
cho reader cục bộ. Electron chỉ desktop và cài đặt nặng. Chrome extension có hạn chế mobile.

Nguồn: [Preact + Vite](https://preactjs.com/guide/v10/getting-started/),
[Vite static build](https://vite.dev/guide/build),
[TanStack Virtualizer](https://github.com/TanStack/virtual/blob/main/docs/api/virtualizer.md).

## R2. Offline readiness và vòng đời PWA

**Decision**: Manifest + Service Worker Workbox qua `vite-plugin-pwa` injectManifest. Precache
app shell và manifest phiên bản của toàn bộ adapter chính, worker, font, asset PDF. Cài gói engine
legacy Writer và các asset WASM đầy đủ trong bước thiết lập offline; các gói được tải và cache riêng,
chỉ khởi tạo engine trong bộ nhớ khi cần nhập format đó. Show trạng thái offline-ready riêng theo
format và toàn ứng dụng, tiến độ tải/cách thử lại và dung lượng cần thiết. Khi update giữ phiên bản
cache cũ cho job đang dùng; reload/activate khi an toàn. Nếu thiết bị không đủ khả năng chuyển DOC,
đọc normalized bundle đã tải trên máy khác vẫn thực hiện offline.

**Rationale**: App có thể chạy lần sau ngay cả khi mất Internet, parser lazily loaded vẫn có sẵn
để import. Cache Storage dành cho asset ứng dụng; file người đọc thuộc database/file storage.
Service worker giữ nguyên header COOP/COEP của route converter khi offline. GIS chỉ tải từ Google
khi người dùng mở phần kết nối Drive có mạng, không cache script xác thực hay phản hồi Drive.

**Alternatives considered**: Chỉ cache app shell làm nhập định dạng lần đầu offline không hoạt động.
Tải toàn bộ engine vào runtime lúc startup gây chậm và tốn RAM. Web server chuyển đổi vi phạm offline.

Nguồn: [Workbox precaching](https://developer.chrome.com/docs/workbox/modules/workbox-precaching),
[Service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API),
[Google Identity client ID](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

## R3. DOCX – xử lý Word trực tiếp

**Decision**: `@zip.js/zip.js` đọc từ Blob theo từng entry, `saxes` phân tích OOXML dạng event stream
trong worker. Đọc relationship của package và từng part, xác định main document, styles/numbering,
header/footer, footnote/endnote, bảng, hình inline và anchor, VML và alternate content. Đi theo thứ
tự XML gồm paragraph/run/text, tab/break, image; tách `TextBlock` tại vị trí gặp ảnh và giữ group
cùng đoạn để không đẩy ảnh xuống cuối. Styles cung cấp cấp heading; relationship ảnh được resolve
an toàn và lưu dữ liệu byte riêng. Chọn một nhánh phù hợp của `mc:AlternateContent`, tránh lặp ảnh.
Ảnh nổi đặt theo anchor văn bản, lưu geometry/metadata nguồn để có thể xem kiểu trang khi cần.

**Rationale**: DOCX lưu nội dung WordprocessingML và tài nguyên theo part riêng. Kiểm soát thứ tự
phần tử và relationship trực tiếp giúp đối chiếu từng ảnh, giữ định vị nguồn và giới hạn bộ nhớ hơn
so với tạo một chuỗi HTML/base64 lớn. Kiểm tra inventory ảnh/embedded object được tham chiếu,
bao gồm các ảnh định dạng vector EMF/WMF hoặc dùng fallback rendering. Chuyển ảnh hiển thị sang
raster bằng Writer khi browser không hỗ trợ định dạng, giữ nguyên asset gốc và cảnh báo nếu lỗi.
Tài liệu Word phức tạp có thể dùng bản trình bày PDF được tạo local để giữ trực quan, vẫn giữ DOCX
và block văn bản cho chức năng đọc theo nội dung. Kiểm thử các trường hợp table, VML, textbox,
ảnh lặp, ảnh nổi, ảnh giữa run, fonts tiếng Việt cũ, hyperlink external và file 100 MiB.

**Alternatives considered**: Mammoth chuyển DOCX sang HTML, có image callback và phù hợp thử nghiệm
fidelity cơ bản, nhưng có thay đổi cách trình bày textbox và không bảo toàn vị trí/liên kết ảnh của
mọi cấu trúc Word phức tạp. `docx-preview` hữu ích cho preview, dùng DOM/HTML render trực tiếp gây
khó kiểm soát normalization và cửa sổ nội dung. Dùng Writer cho mọi DOCX tăng bộ nhớ và thời gian mở.

Nguồn: [WordprocessingML package structure](https://learn.microsoft.com/en-us/office/open-xml/word/structure-of-a-wordprocessingml-document),
[Word anchor metadata](https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.drawing.wordprocessing.anchor?view=openxml-3.0.1),
[zip.js](https://gildas-lormeau.github.io/zip.js/api/classes/ZipReader.html),
[saxes](https://github.com/lddubeau/saxes), [Mammoth](https://github.com/mwilliamson/mammoth.js),
[docx-preview](https://github.com/VolodymyrBaydalka/docxjs).

## R4. DOC cũ – bộ xử lý riêng chạy WebAssembly

**Decision**: Chọn Writer/LibreOffice WASM (ZetaOffice + `zetajs`) làm engine ưu tiên cho DOC nhị
phân, và tái sử dụng cho RTF/ODT. Pin bộ build headless có filter Word, kiểm tra license/third-party notices.
Load DOC từ file cục bộ trong virtual filesystem, UNO `loadComponentFromURL` với cấu hình hidden,
read-only, macro execution disabled, update/link loading disabled, không cho nội dung gốc gọi mạng.
Xuất DOCX tạm qua `storeToURL` với `FilterName=Office Open XML Text`, `Overwrite=true`; đọc bytes kết quả,
đóng component, hủy job/worker và file tạm. DOCX đi vào adapter R3. Nếu fidelity DOCX kém ở một phần
hiển thị phức tạp, có thể xuất PDF cục bộ và dùng page blocks, lưu cảnh báo/giới hạn theo mode.

**Rationale**: Word DOC là định dạng nhị phân phức tạp, có thể chứa bảng hình, OfficeArt, VML/EMF và font
legacy. LibreOffice upstream có filter Word 6/95 và Word 97–2003; ZetaJS có ví dụ chuyển đổi local
bằng UNO/WASM sang PDF. DOCX export sử dụng filter công bố của LibreOffice; luồng DOC→DOCX cụ thể
phải được spike trước khi gắn nhãn hỗ trợ. Không có kết quả benchmark hoặc chứng minh chuyển đổi
mọi DOC ở bước lập kế hoạch. Renderer thông thường không nạp engine này, dữ liệu đã chuẩn hóa được
lưu để lần mở lại nhẹ và đồng bộ lên Drive cho máy khác.

**Deployment**: ZetaJS headless example yêu cầu COOP `same-origin` và COEP `require-corp` để dùng
SharedArrayBuffer. Dùng top-level route `/converter/` tách biệt cùng origin (cùng IndexedDB/OPFS),
header riêng và asset self-host. App chính không bị isolation cản GIS popup; import job được lưu
trước khi điều hướng, route converter tiếp tục job và trả về trạng thái qua store. Service worker
cache cả response/header đúng. DOC engine có worker, chạy 1 job/lần; có thể hủy và dọn khi chạy lỗi.
Nếu build đơn luồng tương thích thực tế có thể dùng trực tiếp worker trong app, vẫn dùng contract job.
Không giả định có build đơn luồng sẵn hoặc official mobile support. ZetaOffice demo hiện chưa hỗ trợ
điện thoại. Test trên Android/iOS thiết bị thật; nếu vượt khả năng, giữ DOC nguồn và đọc normalized
bundle do desktop tạo/tải xuống, hiển thị khả năng chuyển đổi. Đây là giới hạn được phản ánh FR-001.

**Alternatives considered**: `word-extractor`/parser text-only không đủ ảnh. JSDoc là ứng viên nhẹ
cho DOC 97–2003 nhưng giới hạn ảnh/phiên bản Word; cần chứng minh corpus trước khi thay thế. ONLYOFFICE
`x2t` WASM có đường DOC→DOCX, dùng làm ứng viên spike mobile nếu cần và đáp ứng giấy phép AGPL/commercial.
Wrapper `@x2t/wasm` MIT không thay thế giấy phép engine. Nutrient SDK có khả năng xử lý Office client-side
với giấy phép thương mại; không chọn cho baseline. Không chọn upload file lên dịch vụ chuyển đổi online.

**Qualification**: Trước v0.3, kiểm tra DOC 6/95, 97–2003 hợp lệ (ít nhất 2 mẫu mỗi nhóm), văn bản
Việt/Hán, TCVN3/VNI theo font, ảnh PNG/JPEG/EMF/WMF, ảnh inline/nổi/trong bảng/textbox, footnote,
file lớn có ảnh, trường hợp password/DRM/corrupt, file macro không chạy. Đối chiếu Word/LibreOffice
bản tham chiếu về đoạn văn/ảnh/thứ tự; hash nguồn không đổi; không tải tài nguyên ngoài; ghi thời gian,
RAM và cold/offline import. Nếu engine fail trên desktop, sửa build/adapter hoặc test engine thay thế
trước khi công bố định dạng đạt SC-005, không đánh dấu file thành công khi thiếu ảnh. Mobile phải đạt
đọc bundle/SC-012, báo rõ thiết bị không thể chuyển trực tiếp. Xem xét MPL-2.0 và third-party notices
cho runtime LibreOffice, wrapper ZetaJS MIT, yêu cầu nguồn/notice phù hợp bản build thực tế.

Nguồn: [LibreOffice conversion filters](https://help.libreoffice.org/latest/en-US/text/shared/guide/convertfilters.html),
[ZetaJS](https://github.com/allotropia/zetajs),
[ZetaJS start](https://github.com/allotropia/zetajs/blob/main/docs/start.md),
[offline convert PDF example](https://github.com/allotropia/zetajs/tree/main/examples/convertpdf),
[ZetaOffice demo/mobile](https://zetaoffice.net/demo3.html),
[LibreOffice licenses](https://www.libreoffice.org/about-us/licenses/),
[x2t WASM](https://github.com/cryptpad/onlyoffice-x2t-wasm),
[JSDoc](https://alpaq92.github.io/JSDoc/), [Nutrient Office documents](https://www.nutrient.io/guides/web/viewer/office-documents/).

## R5. PDF – bố cục gốc và reflow có kiểm chứng

**Decision**: `pdfjs-dist` + worker local, standard fonts, CMaps, WASM, ICC theo phiên bản PDF.js.
`PDFDataRangeTransport` đọc `Blob.slice`/OPFS range thay vì nạp bản sao cả file. Tạo fixed view là
`ImageBlock` trang với page/viewport provider, text layer lấy và chuẩn hóa text items khi có.
Render canvas lười theo viewport, dùng hàng đợi giới hạn 1–2 trang, giới hạn pixel/DPR theo thiết bị,
hủy render đã lỗi thời và giải phóng canvas/bitmap/URL. Zoom gốc theo viewport, không tạo trước toàn bộ PDF.

Reflow dùng `getTextContent`/stream và `getStructTree`, đọc ảnh từ vị trí paint operators (giữ graphics
transform) hoặc crop vùng đã kiểm chứng từ trang gốc, so sánh tags, bounding boxes, cột, hướng chữ,
và các ảnh tương ứng. Lưu source page/rect cho mỗi block và status tin cậy. PDF.js operator list là
lệnh vẽ, không đảm bảo thứ tự logic hoặc trả sẵn ảnh PNG. Nếu ảnh mask/overlay/vector, multi-column,
thiếu Unicode mapping, scan hay thứ tự không chắc, giữ trang gốc trong normalized fixed view (hoặc
page fallback đã báo trong reflow), không tự suy diễn text rồi mất ảnh. UI báo giải thích khi tính năng
đổi từ/dàn chữ không áp dụng cho trang gốc/scan; PDF searchable vẫn tìm/chọn chữ được khi có layer.

**Rationale**: PDF.js có API render, trích text và range transport. Trang PDF giữ độ trung thực khi
text/image extraction không đủ. Hai view dùng cùng locator nguồn để chuyển chế độ và đọc tiếp.

**Alternatives considered**: `<embed>`/browser viewer không cung cấp Reader chung và kiểm soát anchor.
Render toàn bộ PDF ra ảnh gây tốn lưu trữ và bỏ thao tác văn bản. MuPDF.js có structured text/image
walk phù hợp reflow, nhưng AGPL hoặc thương mại và WASM thêm chi phí; dùng làm ứng viên nếu có
nhu cầu được xác nhận và giấy phép phù hợp, sau khi PDF.js spike. OCR nằm ngoài scope spec.

Nguồn: [PDFPageProxy](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html),
[PDFDataRangeTransport](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFDataRangeTransport.html),
[PDF.js FAQ](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions),
[PDF.js text-order issue](https://github.com/mozilla/pdf.js/issues/17191),
[MuPDF structured text](https://mupdf.readthedocs.io/en/1.28.7/reference/javascript/types/StructuredText.html).

## R6. EPUB, HTML, Markdown và định dạng mở rộng

**Decision**: `zip.js` đọc container.xml, OPF manifest, spine, nav/NCX/tài nguyên EPUB. Theo thứ tự spine,
phần supplementary có link vẫn truy cập được. Walk XHTML/XML trong worker, nội dung fixed layout
phức tạp dùng page presentation có tham chiếu asset nếu phù hợp. HTML parse bằng `parse5` inert AST,
allowlist text/heading/list/table/link/image thay vì dùng innerHTML. Markdown dùng `markdown-it`
để tokenize, kể cả token raw HTML để chuyển qua allowlist parser, không đưa raw HTML ra UI.
Resolve relative URI theo file/package sau kiểm tra path. Raw script, event, iframe, executable URL,
external resources không tự động tải. Ảnh data URI/embedded/local/được người dùng cho phép tải phải
được lưu nguyên byte trong content store. `foliate-js` parser pin commit sau benchmark cho non-DRM
MOBI/AZW3/FB2 (bibliographic, section và resource projection), RTF/ODT dùng R4.

**Rationale**: Dùng cấu trúc nguồn có thứ tự và chỉ xử lý chapter/entry cần; UI dùng block thống nhất.
Thư viện parser mở rộng có thể thay đổi API nên cần contract nội bộ và fixture theo từng format.

**Alternatives considered**: EPUB iframe renderer giữ layout nhưng khó kết hợp word-count/đổi từ và
có rủi ro nội dung chủ động. Parse toàn bộ ZIP thành map trong RAM tốn bộ nhớ; `zip.js` BlobReader
cho phép đọc từng entry và streaming. Cài một parser khổng lồ cho mọi format làm tải ban đầu nặng.

Nguồn: [EPUB 3.3](https://www.w3.org/TR/epub-33/),
[markdown-it](https://github.com/markdown-it/markdown-it), [parse5](https://parse5.js.org/),
[foliate-js](https://github.com/johnfactotum/foliate-js),
[ZipReader](https://github.com/gildas-lormeau/zip.js/blob/master/docs/classes/ZipReader.md).

## R7. Encoding, normalization, chương và đổi từ

**Decision**: BOM và kiểm tra UTF-8 strict trước, UTF-16 pattern/byte sample; `chardet` đưa ra candidate
Windows-1258, GB18030/GBK, Big5. TextDecoder/TextDecoderStream giải mã Unicode và encodings chuẩn
browser. Bộ codec riêng cho TCVN3, VNI Windows, VIQR có mapping xác thực, giữ state ở ranh giới chunk,
chấm điểm dấu/tần suất/ngữ cảnh Việt/Hán và dấu lỗi; cho user preview các candidate. Tham chiếu bảng
VietUnicode, VIQR RFC 1456 và đối chiếu UniKey. TCVN3 một số chữ hoa phụ thuộc font nên TXT không có
font metadata có thể nhập nhằng, báo/cho phép chọn phù hợp. DOC/DOCX có font run `.Vn…`/`VNI-…` dùng
thông tin run để chuyển khi cần, có thể override theo tài liệu. Không viết lại nguồn.

Chuẩn hóa NFC cho search/word projection, giữ mapping về decoded text/source byte (hoặc source locator
format). Title detection ưu tiên TOC/heading thật, pattern neo cả dòng cho Chương/Chapter/第…章.
Intl.Segmenter cho grapheme/boundary và whole-word; bộ đếm riêng theo FR-015 (mỗi chữ Hán 1 đơn vị,
không tính punctuation, Latin/Việt theo khoảng trắng) nên không dùng trực tiếp CJK word segmentation
làm số từ. Grapheme-safe cắt block, giữ paragraph/group và ranh giới source. Quick replace dùng literal
matcher theo thứ tự nguồn, ưu tiên scope riêng và length tại cùng vị trí, không match lại chuỗi thay thế;
cache projection theo revision rules, vị trí source anchor giữ ổn định. Worker scan lô text search và
page index, có cancel; gửi kết quả tăng dần, không concat cả truyện.

**Rationale**: Native TextDecoder không có TCVN3/VNI/VIQR. Nhận diện từ byte không thể tuyệt đối chính
xác với encoding nhập nhằng; thử candidate và chọn tay đáp ứng constitution. NFC + offset mapping giúp
search/đổi từ chính xác mà dữ liệu gốc, ảnh và vị trí đọc không bị đổi.

**Alternatives considered**: Chardet đơn lẻ không hỗ trợ hết bảng mã Việt; server convert vi phạm offline.
Regex xử lý toàn truyện một lúc hoặc thay nhiều vòng gây mất anchor, sai ưu tiên và tốn bộ nhớ.

Nguồn: [WHATWG Encoding](https://encoding.spec.whatwg.org/),
[TextDecoder labels](https://developer.mozilla.org/en-US/docs/Web/API/Encoding_API/Encodings),
[chardet supported encodings](https://www.npmjs.com/package/chardet),
[VietUnicode charset tables](https://vietunicode.sourceforge.net/charset/),
[VIQR RFC 1456](https://www.rfc-editor.org/rfc/rfc1456),
[UniKey manual](https://www.unikey.org/support/ukmanual.html),
[Intl.Segmenter](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter).

## R8. Storage, import transactions và tài liệu lớn

**Decision**: Dexie/IDB cho các record nhỏ và lô canonical blocks, OPFS ưu tiên file gốc/ảnh lớn;
IndexedDB Blob fallback khi feature detection hoặc probe OPFS fail. SHA-256 incremental qua worker,
`@noble/hashes`, đọc Blob theo slice/stream, transfer chunk ownership khi phù hợp. Bounded 1 job nặng,
block batch ~256 KiB target/giới hạn cứng 1 MiB (text long fragment được split), index per batch,
LRU decode/render và page windows. File lớn ZIP đọc theo entry; kiểm tra entry count/size, actual inflated
bytes, traversal, CRC và không đọc archive lồng vô hạn. Project storage quota trước khi nhập/backup,
`navigator.storage.estimate/persist` và hiển thị trạng thái, trình duyệt vẫn có thể xóa dữ liệu.

Staging file chỉ có thể commit vào manifest IDB sau khi flush/verify hash/bytes. IDB transaction xuất
bản generation và ref; chưa commit thì không báo ready. OPFS + IDB là hai lớp có recovery journal,
không giả định commit atomic cross-store. Cleanup file staging/orphan có khóa và kiểm tra generation/ref,
không xóa blob đang được job/reader dùng. Web Locks theo origin/document khi hỗ trợ + IDB compare revision
và lease có expiry cho đa tab. Backup stream zip/manifest hash, staged validate trước merge; thiếu dung
lượng báo trước/gián đoạn retry giữ bản cũ. File blob bất biến có thể tái dùng giữa mục truyện.

**Alternatives considered**: localStorage/full JSON thiếu khả năng file lớn. Cache API cho file truyện
khó index/transaction. SQL WASM thêm runtime không cần cho truy vấn thư viện cá nhân. Chỉ OPFS làm metadata
và quan hệ đa tab khó hơn. Web Crypto digest đơn lẻ cần toàn bộ buffer nên chọn hash incremental.

Nguồn: [OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system),
[Storage quotas/eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria),
[Dexie bulkPut](https://dexie.org/docs/Table/Table.bulkPut%28%29),
[Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API),
[noble hashes](https://github.com/paulmillr/noble-hashes).

## R9. Drive browser-only và đồng bộ an toàn

**Decision**: GIS OAuth2 token model + REST Drive v3 qua fetch; client ID công khai, authorized JS origins
HTTPS/localhost, token chỉ trong RAM và request cấp lại bởi thao tác người dùng khi expired/401. Không cần
client secret, refresh token dài hạn hay backend. Scope `drive.file` cho raw file trong folder ToolReader
nhìn thấy được và normalized bundle/ảnh đi kèm; `drive.appdata` cho metadata/op manifest và đồng bộ riêng
app. Bind sync queue/cache theo tài khoản (Drive `about.get` user.permissionId) và cùng OAuth project.
Liệt kê file có appProperties bằng phân trang, xác nhận nguồn/bundle theo ID+hash. Tải byte nguyên gốc,
không convert thành Google Docs. Tải lại via `alt=media`, resume range nếu revision/length vẫn khớp.

Dùng `files.generateIds` trước create, lưu remote ID vào outbox trước network; retry 409 đọc/kiểm tra ID +
checksum. Resumable upload chunk bội 256 KiB (trừ cuối), giữ session URI và offset riêng trong storage
account-local, không backup/log, probe offset khi ngắt kết nối, 404 session mới cùng logical file ID.
Rate limit/5xx retry backoff, quota/permission rõ trạng thái. File loại nhị phân/dữ liệu bất biến, commit
remote manifest sau upload đủ và verify, client nhận manifest rồi tải/verify từng file/staging trước ready.
Nhật ký metadata append-only revision DAG: mỗi op id/device/entity key/parent revision(s), thay đổi độc lập
merge, concurrent heads cùng key giữ cả hai, resolution tạo op với tất cả heads. Replays dedupe by op id,
tombstone cho xóa metadata sau xác nhận; không xóa file Drive trong luồng xóa local. Không trộn tài khoản.

**Rationale**: Drive là dịch vụ lưu trữ tùy chọn có sẵn, browser token model không giữ secret. Không update
một metadata file duy nhất bằng last-write-wins vì hai thiết bị có thể ghi đồng thời. Journal bất biến dễ
replay sau gián đoạn và truy vết xung đột. Bundle normalized giúp mobile import-free và giữ asset/locator.
Foreground resume on online/visibility hoặc thao tác sync; không hứa background access sau token hết hạn.

**Alternatives considered**: Full Drive scope quá rộng. Backend refresh-token/sync proxy làm tăng lưu trữ
thông tin xác thực, vận hành và phụ thuộc server. Chỉ sync raw file là thiếu tiến độ/dictionary và yêu cầu
chuyển lại DOC trên mọi thiết bị. Một JSON snapshot mutable dễ ghi đè thay đổi offline.

Nguồn: [GIS token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model),
[Drive API scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth),
[appDataFolder](https://developers.google.com/workspace/drive/api/guides/appdata),
[Drive search](https://developers.google.com/workspace/drive/api/guides/search-files),
[Drive user info](https://developers.google.com/workspace/drive/api/guides/user-info),
[upload](https://developers.google.com/workspace/drive/api/guides/manage-uploads),
[download](https://developers.google.com/workspace/drive/api/guides/manage-downloads),
[errors](https://developers.google.com/workspace/drive/api/guides/handle-errors).

## R10. Mobile, tablets và kiểm chứng chất lượng

**Decision**: Mobile-first layout, không phụ thuộc File System Access picker desktop, native file input
và drag/drop khi có, feature detection per API, OPFS fallback Blob. Bộ đọc văn bản dùng max-width/chỉnh độ
rộng, font line-height responsive, `100dvh`, safe-area, scroll anchor nguồn, phóng to ảnh pinch/+/−,
selector sheet khi chạm chọn chữ, 44 CSS px target, bảo toàn khi xoay. Thumbnail/bitmap giảm decode size
khi có thể; không pre-decode ảnh toàn truyện; PDF giới hạn kích thước canvas theo màn hình và zoom theo vùng.

**Rationale**: Chrome tablet/phone và desktop có hệ điều hành/web engine khác nhau; iOS/iPadOS hỗ trợ
web app home screen trên trình duyệt có chức năng share tương ứng, cần kiểm chứng cài đặt thực tế và
storage profile. Không mặc định mọi thiết bị có SharedArrayBuffer, Open File Picker hoặc RAM desktop.
Mẫu nghiệm thu desktop đúng SC-001–003. Thêm các width và luồng touch SC-012, Chrome Android/iPhone/iPad
thật; đo peak memory, thời gian, ảnh/rotation, offline relaunch, Drive connect/sync và reset profile.
Mẫu DOC riêng theo R4, normalized bundle đọc tốt kể cả khi thiết bị không chạy engine trực tiếp.

**Alternatives considered**: App native riêng tăng code và test matrix, không cần cho responsive Reader.
CSS scale toàn desktop UI làm chữ/nút khó dùng. Giữ renderer HTML theo từng format làm khó nhất quán
cài đặt và đổi từ, nên dùng block chung và page provider khi cần fidelity.

Nguồn: [WebKit third-party browser Home Screen](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/),
[Chrome install web app iOS](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DiOS),
[Chrome security and isolation](https://developer.chrome.com/docs/modern-web-guidance/guides/security/security).
