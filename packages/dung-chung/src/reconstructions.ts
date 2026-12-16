import type {
  MaterialType,
  ReconstructionMethod,
  ReconstructionStatus,
  StepStatus,
  VerificationResult,
} from './api/reconstructions';
import { formatFileSize, IMAGE_UPLOAD, validateImageFile, type PickedFile } from './files';
import { MESSAGES } from './messages';

// Thẩm định sự kiện và hồ sơ dựng mô hình 3D: nhãn tiếng Việt (cùng câu với máy chủ), kiểm biểu mẫu phía giao diện theo đúng quy tắc của máy chủ
// (máy chủ vẫn kiểm lại và là nơi quyết định), tham số khuôn mẫu dạng cặp khóa - giá trị.

export const VERIFICATION_RESULT_LABEL: Record<VerificationResult, string> = {
  CONFIRMED: 'Đã xác nhận',
  REJECTED: 'Không xác nhận',
  NEEDS_MORE_SOURCES: 'Cần thêm nguồn',
};

/** Nhãn của sự kiện chưa có lần thẩm định nào. */
export const NOT_VERIFIED_LABEL = 'Chưa thẩm định';

export const RECONSTRUCTION_METHOD_LABEL: Record<ReconstructionMethod, string> = {
  FROM_PHOTOS: 'Chụp ảnh quanh công trình',
  FROM_DRAWINGS: 'Dựng tay từ bản đồ, bản vẽ, mô tả',
  FROM_TEMPLATE: 'Dựng từ khuôn mẫu kiến trúc',
};

export const RECONSTRUCTION_STATUS_LABEL: Record<ReconstructionStatus, string> = {
  COLLECTING: 'Thu thập tư liệu',
  MODELING: 'Đang dựng',
  REVIEWING: 'Chờ duyệt',
  PUBLISHED: 'Đã xuất bản',
  CANCELLED: 'Đã hủy',
};

export const MATERIAL_TYPE_LABEL: Record<MaterialType, string> = {
  MAP: 'Bản đồ',
  DRAWING: 'Bản vẽ',
  PHOTO: 'Ảnh',
  TEXT: 'Văn bản',
};

export const STEP_STATUS_LABEL: Record<StepStatus, string> = {
  TODO: 'Chưa làm',
  DOING: 'Đang làm',
  DONE: 'Đã xong',
};

export const RECONSTRUCTION_LIMITS = {
  reviewerName: 255,
  note: 2000,
  title: 255,
  targetPeriod: 255,
  url: 500,
  sourceName: 255,
  licenseName: 100,
  stepName: 255,
  templateParams: 8000,
  maxReferences: 20,
  maxSteps: 30,
} as const;

/** Tệp tư liệu: ảnh theo quy tắc ảnh chung (5 MB), PDF tối đa 10 MB. */
export const MATERIAL_UPLOAD = {
  pdfMaxBytes: 10 * 1024 * 1024,
  accept: `${IMAGE_UPLOAD.accept},.pdf,application/pdf`,
} as const;

const isHttpUrl = (value: string) => /^https?:\/\/\S+$/i.test(value);

export interface VerificationValues {
  reviewerName: string;
  result: VerificationResult | '';
  note: string;
  /** yyyy-MM-dd; trống là hôm nay. */
  verifiedAt: string;
  referenceIds: number[];
}

export type VerificationField = 'reviewerName' | 'result' | 'note' | 'verifiedAt' | 'referenceIds';

/** Ngày hôm nay theo giờ máy, dạng yyyy-MM-dd. */
export function todayInput(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Lỗi theo trường của biểu mẫu thẩm định (cùng câu với máy chủ). */
export function validateVerification(values: VerificationValues, now: Date = new Date()): Partial<Record<VerificationField, string>> {
  const errors: Partial<Record<VerificationField, string>> = {};
  const reviewer = values.reviewerName.trim();
  if (!reviewer) errors.reviewerName = 'Vui lòng nhập người thẩm định.';
  else if (reviewer.length > RECONSTRUCTION_LIMITS.reviewerName) errors.reviewerName = MESSAGES.invalid('Người thẩm định', 'tối đa 255 ký tự');
  if (!values.result) errors.result = MESSAGES.required('kết quả thẩm định');
  if (values.result && values.result !== 'CONFIRMED' && !values.note.trim()) {
    errors.note = 'Vui lòng nhập ghi chú (lý do không xác nhận hoặc nguồn còn thiếu).';
  } else if (values.note.trim().length > RECONSTRUCTION_LIMITS.note) {
    errors.note = MESSAGES.invalid('Ghi chú', 'tối đa 2000 ký tự');
  }
  if (values.verifiedAt && values.verifiedAt > todayInput(now)) {
    errors.verifiedAt = 'Ngày thẩm định không hợp lệ: không được sau thời điểm hiện tại.';
  }
  if (values.result === 'CONFIRMED' && values.referenceIds.length === 0) {
    errors.referenceIds = 'Vui lòng nhập ít nhất một nguồn đối chiếu để xác nhận sự kiện.';
  } else if (values.referenceIds.length > RECONSTRUCTION_LIMITS.maxReferences) {
    errors.referenceIds = 'Nguồn đối chiếu không hợp lệ: tối đa 20 nguồn.';
  }
  return errors;
}

/**
 * Ngày thẩm định gửi lên máy chủ: trống là bây giờ (null); hôm nay là bây giờ để không vượt thời điểm hiện tại; ngày trước đó là trưa ngày đó
 * theo giờ máy (tránh lệch ngày khi đổi sang giờ quốc tế).
 */
export function verifiedAtBody(value: string, now: Date = new Date()): string | null {
  if (!value || value === todayInput(now)) return null;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 12).toISOString();
}

