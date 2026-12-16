import { MESSAGES } from '@dsvhvn/dung-chung';
import type { LessonLibraryItem } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { schoolOf } from '../../test/billingFixtures';
import { gradesRoute } from '../../test/curriculumFixtures';
import { envelope, mockApi, userOf, type FetchCall } from '../../test/fixtures';
import { libraryDetailOf, libraryItemOf } from '../../test/lessonFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Thư viện bài mẫu của quản trị trường: cùng danh sách và bản xem trước với giáo viên nhưng chỉ đọc (không "Dùng bài mẫu…"), không gọi
// hạn mức hay chủ đề chương trình của giáo viên; bộ lọc chỉ có cấp 2, cấp 3 và khối 6-12.

function pageOf(items: LessonLibraryItem[]) {
  return { items, page: 1, pageSize: 20, totalItems: items.length, totalPages: items.length ? 1 : 0 };
}

function api(items: LessonLibraryItem[], extra?: (call: FetchCall) => Response | undefined) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('ORG_ADMIN') });
      if (call.path === '/org') return envelope(200, { data: schoolOf(true) });
      if (call.path.startsWith('/org/lesson-library?')) return envelope(200, { data: pageOf(items) });
      return gradesRoute(call);
    },
  );
}

const lastList = (calls: FetchCall[]) => calls.filter((c) => c.path.startsWith('/org/lesson-library?')).at(-1)?.path ?? '';

describe('Thư viện bài mẫu của quản trị trường', () => {
  it('có mục điều hướng trong khu trường; thẻ bài chỉ có Xem trước; không gọi đường của giáo viên', async () => {
    signInAs('ORG_ADMIN');
    const calls = api([libraryItemOf(1, { title: 'Ngọ Môn và Kinh thành Huế', useCount: 3 }), libraryItemOf(2, { title: 'Vịnh Hạ Long' })]);
    renderApp('/truong/thu-vien-bai-mau');

    const nav = await screen.findByRole('navigation', { name: 'Quản trị trường' });
    expect(within(nav).getByRole('link', { name: 'Thư viện bài mẫu' })).toHaveAttribute('href', '/truong/thu-vien-bai-mau');
    expect(await screen.findByText(/2 bài mẫu cấp 2 và cấp 3 dùng chung cho mọi trường/)).toBeInTheDocument();
    const cards = await screen.findAllByRole('listitem', { name: /Ngọ Môn|Vịnh Hạ Long/ });
    expect(cards).toHaveLength(2);
    expect(within(cards[0]!).getByText('Cấp 2 · Khối 7')).toBeInTheDocument();
    expect(within(cards[0]!).getByText(/3 lượt dùng/)).toBeInTheDocument();
    expect(within(cards[0]!).getByRole('button', { name: 'Xem trước "Ngọ Môn và Kinh thành Huế"' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Dùng bài mẫu/ })).not.toBeInTheDocument();
    expect(calls.some((c) => c.path.startsWith('/teacher/'))).toBe(false);
  });

  it('lọc theo môn học của khối gửi gradeSubjectId, không đọc lớp của giáo viên', async () => {
    signInAs('ORG_ADMIN');
    const calls = api([libraryItemOf(1)]);
    const user = userEvent.setup();
    renderApp('/truong/thu-vien-bai-mau');

    await screen.findByRole('listitem', { name: 'Bài mẫu số 1' });
    await screen.findByRole('option', { name: 'Khối 8 · Lịch sử và Địa lí' });
    await user.selectOptions(screen.getByLabelText('Môn học'), '8');
    await waitFor(() => expect(lastList(calls)).toMatch(/gradeSubjectId=8/));
    expect(calls.some((c) => c.path.startsWith('/teacher/'))).toBe(false);
  });

  it('bộ lọc chỉ có cấp 2, cấp 3 và khối 6-12, gửi đúng tham số; không có ô chủ đề chương trình', async () => {
    signInAs('ORG_ADMIN');
    const calls = api([libraryItemOf(1)]);
    const user = userEvent.setup();
    const { router } = renderApp('/truong/thu-vien-bai-mau');

    await screen.findByRole('listitem', { name: 'Bài mẫu số 1' });
    const level = screen.getByLabelText('Cấp');
    expect(within(level).getAllByRole('option').map((o) => o.textContent)).toEqual(['Tất cả cấp', 'Cấp 2', 'Cấp 3']);
    const grade = screen.getByLabelText('Khối');
    expect(within(grade).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Tất cả khối',
      'Khối 6',
      'Khối 7',
      'Khối 8',
      'Khối 9',
      'Khối 10',
      'Khối 11',
      'Khối 12',
    ]);

    await user.selectOptions(level, '3');
    await user.selectOptions(grade, '10');
    await waitFor(() => expect(lastList(calls)).toMatch(/level=3/));
    expect(lastList(calls)).toMatch(/grade=10/);
    expect(router.state.location.search).toContain('khoi=10');
    expect(screen.queryByLabelText(/Chủ đề chương trình/)).not.toBeInTheDocument();
    expect(calls.some((c) => c.path.startsWith('/teacher/'))).toBe(false);
  });

  it('Xem trước mở bài như học sinh thấy, chỉ đọc, không có nút dùng bài mẫu', async () => {
    signInAs('ORG_ADMIN');
    const calls = api([libraryItemOf(1, { title: 'Ngọ Môn và Kinh thành Huế' })], (call) =>
      call.path === '/org/lesson-library/1' ? envelope(200, { data: libraryDetailOf(1) }) : undefined,
    );
    const user = userEvent.setup();
    renderApp('/truong/thu-vien-bai-mau');

    await user.click(await screen.findByRole('button', { name: 'Xem trước "Ngọ Môn và Kinh thành Huế"' }));
    const dialog = await screen.findByRole('dialog', { name: 'Xem trước bài mẫu: Ngọ Môn và Kinh thành Huế' });
    expect(await within(dialog).findByText(/Bài của Trần Văn Bình, Trường THCS Nguyễn Du/)).toBeInTheDocument();
    expect(within(dialog).getByText('Nội dung bài mẫu.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Dùng bài mẫu/ })).not.toBeInTheDocument();
    expect(calls.filter((c) => c.method !== 'GET')).toHaveLength(0);
  });

  it('giáo viên không mở được trang thư viện của khu trường', async () => {
    signInAs('TEACHER');
    mockApi((call) => (call.path === '/me' ? envelope(200, { data: userOf('TEACHER') }) : undefined));
    renderApp('/truong/thu-vien-bai-mau');

    expect(await screen.findByRole('heading', { level: 1, name: MESSAGES.forbidden })).toBeInTheDocument();
  });
});
