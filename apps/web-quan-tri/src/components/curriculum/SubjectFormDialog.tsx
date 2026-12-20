import { SUBJECT_RULES, collectErrors, focusFirstInvalid, splitApiError, validateSubjectName, validateSubjectSortOrder } from '@dsvhvn/dung-chung';
import type { AdminSubject, SubjectInput } from '@dsvhvn/dung-chung/api';
import { Button, InlineMessage, Modal, TextField } from '@dsvhvn/dung-chung/ui';
import { useRef, useState, type FormEvent } from 'react';
import { adminSubjectsApi } from '../../lib/api/gradeSubjectEndpoints';

// Biểu mẫu môn học (hộp thoại của màn hình Khối và môn học): thêm môn mới hoặc sửa tên, thứ tự của môn đã có. Tên môn viết đúng văn bản
// chương trình; tên trùng (không phân biệt hoa thường và dấu) máy chủ từ chối 409 và câu đó hiện dưới ô tên. Thứ tự bỏ trống: thêm thì
// xếp cuối, sửa thì giữ nguyên.

type SubjectField = 'name' | 'sortOrder';
const SUBJECT_FIELDS: readonly SubjectField[] = ['name', 'sortOrder'];

interface SubjectValues {
  name: string;
  sortOrder: string;
}

function subjectBody(values: SubjectValues): SubjectInput {
  const order = values.sortOrder.trim();
  return { name: values.name.trim(), sortOrder: order === '' ? null : Number(order) };
}

interface SubjectFormDialogProps {
  /** Môn đang sửa; không có thì là thêm mới. */
  subject?: AdminSubject;
  onSaved: (subject: AdminSubject, message: string | null) => void;
  onClose: () => void;
}

export function SubjectFormDialog({ subject, onSaved, onClose }: SubjectFormDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<SubjectValues>(() => ({
    name: subject?.name ?? '',
    sortOrder: subject ? String(subject.sortOrder) : '',
  }));
  const [errors, setErrors] = useState<Partial<Record<SubjectField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (field: SubjectField) => (event: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: event.target.value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const found = collectErrors<SubjectField>({ name: validateSubjectName(values.name), sortOrder: validateSubjectSortOrder(values.sortOrder) });
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstInvalid(formRef.current);

    setSaving(true);
    try {
      const body = subjectBody(values);
      const { data, message } = subject ? await adminSubjectsApi.update(subject.id, body) : await adminSubjectsApi.create(body);
      onSaved(data, message);
    } catch (err) {
      const failure = splitApiError<SubjectField>(err, SUBJECT_FIELDS);
      setErrors(failure.fields);
      setFormError(failure.form);
      focusFirstInvalid(formRef.current);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={subject ? 'Sửa môn học' : 'Thêm môn học'}
      description="Tên môn viết đúng như văn bản Chương trình giáo dục phổ thông 2018. Sau khi thêm, gắn môn cho các khối ở phần Môn học theo khối."
      size="panel"
      busy={saving}
      onClose={onClose}
    >
      <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-5">
        {formError && <InlineMessage tone="danger">{formError}</InlineMessage>}
        <TextField
          label="Tên môn học"
          name="name"
          value={values.name}
          maxLength={SUBJECT_RULES.nameMax}
          autoComplete="off"
          hint="Ví dụ: Lịch sử và Địa lí."
          error={errors.name}
          onChange={set('name')}
        />
        <TextField
          label="Thứ tự (không bắt buộc)"
          name="sortOrder"
          inputMode="numeric"
          value={values.sortOrder}
          autoComplete="off"
          hint={subject ? 'Bỏ trống thì giữ thứ tự cũ.' : 'Bỏ trống thì môn đứng cuối danh sách.'}
          error={errors.sortOrder}
          onChange={set('sortOrder')}
        />
        <div className="mt-2 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button type="submit" loading={saving}>
            {subject ? 'Lưu môn học' : 'Thêm môn học'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
