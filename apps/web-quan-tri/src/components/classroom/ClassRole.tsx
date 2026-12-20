import type { ClassRoom } from '@dsvhvn/dung-chung/api';
import { Badge } from '@dsvhvn/dung-chung/ui';

// Vai trò của giáo viên ở một lớp: giáo viên chủ nhiệm (sửa, xóa lớp, quản lý học sinh) và/hoặc giáo viên dạy các môn được phân công.

/** Vai trò của thầy cô ở lớp: chủ nhiệm và/hoặc dạy các môn được phân công; không chủ nhiệm thì nêu tên giáo viên chủ nhiệm. */
export function ClassRole({ classRoom }: { classRoom: ClassRoom }) {
  const subjects = classRoom.mySubjects.map((s) => s.subjectName).join(', ');
  return (
    <span className="flex flex-col items-start gap-1">
      {classRoom.isHomeroom ? <Badge tone="success">Chủ nhiệm</Badge> : null}
      {subjects && <span className="type-body-s">Dạy {subjects}</span>}
      {!classRoom.isHomeroom && classRoom.homeroomTeacherName && (
        <span className="type-body-s text-on-surface-variant">Chủ nhiệm: {classRoom.homeroomTeacherName}</span>
      )}
    </span>
  );
}
