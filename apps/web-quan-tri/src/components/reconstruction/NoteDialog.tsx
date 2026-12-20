import { useState, type FormEvent } from 'react';
import { errorMessage, ApiError } from '@dsvhvn/dung-chung/api';
import { Button, InlineMessage, Modal, TextAreaField } from '@dsvhvn/dung-chung/ui';

// Hộp thoại có một ô ghi chú cho các bước chuyển giai đoạn: trả lại giai đoạn dựng (bắt buộc lý do), hủy hồ sơ (tùy chọn lý do).
// Lỗi của máy chủ (theo trường `note` hoặc từ chối chuyển giai đoạn) hiện ngay trong hộp.

interface NoteDialogProps {
  title: string;
  description?: string;
  label: string;
  confirmLabel: string;
  required: boolean;
  requiredMessage?: string;
  tone?: 'primary' | 'danger';
  onSubmit: (note: string) => Promise<void>;
  onClose: () => void;
}

export function NoteDialog({ title, description, label, confirmLabel, required, requiredMessage, tone = 'primary', onSubmit, onClose }: NoteDialogProps) {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFailure(null);
    if (required && !note.trim()) {
      setError(requiredMessage ?? 'Vui lòng nhập ghi chú.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit(note.trim());
    } catch (err) {
      const field = err instanceof ApiError ? err.fieldErrors.note : undefined;
      if (field) setError(field);
      else setFailure(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title={title} description={description} size="panel" busy={saving} onClose={onClose}>
      <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        <TextAreaField
          label={required ? `${label} *` : label}
          name="note"
          rows={3}
          maxLength={2000}
          value={note}
          error={error}
          onChange={(e) => {
            setNote(e.target.value);
            setError(null);
          }}
        />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" variant={tone === 'danger' ? 'danger' : 'primary'} disabled={saving}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
