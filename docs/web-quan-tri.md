# Web quản trị — nền tảng tài khoản và quản lý tổ chức

Một ứng dụng React gộp ba khu làm việc: giáo viên (`/giao-vien`), quản trị trường (`/truong`), quản trị hệ thống
(`/quan-tri`); menu thanh bên theo vai trò. Tài khoản học sinh không đăng nhập ở đây (học sinh dùng web học tập hoặc app
mobile). Bản này dựng phần nền tảng: đăng nhập, đặt mật khẩu qua email, hồ sơ cá nhân, thông tin trường, giáo viên của
trường, quản lý trường, nhật ký thao tác — trên API của backend chạy CSDL v3.

| Mục | Giá trị |
|---|---|
| Chức năng | Đăng nhập web quản trị · Đặt mật khẩu qua email · Hồ sơ cá nhân · Quản lý thông tin trường · Quản lý tài khoản giáo viên · Xem nhật ký thao tác |
| Màn hình dựng | Lớp học · Chi tiết lớp (tab Học sinh), Thêm học sinh, Phiếu đăng nhập ([lop-hoc-sinh.md](lop-hoc-sinh.md)) · Đăng nhập · Quên và đặt mật khẩu · Hồ sơ cá nhân · Trường và gói (ba tab), Chọn gói và thanh toán, Kết quả thanh toán, Gói dịch vụ ([goi-thanh-toan.md](goi-thanh-toan.md)) · Giáo viên của trường · Biểu mẫu tài khoản · Quản lý trường · Chi tiết trường · Nhật ký thao tác · trang 403, 404, lỗi hệ thống |
| Backend | `BE_Cultural_Heritage-`, tài liệu `docs/nen-tang-to-chuc.md` |

## 1. Route và màn hình

Nguồn duy nhất: `apps/web-quan-tri/src/access/screens.ts` — đủ **56 màn hình** của web quản trị (xác thực và tài khoản 3,
giáo viên 24, quản trị trường 11, quản trị hệ thống 18; 16 hộp thoại không có URL), đúng tên, route và cột vai trò của
ma trận phân quyền. Khóa màn hình đặt theo nghĩa (`login`, `schoolTeachers`, `auditLog`…). Màn hình chưa dựng hiện
`PendingScreen` ("Đang xây dựng") với đúng guard; khi dựng chỉ thay phần tử trong `BUILT` của `src/app/router.tsx`.

| Khu | Tiền tố | Ai vào | Khung |
|---|---|---|---|
| Xác thực | `/dang-nhap`, `/quen-mat-khau`, `/dat-mat-khau` | Chỉ khách | Thanh trên có chữ nhận diện "Trang quản trị" và "Mở trang khám phá di sản" (web học tập, tab mới) |
| `/` | — | Mọi người | Khách → Đăng nhập; người đã đăng nhập → trang mặc định của vai trò |
| Hồ sơ cá nhân | `/tai-khoan` | Ba vai trò | Hiện trong khu làm việc của người đang đăng nhập |
| Giáo viên | `/giao-vien` | TEACHER | Thanh bên: nhóm "Môn học và bài học" (Bài học · Kế hoạch dạy học · Thư viện bài mẫu), nhóm "Lớp học, học và thi" (Lớp học · Ngân hàng câu hỏi · Bài kiểm tra). Bài học (danh sách, tạo theo môn học của khối, soạn, giao cho lớp, mã bài học của từng lớp, kế hoạch dạy học, nhân bản) dựng ở [bai-hoc-theo-cap.md](bai-hoc-theo-cap.md). Bài kiểm tra (danh sách, soạn và phát hành, chọn câu từ ngân hàng) dựng ở [bai-kiem-tra.md](bai-kiem-tra.md) |
| Quản trị trường | `/truong` | ORG_ADMIN | Thanh bên: Tổng quan; nhóm "Môn học và bài học" (Thư viện bài mẫu); "Lớp học, học và thi" (Năm học · Lớp và phân công); "Trường và gói dịch vụ" (Trường · Giáo viên · Gói đã mua) |
| Quản trị hệ thống | `/quan-tri` | ADMIN | Thanh bên: Tổng quan · Nhật ký; nhóm "Di sản" (Di sản · Dựng mô hình 3D · Bản dịch · Khách tham quan); "Môn học và bài học" (Khối và môn học · Chủ đề chương trình · Thư viện bài mẫu); "Lớp học, học và thi" (Câu hỏi); "Trường và gói dịch vụ" (Trường · Gói dịch vụ); dark mode theo hệ điều hành |

