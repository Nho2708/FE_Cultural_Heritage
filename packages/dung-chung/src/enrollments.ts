import type { EnrollmentStatus } from './api/classroom';
import type { SchoolYearStatus } from './api/schoolYears';

// Ghi danh, chuyển lớp và lên lớp: nhãn trạng thái ghi danh và cách chọn lớp đích theo đúng luật của máy chủ (máy chủ vẫn kiểm lại).
//   - Chuyển lớp: lớp khác cùng khối, cùng năm học (cùng trường), năm học còn mở.
//   - Lên lớp: lớp của năm học bắt đầu sau năm học của lớp đi, cùng khối (học lại) hoặc khối kế tiếp, năm học còn mở.

export const ENROLLMENT_STATUS_LABEL: Record<EnrollmentStatus, string> = {
  ACTIVE: 'Đang học',
  TRANSFERRED: 'Đã chuyển lớp',
  COMPLETED: 'Đã lên lớp',
};

/** Sĩ số tối đa của một lớp (học sinh đang hoạt động). */
export const CLASS_CAPACITY = 60;

/** Những gì cần biết về một lớp để chọn lớp đích. */
export interface EnrollmentClass {
  id: number;
  name: string | null;
  grade: number;
  schoolYearId: number;
  schoolYearStatus: SchoolYearStatus | null;
  activeStudentCount: number;
  maxStudents: number;
}

/** Lớp chuyển đến được: cùng khối, cùng năm học, không phải lớp đang học, năm học chưa đóng (máy chủ từ chối lớp khác khối). */
export function transferTargets<T extends EnrollmentClass>(classes: readonly T[], from: EnrollmentClass): T[] {
  return classes.filter(
    (c) => c.id !== from.id && c.grade === from.grade && c.schoolYearId === from.schoolYearId && c.schoolYearStatus !== 'CLOSED',
  );
}

/**
 * Lớp lên lớp được: năm học bắt đầu sau năm học của lớp đi (theo ngày bắt đầu trong `yearStarts`, dạng yyyy-MM-dd), cùng khối hoặc
 * khối kế tiếp, năm học chưa đóng. Năm học không biết ngày bắt đầu thì bỏ qua.
 */
export function promotionTargets<T extends EnrollmentClass>(
  classes: readonly T[],
  from: EnrollmentClass,
  yearStarts: ReadonlyMap<number, string>,
): T[] {
  const fromStart = yearStarts.get(from.schoolYearId);
  if (!fromStart) return [];
  return classes.filter((c) => {
    const start = yearStarts.get(c.schoolYearId);
    return (
      c.id !== from.id &&
      start !== undefined &&
      start > fromStart &&
      (c.grade === from.grade || c.grade === from.grade + 1) &&
      c.schoolYearStatus !== 'CLOSED'
    );
  });
}

/** Số chỗ còn trống của lớp. */
export function seatsLeft(target: Pick<EnrollmentClass, 'activeStudentCount' | 'maxStudents'>): number {
  return Math.max(0, target.maxStudents - target.activeStudentCount);
}

/** Nhãn lớp trong ô chọn lớp đích: "8A1 · Khối 8 · còn 12 chỗ" (đủ sĩ số thì nói rõ). */
export function targetClassLabel(target: EnrollmentClass, yearName?: string | null): string {
  const left = seatsLeft(target);
  const seats = left === 0 ? 'đã đủ sĩ số' : `còn ${left} chỗ`;
  return [target.name ?? '', `Khối ${target.grade}`, yearName ? `năm học ${yearName}` : null, seats].filter(Boolean).join(' · ');
}
