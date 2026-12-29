# Contract – Google Drive và sao lưu

## Quyền và kết nối

- Chỉ chạy Drive khi người dùng bật/kết nối. GIS token client được tải từ Google khi online, authorized JS
  origins ứng với HTTPS deployment/local dev. Scope theo nhu cầu `drive.file` và `drive.appdata`;
  quyền còn thiếu thì yêu cầu đúng phần chức năng. Client ID được cấu hình tại build/runtime công khai,
  không dùng secret trong frontend. Không lưu access/refresh token trong IDB, OPFS, cache hoặc backup.
- Sau authorization, Drive `about.get(fields=user(permissionId,emailAddress,displayName))` xác định account,
  partition outbox/remote IDs. Token hết hạn/401 → needs-auth, giữ queue và yêu cầu người dùng reconnect;
  ứng dụng local vẫn đọc được. Không tự chuyển queue tài khoản A sang B khi đổi tài khoản.
- Reload cùng tab khôi phục token còn hạn từ phiên đã mã hóa trong sessionStorage. Khóa bọc cục bộ không xuất được lưu trong IndexedDB.
- `Disconnect` dừng/suspend transfer cho account, bỏ token memory, có thể revoke khi người dùng muốn.
  File và normalized data đã tải local không bị xóa. Nếu offline/Drive quota hoặc auth failed, show trạng thái.

## Remote layout

| Payload | Drive storage | Identity / content |
|---|---|---|
| Raw documents | Folder ToolReader trong My Drive | Tên ngẫu nhiên .bin. Loại vault-source. Tên gốc, hash gốc và metadata được mã hóa trong thuộc tính riêng. |
| Portable normalized payload | Cùng thư mục | Loại vault-bundle, bao gồm manifest, nội dung và các ảnh. |
| Operation journal | appDataFolder | Loại vault-ops. Tiếp tục đọc nhật ký cũ để tương thích. |
| Khóa | appDataFolder | Khóa AES-256 ngẫu nhiên. Mỗi tệp chỉ đến ID khóa của chính nó. |

AES-GCM dùng IV 96 bit ngẫu nhiên cho từng phần 4 MiB và cho metadata. Dữ liệu xác thực ràng buộc tài khoản, loại, khóa, ID đối tượng và vị trí từng phần. Bản cũ chỉ chuyển vào Thùng rác sau khi tải lại, giải mã, kiểm tra hash và nhận xác nhận.

Định dạng normalized bundle xem [data-model](../data-model.md). Publish document manifest/op sau tất cả
payloads có ID/hash đã xác nhận. Nếu upload dở, manifest mới chưa visible ready; máy khác dùng manifest cũ
hoặc chờ retry. `drive.file` file được tạo/cấp cho cùng OAuth app, liệt kê bằng appProperties trên các folder
phù hợp với account. Khi hai máy đồng thời tạo folder/index, khám phá theo thuộc tính nhận diện/app project,
không lấy tên folder làm ID, đọc mọi payload logic cùng doc/source. Dedupe logical theo id/hash.

## API mapping

| Operation | REST v3 contract | Idempotence / recovery |
|---|---|---|
| Discover account/file | `about.get`, `files.list` với `spaces=drive/appDataFolder`, `q` theo appProperties/`trashed=false`, request fields và `pageToken` | Duyệt đủ trang, upsert theo remote ID/hash, verify app/schema, không truy cập file ngoài quyền. Có thể dùng changes API làm tối ưu sau; full scan khi token stale. |
| Reserve ID | `files.generateIds` | Persist ID trước lần create đầu. Logical operation UUID giữ nguyên lúc retry. |
| Upload small metadata | `files.create` media/multipart (metadata ID + appProperties, selected parent) | Immutable. Nếu 409/response lost, `files.get` kiểm id/kind/op id/size/hash và checksum khi có; mismatch là error, không overwrite. |
| Upload source/asset/batch | `POST .../upload/drive/v3/files?uploadType=resumable` với generated ID | Store session URI account-local; chunk bội 256 KiB trừ cuối. Content-Range request; 308 đọc Range/offset; probe status trước resume; 404 expired tạo session với cùng ID, 409 verify complete. |
| Download | `files.get?alt=media`, Range khi resume được, file metadata/revision beforehand | Stream stage; nếu revision/size/checksum khác thì hủy stage và tạo lại. Verify full SHA-256 rồi commit manifest local. |
| Poll / resolve conflict | append operation(s), list/replay immutable op batches | Op id unique; cha chưa tới thì pending; concurrent heads khác value lưu conflict. Resolution op chứa tất cả heads đã quan sát; op nhận mới sau đó có thể tạo conflict khác. |

