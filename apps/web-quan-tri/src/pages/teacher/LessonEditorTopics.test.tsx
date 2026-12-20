import type { LessonDetail } from '@dsvhvn/dung-chung/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { classOf, envelope, mockApi, userOf, type FetchCall } from '../../test/fixtures';
import { gradesRoute, topicOf, topicRefOf } from '../../test/curriculumFixtures';
import { lessonOf, materialsOf, quotaOf } from '../../test/lessonFixtures';
import { renderApp, signInAs } from '../../test/renderApp';

// Soạn bài học: môn học của khối (đổi được khi bài chưa giao lớp nào), chủ đề chính của bài và dòng nhãn "Chủ đề chương trình" (chỉ đọc)
// tính từ di sản của bài.

function api(lesson: LessonDetail, extra?: (call: FetchCall) => Response | undefined) {
  return mockApi((call) => {
    const own = extra?.(call);
    if (own) return own;
    if (call.path === '/me') return envelope(200, { data: userOf('TEACHER') });
    if (call.path === `/teacher/lessons/${lesson.id}` && call.method === 'GET') return envelope(200, { data: lesson });
    if (call.path === `/teacher/lessons/${lesson.id}/materials`) return envelope(200, { data: materialsOf() });
    if (call.path === '/teacher/lessons/ai-quota') return envelope(200, { data: quotaOf() });
    if (call.path.startsWith('/teacher/quizzes?')) return envelope(200, { data: { items: [], page: 1, pageSize: 50, totalItems: 0, totalPages: 0 } });
    if (call.path.startsWith('/teacher/classes?')) return envelope(200, { data: { items: [classOf(1)], page: 1, pageSize: 100, totalItems: 1, totalPages: 1 } });
    if (call.path.startsWith('/teacher/curriculum-topics?')) return envelope(200, { data: { items: [] } });
    return gradesRoute(call);
  });
}

describe('Soạn bài học — nhãn chủ đề chương trình', () => {
  it('hiện mỗi chủ đề là một nhãn "Chủ đề lớn: Nội dung"; bài đã giao lớp thì môn học của khối chỉ đọc', async () => {
    signInAs('TEACHER');
    api(
      lessonOf({
        level: 1,
        curriculumTopics: [
          topicRefOf(9, { groupTitle: 'Đồng bằng Bắc Bộ', title: 'Thăng Long - Hà Nội' }),
          topicRefOf(10, { groupTitle: 'Đồng bằng Bắc Bộ', title: 'Văn Miếu - Quốc Tử Giám' }),
        ],
      }),
    );
    renderApp('/giao-vien/bai-hoc/5');

    const labels = await screen.findByRole('list', { name: 'Chủ đề chương trình' });
    expect(within(labels).getByText('Đồng bằng Bắc Bộ: Thăng Long - Hà Nội')).toBeInTheDocument();
    expect(within(labels).getByText('Đồng bằng Bắc Bộ: Văn Miếu - Quốc Tử Giám')).toBeInTheDocument();
    expect(screen.getByLabelText('Môn học của khối')).toHaveValue('Khối 4 · Lịch sử và Địa lí · Cấp 1 (Tiểu học)');
    expect(screen.getByLabelText('Môn học của khối')).toHaveAttribute('readonly');
  });

  it('bài không thuộc chủ đề nào hoặc máy chủ chưa trả chủ đề: không hiện dòng nhãn', async () => {
    signInAs('TEACHER');
    api(lessonOf({ curriculumTopics: [] }));
    renderApp('/giao-vien/bai-hoc/5');

    await screen.findByLabelText('Môn học của khối');
    expect(screen.queryByText('Chủ đề chương trình')).not.toBeInTheDocument();
  });

  it('bài chưa giao lớp nào: đổi môn học của khối và chọn chủ đề chính; Lưu nháp gửi gradeSubjectId và curriculumTopicId', async () => {
    signInAs('TEACHER');
    const lesson = lessonOf({ classId: null, curriculumTopics: [] });
    const calls = api(lesson, (call) => {
      if (call.path === '/teacher/curriculum-topics?gradeSubjectId=8') {
        return envelope(200, { data: { items: [topicOf(70, { grade: 8, gradeSubjectId: 8, groupTitle: 'Lịch sử thế giới', title: 'Cách mạng tư sản' })] } });
      }
      if (call.method === 'PUT') return envelope(200, { data: { ...lesson, gradeSubjectId: 8, grade: 8, curriculumTopicId: 70 } });
      return undefined;
    });
    const user = userEvent.setup();
    renderApp('/giao-vien/bai-hoc/5');

    const select = await screen.findByLabelText('Môn học của khối');
    await waitFor(() => expect(select).toHaveValue('7'));
    expect(screen.getByText(/Bài chưa giao lớp nào nên còn đổi được môn học của khối/)).toBeInTheDocument();
    await user.selectOptions(select, '8');
    const topic = await screen.findByLabelText('Chủ đề chương trình (Khối 8 · Lịch sử và Địa lí)');
    await user.selectOptions(topic, within(topic).getByRole('option', { name: /Cách mạng tư sản/ }));
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({ gradeSubjectId: 8, curriculumTopicId: 70 }));
  });

  it('đổi môn bị máy chủ từ chối (bài đã vào kế hoạch dạy học): câu lý do của máy chủ hiện trên trang', async () => {
    signInAs('TEACHER');
    const reason = 'Không thể đổi môn học của khối của bài. Bài đã nằm trong kế hoạch dạy học (đã giao cho lớp). Hãy nhân bản bài sang môn của khối khác.';
    const lesson = lessonOf({ classId: null, curriculumTopics: [] });
    api(lesson, (call) => (call.method === 'PUT' ? envelope(422, { errorCode: 'BLOCKED', message: reason }) : undefined));
    const user = userEvent.setup();
    renderApp('/giao-vien/bai-hoc/5');

    const select = await screen.findByLabelText('Môn học của khối');
    await waitFor(() => expect(within(select).getByRole('option', { name: 'Khối 9 · Lịch sử và Địa lí' })).toBeInTheDocument());
    await user.selectOptions(select, '9');
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }));
    expect(await screen.findByText(reason)).toBeInTheDocument();
  });
});
