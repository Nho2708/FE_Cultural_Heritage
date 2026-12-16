import { MESSAGES } from '@dsvhvn/dung-chung';
import { errorMessage, ApiError, type ClassSubjectAssignment, type SchoolClassRow } from '@dsvhvn/dung-chung/api';
import { Button, InlineMessage, Modal, SelectField } from '@dsvhvn/dung-chung/ui';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { orgApi } from '../../lib/api/endpoints';
import { queryKeys } from '../../lib/api/queryKeys';
import { teachingAssignmentsApi } from '../../lib/api/schoolClassEndpoints';
import { ACTIVE_TEACHERS_QUERY } from './schoolClassQueries';

// Phân công giáo viên dạy môn (hộp thoại của Lớp và phân công giảng dạy): chọn một giáo viên đang hoạt động của trường dạy một môn của khối
// cho một lớp; môn đã có giáo viên thì đổi giáo viên. Câu từ chối của máy chủ (môn đã có giáo viên, năm học đã đóng, giáo viên bị khóa)
// hiện ngay trong hộp thoại.

interface AssignTeacherDialogProps {
  classRow: SchoolClassRow;
  subject: ClassSubjectAssignment;
  onSaved: (message: string) => void;
  onClose: () => void;
}

export function AssignTeacherDialog({ classRow, subject, onSaved, onClose }: AssignTeacherDialogProps) {
  const teachers = useQuery({
    queryKey: queryKeys.teachers(ACTIVE_TEACHERS_QUERY),
    queryFn: () => orgApi.listTeachers(ACTIVE_TEACHERS_QUERY).then((r) => r.data.items),
  });
  const [teacherId, setTeacherId] = useState(subject.teacherId ? String(subject.teacherId) : '');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const changing = subject.assignmentId !== null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFailure(null);
    if (teacherId === '') {
      setFieldError(MESSAGES.required('giáo viên'));
      return;
    }
    setFieldError(null);
    setSaving(true);
    try {
      const { message } = changing
        ? await teachingAssignmentsApi.update(subject.assignmentId!, Number(teacherId))
        : await teachingAssignmentsApi.create({ classId: classRow.id, gradeSubjectId: subject.gradeSubjectId, teacherId: Number(teacherId) });
      onSaved(message ?? MESSAGES.success(changing ? 'Đổi giáo viên dạy môn' : 'Phân công giáo viên'));
    } catch (err) {
      const field = err instanceof ApiError ? err.fieldErrors.teacherId : undefined;
      if (field) setFieldError(field);
      else setFailure(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const options = [
    { value: '', label: teachers.isPending ? 'Đang tải giáo viên…' : 'Chọn giáo viên' },
    ...(teachers.data ?? []).map((t) => ({ value: String(t.id), label: t.fullName ?? t.username ?? `Giáo viên ${t.id}` })),
  ];
  // Giáo viên đang dạy môn đã bị khóa thì không còn trong danh sách đang hoạt động: vẫn hiện tên để người dùng biết đang đổi từ ai.
  if (subject.teacherId && !(teachers.data ?? []).some((t) => t.id === subject.teacherId) && teachers.data) {
    options.push({ value: String(subject.teacherId), label: `${subject.teacherName ?? 'Giáo viên'} (không còn hoạt động)` });
  }

  return (
    <Modal
      open
      title={changing ? 'Đổi giáo viên dạy môn' : 'Phân công giáo viên dạy môn'}
      description={`Môn ${subject.subjectName} · lớp ${classRow.name ?? ''} (khối ${classRow.grade}, năm học ${classRow.schoolYearName ?? ''}).`}
      size="panel"
      busy={saving}
      onClose={onClose}
    >
      <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {failure && <InlineMessage tone="danger">{failure}</InlineMessage>}
        {teachers.isError && <InlineMessage tone="danger">{errorMessage(teachers.error)}</InlineMessage>}
        <SelectField
          label="Giáo viên dạy *"
          name="teacherId"
          value={teacherId}
          options={options}
          error={fieldError}
          disabled={saving}
          onChange={(e) => {
            setTeacherId(e.target.value);
            setFieldError(null);
          }}
          hint="Giáo viên đang hoạt động của trường. Giáo viên được phân công thấy lớp, giao bài của môn này và xem kết quả của lớp."
        />
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button type="submit" loading={saving}>
            {changing ? 'Đổi giáo viên' : 'Phân công'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
