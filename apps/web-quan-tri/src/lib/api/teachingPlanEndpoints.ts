import type {
  AssignedLesson,
  AssignedLessonList,
  AssignLessonBody,
  AssignLessonResult,
  NotifyClassResult,
  TeachingPlan,
  TeachingPlanList,
  UpdateAssignedLessonBody,
} from '@dsvhvn/dung-chung/api';
import { apiRequest } from './client';

// Endpoint giao bài cho lớp và kế hoạch dạy học (khu giáo viên). Giao bài đã xuất bản cho các lớp cùng khối mình dạy trong năm học đang mở:
// mỗi lớp một mã bài học. Kế hoạch dạy học của một môn của khối trong một năm học: mọi giáo viên trong trường xem được, sửa được khi dạy
// lớp cùng khối trong năm học hoặc có bài trong kế hoạch (`canEdit`); không sửa được thì máy chủ trả 403 kèm câu tiếng Việt.

export const assignmentsApi = {
  /** 200; 400 ở `classIds` (khác khối, không dạy lớp, năm học đã đóng) hoặc `dueAt`; 404; 422 bài chưa xuất bản hoặc trường hết gói. */
  assign: (lessonId: number, body: AssignLessonBody) =>
    apiRequest<AssignLessonResult>(`/teacher/lessons/${lessonId}/assignments`, { method: 'POST', body }),

  list: (lessonId: number) => apiRequest<AssignedLessonList>(`/teacher/lessons/${lessonId}/assignments`),

  /** Sửa giờ mở và hạn của bài đã giao cho một lớp; để trống là bỏ giờ. */
  update: (assignmentId: number, body: UpdateAssignedLessonBody) =>
    apiRequest<AssignedLesson>(`/teacher/lesson-assignments/${assignmentId}`, { method: 'PUT', body }),

  /** Rút bài khỏi lớp: mã hết hiệu lực. 422 khi học sinh của lớp đã mở bài hoặc làm bài kiểm tra của bài. */
  withdraw: (assignmentId: number) => apiRequest<null>(`/teacher/lesson-assignments/${assignmentId}`, { method: 'DELETE' }),

  /** Gửi thông báo cho lớp của lần giao; lời nhắn để trống thì dùng câu mặc định. */
  notify: (assignmentId: number, message: string | null) =>
    apiRequest<NotifyClassResult>(`/teacher/lesson-assignments/${assignmentId}/notify`, { method: 'POST', body: { message } }),
};

export const teachingPlansApi = {
  /** Kế hoạch giáo viên có liên quan trong một năm học. */
  list: (schoolYearId?: number) => apiRequest<TeachingPlanList>('/teacher/teaching-plans', { query: { schoolYearId } }),

  /** Kế hoạch của một môn của khối trong một năm học; chưa có bài nào thì `id` null và danh sách bài rỗng. */
  find: (schoolYearId: number, gradeSubjectId: number) =>
    apiRequest<TeachingPlan>('/teacher/teaching-plans/find', { query: { schoolYearId, gradeSubjectId } }),

  get: (planId: number) => apiRequest<TeachingPlan>(`/teacher/teaching-plans/${planId}`),

  /** Thứ tự mới: đủ mọi bài trong kế hoạch, mỗi bài một lần. 403 khi không sửa được kế hoạch. */
  reorder: (planId: number, plannedLessonIds: number[]) =>
    apiRequest<TeachingPlan>(`/teacher/teaching-plans/${planId}/order`, { method: 'PUT', body: { plannedLessonIds } }),

  /** Bật/tắt "Phải học xong bài trước". */
  setRequiresPrevious: (plannedLessonId: number, requiresPrevious: boolean) =>
    apiRequest<TeachingPlan>(`/teacher/planned-lessons/${plannedLessonId}`, { method: 'PUT', body: { requiresPrevious } }),

  /** Bỏ bài khỏi kế hoạch; 422 khi bài còn đang giao cho lớp. */
  remove: (plannedLessonId: number) => apiRequest<TeachingPlan>(`/teacher/planned-lessons/${plannedLessonId}`, { method: 'DELETE' }),
};
