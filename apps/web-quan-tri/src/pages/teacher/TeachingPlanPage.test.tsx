import type { PlannedLesson, TeachingPlan } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { classOf, envelope, mockApi, schoolYearOf, userOf, type FetchCall } from '../../test/fixtures';
import { gradesRoute } from '../../test/curriculumFixtures';
import { assignedOf } from '../../test/lessonFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Kế hoạch dạy học của giáo viên: chọn năm học và môn học của khối (mặc định năm học đang mở và môn của khối có lớp thầy cô dạy), danh sách
// bài theo thứ tự kèm lớp đã giao, đổi thứ tự bằng nút mũi tên (lưu ngay), bật "Phải học xong bài trước", bỏ bài khỏi kế hoạch (máy chủ
// từ chối khi bài còn giao cho lớp), chỉ đọc khi máy chủ báo không sửa được.

function plannedOf(id: number, overrides: Partial<PlannedLesson> = {}): PlannedLesson {
  return {
    id,
    lessonId: id * 10,
    title: `Bài số ${id}`,
    status: 'PUBLISHED',
    teacherId: 1,
    teacherName: 'Trần Văn Bình',
    isMine: true,
    sortOrder: id,
    requiresPrevious: false,
    assignments: [],
    ...overrides,
  };
}

function planOf(overrides: Partial<TeachingPlan> = {}): TeachingPlan {
  return {
    id: 9,
    schoolYearId: 31,
    schoolYearName: '2026-2027',
    schoolYearStatus: 'ACTIVE',
    gradeSubjectId: 7,
    grade: 7,
    subjectName: 'Lịch sử và Địa lí',
    canEdit: true,
    lessons: [
      plannedOf(1, { title: 'Ngọ Môn', assignments: [assignedOf(1, { className: '7A1', accessCode: 'BH7F3K2Q' }), assignedOf(2, { classId: 3, className: '7A2', accessCode: 'BH9D4T6R' })] }),
      plannedOf(2, { title: 'Văn Miếu', assignments: [assignedOf(3, { className: '7A1', accessCode: 'BH4M8N2P' })] }),
      plannedOf(3, { title: 'Hoàng thành Thăng Long', isMine: false, teacherId: 2, teacherName: 'Lê Thu Hà' }),
    ],
    myClasses: [{ id: 1, name: '7A1', activeStudents: 3 }],
    ...overrides,
  };
}

const years = { items: [schoolYearOf(30, { name: '2025-2026', status: 'CLOSED' }), schoolYearOf(31)], page: 1, pageSize: 50, totalItems: 2, totalPages: 1 };
const classPage = { items: [classOf(1, { name: '7A1' }), classOf(2, { name: '9A3', grade: 9 })], page: 1, pageSize: 100, totalItems: 2, totalPages: 1 };

function api(plan: TeachingPlan, extra?: (call: FetchCall) => Response | undefined) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('TEACHER') });
      if (call.path.startsWith('/teacher/school-years')) return envelope(200, { data: years });
      if (call.path.startsWith('/teacher/classes?')) return envelope(200, { data: classPage });
      if (call.path.startsWith('/teacher/teaching-plans/find?')) return envelope(200, { data: plan });
      if (call.path.startsWith('/teacher/teaching-plans?')) {
        return envelope(200, {
          data: {
            items: [
              { id: 9, schoolYearId: 31, schoolYearName: '2026-2027', schoolYearStatus: 'ACTIVE', gradeSubjectId: 7, grade: 7, subjectName: 'Lịch sử và Địa lí', lessonCount: 3, classCount: 2, updatedAt: null },
              { id: 12, schoolYearId: 31, schoolYearName: '2026-2027', schoolYearStatus: 'ACTIVE', gradeSubjectId: 9, grade: 9, subjectName: 'Lịch sử và Địa lí', lessonCount: 1, classCount: 1, updatedAt: null },
            ],
          },
        });
      }
      return gradesRoute(call);
    },
  );
}

const titles = (list: HTMLElement) => within(list).getAllByRole('listitem', { name: /^Bài \d+:/ }).map((li) => li.getAttribute('aria-label'));

