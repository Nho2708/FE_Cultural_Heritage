import type { StaffRole } from '@dsvhvn/dung-chung/api';
import { lazy, Suspense, type ReactNode } from 'react';
import { useAuth } from '../lib/auth/context';

// Ba khu làm việc /giao-vien, /truong, /quan-tri và màn hình của chúng tách chunk riêng: chỉ tải khi route guard của
// khu đã cho qua, nên vai trò khác không tải mã của khu không phải của mình.

const TeacherArea = lazy(() => import('../areas/teacher/TeacherArea'));
const SchoolArea = lazy(() => import('../areas/school/SchoolArea'));
const AdminArea = lazy(() => import('../areas/admin/AdminArea'));

/** Màn hình trong khu làm việc (tải lười; AreaLayout bọc Suspense quanh nội dung). */
export const SchoolInfoPage = lazy(() => import('../pages/school/SchoolInfoPage'));
export const SchoolBillingPage = lazy(() => import('../pages/school/SchoolBillingPage'));
export const TeachersPage = lazy(() => import('../pages/school/TeachersPage'));
export const SchoolsPage = lazy(() => import('../pages/admin/SchoolsPage'));
export const SchoolDetailPage = lazy(() => import('../pages/admin/SchoolDetailPage'));
export const HeritagesPage = lazy(() => import('../pages/admin/HeritagesPage'));
export const HeritageEditorPage = lazy(() => import('../pages/admin/HeritageEditorPage'));
export const GradeSubjectsPage = lazy(() => import('../pages/admin/GradeSubjectsPage'));
export const SchoolYearsPage = lazy(() => import('../pages/school/SchoolYearsPage'));
export const SchoolClassesPage = lazy(() => import('../pages/school/SchoolClassesPage'));
export const CurriculumTopicsPage = lazy(() => import('../pages/admin/CurriculumTopicsPage'));
export const CurriculumTopicHeritagesPage = lazy(() => import('../pages/admin/CurriculumTopicHeritagesPage'));
export const ClassesPage = lazy(() => import('../pages/teacher/ClassesPage'));
export const ClassDetailPage = lazy(() => import('../pages/teacher/ClassDetailPage'));
export const LessonsPage = lazy(() => import('../pages/teacher/LessonsPage'));
export const LessonLibraryPage = lazy(() => import('../pages/teacher/LessonLibraryPage'));
export const TeachingPlanPage = lazy(() => import('../pages/teacher/TeachingPlanPage'));
export const LessonLibraryReviewPage = lazy(() => import('../pages/admin/LessonLibraryReviewPage'));
export const QuestionBankPage = lazy(() => import('../pages/teacher/QuestionBankPage'));
export const QuizzesPage = lazy(() => import('../pages/teacher/QuizzesPage'));
export const QuizResultsPage = lazy(() => import('../pages/teacher/QuizResultsPage'));
export const StudentRecordPage = lazy(() => import('../pages/teacher/StudentRecordPage'));
export const QuizEditorPage = lazy(() => import('../pages/teacher/QuizEditorPage'));
export const AiQuestionsPage = lazy(() => import('../pages/teacher/AiQuestionsPage'));
export const LessonEditorPage = lazy(() => import('../pages/teacher/LessonEditorPage'));
export const PlansPage = lazy(() => import('../pages/admin/PlansPage'));
export const PlanPurchasePage = lazy(() => import('../pages/school/PlanPurchasePage'));
export const PaymentResultPage = lazy(() => import('../pages/school/PaymentResultPage'));
export const SchoolOverviewPage = lazy(() => import('../pages/school/SchoolOverviewPage'));
export const OverviewPage = lazy(() => import('../pages/admin/OverviewPage'));
export const QuestionModerationPage = lazy(() => import('../pages/admin/QuestionModerationPage'));
export const VisitorStatsPage = lazy(() => import('../pages/admin/VisitorStatsPage'));
export const AuditLogPage = lazy(() => import('../pages/admin/AuditLogPage'));
export const TranslationReviewPage = lazy(() => import('../pages/admin/TranslationReviewPage'));
export const HeritageReviewsPage = lazy(() => import('../pages/admin/HeritageReviewsPage'));
export const ReconstructionsPage = lazy(() => import('../pages/admin/ReconstructionsPage'));
export const ReconstructionDetailPage = lazy(() => import('../pages/admin/ReconstructionDetailPage'));

function AreaFallback() {
  return (
    <div
      aria-live="polite"
      aria-busy="true"
      className="flex min-h-dvh items-center justify-center type-body-m text-on-surface-variant"
    >
      Đang tải…
    </div>
  );
}

const AREA_OF: Record<StaffRole, typeof TeacherArea> = {
  TEACHER: TeacherArea,
  ORG_ADMIN: SchoolArea,
  ADMIN: AdminArea,
};

/** Khung khu làm việc của một vai trò; `children` thay cho route con (ví dụ trang 403 ở cổng khu). */
export function AreaRoute({ role, children }: { role: StaffRole; children?: ReactNode }) {
  const Area = AREA_OF[role];
  return (
    <Suspense fallback={<AreaFallback />}>
      <Area>{children}</Area>
    </Suspense>
  );
}

/**
 * Khung khu làm việc của người đang đăng nhập — dùng cho màn hình chung của ba vai trò (Hồ sơ cá nhân) và cho trang
 * 403 khi mở nhầm khu của vai trò khác, để người dùng vẫn có thanh bên và menu tài khoản của mình.
 */
export function OwnAreaRoute({ children }: { children?: ReactNode }) {
  const { user } = useAuth();
  if (!user) return null; // route guard đã chặn Khách
  return <AreaRoute role={user.role}>{children}</AreaRoute>;
}
