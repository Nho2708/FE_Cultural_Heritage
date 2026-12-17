import type { ApiClient } from './client';
import type { ModelFormat } from './models';
import type { Paged } from './types';

// Học liệu gắn vào câu hỏi và phần bài học (ảnh, âm thanh, video, mô hình 3D): kiểu dữ liệu và lớp gọi API của khu giáo viên.
// Học sinh nhận học liệu ở dạng gọn `StudentResource` trong câu khi làm bài, câu xem lại và phần bài học (trường `resources`, có thể vắng ở máy chủ cũ).

export type LearningResourceType = 'IMAGE' | 'AUDIO' | 'VIDEO' | 'MODEL_3D';

/** Nguồn của học liệu: ảnh, âm thanh, video trong thư viện di sản; mô hình 3D của di sản; tệp giáo viên tải lên. */
export type LearningResourceSource = 'MEDIA' | 'MODEL' | 'FILE';

/**
 * Học liệu như học sinh thấy. `embed` true khi `url` là trang nhúng (vd video YouTube trong thư viện di sản) thì hiện bằng khung nhúng thay cho trình phát.
 * Đoạn phát `startSecond`/`endSecond` (giây) chỉ có ở âm thanh, video; `cameraOrbit` (cú pháp `camera-orbit` của trình xem 3D) chỉ có ở mô hình 3D.
 */
export interface StudentResource {
  id: number;
  type: LearningResourceType;
  url: string;
  posterUrl: string | null;
  altText: string | null;
  startSecond: number | null;
  endSecond: number | null;
  cameraOrbit: string | null;
  title: string;
  credit: string | null;
  embed: boolean;
  /** Định dạng của mô hình 3D: tệp GLB hoặc dựng bằng Three.js (THREEJS). Vắng hoặc null là GLB (máy chủ cũ, học liệu loại khác). */
  fileFormat?: ModelFormat | null;
  /** Cấu hình JSON của mô hình Three.js; null với GLB. */
  sceneConfigJson?: string | null;
}

/** Học liệu trong thư viện của trường (giáo viên, quản trị hệ thống). `available` false: mô hình 3D nguồn đã bị gỡ hoặc ẩn, học sinh không thấy. */
export interface LearningResource {
  id: number;
  type: LearningResourceType;
  typeName: string;
  source: LearningResourceSource;
  mediaId: number | null;
  heritageModelId: number | null;
  heritageId: number | null;
  heritageName: string | null;
  title: string;
  altText: string | null;
  credit: string | null;
  url: string | null;
  posterUrl: string | null;
  embed: boolean;
  startSecond: number | null;
  endSecond: number | null;
  cameraOrbit: string | null;
  /** Định dạng của mô hình 3D: tệp GLB hoặc dựng bằng Three.js (THREEJS). Vắng hoặc null là GLB (máy chủ cũ, học liệu loại khác). */
  fileFormat?: ModelFormat | null;
  /** Cấu hình JSON của mô hình Three.js; null với GLB. */
  sceneConfigJson?: string | null;
  organizationId: number | null;
  isShared: boolean;
  createdBy: number;
  creatorName: string | null;
  isMine: boolean;
  isDeleted: boolean;
  available: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  questionCount?: number;
  sectionCount?: number;
  inQuiz?: boolean;
  canEdit?: boolean;
}

/** Một ảnh, âm thanh hoặc video trong thư viện của di sản hay của một sự kiện trên dòng thời gian. */
export interface ResourceMediaSource {
  mediaId: number;
  type: LearningResourceType;
  url: string | null;
  previewUrl: string | null;
  caption: string | null;
  credit: string | null;
  eventId: number | null;
  eventName: string | null;
  embed: boolean;
}

/** Mô hình 3D đang xuất bản của di sản. */
export interface ResourceModelSource {
  heritageModelId: number;
  title: string | null;
  fileUrl: string;
  fileSizeBytes: number;
  posterUrl: string | null;
  credit: string;
  /** Định dạng của mô hình 3D: tệp GLB hoặc dựng bằng Three.js (THREEJS). Vắng hoặc null là GLB (máy chủ cũ, học liệu loại khác). */
  fileFormat?: ModelFormat | null;
  /** Cấu hình JSON của mô hình Three.js; null với GLB. */
  sceneConfigJson?: string | null;
}

