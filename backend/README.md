# Backend theo dõi TNGT

Backend Node.js + Express + Prisma, dùng PostgreSQL. API tương thích với cơ chế đồng bộ đang có trong trang; các vụ TNGT được lưu ở cơ sở dữ liệu thay vì chỉ lưu trong trình duyệt.

## Cấu trúc

- `src/server.js`: nạp cấu hình môi trường và khởi động server.
- `src/app.js`: cấu hình Express và API router.
- `src/routes/`: khai báo endpoint.
- `src/controllers/`: ánh xạ request/response cho API.
- `src/services/`: nghiệp vụ xác thực, vụ TNGT, dữ liệu Excel và điểm đen.
- `src/middleware/`: phân quyền và xử lý lỗi.
- `src/config/prisma.js`: Prisma client dùng chung.

## Yêu cầu

- Node.js 20.19+ hoặc 22.12+
- npm
- PostgreSQL đang chạy

## Chạy lần đầu

Tạo database PostgreSQL, sao chép `backend\.env.example` thành `backend\.env`, rồi cấu hình trong PowerShell từ thư mục dự án:

```powershell
Set-Location backend
Copy-Item .env.example .env
# Cấu hình DATABASE_URL và ADMIN_EMAIL / ADMIN_PASSWORD trong .env
npm install
npx prisma generate
npx prisma migrate deploy
npm start
```

`ADMIN_EMAIL` và `ADMIN_PASSWORD` tạo admin đầu tiên khi khởi động; mật khẩu phải có ít nhất 8 ký tự. Không có mật khẩu mặc định. Sau khi đã có admin hoạt động, có thể bỏ hai biến bootstrap này; chúng không tự đổi mật khẩu tài khoản hiện có. Admin tạo tài khoản và chọn vai trò trong tab **Cài đặt → Quản lý tài khoản**.

Không đưa `.env` hoặc chuỗi kết nối database lên Git. Mặc định server chỉ lắng nghe `127.0.0.1`. Khi triển khai công khai, dùng HTTPS và đặt `NODE_ENV=production` để bật cookie `Secure`.

Trong terminal thứ hai, chạy frontend:

```powershell
Set-Location frontend
npm install
npm run dev
```

Mở URL Vite hiển thị trong terminal. Frontend dùng `/api` theo cấu hình mặc định. Khi chạy production trên Vercel, hai service được cấu hình tại `vercel.json`: frontend phục vụ mọi đường dẫn ngoài `/api`, còn backend nhận `/api` và `/api/*`. Cấu hình `DATABASE_URL` cùng thông tin bootstrap admin (nếu cần) trong Environment Variables của Vercel. Khi cập nhật hệ thống, triển khai backend trước frontend. Đăng nhập bằng quyền quản trị trên trình duyệt cũ để xác nhận chuyển cài đặt và hồ sơ xử lý nếu máy chủ chưa có dữ liệu tương ứng.

## API

- `GET /api?action=session`: kiểm tra phiên đăng nhập hiện tại.
- `GET /api?action=bootstrap` yêu cầu đăng nhập và trả về `{ incidents, shared, overview }` trong `data`. Danh sách vụ đầy đủ phục vụ thống kê và xuất báo cáo. Phần `shared` áp dụng phân quyền như `sharedState`. Phần `overview` chỉ chứa danh mục, doanh nghiệp, tên tuyến, kỳ báo cáo và phiên bản Excel. Các sheet chi tiết vẫn tải khi mở chức năng liên quan.
- `POST /api` với `{ "action": "login", "data": { "email": "...", "password": "..." } }`; cookie phiên được đặt HttpOnly.
- `POST /api` với `{ "action": "logout" }`: thu hồi phiên đăng nhập.
- `GET /api?action=incidents|blackspots|excelData`: cần đăng nhập.
- ADMIN có toàn quyền. EMPLOYEE được xem dữ liệu và chỉ thêm vụ TNGT bằng biểu mẫu hoặc Excel; không được sửa/xóa dữ liệu. GUEST chỉ được xem dữ liệu.
- `GET /api?action=users` và các action `createUser`, `updateUser`, `deleteUser` chỉ dành cho ADMIN.

