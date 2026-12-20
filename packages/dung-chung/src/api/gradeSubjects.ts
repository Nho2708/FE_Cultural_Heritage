import type { SchoolLevel } from './types';

// Danh mục khối và môn học. Khối cố định 1-12 (mã khối = số khối); môn học do quản trị hệ thống thêm, sửa, ngừng dùng; môn học của
// khối là liên kết khối - môn mà chủ đề chương trình thuộc về. Mọi nhân viên đã đăng nhập đọc được danh mục.

/**
 * Một môn của khối trong danh mục. `id` là mã môn học của khối (gửi lên ở `gradeSubjectId` khi thêm chủ đề chương trình).
 * `isActive` là trạng thái liên kết khối - môn, `subjectIsActive` là trạng thái của môn học: giáo viên chỉ thấy khi cả hai đang dùng.
 */
export interface GradeSubjectItem {
  id: number;
  subjectId: number;
  subjectName: string;
  isActive: boolean;
  subjectIsActive: boolean;
  /** Số chủ đề chương trình đang dùng của môn ở khối này. */
  topicCount: number;
}

/** Một khối trong danh mục: số khối, tên ("Khối 6"), cấp học và các môn của khối theo thứ tự hiển thị của môn. */
export interface GradeCatalogItem {
  id: number;
  name: string;
  schoolLevel: SchoolLevel;
  schoolLevelName: string;
  subjects: GradeSubjectItem[];
}

/** Đủ 12 khối theo thứ tự. */
export interface GradeCatalog {
  items: GradeCatalogItem[];
}

/** Môn học ở màn hình Khối và môn học: các khối đang gắn môn (liên kết đang dùng) và số chủ đề chương trình của môn. */
export interface AdminSubject {
  id: number;
  name: string;
  isActive: boolean;
  sortOrder: number;
  grades: number[];
  topicCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AdminSubjectList {
  items: AdminSubject[];
}

/** Thêm hoặc sửa môn học. Thứ tự bỏ trống: thêm thì xếp cuối, sửa thì giữ nguyên. */
export interface SubjectInput {
  name: string;
  sortOrder?: number | null;
}

/** Gắn môn cho khối. */
export interface GradeSubjectInput {
  gradeId: number;
  subjectId: number;
}

/** Liên kết khối - môn sau khi gắn, bỏ hoặc gắn lại. */
export interface GradeSubjectLink {
  id: number;
  gradeId: number;
  gradeName: string;
  subjectId: number;
  subjectName: string;
  isActive: boolean;
  subjectIsActive: boolean;
}
