import type { ContentStatus } from './heritage';
import type { SchoolYearStatus } from './schoolYears';

// Giao bài học cho lớp và kế hoạch dạy học (khu giáo viên). Bài học soạn một lần cho một môn của một khối; giáo viên giao bài đã xuất bản
// cho một hoặc nhiều lớp cùng khối mình dạy trong năm học đang mở, mỗi lớp một mã bài học riêng. Bài đã giao nằm trong kế hoạch dạy học
// của môn của khối trong năm học đó (giáo viên cùng dạy môn dùng chung kế hoạch), xếp theo thứ tự và có thể bắt học xong bài liền trước.

/**
 * Một lớp đã được giao bài: mã bài học riêng của lớp, giờ mở (null = mở ngay), hạn học xong (chỉ để nhắc), người giao, lần gửi thông báo
 * gần nhất, sĩ số đang hoạt động và số em đã mở bài. `canManage` bật khi người xem đang dạy lớp đó (sửa giờ, rút bài, gửi thông báo được).
 */
export interface AssignedLesson {
  id: number;
  plannedLessonId: number;
  teachingPlanId: number;
  lessonId: number;
  classId: number;
  className: string | null;
  grade: number;
  schoolYearId: number;
  schoolYearName: string | null;
  /** Bài nháp chuyển từ dữ liệu cũ có thể chưa có mã (sinh khi xuất bản). */
  accessCode: string | null;
  accessPath: string | null;
  openAt: string | null;
  dueAt: string | null;
  assignedBy: number;
  assignedByName: string | null;
  assignedAt: string;
  notifiedAt: string | null;
  studentCount: number;
  openedCount: number;
  canManage: boolean;
}

/** Một lớp đã được giao bài, bản gọn ở danh sách bài học và bài kiểm tra. */
export interface LessonAssignmentBrief {
  /** Mã lần giao. */
  id: number;
  classId: number;
  className: string | null;
  accessCode: string | null;
}

/** Giao bài: 1-60 lớp; giờ gửi dạng ISO có múi giờ. Hạn phải sau giờ mở. */
export interface AssignLessonBody {
  classIds: number[];
  openAt?: string | null;
  dueAt?: string | null;
}

/** `assigned`: các lớp vừa giao (mỗi lớp một mã); `assignments`: mọi lớp đang được giao bài này. */
export interface AssignLessonResult {
  assigned: AssignedLesson[];
  assignments: AssignedLesson[];
  message: string;
}

export interface AssignedLessonList {
  items: AssignedLesson[];
}

/** Sửa giờ mở và hạn của bài đã giao cho một lớp; để trống (null) là bỏ giờ. */
export interface UpdateAssignedLessonBody {
  openAt: string | null;
  dueAt: string | null;
}

/** Một kế hoạch trong danh sách: năm học, môn của khối, số bài, số lớp đang được giao bài của kế hoạch. */
export interface TeachingPlanRow {
  id: number;
  schoolYearId: number;
  schoolYearName: string | null;
  schoolYearStatus: SchoolYearStatus;
  gradeSubjectId: number;
  grade: number;
  subjectName: string | null;
  lessonCount: number;
  classCount: number;
  updatedAt: string | null;
}

export interface TeachingPlanList {
  items: TeachingPlanRow[];
}

/** Lớp cùng khối, cùng năm học mà người xem đang dạy (chọn được khi giao bài từ kế hoạch). */
export interface PlanClass {
  id: number;
  name: string | null;
  activeStudents: number;
}

/** Một bài trong kế hoạch theo thứ tự. `id` là mã bài trong kế hoạch (dùng khi đổi thứ tự, bật/tắt bài trước, bỏ khỏi kế hoạch). */
export interface PlannedLesson {
  id: number;
  lessonId: number;
  title: string | null;
  status: ContentStatus | null;
  teacherId: number;
  teacherName: string | null;
  /** Người xem là người soạn bài. */
  isMine: boolean;
  sortOrder: number;
  /** "Phải học xong bài trước": học sinh phải học xong bài liền trước mới mở được bài này. */
  requiresPrevious: boolean;
  assignments: AssignedLesson[];
}

/**
 * Kế hoạch dạy học của một môn của khối trong một năm học. `id` null khi chưa có (chưa giao bài nào của môn đó trong năm học).
 * `canEdit` bật khi người xem dạy một lớp cùng khối trong năm học hoặc có bài trong kế hoạch.
 */
export interface TeachingPlan {
  id: number | null;
  schoolYearId: number;
  schoolYearName: string | null;
  schoolYearStatus: SchoolYearStatus;
  gradeSubjectId: number;
  grade: number;
  subjectName: string | null;
  canEdit: boolean;
  lessons: PlannedLesson[];
  myClasses: PlanClass[];
}