export interface ResourceSources {
  heritageId: number;
  heritageName: string | null;
  images: ResourceMediaSource[];
  audios: ResourceMediaSource[];
  videos: ResourceMediaSource[];
  model: ResourceModelSource | null;
}

/** Tạo học liệu từ đúng một nguồn của di sản (`mediaId` hoặc `heritageModelId`). */
export interface CreateResourceBody {
  mediaId?: number | null;
  heritageModelId?: number | null;
  title?: string | null;
  altText?: string | null;
  startSecond?: number | null;
  endSecond?: number | null;
  cameraOrbit?: string | null;
}

/** Sửa học liệu (thay cả các trường); `credit` chỉ đổi được với tệp tải lên. */
export interface UpdateResourceBody {
  title: string;
  altText?: string | null;
  startSecond?: number | null;
  endSecond?: number | null;
  cameraOrbit?: string | null;
  credit?: string | null;
}

/** Thông tin kèm tệp tải lên; `type` để trống thì máy chủ nhận ra từ nội dung tệp. */
export interface UploadResourceFields {
  type?: Exclude<LearningResourceType, 'MODEL_3D'> | null;
  title: string;
  altText?: string | null;
  credit?: string | null;
  startSecond?: number | null;
  endSecond?: number | null;
}

export interface ResourceListFilter {
  heritageId?: number | null;
  type?: LearningResourceType | '';
  mine?: boolean;
  keyword?: string;
  page?: number;
  pageSize?: number;
}

export interface DeleteResourceResult {
  id: number;
  questionCount: number;
  sectionCount: number;
  message: string;
}

export const RESOURCE_ENDPOINTS = {
  sources: (heritageId: number) => `/teacher/heritages/${heritageId}/resource-sources`,
  list: '/teacher/resources',
  upload: '/teacher/resources/upload',
  one: (id: number) => `/teacher/resources/${id}`,
} as const;

/** Nội dung multipart của lần tải tệp học liệu lên: `file` cùng các trường thông tin; trường trống không gửi. */
export function resourceUploadForm(file: Blob, fields: UploadResourceFields, fileName?: string): FormData {
  const form = new FormData();
  if (fileName) form.append('file', file, fileName);
  else form.append('file', file);
  if (fields.type) form.append('type', fields.type);
  form.append('title', fields.title.trim());
  if (fields.altText?.trim()) form.append('altText', fields.altText.trim());
  if (fields.credit?.trim()) form.append('credit', fields.credit.trim());
  if (fields.startSecond !== null && fields.startSecond !== undefined) form.append('startSecond', String(fields.startSecond));
  if (fields.endSecond !== null && fields.endSecond !== undefined) form.append('endSecond', String(fields.endSecond));
  return form;
}

export function createResourcesApi(client: ApiClient) {
  const { request } = client;
  return {
    /** Ảnh, âm thanh, video và mô hình 3D của một di sản đã xuất bản để chọn làm học liệu. */
    sources: (heritageId: number, signal?: AbortSignal) => request<ResourceSources>(RESOURCE_ENDPOINTS.sources(heritageId), { signal }),
    list: (filter: ResourceListFilter = {}) =>
      request<Paged<LearningResource>>(RESOURCE_ENDPOINTS.list, {
        query: {
          heritageId: filter.heritageId ?? undefined,
          type: filter.type || undefined,
          mine: filter.mine || undefined,
          keyword: filter.keyword || undefined,
          page: filter.page,
          pageSize: filter.pageSize,
        },
      }),
    get: (id: number) => request<LearningResource>(RESOURCE_ENDPOINTS.one(id)),
    create: (body: CreateResourceBody) => request<LearningResource>(RESOURCE_ENDPOINTS.list, { method: 'POST', body }),
    upload: (form: FormData, onProgress?: (fraction: number) => void) =>
      request<LearningResource>(RESOURCE_ENDPOINTS.upload, { method: 'POST', body: form, onUploadProgress: onProgress }),
    update: (id: number, body: UpdateResourceBody) => request<LearningResource>(RESOURCE_ENDPOINTS.one(id), { method: 'PUT', body }),
    remove: (id: number) => request<DeleteResourceResult>(RESOURCE_ENDPOINTS.one(id), { method: 'DELETE' }),
  };
}

export type ResourcesApi = ReturnType<typeof createResourcesApi>;