Google Drive REST requests có `Authorization: Bearer` với access token hiện tại. Lưu ý checksum SHA-256 của
payload ToolReader do client tính. Khi metadata Drive không trả checksum đủ mạnh, tải verify payload trước
khi coi thao tác thành công. File ID generation, session URI, operation state và writes phải được lưu trước
request có tác dụng. Không log token hoặc resumable session URI. Policy backoff jitter cho lỗi 429/5xx,
403 rate-limit phân biệt với permission/quota, stop/retry thủ công khi cần. Token expired/missing không được
làm loop retry nền; foreground resume khi online, visibility hoặc người dùng sync lại với token hợp lệ.

## Operation payload và merge

Ví dụ một thay đổi metadata (JSON versioned envelope):

```json
{
  "schemaVersion": 1,
  "opId": "0c0b6012-72c9-4dca-97bb-38796bdc19ae",
  "deviceId": "f51402d5-4e50-4b4f-8a2a-af4520311c91",
  "entityKey": "document:d1:preferences:fontSize",
  "parents": ["previous-operation-id"],
  "kind": "set",
  "value": 20,
  "createdAt": "2026-12-22T09:30:00Z"
}
```

- Field-level keys cho prefs, doc displayName, membership, bookmark, rule và reading state. Dữ liệu đang đọc
  gồm anchor+progress lưu trong một key nhất quán. Tombstone dùng operation tương đương cho xóa metadata.
- Ingest validate schema/account scope, op UUID, key/value và parents. Unseen parent dependency chờ tải;
  cycles/malformed payload quarantine rõ lỗi, không mutate dataset. Dedup opId (khác payload cùng ID = integrity error).
- Mỗi entity key materialize heads trong revision DAG. Cùng value ở nhiều head có thể hợp nhất hợp lệ bằng
  operation resolution; khác value thì conflict. Cho người dùng chọn một giá trị hoặc chỉnh hòa giải, commit
  op mới có mọi heads hiện tại làm parents. Độc lập các key merge tự động. Khi replay op cũ, không rollback head.
- Concurrent chỉnh/xóa cùng mục giữ variants. Source/file version đổi ngoài app báo remote changed; giữ
  source cục bộ, chỉ gắn revision mới khi download/verify được và người dùng hiểu thay đổi. Delete local
  không gọi Drive delete. Xóa mục thư viện sync phát tombstone metadata, file gốc Drive vẫn tồn tại.
- Thư viện không sync mặc định. Khi bật cho doc, snapshot/revision initial của doc, tiến độ, dấu trang,
  từ điển riêng và file/ảnh cùng bundle mới được đưa vào outbox. Dữ liệu chung (preferences, dictionary,
  nhóm/history phù hợp phạm vi doc sync) theo lựa chọn đồng bộ personal data. Các doc local-only không xuất hiện
  trên remote journal. Khi ngừng sync, giữ local và dừng queue chưa hoàn thành cho doc đó, cho phép bật lại.

## Backup file contract

Versioned ZIP gồm `manifest.json`, records JSON/JSONL theo schema và payload `files/<sha256>`,
`assets/<sha256>`, `content/<sha256>` khi chọn kèm data. Manifest nêu document/revision IDs, hash/byteLength,
file cần tìm lại khi metadata-only. Không chứa OAuth/session URI, remote token hoặc credentials. Xuất offline
stream theo payload, report mục thiếu file trước export. Import validation: version, paths, expanded size,
entries count, schema, hash/length và quan hệ refs; preview merge/replace lựa chọn theo mục có conflict.
Stage payload/metadata, commit qua IDB transaction, cleanup lỗi; không overwrite raw file ngoài ToolReader.
Metadata-only ghép đúng sourceHash và document identity, trường hợp nhiều mục dùng cùng raw hash phải
cho người dùng chọn đúng mục độc lập. Full backup có bundle normalized tương ứng nếu được lưu cục bộ.

Tham chiếu: [Drive upload](https://developers.google.com/workspace/drive/api/guides/manage-uploads),
[download](https://developers.google.com/workspace/drive/api/guides/manage-downloads),
[auth scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth),
[appDataFolder](https://developers.google.com/workspace/drive/api/guides/appdata),
[GIS token](https://developers.google.com/identity/oauth2/web/guides/use-token-model).
