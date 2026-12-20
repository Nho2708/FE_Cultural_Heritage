import type {
  AssignedLesson,
  AdminLessonLibraryDetail,
  AdminLessonLibraryRow,
  AiQuota,
  LessonLibraryDetail,
  LessonLibraryItem,
  LessonSampleInfo,
  RewriteSectionResult,
  LessonDetail,
  LessonDraft,
  LessonFrame,
  LessonMaterials,
  LessonRow,
  LessonSection,
  SchoolLevel,
  StudentHeritageCard,
  StudentLesson,
  StudentQuiz,
  StudentSection,
} from '@dsvhvn/dung-chung/api';

// Dữ liệu mẫu của luồng Bài học theo cấp, dựng theo dạng máy chủ trả.

const FRAMES: Record<SchoolLevel, LessonFrame> = {
  1: {
    level: 1,
    name: 'Cấp 1',
    minWords: 150,
    maxWords: 250,
    shortWords: 150,
    mediumWords: 200,
    detailedWords: 250,
    allowedTypes: ['STORY', 'IMAGE'],
    layout: 'STEP_BY_STEP',
    sequentialFlow: true,
    flow: [
      { key: 'LISTEN_STORY', label: 'Nghe chuyện' },
      { key: 'VIEW_IMAGES', label: 'Xem hình' },
      { key: 'PLAY', label: 'Chơi' },
      { key: 'EARN_STARS', label: 'Nhận sao' },
    ],
  },
  2: {
    level: 2,
    name: 'Cấp 2',
    minWords: 300,
    maxWords: 500,
    shortWords: 300,
    mediumWords: 400,
    detailedWords: 500,
    allowedTypes: ['READING', 'IMAGE', 'MILESTONE'],
    layout: 'FREE_STEPS',
    sequentialFlow: false,
    flow: [
      { key: 'READ', label: 'Đọc bài' },
      { key: 'TIMELINE', label: 'Xem dòng thời gian' },
      { key: 'QUIZ', label: 'Làm bài kiểm tra' },
      { key: 'EXPLANATION', label: 'Xem giải thích' },
    ],
  },
  3: {
    level: 3,
    name: 'Cấp 3',
    minWords: 600,
    maxWords: 900,
    shortWords: 600,
    mediumWords: 750,
    detailedWords: 900,
    allowedTypes: ['READING', 'SOURCE_EXCERPT', 'MILESTONE', 'REFLECTION'],
    layout: 'DOCUMENT',
    sequentialFlow: false,
    flow: [
      { key: 'DOCUMENT', label: 'Đọc tài liệu' },
      { key: 'TIMED_QUIZ', label: 'Làm bài kiểm tra có giờ' },
      { key: 'RESULT_ANALYSIS', label: 'Xem phân tích kết quả' },
    ],
  },
};

export const frameOf = (level: SchoolLevel): LessonFrame => FRAMES[level];

export function quotaOf(overrides: Partial<AiQuota> = {}): AiQuota {
  return {
    hasEffectivePlan: true,
    planName: 'Gói Trường học',
    used: 268,
    max: 300,
    remaining: 32,
    periodStart: '2026-10-01',
    periodEnd: '2026-10-31',
    ...overrides,
  };
}

export function sectionOf(overrides: Partial<LessonSection> = {}): LessonSection {
  return {
    id: null,
    type: 'READING',
    typeLabel: 'Đoạn bài đọc',
    title: null,
    body: 'Nội dung đoạn.',
    imageUrl: null,
    image: null,
    milestoneYear: null,
    milestoneLabel: null,
    eventId: null,
    sourceCitation: null,
    sortOrder: 1,
    ...overrides,
  };
}

const SCHOOL_LEVEL_NAME: Record<SchoolLevel, string> = {
  1: 'Cấp 1 (Tiểu học)',
  2: 'Cấp 2 (Trung học cơ sở)',
  3: 'Cấp 3 (Trung học phổ thông)',
};

