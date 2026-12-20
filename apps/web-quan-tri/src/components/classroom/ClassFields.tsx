import type { SchoolLevel } from '@dsvhvn/dung-chung/api';
import { Badge, SelectField, TextField } from '@dsvhvn/dung-chung/ui';
import { GRADE_OPTIONS, type ClassField, type ClassValues, type ClassYearOption } from './classForm';

export function LevelBadge({ level }: { level: SchoolLevel }) {
  return <Badge tone="neutral">{`Cấp ${level}`}</Badge>;
}

/**
 * Ba ô của biểu mẫu lớp. Năm học là ô chọn trong `yearOptions` (năm học của trường); `yearsLoading` khi danh sách đang tải.
 * Không có năm học nào để chọn thì ô bị khóa, màn hình cha hiện câu nhắc nhờ quản trị trường mở năm học.
 */
export function ClassFields({
  values,
  errors,
  onChange,
  yearOptions,
  yearsLoading = false,
}: {
  values: ClassValues;
  errors: Partial<Record<ClassField, string>>;
  onChange: (field: ClassField, value: string) => void;
  yearOptions: readonly ClassYearOption[];
  yearsLoading?: boolean;
}) {
  const noYear = yearOptions.length === 0;
  const placeholder = yearsLoading ? 'Đang tải năm học…' : 'Chưa có năm học đang mở';
  return (
    <>
      <TextField
        label="Tên lớp"
        name="name"
        autoComplete="off"
        value={values.name}
        onChange={(e) => onChange('name', e.target.value)}
        error={errors.name}
        hint="Ví dụ: 7A1"
      />
      <SelectField
        label="Khối"
        name="grade"
        value={values.grade}
        options={GRADE_OPTIONS}
        onChange={(e) => onChange('grade', e.target.value)}
        error={errors.grade}
      />
      <SelectField
        label="Năm học"
        name="schoolYearId"
        value={noYear ? '' : values.schoolYearId}
        options={noYear ? [{ value: '', label: placeholder }] : yearOptions}
        disabled={noYear}
        onChange={(e) => onChange('schoolYearId', e.target.value)}
        error={errors.schoolYearId}
        hint="Năm học do quản trị trường mở"
      />
    </>
  );
}
