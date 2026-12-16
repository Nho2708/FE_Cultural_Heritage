import { describe, expect, it } from 'vitest';
import { adminTopicOf, gradeCatalogOf, gradeSubjectItemOf } from '../../test/curriculumFixtures';
import {
  EMPTY_TOPIC,
  TOPIC_LIMITS,
  defaultGradeSubjectId,
  gradeSubjectOptions,
  topicBody,
  topicValuesOf,
  validateTopic,
  type TopicValues,
} from './topicForm';

const valid: TopicValues = {
  gradeSubjectId: '7',
  groupTitle: 'Đồng bằng Bắc Bộ',
  title: 'Thăng Long - Hà Nội',
  description: '',
  sortOrder: '9',
  sourceUrl: '',
  localProvince: false,
};

describe('biểu mẫu chủ đề chương trình', () => {
  it('biểu mẫu trống báo thiếu môn học của khối, chủ đề lớn, nội dung, thứ tự', () => {
    expect(Object.keys(validateTopic(EMPTY_TOPIC)).sort()).toEqual(['gradeSubjectId', 'groupTitle', 'sortOrder', 'title']);
    expect(validateTopic(EMPTY_TOPIC).gradeSubjectId).toBe('Vui lòng nhập môn học của khối.');
  });

  it('biểu mẫu hợp lệ không có lỗi', () => {
    expect(validateTopic(valid)).toEqual({});
  });

  it('thứ tự không phải số nguyên, độ dài vượt cột, đường dẫn nguồn sai đều bị báo', () => {
    const errors = validateTopic({
      ...valid,
      sortOrder: '1.5',
      title: 'x'.repeat(TOPIC_LIMITS.title + 1),
      description: 'y'.repeat(TOPIC_LIMITS.description + 1),
      sourceUrl: 'ftp://nguon',
    });
    expect(Object.keys(errors).sort()).toEqual(['description', 'sortOrder', 'sourceUrl', 'title']);
    expect(validateTopic({ ...valid, sourceUrl: 'https://hoatieu.vn/chuong-trinh' })).toEqual({});
  });

  it('thân gửi lên gửi mã môn học của khối (không gửi môn, khối), cắt khoảng trắng, ô trống thành null', () => {
    expect(topicBody({ ...valid, groupTitle: ' Đồng bằng Bắc Bộ ', description: '   ', localProvince: true })).toEqual({
      gradeSubjectId: 7,
      groupTitle: 'Đồng bằng Bắc Bộ',
      title: 'Thăng Long - Hà Nội',
      description: null,
      localProvince: true,
      sortOrder: 9,
      sourceUrl: null,
    });
  });

  it('giá trị điền sẵn khi sửa lấy từ chủ đề', () => {
    expect(topicValuesOf(adminTopicOf(9, { grade: 7, description: 'Mô tả.', sourceUrl: 'https://nguon.test', sortOrder: 4 }))).toEqual({
      gradeSubjectId: '7',
      groupTitle: 'Đồng bằng Bắc Bộ',
      title: 'Thăng Long - Hà Nội',
      description: 'Mô tả.',
      sortOrder: '4',
      sourceUrl: 'https://nguon.test',
      localProvince: false,
    });
  });

  it('ô Môn học của khối: chỉ khối 6-12, chỉ môn và liên kết đang dùng; khi sửa giữ được môn học của khối đang ngừng', () => {
    const catalog = gradeCatalogOf({
      8: [gradeSubjectItemOf(40, { subjectId: 9, subjectName: 'Giáo dục địa phương' })],
      9: [gradeSubjectItemOf(41, { subjectId: 9, subjectName: 'Giáo dục địa phương', isActive: false })],
      10: [gradeSubjectItemOf(42, { subjectId: 10, subjectName: 'Môn đang ngừng', subjectIsActive: false })],
    });
    const options = gradeSubjectOptions(catalog);
    expect(options.map((o) => o.label)).toEqual([
      'Khối 6 · Lịch sử và Địa lí',
      'Khối 7 · Lịch sử và Địa lí',
      'Khối 8 · Lịch sử và Địa lí',
      'Khối 8 · Giáo dục địa phương',
      'Khối 9 · Lịch sử và Địa lí',
      'Khối 10 · Lịch sử',
      'Khối 11 · Lịch sử',
      'Khối 12 · Lịch sử',
    ]);
    expect(options[0]?.value).toBe('6');

    const kept = gradeSubjectOptions(catalog, adminTopicOf(5, { grade: 9, gradeSubjectId: 41, subject: 'Giáo dục địa phương' }));
    expect(kept.at(-1)).toEqual({ value: '41', label: 'Khối 9 · Giáo dục địa phương (đang ngừng)' });
  });

  it('môn học của khối chọn sẵn khi thêm: môn đang lọc, không thì môn đầu tiên của khối đang lọc', () => {
    const catalog = gradeCatalogOf();
    expect(defaultGradeSubjectId(catalog, '8', '')).toBe('8');
    expect(defaultGradeSubjectId(catalog, '8', '40')).toBe('40');
    expect(defaultGradeSubjectId(catalog, '', '')).toBe('');
  });
});
