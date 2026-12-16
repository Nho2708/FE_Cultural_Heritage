import type {
  ClassPromotionResult,
  PromoteClassBody,
  SchoolClassList,
  SchoolClassStudentList,
  StudentTransferResult,
  TeachingAssignment,
  TeachingAssignmentInput,
} from '@dsvhvn/dung-chung/api';
import { apiRequest } from './client';

// Endpoint của màn hình Lớp và phân công giảng dạy (quản trị trường): lớp của trường theo năm học kèm giáo viên chủ nhiệm, sĩ số và giáo viên dạy
// từng môn của khối; học sinh của một lớp; chuyển lớp, lên lớp; phân công, đổi, bỏ giáo viên dạy môn. Lớp của trường khác trả 404.

export const orgClassesApi = {
  /** Lớp chưa xóa của trường; `schoolYearId` bỏ trống là mọi năm học. */
  list: (schoolYearId?: number) => apiRequest<SchoolClassList>('/org/classes', { query: { schoolYearId } }),

  /** Học sinh của lớp: em đang học và em đã lên lớp (để xem). */
  students: (classId: number) => apiRequest<SchoolClassStudentList>(`/org/classes/${classId}/students`),

  /** Chuyển một em sang lớp khác cùng năm học của trường. */
  transfer: (classId: number, studentId: number, targetClassId: number) =>
    apiRequest<StudentTransferResult>(`/org/classes/${classId}/students/${studentId}/transfer`, { method: 'POST', body: { targetClassId } }),

  /** Lên lớp sang lớp của năm học sau; `studentIds` bỏ trống là cả lớp. */
  promote: (classId: number, body: PromoteClassBody) =>
    apiRequest<ClassPromotionResult>(`/org/classes/${classId}/promote`, { method: 'POST', body }),
};

export const teachingAssignmentsApi = {
  /** 201; 400 môn không thuộc khối hoặc giáo viên ngoài trường; 409 môn của lớp đã có giáo viên; 422 năm học đã đóng. */
  create: (body: TeachingAssignmentInput) => apiRequest<TeachingAssignment>('/org/teaching-assignments', { method: 'POST', body }),

  /** Đổi giáo viên của một phân công. */
  update: (id: number, teacherId: number) =>
    apiRequest<TeachingAssignment>(`/org/teaching-assignments/${id}`, { method: 'PUT', body: { teacherId } }),

  /** Bỏ phân công; bài đã giao và kết quả của lớp giữ nguyên. */
  remove: (id: number) => apiRequest<null>(`/org/teaching-assignments/${id}`, { method: 'DELETE' }),
};
