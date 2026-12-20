import { cn, orderedPlanLessons, planLessonNote, planLessonState, type PlanLessonState } from '@dsvhvn/dung-chung';
import type { StudentPlanLesson } from '@dsvhvn/dung-chung/api';
import { Badge, ButtonLink, Icon, type BadgeTone } from '@dsvhvn/dung-chung/ui';
import { pathOf } from '../access/screens';
import { lessonPath } from '../lessons/lessonData';

// Bài thầy cô đã giao cho lớp em theo thứ tự kế hoạch dạy học (trang học và tiến độ cấp 2, 3). Bài cần học xong bài trước hiện ổ khóa và tên
// bài trước, bài chưa tới giờ mở hiện giờ mở; hai loại này không có nút mở. Bài em đã mở có nút "Mở bài học"; bài chưa mở lần nào thì em
// nhập mã thầy cô đưa. Máy chủ cũ không trả danh sách thì khối này không hiện.

const LABEL: Record<PlanLessonState, { text: string; tone: BadgeTone }> = {
  done: { text: 'Đã học xong', tone: 'success' },
  locked: { text: 'Đang khóa', tone: 'neutral' },
  notOpen: { text: 'Chưa mở', tone: 'warning' },
  open: { text: 'Đang mở', tone: 'neutral' },
};

function Row({ lesson, index, level }: { lesson: StudentPlanLesson; index: number; level: 2 | 3 }) {
  const state = planLessonState(lesson);
  const closed = state === 'locked' || state === 'notOpen';
  const label = LABEL[state];
  return (
    <li
      data-bai-ke-hoach={lesson.lessonId}
      className={cn(
        'flex flex-wrap items-center gap-3',
        level === 2 ? 'rounded-md border border-border bg-surface p-4' : 'px-4 py-3',
        closed && 'bg-surface-container-low',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full type-label',
          closed ? 'bg-surface-container-high text-on-surface-variant' : 'bg-primary-container text-on-primary-container',
        )}
      >
        {state === 'locked' ? <Icon name="lock" size={16} /> : state === 'done' ? <Icon name="check" size={16} /> : index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('type-label', closed ? 'text-on-surface-variant' : 'text-on-surface')}>
          {lesson.title ?? 'Bài học'}
          {state === 'locked' && <span className="sr-only"> (đang khóa)</span>}
        </p>
        <p className="mt-0.5 type-body-s text-on-surface-variant">{planLessonNote(lesson)}</p>
      </div>
      <Badge tone={label.tone}>{label.text}</Badge>
      {!closed &&
        (lesson.accessCode ? (
          <ButtonLink to={lessonPath(lesson.accessCode)} variant="secondary" size="md">
            Mở bài học
          </ButtonLink>
        ) : (
          <ButtonLink to={pathOf('enterCode')} variant="secondary" size="md">
            Nhập mã bài học
          </ButtonLink>
        ))}
    </li>
  );
}

export function PlanLessons({ lessons, level, id = 'bai-theo-ke-hoach' }: { lessons: readonly StudentPlanLesson[] | null | undefined; level: 2 | 3; id?: string }) {
  const ordered = orderedPlanLessons(lessons);
  if (ordered.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3.5">
      <h2 id={id} className="type-h2 text-on-surface">
        Bài học theo kế hoạch
      </h2>
      <p className="type-body-s text-on-surface-variant">Thứ tự học thầy cô đặt cho lớp em. Bài có ổ khóa mở khi em học xong bài trước.</p>
      <ol className={cn(level === 2 ? 'flex flex-col gap-3' : 'divide-y divide-border rounded-md border border-border bg-surface')}>
        {ordered.map((lesson, index) => (
          <Row key={lesson.lessonId} lesson={lesson} index={index} level={level} />
        ))}
      </ol>
    </section>
  );
}
