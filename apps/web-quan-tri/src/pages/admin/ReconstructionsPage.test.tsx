import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { envelope, heritageSummaryOf, mockApi, userOf, type FetchCall } from '../../test/fixtures';
import { reconstructionDetailOf, reconstructionRowOf } from '../../test/reconstructionFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Màn hình Dựng mô hình 3D: danh sách hồ sơ (tiến độ, căn cứ, dấu cần xem lại), lọc theo di sản, giai đoạn, từ khóa trên URL, lập hồ sơ rồi sang chi tiết.

const page = (items: unknown[]) => ({ items, page: 1, pageSize: 20, totalItems: items.length, totalPages: items.length ? 1 : 0 });

function api(extra?: (call: FetchCall) => Response | undefined) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('ADMIN') });
      if (call.path.startsWith('/admin/heritages?')) {
        return envelope(200, { data: page([heritageSummaryOf(1, { name: 'Quần thể di tích Cố đô Huế' }), heritageSummaryOf(2, { name: 'Hoàng thành Thăng Long' })]) });
      }
      if (call.path === '/admin/reconstructions/templates') return envelope(200, { data: [{ key: 'citadel-gate', name: 'Cổng thành' }] });
      if (call.path.startsWith('/admin/reconstructions?')) {
        return envelope(200, {
          data: page([
            reconstructionRowOf(7, { status: 'MODELING', statusLabel: 'Đang dựng', stepsDone: 2, attentionCount: 1 }),
            reconstructionRowOf(8, { title: 'Cổng thành nhà Hồ', method: 'FROM_TEMPLATE', methodLabel: 'Dựng từ khuôn mẫu kiến trúc' }),
          ]),
        });
      }
      if (call.path === '/admin/reconstructions/9' && call.method === 'GET') return envelope(200, { data: reconstructionDetailOf({ id: 9, title: 'Điện Kính Thiên' }) });
      return undefined;
    },
  );
}

describe('Dựng mô hình 3D — danh sách hồ sơ', () => {
  it('có trong nhóm Di sản của thanh bên; bảng hiện giai đoạn, tiến độ, căn cứ và dấu cần xem lại', async () => {
    signInAs('ADMIN');
    api();
    renderApp('/quan-tri/dung-mo-hinh-3d');

    expect(await screen.findByRole('heading', { level: 1, name: 'Dựng mô hình 3D' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Dựng mô hình 3D' }).length).toBeGreaterThan(0);
    const row = (await screen.findByRole('link', { name: 'Dựng lại Ngọ Môn 7' })).closest('tr')!;
    expect(within(row).getByText('Đang dựng')).toBeInTheDocument();
    expect(within(row).getByText('2/6 bước')).toBeInTheDocument();
    expect(within(row).getByText('2 sự kiện · 1 tư liệu')).toBeInTheDocument();
    expect(within(row).getByText('Cần xem lại 1 sự kiện')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'Dựng lại Ngọ Môn 7' })).toHaveAttribute('href', '/quan-tri/dung-mo-hinh-3d/7');
    const other = screen.getByRole('link', { name: 'Cổng thành nhà Hồ' }).closest('tr')!;
    expect(within(other).queryByText(/Cần xem lại/)).not.toBeInTheDocument();
  });

  it('lọc theo giai đoạn, di sản và từ khóa gửi đúng tham số', async () => {
    signInAs('ADMIN');
    const calls = api();
    const user = userEvent.setup();
    renderApp('/quan-tri/dung-mo-hinh-3d');

    await screen.findByRole('link', { name: 'Dựng lại Ngọ Môn 7' });
    await user.selectOptions(screen.getByLabelText('Giai đoạn'), 'cho-duyet');
    await waitFor(() => expect(calls.some((c) => c.path.startsWith('/admin/reconstructions?') && c.path.includes('status=REVIEWING'))).toBe(true));
    await user.selectOptions(screen.getByLabelText('Di sản'), '2');
    await waitFor(() =>
      expect(calls.some((c) => c.path.includes('heritageId=2') && c.path.includes('status=REVIEWING') && c.path.startsWith('/admin/reconstructions?'))).toBe(true),
    );
    await user.type(screen.getByLabelText('Tìm theo tên hồ sơ'), 'Ngọ Môn{Enter}');
    await waitFor(() => expect(calls.some((c) => c.path.startsWith('/admin/reconstructions?') && c.path.includes('keyword='))).toBe(true));
  });

  it('lập hồ sơ: kiểm ô bắt buộc, gửi đúng thân (khuôn mẫu chỉ khi dựng từ khuôn mẫu) rồi sang chi tiết', async () => {
    signInAs('ADMIN');
    const calls = api((call) =>
      call.path === '/admin/reconstructions' && call.method === 'POST'
        ? envelope(201, { data: reconstructionDetailOf({ id: 9, title: 'Điện Kính Thiên' }), message: 'Lập hồ sơ dựng 3D thành công.' })
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/quan-tri/dung-mo-hinh-3d');

    await user.click(await screen.findByRole('button', { name: 'Lập hồ sơ' }));
    const dialog = await screen.findByRole('dialog', { name: 'Lập hồ sơ dựng mô hình 3D' });
    await user.click(within(dialog).getByRole('button', { name: 'Lập hồ sơ' }));
    expect(within(dialog).getByText('Vui lòng nhập di sản.')).toBeInTheDocument();
    expect(within(dialog).getByText('Vui lòng nhập tên hồ sơ.')).toBeInTheDocument();
    expect(within(dialog).getByText('Vui lòng nhập cách dựng.')).toBeInTheDocument();

    await within(dialog).findByRole('option', { name: 'Hoàng thành Thăng Long' });
    await user.selectOptions(within(dialog).getByLabelText('Di sản *'), '2');
    await user.type(within(dialog).getByLabelText('Tên hồ sơ *'), 'Điện Kính Thiên');
    await user.type(within(dialog).getByLabelText('Thời điểm dựng *'), 'Thời Lê sơ, thế kỷ XV');
    await user.selectOptions(within(dialog).getByLabelText('Cách dựng *'), 'FROM_TEMPLATE');
    await user.selectOptions(await within(dialog).findByLabelText('Khuôn mẫu kiến trúc'), 'citadel-gate');
    await user.selectOptions(within(dialog).getByLabelText('Cách dựng *'), 'FROM_DRAWINGS');
    expect(within(dialog).queryByLabelText('Khuôn mẫu kiến trúc')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Lập hồ sơ' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Điện Kính Thiên' })).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST' && c.path === '/admin/reconstructions')?.body).toEqual({
      heritageId: 2,
      title: 'Điện Kính Thiên',
      targetPeriod: 'Thời Lê sơ, thế kỷ XV',
      method: 'FROM_DRAWINGS',
      note: null,
      templateKey: null,
    });
  });
});
