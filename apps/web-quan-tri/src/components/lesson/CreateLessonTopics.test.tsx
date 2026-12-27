import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { classOf, envelope, mockApi, userOf, type FetchCall } from '../../test/fixtures';
import { GRADE_FOUR_TOPICS, gradesRoute, heritageCardOf, topicOf } from '../../test/curriculumFixtures';
import { lessonOf, quotaOf } from '../../test/lessonFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Hộp Tạo bài học, bước Chọn di sản: ô "Chủ đề chương trình" theo môn học của khối đã chọn (nhóm theo chủ đề lớn), di sản của chủ đề,
// chủ đề "Địa phương em" và ẩn ô khi môn không có chủ đề. Trong dữ liệu mẫu, mã môn học của khối trùng số khối.

const classPage = {
  items: [classOf(1, { name: '7A1' }), classOf(2, { name: '4B1', grade: 4, schoolLevel: 1 })],
  page: 1,
  pageSize: 100,
  totalItems: 2,
  totalPages: 1,
};
const publicCards = [heritageCardOf(31, { name: 'Vịnh Hạ Long' }), heritageCardOf(32, { name: 'Đô thị cổ Hội An' })];
const topicCards = [heritageCardOf(21, { name: 'Hoàng thành Thăng Long' }), heritageCardOf(22, { name: 'Văn Miếu - Quốc Tử Giám' }), heritageCardOf(23, { name: 'Chùa Một Cột' })];

function api(topicsBySubject: Record<number, unknown[]>, extra?: (call: FetchCall) => Response | undefined) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('TEACHER') });
      if (call.path.startsWith('/teacher/lessons?')) return envelope(200, { data: { items: [], page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } });
      if (call.path === '/teacher/lessons/ai-quota') return envelope(200, { data: quotaOf() });
      if (call.path.startsWith('/teacher/classes?')) return envelope(200, { data: classPage });
      const topics = /^\/teacher\/curriculum-topics\?gradeSubjectId=(\d+)$/.exec(call.path);
      if (topics) return envelope(200, { data: { items: topicsBySubject[Number(topics[1])] ?? [] } });
      const heritages = /^\/teacher\/curriculum-topics\/(\d+)\/heritages$/.exec(call.path);
      if (heritages) return envelope(200, { data: { topic: topicOf(Number(heritages[1])), items: topicCards } });
      if (call.path.startsWith('/public/filters')) return envelope(200, { data: { provinces: [{ id: 1, code: '01', name: 'Thành phố Hà Nội', region: 'Bắc' }], regions: [], heritageTypes: [], recognitionLevels: [], periods: [] } });
      if (call.path.startsWith('/public/heritages')) return envelope(200, { data: { items: publicCards, page: 1, pageSize: 12, totalItems: 2, totalPages: 1 } });
      return gradesRoute(call);
    },
  );
}

async function chooseSubject(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, subject: string) {
  await user.selectOptions(await within(dialog).findByLabelText('Môn học của khối'), await within(dialog).findByRole('option', { name: subject }));
  await user.click(within(dialog).getByRole('button', { name: 'Tiếp tục' }));
}

async function openHeritageStep(subject: string) {
  const user = userEvent.setup();
  renderApp('/giao-vien/bai-hoc');
  await user.click(await screen.findByRole('button', { name: 'Tạo bài học' }));
  const dialog = await screen.findByRole('dialog', { name: 'Tạo bài học' });
  await chooseSubject(user, dialog, subject);
  return { user, dialog };
}

const SEVEN = 'Khối 7 · Lịch sử và Địa lí';
const EIGHT = 'Khối 8 · Lịch sử và Địa lí';

