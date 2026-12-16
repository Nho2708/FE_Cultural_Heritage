import type { ReconstructionDetail } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { envelope, heritageDetailOf, heritageModelOf, heritageReferenceOf, mockApi, userOf, type FetchCall } from '../../test/fixtures';
import { dossierEventOf, eventStateOf, materialOf, reconstructionDetailOf, stepOf, verificationSummaryOf } from '../../test/reconstructionFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Chi tiết hồ sơ dựng 3D theo ba giai đoạn: nút chuyển giai đoạn chỉ bấm được khi máy chủ báo đủ điều kiện (liệt kê điều kiện còn thiếu), gắn / gỡ sự kiện,
// thêm tư liệu (đường dẫn, tải tệp có kiểm dung lượng), đổi trạng thái bước, gắn mô hình bản nháp, khuôn mẫu cùng tham số, xuất bản, trả lại, hủy; câu từ chối của máy chủ.

const PATH = '/quan-tri/dung-mo-hinh-3d/7';

function api(state: { detail: ReconstructionDetail }, extra?: (call: FetchCall) => Response | undefined) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('ADMIN') });
      if (call.path === '/admin/reconstructions/7' && call.method === 'GET') return envelope(200, { data: state.detail });
      if (call.path === '/admin/heritages/1' && call.method === 'GET') {
        return envelope(200, { data: heritageDetailOf({ references: [heritageReferenceOf(3, { title: 'Đại Nam thực lục' })] }) });
      }
      if (call.path === '/admin/heritages/1/models') {
        return envelope(200, {
          data: [
            heritageModelOf(31, { title: 'Ngọ Môn bản nháp', status: 'DRAFT', statusLabel: 'Nháp' }),
            heritageModelOf(32, { title: 'Ngọ Môn đang hiện', status: 'PUBLISHED', statusLabel: 'Đang hiển thị' }),
            heritageModelOf(33, { title: 'Của hồ sơ khác', status: 'DRAFT', statusLabel: 'Nháp', reconstructionId: 99 }),
          ],
        });
      }
      if (call.path === '/admin/heritages/1/event-verifications') {
        return envelope(200, { data: [eventStateOf(101, { latest: verificationSummaryOf('CONFIRMED') }), eventStateOf(102), eventStateOf(103)] });
      }
      if (call.path === '/admin/reconstructions/templates') {
        return envelope(200, { data: [{ key: 'citadel-gate', name: 'Cổng thành' }, { key: 'stele-pavilion', name: 'Nhà bia' }] });
      }
      return undefined;
    },
  );
}

const stage = (name: RegExp) => screen.getByRole('heading', { name }).closest('section')!;

