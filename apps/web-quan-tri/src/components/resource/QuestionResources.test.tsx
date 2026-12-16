import { ERROR_CODES, type LearningResource, type ResourceSources } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { envelope, mockApi, userOf, type FetchCall } from '../../test/fixtures';
import { COUNTS, TYPE_TABLE, pageOf, previewOf, questionDetailOf, questionRowOf } from '../../test/questionFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Khối "Học liệu của câu hỏi" trong trình soạn câu: chọn ảnh, âm thanh, mô hình 3D trong thư viện của di sản, tải tệp lên, chữ thay thế bắt buộc với ảnh và 3D,
// đoạn phát, góc nhìn, tối đa 3 học liệu, đổi thứ tự, gỡ, và gửi `resourceIds` khi lưu câu.

const SOURCES: ResourceSources = {
  heritageId: 11,
  heritageName: 'Hoàng thành Thăng Long',
  images: [
    { mediaId: 101, type: 'IMAGE', url: '/files/anh/doan-mon.jpg', previewUrl: null, caption: 'Đoan Môn', credit: 'Ảnh: Cục Di sản', eventId: null, eventName: null, embed: false },
  ],
  audios: [
    { mediaId: 201, type: 'AUDIO', url: '/files/am-thanh/nha-nhac.mp3', previewUrl: null, caption: 'Nhã nhạc cung đình', credit: null, eventId: 5, eventName: 'Lễ tế Nam Giao', embed: false },
  ],
  videos: [],
  model: { heritageModelId: 301, title: 'Điện Kính Thiên', fileUrl: '/files/models/kinh-thien.glb', fileSizeBytes: 2_400_000, posterUrl: null, credit: 'Nhóm dựng 3D' },
};

function resourceOf(id: number, overrides: Partial<LearningResource> = {}): LearningResource {
  return {
    id,
    type: 'IMAGE',
    typeName: 'Ảnh',
    source: 'MEDIA',
    mediaId: 101,
    heritageModelId: null,
    heritageId: 11,
    heritageName: 'Hoàng thành Thăng Long',
    title: `Học liệu ${id}`,
    altText: 'Cổng Đoan Môn nhìn từ phía nam',
    credit: null,
    url: '/files/anh/doan-mon.jpg',
    posterUrl: null,
    embed: false,
    startSecond: null,
    endSecond: null,
    cameraOrbit: null,
    organizationId: 10,
    isShared: false,
    createdBy: 1,
    creatorName: 'Trần Văn Bình',
    isMine: true,
    isDeleted: false,
    available: true,
    createdAt: '2026-12-16T01:00:00Z',
    updatedAt: '2026-12-16T01:00:00Z',
    canEdit: true,
    ...overrides,
  };
}

let nextId = 900;

function api(resources: LearningResource[], extra?: (call: FetchCall) => Response | undefined) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('TEACHER') });
      if (call.path === '/teacher/questions/counts') return envelope(200, { data: COUNTS });
      if (call.path === '/teacher/questions/types') return envelope(200, { data: TYPE_TABLE });
      if (call.path.startsWith('/teacher/questions?')) return envelope(200, { data: pageOf([questionRowOf(1, { resourceCount: resources.length })]) });
      if (call.path === '/teacher/questions/1' && call.method === 'GET') return envelope(200, { data: questionDetailOf(1, { resources }) });
      if (call.path === '/teacher/questions/validate') return envelope(200, { data: { isValid: true, errors: {}, partsTotal: 1, preview: previewOf(), trial: null } });
      if (call.path === '/teacher/heritages/11/resource-sources') return envelope(200, { data: SOURCES });
      if (call.path === '/teacher/resources' && call.method === 'POST') {
        const body = call.body as { mediaId?: number; heritageModelId?: number; title: string; altText: string | null; startSecond: number | null; endSecond: number | null; cameraOrbit: string | null };
        const type = body.heritageModelId ? 'MODEL_3D' : body.mediaId === 201 ? 'AUDIO' : 'IMAGE';
        return envelope(201, { data: resourceOf(++nextId, { ...body, type, typeName: type, credit: null }), message: 'Tạo học liệu thành công.' });
      }
      if (call.path === '/teacher/resources/upload') {
        const body = call.body as Record<string, string>;
        return envelope(201, { data: resourceOf(++nextId, { type: body.type as 'AUDIO', source: 'FILE', title: body.title, altText: null, heritageId: null, heritageName: null, url: '/files/am-thanh/tai-len.mp3' }) });
      }
      if (call.path === '/teacher/questions/1' && call.method === 'PUT') return envelope(200, { data: questionDetailOf(1), message: 'Lưu câu hỏi thành công.' });
      return undefined;
    },
  );
}

async function openEditor(options?: Parameters<typeof userEvent.setup>[0]) {
  const user = userEvent.setup(options);
  renderApp('/giao-vien/cau-hoi?tab=cua-toi');
  await user.click(await screen.findByRole('button', { name: /^Sửa câu/ }));
  const dialog = await screen.findByRole('dialog', { name: 'Sửa câu hỏi' });
  const block = await within(dialog).findByRole('region', { name: 'Học liệu của câu hỏi' });
  return { user, dialog, block };
}

