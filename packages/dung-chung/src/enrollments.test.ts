import { describe, expect, it } from 'vitest';
import { promotionTargets, seatsLeft, targetClassLabel, transferTargets, type EnrollmentClass } from './enrollments';

// Chọn lớp đích khi chuyển lớp và lên lớp theo đúng luật của máy chủ.

function classOf(id: number, overrides: Partial<EnrollmentClass> = {}): EnrollmentClass {
  return { id, name: `Lớp ${id}`, grade: 7, schoolYearId: 31, schoolYearStatus: 'ACTIVE', activeStudentCount: 30, maxStudents: 60, ...overrides };
}

const YEARS = new Map([
  [20, '2025-09-05'],
  [31, '2026-09-05'],
  [32, '2027-09-05'],
]);

describe('lớp đích khi chuyển lớp', () => {
  it('chỉ lớp khác cùng khối, cùng năm học, năm học chưa đóng', () => {
    const from = classOf(1);
    const list = [from, classOf(2), classOf(3, { schoolYearId: 32 }), classOf(4, { grade: 8 }), classOf(5, { grade: 6 }), classOf(6)];
    expect(transferTargets(list, from).map((c) => c.id)).toEqual([2, 6]);
    expect(transferTargets([classOf(2, { schoolYearStatus: 'CLOSED' })], from)).toEqual([]);
  });
});

describe('lớp đích khi lên lớp', () => {
  it('năm học sau, cùng khối hoặc khối kế tiếp, năm học chưa đóng', () => {
    const from = classOf(1);
    const list = [
      classOf(2, { schoolYearId: 32, grade: 8 }),
      classOf(3, { schoolYearId: 32, grade: 7 }),
      classOf(4, { schoolYearId: 32, grade: 9 }),
      classOf(5, { schoolYearId: 20, grade: 8 }),
      classOf(6, { schoolYearId: 31, grade: 8 }),
      classOf(7, { schoolYearId: 32, grade: 8, schoolYearStatus: 'CLOSED' }),
      classOf(8, { schoolYearId: 99, grade: 8 }),
    ];
    expect(promotionTargets(list, from, YEARS).map((c) => c.id)).toEqual([2, 3]);
  });

  it('năm học của lớp đi không rõ ngày bắt đầu thì không có lớp nào', () => {
    expect(promotionTargets([classOf(2, { schoolYearId: 32 })], classOf(1, { schoolYearId: 99 }), YEARS)).toEqual([]);
  });
});

describe('nhãn lớp đích', () => {
  it('nêu khối, năm học và số chỗ còn trống', () => {
    expect(targetClassLabel(classOf(2, { name: '8A1', grade: 8, activeStudentCount: 48 }), '2027-2028')).toBe('8A1 · Khối 8 · năm học 2027-2028 · còn 12 chỗ');
    expect(targetClassLabel(classOf(2, { name: '7A2', activeStudentCount: 60 }))).toBe('7A2 · Khối 7 · đã đủ sĩ số');
    expect(seatsLeft({ activeStudentCount: 70, maxStudents: 60 })).toBe(0);
  });
});
