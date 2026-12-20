import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { envelope, heritageDetailOf, heritageEventOf, heritageReferenceOf, heritageTimelineOf, mockApi, userOf } from '../../test/fixtures';
import { eventStateOf, verificationOf, verificationSummaryOf } from '../../test/reconstructionFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Thẩm định sự kiện ở tab Dòng thời gian của Biên tập di sản: nhãn thẩm định mỗi sự kiện, hộp "Thẩm định" (kiểm theo quy tắc của máy chủ, gửi đúng thân,
// lỗi của máy chủ dưới ô), lịch sử chỉ đọc, câu từ chối khi xóa sự kiện đang là căn cứ của hồ sơ dựng 3D.

const PATH = '/quan-tri/di-san/1?tab=dong-thoi-gian';

const detail = heritageDetailOf({
  timelines: [
    heritageTimelineOf(10, {
      events: [heritageEventOf(101, 10, { name: 'Xây Ngọ Môn' }), heritageEventOf(102, 10, { name: 'Trùng tu' }), heritageEventOf(103, 10, { name: 'Hỏa hoạn' })],
    }),
  ],
  references: [heritageReferenceOf(3, { title: 'Đại Nam thực lục' }), heritageReferenceOf(4, { title: 'Hồ sơ UNESCO' })],
});

function api(extra?: Parameters<typeof mockApi>[0]) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('ADMIN') });
      if (call.path === '/admin/provinces') return envelope(200, { data: [] });
      if (call.path === '/admin/heritages/1' && call.method === 'GET') return envelope(200, { data: detail });
      if (call.path === '/admin/heritages/1/event-verifications') {
        return envelope(200, {
          data: [
            eventStateOf(101, { eventName: 'Xây Ngọ Môn', latest: verificationSummaryOf('CONFIRMED'), verificationCount: 1, reconstructionCount: 1 }),
            eventStateOf(102, { eventName: 'Trùng tu', latest: verificationSummaryOf('REJECTED') }),
            eventStateOf(103, { eventName: 'Hỏa hoạn' }),
          ],
        });
      }
      if (call.path === '/admin/events/103/verifications' && call.method === 'GET') {
        return envelope(200, {
          data: [verificationOf(9, { eventId: 103, references: [{ id: 3, title: 'Đại Nam thực lục', url: null, sourceType: 'BOOK' }] })],
        });
      }
      return undefined;
    },
  );
}

const rowOf = (name: string) => screen.getByText(name).closest('li')!;