async function openAdd(user: ReturnType<typeof userEvent.setup>, block: HTMLElement) {
  await user.click(within(block).getByRole('button', { name: 'Thêm học liệu' }));
  return screen.findByRole('dialog', { name: 'Thêm học liệu' });
}

const sentBody = (calls: FetchCall[]) => calls.find((c) => c.method === 'PUT' && c.path === '/teacher/questions/1')?.body as Record<string, unknown>;

describe('Học liệu của câu hỏi', () => {
  it('thêm ảnh của di sản (chữ thay thế bắt buộc), âm thanh có đoạn phát và mô hình 3D có góc nhìn; đủ 3 thì không thêm được; lưu gửi resourceIds theo thứ tự', async () => {
    signInAs('TEACHER');
    const calls = api([]);
    const { user, dialog, block } = await openEditor();
    expect(within(block).getByText('0/3 học liệu')).toBeInTheDocument();

    // Ảnh: xóa chữ thay thế gợi ý thì bị chặn ngay trên giao diện.
    let add = await openAdd(user, block);
    await user.click(await within(add).findByRole('button', { name: 'Chọn ảnh: Đoan Môn' }));
    const alt = within(add).getByLabelText('Chữ thay thế (bắt buộc)');
    await user.clear(alt);
    await user.click(within(add).getByRole('button', { name: 'Thêm vào câu hỏi' }));
    expect(await within(add).findByText(/Vui lòng nhập chữ thay thế/)).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/teacher/resources' && c.method === 'POST')).toBe(false);
    await user.type(alt, 'Cổng Đoan Môn');
    await user.click(within(add).getByRole('button', { name: 'Thêm vào câu hỏi' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Thêm học liệu' })).not.toBeInTheDocument());
    expect(calls.find((c) => c.path === '/teacher/resources' && c.method === 'POST')?.body).toMatchObject({ mediaId: 101, title: 'Đoan Môn', altText: 'Cổng Đoan Môn' });

    // Âm thanh: đoạn phát sai (bắt đầu sau kết thúc) bị chặn, sửa rồi gửi bằng giây.
    add = await openAdd(user, block);
    await user.click(within(add).getByRole('tab', { name: 'Âm thanh' }));
    await user.click(await within(add).findByRole('button', { name: 'Chọn âm thanh: Nhã nhạc cung đình' }));
    await user.type(within(add).getByLabelText('Bắt đầu'), '1:30');
    await user.type(within(add).getByLabelText('Kết thúc'), '0:45');
    await user.click(within(add).getByRole('button', { name: 'Thêm vào câu hỏi' }));
    expect(await within(add).findByText(/giây bắt đầu phải nhỏ hơn giây kết thúc/)).toBeInTheDocument();
    await user.clear(within(add).getByLabelText('Kết thúc'));
    await user.type(within(add).getByLabelText('Kết thúc'), '2:05');
    await user.click(within(add).getByRole('button', { name: 'Thêm vào câu hỏi' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Thêm học liệu' })).not.toBeInTheDocument());
    expect(calls.filter((c) => c.path === '/teacher/resources' && c.method === 'POST').at(-1)?.body).toMatchObject({ mediaId: 201, startSecond: 90, endSecond: 125 });

    // Mô hình 3D với góc nhìn dựng sẵn.
    add = await openAdd(user, block);
    await user.click(within(add).getByRole('tab', { name: 'Mô hình 3D' }));
    await user.click(await within(add).findByRole('button', { name: 'Chọn mô hình 3D: Điện Kính Thiên' }));
    await user.selectOptions(within(add).getByLabelText('Góc nhìn ban đầu'), 'Chếch bên phải');
    await user.click(within(add).getByRole('button', { name: 'Thêm vào câu hỏi' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Thêm học liệu' })).not.toBeInTheDocument());
    expect(calls.filter((c) => c.path === '/teacher/resources' && c.method === 'POST').at(-1)?.body).toMatchObject({ heritageModelId: 301, cameraOrbit: '45deg 70deg 105%', altText: 'Điện Kính Thiên' });

    expect(within(block).getByText('3/3 học liệu')).toBeInTheDocument();
    expect(within(block).getByRole('button', { name: 'Thêm học liệu' })).toBeDisabled();
    expect(within(block).getByText(/Đã đủ 3 học liệu/)).toBeInTheDocument();

    // Đưa mô hình 3D lên đầu rồi lưu câu.
    await user.click(within(block).getByRole('button', { name: /^Đưa mô hình 3d .* lên trên$/i }));
    await user.click(within(block).getByRole('button', { name: /^Đưa mô hình 3d .* lên trên$/i }));
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(sentBody(calls)).toBeDefined());
    expect(sentBody(calls).resourceIds).toEqual([nextId, nextId - 2, nextId - 1]);
  });

  it('tải tệp lên: tệp sai định dạng hoặc quá 10 MB bị chặn; tệp MP3 hợp lệ gửi multipart kèm đoạn phát', async () => {
    signInAs('TEACHER');
    const calls = api([]);
    // Ô chọn tệp lọc theo `accept`; tắt lọc để thử tệp sai định dạng lọt qua (kéo thả, trình duyệt cũ).
    const { user, block } = await openEditor({ applyAccept: false });
    const add = await openAdd(user, block);
    await user.click(within(add).getByRole('tab', { name: 'Tải tệp lên' }));
    const input = within(add).getByLabelText('Tệp học liệu');

    await user.upload(input, new File(['x'], 'bai-giang.pdf', { type: 'application/pdf' }));
    expect(await within(add).findByText(/Tệp học liệu không hợp lệ: chỉ nhận ảnh/)).toBeInTheDocument();
    const big = new File(['x'], 'tieng-chieng.mp3', { type: 'audio/mpeg' });
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
    await user.upload(input, big);
    expect(await within(add).findByText(/Tệp âm thanh không hợp lệ: tối đa 10 MB/)).toBeInTheDocument();

    await user.upload(input, new File(['ID3 dữ liệu'], 'tieng-chieng.mp3', { type: 'audio/mpeg' }));
    expect(await within(add).findByText(/Âm thanh: tieng-chieng.mp3/)).toBeInTheDocument();
    // Âm thanh không bắt buộc chữ thay thế.
    expect(within(add).getByLabelText('Chữ thay thế')).toBeInTheDocument();
    await user.type(within(add).getByLabelText('Ghi công'), 'Nhóm thu âm của trường');
    await user.type(within(add).getByLabelText('Kết thúc'), '40');
    await user.click(within(add).getByRole('button', { name: 'Thêm vào câu hỏi' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/teacher/resources/upload')).toBe(true));
    expect(calls.find((c) => c.path === '/teacher/resources/upload')?.body).toMatchObject({
      type: 'AUDIO',
      title: 'tieng-chieng',
      credit: 'Nhóm thu âm của trường',
      endSecond: '40',
      file: { fileName: 'tieng-chieng.mp3' },
    });
    expect(await within(block).findByText('1/3 học liệu')).toBeInTheDocument();
  });

  it('câu đã có học liệu: hiện học liệu, gỡ một học liệu; lỗi của máy chủ ở resourceIds hiện trong khối', async () => {
    signInAs('TEACHER');
    const calls = api(
      [resourceOf(1, { title: 'Đoan Môn' }), resourceOf(2, { type: 'AUDIO', title: 'Nhã nhạc', altText: null, startSecond: 30, endSecond: 65, url: '/files/am-thanh/nha-nhac.mp3' })],
      (call) =>
        call.path === '/teacher/questions/1' && call.method === 'PUT'
          ? envelope(400, { errorCode: ERROR_CODES.invalid, message: 'Dữ liệu chưa hợp lệ.', errors: { resourceIds: 'Học liệu không hợp lệ: phải lấy từ di sản của câu hỏi.' } })
          : undefined,
    );
    const { user, dialog, block } = await openEditor();
    expect(within(block).getByText('2/3 học liệu')).toBeInTheDocument();
    expect(within(block).getByText(/Đoạn 0:30 - 1:05/, { selector: 'p' })).toBeInTheDocument();
    expect(within(block).getByRole('img', { name: 'Cổng Đoan Môn nhìn từ phía nam' })).toBeInTheDocument();

    await user.click(within(block).getByRole('button', { name: 'Gỡ ảnh Đoan Môn' }));
    expect(within(block).getByText('1/3 học liệu')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    expect(await within(block).findByText('Học liệu không hợp lệ: phải lấy từ di sản của câu hỏi.')).toBeInTheDocument();
    expect(sentBody(calls).resourceIds).toEqual([2]);
  });

  it('máy chủ cũ không trả học liệu: không hiện khối và không gửi resourceIds (giữ nguyên)', async () => {
    signInAs('TEACHER');
    const calls = mockApi((call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('TEACHER') });
      if (call.path === '/teacher/questions/counts') return envelope(200, { data: COUNTS });
      if (call.path === '/teacher/questions/types') return envelope(200, { data: TYPE_TABLE });
      if (call.path.startsWith('/teacher/questions?')) return envelope(200, { data: pageOf([questionRowOf(1)]) });
      if (call.path === '/teacher/questions/1' && call.method === 'GET') return envelope(200, { data: questionDetailOf(1) });
      if (call.path === '/teacher/questions/validate') return envelope(200, { data: { isValid: true, errors: {}, partsTotal: 1, preview: previewOf(), trial: null } });
      if (call.path === '/teacher/questions/1' && call.method === 'PUT') return envelope(200, { data: questionDetailOf(1) });
      return undefined;
    });
    const user = userEvent.setup();
    renderApp('/giao-vien/cau-hoi?tab=cua-toi');
    await user.click(await screen.findByRole('button', { name: /^Sửa câu/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa câu hỏi' });
    expect(within(dialog).queryByRole('region', { name: 'Học liệu của câu hỏi' })).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Giải thích đáp án'), ' thêm');
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(sentBody(calls)).toBeDefined());
    expect(sentBody(calls)).not.toHaveProperty('resourceIds');
  });
});
