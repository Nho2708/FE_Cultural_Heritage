import { SelectField } from '@dsvhvn/dung-chung/ui';
import { useMemo } from 'react';
import { activeGrades, findGradeSubject, gradeSubjectOptions, useGradeCatalog, useMyClasses, type GradeSubjectInfo } from './gradeSubjects';

// Ô chọn "Môn học của khối": các môn của khối có lớp thầy cô đang dạy (năm học đang mở) đứng đầu, rồi tới các khối khác; chỉ môn đang dùng
// của khối 6-12. Bài đang thuộc một môn đã ngừng thì vẫn giữ lựa chọn đó (ghi "đang ngừng").

interface GradeSubjectSelectProps {
  value: number | null;
  onChange: (id: number | null, info: GradeSubjectInfo | null) => void;
  label?: string;
  hint?: string;
  error?: string | null;
  /** Dòng đầu của ô chọn (ví dụ "Chọn môn học của khối" hoặc "Tất cả môn học"). */
  placeholder?: string;
  keep?: { id: number; grade: number; subjectName: string | null } | null;
  disabled?: boolean;
  name?: string;
  containerClassName?: string;
  /** false khi người dùng không phải giáo viên (quản trị trường): không đọc lớp của giáo viên, không nhóm theo khối đang dạy. */
  withMyClasses?: boolean;
}

/** Ô chọn "Môn học của khối". */
export function GradeSubjectSelect({
  value,
  onChange,
  label = 'Môn học của khối',
  hint,
  error,
  placeholder = 'Chọn môn học của khối',
  keep,
  disabled,
  name = 'gradeSubjectId',
  containerClassName,
  withMyClasses = true,
}: GradeSubjectSelectProps) {
  const catalog = useGradeCatalog();
  const classes = useMyClasses(withMyClasses);
  const myGrades = useMemo(() => activeGrades(classes.data?.items), [classes.data]);
  const options = useMemo(() => gradeSubjectOptions(catalog.data, myGrades, keep), [catalog.data, myGrades, keep]);

  return (
    <SelectField
      label={label}
      name={name}
      value={value ? String(value) : ''}
      disabled={disabled || catalog.isPending}
      error={error ?? (catalog.isError ? 'Chưa tải được danh mục môn học. Hãy tải lại trang.' : undefined)}
      hint={hint}
      containerClassName={containerClassName}
      options={[{ value: '', label: catalog.isPending ? 'Đang tải danh mục…' : placeholder }, ...options]}
      onChange={(e) => {
        const id = e.target.value ? Number(e.target.value) : null;
        const info = findGradeSubject(catalog.data, id) ?? (keep && id === keep.id ? { id, grade: keep.grade, schoolLevel: keep.grade >= 10 ? 3 : 2, subjectName: keep.subjectName ?? '' } : null);
        onChange(id, info);
      }}
    />
  );
}
