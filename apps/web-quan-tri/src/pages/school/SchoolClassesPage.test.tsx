import { ERROR_CODES, type ClassSubjectAssignment, type SchoolClassRow, type SchoolClassStudent } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { accountOf, envelope, mockApi, schoolYearOf, userOf, type FetchCall } from '../../test/fixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Lớp và phân công giảng dạy của quản trị trường: chọn năm học, bảng môn của khối với giáo viên dạy, phân công, đổi, bỏ phân công (câu 409 của
// máy chủ), danh sách học sinh của lớp, chuyển lớp (câu 422 khi em đang làm bài) và lên lớp sang năm học sau (câu 422 khi lớp đích không đủ chỗ).

const YEARS = [
  schoolYearOf(32, { name: '2027-2028', classCount: 1 }),
  schoolYearOf(31, { name: '2026-2027', classCount: 2 }),
  schoolYearOf(20, { name: '2025-2026', status: 'CLOSED', classCount: 1 }),
];

function subjectOf(gradeSubjectId: number, subjectName: string, overrides: Partial<ClassSubjectAssignment> = {}): ClassSubjectAssignment {
  return { gradeSubjectId, subjectName, gradeSubjectIsActive: true, assignmentId: null, teacherId: null, teacherName: null, assignedAt: null, ...overrides };
}

function rowOf(id: number, overrides: Partial<SchoolClassRow> = {}): SchoolClassRow {
  return {
    id,
    name: '7A1',
    grade: 7,
    schoolLevel: 2,
    schoolLevelName: 'Cấp 2',
    schoolYearId: 31,
    schoolYearName: '2026-2027',
    schoolYearStatus: 'ACTIVE',
    homeroomTeacherId: 5,
    homeroomTeacherName: 'Nguyễn Văn An',
    activeStudentCount: 2,
    maxStudents: 60,
    subjects: [
      subjectOf(71, 'Ngữ văn', { assignmentId: 900, teacherId: 5, teacherName: 'Nguyễn Văn An', assignedAt: '2026-09-05T01:00:00Z' }),
      subjectOf(72, 'Lịch sử và Địa lí'),
    ],
    ...overrides,
  };
}

const CLASS_7A1 = rowOf(1);
const CLASS_7A2 = rowOf(2, { name: '7A2', homeroomTeacherId: 6, homeroomTeacherName: 'Trần Thị Lan', activeStudentCount: 60 });
const CLASS_8A1 = rowOf(3, { name: '8A1', grade: 8, schoolYearId: 32, schoolYearName: '2027-2028', activeStudentCount: 0, subjects: [] });
const CLASS_6A1_OLD = rowOf(4, { name: '6A1', grade: 6, schoolYearId: 20, schoolYearName: '2025-2026', schoolYearStatus: 'CLOSED', subjects: [] });

const STUDENTS: SchoolClassStudent[] = [
  { id: 11, studentCode: 'HS0011', fullName: 'Lê Minh Khoa', isActive: true, enrollmentStatus: 'ACTIVE' },
  { id: 12, studentCode: 'HS0012', fullName: 'Phạm Thu Hà', isActive: true, enrollmentStatus: 'ACTIVE' },
  { id: 13, studentCode: 'HS0013', fullName: 'Đỗ Gia Bảo', isActive: true, enrollmentStatus: 'COMPLETED' },
];

const TEACHERS = [accountOf(5, { fullName: 'Nguyễn Văn An', role: 'TEACHER' }), accountOf(6, { fullName: 'Trần Thị Lan', role: 'TEACHER' })];

function api(extra?: (call: FetchCall) => Response | undefined) {
  return mockApi(
    (call) => extra?.(call),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('ORG_ADMIN') });
      if (call.path === '/org') return envelope(200, { data: null });
      if (call.path === '/org/school-years') return envelope(200, { data: { items: YEARS } });
      if (call.path === '/org/classes?schoolYearId=31') return envelope(200, { data: { items: [CLASS_7A1, CLASS_7A2] } });
      if (call.path === '/org/classes?schoolYearId=20') return envelope(200, { data: { items: [CLASS_6A1_OLD] } });
      if (call.path === '/org/classes') return envelope(200, { data: { items: [CLASS_8A1, CLASS_7A1, CLASS_7A2, CLASS_6A1_OLD] } });
      if (call.path === '/org/classes/1/students') return envelope(200, { data: { classId: 1, className: '7A1', items: STUDENTS } });
      if (call.path.startsWith('/org/teachers')) {
        return envelope(200, { data: { items: TEACHERS, page: 1, pageSize: 100, totalItems: 2, totalPages: 1, quota: { used: 2, limit: 10 } } });
      }
      return undefined;
    },
  );
}

