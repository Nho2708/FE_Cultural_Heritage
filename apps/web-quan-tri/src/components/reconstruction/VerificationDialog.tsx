import { useQuery } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import {
  focusFirstInvalid,
  formatDate,
  splitApiError,
  todayInput,
  validateVerification,
  verifiedAtBody,
  VERIFICATION_RESULT_LABEL,
  type VerificationField,
  type VerificationValues,
} from '@dsvhvn/dung-chung';
import type { HeritageReference, VerificationResult } from '@dsvhvn/dung-chung/api';
import { Button, CheckboxField, ErrorState, InlineMessage, LoadingState, Modal, SelectField, TextAreaField, TextField } from '@dsvhvn/dung-chung/ui';
import { queryKeys } from '../../lib/api/queryKeys';
import { adminVerificationsApi } from '../../lib/api/reconstructionEndpoints';
import { VerificationBadge } from './VerificationBadge';

// Thẩm định sự kiện (hộp thoại, quản trị hệ thống ghi hộ người thẩm định): người thẩm định, kết quả, nguồn đối chiếu chọn trong nguồn tham chiếu của
// chính di sản (ít nhất một khi xác nhận), ghi chú (bắt buộc khi không xác nhận hoặc cần thêm nguồn), ngày thẩm định. Bên dưới là lịch sử thẩm định
// (chỉ đọc, mới nhất trước): mỗi lần ghi là một dòng mới, không sửa, không xóa.

export interface VerificationTarget {
  eventId: number;
  name: string | null;
  timeText?: string | null;
}

interface VerificationDialogProps {
  event: VerificationTarget;
  references: readonly HeritageReference[];
  onSaved: (message: string | null) => void;
  onClose: () => void;
}

const FIELDS: readonly VerificationField[] = ['reviewerName', 'result', 'note', 'verifiedAt', 'referenceIds'];

const RESULT_OPTIONS = [
  { value: '', label: 'Chọn kết quả' },
  ...(Object.keys(VERIFICATION_RESULT_LABEL) as VerificationResult[]).map((r) => ({ value: r, label: VERIFICATION_RESULT_LABEL[r] })),
];