Ba khu làm việc và màn hình của chúng tách chunk riêng, chỉ tải sau khi cổng khu cho qua. Chân thanh bên của mọi khu có
"Mở trang khám phá di sản" dẫn sang web học tập.

### 1.1. Đã dựng

| Route | Màn hình | Ai mở | Ghi chú |
|---|---|---|---|
| `/dang-nhap` | Đăng nhập | Khách | Một ô "Email hoặc tên đăng nhập"; không có "Đăng ký". Sai thông tin (kể cả tài khoản học sinh) và tài khoản bị chặn báo In line. Dòng cố định "Học sinh đăng nhập ở trang DiViet hoặc ứng dụng trên điện thoại" kèm đường dẫn. Thành công → trang bị chặn trước đó nếu vai trò mở được, còn lại trang mặc định theo vai trò |
| `/quen-mat-khau` | Quên mật khẩu | Khách | Luôn cùng một câu của máy chủ; nút đổi thành "Gửi lại liên kết" |
| `/dat-mat-khau?token=…` | Đặt mật khẩu | Khách | Kiểm liên kết trước, hiện tên đăng nhập và hạn; mật khẩu mới + nhập lại; dùng chung cho tài khoản mới (48 giờ) và quên mật khẩu (30 phút). Hỏng → báo lỗi + "Gửi lại liên kết". Xong → Đăng nhập, tên đăng nhập điền sẵn |
| `/tai-khoan` | Hồ sơ cá nhân | 3 vai trò | `?tab=thong-tin` (mặc định) · `doi-mat-khau`. Sửa họ tên, số điện thoại, ảnh (đường dẫn); email, tên đăng nhập, vai trò, trường chỉ đọc. Đổi mật khẩu: mật khẩu mới phải khác mật khẩu cũ, nhận access token mới |
| `/truong` | Tổng quan trường | ORG_ADMIN | Tới khi dựng: chuyển tới Giáo viên của trường |
| `/truong/thong-tin` | Thông tin trường | ORG_ADMIN | Tên chỉ đọc, sửa địa chỉ, số điện thoại, email liên hệ. |
| `/truong/goi` | Gói đã mua | ORG_ADMIN | `?tab=` Gói và hạn mức (mặc định) · `hoa-don`. Mua, gia hạn, nâng cấp, hủy gói qua VNPay: [goi-thanh-toan.md](goi-thanh-toan.md) |
| `/truong/chon-goi` | Chọn gói và thanh toán | ORG_ADMIN | Thẻ gói đang bán, khối xác nhận theo loại thao tác, hộp xác nhận rồi chuyển sang VNPay; `?goi=` chọn sẵn gói |
| `/truong/ket-qua-thanh-toan` | Kết quả thanh toán | ORG_ADMIN | VNPay đưa trình duyệt về; chỉ đọc trạng thái do IPN ghi nhận, tự kiểm tra lại khi đang chờ |
| `/truong/nam-hoc` | Năm học | ORG_ADMIN | Bảng năm học của trường (ngày bắt đầu, ngày kết thúc, số lớp, Đang mở / Đã đóng); thêm (tên gợi ý năm học hiện hành, bỏ trống ngày thì 05/09 và 31/05 năm sau), sửa ngày (tên khóa khi đã có lớp; máy chủ chặn 422 nếu vẫn đổi), đóng (xác nhận), mở lại. Giáo viên chỉ tạo lớp trong năm học đang mở |
| `/truong/lop` | Lớp và phân công giảng dạy | ORG_ADMIN | Chọn năm học `?nam-hoc=` và khối `?khoi=`; mỗi lớp: giáo viên chủ nhiệm, sĩ số, bảng môn của khối kèm giáo viên dạy (phân công, đổi, bỏ phân công; câu 409, 422 của máy chủ hiện trong hộp); "Học sinh lớp …" (trạng thái ghi danh, chuyển lớp sang lớp cùng khối, cùng năm học) và "Lên lớp …" sang lớp của năm học sau (cả lớp hoặc chọn từng em). Năm học đã đóng thì chỉ xem |
| `/truong/giao-vien` | Giáo viên của trường | ORG_ADMIN | Bảng + bộ đếm "x / tối đa giáo viên"; "Thêm giáo viên" khóa khi đủ hạn mức hoặc không có gói hiệu lực; khóa / mở, xóa mềm; tìm, lọc trạng thái, trang trên URL |
| (hộp thoại) | Biểu mẫu tài khoản | ORG_ADMIN (giáo viên), ADMIN (quản trị trường) | Họ tên, tên đăng nhập, email, số điện thoại; vai trò cố định theo nơi mở; lỗi trùng dưới đúng ô |
| `/quan-tri` | Tổng quan và doanh thu | ADMIN | Tới khi dựng: chuyển tới Quản lý trường |
| `/quan-tri/truong` | Quản lý trường | ADMIN | Bảng trường; tìm, lọc; "Tạo trường"; ngừng trường |
| `/quan-tri/truong/moi` | Chi tiết trường, tạo mới | ADMIN | Thông tin trường + quản trị trường đầu tiên trong một lần lưu; lỗi `orgAdmin.*` hiện dưới đúng ô |
| `/quan-tri/truong/:truong` | Chi tiết trường, xem / sửa | ADMIN | Sửa thông tin (khóa khi trường đã ngừng); gói hiện tại chỉ đọc; quản trị trường: khóa / mở, thêm; ngừng trường |
| `/quan-tri/thu-vien-bai-mau` | Duyệt thư viện bài mẫu | ADMIN | Ba tab `?tab=` Chờ duyệt (mặc định) · `trong-thu-vien` · `da-tu-choi`; xem trước, Duyệt, Từ chối và Gỡ khỏi thư viện (bắt buộc lý do). Xem [bai-hoc-theo-cap.md](bai-hoc-theo-cap.md) |
| `/giao-vien/thu-vien-bai-mau` | Thư viện bài mẫu | TEACHER | Thẻ bài mẫu đã duyệt của mọi trường; lọc (cả "Môn học" `?mon=` gửi `gradeSubjectId`), xem trước, "Dùng bài mẫu…" (chọn môn học của khối của bài mới). Xem [bai-hoc-theo-cap.md](bai-hoc-theo-cap.md) |
| `/giao-vien/ke-hoach-day-hoc` | Kế hoạch dạy học | TEACHER | Chọn năm học và môn học của khối (trên URL); thứ tự bài (mũi tên hoặc kéo thả), "Phải học xong bài trước", lớp đã giao kèm mã, bỏ bài khỏi kế hoạch; chỉ đọc khi máy chủ báo không sửa được. Xem [bai-hoc-theo-cap.md](bai-hoc-theo-cap.md) |
| `/truong/thu-vien-bai-mau` | Thư viện bài mẫu của trường | ORG_ADMIN | Cùng trang với giáo viên nhưng chỉ đọc: lọc theo cấp, khối, môn học của khối, di sản, từ khóa, xem trước; không có "Dùng bài mẫu…" và không lọc theo chủ đề. Gọi `/org/lesson-library` |
| `/quan-tri/khoi-va-mon-hoc` | Khối và môn học | ADMIN | Bảng môn học (thứ tự, khối đang gắn, số chủ đề, trạng thái): thêm, sửa, ngừng dùng (xác nhận), dùng lại; thẻ từng khối 6-12 (khối 1-5 không hiện): môn của khối, bỏ khỏi khối (xác nhận), gắn lại, gắn thêm môn. Câu 409, 400 của máy chủ hiện dưới ô |
| `/quan-tri/chu-de-chuong-trinh` | Chủ đề chương trình | ADMIN | Bảng chủ đề của môn học (khối, chủ đề lớn, nội dung, số di sản, trạng thái); lọc `?khoi=` (khối 6-12, hệ thống chỉ phục vụ cấp 2 và cấp 3), `?mon=` (mã môn học của khối) và `?trang-thai=` (`dang-dung`, `ngung-dung`); thêm, sửa (hộp Biểu mẫu chủ đề chương trình, chọn "Môn học của khối" thay cho gõ môn và khối), ngừng dùng (xác nhận), dùng lại; không xóa cứng. Xem [bai-hoc-theo-cap.md](bai-hoc-theo-cap.md) |
| `/quan-tri/chu-de-chuong-trinh/:chuDe/di-san` | Di sản của chủ đề chương trình | ADMIN | Danh sách di sản của chủ đề, tìm di sản của kho để thêm, bỏ từng dòng, "Lưu danh sách" thay toàn bộ (tối đa 200); hỏi lại khi rời trang còn thay đổi chưa lưu |
| `/quan-tri/dung-mo-hinh-3d` | Dựng mô hình 3D | ADMIN | Danh sách hồ sơ dựng 3D; lọc di sản `?di-san=`, giai đoạn `?trang-thai=` (`thu-thap`, `dang-dung`, `cho-duyet`, `da-xuat-ban`, `da-huy`), từ khóa; "Lập hồ sơ". Xem [mo-hinh-3d.md](mo-hinh-3d.md) mục 5 |
| `/quan-tri/dung-mo-hinh-3d/:hoSo` | Hồ sơ dựng mô hình 3D | ADMIN | Ba giai đoạn: thu thập và thẩm định, dựng mô hình, duyệt và xuất bản. Xem [mo-hinh-3d.md](mo-hinh-3d.md) mục 5 |
| `/quan-tri/goi` | Gói dịch vụ | ADMIN | Bảng gói, tạo và sửa ở khung bên phải, bật tắt bán; gói Miễn phí bị khóa; không có thao tác xóa |
| `/quan-tri/khach-tham-quan` | Thống kê khách tham quan (đường dẫn cũ `/quan-tri/khach-va-quang-cao` chuyển tới đây) | ADMIN | Chỉ đọc, lọc khoảng ngày: thiết bị hoạt động, ngôn ngữ, di sản được xem, nghe, xem 3D nhiều |
| `/quan-tri/nhat-ky` | Nhật ký thao tác | ADMIN | Chỉ đọc. Lọc người làm, vai trò (có Học sinh, Hệ thống), hành động (21 mã), đối tượng, từ ngày / đến ngày (gõ ngày/tháng/năm, giờ Việt Nam); mở dòng xem giá trị cũ / mới bằng nhãn tiếng Việt |
| (tại chỗ) | 403 | — | Giữ URL; hiện trong khu làm việc của chính người dùng |
| `*` | 404 | Mọi người | Có cả trong từng khu làm việc |

