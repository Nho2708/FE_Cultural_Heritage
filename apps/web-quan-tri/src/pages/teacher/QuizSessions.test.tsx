import { ERROR_CODES, type QuizDetail, type QuizSession } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { envelope, mockApi, userOf, type FetchCall } from '../../test/fixtures';
import { pageOf } from '../../test/questionFixtures';
import { publishedQuizOf, quizOf, quizQuestionOf } from '../../test/quizFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Bảng "Lớp làm bài" của bài kiểm tra: mỗi lớp một mã bài kiểm tra (sao chép được), giờ mở và giờ đóng sửa riêng từng lớp, đóng bài cho một lớp;
// ô giờ chung để trống khi các lớp đặt giờ riêng và phát hành không đòi giờ chung; bài nhiều lớp không dùng mã chung.

function sessionOf(id: number, classId: number, className: string, overrides: Partial<QuizSession> = {}): QuizSession {
  return {
    id,
    quizId: 9,
    assignedLessonId: id * 10,
    classId,
    className,
    accessCode: null,
    openAt: '2026-12-20T00:00:00Z',
    closeAt: '2026-12-21T10:00:00Z',
    status: 'ACTIVE',
    openState: 'NONE',
    openStateLabel: '',
    needsSchedule: false,
    studentCount: 30,
    submittedCount: 0,
    inProgressCount: 0,
    createdAt: '2026-12-16T01:00:00Z',
    ...overrides,
  };
}

const QUESTIONS = [quizQuestionOf(101, 1), quizQuestionOf(102, 2)];
const CLASSES = [
  { classId: 1, className: '7A1' },
  { classId: 2, className: '7A2' },
];

/** Bài đã phát hành cho hai lớp, mỗi lớp giờ riêng và mã riêng: không có giờ chung, không có mã chung. */
const PUBLISHED_TWO = () =>
  publishedQuizOf({
    questions: QUESTIONS,
    classId: null,
    className: null,
    classes: CLASSES as QuizDetail['classes'],
    openAt: null,
    closeAt: null,
    accessCode: null,
    sessions: [
      sessionOf(41, 1, '7A1', { accessCode: 'KT7A1AAA', openState: 'OPEN', openStateLabel: 'Đang nhận bài', submittedCount: 12, inProgressCount: 2 }),
      sessionOf(42, 2, '7A2', { accessCode: 'KT7A2BBB', openAt: '2026-12-22T00:00:00Z', closeAt: '2026-12-23T10:00:00Z', openState: 'NOT_OPEN', openStateLabel: 'Chưa tới giờ mở' }),
    ],
  });

function api(initial: QuizDetail, extra?: (call: FetchCall, set: (next: QuizDetail) => void, current: () => QuizDetail) => Response | undefined) {
  let current = initial;
  const set = (next: QuizDetail) => {
    current = next;
  };
  return mockApi(
    (call) => extra?.(call, set, () => current),
    (call) => {
      if (call.path === '/me') return envelope(200, { data: userOf('TEACHER') });
      if (call.path === '/teacher/quizzes/9' && call.method === 'GET') return envelope(200, { data: current });
      if (call.path === '/teacher/quizzes/9' && call.method === 'PUT') {
        current = { ...current, ...(call.body as Partial<QuizDetail>) };
        return envelope(200, { data: current });
      }
      if (call.path.startsWith('/teacher/quizzes?')) return envelope(200, { data: pageOf([]) });
      return undefined;
    },
  );
}

