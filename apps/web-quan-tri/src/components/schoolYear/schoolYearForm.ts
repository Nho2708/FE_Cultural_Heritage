import {
  MESSAGES,
  collectErrors,
  currentSchoolYear,
  defaultSchoolYearDates,
  formatPlanDate,
  isSchoolYear,
  nextSchoolYearName,
  parseVietnameseDate,
  validateSchoolYear,
  validateSchoolYearDates,
} from '@dsvhvn/dung-chung';
import type { SchoolYear, SchoolYearInput } from '@dsvhvn/dung-chung/api';

// Biểu mẫu năm học của quản trị trường: giá trị đang gõ (ngày theo dạng ngày/tháng/năm), kiểm tra phía giao diện cùng luật với máy chủ
// và thân gửi lên (ngày `yyyy-MM-dd`, ô bỏ trống gửi null: thêm thì máy chủ lấy 05/09 và 31/05, sửa thì giữ ngày cũ).

export type SchoolYearField = 'name' | 'startDate' | 'endDate';
export const SCHOOL_YEAR_FIELDS: readonly SchoolYearField[] = ['name', 'startDate', 'endDate'];

export type SchoolYearValues = Record<SchoolYearField, string>;

const DATE_RULE = 'nhập theo dạng ngày/tháng/năm, ví dụ 05/09/2026';

/** Tên gợi ý khi thêm: năm học hiện hành, đã có thì năm học kế tiếp chưa có. */
export function suggestSchoolYearName(years: readonly SchoolYear[] | undefined, now: Date = new Date()): string {
  const taken = new Set((years ?? []).map((y) => y.name));
  let name = currentSchoolYear(now);
  while (taken.has(name)) name = nextSchoolYearName(name) ?? name;
  return name;
}

export function schoolYearValuesOf(year: SchoolYear): SchoolYearValues {
  return { name: year.name, startDate: formatPlanDate(year.startDate), endDate: formatPlanDate(year.endDate) };
}

/** Câu gợi ý dưới ô ngày: ngày sẽ dùng khi bỏ trống. */
export function dateHint(values: SchoolYearValues, field: 'startDate' | 'endDate', year?: SchoolYear): string {
  if (year) return 'Bỏ trống thì giữ ngày cũ.';
  const defaults = defaultSchoolYearDates(values.name);
  return defaults ? `Bỏ trống thì lấy ngày ${formatPlanDate(defaults[field])}.` : 'Bỏ trống thì lấy ngày mặc định 05/09 và 31/05 năm sau.';
}

function parseDate(text: string, label: string): { value: string | null; error: string | null } {
  if (text.trim() === '') return { value: null, error: null };
  const value = parseVietnameseDate(text);
  return value ? { value, error: null } : { value: null, error: MESSAGES.invalid(label, DATE_RULE) };
}

/** Kiểm biểu mẫu; `year` là năm học đang sửa (ô ngày bỏ trống thì giữ ngày cũ của năm học đó). */
export function validateSchoolYearForm(values: SchoolYearValues, year?: SchoolYear): Partial<Record<SchoolYearField, string>> {
  const start = parseDate(values.startDate, 'Ngày bắt đầu');
  const end = parseDate(values.endDate, 'Ngày kết thúc');
  const errors = collectErrors<SchoolYearField>({ name: validateSchoolYear(values.name), startDate: start.error, endDate: end.error });
  if (Object.keys(errors).length > 0 || !isSchoolYear(values.name)) return errors;
  const defaults = defaultSchoolYearDates(values.name);
  const startDate = start.value ?? year?.startDate ?? defaults?.startDate ?? '';
  const endDate = end.value ?? year?.endDate ?? defaults?.endDate ?? '';
  return validateSchoolYearDates(values.name, startDate, endDate);
}

export function schoolYearBody(values: SchoolYearValues): SchoolYearInput {
  return {
    name: values.name.trim(),
    startDate: parseVietnameseDate(values.startDate),
    endDate: parseVietnameseDate(values.endDate),
  };
}
