import type { ClassRoom } from '@dsvhvn/dung-chung/api';

// Vai trò của giáo viên ở một lớp bằng lời, cho đầu trang Chi tiết lớp.

/** Câu ở đầu Chi tiết lớp: "Thầy cô chủ nhiệm lớp · dạy Ngữ văn" hoặc "Thầy cô dạy Lịch sử · chủ nhiệm: Trần Thị Lan". */
export function classRoleText(classRoom: ClassRoom): string {
  const subjects = classRoom.mySubjects.map((s) => s.subjectName).join(', ');
  if (classRoom.isHomeroom) return subjects ? `Thầy cô chủ nhiệm lớp · dạy ${subjects}` : 'Thầy cô chủ nhiệm lớp';
  const teaching = subjects ? `Thầy cô dạy ${subjects}` : 'Thầy cô được phân công dạy lớp';
  return classRoom.homeroomTeacherName ? `${teaching} · chủ nhiệm: ${classRoom.homeroomTeacherName}` : teaching;
}