### 1.2. Route guard

`resolveAccess(màn hình, vai trò)` (`src/access/access.ts`) trả một trong 4 kết quả, `RequireAccess` thực hiện:

| Kết quả | Khi nào | Giao diện |
|---|---|---|
| `allow` | Vai trò có trong cột ma trận | Hiện màn hình |
| `login` | Khách mở màn hình cần đăng nhập | Chuyển Đăng nhập, nhớ `from`; riêng lúc vừa đăng xuất: về Đăng nhập, không nhớ trang cũ |
| `signed-in` | Đã đăng nhập mà mở Đăng nhập, Quên / đặt mật khẩu | Về trang vừa chọn khi đăng nhập, hoặc trang mặc định của vai trò |
| `forbidden` | Vai trò không có quyền | Trang 403 |

Trang mặc định: giáo viên → Hồ sơ cá nhân (màn hình Lớp học đã dựng nhưng trang mặc định chưa đổi sang đó; đổi ở `roleHome` khi chốt); quản trị trường → Giáo viên của trường; quản trị hệ
thống → Quản lý trường. Test kiểm số màn hình theo cột ma trận: **2 / 19 / 7 / 12** (khách / giáo viên / quản trị trường
/ quản trị hệ thống). Guard chỉ để điều hướng; backend kiểm vai trò và trường ở mọi endpoint.

