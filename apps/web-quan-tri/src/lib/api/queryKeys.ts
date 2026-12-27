import type { AdminCurriculumTopicQuery, AdminLessonLibraryQuery, LessonLibraryFilter, ClassMasteryFilter, QuestionQualityFilter, SystemPaymentQuery, TrendQuery, ClassRecommendationFilter, LessonListFilter, QuestionListFilter, QuizCandidateFilter, QuizListFilter } from '@dsvhvn/dung-chung/api';
import type { ClassListQuery, StudentListQuery } from './classroomEndpoints';
import type { AdStatsQuery as VisitorStatsQuery, LanguageCode, ReconstructionListQuery, TranslationQueueQuery } from '@dsvhvn/dung-chung/api';
import type { AuditLogQuery, HeritageListQuery, InvoiceListQuery, OrganizationListQuery, TeacherListQuery } from './endpoints';

// Khóa bộ nhớ đệm của React Query. Khóa cha (ví dụ ['org']) dùng để làm mới cả nhóm sau khi ghi.

export const queryKeys = {
  /** Trường của quản trị trường: thông tin, gói, bộ đếm giáo viên (Trường và gói, Giáo viên của trường, thanh báo gói). */
  org: ['org'] as const,
  teachers: (query: TeacherListQuery) => ['org', 'teachers', query] as const,

  organizations: ['admin', 'organizations'] as const,
  organizationList: (query: OrganizationListQuery) => ['admin', 'organizations', 'list', query] as const,
  organization: (id: number) => ['admin', 'organizations', 'detail', id] as const,

  /** Danh mục 34 tỉnh (chỉ đọc, hầu như không đổi). */
  provinces: ['admin', 'provinces'] as const,
  heritages: ['admin', 'heritages'] as const,
  heritageList: (query: HeritageListQuery) => ['admin', 'heritages', 'list', query] as const,
  heritage: (id: number) => ['admin', 'heritages', 'detail', id] as const,

  /** Hồ sơ thẩm định của một di sản (tab Thẩm định). */
  heritageReview: (id: number) => ['admin', 'heritages', 'review', id] as const,

  /** Mô hình 3D của một di sản (tab Mô hình 3D); làm mới cùng danh sách di sản vì cột và bộ lọc "có mô hình 3D" đọc từ đó. */
  heritageModels: (heritageId: number) => ['admin', 'heritages', 'models', heritageId] as const,

  /** Trạng thái thẩm định các sự kiện của một di sản và lịch sử thẩm định của một sự kiện. */
  eventVerifications: (heritageId: number) => ['admin', 'verifications', 'heritage', heritageId] as const,
  verificationHistory: (eventId: number) => ['admin', 'verifications', 'event', eventId] as const,
  /** Hồ sơ dựng mô hình 3D: danh sách, chi tiết, khuôn mẫu (làm mới cả nhóm sau khi ghi). */
  reconstructions: ['admin', 'reconstructions'] as const,
  reconstructionList: (query: ReconstructionListQuery) => ['admin', 'reconstructions', 'list', query] as const,
  reconstruction: (id: number) => ['admin', 'reconstructions', 'detail', id] as const,

  /** Bản dịch và tóm tắt: bảng của một di sản, hàng chờ duyệt, số đếm các tab, nội dung hai cột (làm mới cả nhóm sau khi dịch, sửa, duyệt, từ chối). */
  translations: ['admin', 'translations'] as const,
  translationOverview: (heritageId: number) => ['admin', 'translations', 'overview', heritageId] as const,
  translationQueue: (query: TranslationQueueQuery) => ['admin', 'translations', 'queue', query] as const,
  translationCounts: ['admin', 'translations', 'counts'] as const,
  translationDetail: (heritageId: number, kind: string, language: LanguageCode) =>
    ['admin', 'translations', 'detail', heritageId, kind, language] as const,
  /** Di sản để chọn ở bộ lọc của màn hình Duyệt bản dịch và tóm tắt. */
  translationHeritages: ['admin', 'translations', 'heritage-options'] as const,

  /** Năm học của trường: quản trị trường quản lý, giáo viên đọc để chọn khi tạo, sửa lớp (làm mới cả nhóm sau khi ghi). */
  orgSchoolYears: ['org', 'school-years'] as const,
  /** Lớp và phân công giảng dạy của trường (quản trị trường): danh sách theo năm học và học sinh của một lớp (làm mới cả nhóm sau khi ghi). */
  orgClasses: ['org', 'classes'] as const,
  orgClassList: (schoolYearId: number | null) => ['org', 'classes', 'list', schoolYearId] as const,
  orgClassStudents: (classId: number) => ['org', 'classes', 'students', classId] as const,
  teacherSchoolYears: ['teacher', 'school-years'] as const,

  /** Lớp của giáo viên: danh sách, chi tiết và học sinh của lớp (làm mới cả nhóm sau khi thêm, sửa, xóa). */
  classes: ['teacher', 'classes'] as const,
  classList: (query: ClassListQuery) => ['teacher', 'classes', 'list', query] as const,
  classDetail: (id: number) => ['teacher', 'classes', 'detail', id] as const,
  classStudents: (id: number, query: StudentListQuery) => ['teacher', 'classes', 'students', id, query] as const,

  /** Bài học của giáo viên: danh sách, chi tiết, thư viện ảnh và hạn mức AI (làm mới cả nhóm sau khi ghi). */
  lessons: ['teacher', 'lessons'] as const,
  lessonList: (filter: LessonListFilter) => ['teacher', 'lessons', 'list', filter] as const,
  lessonDetail: (id: number) => ['teacher', 'lessons', 'detail', id] as const,
  lessonMaterials: (id: number) => ['teacher', 'lessons', 'materials', id] as const,
  /** Bài như học sinh của lớp thấy (giáo viên xem trước); không giữ lại khi đóng. */
  lessonPreview: (id: number) => ['teacher', 'lessons', 'preview', id] as const,
  aiQuota: ['teacher', 'lessons', 'ai-quota'] as const,
  /** Các lớp đã được giao một bài (mỗi lớp một mã); nằm trong nhóm bài học nên làm mới cùng danh sách bài. */
  lessonAssignments: (id: number) => ['teacher', 'lessons', 'assignments', id] as const,

  /** Kế hoạch dạy học: danh sách theo năm học và kế hoạch của một môn của khối (làm mới cả nhóm sau khi giao bài, đổi thứ tự, bỏ bài). */
  teachingPlans: ['teacher', 'teaching-plans'] as const,
  teachingPlanList: (schoolYearId: number) => ['teacher', 'teaching-plans', 'list', schoolYearId] as const,
  teachingPlan: (schoolYearId: number, gradeSubjectId: number) => ['teacher', 'teaching-plans', 'find', schoolYearId, gradeSubjectId] as const,
  /** Di sản đã xuất bản để chọn cho bài học. */
  publishedHeritages: (filter: unknown) => ['teacher', 'published-heritages', filter] as const,
  discoveryFilters: ['teacher', 'discovery-filters'] as const,

  /** Chủ đề chương trình cho giáo viên: danh sách theo môn học của khối và di sản của một chủ đề. */
  teacherTopics: ['teacher', 'curriculum-topics'] as const,
  teacherTopicList: (gradeSubjectId: number) => ['teacher', 'curriculum-topics', 'list', gradeSubjectId] as const,
  teacherTopicHeritages: (topicId: number) => ['teacher', 'curriculum-topics', 'heritages', topicId] as const,

  /** Thư viện bài mẫu của giáo viên: danh sách và xem trước một bài mẫu. */
  lessonLibrary: ['teacher', 'lesson-library'] as const,
  lessonLibraryList: (filter: LessonLibraryFilter) => ['teacher', 'lesson-library', 'list', filter] as const,
  lessonLibraryDetail: (id: number) => ['teacher', 'lesson-library', 'detail', id] as const,
  /** Thư viện bài mẫu của quản trị trường (chỉ đọc). */
  schoolLessonLibraryList: (filter: LessonLibraryFilter) => ['org', 'lesson-library', 'list', filter] as const,
  schoolLessonLibraryDetail: (id: number) => ['org', 'lesson-library', 'detail', id] as const,

  /** Ngân hàng câu hỏi của giáo viên: danh sách, số đếm các tab, bảng dạng câu theo cấp, chi tiết (làm mới cả nhóm sau khi ghi). */
  questions: ['teacher', 'questions'] as const,
  questionList: (filter: QuestionListFilter) => ['teacher', 'questions', 'list', filter] as const,
  questionCounts: ['teacher', 'questions', 'counts'] as const,
  questionTypes: ['teacher', 'questions', 'types'] as const,
  questionDetail: (id: number) => ['teacher', 'questions', 'detail', id] as const,
  questionQuota: (lessonId: number) => ['teacher', 'questions', 'quota', lessonId] as const,
  /** Ảnh trong thư viện của một di sản (để chọn hình cho câu hỏi). */
  heritageImages: (heritageId: number) => ['teacher', 'heritage-images', heritageId] as const,
  /** Ảnh, âm thanh, video và mô hình 3D của một di sản (nguồn học liệu của câu hỏi và phần bài học). */
  heritageMultimedia: (heritageId: number) => ['teacher', 'heritage-multimedia', heritageId] as const,

  /** Gói dịch vụ (quản trị hệ thống). */
  plans: ['admin', 'plans'] as const,

  /** Gói và thanh toán của trường: tổng quan, gói đang bán, báo giá, hóa đơn, kết quả một giao dịch (làm mới cả nhóm sau khi mua, hủy, thanh toán). */
  billing: ['org', 'billing'] as const,
  billingOverview: ['org', 'billing', 'overview'] as const,
  planOffers: ['org', 'billing', 'offers'] as const,
  planQuote: (planId: number) => ['org', 'billing', 'quote', planId] as const,
  invoices: ['org', 'billing', 'invoices'] as const,
  invoiceList: (query: InvoiceListQuery) => ['org', 'billing', 'invoices', 'list', query] as const,
  invoiceDetail: (id: number) => ['org', 'billing', 'invoices', 'detail', id] as const,
  paymentResult: (id: number) => ['org', 'billing', 'payment', id] as const,

  /** Bài kiểm tra của giáo viên: danh sách, chi tiết, hộp chọn câu và câu xem trước (làm mới cả nhóm sau khi ghi). */
  quizzes: ['teacher', 'quizzes'] as const,
  quizList: (filter: QuizListFilter) => ['teacher', 'quizzes', 'list', filter] as const,
  quizDetail: (id: number) => ['teacher', 'quizzes', 'detail', id] as const,
  quizCandidates: (id: number, filter: QuizCandidateFilter) => ['teacher', 'quizzes', 'candidates', id, filter] as const,
  /** Câu như học sinh của một cấp thấy (xem trước). */
  questionPreview: (id: number, level: number) => ['teacher', 'questions', 'preview', id, level] as const,

  /** Thống kê của giáo viên: kết quả bài kiểm tra, tiến độ và thành thạo của lớp, hồ sơ học sinh, gợi ý ôn tập (làm mới cả nhóm khi cần). */
  statistics: ['teacher', 'statistics'] as const,
  quizOverview: (quizId: number, classId: number | null = null) => ['teacher', 'statistics', 'quiz', quizId, 'overview', classId ?? 'all'] as const,
  quizQuestionStats: (quizId: number) => ['teacher', 'statistics', 'quiz', quizId, 'questions'] as const,
  quizStudentRows: (quizId: number, classId: number | null = null) => ['teacher', 'statistics', 'quiz', quizId, 'students', classId ?? 'all'] as const,
  quizSuggestions: (quizId: number, range: string, classId: number | null = null) =>
    ['teacher', 'statistics', 'quiz', quizId, 'suggestions', range, classId ?? 'all'] as const,
  attemptDetail: (attemptId: number) => ['teacher', 'statistics', 'attempt', attemptId] as const,
  classProgress: (classId: number) => ['teacher', 'statistics', 'class', classId, 'progress'] as const,
  classMastery: (classId: number, filter: ClassMasteryFilter) => ['teacher', 'statistics', 'class', classId, 'mastery', filter] as const,
  classSuggestions: (classId: number, filter: ClassRecommendationFilter) => ['teacher', 'statistics', 'class', classId, 'suggestions', filter] as const,
  studentProfile: (classId: number, studentId: number) => ['teacher', 'statistics', 'class', classId, 'student', studentId] as const,

  /** Tổng quan: của trường (quản trị trường) và của hệ thống kèm biểu đồ theo thời gian (quản trị hệ thống). */
  schoolOverview: ['org', 'overview'] as const,
  systemOverview: ['admin', 'overview'] as const,
  systemTrend: (query: TrendQuery) => ['admin', 'overview', 'trend', query] as const,
  systemPayments: (query: SystemPaymentQuery) => ['admin', 'overview', 'payments', query] as const,

  /** Kiểm duyệt ngân hàng câu hỏi của quản trị hệ thống: danh sách kèm chất lượng và chi tiết chỉ đọc. */
  moderation: ['admin', 'moderation'] as const,
  moderationList: (filter: QuestionQualityFilter) => ['admin', 'moderation', 'list', filter] as const,
  moderationDetail: (id: number) => ['admin', 'moderation', 'detail', id] as const,

  /** Thư viện bài mẫu của quản trị hệ thống: danh sách theo tab và xem trước chỉ đọc (làm mới cả nhóm sau khi duyệt, từ chối, gỡ). */
  adminLessonLibrary: ['admin', 'lesson-library'] as const,
  adminLessonLibraryList: (query: AdminLessonLibraryQuery) => ['admin', 'lesson-library', 'list', query] as const,
  adminLessonLibraryDetail: (id: number) => ['admin', 'lesson-library', 'detail', id] as const,

  /** Danh mục khối và môn của khối (mọi vai trò; `true` là bản đủ cả môn và liên kết đang ngừng của quản trị hệ thống). */
  grades: ['grades'] as const,
  gradeCatalog: (includeInactive: boolean) => ['grades', includeInactive] as const,
  /** Môn học của quản trị hệ thống. */
  adminSubjects: ['admin', 'subjects'] as const,

  /** Chủ đề chương trình của quản trị hệ thống: bảng chủ đề và di sản của một chủ đề (làm mới cả nhóm sau khi ghi). */
  adminTopics: ['admin', 'curriculum-topics'] as const,
  adminTopicList: (query: AdminCurriculumTopicQuery) => ['admin', 'curriculum-topics', 'list', query] as const,
  adminTopicHeritages: (id: number) => ['admin', 'curriculum-topics', 'heritages', id] as const,

  /** Thống kê khách tham quan theo khoảng ngày. */
  visitorStats: (query: VisitorStatsQuery) => ['admin', 'visitors', 'stats', query] as const,

  auditLogs: (query: AuditLogQuery) => ['admin', 'audit-logs', query] as const,
};
