import { createAttemptsApi, type StudentAlbumCard } from './attempts';
import { createStudentRecommendationsApi } from './recommendations';
import { ApiError, type ApiClient, type ApiResult } from './client';
import type { StudentLesson } from './lessons';
import type { StudentNotificationPage } from './notifications';
import type { QuestionPreviewOption } from './questions';
import type { AccessToken, LoginResult, OrganizationRef, SchoolLevel, StudentClassDetail, StudentProfile } from './types';

// Endpoint của học sinh, dùng chung cho web học tập và app mobile (cùng API, cùng kết quả). Máy chủ trả hồ sơ học sinh
// dạng riêng (mã học sinh, lớp lồng bên trong); lớp gọi API đổi sang `StudentProfile` để mọi màn hình dùng một dạng hồ sơ
// với người dùng khác (id, họ tên, tên đăng nhập, cờ buộc đổi mật khẩu).

export const STUDENT_ENDPOINTS = {
  login: '/student/auth/login',
  forgotPassword: '/student/auth/forgot-password',
  profile: '/student/me',
  password: '/student/me/password',
  class: '/student/class',
  lesson: (code: string) => `/student/lessons/${encodeURIComponent(code)}`,
  lessonComplete: (code: string) => `/student/lessons/${encodeURIComponent(code)}/complete`,
  lessonRecall: (code: string) => `/student/lessons/${encodeURIComponent(code)}/recall`,
  notifications: '/student/notifications',
  notificationRead: (id: number) => `/student/notifications/${id}/read`,
  notificationsReadAll: '/student/notifications/read-all',
} as const;

/**
 * Mã lỗi 422 khi mã bài học đúng nhưng bài chưa mở cho em: bài cần học xong bài liền trước, hoặc chưa tới giờ thầy cô hẹn mở.
 * Hai lỗi này không phải nhập sai mã (máy chủ không tính vào giới hạn nhập sai); câu của máy chủ đã nêu tên bài trước hoặc giờ mở.
 */
export const LESSON_GATE_CODES = { locked: 'LESSON_LOCKED', notOpenYet: 'LESSON_NOT_OPEN_YET' } as const;

/** Lỗi "bài chưa mở cho em" (khóa vì chưa học xong bài trước, hoặc chưa tới giờ mở) khi mở bài học hoặc bắt đầu bài kiểm tra. */
export function isLessonGateError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    error.status === 422 &&
    (error.code === LESSON_GATE_CODES.locked || error.code === LESSON_GATE_CODES.notOpenYet)
  );
}

/** Cấp 1: em tới bước Nhận thẻ của bài. Gọi lại nhiều lần vẫn chỉ ghi một lần (`firstTime` chỉ bật ở lần đầu). */
export interface LessonCompletion {
  lessonId: number;
  firstTime: boolean;
  /** Thẻ di sản của bài, đã vào album của em. */
  cards: StudentAlbumCard[];
  albumCollected: number;
  albumTotal: number;
  /** Một câu em mang về nhà hỏi bố mẹ. */
  takeHome: string | null;
}

/**
 * Cấp 1: một câu ôn ở bước Nhớ lại, lấy từ các bài chơi em đã nộp của bài trước. Có sẵn đáp án đúng (bài đó đã nộp) để giao diện báo ngay;
 * không tính sao, không lưu gì.
 */
export interface RecallQuestion {
  questionId: number;
  questionType: 'TRUE_FALSE' | 'IMAGE_CHOICE';
  content: string;
  imageUrl: string | null;
  options: QuestionPreviewOption[];
  correctIndex: number;
  explanation: string | null;
  heritageName: string | null;
  lessonTitle: string | null;
}

export interface StudentRecall {
  /** Tối đa 3 câu; rỗng khi em chưa nộp bài chơi nào của bài khác (giao diện bỏ bước Nhớ lại). */
  questions: RecallQuestion[];
}

export interface StudentLoginBody {
  /** Mã học sinh đã chuẩn hóa (bỏ khoảng trắng và dấu gạch, viết hoa). */
  studentCode: string;
  password: string;
}

export interface StudentChangePasswordBody {
  /** Bỏ trống ở chế độ bắt buộc (lần đầu đăng nhập hoặc sau khi giáo viên đặt lại): token vừa có từ mật khẩu tạm. */
  currentPassword: string | null;
  newPassword: string;
  /** Mật khẩu mới nhập lần hai. */
  confirmNewPassword: string;
}

/** Lớp trong hồ sơ do máy chủ trả. */
interface StudentClassWire {
  id: number;
  name: string | null;
  grade: number;
  schoolLevel: SchoolLevel;
  schoolLevelName: string;
  schoolYear: string | null;
  schoolYearId?: number | null;
  teacherName: string | null;
  organization: OrganizationRef | null;
}

/** Hồ sơ học sinh do máy chủ trả (`/student/me`, kèm trong kết quả đăng nhập và đổi mật khẩu). */
export interface StudentProfileWire {
  userId: number;
  studentId: number;
  studentCode: string | null;
  fullName: string | null;
  mustChangePassword: boolean;
  schoolLevel: SchoolLevel;
  class: StudentClassWire;
  lastLoginAt: string | null;
  createdAt: string | null;
}

interface StudentSessionWire extends AccessToken {
  student: StudentProfileWire;
}

