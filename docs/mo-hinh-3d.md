# Mô hình 3D di sản (giao diện)

Phần giao diện của luồng đưa **mô hình 3D giấy phép mở** vào di sản. Backend: [`BE_Cultural_Heritage-/docs/mo-hinh-3d.md`](../../BE_Cultural_Heritage-/docs/mo-hinh-3d.md).

| Ứng dụng | Việc đã làm |
|---|---|
| Web quản trị (quản trị hệ thống) | Tab **Mô hình 3D** ở Biên tập di sản (tải tệp `.glb` lên hoặc dùng tệp đã lưu trong kho, ghi công, xem thử, hiện, ẩn, thay tệp, sửa, gỡ); cột và bộ lọc **Mô hình 3D** ở Quản lý di sản; nhãn mã thao tác mới ở Nhật ký thao tác |
| Web học tập (phần công khai, khu học của học sinh) | Nút **Xem 3D** ở chi tiết di sản và ở trang xem trước bản nháp; hộp thoại Xem mô hình 3D toàn màn hình; quay về bộ ảnh khi không có mô hình, tải lỗi hoặc thiết bị không hỗ trợ |
| Gói dùng chung | Trình xem 3D `ModelViewer` (`@dsvhvn/dung-chung/model3d`), quy tắc kiểm tệp và ghi công (`model3d.ts`), kiểu dữ liệu và lời gọi API công khai |

Xem 3D **miễn phí, không cần đăng nhập, không có quảng cáo**; lời gọi lấy mô hình không gắn token kể cả khi học sinh đã đăng nhập. Web quản trị và khu học của học sinh chỉ tiếng Việt; hộp thoại Xem 3D ở phần công khai có năm ngôn ngữ.

## 1. Trình xem dùng chung

`packages/dung-chung/src/model3d/ModelViewer.tsx` bọc thành phần `<model-viewer>` chính thức của Google (thư viện `@google/model-viewer`, glTF 2.0 / `.glb`). Cả web quản trị (xem thử trong tab) và web học tập dùng đúng một thành phần; chữ giao diện do nơi dùng truyền vào (`labels`).

- Kéo để xoay, cuộn hoặc chụm hai ngón để phóng to và thu nhỏ, phím mũi tên để xoay; nút **Đặt lại góc nhìn**; thanh tiến trình khi tải (theo sự kiện `progress`); ảnh xem trước (`poster`) hiện trong lúc tải.
- Mô hình tự xoay chậm, trừ khi người dùng đã tắt chuyển động của hệ điều hành (`prefers-reduced-motion`).
- Thư viện nặng (khoảng 1 MB, 290 KB nén) nên **chỉ nạp khi mở trình xem lần đầu** (`import()` động, thành một tệp riêng khi build); không có WebGL thì không nạp.
- Quay về phương án thay thế (`fallback`) khi thiết bị không có WebGL, không nạp được thư viện hoặc tệp mô hình tải lỗi; nơi dùng hiện bộ ảnh kèm câu thông báo.
- Nút Đặt lại góc nhìn xen kẽ hai giá trị lệch nhau 0,001 độ, vì thư viện bỏ qua việc đặt lại cùng một chuỗi hai lần liên tiếp.
- Ánh sáng môi trường mặc định do thư viện tự sinh, không tải từ mạng. Mô hình nén Draco hoặc KTX2 sẽ tải bộ giải mã từ `www.gstatic.com`; nếu sau này đặt chính sách bảo mật nội dung (CSP) thì phải cho phép địa chỉ đó và `res.cloudinary.com` (tệp mô hình khi dùng Cloudinary).
- Tên đọc cho trình đọc màn hình của khung xem lấy từ `labels.viewerAria` (có tiếng Việt và bốn ngôn ngữ còn lại); các câu thông báo hướng nhìn có sẵn của thư viện (ví dụ "View from stage front") vẫn bằng tiếng Anh, chưa Việt hóa.

### Mô hình dựng bằng Three.js từ khuôn mẫu

Ngoài tệp `.glb` (`fileFormat` `GLB`), mô hình có thể là `THREEJS`: không có tệp, vẽ trực tiếp từ cấu hình JSON (`sceneConfigJson`) theo một trong sáu khuôn mẫu kiến trúc. Danh sách khuôn mẫu và giá trị mặc định
chỉ nằm ở `packages/dung-chung/src/model3d/procedural/presets.ts` (`@dsvhvn/dung-chung/procedural3d`); trình vẽ là `ProceduralHeritage3D.tsx` cùng thư mục.

