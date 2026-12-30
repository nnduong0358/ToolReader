# ToolReader

## Thiết lập lần đầu

**Cloudflare Workers:** Vào **Settings → Builds → Connect GitHub**, chọn repo ToolReader rồi điền:

| Cài đặt | Giá trị |
| --- | --- |
| Nhánh / thư mục gốc | `main` / `/` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Build variable | `NODE_VERSION=22` |

Đặt tên Worker là `toolreader`. Nhánh `main` cần có sẵn `wrangler.toml` và `public/.assetsignore`.

**Cloudflare Pages:** Tạo dự án **Direct Upload**. Dùng cách build và tải lên bên dưới cho lần đầu và các lần cập nhật.

## Cập nhật code

- **Workers qua GitHub:** Commit và push lên `main`. Cloudflare tự build và deploy. Xem kết quả trong **Deployments**.
- **Pages qua Direct Upload:** Chạy các lệnh sau rồi tải thư mục `dist/` lên dự án Pages.

```sh
npm run build
node -e "for (const name of ['writer', 'x2t']) require('node:fs').rmSync('dist/engines/' + name, { recursive: true, force: true })"
```

**Xem trước trên máy:** Dùng Node.js 22.12+, chạy `npm ci` lần đầu, sau đó chạy `npm run dev` và mở [localhost:5173](http://localhost:5173).
