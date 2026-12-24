# Kết nối Google Drive với ToolReader

**Dùng chung trên nhiều thiết bị.** Người triển khai cấu hình một OAuth Web Client ID cho địa chỉ ToolReader. Sau đó, người dùng mở cùng địa chỉ trên từng thiết bị, vào **Google Drive → Kết nối Google Drive**, chọn cùng tài khoản Google và cấp quyền Drive khi được hỏi.

## Cấu hình bản triển khai hoặc bản tự chạy

1. Mở [Google Cloud Console](https://console.cloud.google.com/), tạo hoặc chọn dự án và bật **Google Drive API**.
2. Trong **Google Auth Platform → Branding**, điền tên ứng dụng, email hỗ trợ và email liên hệ. Với Gmail cá nhân, chọn **External** ở **Audience**. Nếu để ở chế độ **Testing**, thêm tài khoản Google thử nghiệm vào **Test users**. [Hướng dẫn về người dùng thử của Google](https://support.google.com/cloud/answer/15549945)
3. Mở **Data Access**, thêm hai scope dưới đây. Google phân loại cả hai là quyền không nhạy cảm. `drive.file` giới hạn thao tác theo tệp ứng dụng được phép truy cập. `drive.appdata` dành cho dữ liệu riêng của ứng dụng. [Phạm vi quyền Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)

   - `https://www.googleapis.com/auth/drive.file`
   - `https://www.googleapis.com/auth/drive.appdata`

4. Vào **Clients → Create client → Web application**. Thêm địa chỉ chính xác ở **Authorized JavaScript origins**, ví dụ `http://localhost:5173` khi chạy dev, `http://localhost:4173` khi dùng preview hoặc địa chỉ HTTPS khi triển khai. Chỉ điền giao thức, tên máy chủ và cổng nếu có. Mục **Authorized redirect URIs** có thể để trống với luồng popup hiện tại. [Thiết lập OAuth Web Client của Google](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid)
5. Sao chép **Client ID** có đuôi `.apps.googleusercontent.com` và chọn cách dùng.

   - **Dùng cá nhân**. Dán ID vào trang **Google Drive** trong ToolReader. Trình duyệt ghi nhớ ID sau khi bạn bấm kết nối.
   - **Triển khai để chỉ cần đăng nhập**. Đặt biến bên dưới trong `.env.local` ở thư mục dự án hoặc trong môi trường build của hosting, rồi chạy lại `npm run build` và triển khai `dist/`. Khi chạy dev, khởi động lại Vite. Trang Drive sẽ tự dùng ID này. Client ID là giá trị công khai. Giữ **Client Secret** ngoài mã nguồn và biến `VITE_*`.

     ```dotenv
     VITE_GOOGLE_CLIENT_ID=123456789-example.apps.googleusercontent.com
     ```

## Dùng trên hai thiết bị

- Máy thứ nhất mở **Google Drive**, kết nối, chọn truyện rồi bấm **Tải truyện đã chọn**. Nếu muốn chuyển cả cài đặt và từ điển chung, bật **Đồng bộ cài đặt và từ điển chung**.
- Máy thứ hai dùng cùng OAuth Client ID và cùng tài khoản Google. Mở **Thư viện trên Drive → Tải về** cho truyện muốn đọc offline. Bấm **Đồng bộ ngay** để lấy dữ liệu đọc mới nhất khi có mạng.
- Nếu thấy `origin_mismatch`, kiểm tra chính xác địa chỉ trên thanh trình duyệt với **Authorized JavaScript origins**. Nếu popup bị chặn, cho phép popup cho địa chỉ ToolReader. Nếu hết phiên, bấm **Kết nối Google Drive** lại.

## Phương án chuyển dữ liệu ngay, không cần OAuth

1. Máy cũ vào **Sao lưu → Xuất bản sao lưu** để lấy tệp ZIP.
2. Tải ZIP vào Drive cá nhân và giữ quyền chia sẻ ở **Bị hạn chế**. Dung lượng miễn phí của tài khoản Google lên đến 15 GB dùng chung với Gmail và Google Photos. [Dung lượng tài khoản Google](https://support.google.com/drive/answer/9312312)
3. Máy mới tải ZIP xuống, mở **Sao lưu → Chọn tệp sao lưu** rồi khôi phục. Lặp lại khi muốn chuyển bản mới. Tệp ZIP chứa dữ liệu truyện và đọc của bạn, vì vậy hãy giữ riêng tư như tài liệu gốc.