- `ThreeJsModelViewer` (`@dsvhvn/dung-chung/model3d`) đọc cấu hình, nạp Three.js bằng `import()` động, báo tải xong và lỗi như `ModelViewer`. Học liệu 3D, trang nhúng `/nhung/3d/:diSan` và `/nhung/hoc-lieu` chọn trình xem theo `fileFormat`.
- Góc nhìn của học liệu dùng chung cú pháp `camera-orbit` cho cả hai loại ("45deg 75deg 105%"); `procedural/orbit.ts` đổi sang vị trí máy quay, 105% ứng với khoảng cách toàn cảnh.
  Góc toàn cảnh cắt mất ngọn công trình (tháp nhiều tầng) thì `frameHeight` lùi máy quay theo chiều cao thật, áp dụng cả cho cấu hình đã lưu.
- `ModelViewer` và `ThreeJsModelViewer` nhận `reveal="interaction"`, `activateLabel`: chỉ vẽ bìa nhẹ `ModelCover` (ảnh xem trước và nút mở), bấm nút mới nạp thư viện 3D và mô hình. Học liệu 3D và tư liệu của câu hỏi dùng cách này.
- App gửi cấu hình Three.js tới `/nhung/hoc-lieu` ở phần sau dấu `#` của địa chỉ, nên cấu hình không đi lên máy chủ web và không vướng giới hạn độ dài địa chỉ.
- Tab Mô hình 3D có nút **Dựng bằng Three.js** (`ThreeJsModelDialog.tsx`): chọn khuôn mẫu, màu, tham số, ghi công, JSON nâng cao, xem trước ngay.

## 2. Web quản trị: tab Mô hình 3D

Chỉ quản trị hệ thống. Mở bằng `?tab=mo-hinh-3d` (tab thứ sáu, sau Bản dịch và tóm tắt). Di sản mới chưa lưu thì tab nhắc lưu thông tin chung trước.

| Việc | Cách làm |
|---|---|
| Thêm | **Tải mô hình lên** (chọn hoặc kéo thả tệp `.glb`, có thanh tiến độ) hoặc **Dùng tệp đã lưu** (dán đường dẫn tệp đã nằm trong kho tệp); ghi công bắt buộc; ô "Hiện cho khách và học sinh ngay" (khóa nếu di sản đã có mô hình đang hiển thị) |
| Kiểm ngay khi chọn tệp | Đuôi `.glb`, tối đa 15 MB, **12 byte đầu của tệp** (dấu `glTF`, phiên bản 2, độ dài khớp dung lượng); tệp đổi đuôi hoặc `.gltf` nhiều tệp bị từ chối trước khi tải lên. Máy chủ vẫn kiểm lại theo nội dung và tự đo dung lượng (giao diện không gửi dung lượng) |
| Ghi công | Tác giả, giấy phép, đường dẫn nguồn; dòng "tác giả · giấy phép · nguồn" hiện trước khi lưu và do máy chủ ghép khi lưu. Giấy phép gợi ý: CC BY 4.0, CC BY-SA 4.0, CC0 1.0, Phạm vi công cộng, Mô hình nhóm tự dựng. CC BY-NC, CC BY-ND bị chặn; chỉ mô hình nhóm tự dựng được bỏ trống nguồn (khi đó phần nguồn là "Nhóm thực hiện") |
| Dán đường dẫn | Chỉ nhận dạng `/files/models/{mã}.glb` (có thể kèm địa chỉ máy chủ) hoặc địa chỉ Cloudinary loại raw; trang ngoài kho bị chặn ở giao diện, máy chủ còn kiểm tệp có thật và đúng kho |
| Xem thử | Nút **Xem thử** mở trình xem dùng chung ngay trong dòng của mô hình (xoay, phóng to, đặt lại góc nhìn); tải lỗi thì báo và nhắc khách sẽ thấy bộ ảnh |
| Hiện, ẩn | Mỗi di sản một mô hình đang hiển thị; nút **Hiện** của mô hình khác bị khóa khi đã có mô hình hiển thị (hai quản trị bấm cùng lúc thì người đến sau nhận 422 và câu của máy chủ hiện ở thông báo) |
| Thay tệp | Hộp thoại riêng, tải `.glb` mới; thông tin và ghi công giữ nguyên, tệp cũ vẫn nằm trong kho |
| Sửa | Thông tin và ghi công; đường dẫn tệp khác (trong kho) là tùy chọn, bỏ trống thì giữ tệp |
| Gỡ | Hộp xác nhận chung: xóa mềm, tệp trong kho giữ lại |
| Khách có thấy không | Nhãn **Khách đang thấy** khi mô hình hiển thị và di sản đã xuất bản; di sản chưa xuất bản hoặc đang ẩn thì dòng giải thích "Khách chưa thấy mô hình này…", mô hình giữ nguyên trạng thái |

