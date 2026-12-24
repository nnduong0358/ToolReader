import {navigate} from '../../app/routes';

export function DriveSetupHelp(){
 return <>
  <details class="stack">
   <summary>Thiết lập Google Drive một lần</summary>
   <ol>
    <li>Tạo hoặc chọn dự án trong <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">Google Cloud Console</a>, rồi bật <strong>Google Drive API</strong>.</li>
    <li>Trong <strong>Google Auth Platform</strong>, đặt tên ứng dụng ở <strong>Branding</strong>.
     Chọn <strong>External</strong> ở <strong>Audience</strong> nếu dùng Gmail cá nhân. Khi dự án ở chế độ thử nghiệm, thêm Gmail dùng để thử vào <strong>Test users</strong>.</li>
    <li>Trong <strong>Data Access</strong>, thêm hai quyền <code>drive.file</code> và <code>drive.appdata</code>.</li>
    <li>Trong <strong>Clients</strong>, tạo OAuth client loại <strong>Web application</strong>.
     Thêm <code>{location.origin}</code> vào <strong>Authorized JavaScript origins</strong>.</li>
    <li>Dán <strong>Client ID</strong> ở trên, bấm <strong>Kết nối Google Drive</strong> rồi cấp hai quyền Drive được hỏi.</li>
   </ol>
   <p><a href="https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid" target="_blank" rel="noreferrer">Hướng dẫn chính thức của Google</a></p>
  </details>
  <p class="muted">Muốn chuyển dữ liệu ngay? Mở <a href="/backup" onClick={event=>{event.preventDefault();navigate('/backup');}}>Sao lưu</a> để xuất tệp, lưu vào Drive riêng tư rồi khôi phục trên máy khác.</p>
 </>;
}