## 2. Endpoint đang dùng

`VITE_API_BASE_URL` = gốc API gồm `/api/v1`. Mọi yêu cầu gửi `X-Correlation-Id`.

| Màn hình | Endpoint |
|---|---|
| Đăng nhập | `POST /auth/login` `{ emailOrUsername, password }` |
| Quên và đặt mật khẩu | `POST /auth/forgot-password` · `POST /auth/password-token/check` · `POST /auth/set-password` |
| Hồ sơ cá nhân | `GET /me` (khi mở ứng dụng) · `PUT /me` · `PUT /me/password` |
| Trường và gói, thanh báo gói | `GET /org` · `PUT /org` |
| Gói và hạn mức, Chọn gói và thanh toán, Hóa đơn và giao dịch, Kết quả thanh toán | `GET /org/billing` · `/org/plans` · `/org/plans/{id}/quote` · `POST /org/billing/checkout` · `/org/billing/free-plan` · `/org/subscriptions/{id}/cancel` · `GET /org/invoices` · `/org/invoices/{id}` · `POST /org/invoices/{id}/pay` · `GET /org/payments/{id}` |
| Gói dịch vụ | `GET` / `POST /admin/plans` · `PUT /admin/plans/{id}` · `POST /admin/plans/{id}/enable` · `/disable` |
| Giáo viên của trường, Biểu mẫu tài khoản | `GET /org/teachers?keyword&status&page&pageSize` · `POST /org/teachers` · `POST /org/teachers/{id}/lock` · `/unlock` · `DELETE /org/teachers/{id}` |
| Quản lý trường | `GET /admin/organizations?keyword&status&page&pageSize` · `DELETE /admin/organizations/{id}` |
| Chi tiết trường | `POST /admin/organizations` · `GET` / `PUT /admin/organizations/{id}` · `POST /admin/organizations/{id}/org-admins` · `…/org-admins/{userId}/lock` · `/unlock` |
| Khách và quảng cáo | `GET /admin/ads/stats?from&to` |
| Nhật ký thao tác | `GET /admin/audit-logs?actor&actorRole&action&targetType&from&to&page&pageSize` |

