// Đưa di sản qua đủ quy trình thẩm định bằng API, dùng cho các script kiểm thử trên CSDL TẠM: một quản trị nộp, quản trị thứ hai xác nhận từng
// sự kiện và duyệt chuyên môn, quản trị thứ ba duyệt bản quyền, rồi cấp phép dạy cả ba cấp. Người thẩm định và đơn vị ghi rõ là dữ liệu thử. Không chạy trên máy chủ thật.
//
// Biến môi trường: REVIEWER_LOGIN (chuyên môn, mặc định admin.thamdinh), COPYRIGHT_LOGIN (bản quyền, mặc định admin.banquyen), dùng chung ADMIN_PASSWORD, API_URL do script gọi truyền vào.

const NAME = 'Người thẩm định thử';
const UNIT = 'Dữ liệu thử, chưa phải thẩm định thật';
let reviewerToken;
let copyrightToken;

async function send(api, method, path, token, body) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`${method} ${path} → ${response.status} ${json?.message ?? ''}`);
  return json?.data;
}

/** Nộp và thẩm định đạt một di sản đang nháp; ném lỗi khi di sản chưa đủ điều kiện nộp. `api` là gốc API, `author` là token người nộp. */
export async function thamDinhDiSan(api, author, heritageId) {
  const root = `/admin/heritages/${heritageId}`;
  await send(api, 'POST', `${root}/review/submit`, author);
  const login = async (emailOrUsername) =>
    (await send(api, 'POST', '/auth/login', null, { emailOrUsername, password: process.env.ADMIN_PASSWORD })).accessToken;
  reviewerToken ??= await login(process.env.REVIEWER_LOGIN ?? 'admin.thamdinh');
  copyrightToken ??= await login(process.env.COPYRIGHT_LOGIN ?? 'admin.banquyen');
  const detail = await send(api, 'GET', root, reviewerToken);
  const referenceIds = detail.references.slice(0, 1).map((r) => r.id);
  for (const event of detail.timelines.flatMap((t) => t.events)) {
    await send(api, 'POST', `/admin/events/${event.id}/verifications`, reviewerToken, { reviewerName: NAME, result: 'CONFIRMED', note: UNIT, referenceIds });
  }
  for (const [kind, token] of [['EXPERT', reviewerToken], ['COPYRIGHT', copyrightToken]]) {
    await send(api, 'POST', `${root}/review/decisions`, token, { kind, decision: 'APPROVED', reviewerUnit: UNIT });
  }
  await send(api, 'PUT', `${root}/teaching-levels`, author, { levels: [1, 2, 3] });
}
