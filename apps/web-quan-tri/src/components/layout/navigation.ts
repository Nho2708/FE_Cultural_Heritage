import type { StaffRole } from '@dsvhvn/dung-chung/api';
import type { IconName } from '@dsvhvn/dung-chung/ui';
import { canOpen } from '../../access/access';
import { pathOf, screen, type ScreenKey } from '../../access/screens';

// Mục điều hướng suy ra từ ma trận phân quyền: mục nào vai trò không mở được thì không hiện. Thanh bên gom mục theo các mô-đun
// hội đồng nêu ("Di sản"; "Môn học và bài học"; "Lớp học, học và thi") và phần phụ "Trường và gói dịch vụ"; mục chung của khu
// (Tổng quan, Nhật ký) đứng đầu, không có tiêu đề nhóm. Nhóm không còn mục nào với vai trò thì ẩn. Gom nhóm không đổi đường dẫn.

export interface NavItem {
  to: string;
  label: string;
  icon?: IconName;
}

/** Một nhóm của thanh bên; `title` null là nhóm đầu không có tiêu đề. */
export interface NavGroup {
  title: string | null;
  items: NavItem[];
}

type NavModule = 'heritage' | 'teaching' | 'classes' | 'school';

const MODULE_TITLE: Record<NavModule, string> = {
  heritage: 'Di sản',
  teaching: 'Môn học và bài học',
  classes: 'Lớp học, học và thi',
  school: 'Trường và gói dịch vụ',
};

const MODULE_ORDER: readonly NavModule[] = ['heritage', 'teaching', 'classes', 'school'];

interface NavSpec {
  screen: ScreenKey;
  label: string;
  icon?: IconName;
  /** Mô-đun của mục; bỏ trống là mục chung đứng đầu thanh bên. */
  module?: NavModule;
}

function visible(specs: readonly NavSpec[], role: StaffRole | null | undefined): NavSpec[] {
  return specs.filter((s) => canOpen(screen(s.screen), role));
}

function itemOf(spec: NavSpec): NavItem {
  return { to: pathOf(spec.screen), label: spec.label, icon: spec.icon };
}

function build(specs: readonly NavSpec[], role: StaffRole | null | undefined): NavItem[] {
  return visible(specs, role).map(itemOf);
}

function buildGroups(specs: readonly NavSpec[], role: StaffRole | null | undefined): NavGroup[] {
  const shown = visible(specs, role);
  const groups: NavGroup[] = [
    { title: null, items: shown.filter((s) => !s.module).map(itemOf) },
    ...MODULE_ORDER.map((module) => ({ title: MODULE_TITLE[module], items: shown.filter((s) => s.module === module).map(itemOf) })),
  ];
  return groups.filter((g) => g.items.length > 0);
}

/** Mọi mục của các nhóm theo thứ tự hiển thị (hàng cuộn ngang trên màn hình hẹp). */
export function flattenNav(groups: readonly NavGroup[]): NavItem[] {
  return groups.flatMap((g) => g.items);
}

/** Menu tài khoản: Hồ sơ. Lối vào khu làm việc lấy từ `workArea` của vai trò. */
const ACCOUNT: readonly NavSpec[] = [{ screen: 'profile', label: 'Hồ sơ', icon: 'user' }];

/**
 * Thanh bên /giao-vien. Môn học và bài học: Bài học · Kế hoạch dạy học · Thư viện bài mẫu. Lớp học, học và thi: Lớp học · Ngân hàng câu hỏi ·
 * Bài kiểm tra.
 */
const TEACHER: readonly NavSpec[] = [
  { screen: 'lessons', label: 'Bài học', icon: 'book-open', module: 'teaching' },
  { screen: 'teachingPlan', label: 'Kế hoạch dạy học', icon: 'list', module: 'teaching' },
  { screen: 'lessonLibrary', label: 'Thư viện bài mẫu', icon: 'cards', module: 'teaching' },
  { screen: 'classes', label: 'Lớp học', icon: 'users', module: 'classes' },
  { screen: 'questionBank', label: 'Ngân hàng câu hỏi', icon: 'shield-check', module: 'classes' },
  { screen: 'quizzes', label: 'Bài kiểm tra', icon: 'check', module: 'classes' },
];

/**
 * Thanh bên /truong: Tổng quan. Môn học và bài học: Thư viện bài mẫu. Lớp học, học và thi: Năm học · Lớp và phân công.
 * Trường và gói dịch vụ: Trường · Giáo viên · Gói đã mua.
 */
const SCHOOL: readonly NavSpec[] = [
  { screen: 'schoolOverview', label: 'Tổng quan', icon: 'bar-chart' },
  { screen: 'schoolLessonLibrary', label: 'Thư viện bài mẫu', icon: 'cards', module: 'teaching' },
  { screen: 'schoolYears', label: 'Năm học', icon: 'calendar', module: 'classes' },
  { screen: 'schoolClasses', label: 'Lớp và phân công', icon: 'users', module: 'classes' },
  { screen: 'schoolInfo', label: 'Trường', icon: 'building', module: 'school' },
  { screen: 'schoolTeachers', label: 'Giáo viên', icon: 'users', module: 'school' },
  { screen: 'schoolSubscription', label: 'Gói đã mua', icon: 'star', module: 'school' },
];

/**
 * Thanh bên /quan-tri: Tổng quan · Nhật ký. Di sản: Di sản · Thẩm định · Dựng mô hình 3D · Bản dịch · Khách tham quan. Môn học và bài học: Khối và môn học ·
 * Chủ đề chương trình · Thư viện bài mẫu. Lớp học, học và thi: Câu hỏi. Trường và gói dịch vụ: Trường · Gói dịch vụ.
 */
const ADMIN: readonly NavSpec[] = [
  { screen: 'adminOverview', label: 'Tổng quan', icon: 'bar-chart' },
  { screen: 'auditLog', label: 'Nhật ký', icon: 'file-text' },
  { screen: 'heritages', label: 'Di sản', icon: 'map-pin', module: 'heritage' },
  { screen: 'heritageReviews', label: 'Thẩm định', icon: 'shield-check', module: 'heritage' },
  { screen: 'reconstructions', label: 'Dựng mô hình 3D', icon: 'box', module: 'heritage' },
  { screen: 'translationReview', label: 'Bản dịch', icon: 'languages', module: 'heritage' },
  { screen: 'visitorStats', label: 'Khách tham quan', icon: 'eye', module: 'heritage' },
  { screen: 'gradeSubjects', label: 'Khối và môn học', icon: 'box', module: 'teaching' },
  { screen: 'curriculumTopics', label: 'Chủ đề chương trình', icon: 'list', module: 'teaching' },
  { screen: 'lessonLibraryReview', label: 'Thư viện bài mẫu', icon: 'cards', module: 'teaching' },
  { screen: 'questionModeration', label: 'Câu hỏi', icon: 'shield-check', module: 'classes' },
  { screen: 'schools', label: 'Trường', icon: 'building', module: 'school' },
  { screen: 'plans', label: 'Gói dịch vụ', icon: 'star', module: 'school' },
];

export const accountNav = (role: StaffRole | null | undefined) => build(ACCOUNT, role);
export const teacherNav = (role: StaffRole | null | undefined) => buildGroups(TEACHER, role);
export const schoolNav = (role: StaffRole | null | undefined) => buildGroups(SCHOOL, role);
export const adminNav = (role: StaffRole | null | undefined) => buildGroups(ADMIN, role);