export function VerificationDialog({ event, references, onSaved, onClose }: VerificationDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<VerificationValues>({ reviewerName: '', result: '', note: '', verifiedAt: '', referenceIds: [] });
  const [errors, setErrors] = useState<Partial<Record<VerificationField, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const history = useQuery({
    queryKey: queryKeys.verificationHistory(event.eventId),
    queryFn: () => adminVerificationsApi.history(event.eventId).then((r) => r.data),
  });
  const name = event.name ?? 'sự kiện';

  const set = <K extends keyof VerificationValues>(key: K, value: VerificationValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const toggleReference = (id: number, checked: boolean) =>
    set('referenceIds', checked ? [...values.referenceIds, id] : values.referenceIds.filter((r) => r !== id));

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFailure(null);
    const found = validateVerification(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstInvalid(formRef.current);
    setSaving(true);
    try {
      const { message } = await adminVerificationsApi.create(event.eventId, {
        reviewerName: values.reviewerName.trim(),
        result: values.result as VerificationResult,
        note: values.note.trim() || null,
        verifiedAt: verifiedAtBody(values.verifiedAt),
        referenceIds: values.referenceIds,
      });
      onSaved(message);
    } catch (error) {
      const split = splitApiError(error, FIELDS);
      setErrors(split.fields);
      setFailure(split.form);
      focusFirstInvalid(formRef.current);
    } finally {
      setSaving(false);
    }
  };

  const confirming = values.result === 'CONFIRMED';

  return (
    <Modal open title={`Thẩm định sự kiện ${name}`} description={event.timeText ?? undefined} size="panel" busy={saving} onClose={onClose}>
      <form ref={formRef} noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        <TextField
          label="Người thẩm định *"
          name="reviewerName"
          value={values.reviewerName}
          maxLength={255}
          hint="Chuyên gia đã thẩm định; quản trị hệ thống ghi hộ."
          error={errors.reviewerName}
          onChange={(e) => set('reviewerName', e.target.value)}
        />
        <div className="grid gap-4 dsvsm:grid-cols-2">
          <SelectField
            label="Kết quả *"
            name="result"
            value={values.result}
            options={RESULT_OPTIONS}
            error={errors.result}
            onChange={(e) => set('result', e.target.value as VerificationResult | '')}
          />
          <TextField
            label="Ngày thẩm định"
            name="verifiedAt"
            type="date"
            max={todayInput()}
            value={values.verifiedAt}
            hint="Bỏ trống là hôm nay."
            error={errors.verifiedAt}
            onChange={(e) => set('verifiedAt', e.target.value)}
          />
        </div>
        <fieldset className="flex flex-col gap-1" aria-describedby={errors.referenceIds ? 'nguon-doi-chieu-loi' : undefined}>
          <legend className="type-label text-on-surface-variant">Nguồn đối chiếu{confirming ? ' *' : ''}</legend>
          {references.length === 0 ? (
            <p className="type-body-s text-on-surface-variant">Di sản chưa có nguồn tham chiếu. Thêm nguồn ở tab Nguồn tham chiếu trước khi xác nhận sự kiện.</p>
          ) : (
            references.map((reference) => (
              <CheckboxField
                key={reference.id}
                label={`${reference.title ?? reference.url ?? 'Nguồn'} · ${reference.sourceTypeLabel}`}
                checked={values.referenceIds.includes(reference.id)}
                onChange={(e) => toggleReference(reference.id, e.target.checked)}
              />
            ))
          )}
          {errors.referenceIds && (
            <p id="nguon-doi-chieu-loi" className="type-body-s text-danger" aria-invalid="true" tabIndex={-1}>
              {errors.referenceIds}
            </p>
          )}
        </fieldset>
        <TextAreaField
          label={`Ghi chú${values.result && !confirming ? ' *' : ''}`}
          name="note"
          rows={3}
          maxLength={2000}
          value={values.note}
          hint="Bắt buộc khi không xác nhận hoặc cần thêm nguồn: ghi lý do hoặc nguồn còn thiếu."
          error={errors.note}
          onChange={(e) => set('note', e.target.value)}
        />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Đang lưu…' : 'Ghi kết quả thẩm định'}
          </Button>
        </div>
      </form>

      <section aria-labelledby="lich-su-tham-dinh" className="mt-6 border-t border-border pt-4">
        <h3 id="lich-su-tham-dinh" className="type-h4 text-on-surface">
          Lịch sử thẩm định
        </h3>
        {history.isPending ? (
          <LoadingState rows={2} />
        ) : history.isError ? (
          <ErrorState error={history.error} onRetry={() => void history.refetch()} />
        ) : history.data.length === 0 ? (
          <p className="mt-2 type-body-s text-on-surface-variant">Sự kiện chưa được thẩm định lần nào.</p>
        ) : (
          <ol className="mt-2 flex flex-col gap-3">
            {history.data.map((item) => (
              <li key={item.id} className="rounded-sm border border-border p-3">
                <p className="flex flex-wrap items-center gap-2 type-body-m text-on-surface">
                  <VerificationBadge latest={item} />
                  <span className="font-medium">{item.reviewerName}</span>
                  <span className="type-mono-label text-on-surface-variant">{formatDate(item.verifiedAt)}</span>
                </p>
                {item.note && <p className="mt-1 type-body-s text-on-surface">{item.note}</p>}
                {item.references.length > 0 && (
                  <p className="mt-1 type-body-s text-on-surface-variant">Đối chiếu: {item.references.map((r) => r.title ?? r.url ?? 'Nguồn').join('; ')}</p>
                )}
                {item.recorderName && <p className="mt-1 type-label text-on-surface-muted">Ghi bởi {item.recorderName}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </Modal>
  );
}
