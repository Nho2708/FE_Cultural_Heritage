import { describe, expect, it } from 'vitest';
import { ApiError, LESSON_GATE_CODES, isLessonGateError, type StudentPlanLesson } from './api';
import { lockedLessonText, notOpenYetText, orderedPlanLessons, planLessonNote, planLessonState } from './planLessons';

function lesson(id: number, overrides: Partial<StudentPlanLesson> = {}): StudentPlanLesson {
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

describe('bài trong kế hoạch dạy học', () => {
  it('xếp theo thứ tự kế hoạch, máy chủ cũ không trả thì rỗng', () => {
    const list = [lesson(3, { sortOrder: 2 }), lesson(1, { sortOrder: 0 }), lesson(2, { sortOrder: 1 })];
    expect(orderedPlanLessons(list).map((l) => l.lessonId)).toEqual([1, 2, 3]);
    expect(orderedPlanLessons(undefined)).toEqual([]);
  });

  it('trạng thái: khóa trước, rồi chưa mở, rồi đã học xong', () => {
    expect(planLessonState(lesson(1, { locked: true, notOpenYet: true }))).toBe('locked');
    expect(planLessonState(lesson(1, { notOpenYet: true }))).toBe('notOpen');
    expect(planLessonState(lesson(1, { completed: true }))).toBe('done');
    expect(planLessonState(lesson(1))).toBe('open');
  });

  it('lời nhắc nêu tên bài trước và giờ mở', () => {
    expect(lockedLessonText('Hoàng thành Thăng Long')).toBe('Học xong bài "Hoàng thành Thăng Long" trước để mở');
    expect(lockedLessonText(null)).toBe('Học xong bài trước để mở');
    expect(notOpenYetText('2026-12-20T01:30:00Z')).toBe('Bài mở lúc 08:30 20/12/2026');
    expect(notOpenYetText(null)).toBe('Bài chưa mở');
    expect(planLessonNote(lesson(2, { locked: true, previousLessonTitle: 'Bài 1' }))).toBe('Học xong bài "Bài 1" trước để mở');
    expect(planLessonNote(lesson(2, { completed: true }))).toBe('Em đã học xong');
    expect(planLessonNote(lesson(2))).toBe('Bài đang mở');
  });
});

describe('lỗi bài chưa mở cho em', () => {
  it('chỉ 422 với mã khóa hoặc chưa tới giờ mở; mã sai (404) và chặn (429) không phải', () => {
    expect(isLessonGateError(new ApiError(422, LESSON_GATE_CODES.locked, 'Em cần học xong bài trước.'))).toBe(true);
    expect(isLessonGateError(new ApiError(422, LESSON_GATE_CODES.notOpenYet, 'Bài học chưa mở.'))).toBe(true);
    expect(isLessonGateError(new ApiError(422, 'BLOCKED', 'Bài kiểm tra đã đóng.'))).toBe(false);
    expect(isLessonGateError(new ApiError(404, 'BLOCKED', 'Mã chưa đúng.'))).toBe(false);
    expect(isLessonGateError(new Error('x'))).toBe(false);
  });
});