describe('Thẩm định sự kiện ở tab Dòng thời gian', () => {
  it('mỗi sự kiện có nhãn thẩm định mới nhất hoặc "Chưa thẩm định"', async () => {
    signInAs('ADMIN');
    api();
    renderApp(PATH);

    await screen.findByText('Xây Ngọ Môn');
    await waitFor(() => expect(within(rowOf('Xây Ngọ Môn')).getByText('Đã xác nhận')).toBeInTheDocument());
    expect(within(rowOf('Trùng tu')).getByText('Không xác nhận')).toBeInTheDocument();
    // Sự kiện "Không xác nhận" bị ẩn với khách: báo ở dòng và ở đầu tab.
    expect(within(rowOf('Trùng tu')).getByText('Đang ẩn với khách')).toBeInTheDocument();
    expect(within(rowOf('Hỏa hoạn')).queryByText('Đang ẩn với khách')).not.toBeInTheDocument();
    expect(screen.getByText(/^1 sự kiện có kết quả thẩm định "Không xác nhận" đang bị ẩn với khách/)).toBeInTheDocument();
    expect(within(rowOf('Hỏa hoạn')).getByText('Chưa thẩm định')).toBeInTheDocument();
    expect(within(rowOf('Xây Ngọ Môn')).getByTitle('Đang là căn cứ của hồ sơ dựng 3D')).toBeInTheDocument();
  });

  it('kiểm biểu mẫu: xác nhận cần nguồn, kết quả khác cần ghi chú; gửi đúng thân và hiện lịch sử', async () => {
    signInAs('ADMIN');
    const calls = api((call) =>
      call.path === '/admin/events/103/verifications' && call.method === 'POST'
        ? envelope(201, { data: verificationOf(10), message: 'Ghi kết quả thẩm định thành công.' })
        : undefined,
    );
    const user = userEvent.setup();
    renderApp(PATH);

    await user.click(await screen.findByRole('button', { name: 'Thẩm định sự kiện Hỏa hoạn' }));
    const dialog = await screen.findByRole('dialog', { name: 'Thẩm định sự kiện Hỏa hoạn' });
    // Lịch sử chỉ đọc
    expect(await within(dialog).findByText('TS. Trần Thị Hoa')).toBeInTheDocument();
    expect(within(dialog).getByText('Thiếu bản đồ thời Nguyễn.')).toBeInTheDocument();
    expect(within(dialog).getByText('Đối chiếu: Đại Nam thực lục')).toBeInTheDocument();

    await user.selectOptions(within(dialog).getByLabelText('Kết quả *'), 'CONFIRMED');
    await user.click(within(dialog).getByRole('button', { name: 'Ghi kết quả thẩm định' }));
    expect(within(dialog).getByText('Vui lòng nhập người thẩm định.')).toBeInTheDocument();
    expect(within(dialog).getByText('Vui lòng nhập ít nhất một nguồn đối chiếu để xác nhận sự kiện.')).toBeInTheDocument();

    await user.selectOptions(within(dialog).getByLabelText('Kết quả *'), 'REJECTED');
    await user.type(within(dialog).getByLabelText('Người thẩm định *'), 'PGS. Nguyễn Văn Kiên');
    await user.click(within(dialog).getByRole('button', { name: 'Ghi kết quả thẩm định' }));
    expect(within(dialog).getByText('Vui lòng nhập ghi chú (lý do không xác nhận hoặc nguồn còn thiếu).')).toBeInTheDocument();

    await user.selectOptions(within(dialog).getByLabelText('Kết quả *'), 'CONFIRMED');
    await user.click(within(dialog).getByLabelText('Hồ sơ UNESCO · Website'));
    await user.click(within(dialog).getByRole('button', { name: 'Ghi kết quả thẩm định' }));

    expect(await screen.findByText('Ghi kết quả thẩm định thành công.')).toBeInTheDocument();
    const post = calls.find((c) => c.method === 'POST' && c.path === '/admin/events/103/verifications');
    expect(post?.body).toEqual({ reviewerName: 'PGS. Nguyễn Văn Kiên', result: 'CONFIRMED', note: null, verifiedAt: null, referenceIds: [4] });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Thẩm định sự kiện Hỏa hoạn' })).not.toBeInTheDocument());
  });

  it('lỗi theo trường của máy chủ hiện dưới ô', async () => {
    signInAs('ADMIN');
    api((call) =>
      call.path === '/admin/events/103/verifications' && call.method === 'POST'
        ? envelope(400, {
            errorCode: 'VALIDATION_ERROR',
            message: 'Dữ liệu không hợp lệ.',
            errors: { referenceIds: 'Nguồn đối chiếu không hợp lệ: chỉ chọn nguồn tham chiếu của chính di sản này.' },
          })
        : undefined,
    );
    const user = userEvent.setup();
    renderApp(PATH);

    await user.click(await screen.findByRole('button', { name: 'Thẩm định sự kiện Hỏa hoạn' }));
    const dialog = await screen.findByRole('dialog', { name: 'Thẩm định sự kiện Hỏa hoạn' });
    await user.type(within(dialog).getByLabelText('Người thẩm định *'), 'TS. Lê Minh');
    await user.selectOptions(within(dialog).getByLabelText('Kết quả *'), 'CONFIRMED');
    await user.click(within(dialog).getByLabelText('Đại Nam thực lục · Website'));
    await user.click(within(dialog).getByRole('button', { name: 'Ghi kết quả thẩm định' }));
    expect(await within(dialog).findByText('Nguồn đối chiếu không hợp lệ: chỉ chọn nguồn tham chiếu của chính di sản này.')).toBeInTheDocument();
  });

  it('xóa sự kiện đang là căn cứ của hồ sơ dựng 3D: hiện câu từ chối của máy chủ', async () => {
    signInAs('ADMIN');
    const refusal =
      'Không thể xóa sự kiện. Sự kiện đang là căn cứ của hồ sơ dựng 3D "Dựng lại Ngọ Môn". Hãy gỡ sự kiện khỏi hồ sơ hoặc xóa hồ sơ trước.';
    api((call) => (call.path === '/admin/events/101' && call.method === 'DELETE' ? envelope(422, { errorCode: 'BLOCKED', message: refusal }) : undefined));
    const user = userEvent.setup();
    renderApp(PATH);

    await user.click(await screen.findByRole('button', { name: 'Xóa sự kiện Xây Ngọ Môn' }));
    const confirm = await screen.findByRole('dialog', { name: 'Xóa sự kiện' });
    await user.click(within(confirm).getByRole('button', { name: 'Xóa sự kiện' }));
    expect(await screen.findByText(refusal)).toBeInTheDocument();
  });
});
