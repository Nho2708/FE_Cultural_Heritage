import type {
  CreateReconstructionInput,
  EventVerification,
  EventVerificationState,
  MaterialInput,
  Paged,
  ReconstructionDetail,
  ReconstructionListQuery,
  ReconstructionRow,
  ReconstructionTemplate,
  StepInput,
  UpdateReconstructionInput,
  VerificationInput,
} from '@dsvhvn/dung-chung/api';
import { apiRequest } from './client';
import type { UploadOptions } from './endpoints';

// Endpoint thẩm định sự kiện và hồ sơ dựng mô hình 3D (chỉ quản trị hệ thống). Mọi endpoint ghi của hồ sơ trả chi tiết hồ sơ mới nhất; lỗi chuyển
// giai đoạn là 422 kèm câu "Không thể … <lý do>" của máy chủ.

export const adminVerificationsApi = {
  /** Sự kiện của di sản kèm lần thẩm định mới nhất, theo thứ tự dòng thời gian. */
  forHeritage: (heritageId: number) => apiRequest<EventVerificationState[]>(`/admin/heritages/${heritageId}/event-verifications`),

  /** Lịch sử thẩm định của một sự kiện, mới nhất trước. */
  history: (eventId: number) => apiRequest<EventVerification[]>(`/admin/events/${eventId}/verifications`),

  create: (eventId: number, body: VerificationInput) =>
    apiRequest<EventVerification>(`/admin/events/${eventId}/verifications`, { method: 'POST', body }),
};

const base = '/admin/reconstructions';
const one = (id: number) => `${base}/${id}`;

export const adminReconstructionsApi = {
  templates: () => apiRequest<ReconstructionTemplate[]>(`${base}/templates`),

  list: (query: ReconstructionListQuery) =>
    apiRequest<Paged<ReconstructionRow>>(base, {
      query: {
        heritageId: query.heritageId === '' ? undefined : query.heritageId,
        status: query.status || undefined,
        keyword: query.keyword || undefined,
        page: query.page,
        pageSize: query.pageSize,
      },
    }),

  create: (body: CreateReconstructionInput) => apiRequest<ReconstructionDetail>(base, { method: 'POST', body }),

  get: (id: number) => apiRequest<ReconstructionDetail>(one(id)),

  update: (id: number, body: UpdateReconstructionInput) => apiRequest<ReconstructionDetail>(one(id), { method: 'PUT', body }),

  /** Xóa mềm; 422 khi hồ sơ đã xuất bản. */
  remove: (id: number) => apiRequest<null>(one(id), { method: 'DELETE' }),

  linkEvents: (id: number, eventIds: readonly number[]) =>
    apiRequest<ReconstructionDetail>(`${one(id)}/events`, { method: 'POST', body: { eventIds } }),

  unlinkEvent: (id: number, eventId: number) => apiRequest<ReconstructionDetail>(`${one(id)}/events/${eventId}`, { method: 'DELETE' }),

  addMaterial: (id: number, body: MaterialInput) => apiRequest<ReconstructionDetail>(`${one(id)}/materials`, { method: 'POST', body }),

  /** Tải ảnh (5 MB) hoặc PDF (10 MB) lên: `file`, `materialType`, `title` cùng các trường tùy chọn của tư liệu. */
  uploadMaterial: (id: number, body: FormData, options: UploadOptions = {}) =>
    apiRequest<ReconstructionDetail>(`${one(id)}/materials/upload`, {
      method: 'POST',
      body,
      onUploadProgress: options.onProgress,
      signal: options.signal,
    }),

  removeMaterial: (id: number, materialId: number) =>
    apiRequest<ReconstructionDetail>(`${one(id)}/materials/${materialId}`, { method: 'DELETE' }),

  addStep: (id: number, body: { name: string; note?: string | null }) =>
    apiRequest<ReconstructionDetail>(`${one(id)}/steps`, { method: 'POST', body }),

  updateStep: (id: number, stepId: number, body: StepInput) =>
    apiRequest<ReconstructionDetail>(`${one(id)}/steps/${stepId}`, { method: 'PUT', body }),

  removeStep: (id: number, stepId: number) => apiRequest<ReconstructionDetail>(`${one(id)}/steps/${stepId}`, { method: 'DELETE' }),

  /** Gắn mô hình 3D bản nháp của cùng di sản làm kết quả; null là gỡ. */
  attachModel: (id: number, heritageModelId: number | null) =>
    apiRequest<ReconstructionDetail>(`${one(id)}/model`, { method: 'PUT', body: { heritageModelId } }),

  setTemplate: (id: number, templateKey: string, templateParams: string | null) =>
    apiRequest<ReconstructionDetail>(`${one(id)}/template`, { method: 'PUT', body: { templateKey, templateParams } }),

  startModeling: (id: number) => apiRequest<ReconstructionDetail>(`${one(id)}/start-modeling`, { method: 'POST' }),

  submit: (id: number) => apiRequest<ReconstructionDetail>(`${one(id)}/submit`, { method: 'POST' }),

  publish: (id: number) => apiRequest<ReconstructionDetail>(`${one(id)}/publish`, { method: 'POST' }),

  /** Trả lại giai đoạn dựng; bắt buộc lý do. */
  returnToModeling: (id: number, note: string) =>
    apiRequest<ReconstructionDetail>(`${one(id)}/return`, { method: 'POST', body: { note } }),

  cancel: (id: number, note: string | null) => apiRequest<ReconstructionDetail>(`${one(id)}/cancel`, { method: 'POST', body: { note } }),
};