### Khớp API của backend trên CSDL v3

| Chỗ | Giao diện |
|---|---|
| `errorCode` theo nghĩa | `ERROR_CODES` ở gói dùng chung trùng `MessageCodes` của backend (`INVALID_CREDENTIALS`, `ACCOUNT_BLOCKED`, `PASSWORD_LINK_INVALID`, `SAME_PASSWORD`, `DUPLICATE`, `TEACHER_LIMIT_REACHED`, `FORBIDDEN`, `BLOCKED`, `SYSTEM_ERROR`…); giao diện xử lý theo mã, không theo câu chữ |
| Vai trò | `Role` có `STUDENT`; web quản trị chỉ nhận ba vai trò người lớn (`StaffRole`), phiên có vai trò khác bị bỏ |
| Trường nullable theo CSDL | `email` có thể `null` (học sinh); `username`, `fullName`, `status`, `createdAt` của hồ sơ và tài khoản, `planName`, `status` của gói, `username`, `expiresAt` của kết quả kiểm liên kết khai báo nullable; giao diện hiện gạch ngang hoặc bỏ dòng khi trống |
| `mustChangePassword` | Có trong hồ sơ; tài khoản người lớn luôn `false` (cờ dành cho học sinh ở web học tập) |
| Nhật ký | 21 mã hành động (thêm tạo tài khoản học sinh, đặt lại mật khẩu học sinh, mở lại học sinh), vai trò Học sinh, đối tượng Lớp học; nhãn trùng backend ("Đăng nhập web quản trị", "Vô hiệu hoặc xóa học sinh") |
| Câu thông báo | Theo danh mục mới: nhập lại mật khẩu không khớp "Hai lần nhập mật khẩu chưa giống nhau.", mật khẩu mới trùng "Mật khẩu mới phải khác mật khẩu cũ.", phiên bị máy chủ kết thúc "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.", thanh báo gói hết hiệu lực theo câu mới |

## 3. Phiên đăng nhập và tầng gọi API

| Việc | Cách làm |
|---|---|
| Phiên | Chỉ access token 8 giờ, không refresh token. `localStorage` khóa `dsvhvn.quan-tri.phien` (token, hạn, hồ sơ); khóa của các bản trước bị dọn khi mở ứng dụng |
| Hết hạn | Tới hạn thì phiên tự kết thúc, route guard đưa về Đăng nhập (nhớ trang đang mở) với câu "Phiên đăng nhập đã hết" |
| Máy chủ trả 401 | Tài khoản bị khóa, trường bị ngừng → xóa phiên, Đăng nhập hiện lý do của máy chủ; token hết hạn, mật khẩu đổi ở nơi khác → "Phiên đăng nhập đã hết". 403 (sai vai trò) không xóa phiên. 401 của token cũ không xóa phiên mới vừa đăng nhập ở tab khác |
| Nhiều tab | Sự kiện `storage`: đăng nhập, đăng xuất, đổi mật khẩu ở tab này cập nhật tab khác |
| Đăng xuất | Hộp xác nhận chung → xóa token trên máy → màn hình Đăng nhập |
| Lỗi | `ApiError { status, code, message, fieldErrors, traceId }`. Lỗi theo trường (kể cả khóa lồng `orgAdmin.email`) hiện dưới đúng ô, còn lại In line; lỗi mạng hoặc phản hồi lạ là câu lỗi hệ thống |
| Dữ liệu | React Query; khóa ở `src/lib/api/queryKeys.ts`; ghi xong làm mới nhóm liên quan |