describe('Kế hoạch dạy học', () => {
  it('có trong menu của giáo viên; mặc định năm học đang mở và môn của khối có lớp thầy cô dạy; bài theo thứ tự kèm lớp đã giao và mã', async () => {
    signInAs('TEACHER');
    const calls = api(planOf());
    renderApp('/giao-vien/ke-hoach-day-hoc');

    const nav = await screen.findByRole('navigation', { name: 'Khu giáo viên' });
    expect(within(nav).getByRole('link', { name: 'Kế hoạch dạy học' })).toHaveAttribute('href', '/giao-vien/ke-hoach-day-hoc');
    const list = await screen.findByRole('list', { name: 'Các bài trong kế hoạch theo thứ tự' });
    expect(titles(list)).toEqual(['Bài 1: Ngọ Môn', 'Bài 2: Văn Miếu', 'Bài 3: Hoàng thành Thăng Long']);
    expect(calls.some((c) => c.path === '/teacher/teaching-plans/find?schoolYearId=31&gradeSubjectId=7')).toBe(true);
    expect(screen.getByLabelText('Năm học')).toHaveValue('31');
    expect(screen.getByLabelText('Môn học của khối')).toHaveValue('7');
    expect(screen.getByRole('heading', { name: 'Kế hoạch khối 7 · lịch sử và địa lí' })).toBeInTheDocument();

    const first = within(list).getByRole('listitem', { name: 'Bài 1: Ngọ Môn' });
    expect(within(first).getByText('Lớp 7A2')).toBeInTheDocument();
    expect(within(first).getByText('BH9D4T6R')).toBeInTheDocument();
    expect(within(first).getByRole('link', { name: 'Ngọ Môn' })).toHaveAttribute('href', '/giao-vien/bai-hoc/10');
    // Bài đầu không có ô "Phải học xong bài trước"; bài của thầy cô khác không có liên kết soạn.
    expect(within(first).queryByRole('checkbox')).not.toBeInTheDocument();
    const third = within(list).getByRole('listitem', { name: 'Bài 3: Hoàng thành Thăng Long' });
    expect(within(third).getByText('Thầy cô Lê Thu Hà soạn')).toBeInTheDocument();
    expect(within(third).queryByRole('link')).not.toBeInTheDocument();
    expect(within(third).getByText('chưa lớp nào')).toBeInTheDocument();
    // Lối tắt sang kế hoạch khác cùng năm học.
    expect(screen.getByRole('button', { name: 'Khối 9 · Lịch sử và Địa lí (1 bài)' })).toBeInTheDocument();
  });

  it('đưa bài xuống: thứ tự đổi ngay và lưu bằng danh sách mã bài trong kế hoạch theo thứ tự mới', async () => {
    signInAs('TEACHER');
    const plan = planOf();
    const reordered = { ...plan, lessons: [plan.lessons[1]!, plan.lessons[0]!, plan.lessons[2]!] };
    const calls = api(plan, (call) => (call.method === 'PUT' && call.path === '/teacher/teaching-plans/9/order' ? envelope(200, { data: reordered }) : undefined));
    const user = userEvent.setup();
    renderApp('/giao-vien/ke-hoach-day-hoc');

    const list = await screen.findByRole('list', { name: 'Các bài trong kế hoạch theo thứ tự' });
    expect(within(list).getByRole('button', { name: 'Đưa "Ngọ Môn" lên' })).toBeDisabled();
    await user.click(within(list).getByRole('button', { name: 'Đưa "Ngọ Môn" xuống' }));

    await waitFor(() => expect(titles(list)).toEqual(['Bài 1: Văn Miếu', 'Bài 2: Ngọ Môn', 'Bài 3: Hoàng thành Thăng Long']));
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ plannedLessonIds: [2, 1, 3] });
  });

  it('bật "Phải học xong bài trước" cho bài thứ hai gửi đúng bài trong kế hoạch', async () => {
    signInAs('TEACHER');
    const plan = planOf();
    const toggled = { ...plan, lessons: plan.lessons.map((l) => (l.id === 2 ? { ...l, requiresPrevious: true } : l)) };
    const calls = api(plan, (call) => (call.method === 'PUT' && call.path === '/teacher/planned-lessons/2' ? envelope(200, { data: toggled }) : undefined));
    const user = userEvent.setup();
    renderApp('/giao-vien/ke-hoach-day-hoc');

    const second = await screen.findByRole('listitem', { name: 'Bài 2: Văn Miếu' });
    await user.click(within(second).getByRole('checkbox', { name: /Phải học xong bài trước/ }));

    await waitFor(() => expect(within(second).getByRole('checkbox', { name: /Phải học xong bài trước/ })).toBeChecked());
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ requiresPrevious: true });
    expect(await screen.findByText('Đã bật "Phải học xong bài trước" cho bài "Văn Miếu".')).toBeInTheDocument();
  });

  it('bỏ bài còn giao cho lớp: máy chủ từ chối, câu lý do hiện trong hộp xác nhận', async () => {
    signInAs('TEACHER');
    const reason = 'Không thể bỏ bài khỏi kế hoạch. Bài còn đang giao cho lớp. Hãy rút bài khỏi các lớp trước.';
    api(planOf(), (call) => (call.method === 'DELETE' && call.path === '/teacher/planned-lessons/1' ? envelope(422, { errorCode: 'BLOCKED', message: reason }) : undefined));
    const user = userEvent.setup();
    renderApp('/giao-vien/ke-hoach-day-hoc');

    await user.click(await screen.findByRole('button', { name: 'Bỏ "Ngọ Môn" khỏi kế hoạch' }));
    const confirm = await screen.findByRole('dialog', { name: 'Bỏ bài "Ngọ Môn" khỏi kế hoạch?' });
    await user.click(within(confirm).getByRole('button', { name: 'Bỏ khỏi kế hoạch' }));
    expect(await within(confirm).findByText(reason)).toBeInTheDocument();
  });

  it('máy chủ báo không sửa được (canEdit = false): chỉ đọc, không có nút đổi thứ tự, ô "Phải học xong bài trước" bị khóa', async () => {
    signInAs('TEACHER');
    api(planOf({ canEdit: false, lessons: planOf().lessons.map((l) => ({ ...l, isMine: false })) }));
    renderApp('/giao-vien/ke-hoach-day-hoc');

    expect(await screen.findByText(/Thầy cô chỉ xem được kế hoạch này/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đưa ".*" (lên|xuống)/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /khỏi kế hoạch/ })).not.toBeInTheDocument();
    const second = screen.getByRole('listitem', { name: 'Bài 2: Văn Miếu' });
    expect(within(second).getByRole('checkbox', { name: /Phải học xong bài trước/ })).toBeDisabled();
  });

  it('lưu thứ tự bị 403: chuyển sang chỉ đọc kèm câu của máy chủ và trả lại thứ tự cũ', async () => {
    signInAs('TEACHER');
    const reason = 'Thầy cô không dạy lớp khối 7 trong năm học này nên không sửa được kế hoạch.';
    api(planOf(), (call) => (call.method === 'PUT' ? envelope(403, { errorCode: 'FORBIDDEN', message: reason }) : undefined));
    const user = userEvent.setup();
    renderApp('/giao-vien/ke-hoach-day-hoc');

    const list = await screen.findByRole('list', { name: 'Các bài trong kế hoạch theo thứ tự' });
    await user.click(within(list).getByRole('button', { name: 'Đưa "Văn Miếu" lên' }));

    expect(await screen.findByText(`${reason} Trang chỉ để xem.`)).toBeInTheDocument();
    expect(titles(list)).toEqual(['Bài 1: Ngọ Môn', 'Bài 2: Văn Miếu', 'Bài 3: Hoàng thành Thăng Long']);
    expect(within(list).queryByRole('button', { name: /Đưa/ })).not.toBeInTheDocument();
  });

  it('môn chưa có kế hoạch: hướng dẫn giao bài cho lớp; đổi môn thì lựa chọn nằm trên URL', async () => {
    signInAs('TEACHER');
    const calls = api(planOf({ id: null, lessons: [] }));
    const user = userEvent.setup();
    const { router } = renderApp('/giao-vien/ke-hoach-day-hoc');

    expect(await screen.findByText('Kế hoạch chưa có bài nào.')).toBeInTheDocument();
    expect(screen.getByText(/mở bài ở màn hình Bài học và bấm "Giao cho lớp"/)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Môn học của khối'), '9');
    expect(router.state.location.search).toContain('mon=9');
    await waitFor(() => expect(calls.some((c) => c.path === '/teacher/teaching-plans/find?schoolYearId=31&gradeSubjectId=9')).toBe(true));
  });
});