/** Một lần giao bài cho lớp (mặc định lớp 7A1, năm học 2026-2027, mở ngay). */
export function assignedOf(id: number, overrides: Partial<AssignedLesson> = {}): AssignedLesson {
  return {
    id,
    plannedLessonId: 100 + id,
    teachingPlanId: 9,
    lessonId: 5,
    classId: 1,
    className: '7A1',
    grade: 7,
    schoolYearId: 31,
    schoolYearName: '2026-2027',
    accessCode: null,
    accessPath: null,
    openAt: null,
    dueAt: null,
    assignedBy: 1,
    assignedByName: 'Trần Văn Bình',
    assignedAt: '2026-10-05T03:00:00Z',
    notifiedAt: null,
    studentCount: 3,
    openedCount: 0,
    canManage: true,
    ...overrides,
  };
}

/**
 * Chi tiết bài học. Như máy chủ: bài giao đúng một lớp thì `classId`, `className`, `accessCode` có giá trị và `assignments` có đúng lần giao đó
 * (tự dựng từ ba trường này khi không truyền `assignments`); `classId: null` là bài chưa giao lớp nào.
 */
export function lessonOf(overrides: Partial<LessonDetail> & { level?: SchoolLevel } = {}): LessonDetail {
  const { level = 2, ...rest } = overrides;
  const grade = rest.grade ?? (level === 1 ? 4 : level === 3 ? 10 : 7);
  const classId = rest.classId === undefined ? 1 : rest.classId;
  const className = rest.className === undefined ? (level === 1 ? '4B1' : level === 3 ? '10A1' : '7A1') : rest.className;
  const assignments =
    rest.assignments ??
    (classId === null ? [] : [assignedOf(1, { lessonId: rest.id ?? 5, classId, className, grade, accessCode: rest.accessCode ?? null })]);
  return {
    id: 5,
    title: 'Ngọ Môn và Kinh thành Huế',
    schoolLevel: level,
    schoolLevelName: SCHOOL_LEVEL_NAME[level],
    status: 'DRAFT',
    accessCode: null,
    accessPath: null,
    summary: 'Kinh thành Huế được xây dựng từ năm 1805.',
    keyPoints: ['Kinh thành Huế khởi công năm 1805.'],
    sections: [],
    heritages: [{ id: 11, slug: 'quan-the-co-do-hue', name: 'Quần thể di tích Cố đô Huế', thumbnailUrl: null, status: 'PUBLISHED' }],
    gradeSubjectId: grade,
    subjectName: level === 3 ? 'Lịch sử' : 'Lịch sử và Địa lí',
    curriculumTopicId: null,
    frame: FRAMES[level],
    wordCount: 8,
    readiness: { isReady: false, missing: [], warnings: [] },
    quizCount: 0,
    aiQuota: quotaOf(),
    createdAt: '2026-10-05T01:00:00Z',
    updatedAt: '2026-10-05T02:00:00Z',
    ...rest,
    classId,
    className,
    grade,
    assignments,
  };
}

export function lessonRowOf(id: number, overrides: Partial<LessonRow> = {}): LessonRow {
  return {
    id,
    title: `Bài học số ${id}`,
    classId: 1,
    className: '7A1',
    grade: 7,
    schoolLevel: 2,
    status: 'DRAFT',
    accessCode: null,
    heritages: [{ id: 11, slug: 'quan-the-co-do-hue', name: 'Quần thể di tích Cố đô Huế', thumbnailUrl: null, status: 'PUBLISHED' }],
    quizCount: 0,
    difficulty: null,
    difficultyLabel: 'Chưa có bài kiểm tra',
    gradeSubjectId: overrides.grade ?? 7,
    subjectName: 'Lịch sử và Địa lí',
    curriculumTopicId: null,
    createdAt: '2026-10-05T01:00:00Z',
    updatedAt: '2026-10-05T02:00:00Z',
    ...overrides,
    // Như máy chủ: lớp duy nhất đã giao cũng nằm trong `assignments` (tự dựng khi không truyền).
    assignments:
      overrides.assignments ??
      (overrides.classId === null ? [] : [{ id: id * 10, classId: overrides.classId ?? 1, className: overrides.className ?? '7A1', accessCode: overrides.accessCode ?? null }]),
  };
}