describe('Hồ sơ dựng 3D — giai đoạn thu thập và thẩm định', () => {
  it('chưa đủ điều kiện: "Bắt đầu dựng" tắt và liệt kê điều kiện còn thiếu; sự kiện có nhãn thẩm định', async () => {
    signInAs('ADMIN');
    api({
      detail: reconstructionDetailOf({
        events: [dossierEventOf(101), dossierEventOf(102, { latest: null, confirmed: false })],
        readiness: { startModeling: ['Còn 1 sự kiện chưa được thẩm định xác nhận.', 'Hồ sơ cần ít nhất một tư liệu.'], submitForReview: [], publish: [] },
      }),
    });
    renderApp(PATH);

    expect(await screen.findByRole('heading', { level: 1, name: 'Dựng lại Ngọ Môn' })).toBeInTheDocument();
    const collect = stage(/Giai đoạn 1: Thu thập và thẩm định/);
    expect(collect).toHaveAttribute('aria-current', 'step');
    expect(within(collect).getByRole('button', { name: 'Bắt đầu dựng' })).toBeDisabled();
    expect(within(collect).getByText('Còn 1 sự kiện chưa được thẩm định xác nhận.')).toBeInTheDocument();
    expect(within(collect).getByText('Hồ sơ cần ít nhất một tư liệu.')).toBeInTheDocument();
    expect(within(within(collect).getByText('Sự kiện số 101').closest('li')!).getByText('Đã xác nhận')).toBeInTheDocument();
    expect(within(within(collect).getByText('Sự kiện số 102').closest('li')!).getByText('Chưa thẩm định')).toBeInTheDocument();
    // Giai đoạn dựng chưa mở: không đổi trạng thái bước, không có "Gửi duyệt".
    const model = stage(/Giai đoạn 2: Dựng mô hình/);
    expect(within(model).queryByLabelText(/Trạng thái bước/)).not.toBeInTheDocument();
    expect(within(model).queryByRole('button', { name: 'Gửi duyệt' })).not.toBeInTheDocument();
  });

  it('đủ điều kiện thì bấm "Bắt đầu dựng"; máy chủ từ chối thì hiện câu của máy chủ', async () => {
    signInAs('ADMIN');
    const state = { detail: reconstructionDetailOf({ events: [dossierEventOf(101)], materials: [materialOf(1)] }) };
    const refusal = 'Không thể bắt đầu dựng. Còn 1 sự kiện chưa được thẩm định xác nhận (Sự kiện số 101).';
    let refused = false;
    const calls = api(state, (call) => {
      if (call.path !== '/admin/reconstructions/7/start-modeling') return undefined;
      if (!refused) {
        refused = true;
        return envelope(422, { errorCode: 'BLOCKED', message: refusal });
      }
      state.detail = { ...state.detail, status: 'MODELING', statusLabel: 'Đang dựng' };
      return envelope(200, { data: state.detail, message: 'Bắt đầu dựng thành công.' });
    });
    const user = userEvent.setup();
    renderApp(PATH);

    const start = await screen.findByRole('button', { name: 'Bắt đầu dựng' });
    expect(start).toBeEnabled();
    await user.click(start);
    expect(await screen.findByText(refusal)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bắt đầu dựng' }));
    expect(await screen.findByText('Bắt đầu dựng thành công.')).toBeInTheDocument();
    await waitFor(() => expect(stage(/Giai đoạn 2: Dựng mô hình/)).toHaveAttribute('aria-current', 'step'));
    expect(calls.filter((c) => c.path === '/admin/reconstructions/7/start-modeling')).toHaveLength(2);
  });

  it('gắn sự kiện chưa gắn của di sản và gỡ sự kiện', async () => {
    signInAs('ADMIN');
    const state = { detail: reconstructionDetailOf({ events: [dossierEventOf(101)] }) };
    const calls = api(state, (call) => {
      if (call.path === '/admin/reconstructions/7/events' && call.method === 'POST') {
        return envelope(200, { data: { ...state.detail, events: [dossierEventOf(101), dossierEventOf(103, { latest: null, confirmed: false })] } });
      }
      if (call.path === '/admin/reconstructions/7/events/101' && call.method === 'DELETE') return envelope(200, { data: { ...state.detail, events: [] } });
      return undefined;
    });
    const user = userEvent.setup();
    renderApp(PATH);

    await user.click(await screen.findByRole('button', { name: 'Gắn sự kiện' }));
    const dialog = await screen.findByRole('dialog', { name: 'Gắn sự kiện căn cứ' });
    await within(dialog).findByLabelText('1903 · Sự kiện số 103');
    expect(within(dialog).queryByLabelText('1901 · Sự kiện số 101')).not.toBeInTheDocument();
    await user.click(within(dialog).getByLabelText('1903 · Sự kiện số 103'));
    await user.click(within(dialog).getByRole('button', { name: 'Gắn 1 sự kiện' }));
    expect(await screen.findByText('Sự kiện số 103')).toBeInTheDocument();
    expect(calls.find((c) => c.path === '/admin/reconstructions/7/events')?.body).toEqual({ eventIds: [103] });

    await user.click(screen.getByRole('button', { name: 'Gỡ sự kiện Sự kiện số 101' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Gỡ sự kiện' })).getByRole('button', { name: 'Gỡ' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/admin/reconstructions/7/events/101')).toBe(true));
  });

  it('thêm tư liệu: đường dẫn bắt buộc khi không tải tệp; tải tệp từ chối PDF quá 10 MB rồi gửi ảnh hợp lệ', async () => {
    signInAs('ADMIN');
    const state = { detail: reconstructionDetailOf() };
    const calls = api(state, (call) => {
      if (call.path === '/admin/reconstructions/7/materials' && call.method === 'POST') return envelope(201, { data: { ...state.detail, materials: [materialOf(1)] } });
      if (call.path === '/admin/reconstructions/7/materials/upload') {
        return envelope(201, { data: { ...state.detail, materials: [materialOf(1), materialOf(2, { title: 'Bản vẽ mặt đứng', materialType: 'DRAWING', materialTypeLabel: 'Bản vẽ' })] } });
      }
      return undefined;
    });
    const user = userEvent.setup({ applyAccept: false });
    renderApp(PATH);

    await user.click(await screen.findByRole('button', { name: 'Thêm tư liệu' }));
    let dialog = await screen.findByRole('dialog', { name: 'Thêm tư liệu' });
    await user.selectOptions(within(dialog).getByLabelText('Loại tư liệu *'), 'MAP');
    await user.type(within(dialog).getByLabelText('Tên tư liệu *'), 'Bản đồ Kinh thành Huế 1909');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm tư liệu' }));
    expect(within(dialog).getByText('Vui lòng nhập đường dẫn nguồn.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Đường dẫn nguồn *'), 'https://example.org/ban-do-1909');
    await user.type(within(dialog).getByLabelText('Giấy phép'), 'Phạm vi công cộng');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm tư liệu' }));
    expect(await screen.findByText('Bản đồ Kinh thành Huế 1909')).toBeInTheDocument();
    expect(calls.find((c) => c.path === '/admin/reconstructions/7/materials')?.body).toEqual({
      materialType: 'MAP',
      title: 'Bản đồ Kinh thành Huế 1909',
      sourceUrl: 'https://example.org/ban-do-1909',
      sourceName: null,
      licenseName: 'Phạm vi công cộng',
      note: null,
    });

    await user.click(screen.getByRole('button', { name: 'Thêm tư liệu' }));
    dialog = await screen.findByRole('dialog', { name: 'Thêm tư liệu' });
    await user.click(within(dialog).getByRole('tab', { name: 'Tải tệp lên' }));
    const big = new File([new Uint8Array(11 * 1024 * 1024)], 'ban-ve.pdf', { type: 'application/pdf' });
    await user.upload(within(dialog).getByLabelText('Tệp tư liệu *'), big);
    expect(within(dialog).getByText('Tệp PDF không hợp lệ: tối đa 10 MB, tệp này 11,0 MB.')).toBeInTheDocument();
    const image = new File([new Uint8Array(2048)], 'mat-dung.png', { type: 'image/png' });
    await user.upload(within(dialog).getByLabelText('Tệp tư liệu *'), image);
    await user.selectOptions(within(dialog).getByLabelText('Loại tư liệu *'), 'DRAWING');
    await user.type(within(dialog).getByLabelText('Tên tư liệu *'), 'Bản vẽ mặt đứng');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm tư liệu' }));
    expect(await screen.findByText('Bản vẽ mặt đứng')).toBeInTheDocument();
    expect(calls.find((c) => c.path === '/admin/reconstructions/7/materials/upload')?.body).toEqual({
      file: { fileName: 'mat-dung.png', size: 2048 },
      materialType: 'DRAWING',
      title: 'Bản vẽ mặt đứng',
    });
  });
});

describe('Hồ sơ dựng 3D — giai đoạn dựng mô hình', () => {
  it('đổi trạng thái bước gửi lại cả bước; gắn mô hình bản nháp (bỏ mô hình đang hiện và của hồ sơ khác); gửi duyệt khi đủ điều kiện', async () => {
    signInAs('ADMIN');
    const state = {
      detail: reconstructionDetailOf({
        status: 'MODELING',
        statusLabel: 'Đang dựng',
        steps: [stepOf(1, { note: 'Phỏng dựng phần mái' }), stepOf(2, { status: 'DONE', statusLabel: 'Đã xong', completedAt: '2026-12-16T02:00:00Z' })],
        readiness: { startModeling: [], submitForReview: ['Còn 1 bước dựng chưa xong.', 'Hãy gắn mô hình 3D (bản nháp) làm kết quả.'], publish: [] },
      }),
    };
    const calls = api(state, (call) => {
      if (call.path === '/admin/reconstructions/7/steps/1' && call.method === 'PUT') {
        state.detail = { ...state.detail, steps: [stepOf(1, { status: 'DONE', statusLabel: 'Đã xong' }), state.detail.steps[1]!] };
        return envelope(200, { data: state.detail });
      }
      if (call.path === '/admin/reconstructions/7/model') {
        state.detail = { ...state.detail, model: heritageModelOf(31, { title: 'Ngọ Môn bản nháp', status: 'DRAFT', statusLabel: 'Nháp' }), readiness: { startModeling: [], submitForReview: [], publish: [] } };
        return envelope(200, { data: state.detail });
      }
      if (call.path === '/admin/reconstructions/7/submit') return envelope(200, { data: { ...state.detail, status: 'REVIEWING', statusLabel: 'Chờ duyệt' }, message: 'Gửi duyệt thành công.' });
      return undefined;
    });
    const user = userEvent.setup();
    renderApp(PATH);

    const model = (await screen.findByRole('heading', { name: /Giai đoạn 2: Dựng mô hình/ })).closest('section')!;
    expect(within(model).getByRole('button', { name: 'Gửi duyệt' })).toBeDisabled();
    expect(within(model).getByText('Còn 1 bước dựng chưa xong.')).toBeInTheDocument();
    await user.selectOptions(within(model).getByLabelText('Trạng thái bước Bước số 1'), 'DONE');
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PUT' && c.path === '/admin/reconstructions/7/steps/1')?.body).toEqual({
        name: 'Bước số 1',
        status: 'DONE',
        note: 'Phỏng dựng phần mái',
        resultImageUrl: null,
      }),
    );

    const picker = await within(model).findByLabelText('Mô hình 3D bản nháp của di sản');
    await within(model).findByRole('option', { name: 'Ngọ Môn bản nháp · Nháp' });
    expect(within(model).queryByRole('option', { name: /Ngọ Môn đang hiện/ })).not.toBeInTheDocument();
    expect(within(model).queryByRole('option', { name: /Của hồ sơ khác/ })).not.toBeInTheDocument();
    await user.selectOptions(picker, '31');
    await user.click(within(model).getByRole('button', { name: 'Gắn làm kết quả' }));
    expect(calls.find((c) => c.path === '/admin/reconstructions/7/model')?.body).toEqual({ heritageModelId: 31 });
    expect(await within(model).findByText('Nháp · Nguyễn Văn An · CC BY 4.0 · https://sketchfab.com/3d-models/ngo-mon')).toBeInTheDocument();

    await waitFor(() => expect(within(model).getByRole('button', { name: 'Gửi duyệt' })).toBeEnabled());
    await user.click(within(model).getByRole('button', { name: 'Gửi duyệt' }));
    expect(await screen.findByText('Gửi duyệt thành công.')).toBeInTheDocument();
  });

  it('hồ sơ dựng từ khuôn mẫu: chọn khuôn mẫu, sửa tham số dạng cặp tên - giá trị, gửi một đối tượng JSON', async () => {
    signInAs('ADMIN');
    const state = {
      detail: reconstructionDetailOf({
        method: 'FROM_TEMPLATE',
        methodLabel: 'Dựng từ khuôn mẫu kiến trúc',
        status: 'MODELING',
        statusLabel: 'Đang dựng',
        templateKey: 'citadel-gate',
        templateName: 'Cổng thành',
        templateParams: '{"roofColor":"#9e3b24"}',
      }),
    };
    const calls = api(state, (call) =>
      call.path === '/admin/reconstructions/7/template'
        ? envelope(200, { data: { ...state.detail, templateKey: 'stele-pavilion', templateParams: '{"roofColor":"#8c1d18","floors":2}' }, message: 'Lưu khuôn mẫu thành công.' })
        : undefined,
    );
    const user = userEvent.setup();
    renderApp(PATH);

    const model = (await screen.findByRole('heading', { name: /Giai đoạn 2: Dựng mô hình/ })).closest('section')!;
    expect(within(model).queryByLabelText('Mô hình 3D bản nháp của di sản')).not.toBeInTheDocument();
    await within(model).findByRole('option', { name: 'Nhà bia' });
    expect(within(model).getByLabelText('Tên tham số 1')).toHaveValue('roofColor');
    expect(within(model).getByLabelText('Giá trị 1')).toHaveValue('#9e3b24');

    await user.selectOptions(within(model).getByLabelText('Khuôn mẫu kiến trúc'), 'stele-pavilion');
    await user.clear(within(model).getByLabelText('Giá trị 1'));
    await user.type(within(model).getByLabelText('Giá trị 1'), '#8c1d18');
    await user.click(within(model).getByRole('button', { name: 'Thêm tham số' }));
    await user.type(within(model).getByLabelText('Giá trị 2'), '2');
    await user.click(within(model).getByRole('button', { name: 'Lưu khuôn mẫu' }));
    expect(within(model).getByText('Tham số khuôn mẫu không hợp lệ: mỗi giá trị cần có tên tham số.')).toBeInTheDocument();
    await user.type(within(model).getByLabelText('Tên tham số 2'), 'floors');
    await user.click(within(model).getByRole('button', { name: 'Lưu khuôn mẫu' }));

    expect(await screen.findByText('Lưu khuôn mẫu thành công.')).toBeInTheDocument();
    expect(calls.find((c) => c.path === '/admin/reconstructions/7/template')?.body).toEqual({
      templateKey: 'stele-pavilion',
      templateParams: '{"roofColor":"#8c1d18","floors":2}',
    });
  });
});