describe('Tạo bài học — chủ đề chương trình', () => {
  it('hiện ô chủ đề theo môn học của khối đã chọn, nhóm theo chủ đề lớn; gọi đúng môn', async () => {
    signInAs('TEACHER');
    const calls = api({ 7: GRADE_FOUR_TOPICS });
    const { dialog } = await openHeritageStep(SEVEN);

    const select = await within(dialog).findByLabelText(`Chủ đề chương trình (${SEVEN})`);
    expect(calls.some((c) => c.path === '/teacher/curriculum-topics?gradeSubjectId=7')).toBe(true);
    const groups = within(select).getAllByRole('group').map((g) => g.getAttribute('label'));
    expect(groups).toEqual(['Địa phương em (tỉnh, thành phố)', 'Đồng bằng Bắc Bộ', 'Bắc Trung Bộ và Nam Trung Bộ']);
    expect(within(select).getByRole('option', { name: 'Thăng Long - Hà Nội · 5 di sản' })).toBeInTheDocument();
    expect(within(select).getByRole('option', { name: 'Thiên nhiên và con người địa phương (chọn theo tỉnh của trường)' })).toBeInTheDocument();
    expect(within(select).getByRole('option', { name: /^Không chọn chủ đề/ })).toBeInTheDocument();
  });

  it('chọn chủ đề thì danh sách di sản là di sản của chủ đề; chọn được, lọc theo tên, bỏ chủ đề thì về danh sách thường; tạo bài gửi đúng di sản', async () => {
    signInAs('TEACHER');
    const calls = api({ 7: GRADE_FOUR_TOPICS }, (call) => {
      if (call.path === '/teacher/lessons' && call.method === 'POST') return envelope(201, { data: lessonOf({ id: 77 }), message: 'Tạo bài học thành công.' });
      if (call.path === '/teacher/lessons/77') return envelope(200, { data: lessonOf({ id: 77 }) });
      if (call.path === '/teacher/lessons/77/materials') return envelope(200, { data: { images: [], events: [] } });
      return undefined;
    });
    const { user, dialog } = await openHeritageStep(SEVEN);

    // Chưa chọn chủ đề: danh sách thường.
    expect(await within(dialog).findByRole('checkbox', { name: 'Vịnh Hạ Long' })).toBeInTheDocument();
    await user.selectOptions(await within(dialog).findByLabelText(`Chủ đề chương trình (${SEVEN})`), 'Thăng Long - Hà Nội · 5 di sản');

    expect(await within(dialog).findByRole('heading', { name: 'Di sản của chủ đề "Thăng Long - Hà Nội"' })).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/teacher/curriculum-topics/9/heritages')).toBe(true);
    expect(within(dialog).getByText('3 di sản đã xuất bản của chủ đề · chọn được nhiều di sản')).toBeInTheDocument();
    expect(within(dialog).queryByRole('checkbox', { name: 'Vịnh Hạ Long' })).not.toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Tìm trong các di sản của chủ đề'), 'văn miếu');
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(1);
    await user.clear(within(dialog).getByLabelText('Tìm trong các di sản của chủ đề'));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Hoàng thành Thăng Long' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Chùa Một Cột' }));
    expect(within(dialog).getByText('Đã chọn 2 di sản')).toBeInTheDocument();

    // Bỏ chủ đề: về danh sách thường, di sản đã chọn vẫn giữ.
    await user.selectOptions(within(dialog).getByLabelText(`Chủ đề chương trình (${SEVEN})`), '');
    expect(await within(dialog).findByRole('checkbox', { name: 'Vịnh Hạ Long' })).toBeInTheDocument();
    expect(within(dialog).getByText('Đã chọn 2 di sản')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Tạo bài học' }));
    await waitFor(() => expect(calls.find((c) => c.method === 'POST' && c.path === '/teacher/lessons')?.body).toEqual({ gradeSubjectId: 7, title: 'Hoàng thành Thăng Long', heritageIds: [21, 23] }));
  });

  it('Enter ở ô tìm di sản không tạo bài khi chưa bấm Tạo bài học', async () => {
    signInAs('TEACHER');
    const calls = api({ 7: GRADE_FOUR_TOPICS });
    const { user, dialog } = await openHeritageStep(SEVEN);
    await user.click(await within(dialog).findByRole('checkbox', { name: 'Vịnh Hạ Long' }));
    await user.type(within(dialog).getByLabelText('Tìm di sản theo tên'), 'hội an{Enter}');
    await user.selectOptions(within(dialog).getByLabelText(`Chủ đề chương trình (${SEVEN})`), 'Thăng Long - Hà Nội · 5 di sản');
    await user.type(await within(dialog).findByLabelText('Tìm trong các di sản của chủ đề'), 'văn miếu{Enter}');
    expect(calls.some((c) => c.method === 'POST' && c.path === '/teacher/lessons')).toBe(false);
    expect(within(dialog).getByText('Đã chọn 1 di sản')).toBeInTheDocument();
  });

  it('chủ đề "Địa phương em": nhắc chọn tỉnh của trường và giữ danh sách thường, có ô Tỉnh', async () => {
    signInAs('TEACHER');
    const calls = api({ 7: GRADE_FOUR_TOPICS });
    const { user, dialog } = await openHeritageStep(SEVEN);

    await user.selectOptions(await within(dialog).findByLabelText(`Chủ đề chương trình (${SEVEN})`), 'Thiên nhiên và con người địa phương (chọn theo tỉnh của trường)');

    expect(await within(dialog).findByText(/Hãy chọn tỉnh, thành phố của trường ở ô Tỉnh/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Tỉnh')).toBeInTheDocument();
    expect(within(dialog).getByRole('checkbox', { name: 'Vịnh Hạ Long' })).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/teacher/curriculum-topics/1/heritages')).toBe(false);

    await user.selectOptions(within(dialog).getByLabelText('Tỉnh'), 'Thành phố Hà Nội');
    await waitFor(() => expect(calls.filter((c) => c.path.startsWith('/public/heritages')).at(-1)?.path).toContain('provinceId=1'));
  });

  it('môn không có chủ đề (máy chủ trả danh sách rỗng): ẩn ô chọn, chọn di sản như cũ', async () => {
    signInAs('TEACHER');
    const calls = api({ 8: [] });
    const { dialog } = await openHeritageStep(EIGHT);

    expect(await within(dialog).findByRole('checkbox', { name: 'Vịnh Hạ Long' })).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/teacher/curriculum-topics?gradeSubjectId=8')).toBe(true);
    expect(within(dialog).queryByLabelText(/Chủ đề chương trình/)).not.toBeInTheDocument();
  });

  it('chủ đề chưa có di sản đã xuất bản: báo rỗng; đổi môn học của khối ở bước một thì bỏ chủ đề đã chọn', async () => {
    signInAs('TEACHER');
    api({ 7: GRADE_FOUR_TOPICS, 8: [topicOf(50, { grade: 8, groupTitle: 'Nhóm lớp 8', title: 'Chủ đề lớp 8' })] }, (call) =>
      call.path === '/teacher/curriculum-topics/8/heritages' ? envelope(200, { data: { topic: topicOf(8), items: [] } }) : undefined,
    );
    const { user, dialog } = await openHeritageStep(SEVEN);

    await user.selectOptions(await within(dialog).findByLabelText(`Chủ đề chương trình (${SEVEN})`), 'Sông Hồng và văn minh sông Hồng · 1 di sản');
    expect(await within(dialog).findByText('Chủ đề này chưa có di sản đã xuất bản.')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Quay lại' }));
    await chooseSubject(user, dialog, EIGHT);
    const select = await within(dialog).findByLabelText(`Chủ đề chương trình (${EIGHT})`);
    expect(select).toHaveValue('');
    expect(await within(dialog).findByRole('checkbox', { name: 'Vịnh Hạ Long' })).toBeInTheDocument();
  });
});
