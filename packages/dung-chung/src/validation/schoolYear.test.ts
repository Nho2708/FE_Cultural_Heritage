import { describe, expect, it } from 'vitest';
import { validateSchoolYearChoice } from './classroom';
import { defaultSchoolYearDates, firstYearOf, nextSchoolYearName, validateSchoolYearDates } from './schoolYear';

describe('năm học của trường', () => {
  it('năm đầu, năm học liền sau và ngày mặc định 05/09 - 31/05 suy từ tên', () => {
    expect(firstYearOf(' 2026-2027 ')).toBe(2026);
    expect(firstYearOf('2026-2028')).toBeNull();
    expect(nextSchoolYearName('2026-2027')).toBe('2027-2028');
    expect(defaultSchoolYearDates('2026-2027')).toEqual({ startDate: '2026-09-05', endDate: '2027-05-31' });
    expect(defaultSchoolYearDates('26-27')).toBeNull();
  });

  it('ngày bắt đầu trong năm đầu, ngày kết thúc trong năm sau và sau ngày bắt đầu, cùng câu với máy chủ', () => {
    expect(validateSchoolYearDates('2026-2027', '2026-08-15', '2027-06-30')).toEqual({});
    expect(validateSchoolYearDates('2026-2027', '2027-01-05', '2027-05-31')).toEqual({
      startDate: 'Ngày bắt đầu không hợp lệ: phải nằm trong năm 2026.',
    });
    expect(validateSchoolYearDates('2026-2027', '2026-09-05', '2026-12-31')).toEqual({
      endDate: 'Ngày kết thúc không hợp lệ: phải nằm trong năm 2027 và sau ngày bắt đầu.',
    });
    // Tên sai dạng đã báo ở ô tên, không báo thêm ở ô ngày.
    expect(validateSchoolYearDates('2026', '2020-01-01', '2019-01-01')).toEqual({});
  });

  it('năm học của lớp phải được chọn', () => {
    expect(validateSchoolYearChoice('')).toBe('Vui lòng nhập năm học.');
    expect(validateSchoolYearChoice('12')).toBeNull();
  });
});
