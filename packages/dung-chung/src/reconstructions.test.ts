import { describe, expect, it } from 'vitest';
import {
  stageOf,
  templateParamRows,
  templateParamsJson,
  validateMaterial,
  validateMaterialFile,
  validateVerification,
  verifiedAtBody,
  type VerificationValues,
} from './reconstructions';

// Kiểm biểu mẫu thẩm định, tư liệu và tham số khuôn mẫu của hồ sơ dựng 3D theo đúng quy tắc của máy chủ.

const NOW = new Date(2026, 11, 17, 9, 30);

function values(overrides: Partial<VerificationValues> = {}): VerificationValues {
  return { reviewerName: 'PGS. Nguyễn Văn Kiên', result: 'CONFIRMED', note: '', verifiedAt: '', referenceIds: [3], ...overrides };
}

describe('biểu mẫu thẩm định', () => {
  it('xác nhận cần ít nhất một nguồn đối chiếu; người thẩm định bắt buộc', () => {
    expect(validateVerification(values(), NOW)).toEqual({});
    expect(validateVerification(values({ referenceIds: [], reviewerName: '  ' }), NOW)).toEqual({
      reviewerName: 'Vui lòng nhập người thẩm định.',
      referenceIds: 'Vui lòng nhập ít nhất một nguồn đối chiếu để xác nhận sự kiện.',
    });
  });

  it('không xác nhận hoặc cần thêm nguồn thì bắt buộc ghi chú, không cần nguồn', () => {
    expect(validateVerification(values({ result: 'REJECTED', referenceIds: [] }), NOW).note).toBe(
      'Vui lòng nhập ghi chú (lý do không xác nhận hoặc nguồn còn thiếu).',
    );
    expect(validateVerification(values({ result: 'NEEDS_MORE_SOURCES', referenceIds: [], note: 'Thiếu bản đồ thời Nguyễn' }), NOW)).toEqual({});
  });

  it('ngày thẩm định không được sau hôm nay; hôm nay gửi trống để máy chủ lấy giờ hiện tại', () => {
    expect(validateVerification(values({ verifiedAt: '2026-12-18' }), NOW).verifiedAt).toMatch(/không được sau thời điểm hiện tại/);
    expect(verifiedAtBody('2026-12-17', NOW)).toBeNull();
    expect(verifiedAtBody('', NOW)).toBeNull();
    expect(new Date(verifiedAtBody('2026-12-01', NOW)!).getDate()).toBe(1);
  });
});

describe('tư liệu', () => {
  it('ảnh tối đa 5 MB, PDF tối đa 10 MB, định dạng khác bị từ chối', () => {
    expect(validateMaterialFile({ name: 'ban-do.png', size: 1024, type: 'image/png' })).toBeNull();
    expect(validateMaterialFile({ name: 'ban-do.png', size: 6 * 1024 * 1024, type: 'image/png' })).toMatch(/tối đa 5 MB/);
    expect(validateMaterialFile({ name: 'ban-ve.pdf', size: 9 * 1024 * 1024, type: 'application/pdf' })).toBeNull();
    expect(validateMaterialFile({ name: 'ban-ve.pdf', size: 11 * 1024 * 1024, type: 'application/pdf' })).toBe('Tệp PDF không hợp lệ: tối đa 10 MB, tệp này 11,0 MB.');
    expect(validateMaterialFile({ name: 'mo-ta.docx', size: 100, type: '' })).toMatch(/JPG, PNG hoặc WEBP/);
  });

  it('thêm bằng đường dẫn thì đường dẫn nguồn bắt buộc và phải là http(s); tải tệp thì tùy chọn', () => {
    const base = { materialType: 'MAP' as const, title: 'Bản đồ Kinh thành 1909', sourceUrl: '', sourceName: '', licenseName: '', note: '' };
    expect(validateMaterial(base, false).sourceUrl).toBe('Vui lòng nhập đường dẫn nguồn.');
    expect(validateMaterial(base, true)).toEqual({});
    expect(validateMaterial({ ...base, sourceUrl: 'ftp://x' }, false).sourceUrl).toMatch(/http:\/\/ hoặc https:\/\//);
    expect(validateMaterial({ ...base, materialType: '', title: '' }, true)).toEqual({
      materialType: 'Vui lòng nhập loại tư liệu.',
      title: 'Vui lòng nhập tên tư liệu.',
    });
  });
});

describe('tham số khuôn mẫu', () => {
  it('đọc đối tượng JSON thành dòng và ghép lại giữ kiểu số, chữ', () => {
    const rows = templateParamRows('{"roofColor":"#9e3b24","floors":3,"lit":true}');
    expect(rows).toEqual([
      { key: 'roofColor', value: '#9e3b24' },
      { key: 'floors', value: '3' },
      { key: 'lit', value: 'true' },
    ]);
    expect(templateParamsJson(rows)).toEqual({ json: '{"roofColor":"#9e3b24","floors":3,"lit":true}', error: null });
    expect(templateParamRows('[1,2]')).toEqual([]);
    expect(templateParamRows('hỏng')).toEqual([]);
  });

  it('báo lỗi khi thiếu tên hoặc trùng tên; không có dòng nào thì gửi null', () => {
    expect(templateParamsJson([{ key: '', value: '3' }]).error).toMatch(/cần có tên tham số/);
    expect(templateParamsJson([{ key: 'a', value: '1' }, { key: 'a', value: '2' }]).error).toMatch(/"a" bị lặp/);
    expect(templateParamsJson([{ key: ' ', value: '' }])).toEqual({ json: null, error: null });
  });
});

it('giai đoạn của hồ sơ theo trạng thái', () => {
  expect(stageOf('COLLECTING')).toBe('collect');
  expect(stageOf('MODELING')).toBe('model');
  expect(['REVIEWING', 'PUBLISHED', 'CANCELLED'].map((s) => stageOf(s as 'REVIEWING'))).toEqual(['review', 'review', 'review']);
});
