import type { LessonAssignmentBrief } from '@dsvhvn/dung-chung/api';

// Lớp của một bài kiểm tra: bài kiểm tra thuộc bài học, bài học giao được cho nhiều lớp. Máy chủ trả `classes` (mọi lớp đã được giao bài học);
// `classId`, `className` chỉ có khi bài học giao đúng một lớp (máy chủ cũ chỉ có hai trường này).

interface WithClasses {
  classes?: LessonAssignmentBrief[];
  classId: number | null;
  className: string | null;
}

export function quizClassesOf(quiz: WithClasses): Array<{ classId: number; className: string | null }> {
  if (quiz.classes) return quiz.classes;
  return quiz.classId ? [{ classId: quiz.classId, className: quiz.className }] : [];
}

/** "7A1, 7A2"; chưa giao lớp nào thì null. */
export function quizClassNames(quiz: WithClasses): string | null {
  const names = quizClassesOf(quiz)
    .map((c) => c.className)
    .filter(Boolean);
  return names.length > 0 ? names.join(', ') : null;
}
