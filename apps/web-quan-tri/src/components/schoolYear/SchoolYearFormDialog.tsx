import { focusFirstInvalid, splitApiError } from '@dsvhvn/dung-chung';
import type { SchoolYear } from '@dsvhvn/dung-chung/api';
import { Button, InlineMessage, Modal, TextField } from '@dsvhvn/dung-chung/ui';
import { useRef, useState, type FormEvent } from 'react';
import { orgSchoolYearsApi } from '../../lib/api/schoolYearEndpoints';
import {
  SCHOOL_YEAR_FIELDS,
  dateHint,
  schoolYearBody,
  schoolYearValuesOf,
  validateSchoolYearForm,
  type SchoolYearField,
  type SchoolYearValues,
} from './schoolYearForm';

// Biểu mẫu năm học (hộp thoại của màn hình Năm học): thêm năm học hoặc sửa ngày, tên của năm học đã có. Năm học đã có lớp thì chỉ sửa
// được ngày (ô tên khóa; nếu vẫn gửi tên mới thì máy chủ chặn 422 và câu đó hiện trong hộp thoại). Tên trùng trong trường báo dưới ô tên.

interface SchoolYearFormDialogProps {
  /** Năm học đang sửa; không có thì là thêm mới. */
  year?: SchoolYear;
  /** Tên gợi ý khi thêm mới. */
  suggestedName?: string;
  onSaved: (year: SchoolYear, message: string | null) => void;
  onClose: () => void;
}

export function SchoolYearFormDialog({ year, suggestedName = '', onSaved, onClose }: SchoolYearFormDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<SchoolYearValues>(() =>
    year ? schoolYearValuesOf(year) : { name: suggestedName, startDate: '', endDate: '' },
  );
  const [errors, setErrors] = useState<Partial<Record<SchoolYearField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const nameLocked = Boolean(year && year.classCount > 0);

  const set = (field: SchoolYearField) => (event: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: event.target.value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const found = validateSchoolYearForm(values, year);
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstInvalid(formRef.current);

    setSaving(true);
    try {
      const body = schoolYearBody(values);
      const { data, message } = year ? await orgSchoolYearsApi.update(year.id, body) : await orgSchoolYearsApi.create(body);
      onSaved(data, message);
    } catch (err) {
      const failure = splitApiError<SchoolYearField>(err, SCHOOL_YEAR_FIELDS);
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
      title={year ? 'Sửa năm học' : 'Thêm năm học'}
      description="Năm học gồm hai năm liên tiếp. Ngày bắt đầu nằm trong năm đầu, ngày kết thúc nằm trong năm sau."
      size="panel"
      busy={saving}
      onClose={onClose}
    >
      <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-5">
        {formError && <InlineMessage tone="danger">{formError}</InlineMessage>}
        <TextField
          label="Năm học"
          name="name"
          value={values.name}
          inputMode="numeric"
          autoComplete="off"
          readOnly={nameLocked}
          hint={nameLocked ? `Năm học đã có ${year?.classCount} lớp nên chỉ sửa được ngày.` : 'Dạng 2026-2027.'}
          error={errors.name}
          onChange={set('name')}
        />
        <div className="grid gap-4 dsvsm:grid-cols-2">
          <TextField
            label="Ngày bắt đầu (không bắt buộc)"
            name="startDate"
            value={values.startDate}
            placeholder="ngày/tháng/năm"
            autoComplete="off"
            hint={dateHint(values, 'startDate', year)}
            error={errors.startDate}
            onChange={set('startDate')}
          />
          <TextField
            label="Ngày kết thúc (không bắt buộc)"
            name="endDate"
            value={values.endDate}
            placeholder="ngày/tháng/năm"
            autoComplete="off"
            hint={dateHint(values, 'endDate', year)}
            error={errors.endDate}
            onChange={set('endDate')}
          />
        </div>
        <div className="mt-2 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button type="submit" loading={saving}>
            {year ? 'Lưu năm học' : 'Thêm năm học'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
