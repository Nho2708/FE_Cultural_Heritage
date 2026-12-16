import { ERROR_CODES, type ClassRoom, type ClassStudent } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { classOf, classStudentOf, envelope, mockApi, schoolYearOf, studentPage, userOf, type FetchCall } from '../../test/fixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Lớp học theo vai trò của giáo viên: giáo viên chủ nhiệm sửa, xóa lớp, quản lý học sinh, chuyển lớp và lên lớp; giáo viên được phân công dạy môn
// chỉ xem lớp và học sinh. Em đã lên lớp vẫn hiện ở lớp cũ, đánh dấu rõ, không thao tác được.

const HOMEROOM = classOf(1, { name: '7A1', isHomeroom: true, mySubjects: [{ gradeSubjectId: 71, subjectName: 'Ngữ văn' }] });
const SUBJECT_ONLY = classOf(2, {
  name: '7A2',
  isHomeroom: false,
  homeroomTeacherName: 'Trần Thị Lan',
  mySubjects: [{ gradeSubjectId: 72, subjectName: 'Lịch sử và Địa lí' }],
});
const OTHER_HOMEROOM = classOf(3, { name: '7A3', activeStudentCount: 40 });
const NEXT_YEAR = classOf(4, { name: '8A1', grade: 8, schoolYear: '2027-2028', schoolYearId: 32, activeStudentCount: 0 });
const YEARS = [schoolYearOf(32, { name: '2027-2028' }), schoolYearOf(31, { name: '2026-2027' })];

function pageOf(items: ClassRoom[]) {
  return { items, page: 1, pageSize: 100, totalItems: items.length, totalPages: 1 };
}

function api(current: ClassRoom, students: ClassStudent[], extra?: (call: FetchCall) => Response | undefined) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('TEACHER') });
      if (call.path.startsWith('/teacher/school-years')) return envelope(200, { data: { items: YEARS } });
      if (call.path.startsWith('/teacher/classes?')) return envelope(200, { data: pageOf([HOMEROOM, SUBJECT_ONLY, OTHER_HOMEROOM, NEXT_YEAR]) });
      if (call.path === `/teacher/classes/${current.id}`) return envelope(200, { data: current });
      if (call.path.startsWith(`/teacher/classes/${current.id}/students?`)) return envelope(200, { data: studentPage(students) });
      return undefined;
    },
  );
}

const STUDENTS = [
  classStudentOf(11, { fullName: 'Lê Minh Khoa', studentCode: 'HS0011' }),
  classStudentOf(12, { fullName: 'Đỗ Gia Bảo', studentCode: 'HS0012', enrollmentStatus: 'COMPLETED' }),
];

