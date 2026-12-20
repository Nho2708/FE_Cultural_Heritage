import type { StudentPlanLesson } from './api/attempts';
import { formatDateTime } from './format';

// Bài thầy cô đã giao cho lớp em theo thứ tự kế hoạch dạy học (trang học, tiến độ của web học tập và app). Bài bật "phải học xong bài trước"
// mà em chưa xong bài liền trước thì khóa; bài thầy cô hẹn giờ mở thì chưa mở được trước giờ đó. Máy chủ tính cờ, ở đây chỉ trình bày.

/** `done`: em đã học xong. `locked`: cần học xong bài trước. `notOpen`: chưa tới giờ mở. `open`: mở được. */
export type PlanLessonState = 'done' | 'locked' | 'notOpen' | 'open';

/** Bài theo thứ tự kế hoạch (số thứ tự tăng dần, giữ thứ tự máy chủ khi trùng); máy chủ cũ không trả danh sách thì rỗng. */
export function orderedPlanLessons(lessons: readonly StudentPlanLesson[] | null | undefined): StudentPlanLesson[] {
  return [...(lessons ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function planLessonState(lesson: Pick<StudentPlanLesson, 'completed' | 'locked' | 'notOpenYet'>): PlanLessonState {
  if (lesson.locked) return 'locked';
  if (lesson.notOpenYet) return 'notOpen';
  return lesson.completed ? 'done' : 'open';
}

/** Lời nhắc của bài bị khóa, nêu tên bài trước khi máy chủ có. */
export function lockedLessonText(previousLessonTitle: string | null | undefined): string {
  const title = previousLessonTitle?.trim();
  return title ? `Học xong bài "${title}" trước để mở` : 'Học xong bài trước để mở';
}

/** Lời nhắc của bài chưa tới giờ mở. */
export function notOpenYetText(openAt: string | null | undefined): string {
  const at = formatDateTime(openAt);
  return at ? `Bài mở lúc ${at}` : 'Bài chưa mở';
}

/** Một dòng mô tả trạng thái của bài trong kế hoạch: khóa, chưa mở, đã học xong hoặc hạn học xong. */
export function planLessonNote(lesson: StudentPlanLesson): string {
  switch (planLessonState(lesson)) {
    case 'locked':
      return lockedLessonText(lesson.previousLessonTitle);
    case 'notOpen':
      return notOpenYetText(lesson.openAt);
    case 'done':
      return 'Em đã học xong';
    default:
      return lesson.dueAt ? `Hạn học xong ${formatDateTime(lesson.dueAt)}` : 'Bài đang mở';
  }
}
