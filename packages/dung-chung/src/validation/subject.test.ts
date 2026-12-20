import { describe, expect, it } from 'vitest';
import { validateSubjectName, validateSubjectSortOrder } from './subject';

describe('môn học', () => {
  it('tên môn bắt buộc, tối đa 100 ký tự', () => {
    expect(validateSubjectName('  ')).toBe('Vui lòng nhập tên môn học.');
    expect(validateSubjectName('Lịch sử và Địa lí')).toBeNull();
    expect(validateSubjectName('x'.repeat(101))).toBe('Tên môn học không hợp lệ: tối đa 100 ký tự.');
  });

  it('thứ tự không bắt buộc; có thì là số nguyên 0 - 1.000.000', () => {
    expect(validateSubjectSortOrder('')).toBeNull();
    expect(validateSubjectSortOrder('0')).toBeNull();
    expect(validateSubjectSortOrder('1000000')).toBeNull();
    for (const bad of ['-1', '1.5', '1000001', 'abc']) expect(validateSubjectSortOrder(bad)).toBe('Thứ tự không hợp lệ: phải là số nguyên từ 0 đến 1.000.000.');
  });
});
