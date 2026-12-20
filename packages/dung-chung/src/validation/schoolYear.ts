import { MESSAGES } from '../messages';
import { isSchoolYear } from './classroom';

// Kiểm tra năm học của trường phía giao diện, cùng luật và cùng câu với SchoolYearRequestValidator và SchoolYearService của backend:
// tên dạng 2026-2027 (hai năm liên tiếp), ngày bắt đầu nằm trong năm đầu, ngày kết thúc nằm trong năm sau và sau ngày bắt đầu.
// Ngày ở dạng `yyyy-MM-dd`. Backend vẫn là nơi quyết định.

/** Ngày mặc định khi bỏ trống: 05/09 năm đầu và 31/05 năm sau. */
export const SCHOOL_YEAR_DEFAULT_START = { month: 9, day: 5 } as const;
export const SCHOOL_YEAR_DEFAULT_END = { month: 5, day: 31 } as const;

const pad = (n: number) => String(n).padStart(2, '0');

/** Năm đầu của tên năm học ("2026-2027" → 2026); null khi tên sai dạng. */
export function firstYearOf(name: string): number | null {
  return isSchoolYear(name) ? Number(name.trim().slice(0, 4)) : null;
}

/** Ngày bắt đầu và kết thúc mặc định của một năm học; null khi tên sai dạng. */
export function defaultSchoolYearDates(name: string): { startDate: string; endDate: string } | null {
  const first = firstYearOf(name);
  if (first === null) return null;
  return {
    startDate: `${first}-${pad(SCHOOL_YEAR_DEFAULT_START.month)}-${pad(SCHOOL_YEAR_DEFAULT_START.day)}`,
    endDate: `${first + 1}-${pad(SCHOOL_YEAR_DEFAULT_END.month)}-${pad(SCHOOL_YEAR_DEFAULT_END.day)}`,
  };
}

/** Năm học liền sau ("2026-2027" → "2027-2028"); null khi tên sai dạng. */
export function nextSchoolYearName(name: string): string | null {
  const first = firstYearOf(name);
  return first === null ? null : `${first + 1}-${first + 2}`;
}

export interface SchoolYearDateErrors {
  startDate?: string;
  endDate?: string;
}

/**
 * Ngày của năm học có khớp tên không. Chỉ kiểm khi tên đúng dạng (sai tên đã báo ở ô tên). Ngày dạng `yyyy-MM-dd`;
 * truyền ngày sẽ được lưu (ô bỏ trống thì truyền ngày mặc định khi thêm, ngày cũ khi sửa).
 */
export function validateSchoolYearDates(name: string, startDate: string, endDate: string): SchoolYearDateErrors {
  const first = firstYearOf(name);
  if (first === null) return {};
  if (Number(startDate.slice(0, 4)) !== first) {
    return { startDate: MESSAGES.invalid('Ngày bắt đầu', `phải nằm trong năm ${first}`) };
  }
  if (Number(endDate.slice(0, 4)) !== first + 1 || endDate <= startDate) {
    return { endDate: MESSAGES.invalid('Ngày kết thúc', `phải nằm trong năm ${first + 1} và sau ngày bắt đầu`) };
  }
  return {};
}