describe('Hồ sơ dựng 3D — duyệt và xuất bản', () => {
  it('xuất bản bị máy chủ từ chối thì hiện câu; trả lại bắt buộc lý do', async () => {
    signInAs('ADMIN');
    const state = { detail: reconstructionDetailOf({ status: 'REVIEWING', statusLabel: 'Chờ duyệt', model: heritageModelOf(31, { status: 'DRAFT', statusLabel: 'Nháp' }) }) };
    const refusal = 'Không thể xuất bản hồ sơ. Di sản đã có một mô hình 3D đang hiển thị, hãy ẩn mô hình đó ở tab Mô hình 3D trước.';
    const calls = api(state, (call) => {
      if (call.path === '/admin/reconstructions/7/publish') return envelope(422, { errorCode: 'BLOCKED', message: refusal });
      if (call.path === '/admin/reconstructions/7/return') {
        return envelope(200, { data: { ...state.detail, status: 'MODELING', statusLabel: 'Đang dựng', statusNote: 'Mái chưa đúng tỉ lệ.' }, message: 'Trả lại hồ sơ thành công.' });
      }
      return undefined;
    });
    const user = userEvent.setup();
    renderApp(PATH);

    const review = (await screen.findByRole('heading', { name: /Giai đoạn 3/ })).closest('section')!;
    expect(review).toHaveAttribute('aria-current', 'step');
    expect(within(review).getByRole('link', { name: /Xem tab Mô hình 3D/ })).toHaveAttribute('href', '/quan-tri/di-san/1?tab=mo-hinh-3d');
    await user.click(within(review).getByRole('button', { name: 'Xuất bản' }));
    expect(await screen.findByText(refusal)).toBeInTheDocument();

    await user.click(within(review).getByRole('button', { name: 'Trả lại giai đoạn dựng' }));
    const dialog = await screen.findByRole('dialog', { name: 'Trả lại giai đoạn dựng' });
    await user.click(within(dialog).getByRole('button', { name: 'Trả lại' }));
    expect(within(dialog).getByText('Vui lòng nhập lý do trả lại.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Lý do trả lại *'), 'Mái chưa đúng tỉ lệ.');
    await user.click(within(dialog).getByRole('button', { name: 'Trả lại' }));
    expect(await screen.findByText('Lý do trả lại: Mái chưa đúng tỉ lệ.')).toBeInTheDocument();
    expect(calls.find((c) => c.path === '/admin/reconstructions/7/return')?.body).toEqual({ note: 'Mái chưa đúng tỉ lệ.' });
  });

  it('đã xuất bản: hiện thời điểm xuất bản, không còn nút hủy, xóa; dấu cần xem lại khi thẩm định lại không xác nhận', async () => {
    signInAs('ADMIN');
    api({
      detail: reconstructionDetailOf({
        status: 'PUBLISHED',
        statusLabel: 'Đã xuất bản',
        publishedAt: '2026-12-16T08:00:00Z',
        attentionCount: 1,
        events: [dossierEventOf(101, { latest: verificationSummaryOf('REJECTED'), confirmed: false, needsAttention: true })],
      }),
    });
    renderApp(PATH);

    expect(await screen.findByText(/Đã xuất bản lúc/)).toBeInTheDocument();
    expect(screen.getByText('Cần xem lại 1 sự kiện')).toBeInTheDocument();
    expect(screen.getByText(/Có 1 sự kiện căn cứ không còn được xác nhận/)).toBeInTheDocument();
    expect(within(screen.getByText('Sự kiện số 101').closest('li')!).getByText('Cần xem lại')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hủy hồ sơ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa hồ sơ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm tư liệu' })).not.toBeInTheDocument();
  });

  it('hủy hồ sơ gửi lý do (tùy chọn)', async () => {
    signInAs('ADMIN');
    const state = { detail: reconstructionDetailOf() };
    const calls = api(state, (call) =>
      call.path === '/admin/reconstructions/7/cancel'
        ? envelope(200, { data: { ...state.detail, status: 'CANCELLED', statusLabel: 'Đã hủy', statusNote: 'Trùng hồ sơ khác.' } })
        : undefined,
    );
    const user = userEvent.setup();
    renderApp(PATH);

    await user.click(await screen.findByRole('button', { name: 'Hủy hồ sơ' }));
    const dialog = await screen.findByRole('dialog', { name: 'Hủy hồ sơ dựng 3D' });
    await user.type(within(dialog).getByLabelText('Lý do hủy'), 'Trùng hồ sơ khác.');
    await user.click(within(dialog).getByRole('button', { name: 'Hủy hồ sơ' }));
    expect(await screen.findByText('Lý do hủy: Trùng hồ sơ khác.')).toBeInTheDocument();
    expect(calls.find((c) => c.path === '/admin/reconstructions/7/cancel')?.body).toEqual({ note: 'Trùng hồ sơ khác.' });
    expect(screen.getByText('Hồ sơ đã hủy. Muốn dựng lại thì lập hồ sơ mới.')).toBeInTheDocument();
  });
});