Tầng gọi API, phiên, kiểu dữ liệu, câu thông báo, kiểm tra hợp lệ và component nằm ở gói `@dsvhvn/dung-chung`; web quản
trị chỉ gắn chúng với phiên của mình (`src/lib/api/client.ts`, `src/lib/auth/session.ts`) và khai báo endpoint
(`src/lib/api/endpoints.ts`).

## 4. Quyết định và điểm cần biết

| # | Nội dung | Lý do |
|---:|---|---|
| 1 | Trang khám phá công khai (`/`, `/di-san`, `/ban-do`, `/dong-thoi-gian`) và lối vào bằng mã đã chuyển sang web học tập; ở đây các đường dẫn đó là 404 | Quyết định tách hai ứng dụng: web quản trị gộp, web học tập riêng |
| 2 | Hồ sơ cá nhân hiện trong khu làm việc của vai trò; trang 403 hiện trong khu của chính người dùng | Web quản trị không còn thanh điều hướng công khai; người dùng luôn có thanh bên và menu tài khoản của mình |
| 3 | Đăng xuất về màn hình Đăng nhập | Web quản trị không có trang chủ công khai |
| 4 | Trường và gói có ba tab (Thông tin trường, Gói và hạn mức, Hóa đơn và giao dịch); chưa có bảng "Lịch sử gói" | Backend chưa có API liệt kê đăng ký cũ ([goi-thanh-toan.md](goi-thanh-toan.md)) |
| 5 | Thanh báo gói hết hiệu lực chỉ có ở khu quản trị trường | Giáo viên chưa có API đọc gói của trường; thêm cùng đồng hồ hạn mức AI |
| 6 | Trang 404 dùng câu trung tính "Không tìm thấy trang" | Danh mục thông báo chưa có câu riêng cho 404 — **đề nghị bổ sung** (backend cũng đề nghị) |
| 7 | Ô ngày ở Nhật ký thao tác là ô chữ "ngày/tháng/năm" | `<input type="date">` hiện "mm/dd/yyyy" trên trình duyệt tiếng Anh |
| 8 | Hồ sơ cá nhân sửa ảnh đại diện bằng đường dẫn (http/https) | Chưa có kho tệp; tải ảnh lên làm cùng chức năng có ảnh và media |
| 9 | Phiên lưu ở `localStorage` | Giữ đăng nhập khi tải lại trang và đồng bộ nhiều tab cho người lớn dùng máy riêng. Kế hoạch kiến trúc ghi "bộ nhớ trang + sessionStorage" cho cả hai web: web học tập đã dùng `sessionStorage`; đổi web quản trị chỉ cần đổi `browserStorage('local')` trong `src/lib/auth/session.ts` nếu nhóm chốt |

## 5. Kiểm thử

- `npm test -w @dsvhvn/web-quan-tri`: bảng 48 màn hình và ma trận 2 / 21 / 10 / 19, route guard trên cây route thật
  (khách → Đăng nhập, 403 trong khu của mình, trang mặc định theo vai trò, 404, đăng xuất về Đăng nhập), màn hình Đăng
  nhập, Quên / đặt mật khẩu, Hồ sơ, Giáo viên của trường, Chi tiết trường, Nhật ký thao tác với API giả.
- Tầng gọi API, phiên, định dạng, kiểm tra hợp lệ, token: test của `@dsvhvn/dung-chung`.
- `npm run smoke -w @dsvhvn/web-quan-tri`: 45 bước trên Edge thật với API thật — [`kiem-thu-trinh-duyet.md`](kiem-thu-trinh-duyet.md).

## 6. Học liệu của câu hỏi và phần bài học

Giáo viên gắn tối đa 3 học liệu (ảnh, âm thanh, video, mô hình 3D) cho mỗi câu hỏi và cho từng phần của bài học (trừ phần ngoài khung).

