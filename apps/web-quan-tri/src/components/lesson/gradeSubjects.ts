import type { ClassRoom, GradeCatalogItem } from '@dsvhvn/dung-chung/api';
import { useQuery } from '@tanstack/react-query';
import { classesApi } from '../../lib/api/classroomEndpoints';
import { gradesApi } from '../../lib/api/gradeSubjectEndpoints';
import { queryKeys } from '../../lib/api/queryKeys';

// "Môn học của khối" cho bài học: giáo viên soạn bài một lần cho một môn của một khối (khối 6-12) rồi giao cho nhiều lớp. Danh mục khối
// kèm môn, lớp của giáo viên và các hàm tra cứu dùng chung cho ô chọn, bộ lọc và kế hoạch dạy học.

/** Web quản trị chỉ phục vụ cấp 2 và cấp 3: khối 6-12. */
export const LESSON_GRADES: readonly number[] = [6, 7, 8, 9, 10, 11, 12];

const GROUP_MINE = 'Khối có lớp thầy cô đang dạy';
const GROUP_OTHER = 'Các khối khác';

/** Một môn của khối đã tra từ danh mục: số khối, cấp, tên môn. */
export interface GradeSubjectInfo {
  id: number;
  grade: number;
  schoolLevel: number;
  subjectName: string;
}

export const gradeSubjectLabel = (grade: number, subjectName: string | null | undefined) => `Khối ${grade} · ${subjectName ?? 'Môn học'}`;

/** Danh mục khối kèm môn của khối (vai trò giáo viên chỉ thấy môn đang dùng). */
export function useGradeCatalog() {
  return useQuery({
    queryKey: queryKeys.gradeCatalog(false),
    queryFn: () => gradesApi.catalog(false).then((r) => r.data.items),
    staleTime: 10 * 60_000,
  });
}

/** Lớp của giáo viên (tối đa 100, dùng chung khóa với các màn hình khác). */
export function useMyClasses(enabled = true) {
  return useQuery({
    queryKey: queryKeys.classList({ page: 1, pageSize: 100 }),
    queryFn: () => classesApi.list({ page: 1, pageSize: 100 }).then((r) => r.data),
    enabled,
  });
}

/** Các khối có lớp thầy cô dạy trong năm học đang mở (lớp của năm học đã đóng không tính). */
export function activeGrades(classes: readonly ClassRoom[] | undefined): Set<number> {
  return new Set((classes ?? []).filter((c) => c.schoolYearStatus !== 'CLOSED').map((c) => c.grade));
}

export function findGradeSubject(catalog: readonly GradeCatalogItem[] | undefined, id: number | null | undefined): GradeSubjectInfo | null {
  if (!id) return null;
  for (const grade of catalog ?? []) {
    const subject = grade.subjects.find((s) => s.id === id);
    if (subject) return { id, grade: grade.id, schoolLevel: grade.schoolLevel, subjectName: subject.subjectName };
  }
  return null;
}

export interface GradeSubjectOption {
  value: string;
  label: string;
  group?: string;
}

/**
 * Môn của khối 6-12 để chọn: khối có lớp thầy cô dạy đứng trước (nhóm riêng), rồi các khối khác; trong mỗi nhóm theo thứ tự khối và môn.
 * `keep` giữ thêm môn của khối hiện tại của bài khi môn đó không còn trong danh mục (đã ngừng).
 */
export function gradeSubjectOptions(
  catalog: readonly GradeCatalogItem[] | undefined,
  myGrades: ReadonlySet<number>,
  keep?: { id: number; grade: number; subjectName: string | null } | null,
): GradeSubjectOption[] {
  const items = (catalog ?? [])
    .filter((g) => LESSON_GRADES.includes(g.id))
    .flatMap((g) =>
      g.subjects
        .filter((s) => s.isActive && s.subjectIsActive)
        .map((s) => ({ value: String(s.id), label: gradeSubjectLabel(g.id, s.subjectName), grade: g.id })),
    );
  if (keep && keep.id > 0 && !items.some((o) => o.value === String(keep.id))) {
    items.push({ value: String(keep.id), label: `${gradeSubjectLabel(keep.grade, keep.subjectName)} (đang ngừng)`, grade: keep.grade });
  }
  const mine = items.filter((o) => myGrades.has(o.grade));
  const others = items.filter((o) => !myGrades.has(o.grade));
  if (mine.length === 0) return others.map(({ value, label }) => ({ value, label }));
  return [
    ...mine.map(({ value, label }) => ({ value, label, group: GROUP_MINE })),
    ...others.map(({ value, label }) => ({ value, label, group: GROUP_OTHER })),
  ];
}

/** Môn chọn sẵn: môn đầu tiên của khối cho trước, không thì môn đầu tiên của khối có lớp thầy cô dạy. */
export function defaultGradeSubject(catalog: readonly GradeCatalogItem[] | undefined, grades: readonly number[]): number | null {
  for (const grade of grades) {
    const subject = catalog?.find((g) => g.id === grade)?.subjects.find((s) => s.isActive && s.subjectIsActive);
    if (subject) return subject.id;
  }
  return null;
}