/** Hồ sơ máy chủ trả → hồ sơ dùng chung của giao diện. Học sinh không có email, số điện thoại, ảnh đại diện. */
export function toStudentProfile(wire: StudentProfileWire): StudentProfile {
  return {
    id: wire.userId,
    studentId: wire.studentId,
    username: wire.studentCode,
    studentCode: wire.studentCode,
    email: null,
    fullName: wire.fullName,
    phone: null,
    avatarUrl: null,
    role: 'STUDENT',
    roleName: 'Học sinh',
    status: 'ACTIVE',
    mustChangePassword: wire.mustChangePassword,
    organization: wire.class.organization,
    lastLoginAt: wire.lastLoginAt,
    createdAt: wire.createdAt,
    schoolLevel: wire.schoolLevel,
    class: {
      id: wire.class.id,
      name: wire.class.name ?? '',
      grade: wire.class.grade,
      schoolYear: wire.class.schoolYear,
      ...(wire.class.schoolYearId != null ? { schoolYearId: wire.class.schoolYearId } : {}),
    },
    teacherName: wire.class.teacherName,
  };
}

function toLoginResult(result: ApiResult<StudentSessionWire>): ApiResult<LoginResult<StudentProfile>> {
  const { student, ...token } = result.data;
  return { data: { ...token, user: toStudentProfile(student) }, message: result.message };
}

export function createStudentApi(client: ApiClient) {
  return {
    /** Đăng nhập bằng mã học sinh + mật khẩu; tài khoản người lớn nhận cùng câu sai thông tin như sai mật khẩu. */
    login: async (body: StudentLoginBody) =>
      toLoginResult(
        await client.request<StudentSessionWire>(STUDENT_ENDPOINTS.login, { method: 'POST', body, auth: false }),
      ),

    /**
     * Học sinh xin đặt lại mật khẩu: gửi mã học sinh, máy chủ báo giáo viên chủ nhiệm nếu mã có thật. Mã đúng định dạng luôn nhận 200 với
     * một thông điệp chung; quá giới hạn thì 429 kèm số phút chờ. Phần `data` chỉ chứa giá trị trung tính, giao diện không được hiển thị.
     */
    forgotPassword: (studentCode: string) =>
      client.request<unknown>(STUDENT_ENDPOINTS.forgotPassword, {
        method: 'POST',
        body: { studentCode },
        auth: false,
      }),

    /** Hồ sơ của em: họ tên, mã học sinh, lớp, khối, cấp học, trường. Gọi được cả khi đang bị buộc đổi mật khẩu. */
    profile: async (): Promise<ApiResult<StudentProfile>> => {
      const result = await client.request<StudentProfileWire>(STUDENT_ENDPOINTS.profile);
      return { data: toStudentProfile(result.data), message: result.message };
    },

    /** Đổi mật khẩu: máy chủ tắt cờ buộc đổi và trả access token mới (token cũ hết dùng) kèm hồ sơ. */
    changePassword: async (body: StudentChangePasswordBody) =>
      toLoginResult(await client.request<StudentSessionWire>(STUDENT_ENDPOINTS.password, { method: 'PUT', body })),

    /** Lớp của em. Máy chủ từ chối (403) khi em còn phải đổi mật khẩu. */
    classroom: () => client.request<StudentClassDetail>(STUDENT_ENDPOINTS.class),

    /**
     * Mở bài học bằng mã bài học hoặc mã bài kiểm tra (đã chuẩn hóa). Mã bài kiểm tra trả bài học chứa bài đó kèm `focusQuizId`. Mã sai, bài chưa xuất bản
     * hoặc không thuộc lớp của em đều trả cùng một câu 404 và tính vào giới hạn nhập sai (429 khi vượt). Bài khóa vì chưa học xong bài trước
     * hoặc chưa tới giờ mở trả 422 (`isLessonGateError`), không tính là nhập sai.
     */
    lessonByCode: (code: string) => client.request<StudentLesson>(STUDENT_ENDPOINTS.lesson(code)),

    /** Cấp 1: ghi em đã học xong bài (bước Nhận thẻ); thẻ di sản của bài vào album. Mã sai như `lessonByCode`. */
    completeLesson: (code: string) => client.request<LessonCompletion>(STUDENT_ENDPOINTS.lessonComplete(code), { method: 'POST' }),

    /** Cấp 1: tối đa 3 câu ôn của bài trước cho bước Nhớ lại. Mã sai như `lessonByCode`. */
    lessonRecall: (code: string) => client.request<StudentRecall>(STUDENT_ENDPOINTS.lessonRecall(code)),

    /** Thông báo của em, mới nhất trước, kèm số chưa đọc. */
    notifications: (page = 1, pageSize = 30) =>
      client.request<StudentNotificationPage>(`${STUDENT_ENDPOINTS.notifications}?page=${page}&pageSize=${pageSize}`),

    markNotificationRead: (id: number) => client.request<unknown>(STUDENT_ENDPOINTS.notificationRead(id), { method: 'POST' }),

    markAllNotificationsRead: () => client.request<unknown>(STUDENT_ENDPOINTS.notificationsReadAll, { method: 'POST' }),

    /** Làm bài kiểm tra, kết quả, lịch sử, tiến độ và trang học của em. */
    ...createAttemptsApi(client),

    /** Gợi ý cho em: ở trang học và ở kết quả của một lượt. */
    ...createStudentRecommendationsApi(client),
  };
}

export type StudentApi = ReturnType<typeof createStudentApi>;
