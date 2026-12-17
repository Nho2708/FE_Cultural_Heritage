import type { ReconstructionDetail } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { envelope, heritageDetailOf, heritageModelOf, heritageReferenceOf, mockApi, userOf, type FetchCall } from '../../test/fixtures';
import { dossierEventOf, eventStateOf, materialOf, reconstructionDetailOf, stepOf, verificationSummaryOf } from '../../test/reconstructionFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Chi tiết hồ sơ dựng 3D theo ba giai đoạn: nút chuyển giai đoạn chỉ bấm được khi máy chủ báo đủ điều kiện (liệt kê điều kiện còn thiếu), gắn / gỡ sự kiện,
// thêm tư liệu (đường dẫn, tải tệp có kiểm dung lượng), đổi trạng thái bước, gắn mô hình bản nháp, khuôn mẫu cùng tham số, xuất bản, trả lại, hủy; câu từ chối của máy chủ.

// Trình xem Three.js thật cần WebGL nên thay bằng khung giả ghi lại khuôn mẫu nhận được.
vi.mock('@dsvhvn/dung-chung/procedural3d/viewer', () => ({
  default: ({ config }: { config: { template: string } }) => createElement('div', { 'data-testid': 'mo-hinh-khuon-mau', 'data-khuon-mau': config.template }),
}));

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
            heritageModelOf(34, { title: 'Cổng khuôn mẫu', status: 'DRAFT', statusLabel: 'Nháp', fileFormat: 'THREEJS', fileUrl: 'threejs://citadel-gate', sceneConfigJson: '{"template":"citadel-gate"}' }),
            heritageModelOf(33, { title: 'Của hồ sơ khác', status: 'DRAFT', statusLabel: 'Nháp', reconstructionId: 99 }),
          ],
        });
      }
      if (call.path === '/admin/heritages/1/event-verifications') {
        return envelope(200, { data: [eventStateOf(101, { latest: verificationSummaryOf('CONFIRMED') }), eventStateOf(102), eventStateOf(103)] });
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
    expect(within(model).queryByRole('option', { name: /Cổng khuôn mẫu/ })).not.toBeInTheDocument();
    await user.selectOptions(picker, '31');
    await user.click(within(model).getByRole('button', { name: 'Gắn làm kết quả' }));
    expect(calls.find((c) => c.path === '/admin/reconstructions/7/model')?.body).toEqual({ heritageModelId: 31 });
    expect(await within(model).findByText('Nháp · Nguyễn Văn An · CC BY 4.0 · https://sketchfab.com/3d-models/ngo-mon')).toBeInTheDocument();

    await waitFor(() => expect(within(model).getByRole('button', { name: 'Gửi duyệt' })).toBeEnabled());
    await user.click(within(model).getByRole('button', { name: 'Gửi duyệt' }));
    expect(await screen.findByText('Gửi duyệt thành công.')).toBeInTheDocument();
  });

  it('hồ sơ dựng từ khuôn mẫu: dựng bằng trình soạn Three.js, lỗi ô của máy chủ, lưu làm kết quả rồi xem thử khi bấm mở', async () => {
    signInAs('ADMIN');
    const state = {
      detail: reconstructionDetailOf({ method: 'FROM_TEMPLATE', methodLabel: 'Dựng từ khuôn mẫu kiến trúc', status: 'MODELING', statusLabel: 'Đang dựng' }),
    };
    let refused = false;
    const calls = api(state, (call) => {
      if (call.path !== '/admin/reconstructions/7/template') return undefined;
      if (!refused) {
        refused = true;
        return envelope(400, { errorCode: 'VALIDATION', message: 'Dữ liệu không hợp lệ.', errors: { sourceUrl: 'Vui lòng nhập đường dẫn nguồn.' } });
      }
      const body = call.body as { sceneConfigJson: string; title: string };
      state.detail = {
        ...state.detail,
        model: heritageModelOf(41, { title: body.title, fileFormat: 'THREEJS', fileUrl: 'threejs://citadel-gate', sceneConfigJson: body.sceneConfigJson, credit: 'Nhóm DiViet · CC BY 4.0' }),
      };
      return envelope(200, { data: state.detail, message: 'Lưu mô hình khuôn mẫu thành công.' });
    });
    const user = userEvent.setup();
    renderApp(PATH);

    const model = (await screen.findByRole('heading', { name: /Giai đoạn 2: Dựng mô hình/ })).closest('section')!;
    // Chỉ chọn được mô hình Three.js bản nháp, không có mô hình tệp .glb.
    await within(model).findByRole('option', { name: 'Cổng khuôn mẫu · Nháp' });
    expect(within(model).queryByRole('option', { name: /Ngọ Môn bản nháp/ })).not.toBeInTheDocument();

    await user.click(within(model).getByRole('button', { name: 'Dựng từ khuôn mẫu' }));
    const dialog = await screen.findByRole('dialog', { name: /Dựng mô hình 3D bằng Three.js/ });
    expect(within(dialog).queryByLabelText('Hiện luôn cho khách và học sinh')).not.toBeInTheDocument();
    expect(await within(dialog).findByTestId('mo-hinh-khuon-mau')).toHaveAttribute('data-khuon-mau', 'stele-pavilion');
    await user.selectOptions(within(dialog).getByLabelText('Khuôn mẫu kiến trúc (Template)'), 'citadel-gate');
    expect(within(dialog).getByTestId('mo-hinh-khuon-mau')).toHaveAttribute('data-khuon-mau', 'citadel-gate');
    await user.selectOptions(within(dialog).getByLabelText('Số cửa vòm'), '1');
    await user.clear(within(dialog).getByLabelText('Giấy phép'));
    await user.type(within(dialog).getByLabelText('Giấy phép'), 'CC BY 4.0');
    await user.click(within(dialog).getByRole('button', { name: 'Lưu làm kết quả' }));
    expect(await within(dialog).findByText('Vui lòng nhập đường dẫn nguồn.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Đường dẫn nguồn'), 'https://example.org/cong-thanh');
    await user.click(within(dialog).getByRole('button', { name: 'Lưu làm kết quả' }));

    expect(await screen.findByText('Lưu mô hình khuôn mẫu thành công.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const body = calls.filter((c) => c.path === '/admin/reconstructions/7/template')[1]!.body as Record<string, string>;
    expect(body).toMatchObject({ author: 'Nhóm thực hiện DiViet', license: 'CC BY 4.0', licenseUrl: null, sourceUrl: 'https://example.org/cong-thanh' });
    expect(JSON.parse(body.sceneConfigJson!)).toMatchObject({ template: 'citadel-gate', slug: 'quan-the-di-tich-co-do-hue', params: { archCount: 1 } });

    expect(within(model).getByText(/Khuôn mẫu: Cổng thành đá vòm cuốn/)).toBeInTheDocument();
    expect(within(model).getByRole('button', { name: 'Sửa mô hình khuôn mẫu' })).toBeInTheDocument();
    expect(screen.queryByTestId('mo-hinh-khuon-mau')).not.toBeInTheDocument();
    await user.click(within(model).getByRole('button', { name: 'Xem thử mô hình' }));
    expect(await within(model).findByTestId('mo-hinh-khuon-mau')).toHaveAttribute('data-khuon-mau', 'citadel-gate');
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

  it('người lập hồ sơ không tự duyệt được: nút tắt kèm lý do; người khác duyệt bị máy chủ từ chối trả lại thì hiện câu trong hộp', async () => {
    signInAs('ADMIN');
    const reason = 'Người lập hồ sơ không được tự duyệt. Cần một quản trị hệ thống khác duyệt.';
    const state = { detail: reconstructionDetailOf({ status: 'REVIEWING', statusLabel: 'Chờ duyệt', canReview: false }) };
    const first = api(state);
    const { unmount } = renderApp(PATH);
    const review = (await screen.findByRole('heading', { name: /Giai đoạn 3/ })).closest('section')!;
    expect(within(review).getByRole('button', { name: 'Xuất bản' })).toBeDisabled();
    expect(within(review).getByRole('button', { name: 'Trả lại giai đoạn dựng' })).toBeDisabled();
    expect(within(review).getByRole('button', { name: 'Xuất bản' })).toHaveAccessibleDescription(reason);
    expect(first.some((c) => c.path.endsWith('/publish'))).toBe(false);
    unmount();

    api({ detail: { ...state.detail, id: 7, canReview: true } }, (call) =>
      call.path === '/admin/reconstructions/7/return' ? envelope(422, { errorCode: 'BLOCKED', message: reason }) : undefined,
    );
    const user = userEvent.setup();
    renderApp(PATH);
    await user.click(await screen.findByRole('button', { name: 'Trả lại giai đoạn dựng' }));
    const dialog = await screen.findByRole('dialog', { name: 'Trả lại giai đoạn dựng' });
    await user.type(within(dialog).getByLabelText('Lý do trả lại *'), 'Sai mái.');
    await user.click(within(dialog).getByRole('button', { name: 'Trả lại' }));
    expect(await within(dialog).findByText(reason)).toBeInTheDocument();
  });

  it('đã xuất bản: hiện thời điểm xuất bản, không còn nút hủy, xóa; dấu cần xem lại khi thẩm định lại không xác nhận', async () => {
    signInAs('ADMIN');
    api({
      detail: reconstructionDetailOf({
        status: 'PUBLISHED',
        statusLabel: 'Đã xuất bản',
        publishedAt: '2026-12-16T08:00:00Z',
        statusNote: 'Mái chưa đúng tỉ lệ.',
        reviewedBy: 2,
        reviewerName: 'Lê Thu Hà',
        reviewedAt: '2026-12-16T08:00:00Z',
        attentionCount: 1,
        events: [dossierEventOf(101, { latest: verificationSummaryOf('REJECTED'), confirmed: false, needsAttention: true })],
      }),
    });
    renderApp(PATH);

    expect(await screen.findByText(/Đã xuất bản lúc/)).toBeInTheDocument();
    expect(screen.queryByText(/Lý do trả lại/)).not.toBeInTheDocument();
    expect(screen.getByText(/Người duyệt: Lê Thu Hà, duyệt xuất bản lúc/)).toBeInTheDocument();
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
