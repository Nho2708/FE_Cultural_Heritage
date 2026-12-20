import { useRef, useState, type FormEvent } from 'react';
import { focusFirstInvalid, MESSAGES, splitApiError, STEP_STATUS_LABEL } from '@dsvhvn/dung-chung';
import type { ReconstructionDetail, ReconstructionStep, StepStatus } from '@dsvhvn/dung-chung/api';
import { Button, InlineMessage, Modal, SelectField, TextAreaField, TextField } from '@dsvhvn/dung-chung/ui';
import { adminReconstructionsApi } from '../../lib/api/reconstructionEndpoints';

// Thêm hoặc sửa một bước dựng: tên, ghi chú (ghi "phỏng dựng" cho phần không có tư liệu), ảnh kết quả (đường dẫn http/https hoặc ảnh trong kho tệp),
// trạng thái (chỉ đổi được khi hồ sơ đang ở giai đoạn dựng).

type Field = 'name' | 'note' | 'resultImageUrl' | 'status';
const FIELDS: readonly Field[] = ['name', 'note', 'resultImageUrl', 'status'];

interface StepDialogProps {
  reconstructionId: number;
  step: ReconstructionStep | null;
  canChangeStatus: boolean;
  onSaved: (detail: ReconstructionDetail, message: string | null) => void;
  onClose: () => void;
}

export function StepDialog({ reconstructionId, step, canChangeStatus, onSaved, onClose }: StepDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(step?.name ?? '');
  const [note, setNote] = useState(step?.note ?? '');
  const [image, setImage] = useState(step?.resultImageUrl ?? '');
  const [status, setStatus] = useState<StepStatus>(step?.status ?? 'TODO');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFailure(null);
    const found: Partial<Record<Field, string>> = {};
    if (!name.trim()) found.name = MESSAGES.required('tên bước');
    const url = image.trim();
    if (url && !/^(https?:\/\/\S+|\/files\/images\/\S+)$/i.test(url)) {
      found.resultImageUrl = MESSAGES.invalid('Ảnh kết quả', 'phải là đường dẫn http://, https:// hoặc ảnh trong kho tệp');
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstInvalid(formRef.current);
    setSaving(true);
    try {
      const result = step
        ? await adminReconstructionsApi.updateStep(reconstructionId, step.id, {
            name: name.trim(),
            status: canChangeStatus ? status : null,
            note: note.trim() || null,
            resultImageUrl: url || null,
          })
        : await adminReconstructionsApi.addStep(reconstructionId, { name: name.trim(), note: note.trim() || null });
      onSaved(result.data, result.message);
    } catch (error) {
      const split = splitApiError(error, FIELDS);
      setErrors(split.fields);
      setFailure(split.form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title={step ? `Sửa bước ${step.name}` : 'Thêm bước dựng'} size="panel" busy={saving} onClose={onClose}>
      <form ref={formRef} noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        <TextField label="Tên bước *" name="name" maxLength={255} value={name} error={errors.name} onChange={(e) => setName(e.target.value)} />
        {step && canChangeStatus && (
          <SelectField
            label="Trạng thái"
            name="status"
            value={status}
            error={errors.status}
            options={(Object.keys(STEP_STATUS_LABEL) as StepStatus[]).map((s) => ({ value: s, label: STEP_STATUS_LABEL[s] }))}
            onChange={(e) => setStatus(e.target.value as StepStatus)}
          />
        )}
        <TextAreaField
          label="Ghi chú"
          name="note"
          rows={3}
          maxLength={2000}
          hint="Phần không có tư liệu thì ghi rõ là phỏng dựng."
          value={note}
          error={errors.note}
          onChange={(e) => setNote(e.target.value)}
        />
        {step && (
          <TextField
            label="Ảnh kết quả"
            name="resultImageUrl"
            maxLength={500}
            placeholder="https:// hoặc /files/images/…"
            value={image}
            error={errors.resultImageUrl}
            onChange={(e) => setImage(e.target.value)}
          />
        )}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={saving}>
            {step ? 'Lưu bước' : 'Thêm bước'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
