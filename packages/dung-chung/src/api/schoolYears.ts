// Năm học của trường: quản trị trường thêm, sửa ngày (và tên khi năm học chưa có lớp), đóng, mở lại; giáo viên chỉ đọc để chọn khi tạo lớp.
// Năm học đã đóng không nhận lớp mới nhưng giữ nguyên các lớp cũ.

/** ACTIVE: đang mở, nhận lớp mới. CLOSED: đã đóng. */
export type SchoolYearStatus = 'ACTIVE' | 'CLOSED';

export interface SchoolYear {
  id: number;
  /** Dạng 2026-2027. */
  name: string;
  /** Ngày dạng `yyyy-MM-dd`. */
  startDate: string;
  endDate: string;
  status: SchoolYearStatus;
  /** Quản trị trường: số lớp chưa xóa của cả trường trong năm học; giáo viên: số lớp của chính mình. */
  classCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface SchoolYearList {
  items: SchoolYear[];
}

/**
 * Thêm hoặc sửa năm học. Ngày dạng `yyyy-MM-dd`; bỏ trống khi thêm thì lấy 05/09 năm đầu và 31/05 năm sau, khi sửa thì giữ ngày cũ.
 */
export interface SchoolYearInput {
  name: string;
  startDate?: string | null;
  endDate?: string | null;
}
