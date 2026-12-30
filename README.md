# ToolReader

Dùng Node.js 22.12+ và chạy các lệnh từ thư mục gốc của repo. Cài dependency bằng `npm ci`.

## Xem trước khi sửa code

```sh
npm run dev
```

Mở [localhost:5173](http://localhost:5173). Vite tự nạp thay đổi khi lưu code.

## Cloudflare Workers qua Connect GitHub

1. Mở **Workers & Pages → toolreader → Settings → Builds**. Chọn repo ToolReader nếu chưa kết nối.
2. Kiểm tra cấu hình build dưới đây.
3. Commit và push lên `main`. Kiểm tra **Deployments** để theo dõi build của commit vừa push.

| Mục | Giá trị |
| --- | --- |
| Production branch | `main` |
| Root directory | `/` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Build variable | `NODE_VERSION=22` |

Commit cần có [wrangler.toml](wrangler.toml) và [public/.assetsignore](public/.assetsignore). Giữ tên Worker trên Dashboard trùng với `name` trong `wrangler.toml`. [Hướng dẫn Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)

## Cloudflare Pages qua Direct Upload

```sh
npm run build
node -e "for (const name of ['writer', 'x2t']) require('node:fs').rmSync('dist/engines/' + name, { recursive: true, force: true })"
```

Trong **Workers & Pages → Create application → Pages → Direct Upload**, tải lên thư mục `dist/` rồi chọn **Deploy site**. [Hướng dẫn Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)

Writer và x2t vượt giới hạn 25 MiB mỗi tệp. Trên Workers, `.assetsignore` loại hai engine khỏi lượt upload. Trên Pages, lệnh build ở trên loại chúng khỏi thư mục deploy. [Giới hạn Workers](https://developers.cloudflare.com/workers/platform/limits/#static-assets) · [Giới hạn Pages](https://developers.cloudflare.com/pages/platform/limits/#file-size)

Để kết nối Google Drive, thêm origin HTTPS của trang đã deploy vào **Authorized JavaScript origins** của OAuth Client ID. [Hướng dẫn Google OAuth](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid)
