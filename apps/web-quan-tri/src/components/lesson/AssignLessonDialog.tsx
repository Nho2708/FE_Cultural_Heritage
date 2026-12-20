import { describeQuizTime, formatDateTime, splitApiError } from '@dsvhvn/dung-chung';
import { errorMessage, type AssignedLesson, type ClassRoom, type ContentStatus } from '@dsvhvn/dung-chung/api';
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
  Modal,
  TextField,
  useToast,
} from '@dsvhvn/dung-chung/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { queryKeys } from '../../lib/api/queryKeys';
import { assignmentsApi } from '../../lib/api/teachingPlanEndpoints';
import { EMPTY_ASSIGN_TIME, assignTimeOf, parseAssignTime, type AssignTimeErrors, type AssignTimeValues } from './assignTime';
import { gradeSubjectLabel, useMyClasses } from './gradeSubjects';
import { CodeDisplay } from './LessonBits';
import { LessonCodeDialog, type CodeTarget } from './LessonCodeDialog';

// Giao cho lớp (hộp thoại): bài học soạn một lần cho một môn của khối, giao cho một hoặc nhiều lớp cùng khối mà thầy cô đang dạy trong năm học
// đang mở; mỗi lớp có mã bài học riêng. Giờ mở bài (để trống là mở ngay) và hạn học xong (chỉ để nhắc) không bắt buộc. Phần trên liệt kê các
// lớp đã giao kèm mã (sao chép, hiện mã, chiếu lên bảng), sửa giờ, gửi thông báo cho lớp, rút bài (máy chủ từ chối khi học sinh đã mở bài hoặc
// làm bài kiểm tra: câu của máy chủ hiện trong hộp xác nhận). Giao bài cũng đưa bài vào kế hoạch dạy học của môn trong năm học (thêm cuối).

export interface AssignTarget {
  id: number;
  title: string | null;
  grade: number;
  subjectName?: string | null;
  /** Môn học của khối của bài: lớp chỉ được phân công dạy môn khác thì không giao được (máy chủ cũng chặn). */
  gradeSubjectId?: number | null;
  status: ContentStatus | null;
}

const timeHint = (text: string, base: string) => {
  const described = describeQuizTime(text);
  return described ? `${base} Đang đặt: ${described}.` : base;
};

function TimeFields({
  values,
  errors,
  onChange,
  disabled,
}: {
  values: AssignTimeValues;
  errors: AssignTimeErrors;
  onChange: (next: AssignTimeValues) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-3 dsvsm:grid-cols-2">
      <TextField
        label="Giờ mở bài (không bắt buộc)"
        name="openAt"
        value={values.openAt}
        placeholder="07:00 06/10/2026"
        autoComplete="off"
        disabled={disabled}
        error={errors.openAt}
        hint={timeHint(values.openAt, 'Để trống là mở ngay.')}
        onChange={(e) => onChange({ ...values, openAt: e.target.value })}
      />
      <TextField
        label="Hạn học xong (không bắt buộc)"
        name="dueAt"
        value={values.dueAt}
        placeholder="07:00 13/10/2026"
        autoComplete="off"
        disabled={disabled}
        error={errors.dueAt}
        hint={timeHint(values.dueAt, 'Chỉ để nhắc học sinh, không khóa bài.')}
        onChange={(e) => onChange({ ...values, dueAt: e.target.value })}
      />
    </div>
  );
}

