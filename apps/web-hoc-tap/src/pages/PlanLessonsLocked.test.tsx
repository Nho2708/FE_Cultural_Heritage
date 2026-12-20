import { ATTEMPT_ENDPOINTS, LESSON_GATE_CODES, type StudentHome, type StudentPlanLesson } from '@dsvhvn/dung-chung/api';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { envelope, mockApi, studentOf, studentServer } from '../test/fixtures';
import { classLessonOf, homeOf, progressOf } from '../test/quizFixtures';
import { renderApp, signInAs } from '../test/renderApp';

// Bài học theo kế hoạch dạy học của lớp: thứ tự thầy cô đặt, bài cần học xong bài trước có ổ khóa và không mở được; mở bằng mã một bài
// đang khóa hoặc chưa tới giờ mở thì hiện đúng câu của máy chủ, không coi là nhập sai mã.

function planLesson(id: number, overrides: Partial<StudentPlanLesson> = {}): StudentPlanLesson {
  return {
    lessonId: id,
    title: `Bài ${id}`,
    accessCode: null,
    sortOrder: id,
    requiresPrevious: false,
    completed: false,
    locked: false,
    previousLessonTitle: null,
    openAt: null,
    dueAt: null,
    notOpenYet: false,
    ...overrides,
  };
}

// Máy chủ trả lộn thứ tự: giao diện xếp lại theo số thứ tự của kế hoạch.
const plan = [
  planLesson(3, { title: 'Phố cổ Hội An', sortOrder: 3, notOpenYet: true, openAt: '2026-12-20T01:30:00Z' }),
  planLesson(1, { title: 'Hoàng thành Thăng Long', sortOrder: 1, accessCode: 'BH111111' }),
  planLesson(2, { title: 'Văn Miếu – Quốc Tử Giám', sortOrder: 2, requiresPrevious: true, locked: true, previousLessonTitle: 'Hoàng thành Thăng Long' }),
];

function openHome(home: StudentHome, grade = 7) {
  const student = studentOf(grade, { fullName: 'Lê Minh An' });
  signInAs(student);
  mockApi((call) => (call.path === ATTEMPT_ENDPOINTS.home ? envelope(200, { data: home }) : undefined), studentServer(student));
  return renderApp('/hoc');
}

const LOCKED = 'Em cần học xong bài "Hoàng thành Thăng Long" trước rồi mới mở được bài này.';

