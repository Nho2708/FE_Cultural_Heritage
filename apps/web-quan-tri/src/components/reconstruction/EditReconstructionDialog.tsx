import { useRef, useState, type FormEvent } from 'react';
import { focusFirstInvalid, MESSAGES, splitApiError } from '@dsvhvn/dung-chung';
import type { ReconstructionDetail } from '@dsvhvn/dung-chung/api';
import { Button, InlineMessage, Modal, TextAreaField, TextField } from '@dsvhvn/dung-chung/ui';
import { adminReconstructionsApi } from '../../lib/api/reconstructionEndpoints';

// Sửa thông tin hồ sơ: tên, thời điểm dựng, ghi chú (cách dựng không đổi được).

type Field = 'title' | 'targetPeriod' | 'note';
const FIELDS: readonly Field[] = ['title', 'targetPeriod', 'note'];

interface EditReconstructionDialogProps {
  detail: ReconstructionDetail;
  onSaved: (detail: ReconstructionDetail, message: string | null) => void;
  onClose: () => void;
}

export function EditReconstructionDialog({ detail, onSaved, onClose }: EditReconstructionDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState({ title: detail.title, targetPeriod: detail.targetPeriod, note: detail.note ?? '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (field: Field, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFailure(null);
    const found: Partial<Record<Field, string>> = {};
    if (!values.title.trim()) found.title = MESSAGES.required('tên hồ sơ');
    if (!values.targetPeriod.trim()) found.targetPeriod = MESSAGES.required('thời điểm dựng');
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstInvalid(formRef.current);
    setSaving(true);
    try {
      const { data, message } = await adminReconstructionsApi.update(detail.id, {
        title: values.title.trim(),
        targetPeriod: values.targetPeriod.trim(),
        note: values.note.trim() || null,
      });
      onSaved(data, message);
    } catch (error) {
      const split = splitApiError(error, FIELDS);
      setErrors(split.fields);
      setFailure(split.form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title="Sửa thông tin hồ sơ" size="panel" busy={saving} onClose={onClose}>
      <form ref={formRef} noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        <TextField label="Tên hồ sơ *" maxLength={255} value={values.title} error={errors.title} onChange={(e) => set('title', e.target.value)} />
        <TextField
          label="Thời điểm dựng *"
          maxLength={255}
          value={values.targetPeriod}
          error={errors.targetPeriod}
          onChange={(e) => set('targetPeriod', e.target.value)}
        />
        <TextAreaField label="Ghi chú" rows={3} maxLength={2000} value={values.note} error={errors.note} onChange={(e) => set('note', e.target.value)} />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={saving}>
            Lưu
          </Button>
        </div>
      </form>
    </Modal>
  );
}