Quản lý di sản: cột **Mô hình 3D** ("Có 3D" khi có mô hình đang hiển thị) và bộ lọc **Mô hình 3D** (tất cả, có, chưa có), lên URL là `?mo-hinh-3d=co` hoặc `?mo-hinh-3d=chua-co` và gửi `hasModel=true|false`.
Nhật ký thao tác có thêm hành động "Thêm, thay, gỡ, ẩn hoặc hiện mô hình 3D của di sản" (đối tượng "Mô hình 3D của di sản"); backend không ghi đường dẫn tệp vào nhật ký.

## 3. Web học tập: Xem 3D

- Chi tiết di sản: nút **Xem 3D** (năm ngôn ngữ: Xem 3D · View in 3D · 3D로 보기 · 查看 3D · 3Dで見る) cùng hàng với Tóm tắt và Nghe, **chỉ khi** `hasModel` bật (di sản có mô hình đang hiển thị). Di sản không có mô hình thì không có nút, chỉ có thư viện ảnh.
- Bấm nút mới gọi `GET /public/heritages/{slug}/model` (không gửi token), hộp thoại toàn màn hình hiện tên mô hình (không đặt tên thì tên di sản), trình xem, **ghi công** ("Ghi công: tác giả · giấy phép · nguồn", không dịch ở mọi ngôn ngữ) kèm liên kết "Xem giấy phép" và "Xem nguồn". Esc hoặc nút Đóng thoát.
- **Mạng di động**: mô hình từ 5 MB trở lên mà trình duyệt báo mạng di động, tiết kiệm dữ liệu hoặc mạng 2G, 3G thì hỏi trước ("Mô hình này khá nặng", kèm dung lượng đo bởi máy chủ, nút "Vẫn tải mô hình"); trình duyệt không báo tình trạng mạng thì tải luôn.
- **Quay về bộ ảnh** kèm câu "Không tải được mô hình 3D. Bạn có thể xem bộ ảnh của di sản." (năm ngôn ngữ) và tối đa sáu ảnh có ghi công, khi: máy chủ trả 404 `MODEL_UNAVAILABLE` (mô hình vừa bị ẩn, di sản vừa bị ẩn), tệp tải lỗi, thiết bị không hỗ trợ WebGL. Lỗi mạng hoặc lỗi máy chủ khác 404 thì thêm nút "Thử lại".
- **Trang xem trước bản nháp**: có nút Xem 3D (vẫn không có Tóm tắt và Nghe), đọc `GET /preview/heritages/{mã}/model` bằng token quản trị đã chuyển sang tab; mô hình của bản nháp không lộ ra API công khai.
- Học sinh đã đăng nhập dùng đúng hộp thoại này bằng tiếng Việt; không có quảng cáo ở bất kỳ bước nào.
- Chưa làm: ghi lượt xem 3D vào lịch sử của khách (thuộc luồng Khách tham quan, cần bảng thiết bị khách ở backend); app mobile dùng lại trình xem khi làm app.

## 4. Kiểm thử

- Test đơn vị: `model3d.test.ts` (kiểm tệp, đầu tệp glTF, đường dẫn trong kho, giấy phép, ghi công, biểu mẫu), `model3d/ModelViewer.test.tsx` (thuộc tính, tiến trình, tải xong, đặt lại góc nhìn, quay về phương án thay thế), `HeritageModelTab.test.tsx` (tab, biểu mẫu, hiện, ẩn, thay tệp, sửa, gỡ, cột và bộ lọc), `HeritageModel3D.test.tsx` (nút, hộp thoại, bộ ảnh, mạng di động, năm ngôn ngữ, xem trước), `modelData.test.ts`.
- Trình duyệt thật với API thật: [`apps/web-hoc-tap/scripts/smoke-mo-hinh-3d.mjs`](../apps/web-hoc-tap/scripts/smoke-mo-hinh-3d.mjs) (`npm run smoke:mo-hinh-3d -w @dsvhvn/web-hoc-tap`), trình xem chạy WebGL thật bằng SwiftShader; kết quả ở [kiem-thu-trinh-duyet.md](kiem-thu-trinh-duyet.md).

