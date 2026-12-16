import { MESSAGES } from '@dsvhvn/dung-chung';
import { ERROR_CODES, type SchoolYear } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { suggestSchoolYearName } from '../../components/schoolYear/schoolYearForm';
import { envelope, mockApi, schoolYearOf, userOf, type FetchCall } from '../../test/fixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Năm học của quản trị trường: bảng, thêm (ngày mặc định 05/09 - 31/05), sửa ngày và tên, đóng, mở lại; câu 409, 422 của máy chủ.

const YEARS: SchoolYear[] = [
  schoolYearOf(31, { name: '2026-2027', classCount: 4 }),
  schoolYearOf(32, { name: '2027-2028', classCount: 0 }),
  schoolYearOf(20, { name: '2025-2026', status: 'CLOSED', classCount: 6, startDate: '2025-08-15', endDate: '2026-06-30' }),
];

function api(years: SchoolYear[], extra?: (call: FetchCall) => Response | undefined) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('ORG_ADMIN') });
      if (call.path === '/org') return envelope(200, { data: null });
      if (call.path === '/org/school-years' && call.method === 'GET') return envelope(200, { data: { items: years } });
      return undefined;
    },
  );
}

describe('Năm học của quản trị trường', () => {
  it('có mục điều hướng trong nhóm Lớp học, học và thi; bảng hiện ngày, số lớp, trạng thái', async () => {
    signInAs('ORG_ADMIN');
    api(YEARS);
    renderApp('/truong/nam-hoc');

    const nav = await screen.findByRole('navigation', { name: 'Quản trị trường' });
    expect(within(nav).getByRole('link', { name: 'Năm học' })).toHaveAttribute('href', '/truong/nam-hoc');
    const table = await screen.findByRole('table', { name: 'Năm học' });
    const closed = within(table).getByRole('row', { name: /2025-2026/ });
    expect(within(closed).getByText('15/08/2025')).toBeInTheDocument();
    expect(within(closed).getByText('30/06/2026')).toBeInTheDocument();
    expect(within(closed).getByText('6')).toBeInTheDocument();
    expect(within(closed).getByText('Đã đóng')).toBeInTheDocument();
    expect(within(within(table).getByRole('row', { name: /2026-2027/ })).getByText('Đang mở')).toBeInTheDocument();
    expect(screen.getByText(/3 năm học, 2 năm học đang mở/)).toBeInTheDocument();
  });

  it('trường chưa có năm học: báo rõ giáo viên chưa tạo được lớp', async () => {
    signInAs('ORG_ADMIN');
    api([]);
    renderApp('/truong/nam-hoc');
    expect(await screen.findByText('Trường chưa có năm học nào.')).toBeInTheDocument();
    expect(screen.getByText(/Thêm năm học để giáo viên tạo được lớp/)).toBeInTheDocument();
  });

  it('Thêm năm học: gợi ý tên, kiểm tên và ngày trước khi gửi, bỏ trống ngày thì gửi null; trùng tên thì câu 409 hiện dưới ô tên', async () => {
    signInAs('ORG_ADMIN');
    const duplicate = 'Năm học "2028-2029" đã được sử dụng: trường đã có năm học 2028-2029.';
    let posts = 0;
    const calls = api([], (call) => {
      if (call.method !== 'POST' || call.path !== '/org/school-years') return undefined;
      posts += 1;
      return posts === 1
        ? envelope(409, { errorCode: ERROR_CODES.duplicate, message: duplicate, errors: { name: duplicate } })
        : envelope(201, { data: schoolYearOf(40, { name: '2028-2029' }), message: 'Thêm năm học thành công.' });
    });
    const user = userEvent.setup();
    renderApp('/truong/nam-hoc');

    await user.click(await screen.findByRole('button', { name: 'Thêm năm học' }));
    const dialog = await screen.findByRole('dialog', { name: 'Thêm năm học' });
    const name = within(dialog).getByLabelText('Năm học');
    expect(name).toHaveValue(suggestSchoolYearName([]));

    await user.clear(name);
    await user.type(name, '2028-2030');
    await user.type(within(dialog).getByLabelText('Ngày bắt đầu (không bắt buộc)'), '31/02/2028');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm năm học' }));
    expect(await within(dialog).findByText(/Năm học không hợp lệ: phải đúng dạng YYYY-YYYY/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Ngày bắt đầu không hợp lệ: nhập theo dạng ngày\/tháng\/năm/)).toBeInTheDocument();

    await user.clear(name);
    await user.type(name, '2028-2029');
    expect(within(dialog).getByText('Bỏ trống thì lấy ngày 31/05/2029.')).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText('Ngày bắt đầu (không bắt buộc)'));
    await user.type(within(dialog).getByLabelText('Ngày bắt đầu (không bắt buộc)'), '01/01/2029');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm năm học' }));
    expect(await within(dialog).findByText('Ngày bắt đầu không hợp lệ: phải nằm trong năm 2028.')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);

    await user.clear(within(dialog).getByLabelText('Ngày bắt đầu (không bắt buộc)'));
    await user.click(within(dialog).getByRole('button', { name: 'Thêm năm học' }));
    expect(await within(dialog).findByText(duplicate)).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ name: '2028-2029', startDate: null, endDate: null });

    await user.type(within(dialog).getByLabelText('Ngày bắt đầu (không bắt buộc)'), '15/08/2028');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm năm học' }));
    expect(await screen.findByText('Thêm năm học thành công.')).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'POST').at(-1)?.body).toEqual({ name: '2028-2029', startDate: '2028-08-15', endDate: null });
  });

  it('Sửa năm học đã có lớp: ô tên khóa, chỉ sửa ngày; gửi PUT với ngày mới', async () => {
    signInAs('ORG_ADMIN');
    const calls = api(YEARS, (call) =>
      call.method === 'PUT' && call.path === '/org/school-years/31'
        ? envelope(200, { data: schoolYearOf(31, { endDate: '2027-06-15' }), message: 'Lưu năm học thành công.' })
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/truong/nam-hoc');

    await user.click(await screen.findByRole('button', { name: 'Sửa năm học 2026-2027' }));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa năm học' });
    expect(within(dialog).getByLabelText('Năm học')).toHaveAttribute('readonly');
    expect(within(dialog).getByText('Năm học đã có 4 lớp nên chỉ sửa được ngày.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Ngày bắt đầu (không bắt buộc)')).toHaveValue('05/09/2026');
    const end = within(dialog).getByLabelText('Ngày kết thúc (không bắt buộc)');
    await user.clear(end);
    await user.type(end, '15/06/2027');
    await user.click(within(dialog).getByRole('button', { name: 'Lưu năm học' }));

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ name: '2026-2027', startDate: '2026-09-05', endDate: '2027-06-15' }));
    expect(await screen.findByText('Lưu năm học thành công.')).toBeInTheDocument();
  });

  it('Đổi tên năm học mà máy chủ báo đã có lớp: câu 422 hiện trong hộp thoại, hộp vẫn mở', async () => {
    signInAs('ORG_ADMIN');
    const blocked = 'Không thể đổi tên năm học. Năm học 2027-2028 đã có 1 lớp; chỉ sửa được ngày bắt đầu và ngày kết thúc.';
    api(YEARS, (call) => (call.method === 'PUT' ? envelope(422, { errorCode: ERROR_CODES.blocked, message: blocked }) : undefined));
    const user = userEvent.setup();
    renderApp('/truong/nam-hoc');

    await user.click(await screen.findByRole('button', { name: 'Sửa năm học 2027-2028' }));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa năm học' });
    const name = within(dialog).getByLabelText('Năm học');
    expect(name).not.toHaveAttribute('readonly');
    await user.clear(name);
    await user.type(name, '2029-2030');
    // Ngày cũ không còn khớp tên mới: phải sửa ngày theo tên.
    await user.click(within(dialog).getByRole('button', { name: 'Lưu năm học' }));
    expect(await within(dialog).findByText('Ngày bắt đầu không hợp lệ: phải nằm trong năm 2029.')).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText('Ngày bắt đầu (không bắt buộc)'));
    await user.type(within(dialog).getByLabelText('Ngày bắt đầu (không bắt buộc)'), '05/09/2029');
    await user.clear(within(dialog).getByLabelText('Ngày kết thúc (không bắt buộc)'));
    await user.type(within(dialog).getByLabelText('Ngày kết thúc (không bắt buộc)'), '31/05/2030');
    await user.click(within(dialog).getByRole('button', { name: 'Lưu năm học' }));
    expect(await within(dialog).findByText(blocked)).toBeInTheDocument();
  });

  it('Đóng năm học cần xác nhận; Mở lại gọi ngay', async () => {
    signInAs('ORG_ADMIN');
    const calls = api(YEARS, (call) => {
      if (call.path === '/org/school-years/31/close') return envelope(200, { data: schoolYearOf(31, { status: 'CLOSED' }), message: 'Đã đóng năm học.' });
      if (call.path === '/org/school-years/20/reopen') return envelope(200, { data: schoolYearOf(20), message: 'Đã mở lại năm học.' });
      return undefined;
    });
    const user = userEvent.setup();
    renderApp('/truong/nam-hoc');

    await user.click(await screen.findByRole('button', { name: 'Đóng năm học 2026-2027' }));
    const confirm = await screen.findByRole('dialog', { name: 'Đóng năm học?' });
    expect(within(confirm).getByText(/Giáo viên không tạo được lớp mới trong năm học này/)).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await user.click(within(confirm).getByRole('button', { name: 'Đóng năm học' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/org/school-years/31/close')).toBe(true));
    expect(await screen.findByText('Đã đóng năm học.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mở lại năm học 2025-2026' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/org/school-years/20/reopen')).toBe(true));
  });

  it('giáo viên không mở được trang này: báo không có quyền', async () => {
    signInAs('TEACHER');
    mockApi((call) => (call.path === '/me' ? envelope(200, { data: userOf('TEACHER') }) : undefined));
    renderApp('/truong/nam-hoc');
    expect(await screen.findByText(MESSAGES.forbidden)).toBeInTheDocument();
  });
});
