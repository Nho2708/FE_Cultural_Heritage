import { MESSAGES } from '@dsvhvn/dung-chung';
import { ERROR_CODES, type AdminSubject } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { adminSubjectOf, gradeCatalogOf, gradeSubjectItemOf } from '../../test/curriculumFixtures';
import { envelope, mockApi, userOf, type FetchCall } from '../../test/fixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Khối và môn học của quản trị hệ thống: bảng môn học, thêm, sửa, ngừng dùng, dùng lại môn; môn của từng khối 6-12, gắn, bỏ, gắn lại.

const SUBJECTS: AdminSubject[] = [
  adminSubjectOf(1, { name: 'Tự nhiên và Xã hội', grades: [1, 2, 3], sortOrder: 1 }),
  adminSubjectOf(2, { name: 'Lịch sử và Địa lí', grades: [4, 5, 6, 7, 8, 9], topicCount: 120, sortOrder: 2 }),
  adminSubjectOf(3, { name: 'Lịch sử', grades: [10, 11, 12], topicCount: 45, sortOrder: 3 }),
  adminSubjectOf(9, { name: 'Giáo dục địa phương', sortOrder: 110 }),
  adminSubjectOf(10, { name: 'Môn cũ', isActive: false, sortOrder: 111 }),
];

// Khối 7 có liên kết đã bỏ với Giáo dục địa phương (mã 44).
const CATALOG = gradeCatalogOf({ 7: [gradeSubjectItemOf(44, { subjectId: 9, subjectName: 'Giáo dục địa phương', isActive: false, topicCount: 0 })] });

function api(extra?: (call: FetchCall) => Response | undefined) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('ADMIN') });
      if (call.path === '/admin/subjects' && call.method === 'GET') return envelope(200, { data: { items: SUBJECTS } });
      if (call.path.startsWith('/grades')) return envelope(200, { data: { items: CATALOG } });
      return undefined;
    },
  );
}

