import type { CurriculumTopic, CurriculumTopicRef } from '@dsvhvn/dung-chung/api';
import { useQueries, useQuery } from '@tanstack/react-query';
import { teacherCurriculumApi } from '../../lib/api/curriculumEndpoints';
import { queryKeys } from '../../lib/api/queryKeys';
import { useGradeCatalog } from './gradeSubjects';

// Hàm dùng chung của phần chủ đề chương trình ở khu giáo viên (ô chọn, bộ lọc, nhãn). Chủ đề thuộc một môn học của khối.

const loadTopics = (gradeSubjectId: number) => teacherCurriculumApi.list(gradeSubjectId).then((r) => r.data.items);

/** Danh sách chủ đề đang dùng của một môn học của khối; chưa chọn (null) thì không gọi. */
export function useGradeSubjectTopics(gradeSubjectId: number | null) {
  return useQuery({
    queryKey: queryKeys.teacherTopicList(gradeSubjectId ?? 0),
    queryFn: () => loadTopics(gradeSubjectId ?? 0),
    enabled: gradeSubjectId !== null && gradeSubjectId > 0,
    staleTime: 10 * 60_000,
  });
}

/**
 * Chủ đề đang dùng của mọi môn của một khối (bộ lọc của thư viện bài mẫu theo khối): tra môn của khối trong danh mục rồi tải chủ đề
 * của từng môn; chưa biết khối (null) thì không gọi. Trả về danh sách gộp theo thứ tự môn.
 */
export function useGradeTopics(grade: number | null): { data: CurriculumTopic[] | undefined } {
  const catalog = useGradeCatalog();
  const ids =
    grade === null ? [] : (catalog.data?.find((g) => g.id === grade)?.subjects ?? []).filter((s) => s.isActive && s.subjectIsActive).map((s) => s.id);
  const results = useQueries({
    queries: ids.map((id) => ({ queryKey: queryKeys.teacherTopicList(id), queryFn: () => loadTopics(id), staleTime: 10 * 60_000 })),
  });
  if (grade === null || !catalog.data || results.some((r) => !r.data)) return { data: undefined };
  return { data: results.flatMap((r) => r.data ?? []) };
}

/** Nhãn của một chủ đề trong ô chọn: nội dung kèm số di sản, hoặc lời nhắc chọn tỉnh với chủ đề địa phương. */
export function topicOptionLabel(topic: CurriculumTopic): string {
  return topic.localProvince ? `${topic.title} (chọn theo tỉnh của trường)` : `${topic.title} · ${topic.heritageCount} di sản`;
}

/** Chữ của một nhãn chủ đề: "Chủ đề lớn: Nội dung"; `showGrade` thêm "Lớp N" khi nhãn không nằm cạnh thông tin khối. */
export function topicLabelOf(topic: CurriculumTopicRef, showGrade = false): string {
  const text = `${topic.groupTitle}: ${topic.title}`;
  return showGrade ? `Lớp ${topic.grade} · ${text}` : text;
}
