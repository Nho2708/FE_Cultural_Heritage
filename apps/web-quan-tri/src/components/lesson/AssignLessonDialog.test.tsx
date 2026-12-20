import type { AssignedLesson, LessonRow } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { classOf, envelope, mockApi, userOf, type FetchCall } from '../../test/fixtures';
import { gradesRoute } from '../../test/curriculumFixtures';
import { assignedOf, lessonRowOf, quotaOf } from '../../test/lessonFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Hộp "Giao cho lớp" mở từ danh sách Bài học: lớp đã giao kèm mã riêng (sao chép, hiện mã và gửi thông báo, sửa giờ, rút bài), giao thêm
// cho nhiều lớp cùng khối trong năm học đang mở, kiểm giờ mở và hạn, câu từ chối của máy chủ hiện ngay trong hộp.

const classPage = {
  items: [
    classOf(1, { name: '7A1' }),
    classOf(3, { name: '7A2' }),
    classOf(4, { name: '7A3' }),
    classOf(5, { name: '7A9', schoolYear: '2025-2026', schoolYearId: 30, schoolYearStatus: 'CLOSED' }),
    classOf(2, { name: '9A3', grade: 9 }),
  ],
  page: 1,
  pageSize: 100,
  totalItems: 5,
  totalPages: 1,
};

const ROW: LessonRow = lessonRowOf(5, {
  title: 'Ngọ Môn',
  status: 'PUBLISHED',
  classId: null,
  className: null,
  accessCode: null,
  assignments: [
    { id: 1, classId: 1, className: '7A1', accessCode: 'BH7F3K2Q' },
    { id: 2, classId: 3, className: '7A2', accessCode: 'BH9D4T6R' },
  ],
});

const ASSIGNED: AssignedLesson[] = [
  assignedOf(1, { classId: 1, className: '7A1', accessCode: 'BH7F3K2Q', openedCount: 2 }),
  assignedOf(2, { classId: 3, className: '7A2', accessCode: 'BH9D4T6R', assignedByName: 'Lê Thu Hà', canManage: false }),
];

function api(extra?: (call: FetchCall) => Response | undefined, assigned: AssignedLesson[] = ASSIGNED) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('TEACHER') });
      if (call.path.startsWith('/teacher/lessons?')) return envelope(200, { data: { items: [ROW], page: 1, pageSize: 20, totalItems: 1, totalPages: 1 } });
      if (call.path === '/teacher/lessons/ai-quota') return envelope(200, { data: quotaOf() });
      if (call.path.startsWith('/teacher/classes?')) return envelope(200, { data: classPage });
      if (call.path === '/teacher/lessons/5/assignments' && call.method === 'GET') return envelope(200, { data: { items: assigned } });
      return gradesRoute(call);
    },
  );
}

async function openDialog() {
  const user = userEvent.setup();
  renderApp('/giao-vien/bai-hoc');
  await user.click(await screen.findByRole('button', { name: 'Giao "Ngọ Môn" cho lớp' }));
  const dialog = await screen.findByRole('dialog', { name: 'Giao cho lớp' });
  return { user, dialog };
}

