import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { splitApiError, formatDateTime, MESSAGES } from '@dsvhvn/dung-chung';
import {
  errorMessage,
  type HeritageDetail,
  type HeritageReview,
  type HeritageReviewDecision,
  type HeritageReviewKind,
} from '@dsvhvn/dung-chung/api';
import {
  Badge,
  Button,
  CheckboxField,
  EmptyState,
  ErrorState,
  InlineMessage,
  LoadingState,
  Modal,
  TextAreaField,
  TextField,
  useToast,
  type BadgeTone,
} from '@dsvhvn/dung-chung/ui';
import { adminHeritagesApi } from '../../lib/api/endpoints';
import { queryKeys } from '../../lib/api/queryKeys';
import { HeritageReviewBadge } from './HeritageReviewBadge';
import type { EditorTab } from './heritageForm';

// Tab Thẩm định của Biên tập di sản: nộp hồ sơ, hai lượt thẩm định (chuyên môn, bản quyền) do hai quản trị khác nhau và khác người nộp ghi, rồi chọn cấp học
// được dùng di sản để dạy. Máy chủ giữ mọi luật; giao diện chỉ khóa nút và nói rõ lý do.

const KINDS: ReadonlyArray<{ kind: HeritageReviewKind; label: string; checks: string; openTab: EditorTab; openLabel: string }> = [
  {
    kind: 'EXPERT',
    label: 'Thẩm định chuyên môn',
    checks: 'Sự kiện, niên đại và tên riêng đúng với nguồn tham chiếu. Từng sự kiện được thẩm định ở tab Dòng thời gian.',
    openTab: 'dong-thoi-gian',
    openLabel: 'Mở Dòng thời gian',
  },
  {
    kind: 'COPYRIGHT',
    label: 'Thẩm định bản quyền',
    checks: 'Mỗi ảnh, tư liệu có tác giả, nguồn và giấy phép cho phép dùng trong giáo dục.',
    openTab: 'anh',
    openLabel: 'Mở Ảnh và media',
  },
];

const DECISION_LABEL: Record<HeritageReviewDecision, string> = { APPROVED: 'Đạt', NEEDS_REVISION: 'Yêu cầu sửa', REJECTED: 'Từ chối' };
const DECISION_TONE: Record<HeritageReviewDecision, BadgeTone> = { APPROVED: 'success', NEEDS_REVISION: 'warning', REJECTED: 'danger' };
const LEVELS = [1, 2, 3] as const;

interface Pending {
  kind: HeritageReviewKind;
  decision: HeritageReviewDecision;
}

