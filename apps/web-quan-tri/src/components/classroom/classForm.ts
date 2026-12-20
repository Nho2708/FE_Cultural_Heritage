import { collectErrors, currentSchoolYear, validateClassName, validateGrade, validateSchoolYearChoice } from '@dsvhvn/dung-chung';
import type { ClassInput, ClassRoom, SchoolLevel, SchoolYear } from '@dsvhvn/dung-chung/api';
import { schoolLevelOfGrade, SCHOOL_LEVEL_LABEL } from '@dsvhvn/dung-chung/theme';

// Biểu mẫu lớp dùng ở hai nơi: khối "Tạo lớp" ngay trên màn hình Lớp học và hộp thoại sửa lớp. Cấp học suy từ khối lớp
// (khối 1-5 cấp 1, khối 6-9 cấp 2, khối 10-12 cấp 3), không có ô chọn cấp. Năm học chọn từ năm học của trường do quản trị trường mở:
// lớp mới chỉ vào năm học đang mở; sửa lớp thì giữ được năm học hiện tại của lớp dù năm học đó đã đóng.

export type ClassField = 'name' | 'grade' | 'schoolYearId';
export const CLASS_FIELDS: readonly ClassField[] = ['name', 'grade', 'schoolYearId'];

/** Giá trị đang nhập (mọi ô là chuỗi; khối lớp, năm học rỗng là chưa chọn). */
export type ClassValues = Record<ClassField, string>;

export const emptyClassValues = (): ClassValues => ({ name: '', grade: '', schoolYearId: '' });

export const classValuesOf = (c: ClassRoom): ClassValues => ({ name: c.name, grade: String(c.grade), schoolYearId: String(c.schoolYearId) });

export function validateClass(values: ClassValues): Partial<Record<ClassField, string>> {
  return collectErrors<ClassField>({
    name: validateClassName(values.name),
    grade: validateGrade(values.grade),
    schoolYearId: validateSchoolYearChoice(values.schoolYearId),
  });
}

export function classBody(values: ClassValues, confirmLevelChange = false): ClassInput {
  return {
    name: values.name.trim(),
    grade: Number(values.grade),
    schoolYearId: Number(values.schoolYearId),
    ...(confirmLevelChange ? { confirmLevelChange: true } : {}),
  };
}

/** Năm học chọn sẵn cho lớp mới: năm học hiện hành nếu đang mở, không thì năm học đang mở mới nhất; rỗng khi trường chưa mở năm học nào. */
export function defaultSchoolYearId(years: readonly SchoolYear[] | undefined, now: Date = new Date()): string {
  const open = (years ?? []).filter((y) => y.status === 'ACTIVE');
  const current = open.find((y) => y.name === currentSchoolYear(now)) ?? open[0];
  return current ? String(current.id) : '';
}

export interface ClassYearOption {
  value: string;
  label: string;
}

/**
 * Lựa chọn của ô Năm học: các năm học đang mở (mới nhất trước); khi sửa lớp thì thêm năm học hiện tại của lớp nếu năm học đó đã đóng,
 * ghi rõ "đã đóng". Danh sách rỗng là trường chưa có năm học đang mở.
 */
export function schoolYearOptions(years: readonly SchoolYear[] | undefined, current?: ClassRoom): ClassYearOption[] {
  const options = (years ?? []).filter((y) => y.status === 'ACTIVE').map((y) => ({ value: String(y.id), label: y.name }));
  if (current && !options.some((o) => o.value === String(current.schoolYearId))) {
    const closed = current.schoolYearStatus === 'CLOSED' ? ' (đã đóng)' : '';
    options.push({ value: String(current.schoolYearId), label: `${current.schoolYear}${closed}` });
  }
  return options;
}

/** Câu nhắc khi trường chưa có năm học đang mở: giáo viên không tạo được lớp. */
export const NO_OPEN_SCHOOL_YEAR =
  'Trường chưa có năm học đang mở nên chưa tạo được lớp. Thầy cô nhờ quản trị trường mở năm học ở màn hình Năm học trước.';

// Chỉ kích hoạt Khối 6 đến 12 (Cấp 2 và Cấp 3), ẩn Khối 1 đến 5 (Cấp 1) theo định hướng tập trung của nhóm
export const GRADES = [6, 7, 8, 9, 10, 11, 12];

export const GRADE_OPTIONS = [
  { value: '', label: 'Chọn khối' },
  ...GRADES.map((grade) => {
    const level = schoolLevelOfGrade(grade) as SchoolLevel;
    return { value: String(grade), label: `Khối ${grade} · ${SCHOOL_LEVEL_LABEL[level]}` };
  }),
];

export const GRADE_FILTER_OPTIONS = [{ value: '', label: 'Tất cả khối' }, ...GRADE_OPTIONS.slice(1)];

/** Nhãn cấp học của một khối ("Cấp 2"). */
export function levelNameOfGrade(grade: number | string): string | null {
  const level = schoolLevelOfGrade(Number(grade));
  return level ? `Cấp ${level}` : null;
}

export const LEVEL_RULE_NOTE = 'Khối quyết định giao diện học của học sinh trong lớp: khối 1–5 dùng giao diện Cấp 1, khối 6–9 Cấp 2, khối 10–12 Cấp 3.';
