import { describe, expect, it } from 'vitest';
import { classOf, schoolYearOf } from '../../test/fixtures';
import { classBody, defaultSchoolYearId, schoolYearOptions, validateClass } from './classForm';

const YEARS = [
  schoolYearOf(33, { name: '2027-2028' }),
  schoolYearOf(31, { name: '2026-2027' }),
  schoolYearOf(20, { name: '2025-2026', status: 'CLOSED' }),
];

describe('biểu mẫu lớp: năm học chọn từ năm học của trường', () => {
  it('chọn sẵn năm học hiện hành nếu đang mở, không thì năm học đang mở mới nhất; chưa mở năm học nào thì để trống', () => {
    expect(defaultSchoolYearId(YEARS, new Date('2026-12-16T03:00:00Z'))).toBe('31');
    expect(defaultSchoolYearId(YEARS, new Date('2030-10-01T03:00:00Z'))).toBe('33');
    expect(defaultSchoolYearId([schoolYearOf(20, { status: 'CLOSED' })])).toBe('');
    expect(defaultSchoolYearId(undefined)).toBe('');
  });

  it('ô Năm học chỉ có năm học đang mở; sửa lớp thì thêm năm học đã đóng của lớp, ghi rõ đã đóng', () => {
    expect(schoolYearOptions(YEARS)).toEqual([
      { value: '33', label: '2027-2028' },
      { value: '31', label: '2026-2027' },
    ]);
    const old = classOf(1, { schoolYear: '2025-2026', schoolYearId: 20, schoolYearStatus: 'CLOSED' });
    expect(schoolYearOptions(YEARS, old).at(-1)).toEqual({ value: '20', label: '2025-2026 (đã đóng)' });
    expect(schoolYearOptions(YEARS, classOf(2))).toHaveLength(2);
  });

  it('thiếu năm học thì báo; thân gửi mã năm học thay cho chuỗi năm học', () => {
    expect(validateClass({ name: '7A1', grade: '7', schoolYearId: '' })).toEqual({ schoolYearId: 'Vui lòng nhập năm học.' });
    expect(classBody({ name: ' 7A1 ', grade: '7', schoolYearId: '31' })).toEqual({ name: '7A1', grade: 7, schoolYearId: 31 });
  });
});
