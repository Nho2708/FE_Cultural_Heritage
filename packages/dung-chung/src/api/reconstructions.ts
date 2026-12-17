// Thẩm định sự kiện của dòng thời gian và hồ sơ dựng mô hình 3D (chỉ quản trị hệ thống). Người thẩm định là chuyên gia bên ngoài, quản trị
// hệ thống ghi hộ kết quả; lần thẩm định mới nhất là trạng thái của sự kiện. Hồ sơ dựng 3D đi qua ba giai đoạn: thu thập và thẩm định căn cứ,
// dựng mô hình, duyệt và xuất bản. Mọi endpoint ghi của hồ sơ trả chi tiết hồ sơ mới nhất.

import type { ReferenceSourceType } from './heritage';
import type { HeritageModel } from './models';

/** Kết quả thẩm định: đã xác nhận, không xác nhận, cần thêm nguồn. */
export type VerificationResult = 'CONFIRMED' | 'REJECTED' | 'NEEDS_MORE_SOURCES';

/** Lần thẩm định mới nhất của một sự kiện. */
export interface VerificationSummary {
  id: number;
  result: VerificationResult;
  resultLabel: string;
  reviewerName: string;
  verifiedAt: string;
}

/** Sự kiện của di sản kèm trạng thái thẩm định (tab Dòng thời gian). `latest` null là chưa thẩm định. */
export interface EventVerificationState {
  eventId: number;
  eventName: string | null;
  timelineId: number;
  timelineName: string | null;
  startYear: number;
  timeText: string;
  latest: VerificationSummary | null;
  verificationCount: number;
  /** Số hồ sơ dựng 3D (chưa xóa) đang dùng sự kiện làm căn cứ. */
  reconstructionCount: number;
}

export interface VerificationReference {
  id: number;
  title: string | null;
  url: string | null;
  sourceType: ReferenceSourceType | string | null;
}

/** Một lần thẩm định trong lịch sử (mới nhất trước); không sửa, không xóa. */
export interface EventVerification {
  id: number;
  eventId: number;
  reviewerName: string;
  result: VerificationResult;
  resultLabel: string;
  note: string | null;
  verifiedAt: string;
  createdAt: string | null;
  recordedBy: number;
  recorderName: string | null;
  references: VerificationReference[];
}

/** Ghi một lần thẩm định. `verifiedAt` để trống là bây giờ; "Đã xác nhận" cần ít nhất một nguồn, kết quả khác cần ghi chú. */
export interface VerificationInput {
  reviewerName: string;
  result: VerificationResult;
  note: string | null;
  verifiedAt: string | null;
  referenceIds: number[];
}

/** Cách dựng: chụp ảnh quanh công trình, dựng tay từ bản đồ và bản vẽ, dựng từ khuôn mẫu kiến trúc. */
export type ReconstructionMethod = 'FROM_PHOTOS' | 'FROM_DRAWINGS' | 'FROM_TEMPLATE';

/** Giai đoạn của hồ sơ. */
export type ReconstructionStatus = 'COLLECTING' | 'MODELING' | 'REVIEWING' | 'PUBLISHED' | 'CANCELLED';

export type MaterialType = 'MAP' | 'DRAWING' | 'PHOTO' | 'TEXT';

export type StepStatus = 'TODO' | 'DOING' | 'DONE';

export interface ReconstructionListQuery {
  heritageId?: number | '';
  status?: ReconstructionStatus | '';
  keyword?: string;
  page?: number;
  pageSize?: number;
}

export interface ReconstructionRow {
  id: number;
  heritageId: number;
  heritageName: string | null;
  heritageSlug: string | null;
  title: string;
  targetPeriod: string;
  method: ReconstructionMethod;
  methodLabel: string;
  status: ReconstructionStatus;
  statusLabel: string;
  eventCount: number;
  materialCount: number;
  stepCount: number;
  stepsDone: number;
  hasResult: boolean;
  /** Số sự kiện căn cứ không còn "Đã xác nhận" sau khi hồ sơ đã qua giai đoạn thu thập. */
  attentionCount: number;
  createdAt: string | null;
  updatedAt: string | null;
  publishedAt: string | null;
  /** Người quyết định gần nhất (xuất bản hoặc trả lại) và lúc quyết định; chưa có quyết định thì null. */
  reviewedBy?: number | null;
  reviewerName?: string | null;
  reviewedAt?: string | null;
}