export function draftOf(overrides: Partial<LessonDraft> = {}): LessonDraft {
  return {
    generationId: 9,
    level: 2,
    length: 'MEDIUM',
    lengthLabel: 'Vừa',
    summary: 'Bản nháp do AI soạn.',
    keyPoints: ['Ý một.', 'Ý hai.', 'Ý ba.'],
    sections: [
      sectionOf({ type: 'MILESTONE', title: '1805', body: 'Khởi công xây Kinh thành.', milestoneYear: 1805, milestoneLabel: '1805', sortOrder: 1 }),
    ],
    wordCount: 5,
    warnings: [],
    model: 'simulated-v1',
    aiQuota: quotaOf({ used: 269, remaining: 31 }),
    message: 'Đã soạn bản nháp nội dung bài cấp 2. Hãy kiểm tra độ chính xác trước khi dùng.',
    ...overrides,
  };
}

export function materialsOf(overrides: Partial<LessonMaterials> = {}): LessonMaterials {
  return {
    images: [
      {
        mediaId: 1,
        url: 'https://anh.test/ngo-mon.jpg',
        caption: 'Ngọ Môn nhìn từ phía nam.',
        credit: 'Quần thể di tích Cố đô Huế',
        author: null,
        license: 'CC BY-SA',
        source: null,
        heritageId: 11,
        heritageName: 'Quần thể di tích Cố đô Huế',
        eventId: null,
      },
    ],
    events: [
      { eventId: 21, heritageId: 11, heritageName: 'Quần thể di tích Cố đô Huế', phaseName: 'Nhà Nguyễn', name: 'Khởi công xây Kinh thành', startYear: 1805, dateLabel: '1805' },
    ],
    ...overrides,
  };
}

// Bài học như học sinh của lớp nhận (kết quả của "Xem như học sinh"), đã lọc theo khung của cấp.

const STUDENT_FLOW: Record<SchoolLevel, StudentLesson['layout']> = {
  1: {
    layout: 'STEP_BY_STEP',
    sequentialFlow: true,
    steps: [
      { key: 'LISTEN_STORY', label: 'Nghe chuyện' },
      { key: 'VIEW_IMAGES', label: 'Xem hình' },
      { key: 'PLAY', label: 'Chơi' },
      { key: 'EARN_STARS', label: 'Nhận sao' },
    ],
  },
  2: {
    layout: 'FREE_STEPS',
    sequentialFlow: false,
    steps: [
      { key: 'READ', label: 'Đọc bài' },
      { key: 'TIMELINE', label: 'Xem dòng thời gian' },
      { key: 'QUIZ', label: 'Làm bài kiểm tra' },
      { key: 'EXPLANATION', label: 'Xem giải thích' },
    ],
  },
  3: {
    layout: 'DOCUMENT',
    sequentialFlow: false,
    steps: [
      { key: 'DOCUMENT', label: 'Đọc tài liệu' },
      { key: 'TIMED_QUIZ', label: 'Làm bài kiểm tra có giờ' },
      { key: 'RESULT_ANALYSIS', label: 'Xem phân tích kết quả' },
    ],
  },
};

export function studentSectionOf(overrides: Partial<StudentSection> = {}): StudentSection {
  return {
    type: 'READING',
    title: null,
    body: 'Nội dung.',
    imageUrl: null,
    image: null,
    milestoneYear: null,
    milestoneLabel: null,
    eventId: null,
    sourceCitation: null,
    sortOrder: 1,
    ...overrides,
  };
}

export const heritageCardOf = (overrides: Partial<StudentHeritageCard> = {}): StudentHeritageCard => ({
  id: 11,
  slug: 'quan-the-co-do-hue',
  name: 'Quần thể di tích Cố đô Huế',
  shortDescription: null,
  thumbnailUrl: null,
  provinceName: 'Thành phố Huế',
  latitude: 16.46,
  longitude: 107.58,
  hasTimeline: true,
  ...overrides,
});

export const quizOf = (id: number, overrides: Partial<StudentQuiz> = {}): StudentQuiz => ({
  id,
  name: `Kiểm tra số ${id}`,
  description: null,
  openAt: null,
  closeAt: '2026-10-30T10:00:00Z',
  timeLimitMinutes: 15,
  questionCount: 10,
  state: 'OPEN',
  stateLabel: 'Đang mở',
  ...overrides,
});

