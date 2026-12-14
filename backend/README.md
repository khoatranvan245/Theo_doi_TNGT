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

Mở URL Vite hiển thị trong terminal và nhập `/api` trong phần cài đặt trang. Khi chạy production trên Vercel, hai service được cấu hình tại `vercel.json`: frontend phục vụ mọi đường dẫn ngoài `/api`, còn backend nhận `/api` và `/api/*`. Cấu hình `DATABASE_URL` cùng thông tin bootstrap admin (nếu cần) trong Environment Variables của Vercel. Dữ liệu đang lưu cục bộ trên trình duyệt chưa tự được đưa lên backend; hãy sao lưu trước khi đẩy toàn bộ dữ liệu.

## API

- `GET /api?action=session`: kiểm tra phiên đăng nhập hiện tại.
- `POST /api` với `{ "action": "login", "data": { "email": "...", "password": "..." } }`; cookie phiên được đặt HttpOnly.
- `POST /api` với `{ "action": "logout" }`: thu hồi phiên đăng nhập.
- `GET /api?action=incidents|blackspots|excelData`: cần đăng nhập.
- ADMIN có toàn quyền. EMPLOYEE được xem dữ liệu và chỉ thêm vụ TNGT bằng biểu mẫu hoặc Excel; không được sửa/xóa dữ liệu. GUEST chỉ được xem dữ liệu.
- `GET /api?action=users` và các action `createUser`, `updateUser`, `deleteUser` chỉ dành cho ADMIN.

`replaceAll` xóa và thay thế toàn bộ danh sách nên chỉ sử dụng sau khi xác nhận dữ liệu. `bulk` bỏ qua bản ghi có ID đã tồn tại.
`importExcel` ghi vụ TNGT và trạng thái dữ liệu Excel trong cùng transaction.

## Cơ sở dữ liệu

`DATABASE_URL` trong `backend\.env` cấu hình kết nối PostgreSQL. Có thể mở Prisma Studio bằng `npm run db:studio`.

Nếu frontend và backend triển khai ở hai origin khác nhau, đặt `FRONTEND_ORIGIN` trong Environment Variables của backend trên Vercel bằng origin đầy đủ của frontend (ví dụ `https://ten-frontend.vercel.app`, không thêm `/`). Backend chỉ cho phép origin này gọi API; cookie đăng nhập được cấu hình cho request khác origin.

URL backend mặc định là `/api`. Các vụ TNGT, lịch sử báo cáo tháng, danh sách DNDA và dữ liệu tuyến nạp từ Excel được lưu trong PostgreSQL; nếu backend không kết nối, thao tác nhập Excel sẽ báo lỗi thay vì chỉ lưu trong trình duyệt.
