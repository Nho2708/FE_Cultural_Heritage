import { MESSAGES, describeQuizTime, formatDateTime, formatDateTimeInput, parseDateTimeInput, quizNeedsOpenWindow, splitApiError } from '@dsvhvn/dung-chung';
import { errorMessage, type QuizDetail, type QuizSession, type SchoolLevel } from '@dsvhvn/dung-chung/api';
import { Badge, Button, ButtonLink, ConfirmDialog, Icon, InlineMessage, TextField, useToast } from '@dsvhvn/dung-chung/ui';
import { useState, type FormEvent } from 'react';
import { PATHS } from '../../access/screens';
import { quizzesApi } from '../../lib/api/quizEndpoints';
import { CodeDisplay } from '../lesson/LessonBits';
import type { CodeTarget } from '../lesson/LessonCodeDialog';
import { SubmissionProgress } from './QuizBits';

// Bảng "Lớp làm bài" của Soạn và phát hành bài kiểm tra: mỗi lớp được giao bài học có một đợt kiểm tra riêng với mã bài kiểm tra (có từ lúc phát hành,
// sao chép được, hiện mã và gửi thông báo cho đúng lớp), giờ mở và giờ đóng (sửa riêng từng lớp ngay trên dòng), trạng thái nhận bài, số em đã nộp
// và đang làm; "Đóng cho lớp này" đóng bài của một lớp (lượt đang dở của lớp được tự nộp). Lớp cấp 1 không đặt giờ. Câu từ chối của máy chủ (đổi giờ mở
// khi lớp đã có em làm, giờ đóng đã qua…) hiện ngay dưới biểu mẫu giờ hoặc trong hộp xác nhận.

interface QuizSessionsTableProps {
  quiz: QuizDetail;
  sessions: readonly QuizSession[];
  /** Đợt vừa đổi (giờ, đóng): màn hình cha tải lại chi tiết bài kiểm tra. */
  onChanged: () => Promise<void> | void;
  onShowCode: (target: CodeTarget) => void;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Trạng thái nhận bài của một lớp. */
function SessionState({ session, level }: { session: QuizSession; level: SchoolLevel }) {
  if (session.status === 'CLOSED') return <Badge tone="success">Đã đóng</Badge>;
  if (session.needsSchedule && quizNeedsOpenWindow(level)) return <Badge tone="warning">Chưa đặt giờ</Badge>;
  if (session.openState === 'OPEN') return <Badge tone="danger">{session.openStateLabel || 'Đang nhận bài'}</Badge>;
  if (session.openState === 'NONE') return <Badge tone="neutral">Nháp</Badge>;
  return <Badge tone="neutral">{session.openStateLabel}</Badge>;
}

type TimeField = 'openAt' | 'closeAt';
const FORMAT = 'Giờ viết theo dạng giờ:phút ngày/tháng/năm, ví dụ 07:00 06/10/2026.';

function SessionTimeForm({
  session,
  level,
  canEditOpen,
  onSaved,
  onCancel,
}: {
  session: QuizSession;
  level: SchoolLevel;
  canEditOpen: boolean;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState({ openAt: formatDateTimeInput(session.openAt), closeAt: formatDateTimeInput(session.closeAt) });
  const [errors, setErrors] = useState<Partial<Record<TimeField, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const className = session.className ?? '';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFailure(null);
    const found: Partial<Record<TimeField, string>> = {};
    const timeOf = (field: TimeField, original: string | null) => {
      const text = values[field].trim();
      if (text === '') return null;
      // Chữ giữ nguyên như lúc tải thì gửi lại đúng mốc cũ (tránh lệch giây với giờ đang lưu).
      if (original && formatDateTimeInput(original) === text) return original;
      const iso = parseDateTimeInput(text);
      if (iso === null) found[field] = FORMAT;
      return iso;
    };
    const openAt = timeOf('openAt', session.openAt);
    const closeAt = timeOf('closeAt', session.closeAt);
    if (quizNeedsOpenWindow(level)) {
      if (values.openAt.trim() === '') found.openAt = MESSAGES.required('giờ mở');
      if (values.closeAt.trim() === '') found.closeAt = MESSAGES.required('giờ đóng');
    }
    if (openAt && closeAt && Date.parse(openAt) >= Date.parse(closeAt)) found.closeAt = 'Giờ đóng phải sau giờ mở.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      const { message } = await quizzesApi.updateSession(session.id, { openAt, closeAt });
      onSaved(message ?? `Đã lưu giờ làm bài của lớp ${className}.`);
    } catch (err) {
      const split = splitApiError<TimeField>(err, ['openAt', 'closeAt']);
      setErrors(split.fields);
      setFailure(split.form);
    } finally {
      setSaving(false);
    }
  };

