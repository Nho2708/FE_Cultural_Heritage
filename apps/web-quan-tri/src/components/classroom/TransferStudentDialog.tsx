import { MESSAGES, targetClassLabel, type EnrollmentClass } from '@dsvhvn/dung-chung';
import { errorMessage, ApiError, type ApiResult, type StudentTransferResult } from '@dsvhvn/dung-chung/api';
import { Button, InlineMessage, Modal, SelectField } from '@dsvhvn/dung-chung/ui';
import { useState, type FormEvent } from 'react';

// Chuyển lớp học sinh (hộp thoại): chọn lớp chuyển đến trong các lớp khác cùng khối, cùng năm học của trường (giáo viên: lớp mình chủ nhiệm;
// quản trị trường: mọi lớp). Ghi danh ở lớp cũ kết thúc, em vào học lớp mới; tài khoản, mã học sinh, mật khẩu và kết quả giữ nguyên.
// Máy chủ từ chối (lớp đích đủ 60 em, năm học đã đóng, em đang làm dở bài kiểm tra) thì câu của máy chủ hiện ngay trong hộp thoại.

export interface TransferStudent {
  id: number;
  fullName: string | null;
  studentCode: string | null;
}

interface TransferStudentDialogProps {
  student: TransferStudent;
  fromClassName: string | null;
  /** Lớp chuyển đến được (đã lọc theo luật chuyển lớp). */
  targets: readonly EnrollmentClass[];
  targetsLoading?: boolean;
  onTransfer: (targetClassId: number) => Promise<ApiResult<StudentTransferResult>>;
  onDone: (message: string) => void;
  onClose: () => void;
}

export function TransferStudentDialog({ student, fromClassName, targets, targetsLoading = false, onTransfer, onDone, onClose }: TransferStudentDialogProps) {
  const [target, setTarget] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const name = student.fullName ?? student.studentCode ?? '';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFailure(null);
    if (target === '') {
      setFieldError(MESSAGES.required('lớp chuyển đến'));
      return;
    }
    setFieldError(null);
    setSaving(true);
    try {
      const result = await onTransfer(Number(target));
      onDone(result.data.message || result.message || MESSAGES.success('Chuyển lớp'));
    } catch (err) {
      const field = err instanceof ApiError ? err.fieldErrors.targetClassId : undefined;
      if (field) setFieldError(field);
      else setFailure(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const options = [{ value: '', label: targetsLoading ? 'Đang tải lớp…' : 'Chọn lớp' }, ...targets.map((c) => ({ value: String(c.id), label: targetClassLabel(c) }))];

  return (
    <Modal
      open
      title="Chuyển lớp học sinh"
      description={`${name}${student.studentCode && student.fullName ? ` (${student.studentCode})` : ''} đang học lớp ${fromClassName ?? ''}.`}
      size="panel"
      busy={saving}
      onClose={onClose}
    >
      <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        {!targetsLoading && targets.length === 0 ? (
          <InlineMessage tone="info">Không có lớp nào khác cùng khối trong năm học này để chuyển em đến.</InlineMessage>
        ) : (
          <SelectField
            label="Lớp chuyển đến *"
            name="targetClassId"
            value={target}
            options={options}
            error={fieldError}
            disabled={saving}
            onChange={(e) => {
              setTarget(e.target.value);
              setFieldError(null);
            }}
            hint="Chỉ chuyển sang lớp cùng khối, cùng trường và cùng năm học. Mỗi lớp tối đa 60 học sinh đang hoạt động."
          />
        )}
        <p className="type-body-s text-on-surface-variant">
          Tài khoản, mã học sinh, mật khẩu và kết quả học tập của em giữ nguyên; em học và làm bài theo lớp mới. Em đang làm dở bài kiểm tra
          thì chưa chuyển được.
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button type="submit" loading={saving} disabled={!targetsLoading && targets.length === 0}>
            Chuyển lớp
          </Button>
        </div>
      </form>
    </Modal>
  );
}