describe('Lớp và phân công giảng dạy', () => {
  it('có mục trong nhóm Lớp học, học và thi; năm học hiện hành chọn sẵn; mỗi lớp nêu giáo viên chủ nhiệm, sĩ số và giáo viên từng môn', async () => {
    signInAs('ORG_ADMIN');
    const calls = api();
    renderApp('/truong/lop');

    const nav = await screen.findByRole('navigation', { name: 'Quản trị trường' });
    expect(within(nav).getByRole('link', { name: 'Lớp và phân công' })).toHaveAttribute('href', '/truong/lop');
    const section = await screen.findByRole('region', { name: 'Lớp 7A1' });
    expect(within(section).getByText('Giáo viên chủ nhiệm: Nguyễn Văn An')).toBeInTheDocument();
    expect(within(section).getByText('2/60')).toBeInTheDocument();
    const table = within(section).getByRole('table', { name: 'Phân công giảng dạy lớp 7A1' });
    expect(within(within(table).getByRole('row', { name: /Ngữ văn/ })).getByText('Nguyễn Văn An')).toBeInTheDocument();
    expect(within(within(table).getByRole('row', { name: /Lịch sử và Địa lí/ })).getByText('Chưa phân công')).toBeInTheDocument();
    expect(screen.getByText(/Năm học 2026-2027: 2 lớp, 2 môn chưa phân công giáo viên/)).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/org/classes?schoolYearId=31')).toBe(true);
  });

  it('phân công giáo viên dạy môn: gửi lớp, môn, giáo viên; câu 409 của máy chủ hiện trong hộp thoại', async () => {
    signInAs('ORG_ADMIN');
    const duplicate = 'Lớp 7A1 đã có giáo viên dạy môn Lịch sử và Địa lí: Trần Thị Lan. Hãy đổi giáo viên của phân công đó.';
    let posts = 0;
    const calls = api((call) => {
      if (call.method !== 'POST' || call.path !== '/org/teaching-assignments') return undefined;
      posts += 1;
      return posts === 1
        ? envelope(409, { errorCode: ERROR_CODES.duplicate, message: duplicate })
        : envelope(201, { data: { id: 901, classId: 1, className: '7A1', gradeSubjectId: 72, subjectName: 'Lịch sử và Địa lí', teacherId: 6, teacherName: 'Trần Thị Lan', assignedAt: '2026-12-16T01:00:00Z' }, message: 'Phân công giáo viên thành công.' });
    });
    const user = userEvent.setup();
    renderApp('/truong/lop');

    await user.click(await screen.findByRole('button', { name: 'Phân công giáo viên dạy Lịch sử và Địa lí lớp 7A1' }));
    const dialog = await screen.findByRole('dialog', { name: 'Phân công giáo viên dạy môn' });
    await user.click(within(dialog).getByRole('button', { name: 'Phân công' }));
    expect(within(dialog).getByText('Vui lòng nhập giáo viên.')).toBeInTheDocument();
    await user.selectOptions(await within(dialog).findByLabelText('Giáo viên dạy *'), 'Trần Thị Lan');
    await user.click(within(dialog).getByRole('button', { name: 'Phân công' }));
    expect(await within(dialog).findByText(duplicate)).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ classId: 1, gradeSubjectId: 72, teacherId: 6 });

    await user.click(within(dialog).getByRole('button', { name: 'Phân công' }));
    expect(await screen.findByText('Phân công giáo viên thành công.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Phân công giáo viên dạy môn' })).not.toBeInTheDocument());
  });

  it('đổi giáo viên gửi PUT; bỏ phân công hỏi xác nhận rồi gửi DELETE', async () => {
    signInAs('ORG_ADMIN');
    const calls = api((call) => {
      if (call.method === 'PUT' && call.path === '/org/teaching-assignments/900') return envelope(200, { data: null, message: 'Đổi giáo viên dạy môn thành công.' });
      if (call.method === 'DELETE' && call.path === '/org/teaching-assignments/900') return envelope(200, { data: null, message: 'Bỏ phân công giáo viên thành công.' });
      return undefined;
    });
    const user = userEvent.setup();
    renderApp('/truong/lop');

    await user.click(await screen.findByRole('button', { name: 'Đổi giáo viên dạy Ngữ văn lớp 7A1' }));
    const dialog = await screen.findByRole('dialog', { name: 'Đổi giáo viên dạy môn' });
    const select = within(dialog).getByLabelText('Giáo viên dạy *');
    await waitFor(() => expect(select).toHaveValue('5'));
    await user.selectOptions(select, 'Trần Thị Lan');
    await user.click(within(dialog).getByRole('button', { name: 'Đổi giáo viên' }));
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ teacherId: 6 }));
    expect(await screen.findByText('Đổi giáo viên dạy môn thành công.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Bỏ phân công Ngữ văn lớp 7A1' }));
    const confirm = await screen.findByRole('dialog', { name: 'Bỏ phân công giáo viên' });
    await user.click(within(confirm).getByRole('button', { name: 'Bỏ phân công' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true));
  });

  it('học sinh của lớp: em đã lên lớp chỉ để xem; chuyển lớp chọn lớp cùng khối, cùng năm học, câu 422 của máy chủ hiện trong hộp thoại', async () => {
    signInAs('ORG_ADMIN');
    const busy = 'Không thể chuyển lớp. Học sinh Lê Minh Khoa đang làm bài kiểm tra. Hãy chờ em nộp bài hoặc hết giờ.';
    const sameYearOtherGrade = rowOf(5, { name: '8A2', grade: 8, activeStudentCount: 10 });
    const calls = api((call) => {
      if (call.path === '/org/classes?schoolYearId=31') return envelope(200, { data: { items: [CLASS_7A1, CLASS_7A2, sameYearOtherGrade] } });
      if (call.path === '/org/classes') return envelope(200, { data: { items: [CLASS_8A1, CLASS_7A1, CLASS_7A2, sameYearOtherGrade, CLASS_6A1_OLD] } });
      return call.method === 'POST' && call.path === '/org/classes/1/students/11/transfer'
        ? envelope(422, { errorCode: ERROR_CODES.blocked, message: busy })
        : undefined;
    });
    const user = userEvent.setup();
    renderApp('/truong/lop');

    await user.click(await screen.findByRole('button', { name: 'Học sinh lớp 7A1' }));
    const dialog = await screen.findByRole('dialog', { name: 'Học sinh lớp 7A1' });
    const done = await within(dialog).findByRole('row', { name: /Đỗ Gia Bảo/ });
    expect(within(done).getByText('Đã lên lớp')).toBeInTheDocument();
    expect(within(done).queryByRole('button')).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Chuyển lớp Lê Minh Khoa' }));
    const transfer = await screen.findByRole('dialog', { name: 'Chuyển lớp học sinh' });
    const select = within(transfer).getByLabelText('Lớp chuyển đến *');
    // Chỉ lớp khác cùng khối, cùng năm học (8A2 khác khối bị loại); lớp đủ sĩ số vẫn chọn được nhưng nêu rõ.
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Chọn lớp', '7A2 · Khối 7 · đã đủ sĩ số']);
    await user.selectOptions(select, '2');
    await user.click(within(transfer).getByRole('button', { name: 'Chuyển lớp' }));
    expect(await within(transfer).findByText(busy)).toBeInTheDocument();
    expect(calls.find((c) => c.path === '/org/classes/1/students/11/transfer')?.body).toEqual({ targetClassId: 2 });
  });

  it('lên lớp: lớp đích là lớp năm học sau cùng khối hoặc khối kế tiếp; chọn từng em; câu từ chối của máy chủ hiện trong hộp thoại rồi lên lớp được', async () => {
    signInAs('ORG_ADMIN');
    const full = 'Không thể lên lớp. Lớp 8A1 chỉ còn chỗ cho 1 học sinh (tối đa 60 học sinh đang hoạt động).';
    let posts = 0;
    const calls = api((call) => {
      if (call.method !== 'POST' || call.path !== '/org/classes/1/promote') return undefined;
      posts += 1;
      return posts === 1
        ? envelope(422, { errorCode: ERROR_CODES.blocked, message: full })
        : envelope(200, {
            data: { fromClassId: 1, fromClassName: '7A1', toClassId: 3, toClassName: '8A1', promoted: 1, remaining: 1, message: 'Đã chuyển 1 học sinh lớp 7A1 lên lớp 8A1.' },
            message: 'Đã chuyển 1 học sinh lớp 7A1 lên lớp 8A1.',
          });
    });
    const user = userEvent.setup();
    renderApp('/truong/lop');

    await user.click(await screen.findByRole('button', { name: 'Lên lớp 7A1' }));
    const dialog = await screen.findByRole('dialog', { name: 'Lên lớp' });
    const select = within(dialog).getByLabelText('Lớp của năm học sau *');
    await waitFor(() => expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Chọn lớp', '8A1 · Khối 8 · năm học 2027-2028 · còn 60 chỗ']));
    expect(within(dialog).getByText('Cả lớp (2 em đang học)')).toBeInTheDocument();
    await user.selectOptions(select, '3');
    await user.click(within(dialog).getByRole('button', { name: 'Lên lớp' }));
    expect(await within(dialog).findByText(full)).toBeInTheDocument();
    expect(calls.find((c) => c.path === '/org/classes/1/promote')?.body).toEqual({ targetClassId: 3 });

    await user.click(within(dialog).getByLabelText(/Chọn từng em/));
    await user.click(within(dialog).getByRole('button', { name: 'Lên lớp' }));
    expect(within(dialog).getByText('Hãy chọn ít nhất một em để lên lớp.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('checkbox', { name: /Phạm Thu Hà/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Lên lớp' }));
    expect(await screen.findByText('Đã chuyển 1 học sinh lớp 7A1 lên lớp 8A1.')).toBeInTheDocument();
    expect(calls.filter((c) => c.path === '/org/classes/1/promote').at(-1)?.body).toEqual({ targetClassId: 3, studentIds: [12] });
  });

  it('năm học đã đóng chỉ xem: không có nút phân công', async () => {
    signInAs('ORG_ADMIN');
    api();
    renderApp('/truong/lop?nam-hoc=20');
    const section = await screen.findByRole('region', { name: 'Lớp 6A1' });
    expect(screen.getByText(/Năm học 2025-2026 đã đóng: chỉ xem/)).toBeInTheDocument();
    expect(within(section).queryByRole('button', { name: /Phân công/ })).not.toBeInTheDocument();
  });
});