Các phản hồi dữ liệu lớn hỗ trợ gzip khi trình duyệt gửi `Accept-Encoding: gzip`. API giữ `Cache-Control: no-store` cho dữ liệu cần đăng nhập.

Biểu mẫu sử dụng `add` hoặc `update` cho từng vụ. Khi gọi `update`, gửi toàn bộ trường của vụ đó, kể cả thông tin nguồn nhập. Thao tác `delete` chỉ cần ID. `replaceAll` xóa và thay thế toàn bộ danh sách nên chỉ sử dụng sau khi xác nhận dữ liệu. `bulk` bỏ qua bản ghi có ID đã tồn tại.

Migration `20261217090000_incident_datetime_id` bổ sung index theo `datetime, id` để đọc danh sách theo thứ tự thời gian ổn định. Chạy `npx prisma migrate deploy` trong thư mục `backend` khi nâng cấp. Chọn thời điểm ít ghi dữ liệu vì PostgreSQL có thể phải chờ tạo xong index mới ghi tiếp vào bảng `Incident`.
## Prisma Client trên Vercel

Khi deploy riêng backend, đặt Root Directory là `backend`. Dùng lệnh cài đặt mặc định hoặc `npm ci` và bật lifecycle scripts để `postinstall` chạy `prisma generate`. Sau khi thay đổi schema, kiểm tra build log có dòng `Generated Prisma Client`. Nếu bản deploy trước dùng client cũ, redeploy một lần với cache build đã tắt.

Bước này chỉ tạo client. Migration PostgreSQL vẫn là bước riêng khi nâng cấp.

## Dữ liệu Excel

Khi nâng cấp, hãy sao lưu PostgreSQL và tạm dừng ghi trên phiên bản cũ. Chạy `npx prisma generate` và `npx prisma migrate deploy` từ thư mục backend, sau đó triển khai backend và frontend cùng phiên bản. Không dùng `db push` cho bước chuyển dữ liệu vì lệnh này bỏ qua SQL chuyển đổi.

Migration `20261216160000_normalize_excel` chuyển bản ghi `ExcelImportState.primary` trong một giao dịch. Bản gốc được giữ để đối chiếu tại thời điểm nâng cấp. Các lần sửa tiếp theo chỉ cập nhật bảng mới. Nếu cần quay lại phiên bản cũ sau khi đã ghi dữ liệu mới, phải đối soát những thay đổi đó trước.

- `Route` và `RouteSegment` lưu tên tuyến và các đoạn theo văn phòng, lý trình. `DeletedRoute` lưu khóa loại trừ khi nhập lại.
- `Company` và `MonthlyReport` lưu từng doanh nghiệp và từng kỳ báo cáo. Thuộc tính bổ sung nằm trong `extra`.
- `ExcelSheet` lưu ma trận ô trong `aoa`. Migration `20261216170000_compact_route_sheets` loại bỏ các dòng cuối chỉ chứa chuỗi rỗng hoặc null và tăng phiên bản nếu có thay đổi. Các dòng trống bên trong, số 0 và vị trí cột được giữ nguyên. Ràng buộc `ExcelSheet_compact_rows` ngăn lưu lại phần đuôi trống. Khi nhập file tuyến mới, ứng dụng bỏ qua sheet ẩn. Migration giữ tất cả sheet đã nhập trước đó.
- `ExcelColumnMapping` lưu ánh xạ theo khóa sheet. API `scope=sheets` đọc dữ liệu cùng phiên bản trong một truy vấn và hỗ trợ gzip qua `Accept-Encoding`. Cấu trúc JSON giữ nguyên.
- `GET /api?action=excelData&scope=overview` lấy danh mục, doanh nghiệp, kỳ và tên tuyến dùng cho bộ lọc. `scope=sheets` lấy các sheet, ánh xạ và khóa loại trừ. `scope=reports` lấy chi tiết báo cáo. Bỏ `scope` để đọc đủ sáu nhóm.
- `saveExcelData` nhận `data.version` và `data.changes`. Mỗi khóa trong `changes` chứa toàn bộ nhóm đã sửa. Nhóm vắng mặt được giữ nguyên. `ExcelRevision` kiểm tra phiên bản chung và API trả HTTP 409 nếu dữ liệu đã thay đổi.
- `importExcel` nhận `data.excelData` theo định dạng trên, `files`, các vụ thêm hoặc sửa trong `incidents` và bản trước khi sửa trong `previous`. Máy chủ ghi dữ liệu cùng lịch sử trong một giao dịch. Nhân viên nhập qua `bulk` và chỉ thêm vụ mới.
- `GET /api?action=excelHistory` dành cho ADMIN, trả tối đa 100 lần nhập gần nhất từ bảng `ExcelImport`. Lịch sử bắt đầu từ lúc nâng cấp.