/** Lỗi của tệp tư liệu: ảnh JPG/PNG/WEBP tối đa 5 MB hoặc PDF tối đa 10 MB. */
export function validateMaterialFile(file: PickedFile | null): string | null {
  if (!file) return MESSAGES.required('tệp tư liệu');
  const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  if (!isPdf) return validateImageFile(file);
  if (file.size === 0) return MESSAGES.invalid('Tệp PDF', 'tệp rỗng');
  if (file.size > MATERIAL_UPLOAD.pdfMaxBytes) return MESSAGES.invalid('Tệp PDF', `tối đa 10 MB, tệp này ${formatFileSize(file.size)}`);
  return null;
}

export interface MaterialValues {
  materialType: MaterialType | '';
  title: string;
  sourceUrl: string;
  sourceName: string;
  licenseName: string;
  note: string;
}

export type MaterialField = keyof MaterialValues | 'file';

/** Lỗi của biểu mẫu tư liệu. Thêm bằng đường dẫn thì đường dẫn nguồn bắt buộc; tải tệp lên thì đường dẫn nguồn tùy chọn. */
export function validateMaterial(values: MaterialValues, withFile: boolean): Partial<Record<MaterialField, string>> {
  const errors: Partial<Record<MaterialField, string>> = {};
  if (!values.materialType) errors.materialType = MESSAGES.required('loại tư liệu');
  const title = values.title.trim();
  if (!title) errors.title = MESSAGES.required('tên tư liệu');
  else if (title.length > RECONSTRUCTION_LIMITS.title) errors.title = MESSAGES.invalid('Tên tư liệu', 'tối đa 255 ký tự');
  const url = values.sourceUrl.trim();
  if (!url && !withFile) errors.sourceUrl = MESSAGES.required('đường dẫn nguồn');
  else if (url && (!isHttpUrl(url) || url.length > RECONSTRUCTION_LIMITS.url)) {
    errors.sourceUrl = MESSAGES.invalid('Đường dẫn nguồn', 'phải bắt đầu bằng http:// hoặc https://, tối đa 500 ký tự');
  }
  if (values.sourceName.trim().length > RECONSTRUCTION_LIMITS.sourceName) errors.sourceName = MESSAGES.invalid('Nguồn', 'tối đa 255 ký tự');
  if (values.licenseName.trim().length > RECONSTRUCTION_LIMITS.licenseName) errors.licenseName = MESSAGES.invalid('Giấy phép', 'tối đa 100 ký tự');
  if (values.note.trim().length > RECONSTRUCTION_LIMITS.note) errors.note = MESSAGES.invalid('Ghi chú', 'tối đa 2000 ký tự');
  return errors;
}

/** Một dòng của trình sửa tham số khuôn mẫu. Giá trị viết như JSON (số, true/false, mảng) thì giữ kiểu đó, còn lại là chữ. */
export interface TemplateParamRow {
  key: string;
  value: string;
}

/** Đọc tham số đã lưu thành các dòng khóa - giá trị; chuỗi rỗng hoặc không phải đối tượng JSON thì không có dòng nào. */
export function templateParamRows(json: string | null | undefined): TemplateParamRow[] {
  if (!json) return [];
  try {
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
    return Object.entries(parsed as Record<string, unknown>).map(([key, value]) => ({
      key,
      value: typeof value === 'string' ? value : JSON.stringify(value),
    }));
  } catch {
    return [];
  }
}

function valueOf(text: string): unknown {
  const trimmed = text.trim();
  if (/^(-?\d+(\.\d+)?|true|false|null)$/.test(trimmed) || /^[[{]/.test(trimmed)) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return text;
    }
  }
  return text;
}

/** Ghép các dòng thành đối tượng JSON; trả lỗi khi khóa trống, trùng khóa hoặc quá 8000 ký tự. Không có dòng nào thì `json` là null. */
export function templateParamsJson(rows: readonly TemplateParamRow[]): { json: string | null; error: string | null } {
  const used = rows.filter((r) => r.key.trim() || r.value.trim());
  if (used.length === 0) return { json: null, error: null };
  const result: Record<string, unknown> = {};
  for (const row of used) {
    const key = row.key.trim();
    if (!key) return { json: null, error: 'Tham số khuôn mẫu không hợp lệ: mỗi giá trị cần có tên tham số.' };
    if (key in result) return { json: null, error: `Tham số khuôn mẫu không hợp lệ: tên "${key}" bị lặp.` };
    result[key] = valueOf(row.value);
  }
  const json = JSON.stringify(result);
  if (json.length > RECONSTRUCTION_LIMITS.templateParams) return { json: null, error: 'Tham số khuôn mẫu không hợp lệ: tối đa 8000 ký tự.' };
  return { json, error: null };
}

/** Ba giai đoạn của quy trình dựng 3D theo sơ đồ. */
export type ReconstructionStage = 'collect' | 'model' | 'review';

/** Giai đoạn đang diễn ra của hồ sơ (đã xuất bản và đã hủy nằm ở giai đoạn duyệt). */
export function stageOf(status: ReconstructionStatus): ReconstructionStage {
  if (status === 'COLLECTING') return 'collect';
  if (status === 'MODELING') return 'model';
  return 'review';
}
