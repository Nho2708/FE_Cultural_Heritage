import { MESSAGES, targetClassLabel, type EnrollmentClass } from '@dsvhvn/dung-chung';
import { errorMessage, ApiError, type ApiResult, type ClassPromotionResult, type PromoteClassBody } from '@dsvhvn/dung-chung/api';
import { Button, InlineMessage, LoadingState, Modal, SelectField } from '@dsvhvn/dung-chung/ui';
import { useState, type FormEvent } from 'react';
import type { TransferStudent } from './TransferStudentDialog';

// Lên lớp (hộp thoại): chuyển cả lớp, hoặc một số em, sang một lớp của năm học sau (cùng khối nếu học lại, hoặc khối kế tiếp) mà không
// tạo lại tài khoản. Ghi danh ở lớp cũ thành "đã lên lớp": lớp cũ vẫn xem được kết quả của các em. Máy chủ từ chối (lớp đích không đủ chỗ,
// năm học đã đóng, em đang làm dở bài kiểm tra) thì câu của máy chủ hiện ngay trong hộp thoại.

interface PromoteClassDialogProps {
  fromClassName: string | null;
  /** Các em đang học lớp (chọn khi chỉ cho một số em lên lớp). */
  students: readonly TransferStudent[] | undefined;
  studentsLoading?: boolean;
  /** Lớp lên lớp được (đã lọc theo luật lên lớp). */
  targets: readonly EnrollmentClass[];
  targetsLoading?: boolean;
  /** Tên năm học theo mã, để nêu trong ô chọn lớp. */
  yearNames?: ReadonlyMap<number, string>;
  onPromote: (body: PromoteClassBody) => Promise<ApiResult<ClassPromotionResult>>;
  onDone: (message: string) => void;
  onClose: () => void;
}

type Scope = 'ca-lop' | 'chon-em';

export function PromoteClassDialog({
  fromClassName,
  students,
  studentsLoading = false,
  targets,
  targetsLoading = false,
  yearNames,
  onPromote,
  onDone,
  onClose,
}: PromoteClassDialogProps) {
  const [target, setTarget] = useState('');
  const [scope, setScope] = useState<Scope>('ca-lop');
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());
  const [targetError, setTargetError] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const list = students ?? [];

  const toggle = (id: number, on: boolean) =>
    setPicked((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFailure(null);
    const noTarget = target === '' ? MESSAGES.required('lớp lên lớp') : null;
    const noStudent = scope === 'chon-em' && picked.size === 0 ? 'Hãy chọn ít nhất một em để lên lớp.' : null;
    setTargetError(noTarget);
    setPickError(noStudent);
    if (noTarget || noStudent) return;
    setSaving(true);
    try {
      const body: PromoteClassBody = scope === 'ca-lop' ? { targetClassId: Number(target) } : { targetClassId: Number(target), studentIds: [...picked] };
      const result = await onPromote(body);
      onDone(result.data.message || result.message || MESSAGES.success('Lên lớp'));
    } catch (err) {
      const fields = err instanceof ApiError ? err.fieldErrors : {};
      if (fields.targetClassId) setTargetError(fields.targetClassId);
      else if (fields.studentIds) setPickError(fields.studentIds);
      else setFailure(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const options = [
    { value: '', label: targetsLoading ? 'Đang tải lớp…' : 'Chọn lớp' },
    ...targets.map((c) => ({ value: String(c.id), label: targetClassLabel(c, yearNames?.get(c.schoolYearId)) })),
  ];
  const noTargets = !targetsLoading && targets.length === 0;

  return (
    <Modal
      open
      title="Lên lớp"
      description={`Chuyển học sinh lớp ${fromClassName ?? ''} sang lớp của năm học sau, giữ nguyên tài khoản.`}
      size="panel"
      busy={saving}
      onClose={onClose}
    >
      <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        {noTargets ? (
          <InlineMessage tone="info">
            Chưa có lớp nào của năm học sau (cùng khối hoặc khối kế tiếp) để lên lớp. Hãy mở năm học mới và tạo lớp trước.
          </InlineMessage>
        ) : (
          <SelectField
            label="Lớp của năm học sau *"
            name="targetClassId"
            value={target}
            options={options}
            error={targetError}
            disabled={saving}
            onChange={(e) => {
              setTarget(e.target.value);
              setTargetError(null);
            }}
            hint="Cùng khối (học lại) hoặc khối kế tiếp. Mỗi lớp tối đa 60 học sinh đang hoạt động."
          />
        )}

        <fieldset className="flex flex-col gap-2" disabled={saving}>
          <legend className="type-label text-on-surface">Học sinh lên lớp</legend>
          <label className="flex items-center gap-3 type-body-m">
            <input type="radio" name="pham-vi" className="size-5 accent-primary" checked={scope === 'ca-lop'} onChange={() => setScope('ca-lop')} />
            Cả lớp{students ? ` (${list.length} em đang học)` : ''}
          </label>
          <label className="flex items-center gap-3 type-body-m">
            <input type="radio" name="pham-vi" className="size-5 accent-primary" checked={scope === 'chon-em'} onChange={() => setScope('chon-em')} />
            Chọn từng em (em không chọn ở lại lớp {fromClassName})
          </label>
          {scope === 'chon-em' &&
            (studentsLoading ? (
              <LoadingState rows={3} />
            ) : (
              <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-sm border border-border p-2" aria-label="Chọn học sinh lên lớp">
                {list.map((s) => (
                  <li key={s.id}>
                    <label className="flex items-center gap-3 type-body-m">
                      <input
                        type="checkbox"
                        className="size-5 accent-primary"
                        checked={picked.has(s.id)}
                        onChange={(e) => {
                          toggle(s.id, e.target.checked);
                          setPickError(null);
                        }}
                      />
                      <span>
                        {s.fullName} <span className="type-mono-label text-on-surface-variant">{s.studentCode}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            ))}
          {pickError && (
            <p role="alert" className="type-body-s text-danger">
              {pickError}
            </p>
          )}
        </fieldset>

        <p className="type-body-s text-on-surface-variant">
          Các em giữ nguyên tài khoản, mã học sinh, mật khẩu và kết quả học tập. Lớp {fromClassName} vẫn xem được kết quả của các em với
          trạng thái "Đã lên lớp".
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button type="submit" loading={saving} disabled={noTargets}>
            Lên lớp
          </Button>
        </div>
      </form>
    </Modal>
  );
}