## 5. Thẩm định sự kiện và hồ sơ dựng mô hình 3D (web quản trị)

Chỉ quản trị hệ thống; quản trị ghi hộ chuyên gia thẩm định (không có vai trò mới). Quy tắc chốt ở backend (`docs/mo-hinh-3d.md` mục 8 của backend); giao diện kiểm trước theo cùng quy tắc và luôn hiện câu từ chối của máy chủ.

**Tab Dòng thời gian của Biên tập di sản.** Mỗi sự kiện có nhãn thẩm định mới nhất ("Đã xác nhận", "Không xác nhận", "Cần thêm nguồn", "Chưa thẩm định") đọc từ
`GET /admin/heritages/{id}/event-verifications`, biểu tượng hộp kèm số hồ sơ dựng 3D đang dùng sự kiện, và nút **Thẩm định**. Hộp thẩm định (`components/reconstruction/VerificationDialog.tsx`):
người thẩm định, kết quả, ngày (bỏ trống là hôm nay, không quá hôm nay), nguồn đối chiếu chọn trong nguồn tham chiếu của chính di sản (ít nhất một khi xác nhận, tối đa 20), ghi chú (bắt buộc khi không xác nhận
hoặc cần thêm nguồn); bên dưới là lịch sử thẩm định chỉ đọc, mới nhất trước. Xóa sự kiện hoặc giai đoạn chứa sự kiện đang là căn cứ của hồ sơ: máy chủ trả 422, câu hiện ở thông báo.
Sự kiện có kết quả mới nhất "Không xác nhận" bị máy chủ ẩn khỏi mọi chỗ công khai: dòng của sự kiện ghi "Đang ẩn với khách", đầu tab báo số sự kiện đang ẩn.
Trang công khai (web và app) hiện nhãn "Đã thẩm định" kèm nguồn đối chiếu ở sự kiện đã xác nhận, xem [kham-pha-di-san.md](kham-pha-di-san.md).

**Dựng mô hình 3D** (`/quan-tri/dung-mo-hinh-3d`, nhóm "Di sản" của thanh bên). Bảng hồ sơ: tên và thời điểm dựng, di sản, cách dựng, giai đoạn, tiến độ "đã xong/tổng bước", căn cứ "n sự kiện · m tư liệu",
dấu **Cần xem lại n sự kiện** khi `attentionCount` > 0, người duyệt và lúc duyệt gần nhất. Lọc di sản (ô tìm + ô chọn), giai đoạn, từ khóa. **Lập hồ sơ**: di sản, tên, thời điểm dựng, cách dựng (chụp ảnh quanh công trình, dựng tay từ bản đồ và bản vẽ,
dựng từ khuôn mẫu kiến trúc), ghi chú; khuôn mẫu chọn sau ở giai đoạn dựng; lập xong chuyển sang chi tiết.

**Chi tiết hồ sơ** (`/quan-tri/dung-mo-hinh-3d/:hoSo`), ba khối theo sơ đồ quy trình, khối của giai đoạn hiện tại viền màu chính:

