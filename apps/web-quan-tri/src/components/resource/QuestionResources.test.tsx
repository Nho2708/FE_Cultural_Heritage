import { ERROR_CODES, type LearningResource, type ResourceSources } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { heritageCardOf } from '../../test/curriculumFixtures';
import { envelope, mockApi, userOf, type FetchCall } from '../../test/fixtures';
import { COUNTS, TYPE_TABLE, pageOf, previewOf, questionDetailOf, questionRowOf } from '../../test/questionFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Khối "Học liệu của câu hỏi" trong trình soạn câu: chọn nhanh ảnh, âm thanh, mô hình 3D trong thư viện của di sản, tải tệp lên, chữ thay thế bắt buộc với ảnh và 3D,
// đoạn phát, góc nhìn, tối đa 3 học liệu, đổi thứ tự, gỡ, và gửi `resourceIds` khi lưu câu.

const SOURCES: ResourceSources = {
  heritageId: 11,
  heritageName: 'Hoàng thành Thăng Long',
  images: [
    { mediaId: 101, type: 'IMAGE', url: '/files/anh/doan-mon.jpg', previewUrl: null, caption: 'Đoan Môn', credit: 'Ảnh: Cục Di sản', eventId: null, eventName: null, embed: false },
    { mediaId: 102, type: 'IMAGE', url: '/files/anh/cong-thanh.jpg', previewUrl: null, caption: null, credit: null, eventId: null, eventName: null, embed: false },
  ],
  audios: [
    { mediaId: 201, type: 'AUDIO', url: '/files/am-thanh/nha-nhac.mp3', previewUrl: null, caption: 'Nhã nhạc cung đình', credit: null, eventId: 5, eventName: 'Lễ tế Nam Giao', embed: false },
  ],
  videos: [],
  model: {
    heritageModelId: 301,
    title: 'Điện Kính Thiên',
    fileUrl: 'threejs://citadel-gate',
    fileSizeBytes: 0,
    posterUrl: null,
    credit: 'Nhóm dựng 3D',
    fileFormat: 'THREEJS',
    sceneConfigJson: '{"template":"citadel-gate"}',
  },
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
const store = new Map<number, LearningResource>();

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
        const saved = resourceOf(++nextId, { ...body, type, typeName: type, credit: null, ...(type === 'MODEL_3D' ? { fileFormat: 'THREEJS' as const, sceneConfigJson: SOURCES.model!.sceneConfigJson } : {}) });
        store.set(saved.id, saved);
        return envelope(201, { data: saved, message: 'Tạo học liệu thành công.' });
      }
      if (call.path.startsWith('/teacher/resources/') && call.method === 'PUT') {
        const id = Number(call.path.split('/').at(-1));
        return envelope(200, { data: { ...store.get(id)!, ...(call.body as Partial<LearningResource>) } });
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

const LIBRARY = 'Chọn tư liệu đa phương tiện từ di sản';

async function openLibrary(user: ReturnType<typeof userEvent.setup>, block: HTMLElement) {
  await user.click(within(block).getByRole('button', { name: 'Chọn từ di sản' }));
  return screen.findByRole('dialog', { name: LIBRARY });
}

const created = (calls: FetchCall[]) => calls.filter((c) => c.path === '/teacher/resources' && c.method === 'POST').at(-1)?.body;
const updated = (calls: FetchCall[]) => calls.filter((c) => c.path.startsWith('/teacher/resources/') && c.method === 'PUT').at(-1)?.body;
const sentBody = (calls: FetchCall[]) => calls.find((c) => c.method === 'PUT' && c.path === '/teacher/questions/1')?.body as Record<string, unknown>;

describe('Học liệu của câu hỏi', () => {
  it('chọn từ di sản: âm thanh, mô hình Three.js, ảnh tạo học liệu ngay; sửa đoạn phát và góc nhìn; đủ 3 thì không thêm được; lưu gửi resourceIds theo thứ tự', async () => {
    signInAs('TEACHER');
    const calls = api([]);
    const { user, dialog, block } = await openEditor();
    expect(within(block).getByText('0/3 học liệu')).toBeInTheDocument();

    let library = await openLibrary(user, block);
    expect(await within(library).findByText(/Sự kiện: Lễ tế Nam Giao/)).toBeInTheDocument();
    await user.click(within(library).getByRole('button', { name: 'Chọn âm thanh: Nhã nhạc cung đình' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: LIBRARY })).not.toBeInTheDocument());
    expect(created(calls)).toMatchObject({ mediaId: 201, heritageModelId: null, title: 'Nhã nhạc cung đình', altText: null });

    library = await openLibrary(user, block);
    expect(await within(library).findByText('Three.js (JSON nhẹ) · Nhóm dựng 3D')).toBeInTheDocument();
    await user.click(within(library).getByRole('button', { name: 'Gắn mô hình 3D này' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: LIBRARY })).not.toBeInTheDocument());
    expect(created(calls)).toMatchObject({ mediaId: null, heritageModelId: 301, title: 'Điện Kính Thiên', altText: 'Điện Kính Thiên' });

    // Mô hình đã gắn thì không gắn lại được.
    library = await openLibrary(user, block);
    expect(await within(library).findByRole('button', { name: 'Đã gắn mô hình 3D' })).toBeDisabled();
    await user.click(within(library).getByRole('button', { name: 'Chọn ảnh: Đoan Môn' }));
    await waitFor(() => expect(within(block).getByText('3/3 học liệu')).toBeInTheDocument());
    expect(created(calls)).toMatchObject({ mediaId: 101, title: 'Đoan Môn', altText: 'Đoan Môn' });
    expect(within(block).getByRole('button', { name: 'Chọn từ di sản' })).toBeDisabled();
    expect(within(block).getByRole('button', { name: 'Tải tệp lên' })).toBeDisabled();
    expect(within(block).getByText(/Đã đủ 3 học liệu/)).toBeInTheDocument();

    // Xem trước như học sinh hiện ngay học liệu đang soạn, bằng khối tư liệu của câu hỏi.
    const preview = await within(dialog).findByTestId('xem-truoc');
    expect(within(preview).getByRole('list', { name: 'Học liệu của câu' })).toHaveTextContent(/Âm thanh: Nhã nhạc cung đình.*Mô hình 3D: Điện Kính Thiên.*Ảnh: Đoan Môn/);

    // Sửa âm thanh: đoạn phát sai (bắt đầu sau kết thúc) bị chặn, sửa rồi gửi bằng giây.
    await user.click(within(block).getByRole('button', { name: 'Sửa âm thanh Nhã nhạc cung đình' }));
    let edit = await screen.findByRole('dialog', { name: 'Sửa học liệu' });
    await user.type(within(edit).getByLabelText('Bắt đầu'), '1:30');
    await user.type(within(edit).getByLabelText('Kết thúc'), '0:45');
    await user.click(within(edit).getByRole('button', { name: 'Lưu học liệu' }));
    expect(await within(edit).findByText(/giây bắt đầu phải nhỏ hơn giây kết thúc/)).toBeInTheDocument();
    await user.clear(within(edit).getByLabelText('Kết thúc'));
    await user.type(within(edit).getByLabelText('Kết thúc'), '2:05');
    await user.click(within(edit).getByRole('button', { name: 'Lưu học liệu' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Sửa học liệu' })).not.toBeInTheDocument());
    expect(updated(calls)).toMatchObject({ startSecond: 90, endSecond: 125 });

    // Mô hình 3D với góc nhìn dựng sẵn.
    await user.click(within(block).getByRole('button', { name: 'Sửa mô hình 3d Điện Kính Thiên' }));
    edit = await screen.findByRole('dialog', { name: 'Sửa học liệu' });
    await user.selectOptions(within(edit).getByLabelText('Góc nhìn ban đầu'), 'Chếch bên phải');
    await user.click(within(edit).getByRole('button', { name: 'Lưu học liệu' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Sửa học liệu' })).not.toBeInTheDocument());
    expect(updated(calls)).toMatchObject({ cameraOrbit: '45deg 70deg 105%', altText: 'Điện Kính Thiên' });

    // Đưa ảnh lên đầu rồi lưu câu.
    await user.click(within(block).getByRole('button', { name: 'Đưa ảnh Đoan Môn lên trên' }));
    await user.click(within(block).getByRole('button', { name: 'Đưa ảnh Đoan Môn lên trên' }));
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(sentBody(calls)).toBeDefined());
    expect(sentBody(calls).resourceIds).toEqual([nextId, nextId - 2, nextId - 1]);
  });

  it('ảnh của di sản chưa có chú thích: phải viết chữ thay thế rồi mới tạo học liệu', async () => {
    signInAs('TEACHER');
    const calls = api([]);
    const { user, block } = await openEditor();
    await user.click(await within(await openLibrary(user, block)).findByRole('button', { name: 'Chọn ảnh: Ảnh 102' }));
    const add = await screen.findByRole('dialog', { name: 'Thêm học liệu' });
    expect(created(calls)).toBeUndefined();
    expect(within(add).queryByRole('tab')).not.toBeInTheDocument();
    await user.type(within(add).getByLabelText('Tiêu đề'), 'Cổng thành');
    await user.click(within(add).getByRole('button', { name: 'Thêm vào câu hỏi' }));
    expect(await within(add).findByText(/Vui lòng nhập chữ thay thế/)).toBeInTheDocument();
    expect(created(calls)).toBeUndefined();
    await user.type(within(add).getByLabelText('Chữ thay thế (bắt buộc)'), 'Cổng Đoan Môn');
    await user.click(within(add).getByRole('button', { name: 'Thêm vào câu hỏi' }));
    expect(await within(block).findByText('1/3 học liệu')).toBeInTheDocument();
    expect(created(calls)).toMatchObject({ mediaId: 102, title: 'Cổng thành', altText: 'Cổng Đoan Môn' });
  });

  it('máy chủ từ chối nguồn: báo lỗi trong hộp thoại chọn, câu không thêm học liệu nào', async () => {
    signInAs('TEACHER');
    api([], (call) =>
      call.path === '/teacher/resources' && call.method === 'POST'
        ? envelope(400, { errorCode: ERROR_CODES.invalid, message: 'Nguồn học liệu không hợp lệ.', errors: { mediaId: 'Nguồn học liệu không hợp lệ.' } })
        : undefined,
    );
    const { user, block } = await openEditor();
    const library = await openLibrary(user, block);
    await user.click(await within(library).findByRole('button', { name: 'Chọn âm thanh: Nhã nhạc cung đình' }));
    expect(await within(library).findByText(/Nguồn học liệu không hợp lệ/)).toBeInTheDocument();
    expect(within(block).getByText('0/3 học liệu')).toBeInTheDocument();
  });

  it('tải tệp lên: tệp sai định dạng hoặc quá 10 MB bị chặn; tệp MP3 hợp lệ gửi multipart kèm đoạn phát', async () => {
    signInAs('TEACHER');
    const calls = api([]);
    // Ô chọn tệp lọc theo `accept`; tắt lọc để thử tệp sai định dạng lọt qua (kéo thả, trình duyệt cũ).
    const { user, block } = await openEditor({ applyAccept: false });
    await user.click(within(block).getByRole('button', { name: 'Tải tệp lên' }));
    const add = await screen.findByRole('dialog', { name: 'Tải học liệu lên' });
    // Chọn tư liệu của di sản đã có hộp thoại riêng, hộp thoại này chỉ tải tệp.
    expect(within(add).queryByRole('tab')).not.toBeInTheDocument();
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

  it('đổi di sản của câu: gỡ học liệu lấy từ di sản cũ, giữ tệp thầy cô tải lên', async () => {
    signInAs('TEACHER');
    const calls = api(
      [resourceOf(1, { title: 'Đoan Môn' }), resourceOf(2, { type: 'AUDIO', source: 'FILE', title: 'Lời giảng', heritageId: null, heritageName: null, url: '/files/am-thanh/loi-giang.mp3' })],
      (call) => (call.path.startsWith('/public/heritages') ? envelope(200, { data: pageOf([heritageCardOf(12, { name: 'Cố đô Huế' })]) }) : undefined),
    );
    const { user, dialog, block } = await openEditor();
    expect(within(block).getByText('2/3 học liệu')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Đổi di sản' }));
    await user.click(await screen.findByRole('button', { name: /Cố đô Huế/ }));
    expect(within(block).getByText('1/3 học liệu')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(sentBody(calls)).toBeDefined());
    expect(sentBody(calls)).toMatchObject({ heritageId: 12, resourceIds: [2] });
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
