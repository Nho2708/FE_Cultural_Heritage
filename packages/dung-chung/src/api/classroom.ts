import type { SchoolYearStatus } from './schoolYears';
import type { SchoolLevel } from './types';

// Kiểu dữ liệu của luồng Lớp, học sinh và tài khoản học sinh (giáo viên quản lý). JSON camelCase như các kiểu khác.

/** Dòng và chi tiết lớp của giáo viên. Cấp học suy từ khối lớp, không lưu. */
export interface ClassRoom {
  id: number;
  name: string;
  /** Khối 1-12. */
  grade: number;
  schoolLevel: SchoolLevel;
  schoolLevelName: string;
  /** Tên năm học, dạng 2026-2027 (lấy từ năm học của trường). */
  schoolYear: string;
  /** Mã năm học của trường mà lớp thuộc về. */
  schoolYearId: number;
  /** Năm học đã đóng thì không chuyển lớp khác vào được, lớp đang có vẫn giữ. */
  schoolYearStatus: SchoolYearStatus | null;
  /** Số học sinh đang hoạt động. */
  activeStudentCount: number;
  /** Sĩ số tối đa (60). */
  maxStudents: number;
  lessonCount: number;
  /** Số học sinh chưa đăng nhập lần nào. */
  neverLoggedInCount: number;
  createdAt: string | null;
  /** Người gọi là giáo viên chủ nhiệm: sửa, xóa lớp, quản lý học sinh, chuyển lớp, lên lớp. false khi chỉ được phân công dạy môn. */
  isHomeroom: boolean;
  /** Họ tên giáo viên chủ nhiệm của lớp. */
  homeroomTeacherName: string | null;
  /** Các môn người gọi được phân công dạy ở lớp (chủ nhiệm chưa được phân công môn nào thì rỗng: vẫn giao được mọi môn của khối). */
  mySubjects: ClassSubject[];
}

/** Một môn của khối: mã môn của khối và tên môn. */
export interface ClassSubject {
  gradeSubjectId: number;
  subjectName: string;
}

/**
 * Ghi danh của học sinh vào lớp. ACTIVE: em đang học lớp (lớp hiện tại). TRANSFERRED: em đã chuyển sang lớp khác cùng năm học.
 * COMPLETED: em đã học xong lớp (đã lên lớp), lớp cũ vẫn thấy em để xem lại kết quả.
 */
export type EnrollmentStatus = 'ACTIVE' | 'TRANSFERRED' | 'COMPLETED';

/**
 * Biểu mẫu tạo và sửa lớp. Năm học chọn từ năm học của trường (`schoolYearId`); tạo lớp chỉ được trong năm học đang mở.
 * `confirmLevelChange` là lời xác nhận khi sửa khối sang cấp khác trong lúc lớp đã có bài học.
 */
export interface ClassInput {
  name: string;
  grade: number;
  schoolYearId: number;
  confirmLevelChange?: boolean;
}

/** Dòng học sinh ở tab Học sinh của Chi tiết lớp. */
export interface ClassStudent {
  id: number;
  studentCode: string;
  fullName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  /** Đã đổi mật khẩu lần đầu chưa. */
  passwordChanged: boolean;
  createdAt: string | null;
  /** ACTIVE: em đang học lớp này; COMPLETED: em đã lên lớp, chỉ còn để xem, không sửa được ở lớp này. */
  enrollmentStatus: EnrollmentStatus;
}

export type StudentStatusFilter = 'all' | 'active' | 'inactive';