describe('Khối và môn học của quản trị hệ thống', () => {
  it('có mục điều hướng trong nhóm Môn học và bài học; bảng môn học; chỉ khối 6-12, mỗi khối kèm môn của khối', async () => {
    signInAs('ADMIN');
    const calls = api();
    renderApp('/quan-tri/khoi-va-mon-hoc');

    const nav = await screen.findByRole('navigation', { name: 'Quản trị hệ thống' });
    expect(within(nav).getByRole('link', { name: 'Khối và môn học' })).toHaveAttribute('href', '/quan-tri/khoi-va-mon-hoc');
    const table = await screen.findByRole('table', { name: 'Môn học' });
    const history = within(table).getByRole('row', { name: /Lịch sử và Địa lí/ });
    // Cột khối đang gắn chỉ hiện khối 6-12.
    expect(within(history).getByText('Khối 6, Khối 7, Khối 8, Khối 9')).toBeInTheDocument();
    expect(within(history).getByText('120')).toBeInTheDocument();
    expect(within(within(table).getByRole('row', { name: /Môn cũ/ })).getByText('Đã ngừng dùng')).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/grades?includeInactive=true')).toBe(true);

    expect(await screen.findByRole('heading', { level: 3, name: /Khối 6/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: /Khối 12/ })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: /Khối 5/ })).not.toBeInTheDocument();
    const gradeSeven = screen.getByRole('region', { name: /Khối 7/ });
    expect(within(gradeSeven).getByText('Lịch sử và Địa lí')).toBeInTheDocument();
    expect(within(gradeSeven).getByText('Đã bỏ khỏi khối')).toBeInTheDocument();
  });

  it('Thêm môn học: thiếu tên thì báo, không gọi máy chủ; trùng tên thì câu 409 hiện dưới ô tên; đủ thì gửi đúng thân', async () => {
    signInAs('ADMIN');
    const duplicate = 'Tên môn học "Lịch sử" đã có môn "Lịch sử".';
    const calls = api((call) => {
      if (call.method !== 'POST' || call.path !== '/admin/subjects') return undefined;
      const body = call.body as { name: string };
      return body.name === 'lịch sử'
        ? envelope(409, { errorCode: ERROR_CODES.duplicate, message: duplicate, errors: { name: duplicate } })
        : envelope(201, { data: adminSubjectOf(12, { name: body.name }), message: 'Thêm môn học thành công.' });
    });
    const user = userEvent.setup();
    renderApp('/quan-tri/khoi-va-mon-hoc');

    await user.click(await screen.findByRole('button', { name: 'Thêm môn học' }));
    const dialog = await screen.findByRole('dialog', { name: 'Thêm môn học' });
    await user.click(within(dialog).getByRole('button', { name: 'Thêm môn học' }));
    expect(await within(dialog).findByText('Vui lòng nhập tên môn học.')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);

    await user.type(within(dialog).getByLabelText('Tên môn học'), 'lịch sử');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm môn học' }));
    expect(await within(dialog).findByText(duplicate)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Tên môn học')).toHaveAttribute('aria-invalid', 'true');

    await user.clear(within(dialog).getByLabelText('Tên môn học'));
    await user.type(within(dialog).getByLabelText('Tên môn học'), '  Giáo dục công dân ');
    await user.type(within(dialog).getByLabelText('Thứ tự (không bắt buộc)'), '1.5');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm môn học' }));
    expect(await within(dialog).findByText(/Thứ tự không hợp lệ/)).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText('Thứ tự (không bắt buộc)'));
    await user.click(within(dialog).getByRole('button', { name: 'Thêm môn học' }));

    expect(await screen.findByText('Thêm môn học thành công.')).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'POST').at(-1)?.body).toEqual({ name: 'Giáo dục công dân', sortOrder: null });
  });

  it('Sửa môn học: hộp điền sẵn tên và thứ tự, lưu gửi PUT', async () => {
    signInAs('ADMIN');
    const calls = api((call) =>
      call.method === 'PUT' && call.path === '/admin/subjects/3'
        ? envelope(200, { data: adminSubjectOf(3, { name: 'Lịch sử (cấp 3)' }), message: 'Lưu môn học thành công.' })
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/quan-tri/khoi-va-mon-hoc');

    await user.click(await screen.findByRole('button', { name: 'Sửa môn Lịch sử' }));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa môn học' });
    expect(within(dialog).getByLabelText('Tên môn học')).toHaveValue('Lịch sử');
    expect(within(dialog).getByLabelText('Thứ tự (không bắt buộc)')).toHaveValue('3');
    await user.type(within(dialog).getByLabelText('Tên môn học'), ' (cấp 3)');
    await user.click(within(dialog).getByRole('button', { name: 'Lưu môn học' }));

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ name: 'Lịch sử (cấp 3)', sortOrder: 3 }));
    expect(await screen.findByText('Lưu môn học thành công.')).toBeInTheDocument();
  });

  it('Ngừng dùng môn cần xác nhận; Dùng lại gọi ngay', async () => {
    signInAs('ADMIN');
    const calls = api((call) => {
      if (call.path === '/admin/subjects/9/deactivate') return envelope(200, { data: adminSubjectOf(9, { isActive: false }), message: 'Đã ngừng dùng môn học.' });
      if (call.path === '/admin/subjects/10/activate') return envelope(200, { data: adminSubjectOf(10), message: 'Đã dùng lại môn học.' });
      return undefined;
    });
    const user = userEvent.setup();
    renderApp('/quan-tri/khoi-va-mon-hoc');

    await user.click(await screen.findByRole('button', { name: 'Ngừng dùng môn Giáo dục địa phương' }));
    const confirm = await screen.findByRole('dialog', { name: 'Ngừng dùng môn học?' });
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await user.click(within(confirm).getByRole('button', { name: 'Ngừng dùng' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/admin/subjects/9/deactivate')).toBe(true));
    expect(await screen.findByText('Đã ngừng dùng môn học.')).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Dùng lại môn Môn cũ' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/admin/subjects/10/activate')).toBe(true));
  });

  it('Gắn môn cho khối: chỉ môn đang dùng chưa gắn; khối đã có môn thì câu 409 hiện dưới ô chọn; thành công thì báo', async () => {
    signInAs('ADMIN');
    const taken = 'Môn học "Giáo dục địa phương" không hợp lệ: khối 8 đã có môn Giáo dục địa phương.';
    const calls = api((call) => {
      if (call.method !== 'POST' || call.path !== '/admin/grade-subjects') return undefined;
      const body = call.body as { gradeId: number };
      return body.gradeId === 8
        ? envelope(409, { errorCode: ERROR_CODES.duplicate, message: taken, errors: { subjectId: taken } })
        : envelope(201, { data: { id: 50, gradeId: 6, gradeName: 'Khối 6', subjectId: 9, subjectName: 'Giáo dục địa phương', isActive: true, subjectIsActive: true }, message: 'Đã gắn môn cho khối.' });
    });
    const user = userEvent.setup();
    renderApp('/quan-tri/khoi-va-mon-hoc');

    const gradeSix = await screen.findByRole('region', { name: /Khối 6/ });
    const select = await within(gradeSix).findByLabelText('Gắn môn cho khối 6');
    await waitFor(() =>
      expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Chọn môn học', 'Tự nhiên và Xã hội', 'Lịch sử', 'Giáo dục địa phương']),
    );
    await user.click(within(gradeSix).getByRole('button', { name: 'Gắn môn' }));
    expect(await within(gradeSix).findByText('Vui lòng nhập môn học.')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);

    await user.selectOptions(select, 'Giáo dục địa phương');
    await user.click(within(gradeSix).getByRole('button', { name: 'Gắn môn' }));
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ gradeId: 6, subjectId: 9 }));
    expect(await screen.findByText('Đã gắn môn cho khối.')).toBeInTheDocument();

    const gradeEight = screen.getByRole('region', { name: /Khối 8/ });
    await user.selectOptions(within(gradeEight).getByLabelText('Gắn môn cho khối 8'), 'Giáo dục địa phương');
    await user.click(within(gradeEight).getByRole('button', { name: 'Gắn môn' }));
    expect(await within(gradeEight).findByText(taken)).toBeInTheDocument();
  });

  it('Bỏ môn khỏi khối cần xác nhận; Gắn lại gọi ngay, môn đang ngừng thì câu 400 của máy chủ hiện ra', async () => {
    signInAs('ADMIN');
    const inactive = 'Môn học của khối không hợp lệ: môn Giáo dục địa phương của khối 7 đang ngừng dùng.';
    const calls = api((call) => {
      if (call.path === '/admin/grade-subjects/6/deactivate') return envelope(200, { data: null, message: 'Đã bỏ môn khỏi khối.' });
      if (call.path === '/admin/grade-subjects/44/activate') return envelope(400, { errorCode: ERROR_CODES.invalid, message: inactive });
      return undefined;
    });
    const user = userEvent.setup();
    renderApp('/quan-tri/khoi-va-mon-hoc');

    await user.click(await screen.findByRole('button', { name: 'Bỏ môn Lịch sử và Địa lí khỏi khối 6' }));
    const confirm = await screen.findByRole('dialog', { name: 'Bỏ môn khỏi khối?' });
    expect(within(confirm).getByText(/3 chủ đề chương trình của môn ở khối này sẽ ẩn với giáo viên/)).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await user.click(within(confirm).getByRole('button', { name: 'Bỏ khỏi khối' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/admin/grade-subjects/6/deactivate')).toBe(true));

    await user.click(await screen.findByRole('button', { name: 'Gắn lại môn Giáo dục địa phương cho khối 7' }));
    expect(await screen.findByText(inactive)).toBeInTheDocument();
  });

  it('quản trị trường không mở được trang này: báo không có quyền', async () => {
    signInAs('ORG_ADMIN');
    mockApi((call) => (call.path === '/me' ? envelope(200, { data: userOf('ORG_ADMIN') }) : undefined));
    renderApp('/quan-tri/khoi-va-mon-hoc');
    expect(await screen.findByText(MESSAGES.forbidden)).toBeInTheDocument();
  });
});