export function studentLessonOf(level: SchoolLevel, overrides: Partial<StudentLesson> = {}): StudentLesson {
  return {
    id: 5,
    accessCode: 'BH7F3K2Q',
    title: 'Ngọ Môn và Kinh thành Huế',
    className: level === 1 ? '4A1' : level === 3 ? '10A1' : '7A1',
    teacherName: 'Trần Văn Bình',
    schoolLevel: level,
    schoolLevelName: `Cấp ${level}`,
    layout: STUDENT_FLOW[level],
    summary: 'Kinh thành Huế được xây dựng từ năm 1805.\nNgọ Môn là cổng chính phía nam.',
    keyPoints: ['Kinh thành Huế khởi công năm 1805.', 'Ngọ Môn là cổng chính.'],
    sections: [],
    heritages: [heritageCardOf()],
    quizzes: [],
    ...overrides,
  };
}

// Thư viện bài mẫu và viết lại một phần bằng AI.

export function sampleOf(overrides: Partial<LessonSampleInfo> = {}): LessonSampleInfo {
  return { status: 'PENDING', requestedAt: '2026-11-10T01:00:00Z', reviewedAt: null, note: null, useCount: 0, ...overrides };
}

export function rewriteOf(overrides: Partial<RewriteSectionResult> = {}): RewriteSectionResult {
  return {
    generationId: 31,
    sectionType: 'READING',
    text: 'Bản viết lại ngắn gọn hơn.',
    title: null,
    warnings: [],
    model: 'simulated-v1',
    aiQuota: quotaOf({ used: 269, remaining: 31 }),
    message: 'Đã viết lại phần. Còn 31 lượt AI trong kỳ.',
    ...overrides,
  };
}

export function libraryItemOf(id: number, overrides: Partial<LessonLibraryItem> = {}): LessonLibraryItem {
  return {
    id,
    title: `Bài mẫu số ${id}`,
    schoolLevel: 2,
    grade: 7,
    heritages: [{ id: 11, slug: 'quan-the-co-do-hue', name: 'Quần thể di tích Cố đô Huế', thumbnailUrl: null }],
    summaryExcerpt: 'Kinh thành Huế được xây dựng từ năm 1805.',
    sectionCount: 4,
    quizCount: 1,
    authorName: 'Trần Văn Bình',
    schoolName: 'Trường THCS Nguyễn Du',
    useCount: 3,
    approvedAt: '2026-11-09T01:00:00Z',
    isMine: false,
    ...overrides,
  };
}

export function libraryDetailOf(id: number, overrides: Partial<LessonLibraryDetail> = {}): LessonLibraryDetail {
  return {
    item: libraryItemOf(id),
    lesson: studentLessonOf(2, { id, accessCode: '', sections: [studentSectionOf({ type: 'READING', body: 'Nội dung bài mẫu.' })] }),
    quizzes: [{ title: 'Kiểm tra 15 phút', questionCount: 10 }],
    ...overrides,
  };
}

export function adminLibraryRowOf(id: number, overrides: Partial<AdminLessonLibraryRow> = {}): AdminLessonLibraryRow {
  return {
    id,
    title: `Bài chờ duyệt số ${id}`,
    schoolLevel: 2,
    grade: 7,
    heritages: [{ id: 11, slug: 'quan-the-co-do-hue', name: 'Quần thể di tích Cố đô Huế', thumbnailUrl: null }],
    authorName: 'Trần Văn Bình',
    schoolName: 'Trường THCS Nguyễn Du',
    status: 'PENDING',
    requestedAt: '2026-11-10T01:00:00Z',
    reviewedAt: null,
    note: null,
    useCount: 0,
    ...overrides,
  };
}

export function adminLibraryDetailOf(id: number, overrides: Partial<AdminLessonLibraryDetail> = {}): AdminLessonLibraryDetail {
  return {
    item: adminLibraryRowOf(id),
    lesson: studentLessonOf(2, { id, accessCode: '', sections: [studentSectionOf({ type: 'READING', body: 'Nội dung bài chờ duyệt.' })] }),
    quizzes: [],
    ...overrides,
  };
}