function timeLine(item: AssignedLesson): string {
  const open = item.openAt ? `Mở lúc ${formatDateTime(item.openAt)}` : 'Mở ngay';
  const due = item.dueAt ? ` · hạn ${formatDateTime(item.dueAt)}` : '';
  return `${open}${due} · ${item.openedCount}/${item.studentCount} em đã mở bài`;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Một lớp đã giao: mã, giờ, các thao tác; "Sửa giờ" mở biểu mẫu ngay trên dòng. */
function AssignedRow({
  item,
  title,
  onChanged,
  onShowCode,
  onWithdraw,
}: {
  item: AssignedLesson;
  title: string | null;
  onChanged: () => void;
  onShowCode: (target: CodeTarget) => void;
  onWithdraw: (item: AssignedLesson) => void;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<AssignTimeValues>(() => assignTimeOf(item));
  const [errors, setErrors] = useState<AssignTimeErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const className = item.className ?? '';

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parseAssignTime(values);
    setErrors(parsed.errors);
    setFailure(null);
    if (Object.keys(parsed.errors).length > 0) return;
    setSaving(true);
    try {
      const { message } = await assignmentsApi.update(item.id, { openAt: parsed.openAt, dueAt: parsed.dueAt });
      toast.success(message ?? `Đã lưu giờ của lớp ${className}.`);
      setEditing(false);
      onChanged();
    } catch (err) {
      const split = splitApiError<'openAt' | 'dueAt'>(err, ['openAt', 'dueAt']);
      setErrors(split.fields);
      setFailure(split.form);
    } finally {
      setSaving(false);
    }
  };

  const copy = async (code: string) => {
    if (await copyText(code)) toast.success(`Đã sao chép mã bài học của lớp ${className}.`);
    else toast.error('Không sao chép được. Hãy bôi đen và sao chép thủ công.');
  };

  return (
    <li className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4" aria-label={`Lớp ${className}`}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="type-label text-on-surface">
            Lớp {className}
            <span className="ml-2 type-body-s text-on-surface-variant">Năm học {item.schoolYearName}</span>
          </p>
          <p className="mt-1 type-body-s text-on-surface-variant">{timeLine(item)}</p>
        </div>
        {item.accessCode ? (
          <span className="flex items-center gap-2">
            <CodeDisplay code={item.accessCode} className="type-h4 text-on-surface" />
            <Button variant="ghost" size="icon" aria-label={`Sao chép mã bài học của lớp ${className}`} onClick={() => void copy(item.accessCode!)}>
              <Icon name="copy" size={18} />
            </Button>
          </span>
        ) : (
          <Badge>Chưa có mã</Badge>
        )}
      </div>
      {item.canManage ? (
        <div className="flex flex-wrap gap-2">
          {item.accessCode && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                onShowCode({
                  title,
                  className: item.className,
                  accessCode: item.accessCode!,
                  notify: (message) => assignmentsApi.notify(item.id, message),
                })
              }
            >
              <Icon name="eye" size={16} />
              Hiện mã và gửi thông báo
            </Button>
          )}
          <Button variant="secondary" size="sm" aria-expanded={editing} onClick={() => setEditing((v) => !v)}>
            <Icon name="calendar" size={16} />
            Sửa giờ
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onWithdraw(item)}>
            <Icon name="x" size={16} />
            Rút bài khỏi lớp
          </Button>
        </div>
      ) : (
        <p className="type-body-s text-on-surface-variant">Thầy cô {item.assignedByName ?? 'khác'} giao bài cho lớp này; chỉ giáo viên dạy lớp mới sửa được.</p>
      )}
      {editing && (
        <form noValidate onSubmit={save} className="flex flex-col gap-3 rounded-sm bg-surface-container-low p-3" aria-label={`Sửa giờ của lớp ${className}`}>
          {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
          <TimeFields values={values} errors={errors} onChange={setValues} disabled={saving} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={saving}>
              Lưu giờ
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={saving}>
              Hủy
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}

interface AssignLessonDialogProps {
  lesson: AssignTarget;
  /** Câu nhắc ở đầu hộp thoại (ví dụ ngay sau khi xuất bản bài chưa giao lớp nào). */
  notice?: string | null;
  onClose: () => void;
}

export function AssignLessonDialog({ lesson, notice, onClose }: AssignLessonDialogProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [times, setTimes] = useState<AssignTimeValues>(EMPTY_ASSIGN_TIME);
  const [timeErrors, setTimeErrors] = useState<AssignTimeErrors>({});
  const [classError, setClassError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [codeTarget, setCodeTarget] = useState<CodeTarget | null>(null);
  const [withdrawing, setWithdrawing] = useState<AssignedLesson | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawBusy, setWithdrawBusy] = useState(false);

  const assignments = useQuery({
    queryKey: queryKeys.lessonAssignments(lesson.id),
    queryFn: () => assignmentsApi.list(lesson.id).then((r) => r.data.items),
  });
  const classes = useMyClasses();

  const assignedIds = new Set((assignments.data ?? []).map((a) => a.classId));
  // Lớp chọn được: cùng khối với bài, năm học đang mở, chưa được giao bài này, thầy cô chủ nhiệm hoặc được phân công dạy đúng môn của bài.
  const teachesSubject = (c: ClassRoom) =>
    c.isHomeroom || !lesson.gradeSubjectId || (c.mySubjects ?? []).some((s) => s.gradeSubjectId === lesson.gradeSubjectId);
  const candidates: ClassRoom[] = (classes.data?.items ?? []).filter(
    (c) => c.grade === lesson.grade && c.schoolYearStatus !== 'CLOSED' && !assignedIds.has(c.id) && teachesSubject(c),
  );
  const published = lesson.status === 'PUBLISHED';
  const subject = gradeSubjectLabel(lesson.grade, lesson.subjectName);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.lessons });
    void queryClient.invalidateQueries({ queryKey: queryKeys.teachingPlans });
    void queryClient.invalidateQueries({ queryKey: queryKeys.quizzes });
    void queryClient.invalidateQueries({ queryKey: queryKeys.classes });
  };

  const toggle = (id: number) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setResult(null);
    const parsed = parseAssignTime(times);
    setTimeErrors(parsed.errors);
    setClassError(picked.size === 0 ? 'Vui lòng chọn ít nhất một lớp.' : null);
    if (picked.size === 0 || Object.keys(parsed.errors).length > 0) return;
    setSaving(true);
    try {
      const { data } = await assignmentsApi.assign(lesson.id, { classIds: [...picked], openAt: parsed.openAt, dueAt: parsed.dueAt });
      queryClient.setQueryData(queryKeys.lessonAssignments(lesson.id), data.assignments);
      setResult(data.message);
      toast.success(data.message);
      setPicked(new Set());
      setTimes(EMPTY_ASSIGN_TIME);
      refresh();
    } catch (err) {
      const split = splitApiError<'classIds' | 'openAt' | 'dueAt'>(err, ['classIds', 'openAt', 'dueAt']);
      setClassError(split.fields.classIds ?? null);
      setTimeErrors({ openAt: split.fields.openAt, dueAt: split.fields.dueAt });
      setFormError(split.form);
    } finally {
      setSaving(false);
    }
  };

  const withdraw = async () => {
    if (!withdrawing) return;
    setWithdrawBusy(true);
    setWithdrawError(null);
    try {
      const { message } = await assignmentsApi.withdraw(withdrawing.id);
      toast.success(message ?? `Đã rút bài khỏi lớp ${withdrawing.className ?? ''}.`);
      setWithdrawing(null);
      void assignments.refetch();
      refresh();
    } catch (err) {
      // Học sinh đã mở bài hoặc làm bài kiểm tra: máy chủ từ chối kèm lời khuyên lưu trữ bài; giữ hộp xác nhận để thầy cô đọc.
      setWithdrawError(errorMessage(err));
    } finally {
      setWithdrawBusy(false);
    }
  };

  const items = assignments.data ?? [];

  return (
    <>
      <Modal
        open={codeTarget === null && withdrawing === null}
        title="Giao cho lớp"
        description={`${lesson.title ?? 'Bài học chưa có tiêu đề'} · ${subject}`}
        size="wide"
        busy={saving}
        onClose={onClose}
      >
        <div className="flex flex-col gap-6">
          {notice && <InlineMessage tone="info">{notice}</InlineMessage>}

          <section aria-labelledby="giao-lop-da-giao" className="flex flex-col gap-3">
            <h3 id="giao-lop-da-giao" className="type-h4 text-on-surface">
              Lớp đã giao {items.length > 0 ? `(${items.length})` : ''}
            </h3>
            {assignments.isPending ? (
              <LoadingState rows={1} />
            ) : assignments.isError ? (
              <ErrorState error={assignments.error} onRetry={() => void assignments.refetch()} />
            ) : items.length === 0 ? (
              <p className="type-body-s text-on-surface-variant">Bài chưa giao cho lớp nào. Học sinh chỉ mở được bài khi lớp em đã được giao.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {items.map((item) => (
                  <AssignedRow
                    key={item.id}
                    item={item}
                    title={lesson.title}
                    onChanged={() => {
                      void assignments.refetch();
                      refresh();
                    }}
                    onShowCode={setCodeTarget}
                    onWithdraw={(target) => {
                      setWithdrawError(null);
                      setWithdrawing(target);
                    }}
                  />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="giao-them" className="flex flex-col gap-3 border-t border-border pt-5">
            <h3 id="giao-them" className="type-h4 text-on-surface">
              {items.length > 0 ? 'Giao thêm lớp' : 'Chọn lớp để giao'}
            </h3>
            {result && <InlineMessage tone="success">{result}</InlineMessage>}
            {!published ? (
              <InlineMessage tone="info">Chỉ giao được bài học đã xuất bản. Hãy xuất bản bài trước rồi giao cho lớp.</InlineMessage>
            ) : classes.isPending ? (
              <LoadingState rows={1} />
            ) : classes.isError ? (
              <ErrorState error={classes.error} onRetry={() => void classes.refetch()} />
            ) : candidates.length === 0 ? (
              <EmptyState icon="users" title={`Không còn lớp khối ${lesson.grade} nào để giao.`}>
                Chỉ giao được cho lớp khối {lesson.grade} thầy cô đang dạy trong năm học đang mở. Các lớp như vậy đã được giao bài này, hoặc thầy cô
                chưa có lớp khối {lesson.grade}.
              </EmptyState>
            ) : (
              <form noValidate onSubmit={submit} className="flex flex-col gap-4">
                {formError && <InlineMessage tone="danger">{formError}</InlineMessage>}
                <fieldset>
                  <legend className="type-label text-on-surface">Lớp khối {lesson.grade} thầy cô đang dạy</legend>
                  <ul className="mt-2 grid gap-2 dsvsm:grid-cols-2 dsvmd:grid-cols-3">
                    {candidates.map((c) => (
                      <li key={c.id}>
                        <CheckboxField
                          label={`Lớp ${c.name}`}
                          hint={`Năm học ${c.schoolYear} · ${c.activeStudentCount} học sinh`}
                          checked={picked.has(c.id)}
                          onChange={() => toggle(c.id)}
                        />
                      </li>
                    ))}
                  </ul>
                  {classError && (
                    <p role="alert" className="mt-2 type-body-s text-danger">
                      {classError}
                    </p>
                  )}
                </fieldset>
                <TimeFields values={times} errors={timeErrors} onChange={setTimes} disabled={saving} />
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <p className="mr-auto type-body-s text-on-surface-variant">
                    Mỗi lớp được một mã bài học riêng. Bài vào cuối kế hoạch dạy học của {subject.toLocaleLowerCase('vi-VN')} trong năm học.
                  </p>
                  <Button variant="secondary" onClick={onClose} disabled={saving}>
                    Đóng
                  </Button>
                  <Button type="submit" loading={saving}>
                    <Icon name="users" size={16} />
                    {picked.size > 1 ? `Giao cho ${picked.size} lớp` : 'Giao bài'}
                  </Button>
                </div>
              </form>
            )}
          </section>
        </div>
      </Modal>
      {codeTarget && <LessonCodeDialog target={codeTarget} onClose={() => setCodeTarget(null)} />}
      <ConfirmDialog
        open={withdrawing !== null}
        title={`Rút bài khỏi lớp ${withdrawing?.className ?? ''}?`}
        confirmLabel="Rút bài"
        tone="danger"
        confirming={withdrawBusy}
        onConfirm={() => void withdraw()}
        onClose={() => {
          setWithdrawing(null);
          setWithdrawError(null);
        }}
      >
        {withdrawError ? (
          <InlineMessage tone="danger">{withdrawError}</InlineMessage>
        ) : (
          <p>
            Mã bài học {withdrawing?.accessCode ?? ''} của lớp {withdrawing?.className ?? ''} sẽ hết hiệu lực và thông báo đã gửi cho lớp về bài này bị gỡ. Chỉ rút được khi
            chưa em nào mở bài hoặc làm bài kiểm tra của bài.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
