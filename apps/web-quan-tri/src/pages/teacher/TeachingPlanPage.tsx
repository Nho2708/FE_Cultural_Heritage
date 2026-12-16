import { cn, formatDateTime } from '@dsvhvn/dung-chung';
import { ApiError, errorMessage, type PlannedLesson, type TeachingPlan } from '@dsvhvn/dung-chung/api';
import {
  Badge,
  Button,
  CheckboxField,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  InlineMessage,
  LoadingState,
  SelectField,
  TextLink,
  useToast,
} from '@dsvhvn/dung-chung/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type DragEvent } from 'react';
import { PATHS } from '../../access/screens';
import { defaultSchoolYearId } from '../../components/classroom/classForm';
import { AssignLessonDialog, type AssignTarget } from '../../components/lesson/AssignLessonDialog';
import { GradeSubjectSelect } from '../../components/lesson/GradeSubjectSelect';
import {
  activeGrades,
  defaultGradeSubject,
  gradeSubjectLabel,
  useGradeCatalog,
  useMyClasses,
} from '../../components/lesson/gradeSubjects';
import { CodeDisplay, LessonStatusBadge } from '../../components/lesson/LessonBits';
import { moveItem } from '../../components/lesson/lessonForm';
import { AreaPage, PageHeader } from '../../components/layout/PageHeader';
import { queryKeys } from '../../lib/api/queryKeys';
import { teacherSchoolYearsApi } from '../../lib/api/schoolYearEndpoints';
import { teachingPlansApi } from '../../lib/api/teachingPlanEndpoints';
import { useListParams } from '../../lib/listParams';

// Kế hoạch dạy học — giáo viên. Một kế hoạch cho một môn học của khối trong một năm học của trường; giáo viên cùng dạy môn đó dùng chung.
// Chọn năm học (mặc định năm học hiện hành đang mở) và môn học của khối (mặc định môn của khối có lớp thầy cô dạy) → danh sách bài theo thứ tự
// học: kéo thả hoặc bấm mũi tên lên, xuống để đổi thứ tự (lưu ngay); bật "Phải học xong bài trước" để học sinh phải học xong bài liền trước
// mới mở được bài; xem bài đã giao cho lớp nào kèm mã; bỏ bài khỏi kế hoạch (máy chủ từ chối khi bài còn đang giao cho lớp). Bài vào kế hoạch
// khi thầy cô giao bài cho lớp (thêm cuối). Không sửa được (máy chủ trả canEdit = false hoặc 403) thì trang chỉ đọc. Lựa chọn nằm trên URL.