function DecisionDialog({ pending, unit, onSubmit, onClose }: { pending: Pending; unit: string; onSubmit: (unit: string, reason: string) => Promise<void>; onClose: () => void }) {
  const [reviewerUnit, setReviewerUnit] = useState(unit);
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'reviewerUnit' | 'reason', string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const needsReason = pending.decision !== 'APPROVED';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: typeof errors = {};
    if (!reviewerUnit.trim()) found.reviewerUnit = MESSAGES.required('đơn vị của người thẩm định');
    if (needsReason && !reason.trim()) found.reason = MESSAGES.required('lý do yêu cầu sửa hoặc từ chối');
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      await onSubmit(reviewerUnit.trim(), reason.trim());
    } catch (error) {
      const split = splitApiError<'reviewerUnit' | 'reason'>(error, ['reviewerUnit', 'reason']);
      setErrors(split.fields);
      setFailure(split.form);
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={`${KINDS.find((k) => k.kind === pending.kind)!.label}: ${DECISION_LABEL[pending.decision]}`}
      description="Kết quả gắn với tên tài khoản của bạn và không sửa được sau khi ghi."
      size="panel"
      busy={saving}
      onClose={onClose}
    >
      <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        <TextField
          label="Đơn vị của người thẩm định"
          name="reviewerUnit"
          maxLength={255}
          value={reviewerUnit}
          error={errors.reviewerUnit}
          placeholder="Khoa Lịch sử, Trường Đại học Sư phạm"
          onChange={(e) => setReviewerUnit(e.target.value)}
        />
        <TextAreaField
          label={needsReason ? 'Lý do' : 'Ghi chú (không bắt buộc)'}
          name="reason"
          rows={3}
          maxLength={1000}
          value={reason}
          error={errors.reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" variant={pending.decision === 'REJECTED' ? 'danger' : 'primary'} loading={saving}>
            Ghi kết quả
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function TeachingLevels({ review, onSave }: { review: HeritageReview; onSave: (levels: number[]) => Promise<void> }) {
  const [levels, setLevels] = useState<number[]>(review.teachingLevels);
  const [saving, setSaving] = useState(false);
  const verified = review.status === 'VERIFIED';
  const changed = levels.length !== review.teachingLevels.length || levels.some((l) => !review.teachingLevels.includes(l));

  const save = async () => {
    setSaving(true);
    await onSave([...levels].sort());
    setSaving(false);
  };

  return (
    <section aria-labelledby="cap-phep-giang-day" className="flex flex-col gap-3">
      <h2 id="cap-phep-giang-day" className="type-h4 text-on-surface">
        Cấp phép giảng dạy
      </h2>
      <p className="type-body-s text-on-surface-variant">
        Giáo viên chỉ chọn được di sản cho cấp học đã được cấp phép. Đây là bước duyệt nội bộ của nền tảng, không phải giấy phép của cơ quan nhà nước.
      </p>
      <div className="flex flex-wrap items-center gap-6">
        {LEVELS.map((level) => (
          <CheckboxField
            key={level}
            label={`Cấp ${level}`}
            checked={levels.includes(level)}
            disabled={!verified || saving}
            onChange={() => setLevels((now) => (now.includes(level) ? now.filter((l) => l !== level) : [...now, level]))}
          />
        ))}
        <Button size="sm" variant="secondary" loading={saving} disabled={!verified || !changed} onClick={() => void save()}>
          Lưu cấp học
        </Button>
      </div>
      {!verified && (
        <p className="type-body-s text-on-surface-variant">
          {review.status === null && review.teachingLevels.length > 0
            ? 'Di sản xuất bản trước khi có quy trình thẩm định nên đang được dùng ở các cấp trên. Muốn đổi, hãy nộp thẩm định.'
            : 'Chọn được cấp học sau khi đạt cả hai lượt thẩm định.'}
        </p>
      )}
    </section>
  );
}

export function ReviewTab({ heritage, onChanged, onOpenTab }: { heritage: HeritageDetail; onChanged: () => void; onOpenTab: (tab: EditorTab) => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<Pending | null>(null);
  const [unit, setUnit] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const detail = useQuery({
    queryKey: queryKeys.heritageReview(heritage.id),
    queryFn: () => adminHeritagesApi.review(heritage.id).then((r) => r.data),
    // Sửa ở tab khác làm đổi phần còn thiếu và trạng thái hồ sơ: mỗi lần mở tab đọc lại.
    refetchOnMount: 'always',
  });

  if (detail.isPending) return <LoadingState rows={4} />;
  if (detail.isError) return <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />;
  const review = detail.data;

  const adopt = (data: HeritageReview, message: string | null | undefined, fallback: string) => {
    queryClient.setQueryData(queryKeys.heritageReview(heritage.id), data);
    onChanged();
    toast.success(message ?? MESSAGES.success(fallback));
  };
  const submit = async () => {
    setSubmitting(true);
    try {
      const { data, message } = await adminHeritagesApi.submitReview(heritage.id);
      adopt(data, message, 'Nộp thẩm định di sản');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };
  const saveLevels = async (levels: number[]) => {
    try {
      const { data, message } = await adminHeritagesApi.setTeachingLevels(heritage.id, levels);
      adopt(data, message, 'Cấp phép giảng dạy');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const waiting = review.status === 'SUBMITTED';
  const canSubmit = !waiting && review.status !== 'VERIFIED';
  const current = review.entries.filter((e) => e.version === review.version);

  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Trạng thái hồ sơ" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <HeritageReviewBadge status={review.status} />
          {review.submittedAt && (
            <span className="type-body-s text-on-surface-variant">
              Phiên bản {review.version}, {review.submittedByName ?? 'không rõ người nộp'} nộp lúc {formatDateTime(review.submittedAt)}
            </span>
          )}
          {canSubmit && (
            <Button className="ml-auto" loading={submitting} disabled={review.problems.length > 0} onClick={() => void submit()}>
              Nộp thẩm định
            </Button>
          )}
        </div>
        {canSubmit && review.problems.length > 0 && (
          <InlineMessage tone="warning">Chưa nộp được. Còn thiếu: {review.problems.join(', ')}.</InlineMessage>
        )}
        {review.status === 'OUTDATED' && (
          <InlineMessage tone="warning">
            Nội dung đã đổi sau khi nộp nên phải nộp thẩm định lại.
            {review.lessonsUsing > 0 && ` ${review.lessonsUsing} bài học đang dùng di sản này vẫn giữ nguyên, giáo viên chưa chọn mới được.`}
          </InlineMessage>
        )}
        {waiting && !review.canReview && (
          <InlineMessage tone="info">
            {review.alreadyReviewed
              ? 'Bạn đã ghi một lượt của hồ sơ này. Lượt còn lại phải do quản trị khác ghi.'
              : 'Bạn là người nộp nên không thẩm định được hồ sơ này. Hãy nhờ một quản trị khác.'}
          </InlineMessage>
        )}
      </section>

      <div className="grid gap-6 dsvlg:grid-cols-2">
        {KINDS.map(({ kind, label, checks, openTab, openLabel }) => {
          const done = current.find((e) => e.kind === kind);
          const blockedByEvents = kind === 'EXPERT' && review.pendingEvents.length > 0;
          return (
            <section key={kind} aria-label={label} className="flex flex-col gap-3 rounded-md border border-border p-5">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="type-h4 text-on-surface">{label}</h2>
                {done && <Badge tone={DECISION_TONE[done.decision]}>{DECISION_LABEL[done.decision]}</Badge>}
              </div>
              <p className="type-body-s text-on-surface-variant">{checks}</p>
              {kind === 'EXPERT' && (
                <p className="type-body-s text-on-surface">
                  {blockedByEvents
                    ? `Còn ${review.pendingEvents.length} trong ${review.eventCount} sự kiện chưa thẩm định: ${review.pendingEvents.slice(0, 5).join(', ')}.`
                    : `Đã thẩm định ${review.eventCount} sự kiện.`}
                </p>
              )}
              <div className="mt-auto flex flex-wrap gap-2">
                <Button size="sm" variant="ghost" onClick={() => onOpenTab(openTab)}>
                  {openLabel}
                </Button>
                {waiting && review.canReview && !done && (
                  <>
                    <Button size="sm" disabled={blockedByEvents} onClick={() => setPending({ kind, decision: 'APPROVED' })}>
                      Duyệt
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setPending({ kind, decision: 'NEEDS_REVISION' })}>
                      Yêu cầu sửa
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => setPending({ kind, decision: 'REJECTED' })}>
                      Từ chối
                    </Button>
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <TeachingLevels key={`${review.version}-${review.status}-${review.teachingLevels.join()}`} review={review} onSave={saveLevels} />

      <section aria-labelledby="lich-su-tham-dinh" className="flex flex-col gap-3">
        <h2 id="lich-su-tham-dinh" className="type-h4 text-on-surface">
          Lịch sử thẩm định
        </h2>
        {review.entries.length === 0 ? (
          <EmptyState icon="file-text" title="Chưa có lượt thẩm định nào." />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {review.entries.map((e) => (
              <li key={e.id} className="flex flex-col gap-1 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge tone={DECISION_TONE[e.decision]}>{DECISION_LABEL[e.decision]}</Badge>
                  <span className="type-label text-on-surface">{KINDS.find((k) => k.kind === e.kind)?.label}</span>
                  <span className="type-body-s text-on-surface-variant">
                    Phiên bản {e.version}, {formatDateTime(e.reviewedAt)}
                  </span>
                </div>
                <p className="type-body-s text-on-surface-variant">
                  {e.reviewerName}, {e.reviewerUnit}
                </p>
                {e.reason && <p className="type-body-m text-on-surface">{e.reason}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {pending && (
        <DecisionDialog
          pending={pending}
          unit={unit}
          onClose={() => setPending(null)}
          onSubmit={async (reviewerUnit, reason) => {
            const { data, message } = await adminHeritagesApi.decideReview(heritage.id, { ...pending, reviewerUnit, reason: reason || null });
            setUnit(reviewerUnit);
            setPending(null);
            adopt(data, message, 'Ghi kết quả thẩm định');
          }}
        />
      )}
    </div>
  );
}