describe('Giao cho lớp', () => {
  it('liệt kê lớp đã giao kèm mã riêng; lớp của thầy cô khác chỉ xem; chỉ chọn được lớp cùng khối trong năm học đang mở chưa được giao', async () => {
    signInAs('TEACHER');
    api();
    const { dialog } = await openDialog();

    const mine = await within(dialog).findByRole('listitem', { name: 'Lớp 7A1' });
    expect(within(mine).getByText('BH7F3K2Q')).toBeInTheDocument();
    expect(within(mine).getByText(/Mở ngay · 2\/3 em đã mở bài/)).toBeInTheDocument();
    expect(within(mine).getByRole('button', { name: 'Sao chép mã bài học của lớp 7A1' })).toBeInTheDocument();
    expect(within(mine).getByRole('button', { name: 'Rút bài khỏi lớp' })).toBeInTheDocument();
    const other = within(dialog).getByRole('listitem', { name: 'Lớp 7A2' });
    expect(within(other).getByText('BH9D4T6R')).toBeInTheDocument();
    expect(within(other).getByText(/Thầy cô Lê Thu Hà giao bài cho lớp này/)).toBeInTheDocument();
    expect(within(other).queryByRole('button', { name: 'Rút bài khỏi lớp' })).not.toBeInTheDocument();

    expect(await within(dialog).findByRole('checkbox', { name: 'Lớp 7A3' })).toBeInTheDocument();
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(1);
  });

  it('lớp chỉ được phân công dạy môn khác thì không có trong danh sách giao; lớp được phân công đúng môn của bài thì có', async () => {
    signInAs('TEACHER');
    const page = {
      ...classPage,
      items: [
        ...classPage.items,
        classOf(6, { name: '7A4', isHomeroom: false, mySubjects: [{ gradeSubjectId: 99, subjectName: 'Ngữ văn' }] }),
        classOf(7, { name: '7A5', isHomeroom: false, mySubjects: [{ gradeSubjectId: 7, subjectName: 'Lịch sử và Địa lí' }] }),
      ],
    };
    api((call) => (call.path.startsWith('/teacher/classes?') ? envelope(200, { data: page }) : undefined));
    const { dialog } = await openDialog();

    expect(await within(dialog).findByRole('checkbox', { name: 'Lớp 7A5' })).toBeInTheDocument();
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(2);
    expect(within(dialog).queryByRole('checkbox', { name: 'Lớp 7A4' })).not.toBeInTheDocument();
  });

  it('giao thêm: chưa chọn lớp hoặc giờ sai thì báo ngay, không gọi máy chủ; đúng thì gửi giờ theo múi giờ Việt Nam', async () => {
    signInAs('TEACHER');
    const added = assignedOf(3, { classId: 4, className: '7A3', accessCode: 'BH4M8N2P', openAt: '2026-10-20T00:00:00Z' });
    const current = [...ASSIGNED];
    const calls = api((call) => {
      if (call.method !== 'POST' || call.path !== '/teacher/lessons/5/assignments') return undefined;
      current.push(added);
      return envelope(201, { data: { assigned: [added], assignments: current, message: 'Đã giao bài cho lớp 7A3.' } });
    }, current);
    const { user, dialog } = await openDialog();

    await user.click(await within(dialog).findByRole('button', { name: 'Giao bài' }));
    expect(await within(dialog).findByText('Vui lòng chọn ít nhất một lớp.')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('checkbox', { name: 'Lớp 7A3' }));
    await user.type(within(dialog).getByLabelText('Giờ mở bài (không bắt buộc)'), '07:00 20/10/2026');
    await user.type(within(dialog).getByLabelText('Hạn học xong (không bắt buộc)'), '07:00 19/10/2026');
    await user.click(within(dialog).getByRole('button', { name: 'Giao bài' }));
    expect(await within(dialog).findByText('Hạn học xong không hợp lệ: phải sau giờ mở bài.')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);

    await user.clear(within(dialog).getByLabelText('Hạn học xong (không bắt buộc)'));
    await user.type(within(dialog).getByLabelText('Hạn học xong (không bắt buộc)'), '07:00 27/10/2026');
    await user.click(within(dialog).getByRole('button', { name: 'Giao bài' }));

    expect(await within(dialog).findByText('Đã giao bài cho lớp 7A3.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ classIds: [4], openAt: '2026-10-20T07:00:00+07:00', dueAt: '2026-10-27T07:00:00+07:00' });
    expect(within(dialog).getByRole('listitem', { name: 'Lớp 7A3' })).toHaveTextContent('BH4M8N2P');
  });

  it('sửa giờ của một lớp: gửi giờ mở mới, để trống hạn là bỏ hạn', async () => {
    signInAs('TEACHER');
    const calls = api((call) =>
      call.method === 'PUT' && call.path === '/teacher/lesson-assignments/1'
        ? envelope(200, { data: assignedOf(1, { openAt: '2026-10-20T00:00:00Z' }), message: 'Đã lưu giờ của lớp 7A1.' })
        : undefined,
    );
    const { user, dialog } = await openDialog();

    const row = await within(dialog).findByRole('listitem', { name: 'Lớp 7A1' });
    await user.click(within(row).getByRole('button', { name: 'Sửa giờ' }));
    const form = within(row).getByRole('form', { name: 'Sửa giờ của lớp 7A1' });
    await user.type(within(form).getByLabelText('Giờ mở bài (không bắt buộc)'), '07:00 20/10/2026');
    await user.click(within(form).getByRole('button', { name: 'Lưu giờ' }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ openAt: '2026-10-20T07:00:00+07:00', dueAt: null }),
    );
    expect(await screen.findByText('Đã lưu giờ của lớp 7A1.')).toBeInTheDocument();
  });

  it('hiện mã và gửi thông báo cho đúng lớp đã giao', async () => {
    signInAs('TEACHER');
    const calls = api((call) =>
      call.method === 'POST' && call.path === '/teacher/lesson-assignments/1/notify'
        ? envelope(200, { data: { recipients: 3, message: 'Đã gửi thông báo cho 3 học sinh lớp 7A1.' } })
        : undefined,
    );
    const { user, dialog } = await openDialog();

    const row = await within(dialog).findByRole('listitem', { name: 'Lớp 7A1' });
    await user.click(within(row).getByRole('button', { name: 'Hiện mã và gửi thông báo' }));
    const code = await screen.findByRole('dialog', { name: 'Mã bài học' });
    expect(within(code).getByTestId('ma-bai-hoc')).toHaveTextContent('BH7F3K2Q');
    await user.click(within(code).getByRole('button', { name: 'Gửi thông báo cho lớp' }));
    const notify = await screen.findByRole('dialog', { name: 'Gửi thông báo cho lớp' });
    await user.click(within(notify).getByRole('button', { name: 'Gửi thông báo' }));

    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/teacher/lesson-assignments/1/notify')).toBe(true));
  });

  it('rút bài: học sinh đã mở bài thì máy chủ từ chối, câu lý do hiện trong hộp xác nhận', async () => {
    signInAs('TEACHER');
    const reason = 'Không thể rút bài khỏi lớp. Đã có học sinh mở bài hoặc làm bài kiểm tra. Hãy lưu trữ bài học nếu không muốn học sinh học tiếp.';
    const calls = api((call) =>
      call.method === 'DELETE' && call.path === '/teacher/lesson-assignments/1' ? envelope(422, { errorCode: 'BLOCKED', message: reason }) : undefined,
    );
    const { user, dialog } = await openDialog();

    const row = await within(dialog).findByRole('listitem', { name: 'Lớp 7A1' });
    await user.click(within(row).getByRole('button', { name: 'Rút bài khỏi lớp' }));
    const confirm = await screen.findByRole('dialog', { name: 'Rút bài khỏi lớp 7A1?' });
    expect(within(confirm).getByText(/Mã bài học BH7F3K2Q của lớp 7A1 sẽ hết hiệu lực/)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Rút bài' }));

    expect(await within(confirm).findByText(reason)).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'DELETE')).toHaveLength(1);
  });
});