| Giai đoạn | Nội dung |
|---|---|
| 1. Thu thập và thẩm định | Sự kiện căn cứ kèm nhãn thẩm định, dấu "Cần xem lại", nút **Thẩm định** (cùng hộp như tab Dòng thời gian), gỡ (khi đang thu thập hoặc dựng); **Gắn sự kiện** (chỉ khi đang thu thập) chọn trong các sự kiện chưa gắn của di sản. Tư liệu: loại (bản đồ, bản vẽ, ảnh, văn bản), tên, nguồn, giấy phép, mở tệp, xem nguồn; **Thêm tư liệu** bằng đường dẫn (bắt buộc, http/https) hoặc tải tệp lên (ảnh 5 MB, PDF 10 MB, kiểm trước khi gửi, có tiến độ). **Bắt đầu dựng** chỉ bấm được khi `readiness.startModeling` rỗng; không thì liệt kê điều kiện còn thiếu |
| 2. Dựng mô hình | Bước dựng: đổi trạng thái (Chưa làm, Đang làm, Đã xong) ngay trong dòng khi đang dựng; sửa tên, ghi chú ("phỏng dựng"), ảnh kết quả; thêm, xóa bước. Kết quả: ảnh và dựng tay chọn một mô hình 3D **bản nháp** của di sản (bỏ mô hình đang hiển thị và mô hình của hồ sơ khác) rồi **Gắn làm kết quả**, gỡ kết quả, liên kết sang tab Mô hình 3D để tải mô hình lên; hồ sơ khuôn mẫu chỉ chọn được mô hình Three.js bản nháp, hai cách kia chỉ chọn tệp `.glb`. Hồ sơ khuôn mẫu có thêm **Dựng từ khuôn mẫu** / **Sửa mô hình khuôn mẫu**: cùng trình soạn và xem trước với tab Mô hình 3D, **Lưu làm kết quả** gửi `PUT /admin/reconstructions/{id}/template` (cấu hình, tên, ghi công) để máy chủ tạo hoặc sửa mô hình bản nháp; **Xem thử mô hình** nạp trình xem khi bấm. **Gửi duyệt** theo `readiness.submitForReview` |
| 3. Duyệt, xuất bản và dùng lại | Khi chờ duyệt: **Xuất bản** (theo `readiness.publish`; máy chủ có thể từ chối, vd di sản đã có mô hình đang hiển thị), **Trả lại giai đoạn dựng** (bắt buộc lý do). Người lập hồ sơ không được tự duyệt: `canReview` false thì cả hai nút tắt kèm lý do; máy chủ từ chối thì hiện câu của máy chủ. Hiện người duyệt và lúc xuất bản hoặc trả lại gần nhất (`reviewerName`, `reviewedAt`). Đã xuất bản: thời điểm xuất bản; liên kết tab Mô hình 3D của di sản |

Đầu trang: giai đoạn, dấu cần xem lại, di sản, cách dựng, thời điểm dựng, người lập; **Sửa thông tin** (trừ khi đã hủy), **Hủy hồ sơ** (lý do tùy chọn; không mở lại được), **Xóa hồ sơ** (khi chưa xuất bản).
Lý do trả lại hoặc hủy gần nhất (`statusNote`) hiện thành dòng thông báo. Mỗi thao tác nhận lại chi tiết hồ sơ mới nhất từ máy chủ.

**Tab Mô hình 3D**: mô hình có `dossier` (hồ sơ chưa hủy, kể cả chưa xuất bản) ghi "Dựng từ hồ sơ <tên hồ sơ>" kèm liên kết sang chi tiết hồ sơ. Bấm **Hiện** với mô hình của hồ sơ chưa xuất bản thì máy chủ từ chối (422), câu hiện ở thông báo.
Hồ sơ **đang chờ duyệt**: khóa Sửa, Thay tệp, Gỡ, Hiện và ghi lý do trong dòng. Hồ sơ **đã xuất bản**: nội dung 3D giữ đúng bản đã duyệt; **Sửa** mở biểu mẫu chỉ có thông tin, ghi công và ảnh xem trước
(cả `.glb` và Three.js), **Thay tệp** bị khóa, vẫn ẩn và hiện lại được; muốn đổi mô hình thì lập hồ sơ mới.

Tệp: dùng chung `api/reconstructions.ts` (kiểu), `reconstructions.ts` (nhãn, kiểm biểu mẫu thẩm định và tư liệu); web quản trị `lib/api/reconstructionEndpoints.ts`,
`components/reconstruction/*`, `pages/admin/ReconstructionsPage.tsx`, `ReconstructionDetailPage.tsx`. Test: `reconstructions.test.ts`, `components/reconstruction/EventVerification.test.tsx`,
`ReconstructionsPage.test.tsx`, `ReconstructionDetailPage.test.tsx`, hai ca mới trong `HeritageModelTab.test.tsx`.

Chưa làm: trang công khai, web học tập và app chưa ghi "dựng từ hồ sơ"; chữ trên nút của trình xem Three.js ("Toàn cảnh", "Tự xoay"...) chỉ có tiếng Việt; chưa đổi thứ tự bước.