function PlanRow({
  item,
  index,
  total,
  editable,
  busy,
  dragging,
  onMove,
  onToggle,
  onRemove,
  onAssign,
  onDragStart,
  onDragOver,
  onDrop,
}: {
  item: PlannedLesson;
  index: number;
  total: number;
  editable: boolean;
  busy: boolean;
  dragging: boolean;
  onMove: (delta: -1 | 1) => void;
  onToggle: (value: boolean) => void;
  onRemove: () => void;
  onAssign: () => void;
  onDragStart: () => void;
  onDragOver: (event: DragEvent<HTMLLIElement>) => void;
  onDrop: () => void;
}) {
  const title = item.title ?? 'Bài học chưa có tiêu đề';
  return (
    // Kéo thả chỉ là cách nhanh cho chuột; bàn phím và trình đọc màn hình dùng hai nút mũi tên lên, xuống.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <li
      aria-label={`Bài ${index + 1}: ${title}`}
      draggable={editable && !busy}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={cn('flex flex-col gap-3 rounded-md border border-border bg-surface p-4', dragging && 'opacity-60')}
    >
      <div className="flex flex-wrap items-start gap-3">
        {editable && (
          <span className="mt-1 cursor-grab text-on-surface-variant" aria-hidden="true" title="Kéo để đổi thứ tự">
            <Icon name="grip" size={18} />
          </span>
        )}
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-container type-label text-on-primary-container">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <p className="type-label text-on-surface">
            {item.isMine ? <TextLink to={PATHS.lesson(item.lessonId)}>{title}</TextLink> : title}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 type-body-s text-on-surface-variant">
            <LessonStatusBadge status={item.status} />
            {!item.isMine && <span>Thầy cô {item.teacherName ?? 'khác'} soạn</span>}
            {item.requiresPrevious && index > 0 && (
              <Badge tone="warning">
                <Icon name="lock" size={12} /> Phải học xong bài trước
              </Badge>
            )}
          </p>
        </div>
        {editable && (
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="icon" aria-label={`Đưa "${title}" lên`} disabled={busy || index === 0} onClick={() => onMove(-1)}>
              <Icon name="arrow-up" size={18} />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Đưa "${title}" xuống`} disabled={busy || index === total - 1} onClick={() => onMove(1)}>
              <Icon name="arrow-down" size={18} />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Bỏ "${title}" khỏi kế hoạch`} disabled={busy} onClick={onRemove}>
              <Icon name="trash" size={18} />
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 type-body-s">
        <span className="text-on-surface-variant">Đã giao:</span>
        {item.assignments.length === 0 ? (
          <span className="text-on-surface-variant">chưa lớp nào</span>
        ) : (
          item.assignments.map((a) => (
            <span key={a.id} className="inline-flex items-center gap-2 rounded-xs bg-surface-container-low px-2 py-1">
              <span className="text-on-surface">Lớp {a.className}</span>
              {a.accessCode && <CodeDisplay code={a.accessCode} className="type-mono-label text-on-surface-variant" />}
              {a.openAt && <span className="text-on-surface-variant">mở {formatDateTime(a.openAt)}</span>}
            </span>
          ))
        )}
        {item.isMine && item.status === 'PUBLISHED' && (
          <Button variant="ghost" size="sm" onClick={onAssign}>
            <Icon name="users" size={16} />
            Giao cho lớp
          </Button>
        )}
      </div>

      {index > 0 && (
        <CheckboxField
          label="Phải học xong bài trước"
          checked={item.requiresPrevious}
          disabled={!editable || busy}
          hint="Học sinh phải học xong bài liền trên mới mở được bài này."
          onChange={(e) => onToggle(e.target.checked)}
        />
      )}
    </li>
  );
}

export default function TeachingPlanPage() {
  const { params, update } = useListParams();

  const years = useQuery({ queryKey: queryKeys.teacherSchoolYears, queryFn: () => teacherSchoolYearsApi.list().then((r) => r.data.items) });
  const catalog = useGradeCatalog();
  const classes = useMyClasses();

  const yearParam = params.get('nam-hoc') ?? '';
  const subjectParam = params.get('mon') ?? '';
  const yearId = /^\d+$/.test(yearParam) ? Number(yearParam) : years.data ? Number(defaultSchoolYearId(years.data)) || (years.data[0]?.id ?? null) : null;
  const myGrades = useMemo(() => activeGrades(classes.data?.items), [classes.data]);
  const gradeSubjectId = /^\d+$/.test(subjectParam)
    ? Number(subjectParam)
    : catalog.data && classes.data
      ? defaultGradeSubject(catalog.data, [...myGrades].sort((a, b) => a - b))
      : null;

  const plans = useQuery({
    queryKey: queryKeys.teachingPlanList(yearId ?? 0),
    queryFn: () => teachingPlansApi.list(yearId!).then((r) => r.data.items),
    enabled: yearId !== null,
  });

  const yearOptions = (years.data ?? []).map((y) => ({ value: String(y.id), label: `${y.name}${y.status === 'CLOSED' ? ' (đã đóng)' : ''}` }));
  const otherPlans = (plans.data ?? []).filter((p) => p.gradeSubjectId !== gradeSubjectId);

  return (
    <AreaPage>
      <PageHeader
        title="Kế hoạch dạy học"
        description="Thứ tự học các bài của một môn học của khối trong năm học, dùng chung cho các giáo viên dạy môn đó. Bài vào kế hoạch khi thầy cô giao bài cho lớp."
      />

      <div className="flex flex-col gap-3 dsvmd:flex-row dsvmd:items-end">
        <SelectField
          label="Năm học"
          value={yearId ? String(yearId) : ''}
          disabled={years.isPending}
          options={yearOptions.length > 0 ? yearOptions : [{ value: '', label: years.isPending ? 'Đang tải…' : 'Trường chưa có năm học' }]}
          onChange={(e) => update({ 'nam-hoc': e.target.value })}
          containerClassName="dsvmd:w-56"
        />
        <GradeSubjectSelect value={gradeSubjectId} onChange={(id) => update({ mon: id === null ? '' : String(id) })} containerClassName="dsvmd:w-72" />
      </div>

      {otherPlans.length > 0 && (
        <p className="flex flex-wrap items-center gap-2 type-body-s text-on-surface-variant">
          Kế hoạch khác trong năm học:
          {otherPlans.map((p) => (
            <Button key={p.id} variant="ghost" size="sm" onClick={() => update({ mon: String(p.gradeSubjectId) })}>
              {gradeSubjectLabel(p.grade, p.subjectName)} ({p.lessonCount} bài)
            </Button>
          ))}
        </p>
      )}

      {years.isError ? (
        <ErrorState error={years.error} onRetry={() => void years.refetch()} />
      ) : years.data && years.data.length === 0 ? (
        <EmptyState icon="calendar" title="Trường chưa có năm học nào.">
          Nhờ quản trị trường thêm năm học, rồi tạo lớp và giao bài cho lớp để có kế hoạch dạy học.
        </EmptyState>
      ) : yearId === null || gradeSubjectId === null ? (
        catalog.data && classes.data && years.data ? <EmptyState icon="book-open" title="Hãy chọn môn học của khối để xem kế hoạch." /> : <LoadingState />
      ) : (
        <PlanBoard key={`${yearId}-${gradeSubjectId}`} yearId={yearId} gradeSubjectId={gradeSubjectId} />
      )}
    </AreaPage>
  );
}

/** Kế hoạch của một năm học và một môn học của khối; đổi lựa chọn thì dựng lại (bỏ thứ tự tạm, câu lỗi, trạng thái chỉ đọc). */
function PlanBoard({ yearId, gradeSubjectId }: { yearId: number; gradeSubjectId: number }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const planKey = queryKeys.teachingPlan(yearId, gradeSubjectId);
  const plan = useQuery({ queryKey: planKey, queryFn: () => teachingPlansApi.find(yearId, gradeSubjectId).then((r) => r.data) });

  // Thứ tự tạm khi đang lưu (kéo thả, mũi tên); xong thì theo kế hoạch máy chủ trả về.
  const [pending, setPending] = useState<PlannedLesson[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [forbidden, setForbidden] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [removing, setRemoving] = useState<PlannedLesson | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<AssignTarget | null>(null);

  if (plan.isPending) return <LoadingState />;
  if (plan.isError) return <ErrorState error={plan.error} onRetry={() => void plan.refetch()} />;

  const data: TeachingPlan = plan.data;
  const order = pending ?? data.lessons;
  const editable = data.canEdit && data.id !== null && forbidden === null;
  const subject = gradeSubjectLabel(data.grade, data.subjectName);

  const adoptPlan = (next: TeachingPlan) => {
    queryClient.setQueryData(planKey, next);
    void queryClient.invalidateQueries({ queryKey: queryKeys.teachingPlanList(yearId) });
  };

  /** Một thao tác sửa kế hoạch; 403 chuyển sang chỉ đọc kèm câu của máy chủ, lỗi khác hiện ở đầu danh sách. */
  const mutate = async (action: () => Promise<{ data: TeachingPlan; message: string | null }>, success?: string) => {
    setBusy(true);
    setProblem(null);
    try {
      const { data: next, message } = await action();
      adoptPlan(next);
      if (success || message) toast.success(message ?? success ?? '');
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      else setProblem(errorMessage(err));
    } finally {
      setPending(null);
      setBusy(false);
    }
  };

  const saveOrder = (next: PlannedLesson[]) => {
    if (data.id === null) return;
    const planId = data.id;
    setPending(next);
    void mutate(() => teachingPlansApi.reorder(planId, next.map((l) => l.id)));
  };

  const drop = (target: number) => {
    const from = dragIndex;
    setDragIndex(null);
    if (from === null || from === target) return;
    const next = [...order];
    const [item] = next.splice(from, 1);
    next.splice(target, 0, item!);
    saveOrder(next);
  };

  const remove = async () => {
    if (!removing) return;
    setRemoveError(null);
    setBusy(true);
    try {
      const { data: next, message } = await teachingPlansApi.remove(removing.id);
      adoptPlan(next);
      toast.success(message ?? `Đã bỏ bài "${removing.title ?? ''}" khỏi kế hoạch.`);
      setRemoving(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setForbidden(err.message);
        setRemoving(null);
      } else setRemoveError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="ke-hoach" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 id="ke-hoach" className="type-h3 text-on-surface">
          {`Kế hoạch ${subject.toLocaleLowerCase('vi-VN')}`}
        </h2>
        <span className="type-body-s text-on-surface-variant">
          Năm học {data.schoolYearName}
          {data.schoolYearStatus === 'CLOSED' ? ' (đã đóng)' : ''} · {order.length} bài
        </span>
      </div>

      {forbidden ? (
        <InlineMessage tone="warning">{`${forbidden} Trang chỉ để xem.`}</InlineMessage>
      ) : (
        !data.canEdit &&
        order.length > 0 && (
          <InlineMessage tone="info">
            Thầy cô chỉ xem được kế hoạch này: chỉ giáo viên dạy lớp khối {data.grade} trong năm học {data.schoolYearName} mới đổi được thứ tự và cài
            "Phải học xong bài trước".
          </InlineMessage>
        )
      )}
      {problem && <InlineMessage tone="danger">{problem}</InlineMessage>}

      {order.length === 0 ? (
        <EmptyState icon="list" title="Kế hoạch chưa có bài nào.">
          Bài vào kế hoạch khi thầy cô giao một bài đã xuất bản của {subject.toLocaleLowerCase('vi-VN')} cho lớp: mở bài ở màn hình Bài học và bấm "Giao cho lớp".
        </EmptyState>
      ) : (
        <>
          {editable && (
            <p className="type-body-s text-on-surface-variant">
              Kéo thả hoặc bấm mũi tên để đổi thứ tự; thứ tự được lưu ngay. Học sinh thấy bài theo đúng thứ tự này.
            </p>
          )}
          <ol className="flex flex-col gap-3" aria-label="Các bài trong kế hoạch theo thứ tự">
            {order.map((item, index) => (
              <PlanRow
                key={item.id}
                item={item}
                index={index}
                total={order.length}
                editable={editable}
                busy={busy}
                dragging={dragIndex === index}
                onMove={(delta) => saveOrder(moveItem(order, index, delta))}
                onToggle={(value) =>
                  void mutate(
                    () => teachingPlansApi.setRequiresPrevious(item.id, value),
                    value ? `Đã bật "Phải học xong bài trước" cho bài "${item.title ?? ''}".` : `Đã tắt "Phải học xong bài trước" cho bài "${item.title ?? ''}".`,
                  )
                }
                onRemove={() => {
                  setRemoveError(null);
                  setRemoving(item);
                }}
                onAssign={() =>
                  setAssigning({ id: item.lessonId, title: item.title, grade: data.grade, subjectName: data.subjectName, gradeSubjectId, status: item.status })
                }
                onDragStart={() => setDragIndex(index)}
                onDragOver={(event) => {
                  if (dragIndex !== null) event.preventDefault();
                }}
                onDrop={() => drop(index)}
              />
            ))}
          </ol>
        </>
      )}

      <ConfirmDialog
        open={removing !== null}
        title={`Bỏ bài "${removing?.title ?? ''}" khỏi kế hoạch?`}
        confirmLabel="Bỏ khỏi kế hoạch"
        tone="danger"
        confirming={busy}
        onConfirm={() => void remove()}
        onClose={() => {
          setRemoving(null);
          setRemoveError(null);
        }}
      >
        {removeError ? (
          <InlineMessage tone="danger">{removeError}</InlineMessage>
        ) : (
          <p>Bài học vẫn giữ nguyên ở màn hình Bài học; chỉ bỏ khỏi thứ tự học của kế hoạch. Bài còn đang giao cho lớp thì phải rút bài khỏi lớp trước.</p>
        )}
      </ConfirmDialog>
      {assigning && (
        <AssignLessonDialog
          lesson={assigning}
          onClose={() => {
            setAssigning(null);
            void plan.refetch();
          }}
        />
      )}
    </section>
  );
}