describe('Lớp học theo vai trò của giáo viên', () => {
  it('danh sách lớp: nêu chủ nhiệm hay dạy môn nào; lớp chỉ được phân công không có nút sửa, xóa', async () => {
    signInAs('TEACHER');
    api(HOMEROOM, []);
    renderApp('/giao-vien/lop');

    const table = await screen.findByRole('table', { name: 'Lớp học' });
    const mine = within(table).getByRole('row', { name: /7A1/ });
    expect(within(mine).getByText('Chủ nhiệm')).toBeInTheDocument();
    expect(within(mine).getByText('Dạy Ngữ văn')).toBeInTheDocument();
    expect(within(mine).getByRole('button', { name: 'Sửa lớp 7A1' })).toBeInTheDocument();
    const taught = within(table).getByRole('row', { name: /7A2/ });
    expect(within(taught).getByText('Dạy Lịch sử và Địa lí')).toBeInTheDocument();
    expect(within(taught).getByText('Chủ nhiệm: Trần Thị Lan')).toBeInTheDocument();
    expect(within(taught).queryByRole('button')).not.toBeInTheDocument();
  });

  it('giáo viên dạy môn mở Chi tiết lớp: thấy giáo viên chủ nhiệm, danh sách học sinh chỉ xem, không có thêm, sửa, chuyển lớp, lên lớp', async () => {
    signInAs('TEACHER');
    api(SUBJECT_ONLY, [classStudentOf(21, { fullName: 'Phạm Thu Hà' })]);
    renderApp('/giao-vien/lop/2');

    expect(await screen.findByRole('heading', { level: 1, name: 'Lớp 7A2' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('Thầy cô dạy Lịch sử và Địa lí · chủ nhiệm: Trần Thị Lan')).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Học sinh của lớp' });
    expect(within(table).getByRole('row', { name: /Phạm Thu Hà/ })).toBeInTheDocument();
    expect(within(table).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(within(table).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText(/chỉ xem danh sách học sinh/)).toBeInTheDocument();
    for (const name of ['Sửa lớp', 'Lên lớp', 'Thêm học sinh', 'Nhập danh sách']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
  });

  it('giáo viên chủ nhiệm: em đã lên lớp đánh dấu "Đã lên lớp", không chọn, không thao tác; chuyển lớp chỉ sang lớp mình chủ nhiệm cùng khối, cùng năm học', async () => {
    signInAs('TEACHER');
    const busy = 'Không thể chuyển lớp. Học sinh Lê Minh Khoa đang làm bài kiểm tra. Hãy chờ em nộp bài hoặc hết giờ.';
    let posts = 0;
    const otherGrade = classOf(5, { name: '8A2', grade: 8, activeStudentCount: 10 });
    const calls = api(HOMEROOM, STUDENTS, (call) => {
      if (call.path.startsWith('/teacher/classes?')) return envelope(200, { data: pageOf([HOMEROOM, SUBJECT_ONLY, OTHER_HOMEROOM, NEXT_YEAR, otherGrade]) });
      if (call.method !== 'POST' || call.path !== '/teacher/classes/1/students/11/transfer') return undefined;
      posts += 1;
      return posts === 1
        ? envelope(422, { errorCode: ERROR_CODES.blocked, message: busy })
        : envelope(200, {
            data: { student: STUDENTS[0], fromClassId: 1, fromClassName: '7A1', toClassId: 3, toClassName: '7A3', message: 'Đã chuyển Lê Minh Khoa sang lớp 7A3.' },
            message: 'Đã chuyển Lê Minh Khoa sang lớp 7A3.',
          });
    });
    const user = userEvent.setup();
    renderApp('/giao-vien/lop/1');

    expect(await screen.findByText('Thầy cô chủ nhiệm lớp · dạy Ngữ văn', {}, { timeout: 5000 })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Học sinh của lớp' });
    const done = within(table).getByRole('row', { name: /Đỗ Gia Bảo/ });
    expect(within(done).getByText('Đã lên lớp')).toBeInTheDocument();
    expect(within(done).getByRole('checkbox')).toBeDisabled();
    expect(within(done).queryByRole('button')).not.toBeInTheDocument();

    await user.click(within(table).getByRole('button', { name: 'Chuyển lớp Lê Minh Khoa' }));
    const dialog = await screen.findByRole('dialog', { name: 'Chuyển lớp học sinh' });
    const select = within(dialog).getByLabelText('Lớp chuyển đến *');
    // 7A2 chỉ được phân công dạy (không chủ nhiệm), 8A1 khác năm học, 8A2 khác khối (máy chủ từ chối): không có trong danh sách.
    await waitFor(() => expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Chọn lớp', '7A3 · Khối 7 · còn 20 chỗ']));
    await user.selectOptions(select, '3');
    await user.click(within(dialog).getByRole('button', { name: 'Chuyển lớp' }));
    expect(await within(dialog).findByText(busy)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Chuyển lớp' }));
    expect(await screen.findByText('Đã chuyển Lê Minh Khoa sang lớp 7A3.')).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'POST').at(-1)?.body).toEqual({ targetClassId: 3 });
  });

  it('giáo viên chủ nhiệm lên lớp cả lớp sang lớp mình chủ nhiệm ở năm học sau', async () => {
    signInAs('TEACHER');
    const calls = api(HOMEROOM, STUDENTS, (call) =>
      call.method === 'POST' && call.path === '/teacher/classes/1/promote'
        ? envelope(200, {
            data: { fromClassId: 1, fromClassName: '7A1', toClassId: 4, toClassName: '8A1', promoted: 1, remaining: 0, message: 'Đã chuyển 1 học sinh lớp 7A1 lên lớp 8A1.' },
            message: 'Đã chuyển 1 học sinh lớp 7A1 lên lớp 8A1.',
          })
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/giao-vien/lop/1');

    await user.click(await screen.findByRole('button', { name: 'Lên lớp' }, { timeout: 5000 }));
    const dialog = await screen.findByRole('dialog', { name: 'Lên lớp' });
    const select = within(dialog).getByLabelText('Lớp của năm học sau *');
    await waitFor(() => expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Chọn lớp', '8A1 · Khối 8 · năm học 2027-2028 · còn 60 chỗ']));
    // Em đã lên lớp không tính là đang học.
    expect(await within(dialog).findByText('Cả lớp (1 em đang học)')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Lên lớp' }));
    expect(within(dialog).getByText('Vui lòng nhập lớp lên lớp.')).toBeInTheDocument();
    await user.selectOptions(select, '4');
    await user.click(within(dialog).getByRole('button', { name: 'Lên lớp' }));
    expect(await screen.findByText('Đã chuyển 1 học sinh lớp 7A1 lên lớp 8A1.')).toBeInTheDocument();
    expect(calls.find((c) => c.path === '/teacher/classes/1/promote')?.body).toEqual({ targetClassId: 4 });
  });
});