describe('Bài học theo kế hoạch — trang học cấp 2, 3', () => {
  it('xếp theo thứ tự kế hoạch; bài khóa có ổ khóa và tên bài trước, không có nút mở; bài chưa tới giờ hiện giờ mở', async () => {
    openHome(homeOf(2, { planLessons: plan }));
    const section = await screen.findByRole('region', { name: 'Bài học theo kế hoạch' });
    const items = within(section).getAllByRole('listitem');
    expect(items.map((item) => item.getAttribute('data-bai-ke-hoach'))).toEqual(['1', '2', '3']);

    expect(within(items[0]!).getByRole('link', { name: 'Mở bài học' })).toHaveAttribute('href', '/bai-hoc/BH111111');

    expect(within(items[1]!).getByText('Học xong bài "Hoàng thành Thăng Long" trước để mở')).toBeInTheDocument();
    expect(within(items[1]!).getByText('Đang khóa')).toBeInTheDocument();
    expect(within(items[1]!).queryByRole('link')).not.toBeInTheDocument();

    expect(within(items[2]!).getByText('Bài mở lúc 08:30 20/12/2026')).toBeInTheDocument();
    expect(within(items[2]!).queryByRole('link')).not.toBeInTheDocument();
  });

  it('máy chủ cũ không trả kế hoạch: không có khối này', async () => {
    const home = homeOf(3, { myLessons: [{ lessonId: 5, title: 'Ngọ Môn', accessCode: 'BH7F3K2Q', quizzesDone: 0, quizzesPublished: 0, lastAttemptAt: null }] });
    delete (home as { planLessons?: unknown }).planLessons;
    openHome(home, 11);
    expect(await screen.findByRole('region', { name: 'Bài học của em' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Bài học theo kế hoạch' })).not.toBeInTheDocument();
  });

  it('tab Tiến độ cũng liệt kê bài theo kế hoạch, có bài khóa', async () => {
    const student = studentOf(7);
    signInAs(student);
    mockApi(
      (call) => (call.path === ATTEMPT_ENDPOINTS.progress ? envelope(200, { data: progressOf(2, { planLessons: plan }) }) : undefined),
      (call) => (call.path.startsWith(ATTEMPT_ENDPOINTS.history) ? envelope(200, { data: { items: [], page: 1, pageSize: 100, totalItems: 0, totalPages: 0 } }) : undefined),
      studentServer(student),
    );
    renderApp('/tien-do');
    const section = await screen.findByRole('region', { name: 'Bài học theo kế hoạch' });
    expect(within(section).getByText('Học xong bài "Hoàng thành Thăng Long" trước để mở')).toBeInTheDocument();
  });
});

describe('Bài học theo kế hoạch — con đường cấp 1', () => {
  it('bài khóa là trạm không bấm được, có lời nhắc bài trước; thẻ bài thầy cô giao chọn bài mở được', async () => {
    openHome(
      homeOf(1, {
        classLessons: [
          classLessonOf(1, { title: 'Bánh chưng ngày Tết', accessCode: 'BH111111' }),
          classLessonOf(2, { title: 'Chùa Một Cột', accessCode: 'BH222222', locked: true, previousLessonTitle: 'Bánh chưng ngày Tết' }),
        ],
      }),
      2,
    );
    const path = await screen.findByRole('region', { name: 'Con đường bài học' });
    expect(within(path).getByRole('link', { name: 'Bánh chưng ngày Tết, học tiếp bài này' })).toHaveAttribute('href', '/bai-hoc/BH111111');
    const locked = within(path).getByText('Chùa Một Cột, chưa mở. Học xong bài "Bánh chưng ngày Tết" trước để mở').closest('[data-tram="khoa"]');
    expect(locked).not.toBeNull();
    expect(locked?.closest('a')).toBeNull();
    expect(within(path).queryByRole('link', { name: /Chùa Một Cột/ })).not.toBeInTheDocument();
  });

  it('các bài còn lại đều khóa: thẻ báo chờ, không chúc mừng học hết', async () => {
    openHome(
      homeOf(1, {
        classLessons: [
          classLessonOf(1, { title: 'Bánh chưng ngày Tết', accessCode: 'BH111111', completed: true, stars: 3 }),
          classLessonOf(2, { title: 'Chùa Một Cột', accessCode: 'BH222222', notOpenYet: true }),
        ],
      }),
      2,
    );
    const card = await screen.findByRole('region', { name: 'Chùa Một Cột' });
    expect(within(card).getByText('Bài chưa mở')).toBeInTheDocument();
    expect(screen.queryByText('Em học hết các bài rồi!')).not.toBeInTheDocument();
  });
});

describe('Mở bài bị khóa hoặc chưa tới giờ mở (422)', () => {
  it('Nhập mã: hiện câu của máy chủ ở khung nhắc, ô mã không bị đánh dấu sai và nút Mở vẫn bấm được', async () => {
    const student = studentOf(7);
    signInAs(student);
    mockApi(studentServer(student), (call) =>
      call.path.startsWith('/student/lessons/') ? envelope(422, { errorCode: LESSON_GATE_CODES.locked, message: LOCKED }) : undefined,
    );
    const user = userEvent.setup();
    renderApp('/nhap-ma');

    await user.type(await screen.findByLabelText('Mã bài học hoặc mã bài kiểm tra'), 'BH7F3K2Q');
    await user.click(screen.getByRole('button', { name: 'Mở' }));
    expect(await screen.findByText(LOCKED)).toBeInTheDocument();
    expect(screen.getByLabelText('Mã bài học hoặc mã bài kiểm tra')).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: 'Mở' })).toBeEnabled();
  });

  it('Trang bài học: chưa tới giờ mở hiện "Bài học chưa mở" và câu của máy chủ, có lối về trang học', async () => {
    const student = studentOf(7);
    signInAs(student);
    const notOpen = 'Bài học chưa mở. Thầy cô hẹn mở bài cho lớp em lúc 08:30 20/12/2026.';
    mockApi(studentServer(student), (call) =>
      call.path.startsWith('/student/lessons/') ? envelope(422, { errorCode: LESSON_GATE_CODES.notOpenYet, message: notOpen }) : undefined,
    );
    renderApp('/bai-hoc/BH7F3K2Q');
    expect(await screen.findByRole('heading', { level: 1, name: 'Bài học chưa mở' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(notOpen);
    expect(screen.getByRole('link', { name: 'Về trang học' })).toHaveAttribute('href', '/hoc');
    expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument();
  });
});