Có thể đặt `TEST_DATABASE_URL` trỏ tới PostgreSQL thử nghiệm và chạy `npm test` để kiểm tra chuyển đổi, ghi đồng thời và hoàn tác trong một schema riêng.

## Cài đặt và hồ sơ xử lý dùng chung

- `GET /api?action=sharedState` yêu cầu đăng nhập. Người dùng không có quyền quản trị nhận các trường cần thiết cho việc xem báo cáo, không nhận ghi chú và danh sách bước xử lý nội bộ.
- `POST /api` với `action: "saveSharedState"` chỉ dành cho quản trị viên. Mỗi phần `settings` hoặc `handling` có `version` và `value`. Phiên bản 0 chỉ dùng khi tạo lần đầu. Nếu phiên bản đã cũ, API trả 409 và người dùng cần tải lại trang.
- Hai bản ghi `settings` và `handling` vẫn dùng bảng `ExcelImportState`. Việc phục hồi cả hai phần dùng chung một giao dịch.
- Trình duyệt chỉ đọc các khóa cũ `tngt_settings` và `tngt_handling` để đề nghị chuyển dữ liệu khi máy chủ chưa có phần tương ứng. Không tự động gộp dữ liệu cũ từ nhiều máy.

## Cơ sở dữ liệu

`DATABASE_URL` trong `backend\.env` cấu hình kết nối PostgreSQL. Có thể mở Prisma Studio bằng `npm run db:studio`.

Nếu frontend và backend triển khai ở hai origin khác nhau, đặt `FRONTEND_ORIGIN` trong Environment Variables của backend trên Vercel bằng origin đầy đủ của frontend (ví dụ `https://ten-frontend.vercel.app`, không thêm `/`). Backend chỉ cho phép origin này gọi API; cookie đăng nhập được cấu hình cho request khác origin.

URL backend mặc định là `/api`. Các vụ TNGT, lịch sử báo cáo tháng, danh sách DNDA và dữ liệu tuyến nạp từ Excel được lưu trong PostgreSQL; nếu backend không kết nối, thao tác nhập Excel sẽ báo lỗi thay vì chỉ lưu trong trình duyệt.

### Cập nhật từng đoạn tuyến

Migration `20261218090000_route_segment_id` tạo UUID duy nhất cho mỗi đoạn tuyến hiện có. Trước khi nâng cấp, sao lưu PostgreSQL và tạm dừng ghi từ phiên bản cũ. Trong thư mục `backend`, chạy `npx prisma generate` rồi `npx prisma migrate deploy`. Triển khai backend trước frontend và tải lại các tab cũ. Trên Windows, dừng tiến trình backend đang dùng Prisma Client nếu Windows khóa tệp DLL trong lúc tạo client.

Action `saveRouteChanges` dành cho quản trị viên. Trường `version` xác định phiên bản Excel, `segments` chứa các đoạn đã sửa theo `segmentId`, `sheets` chứa vị trí sheet và các dòng thay đổi theo chỉ số gốc, `incidents` chứa ID cùng các trường cũ và mới. Máy chủ ghi các phần này trong một giao dịch. Nếu phiên bản hoặc trường vụ TNGT cần sửa đã thay đổi, API trả HTTP 409 và hoàn tác giao dịch. Vị trí dòng chỉ có giá trị trong cùng phiên bản Excel. Khi thay đổi cấu trúc như thêm, xoá hoặc sắp xếp lại dòng, ứng dụng có thể gửi lại cả nhóm dữ liệu liên quan.

Giao diện áp dụng thay đổi ngay và xếp hàng lưu theo thứ tự. Lỗi mạng cho phép thử lại. Khi gặp xung đột, ghi lại nội dung chưa lưu trước khi tải lại trang để lấy dữ liệu mới nhất. Hàng đợi nằm trong bộ nhớ của tab.
