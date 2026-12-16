import type {
  AdminLessonLibraryDetail,
  AdminLessonLibraryQuery,
  AdminLessonLibraryResult,
  AdminLessonLibraryRow,
  DuplicateLessonResult,
  LessonLibraryDetail,
  LessonLibraryFilter,
  LessonLibraryItem,
  Paged,
  UseLibraryLessonBody,
} from '@dsvhvn/dung-chung/api';
import { apiRequest } from './client';

// Endpoint của thư viện bài mẫu. Giáo viên: xem danh sách và xem trước các bài đã được duyệt của mọi trường, dùng một bài cho một môn
// của khối (tạo bài Nháp mới, không tốn lượt AI). Quản trị trường: xem danh sách và xem trước (chỉ đọc) để giới thiệu cho giáo viên của trường.
// Quản trị hệ thống: duyệt, từ chối hoặc gỡ bài.

const libraryQuery = (filter: LessonLibraryFilter) => ({
  level: filter.level === '' ? undefined : filter.level,
  grade: filter.grade === '' ? undefined : filter.grade,
  gradeSubjectId: filter.gradeSubjectId === '' ? undefined : filter.gradeSubjectId,
  heritageId: filter.heritageId === '' ? undefined : filter.heritageId,
  topicId: filter.topicId === '' ? undefined : filter.topicId,
  keyword: filter.keyword || undefined,
  sort: filter.sort || undefined,
  page: filter.page,
  pageSize: filter.pageSize,
});

export const lessonLibraryApi = {
  list: (filter: LessonLibraryFilter) => apiRequest<Paged<LessonLibraryItem>>('/teacher/lesson-library', { query: libraryQuery(filter) }),

  get: (lessonId: number) => apiRequest<LessonLibraryDetail>(`/teacher/lesson-library/${lessonId}`),

  /**
   * Tạo bài Nháp mới của giáo viên từ bài mẫu cho môn của khối `gradeSubjectId` (để trống là môn của khối của bài mẫu); cần gói hiệu lực.
   * `includeQuizzes`: chép kèm các bài kiểm tra của bài mẫu. Bài mới chưa giao lớp nào.
   */
  use: (lessonId: number, body: UseLibraryLessonBody) =>
    apiRequest<DuplicateLessonResult>(`/teacher/lesson-library/${lessonId}/use`, { method: 'POST', body }),
};

/** Thư viện bài mẫu của quản trị trường: cùng danh sách và cùng bản xem trước với giáo viên, không có "Dùng bài mẫu". */
export const schoolLessonLibraryApi = {
  list: (filter: LessonLibraryFilter) => apiRequest<Paged<LessonLibraryItem>>('/org/lesson-library', { query: libraryQuery(filter) }),

  get: (lessonId: number) => apiRequest<LessonLibraryDetail>(`/org/lesson-library/${lessonId}`),
};

export const adminLessonLibraryApi = {
  list: (query: AdminLessonLibraryQuery) =>
    apiRequest<Paged<AdminLessonLibraryRow>>('/admin/lesson-library', {
      query: {
        status: query.status || undefined,
        level: query.level === '' ? undefined : query.level,
        keyword: query.keyword || undefined,
        page: query.page,
        pageSize: query.pageSize,
      },
    }),

  get: (lessonId: number) => apiRequest<AdminLessonLibraryDetail>(`/admin/lesson-library/${lessonId}`),

  approve: (lessonId: number) => apiRequest<AdminLessonLibraryResult>(`/admin/lesson-library/${lessonId}/approve`, { method: 'POST' }),

  /** Từ chối bài chờ duyệt hoặc gỡ bài khỏi thư viện: bắt buộc lý do 1-500 ký tự. */
  reject: (lessonId: number, note: string) =>
    apiRequest<AdminLessonLibraryResult>(`/admin/lesson-library/${lessonId}/reject`, { method: 'POST', body: { note } }),
};