| Việc | Cách làm |
|---|---|
| Nơi gắn | Hộp "Sửa câu hỏi" / "Tạo câu hỏi": khối "Học liệu của câu hỏi" giữa lời câu và phương án, đếm "n/3 học liệu". Soạn bài học: khối "Học liệu của …" trong mỗi phần; lưu bài gửi lại `resourceIds` của mọi phần |
| Câu hỏi: chọn từ di sản | Nút "Chọn từ di sản" trong khối mở hộp "Chọn tư liệu đa phương tiện từ di sản" (`QuestionMultimediaFields` trong `components/question/QuestionPickers.tsx`): mô hình 3D, âm thanh, video, ảnh của di sản của câu. Chọn là tạo học liệu trên máy chủ rồi thêm vào danh sách; ảnh chưa có chú thích thì mở hộp điền chữ thay thế trước. Đoạn phát, góc nhìn đặt bằng nút "Sửa". Nút "Tải tệp lên" cho tệp của thầy cô. Đổi di sản thì học liệu của di sản cũ được gỡ khỏi câu |
| Phần bài học: thêm; mọi nơi: sửa | Hộp "Thêm học liệu" / "Sửa học liệu" (`components/resource/ResourceDialog.tsx`): lấy từ thư viện ảnh, âm thanh, video, mô hình 3D của di sản, hoặc "Tải tệp lên" (ảnh JPG/PNG/WEBP 5 MB, âm thanh MP3/M4A/OGG 10 MB, video MP4/WEBM 30 MB; kiểm trước khi gửi, có tiến độ). Chữ thay thế bắt buộc với ảnh và mô hình 3D; ghi công với tệp tải lên; đoạn phát Bắt đầu / Kết thúc cho âm thanh, video; "Góc nhìn ban đầu" cho mô hình 3D. Khung "Xem trước như học sinh" cập nhật ngay |
| Thứ tự, gỡ | "Đưa … lên trên / xuống dưới", "Gỡ …"; chỉ sửa được học liệu của mình. Cảnh báo học liệu đã xóa, nguồn không còn xuất bản, học liệu đang nằm trong bài kiểm tra |
| Nơi hiện | Ngân hàng câu hỏi, Duyệt câu hỏi (" · N học liệu"), xem câu chỉ đọc, soạn bài kiểm tra ("Kèm …"), xem lại bài làm. Web học tập hiện học liệu trên lời câu và dưới phần bài học cấp 2, 3, không tự phát |
| Máy chủ cũ | Không trả `resources` thì không hiện khối và không gửi `resourceIds` |

Kiểu và endpoint dùng chung: `packages/dung-chung/src/api/resources.ts`, quy tắc `resources.ts`, hiển thị `resource/ResourceView.tsx` (phần bài học) và `lesson/QuestionMediaBlock.tsx` (câu hỏi: làm bài, xem lại, xem trước, kiểm duyệt); cả hai dùng chung trình phát `ResourceMedia`. Chưa có màn hình "Thư viện học liệu" riêng.
Ảnh học liệu và ảnh minh họa riêng của câu (`imageUrl`) bấm để phóng to (`resource/ResourceImage.tsx`). Mô hình 3D có hai loại, tệp `.glb` và Three.js, trình xem chọn theo `fileFormat`, chỉ nạp khi bấm "Mở & xoay mô hình 3D" (câu hỏi) hoặc "Xem mô hình 3D" (phần bài học) (riêng khung xem trước khi soạn thì nạp ngay).

## 7. Bộ lọc và quy tắc mới sau góp ý hội đồng

- Chuyển lớp một học sinh (giáo viên chủ nhiệm, quản trị trường): ô "Lớp chuyển đến" chỉ liệt kê lớp **cùng khối**, cùng năm học, năm học chưa đóng (`transferTargets` của dùng chung); máy chủ từ chối lớp khác khối ở `targetClassId`.
- Bài kiểm tra của tôi: ô "Môn học của khối" (`?mon=`) gửi `gradeSubjectId`. Thư viện bài mẫu (giáo viên và quản trị trường): ô "Môn học" (`?mon=`) gửi `gradeSubjectId`; quản trị trường không đọc lớp của giáo viên.
- Thẩm định sự kiện và hồ sơ dựng 3D: [mo-hinh-3d.md](mo-hinh-3d.md) mục 5.
