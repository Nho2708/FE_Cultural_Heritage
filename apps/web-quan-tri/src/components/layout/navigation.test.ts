import { describe, expect, it } from 'vitest';
import { SCREENS } from '../../access/screens';
import { adminNav, flattenNav, schoolNav, teacherNav, type NavGroup } from './navigation';

// Thanh bên gom theo mô-đun hội đồng nêu, theo từng vai trò; nhóm không có mục nào thì ẩn; gom nhóm không đổi đường dẫn.

const shape = (groups: NavGroup[]) => groups.map((g) => [g.title, g.items.map((i) => i.label)]);

describe('thanh bên gom theo mô-đun', () => {
  it('quản trị hệ thống: mục chung đứng đầu, rồi Di sản; Môn học và bài học; Lớp học, học và thi; Trường và gói dịch vụ', () => {
    expect(shape(adminNav('ADMIN'))).toEqual([
      [null, ['Tổng quan', 'Nhật ký']],
      ['Di sản', ['Di sản', 'Thẩm định', 'Dựng mô hình 3D', 'Bản dịch', 'Khách tham quan']],
      ['Môn học và bài học', ['Khối và môn học', 'Chủ đề chương trình', 'Thư viện bài mẫu']],
      ['Lớp học, học và thi', ['Câu hỏi']],
      ['Trường và gói dịch vụ', ['Trường', 'Gói dịch vụ']],
    ]);
  });

  it('quản trị trường: không có nhóm Di sản; Năm học, Lớp và phân công nằm ở nhóm Lớp học, học và thi', () => {
    expect(shape(schoolNav('ORG_ADMIN'))).toEqual([
      [null, ['Tổng quan']],
      ['Môn học và bài học', ['Thư viện bài mẫu']],
      ['Lớp học, học và thi', ['Năm học', 'Lớp và phân công']],
      ['Trường và gói dịch vụ', ['Trường', 'Giáo viên', 'Gói đã mua']],
    ]);
  });

  it('giáo viên: chỉ hai nhóm, không có nhóm đầu không tiêu đề', () => {
    expect(shape(teacherNav('TEACHER'))).toEqual([
      ['Môn học và bài học', ['Bài học', 'Kế hoạch dạy học', 'Thư viện bài mẫu']],
      ['Lớp học, học và thi', ['Lớp học', 'Ngân hàng câu hỏi', 'Bài kiểm tra']],
    ]);
  });

  it('vai trò không mở được thì không có mục nào; đường dẫn vẫn lấy từ bảng màn hình', () => {
    expect(adminNav('TEACHER')).toEqual([]);
    expect(teacherNav(null)).toEqual([]);
    const paths = new Set(SCREENS.map((s) => s.path));
    for (const item of [...flattenNav(adminNav('ADMIN')), ...flattenNav(schoolNav('ORG_ADMIN')), ...flattenNav(teacherNav('TEACHER'))]) {
      expect(paths.has(item.to as never)).toBe(true);
    }
    expect(flattenNav(adminNav('ADMIN')).find((i) => i.label === 'Khối và môn học')?.to).toBe('/quan-tri/khoi-va-mon-hoc');
    expect(flattenNav(schoolNav('ORG_ADMIN')).find((i) => i.label === 'Năm học')?.to).toBe('/truong/nam-hoc');
  });
});