  const hint = (text: string, base: string) => {
    const described = describeQuizTime(text);
    return described ? `${base} Đang đặt: ${described}.` : base;
  };

  return (
    <form noValidate onSubmit={(e) => void submit(e)} aria-label={`Giờ làm bài của lớp ${className}`} className="flex flex-col gap-3 rounded-sm bg-surface-container-low p-3">
      {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
      <div className="grid gap-3 dsvmd:grid-cols-2">
        <TextField
          label={`Mở lúc (lớp ${className}) *`}
          name="openAt"
          value={values.openAt}
          placeholder="07:00 06/10/2026"
          autoComplete="off"
          disabled={saving || !canEditOpen}
          onChange={(e) => setValues((v) => ({ ...v, openAt: e.target.value }))}
          error={errors.openAt}
          hint={canEditOpen ? hint(values.openAt, 'Giờ Việt Nam, đồng hồ 24 giờ.') : 'Lớp đã có em làm bài nên không đổi được giờ mở.'}
        />
        <TextField
          label={`Đóng lúc (lớp ${className}) *`}
          name="closeAt"
          value={values.closeAt}
          placeholder="17:00 07/10/2026"
          autoComplete="off"
          disabled={saving}
          onChange={(e) => setValues((v) => ({ ...v, closeAt: e.target.value }))}
          error={errors.closeAt}
          hint={hint(values.closeAt, 'Phải sau giờ mở và sau hiện tại.')}
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={saving}>
          Lưu giờ
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={saving}>
          Hủy
        </Button>
      </div>
    </form>
  );
}

export function QuizSessionsTable({ quiz, sessions, onChanged, onShowCode }: QuizSessionsTableProps) {
  const toast = useToast();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [closing, setClosing] = useState<QuizSession | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [closeBusy, setCloseBusy] = useState(false);
  const level = quiz.schoolLevel;
  const timed = quizNeedsOpenWindow(level);
  const quizClosed = quiz.status === 'CLOSED';
  const published = quiz.status === 'PUBLISHED';

  const copy = async (session: QuizSession) => {
    if (!session.accessCode) return;
    if (await copyText(session.accessCode)) toast.success(`Đã sao chép mã bài kiểm tra của lớp ${session.className ?? ''}.`);
    else toast.error('Không sao chép được. Hãy bôi đen và sao chép thủ công.');
  };

  const closeSession = async () => {
    if (!closing) return;
    setCloseBusy(true);
    setCloseError(null);
    try {
      const { data } = await quizzesApi.closeSession(closing.id);
      toast.success(data.message);
      setClosing(null);
      await onChanged();
    } catch (err) {
      setCloseError(errorMessage(err));
    } finally {
      setCloseBusy(false);
    }
  };

  return (
    <section aria-labelledby="lop-lam-bai" className="rounded-md border border-border bg-surface p-5 dsvmd:p-6">
      <h2 id="lop-lam-bai" className="type-h3 text-on-surface">
        Lớp làm bài
      </h2>
      <p className="mt-1 type-body-s text-on-surface-variant">
        Mỗi lớp được giao bài học có mã bài kiểm tra{timed ? ', giờ mở và giờ đóng' : ''} riêng.
        {quiz.status === 'DRAFT' ? ' Mã của từng lớp có khi phát hành.' : ''}
        {timed && sessions.length > 1 ? ' Ô giờ chung ở trên áp cho mọi lớp; sửa giờ một lớp ở đây.' : ''}
      </p>
      <ul className="mt-4 flex flex-col gap-3">
        {sessions.map((session) => {
          const className = session.className ?? '';
          const active = session.status === 'ACTIVE' && !quizClosed;
          return (
            <li key={session.id} aria-label={`Lớp ${className}`} className="flex flex-col gap-3 rounded-md border border-border p-4">
              <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
                <div className="min-w-32">
                  <p className="type-label text-on-surface">Lớp {className}</p>
                  <div className="mt-1">
                    <SessionState session={session} level={level} />
                  </div>
                </div>
                <div className="min-w-40">
                  <p className="type-body-s text-on-surface-variant">Mã bài kiểm tra</p>
                  {session.accessCode ? (
                    <span className="flex items-center gap-1">
                      <CodeDisplay code={session.accessCode} className="type-h4 text-on-surface" />
                      <Button variant="ghost" size="icon" aria-label={`Sao chép mã bài kiểm tra của lớp ${className}`} onClick={() => void copy(session)}>
                        <Icon name="copy" size={18} />
                      </Button>
                    </span>
                  ) : (
                    <span className="type-body-m text-on-surface-muted">Có khi phát hành</span>
                  )}
                </div>
                {timed && (
                  <div className="min-w-48">
                    <p className="type-body-s text-on-surface-variant">Giờ làm bài</p>
                    {session.openAt || session.closeAt ? (
                      <>
                        <span className="block type-mono-label">{session.openAt ? `Mở ${formatDateTime(session.openAt)}` : 'Chưa đặt giờ mở'}</span>
                        <span className="block type-mono-label text-on-surface-variant">
                          {session.closeAt ? `Đóng ${formatDateTime(session.closeAt)}` : 'Chưa đặt giờ đóng'}
                        </span>
                      </>
                    ) : (
                      <span className="type-body-m text-on-surface-muted">Chưa đặt giờ</span>
                    )}
                  </div>
                )}
                <div>
                  <p className="type-body-s text-on-surface-variant">Đã nộp</p>
                  <SubmissionProgress submitted={session.submittedCount} students={session.studentCount} />
                  {session.inProgressCount > 0 && <span className="block type-body-s text-on-surface-variant">{session.inProgressCount} em đang làm</span>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {session.accessCode && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      onShowCode({
                        title: quiz.name,
                        className: session.className,
                        accessCode: session.accessCode!,
                        kind: 'quiz',
                        notify: active && published ? (message) => quizzesApi.notifyClass(quiz.id, message, session.classId) : undefined,
                      })
                    }
                  >
                    <Icon name="eye" size={16} />
                    {active && published ? 'Hiện mã và gửi thông báo' : 'Hiện mã'}
                  </Button>
                )}
                {active && timed && (
                  <Button variant="secondary" size="sm" aria-expanded={editingId === session.id} onClick={() => setEditingId((id) => (id === session.id ? null : session.id))}>
                    <Icon name="calendar" size={16} />
                    Sửa giờ
                  </Button>
                )}
                {quiz.status !== 'DRAFT' && (
                  <ButtonLink to={`${PATHS.quizResults(quiz.id)}?lop=${session.classId}`} variant="ghost" size="sm">
                    <Icon name="bar-chart" size={16} />
                    Kết quả lớp {className}
                  </ButtonLink>
                )}
                {active && published && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setCloseError(null);
                      setClosing(session);
                    }}
                  >
                    <Icon name="lock" size={16} />
                    Đóng cho lớp này
                  </Button>
                )}
              </div>
              {editingId === session.id && (
                <SessionTimeForm
                  session={session}
                  level={level}
                  canEditOpen={!(published && session.submittedCount + session.inProgressCount > 0)}
                  onSaved={(message) => {
                    setEditingId(null);
                    toast.success(message);
                    void onChanged();
                  }}
                  onCancel={() => setEditingId(null)}
                />
              )}
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={closing !== null}
        title={`Đóng bài kiểm tra cho lớp ${closing?.className ?? ''}?`}
        confirmLabel="Đóng cho lớp này"
        tone="danger"
        confirming={closeBusy}
        onConfirm={() => void closeSession()}
        onClose={() => setClosing(null)}
      >
        {closeError && (
          <InlineMessage tone="danger" className="mb-3">
            {closeError}
          </InlineMessage>
        )}
        {closing && (
          <>
            Học sinh lớp {closing.className} không vào làm được nữa và không mở lại được; lượt đang làm dở được tự nộp theo các câu đã lưu. Các lớp khác
            vẫn làm bài theo giờ của mình. Hiện {closing.submittedCount}/{closing.studentCount} em lớp này đã nộp.
          </>
        )}
      </ConfirmDialog>
    </section>
  );
}