export interface ClassStudentList {
  items: ClassStudent[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  /** Số học sinh đang hoạt động. */
  activeCount: number;
  maxStudents: number;
}

/** Một phiếu đăng nhập: mật khẩu chỉ có ở đây, chỉ hiện đúng một lần. */
export interface LoginSheetEntry {
  studentId: number;
  fullName: string;
  className: string;
  studentCode: string;
  /** Mật khẩu ghi trên phiếu: mật khẩu tạm (cấp 2, 3) hoặc mật khẩu dùng luôn gồm 6 chữ số (cấp 1). */
  temporaryPassword: string;
}

/** Dữ liệu in phiếu đăng nhập: các câu chung của mọi phiếu và từng phiếu của mỗi học sinh. */
export interface LoginSheet {
  className: string;
  loginUrl: string;
  appDownloadUrl: string | null;
  instructions: string[];
  firstLoginReminder: string;
  notice: string;
  /**
   * true: mật khẩu tạm, em phải đổi ở lần đăng nhập đầu (lớp cấp 2, 3). false: lớp cấp 1, mật khẩu đơn giản em dùng luôn, không phải đổi;
   * giao diện gọi là "Mật khẩu" thay cho "Mật khẩu tạm".
   */
  passwordIsTemporary: boolean;
  entries: LoginSheetEntry[];
}

/** Kết quả thêm từng em. */
export interface StudentsCreated {
  students: ClassStudent[];
  sheet: LoginSheet;
}

export interface ImportPreviewRow {
  /** Số dòng trong tệp hoặc văn bản gốc (dòng tiêu đề là dòng 1). */
  rowNumber: number;
  fullName: string | null;
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface ImportPreview {
  rows: ImportPreviewRow[];
  totalRows: number;
  validCount: number;
  errorCount: number;
  warningCount: number;
  remainingCapacity: number;
  maxStudents: number;
}

export interface ImportSkippedRow {
  rowNumber: number;
  fullName: string | null;
  errors: string[];
}

export interface ImportResult {
  addedCount: number;
  skippedCount: number;
  skipped: ImportSkippedRow[];
  message: string;
  created: StudentsCreated;
}

export interface ImportRowBody {
  rowNumber: number;
  fullName: string;
}

// ---- Chuyển lớp, lên lớp (giáo viên chủ nhiệm cả hai lớp, hoặc quản trị trường) ----

/** Chuyển một em sang lớp khác cùng trường, cùng năm học. */
export interface TransferStudentBody {
  targetClassId: number;
}

export interface StudentTransferResult {
  student: ClassStudent;
  fromClassId: number;
  fromClassName: string | null;
  toClassId: number;
  toClassName: string | null;
  message: string;
}

/** Lên lớp sang một lớp của năm học sau (cùng khối hoặc khối kế tiếp). `studentIds` bỏ trống là mọi em đang học lớp. */
export interface PromoteClassBody {
  targetClassId: number;
  studentIds?: number[];
}

export interface ClassPromotionResult {
  fromClassId: number;
  fromClassName: string | null;
  toClassId: number;
  toClassName: string | null;
  /** Số em đã sang lớp mới. */
  promoted: number;
  /** Số em còn ở lại lớp cũ. */
  remaining: number;
  message: string;
}

// ---- Lớp và phân công giảng dạy của trường (quản trị trường) ----

/** Một môn của khối ở một lớp và giáo viên được phân công dạy (chưa phân công thì `assignmentId` null). */
export interface ClassSubjectAssignment {
  gradeSubjectId: number;
  subjectName: string;
  /** Môn đã ngừng dùng ở khối: phân công cũ vẫn hiện, không phân công mới được. */
  gradeSubjectIsActive: boolean;
  assignmentId: number | null;
  teacherId: number | null;
  teacherName: string | null;
  assignedAt: string | null;
}

/** Lớp của trường: giáo viên chủ nhiệm, sĩ số và phân công từng môn của khối. */
export interface SchoolClassRow {
  id: number;
  name: string | null;
  grade: number;
  schoolLevel: SchoolLevel;
  schoolLevelName: string;
  schoolYearId: number;
  schoolYearName: string | null;
  schoolYearStatus: SchoolYearStatus | null;
  homeroomTeacherId: number;
  homeroomTeacherName: string | null;
  activeStudentCount: number;
  maxStudents: number;
  subjects: ClassSubjectAssignment[];
}

export interface SchoolClassList {
  items: SchoolClassRow[];
}

/** Học sinh của lớp cho quản trị trường (chọn em để chuyển lớp, lên lớp). */
export interface SchoolClassStudent {
  id: number;
  studentCode: string | null;
  fullName: string | null;
  isActive: boolean;
  enrollmentStatus: EnrollmentStatus;
}

export interface SchoolClassStudentList {
  classId: number;
  className: string | null;
  items: SchoolClassStudent[];
}

export interface TeachingAssignmentInput {
  classId: number;
  gradeSubjectId: number;
  teacherId: number;
}

export interface TeachingAssignment {
  id: number;
  classId: number;
  className: string | null;
  gradeSubjectId: number;
  subjectName: string;
  teacherId: number;
  teacherName: string | null;
  assignedAt: string;
}
