import type { HeritageReview } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { envelope, heritageDetailOf, mockApi, userOf } from '../../test/fixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Thẩm định di sản: hàng chờ, tab Thẩm định của Biên tập di sản (nộp, duyệt hai lượt, cấp phép giảng dạy) và khóa nút Xuất bản khi chưa đạt.

const reviewOf = (overrides: Partial<HeritageReview> = {}): HeritageReview => ({
  status: 'SUBMITTED',
  version: 1,
  submittedByName: 'Nguyễn Quang Lâm',
  submittedAt: '2026-12-27T03:00:00Z',
  canReview: true,
  problems: [],
  pendingEvents: [],
  eventCount: 2,
  entries: [],
  teachingLevels: [],
  lessonsUsing: 0,
  ...overrides,
});

function setup(review: HeritageReview, path = '/quan-tri/di-san/1?tab=tham-dinh') {
  signInAs('ADMIN');
  let current = review;
  const calls = mockApi((call) => {
    if (call.path === '/me') return envelope(200, { data: userOf('ADMIN') });
    if (call.path === '/admin/provinces') return envelope(200, { data: [] });
    if (call.path === '/admin/heritages/1') return envelope(200, { data: heritageDetailOf({ reviewStatus: current.status }) });
    if (call.path === '/admin/heritages/1/review') return envelope(200, { data: current });
    if (call.path === '/admin/heritages/1/review/decisions') {
      current = reviewOf({ entries: [{ id: 5, version: 1, reviewerName: 'Quản trị thẩm định', reviewedAt: '2026-12-27T04:00:00Z', ...(call.body as { kind: 'COPYRIGHT'; decision: 'APPROVED'; reason: null; reviewerUnit: string }) }] });
      return envelope(200, { data: current });
    }
    if (call.path === '/admin/heritages/1/teaching-levels') {
      current = { ...current, teachingLevels: (call.body as { levels: number[] }).levels };
      return envelope(200, { data: current });
    }
    if (call.path.startsWith('/admin/heritages?'))
      return envelope(200, {
        data: {
          items: [{ id: 1, name: 'Chùa Một Cột', slug: 'chua-mot-cot', thumbnailUrl: null, provinceId: 1, provinceName: 'Thành phố Hà Nội', heritageType: 'TANGIBLE', recognitionLevel: 'NATIONAL_SPECIAL', status: 'DRAFT', timelineCount: 1, mediaCount: 1, referenceCount: 1, reviewStatus: 'SUBMITTED', submittedAt: '2026-12-27T03:00:00Z', createdAt: null, updatedAt: null }],
          page: 1, pageSize: 20, totalItems: 1, totalPages: 1,
        },
      });
    return undefined;
  });
  renderApp(path);
  return calls;
}

describe('Thẩm định di sản', () => {
  it('hàng chờ mặc định lọc hồ sơ chờ thẩm định và mở thẳng tab Thẩm định', async () => {
    const calls = setup(reviewOf(), '/quan-tri/tham-dinh');
    expect(await screen.findByRole('link', { name: 'Chùa Một Cột' })).toHaveAttribute('href', '/quan-tri/di-san/1?tab=tham-dinh');
    expect(calls.some((c) => c.path.includes('reviewStatus=SUBMITTED'))).toBe(true);
  });

  it('còn sự kiện chưa thẩm định thì chưa duyệt chuyên môn được', async () => {
    setup(reviewOf({ pendingEvents: ['Dựng chùa'] }));
    const expert = await screen.findByRole('region', { name: 'Thẩm định chuyên môn' });
    expect(within(expert).getByText(/Còn 1 trong 2 sự kiện chưa thẩm định: Dựng chùa/)).toBeInTheDocument();
    expect(within(expert).getByRole('button', { name: 'Duyệt' })).toBeDisabled();
    expect(within(expert).getByRole('button', { name: 'Yêu cầu sửa' })).toBeEnabled();
  });

  it('người nộp không thấy nút duyệt, và nút Xuất bản bị khóa khi chưa đạt', async () => {
    setup(reviewOf({ canReview: false }));
    expect(await screen.findByText(/Bạn là người nộp nên không thẩm định được/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất bản' })).toBeDisabled();
  });

  it('người đã ghi một lượt được báo rõ lượt còn lại phải do quản trị khác ghi', async () => {
    setup(reviewOf({ canReview: false, alreadyReviewed: true }));
    expect(await screen.findByText(/Lượt còn lại phải do quản trị khác ghi/)).toBeInTheDocument();
    expect(screen.queryByText(/Bạn là người nộp/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument();
  });

  it('quay lại tab sau khi sửa phần khác thì đọc lại phần còn thiếu', async () => {
    const calls = setup(reviewOf({ status: null, problems: ['tọa độ'] }));
    const user = userEvent.setup();
    await screen.findByText(/Còn thiếu: tọa độ/);
    const reads = () => calls.filter((c) => c.method === 'GET' && c.path.endsWith('/review')).length;
    const before = reads();
    await user.click(screen.getByRole('tab', { name: 'Thông tin chung' }));
    await user.click(screen.getByRole('tab', { name: 'Thẩm định' }));
    await waitFor(() => expect(reads()).toBe(before + 1));
  });

  it('yêu cầu sửa phải có lý do; duyệt bản quyền gửi đúng loại, kết quả và đơn vị', async () => {
    const calls = setup(reviewOf());
    const user = userEvent.setup();
    const copyright = await screen.findByRole('region', { name: 'Thẩm định bản quyền' });
    await user.click(within(copyright).getByRole('button', { name: 'Yêu cầu sửa' }));
    let dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Đơn vị của người thẩm định'), 'Khoa Lịch sử');
    await user.click(within(dialog).getByRole('button', { name: 'Ghi kết quả' }));
    expect(await within(dialog).findByText('Vui lòng nhập lý do yêu cầu sửa hoặc từ chối.')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await user.click(within(dialog).getAllByRole('button', { name: 'Đóng' }).at(-1)!);

    await user.click(within(copyright).getByRole('button', { name: 'Duyệt' }));
    dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Đơn vị của người thẩm định'), 'Khoa Lịch sử');
    await user.click(within(dialog).getByRole('button', { name: 'Ghi kết quả' }));
    await waitFor(() => expect(within(copyright).getByText('Đạt')).toBeInTheDocument());
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ kind: 'COPYRIGHT', decision: 'APPROVED', reason: null, reviewerUnit: 'Khoa Lịch sử' });
  });

  it('chỉ chọn được cấp học khi đã đạt thẩm định', async () => {
    const calls = setup(reviewOf({ status: 'VERIFIED' }));
    const user = userEvent.setup();
    await user.click(await screen.findByRole('checkbox', { name: 'Cấp 2' }));
    await user.click(screen.getByRole('button', { name: 'Lưu cấp học' }));
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ levels: [2] }));
  });

  it('chưa đạt thẩm định thì ô cấp học bị khóa', async () => {
    setup(reviewOf());
    expect(await screen.findByRole('checkbox', { name: 'Cấp 2' })).toBeDisabled();
  });
});
