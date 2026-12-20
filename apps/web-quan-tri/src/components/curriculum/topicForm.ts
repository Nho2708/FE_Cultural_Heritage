import { MESSAGES, collectErrors, trimToNull, validateOptionalText, validateRequiredText } from '@dsvhvn/dung-chung';
import type { AdminCurriculumTopic, CurriculumTopicInput, GradeCatalogItem } from '@dsvhvn/dung-chung/api';

// Biểu mẫu chủ đề chương trình: giá trị đang gõ (toàn chữ), kiểm tra phía giao diện cùng giới hạn với cột của CSDL, và thân gửi lên.
// Môn và khối chọn chung qua "Môn học của khối" (danh mục do quản trị hệ thống quản lý ở màn hình Khối và môn học), không gõ tay.
// Máy chủ vẫn là nơi quyết định (409 khi trùng môn học của khối, chủ đề lớn, nội dung).

export type TopicField = 'gradeSubjectId' | 'groupTitle' | 'title' | 'description' | 'sortOrder' | 'sourceUrl';
export const TOPIC_FIELDS: readonly TopicField[] = ['gradeSubjectId', 'groupTitle', 'title', 'description', 'sortOrder', 'sourceUrl'];

export const TOPIC_LIMITS = { groupTitle: 255, title: 255, description: 1000, sourceUrl: 500, sortOrder: 100000 } as const;

export interface TopicValues {
  /** Mã môn học của khối (chuỗi của ô chọn); rỗng là chưa chọn. */
  gradeSubjectId: string;
  groupTitle: string;
  title: string;
  description: string;
  sortOrder: string;
  sourceUrl: string;
  localProvince: boolean;
}

export const EMPTY_TOPIC: TopicValues = {
  gradeSubjectId: '',
  groupTitle: '',
  title: '',
  description: '',
  sortOrder: '',
  sourceUrl: '',
  localProvince: false,
};

export function topicValuesOf(topic: AdminCurriculumTopic): TopicValues {
  return {
    gradeSubjectId: String(topic.gradeSubjectId),
    groupTitle: topic.groupTitle,
    title: topic.title,
    description: topic.description ?? '',
    sortOrder: String(topic.sortOrder),
    sourceUrl: topic.sourceUrl ?? '',
    localProvince: topic.localProvince,
  };
}

/** Chủ đề chương trình chỉ có ở cấp 2 và cấp 3: khối 6-12 (tiểu học không có chủ đề). */
export const TOPIC_GRADES: readonly number[] = [6, 7, 8, 9, 10, 11, 12];

export interface GradeSubjectOption {
  value: string;
  label: string;
}

const optionLabel = (grade: number, subject: string) => `Khối ${grade} · ${subject}`;

/**
 * Môn học của khối 6-12 để chọn cho chủ đề: chỉ liên kết đang dùng của môn đang dùng, theo thứ tự khối rồi thứ tự môn. Khi sửa chủ đề
 * mà môn học của khối hiện tại đã ngừng thì vẫn thêm vào để giữ được (máy chủ cho giữ liên kết cũ).
 */
export function gradeSubjectOptions(grades: readonly GradeCatalogItem[] | undefined, current?: AdminCurriculumTopic): GradeSubjectOption[] {
  const options = (grades ?? [])
    .filter((g) => TOPIC_GRADES.includes(g.id))
    .flatMap((g) => g.subjects.filter((s) => s.isActive && s.subjectIsActive).map((s) => ({ value: String(s.id), label: optionLabel(g.id, s.subjectName) })));
  if (current && !options.some((o) => o.value === String(current.gradeSubjectId))) {
    options.push({ value: String(current.gradeSubjectId), label: `${optionLabel(current.grade, current.subject)} (đang ngừng)` });
  }
  return options;
}

/** Môn học của khối chọn sẵn khi thêm chủ đề: môn đang lọc, không thì môn đang dùng đầu tiên của khối đang lọc. */
export function defaultGradeSubjectId(grades: readonly GradeCatalogItem[] | undefined, grade: string, gradeSubjectId: string): string {
  if (gradeSubjectId) return gradeSubjectId;
  const subject = grades?.find((g) => String(g.id) === grade)?.subjects.find((s) => s.isActive && s.subjectIsActive);
  return subject ? String(subject.id) : '';
}

function validateGradeSubject(value: string): string | null {
  return value.trim() === '' ? MESSAGES.required('môn học của khối') : null;
}

function validateSortOrder(value: string): string | null {
  if (value.trim() === '') return MESSAGES.required('thứ tự');
  const order = Number(value);
  return Number.isInteger(order) && order >= 0 && order <= TOPIC_LIMITS.sortOrder
    ? null
    : MESSAGES.invalid('Thứ tự', `số nguyên từ 0 đến ${TOPIC_LIMITS.sortOrder}`);
}

function validateSourceUrl(value: string): string | null {
  const text = value.trim();
  if (text === '') return null;
  if (text.length > TOPIC_LIMITS.sourceUrl) return MESSAGES.invalid('Đường dẫn nguồn', `tối đa ${TOPIC_LIMITS.sourceUrl} ký tự`);
  return /^https?:\/\/\S+$/i.test(text) ? null : MESSAGES.invalid('Đường dẫn nguồn', 'bắt đầu bằng http:// hoặc https://');
}

export function validateTopic(values: TopicValues): Partial<Record<TopicField, string>> {
  return collectErrors<TopicField>({
    gradeSubjectId: validateGradeSubject(values.gradeSubjectId),
    groupTitle: validateRequiredText(values.groupTitle, 'chủ đề lớn', 'Chủ đề lớn', TOPIC_LIMITS.groupTitle),
    title: validateRequiredText(values.title, 'nội dung chủ đề', 'Nội dung chủ đề', TOPIC_LIMITS.title),
    description: validateOptionalText(values.description, 'Mô tả', TOPIC_LIMITS.description),
    sortOrder: validateSortOrder(values.sortOrder),
    sourceUrl: validateSourceUrl(values.sourceUrl),
  });
}

export function topicBody(values: TopicValues): CurriculumTopicInput {
  return {
    gradeSubjectId: Number(values.gradeSubjectId),
    groupTitle: values.groupTitle.trim(),
    title: values.title.trim(),
    description: trimToNull(values.description),
    localProvince: values.localProvince,
    sortOrder: Number(values.sortOrder),
    sourceUrl: trimToNull(values.sourceUrl),
  };
}
