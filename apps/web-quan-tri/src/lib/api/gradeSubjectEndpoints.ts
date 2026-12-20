import type {
  AdminSubject,
  AdminSubjectList,
  GradeCatalog,
  GradeSubjectInput,
  GradeSubjectLink,
  SubjectInput,
} from '@dsvhvn/dung-chung/api';
import { apiRequest } from './client';

// Endpoint của danh mục khối và môn học. Mọi nhân viên đã đăng nhập đọc danh mục (khối kèm môn của khối); quản trị hệ thống thêm,
// sửa, ngừng dùng, dùng lại môn học và gắn, bỏ, gắn lại môn cho khối. Lỗi trả câu tiếng Việt của máy chủ (400 theo trường, 404, 409).

export const gradesApi = {
  /**
   * Đủ 12 khối theo thứ tự, mỗi khối kèm môn của khối. `includeInactive` chỉ có tác dụng với quản trị hệ thống (thấy cả liên kết và
   * môn đang ngừng); vai trò khác chỉ thấy môn đang dùng.
   */
  catalog: (includeInactive = false) =>
    apiRequest<GradeCatalog>('/grades', { query: { includeInactive: includeInactive ? true : undefined } }),
};

export const adminSubjectsApi = {
  list: () => apiRequest<AdminSubjectList>('/admin/subjects'),

  /** 201; 400 theo trường; 409 ở `name` khi trùng tên (không phân biệt hoa thường và dấu). */
  create: (body: SubjectInput) => apiRequest<AdminSubject>('/admin/subjects', { method: 'POST', body }),

  update: (id: number, body: SubjectInput) => apiRequest<AdminSubject>(`/admin/subjects/${id}`, { method: 'PUT', body }),

  /** Ngừng dùng: môn và chủ đề của môn ẩn với giáo viên, các liên kết với khối giữ nguyên. */
  deactivate: (id: number) => apiRequest<AdminSubject>(`/admin/subjects/${id}/deactivate`, { method: 'POST' }),

  activate: (id: number) => apiRequest<AdminSubject>(`/admin/subjects/${id}/activate`, { method: 'POST' }),
};

export const adminGradeSubjectsApi = {
  /** Gắn môn cho khối: 201 khi tạo mới, 200 khi gắn lại liên kết đã bỏ; 400 khi môn đang ngừng; 409 khi khối đã có môn. */
  add: (body: GradeSubjectInput) => apiRequest<GradeSubjectLink>('/admin/grade-subjects', { method: 'POST', body }),

  /** Bỏ môn khỏi khối: chủ đề của môn ở khối này ẩn với giáo viên. */
  deactivate: (id: number) => apiRequest<GradeSubjectLink>(`/admin/grade-subjects/${id}/deactivate`, { method: 'POST' }),

  /** Gắn lại; 400 khi môn đang ngừng dùng. */
  activate: (id: number) => apiRequest<GradeSubjectLink>(`/admin/grade-subjects/${id}/activate`, { method: 'POST' }),
};