export interface ReconstructionEvent {
  eventId: number;
  name: string | null;
  timelineId: number;
  timelineName: string | null;
  startYear: number;
  timeText: string;
  latest: VerificationSummary | null;
  confirmed: boolean;
  /** Không còn được xác nhận khi hồ sơ đã qua giai đoạn thu thập: cần xem lại. */
  needsAttention: boolean;
}

export interface ReconstructionMaterial {
  id: number;
  materialType: MaterialType;
  materialTypeLabel: string;
  title: string;
  fileUrl: string | null;
  previewUrl: string | null;
  isPdf: boolean;
  sourceUrl: string | null;
  sourceName: string | null;
  licenseName: string | null;
  note: string | null;
  createdAt: string | null;
}

export interface ReconstructionStep {
  id: number;
  sortOrder: number;
  name: string;
  status: StepStatus;
  statusLabel: string;
  resultImageUrl: string | null;
  note: string | null;
  completedAt: string | null;
}

/** Lý do còn thiếu để chuyển giai đoạn (rỗng là bấm được). */
export interface ReconstructionReadiness {
  startModeling: string[];
  submitForReview: string[];
  publish: string[];
}

export interface ReconstructionDetail {
  id: number;
  heritageId: number;
  heritageName: string | null;
  heritageSlug: string | null;
  title: string;
  targetPeriod: string;
  method: ReconstructionMethod;
  methodLabel: string;
  status: ReconstructionStatus;
  statusLabel: string;
  note: string | null;
  /** Lý do trả lại hoặc hủy gần nhất. */
  statusNote: string | null;
  /** Mô hình kết quả: THREEJS với cách dựng từ khuôn mẫu, GLB với hai cách còn lại. */
  model: HeritageModel | null;
  createdBy: number;
  creatorName: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  publishedAt: string | null;
  /** Người quyết định gần nhất (xuất bản hoặc trả lại) và lúc quyết định; chưa có quyết định thì null. */
  reviewedBy?: number | null;
  reviewerName?: string | null;
  reviewedAt?: string | null;
  /** Người đang xem có được xuất bản, trả lại hồ sơ này không (người lập hồ sơ không được tự duyệt). Vắng thì để máy chủ quyết định. */
  canReview?: boolean;
  attentionCount: number;
  events: ReconstructionEvent[];
  materials: ReconstructionMaterial[];
  steps: ReconstructionStep[];
  readiness: ReconstructionReadiness;
}

export interface CreateReconstructionInput {
  heritageId: number;
  title: string;
  targetPeriod: string;
  method: ReconstructionMethod;
  note?: string | null;
  eventIds?: number[];
}

/** Mô hình Three.js dựng từ khuôn mẫu làm kết quả của hồ sơ: máy chủ tạo (hoặc sửa) mô hình bản nháp của di sản rồi gắn vào hồ sơ. */
export interface ReconstructionSceneInput {
  sceneConfigJson: string;
  title: string | null;
  author: string;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string | null;
}

export interface UpdateReconstructionInput {
  title: string;
  targetPeriod: string;
  note: string | null;
}

/** Tư liệu bằng đường dẫn nguồn (tệp thì tải lên dạng biểu mẫu cùng các trường này). */
export interface MaterialInput {
  materialType: MaterialType;
  title: string;
  sourceUrl: string;
  sourceName?: string | null;
  licenseName?: string | null;
  note?: string | null;
}

/** Sửa bước (thay cả); `status` bỏ trống là giữ nguyên. */
export interface StepInput {
  name: string;
  status?: StepStatus | null;
  note?: string | null;
  resultImageUrl?: string | null;
}