describe('Lớp làm bài của bài kiểm tra', () => {
  it('mỗi lớp một mã (sao chép được), giờ riêng, trạng thái và số đã nộp; không có nút mã chung khi bài có nhiều lớp', async () => {
    signInAs('TEACHER');
    api(PUBLISHED_TWO());
    const user = userEvent.setup();
    renderApp('/giao-vien/kiem-tra/9');

    const section = await screen.findByRole('region', { name: 'Lớp làm bài' }, { timeout: 5000 });
    const first = within(section).getByRole('listitem', { name: 'Lớp 7A1' });
    expect(within(first).getByText('KT7A1AAA')).toBeInTheDocument();
    expect(within(first).getByText('Đang nhận bài')).toBeInTheDocument();
    expect(within(first).getByText('12/30')).toBeInTheDocument();
    expect(within(first).getByText('2 em đang làm')).toBeInTheDocument();
    expect(within(first).getByRole('link', { name: /Kết quả lớp 7A1/ })).toHaveAttribute('href', '/giao-vien/kiem-tra/9/ket-qua?lop=1');
    const second = within(section).getByRole('listitem', { name: 'Lớp 7A2' });
    expect(within(second).getByText('KT7A2BBB')).toBeInTheDocument();
    expect(within(second).getByText('Chưa tới giờ mở')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mã bài kiểm tra' })).not.toBeInTheDocument();
    // Ô giờ chung trống vì các lớp khác giờ, nhãn nói rõ là giờ chung.
    expect(screen.getByLabelText('Mở lúc (chung cho mọi lớp)')).toHaveValue('');

    await user.click(within(second).getByRole('button', { name: 'Sao chép mã bài kiểm tra của lớp 7A2' }));
    expect(await navigator.clipboard.readText()).toBe('KT7A2BBB');
    expect(await screen.findByText('Đã sao chép mã bài kiểm tra của lớp 7A2.')).toBeInTheDocument();
  });

  it('sửa giờ một lớp: lớp đã có em làm không đổi được giờ mở; câu 400 của máy chủ hiện dưới ô; lưu xong tải lại chi tiết', async () => {
    signInAs('TEACHER');
    const past = 'Giờ đóng không hợp lệ: không được sớm hơn hiện tại.';
    let puts = 0;
    const calls = api(PUBLISHED_TWO(), (call, set, current) => {
      if (call.method !== 'PUT' || !call.path.startsWith('/teacher/quiz-sessions/')) return undefined;
      puts += 1;
      if (puts === 1) return envelope(400, { errorCode: ERROR_CODES.invalid, message: past, errors: { closeAt: past } });
      const body = call.body as { openAt: string; closeAt: string };
      const next = { ...current(), sessions: current().sessions!.map((s) => (s.id === 41 ? { ...s, closeAt: body.closeAt } : s)) };
      set(next);
      return envelope(200, { data: next.sessions!.find((s) => s.id === 41), message: 'Đặt giờ bài kiểm tra cho lớp thành công.' });
    });
    const user = userEvent.setup();
    renderApp('/giao-vien/kiem-tra/9');

    const first = await screen.findByRole('listitem', { name: 'Lớp 7A1' }, { timeout: 5000 });
    await user.click(within(first).getByRole('button', { name: 'Sửa giờ' }));
    const form = within(first).getByRole('form', { name: 'Giờ làm bài của lớp 7A1' });
    expect(within(form).getByLabelText('Mở lúc (lớp 7A1) *')).toBeDisabled();
    expect(within(form).getByText('Lớp đã có em làm bài nên không đổi được giờ mở.')).toBeInTheDocument();
    const close = within(form).getByLabelText('Đóng lúc (lớp 7A1) *');
    await user.clear(close);
    await user.type(close, '17:00 20/12/2026');
    await user.click(within(form).getByRole('button', { name: 'Lưu giờ' }));
    expect(await within(form).findByText(past)).toBeInTheDocument();

    await user.clear(close);
    await user.type(close, '17:00 30/12/2026');
    await user.click(within(form).getByRole('button', { name: 'Lưu giờ' }));
    expect(await screen.findByText('Đặt giờ bài kiểm tra cho lớp thành công.')).toBeInTheDocument();
    const sent = calls.filter((c) => c.path === '/teacher/quiz-sessions/41').at(-1);
    // Giờ mở giữ nguyên mốc cũ của máy chủ, giờ đóng mới theo giờ Việt Nam.
    expect(sent?.body).toEqual({ openAt: '2026-12-20T00:00:00Z', closeAt: '2026-12-30T17:00:00+07:00' });
    await waitFor(() => expect(within(screen.getByRole('listitem', { name: 'Lớp 7A1' })).getByText(/Đóng 17:00 30\/12\/2026/)).toBeInTheDocument());
    expect(calls.filter((c) => c.path === '/teacher/quizzes/9' && c.method === 'GET').length).toBeGreaterThan(1);
  });

  it('đóng bài cho một lớp: hỏi xác nhận, câu từ chối của máy chủ hiện trong hộp, đóng xong lớp đó thành Đã đóng; nút đóng bài kiểm tra vẫn đóng mọi lớp', async () => {
    signInAs('TEACHER');
    const blocked = 'Không thể đóng bài kiểm tra cho lớp. Bài kiểm tra đang là nháp.';
    let posts = 0;
    const calls = api(PUBLISHED_TWO(), (call, set, current) => {
      if (call.method !== 'POST' || call.path !== '/teacher/quiz-sessions/42/close') return undefined;
      posts += 1;
      if (posts === 1) return envelope(422, { errorCode: ERROR_CODES.blocked, message: blocked });
      const closed = { ...current().sessions![1]!, status: 'CLOSED' as const, openState: 'ENDED' as const, openStateLabel: 'Đã hết hạn nhận bài' };
      set({ ...current(), sessions: [current().sessions![0]!, closed] });
      return envelope(200, { data: { session: closed, expiredAttempts: 0, quizClosed: false, message: 'Đã đóng bài kiểm tra của lớp 7A2.' } });
    });
    const user = userEvent.setup();
    renderApp('/giao-vien/kiem-tra/9');

    const second = await screen.findByRole('listitem', { name: 'Lớp 7A2' }, { timeout: 5000 });
    await user.click(within(second).getByRole('button', { name: 'Đóng cho lớp này' }));
    const confirm = await screen.findByRole('dialog', { name: 'Đóng bài kiểm tra cho lớp 7A2?' });
    expect(within(confirm).getByText(/Các lớp khác vẫn làm bài theo giờ của mình/)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Đóng cho lớp này' }));
    expect(await within(confirm).findByText(blocked)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Đóng cho lớp này' }));
    expect(await screen.findByText('Đã đóng bài kiểm tra của lớp 7A2.')).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByRole('listitem', { name: 'Lớp 7A2' })).getByText('Đã đóng')).toBeInTheDocument());
    expect(within(screen.getByRole('listitem', { name: 'Lớp 7A2' })).queryByRole('button', { name: 'Đóng cho lớp này' })).not.toBeInTheDocument();
    expect(calls.filter((c) => c.path === '/teacher/quiz-sessions/42/close')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Đóng bài kiểm tra' }));
    expect(within(await screen.findByRole('dialog', { name: /Đóng bài kiểm tra "/ })).getByText(/học sinh mọi lớp 7A1, 7A2/)).toBeInTheDocument();
  });

  it('bài nháp hai lớp đặt giờ riêng: phát hành không đòi giờ chung; phát hành xong lời báo nêu mã từng lớp ở lại trên trang', async () => {
    signInAs('TEACHER');
    const sessions = [sessionOf(41, 1, '7A1'), sessionOf(42, 2, '7A2', { openAt: '2026-12-22T00:00:00Z', closeAt: '2026-12-23T10:00:00Z' })];
    const draft = quizOf({ questions: QUESTIONS, classId: null, className: null, classes: CLASSES as QuizDetail['classes'], openAt: null, closeAt: null, sessions });
    const message = 'Đã phát hành bài kiểm tra "Kiểm tra 15 phút: Kinh thành Huế". Mã bài kiểm tra: lớp 7A1 KT7A1AAA, lớp 7A2 KT7A2BBB.';
    const calls = api(draft, (call, set) => {
      if (call.method === 'POST' && call.path === '/teacher/quizzes/9/publish') {
        const next = publishedQuizOf({
          questions: QUESTIONS,
          classId: null,
          className: null,
          classes: CLASSES as QuizDetail['classes'],
          openAt: null,
          closeAt: null,
          sessions: sessions.map((s, i) => ({ ...s, accessCode: i === 0 ? 'KT7A1AAA' : 'KT7A2BBB', openState: 'NOT_OPEN' as const, openStateLabel: 'Chưa tới giờ mở' })),
        });
        set(next);
        return envelope(200, { data: { quiz: next, message } });
      }
      return undefined;
    });
    const user = userEvent.setup();
    renderApp('/giao-vien/kiem-tra/9');

    expect(await screen.findByText(/Các lớp đang đặt giờ riêng/, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(within(screen.getByRole('listitem', { name: 'Lớp 7A1' })).getByText('Có khi phát hành')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Phát hành' }));
    const confirm = await screen.findByRole('dialog', { name: 'Phát hành bài kiểm tra?' });
    await user.click(within(confirm).getByRole('button', { name: 'Phát hành' }));
    await waitFor(() => expect(screen.getAllByText(message).length).toBeGreaterThan(0));
    expect(screen.queryByRole('dialog', { name: 'Mã bài kiểm tra' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('listitem', { name: 'Lớp 7A2' })).getByText('KT7A2BBB')).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/teacher/quizzes/9/publish')).toBe(true);
  });
});
