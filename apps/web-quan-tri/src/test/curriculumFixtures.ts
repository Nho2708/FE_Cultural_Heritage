import { envelope } from '@dsvhvn/dung-chung/testing';
import type {
  AdminCurriculumTopic,
  AdminCurriculumTopicHeritage,
  AdminSubject,
  CurriculumTopic,
  CurriculumTopicRef,
  GradeCatalogItem,
  GradeSubjectItem,
  HeritageCard,
  SchoolLevel,
} from '@dsvhvn/dung-chung/api';

// Dữ liệu mẫu của chủ đề chương trình, dựng theo dạng máy chủ trả (tên chủ đề lấy từ dữ liệu thật của lớp 4, lớp 5 và lớp 10).

/** Khối và môn học của khối đã cho (bỏ khóa không cho để mã môn học của khối tự theo khối). */
function gradeOf(overrides: Partial<CurriculumTopicRef>): Partial<CurriculumTopicRef> {
  const picked: Partial<CurriculumTopicRef> = {};
  if (overrides.grade !== undefined) picked.grade = overrides.grade;
  if (overrides.gradeSubjectId !== undefined) picked.gradeSubjectId = overrides.gradeSubjectId;
  return picked;
}

export function topicRefOf(id: number, overrides: Partial<CurriculumTopicRef> = {}): CurriculumTopicRef {
  // Môn học của khối nạp sẵn có mã bằng số khối.
  const grade = overrides.grade ?? 4;
  return { id, subject: 'Lịch sử và Địa lí', grade, gradeSubjectId: grade, groupTitle: 'Đồng bằng Bắc Bộ', title: 'Thăng Long - Hà Nội', ...overrides };
}

export function topicOf(id: number, overrides: Partial<CurriculumTopic> = {}): CurriculumTopic {
  return { ...topicRefOf(id, gradeOf(overrides)), description: null, localProvince: false, heritageCount: 5, ...overrides };
}

export function adminTopicOf(id: number, overrides: Partial<AdminCurriculumTopic> = {}): AdminCurriculumTopic {
  return { ...topicOf(id, gradeOf(overrides)), sortOrder: id, sourceUrl: null, isActive: true, ...overrides };
}

export function adminTopicHeritageOf(id: number, overrides: Partial<AdminCurriculumTopicHeritage> = {}): AdminCurriculumTopicHeritage {
  return { id, slug: `di-san-${id}`, name: `Di sản số ${id}`, provinceName: 'Thành phố Hà Nội', status: 'PUBLISHED', ...overrides };
}

export function heritageCardOf(id: number, overrides: Partial<HeritageCard> = {}): HeritageCard {
  return {
    id,
    slug: `di-san-${id}`,
    name: `Di sản số ${id}`,
    shortDescription: null,
    thumbnailUrl: null,
    provinceId: 1,
    provinceName: 'Thành phố Hà Nội',
    region: 'Bắc',
    heritageType: 'TANGIBLE',
    recognitionLevel: 'UNESCO',
    recognizedYear: 2010,
    ...overrides,
  };
}

/** Một phần chủ đề lớp 4 như máy chủ trả: hai chủ đề "Địa phương em" đứng đầu, rồi các chủ đề của hai vùng. */
export const GRADE_FOUR_TOPICS: CurriculumTopic[] = [
  topicOf(1, { groupTitle: 'Địa phương em (tỉnh, thành phố)', title: 'Thiên nhiên và con người địa phương', localProvince: true, heritageCount: 0 }),
  topicOf(2, { groupTitle: 'Địa phương em (tỉnh, thành phố)', title: 'Lịch sử và văn hoá truyền thống địa phương', localProvince: true, heritageCount: 0 }),
  topicOf(8, { groupTitle: 'Đồng bằng Bắc Bộ', title: 'Sông Hồng và văn minh sông Hồng', heritageCount: 1 }),
  topicOf(9, { groupTitle: 'Đồng bằng Bắc Bộ', title: 'Thăng Long - Hà Nội', heritageCount: 5 }),
  topicOf(13, { groupTitle: 'Bắc Trung Bộ và Nam Trung Bộ', title: 'Cố đô Huế', heritageCount: 3 }),
];

/** Môn nạp sẵn của danh mục: khối 1-3 Tự nhiên và Xã hội, 4-9 Lịch sử và Địa lí, 10-12 Lịch sử; mã môn học của khối bằng số khối. */
const SEEDED_SUBJECTS = [
  { subjectId: 1, subjectName: 'Tự nhiên và Xã hội', grades: [1, 2, 3] },
  { subjectId: 2, subjectName: 'Lịch sử và Địa lí', grades: [4, 5, 6, 7, 8, 9] },
  { subjectId: 3, subjectName: 'Lịch sử', grades: [10, 11, 12] },
];

export function gradeSubjectItemOf(id: number, overrides: Partial<GradeSubjectItem> = {}): GradeSubjectItem {
  return { id, subjectId: 2, subjectName: 'Lịch sử và Địa lí', isActive: true, subjectIsActive: true, topicCount: 3, ...overrides };
}

/** Danh mục đủ 12 khối như máy chủ trả; `extra` thêm môn cho từng khối. */
export function gradeCatalogOf(extra: Partial<Record<number, GradeSubjectItem[]>> = {}): GradeCatalogItem[] {
  return Array.from({ length: 12 }, (_, index) => {
    const grade = index + 1;
    const level = grade <= 5 ? 1 : grade <= 9 ? 2 : 3;
    const seeded = SEEDED_SUBJECTS.find((s) => s.grades.includes(grade));
    const base = seeded ? [gradeSubjectItemOf(grade, { subjectId: seeded.subjectId, subjectName: seeded.subjectName })] : [];
    return {
      id: grade,
      name: `Khối ${grade}`,
      schoolLevel: level as SchoolLevel,
      schoolLevelName: `Cấp ${level}`,
      subjects: [...base, ...(extra[grade] ?? [])],
    };
  });
}

export function adminSubjectOf(id: number, overrides: Partial<AdminSubject> = {}): AdminSubject {
  return {
    id,
    name: `Môn số ${id}`,
    isActive: true,
    sortOrder: id,
    grades: [],
    topicCount: 0,
    createdAt: '2026-12-16T01:00:00Z',
    updatedAt: null,
    ...overrides,
  };
}

/** Đường giả của danh mục khối (`GET /grades`) cho các màn hình của giáo viên; ghép vào `mockApi`. */
export function gradesRoute(call: { path: string }, catalog: GradeCatalogItem[] = gradeCatalogOf()): Response | undefined {
  return call.path.startsWith('/grades') ? envelope(200, { data: { items: catalog } }) : undefined;
}
