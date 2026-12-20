import { splitApiError } from '@dsvhvn/dung-chung';
import type { DuplicateLessonResult, LessonLibraryItem } from '@dsvhvn/dung-chung/api';
import { Badge, Button, CheckboxField, Icon, InlineMessage, Modal } from '@dsvhvn/dung-chung/ui';
import { useState, type FormEvent } from 'react';
import { lessonLibraryApi } from '../../lib/api/libraryEndpoints';
import { GradeSubjectSelect } from './GradeSubjectSelect';
import { activeGrades, defaultGradeSubject, findGradeSubject, useGradeCatalog, useMyClasses } from './gradeSubjects';

// Dùng một bài mẫu: chọn môn học của khối cho bài mới (chọn sẵn môn của khối của bài mẫu; khối khác cấp thì kèm lời nhắc cấp) và, nếu bài mẫu
// có bài kiểm tra, chọn chép kèm. Tạo bài Nháp mới chưa giao lớp nào bằng cách nhân bản bài mẫu (bỏ di sản đã ẩn); bài mẫu gốc không đổi.
// Sau khi xuất bản, thầy cô giao bài cho các lớp. Cần gói hiệu lực; không tốn lượt AI.

interface Props {
  item: Pick<LessonLibraryItem, 'id' | 'title' | 'schoolLevel' | 'grade' | 'quizCount'>;
  onDone: (result: DuplicateLessonResult) => void;
  onClose: () => void;
}

export function UseSampleDialog({ item, onDone, onClose }: Props) {
  /** `undefined`: thầy cô chưa chọn, dùng môn chọn sẵn. */
  const [picked, setPicked] = useState<number | null | undefined>(undefined);
  const [includeQuizzes, setIncludeQuizzes] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Chọn sẵn môn của khối của bài mẫu; khối đó không có môn đang dùng thì lấy môn của khối có lớp thầy cô dạy.
  const catalog = useGradeCatalog();
  const classes = useMyClasses();
  const preset = defaultGradeSubject(catalog.data, [item.grade, ...activeGrades(classes.data?.items)]);
  const target = picked === undefined ? preset : picked;
  const chosen = findGradeSubject(catalog.data, target);

  const hasQuizzes = item.quizCount > 0;
  const differentLevel = chosen !== null && chosen.schoolLevel !== item.schoolLevel;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (target === null) {
      setFieldError('Vui lòng chọn môn học của khối.');
      return;
    }
    setFieldError(null);
    setSaving(true);
    try {
      const { data } = await lessonLibraryApi.use(item.id, { gradeSubjectId: target, includeQuizzes: hasQuizzes && includeQuizzes });
      onDone(data);
    } catch (err) {
      const failure = splitApiError<'gradeSubjectId'>(err, ['gradeSubjectId']);
      setFieldError(failure.fields.gradeSubjectId ?? null);
      setError(failure.form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title="Dùng bài mẫu" size="panel" busy={saving} onClose={onClose}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        {error && <InlineMessage tone="danger">{error}</InlineMessage>}
        <div>
          <p className="type-label text-on-surface">Bài mẫu</p>
          <div className="mt-2 flex items-start gap-3 rounded-md bg-surface-container-low px-4 py-3">
            <Icon name="book-open" size={20} className="mt-0.5 shrink-0 text-on-surface-variant" />
            <div className="min-w-0">
              <p className="type-label text-on-surface">{item.title}</p>
              <p className="type-body-s text-on-surface-variant">
                Cấp {item.schoolLevel} · Khối {item.grade}
                {hasQuizzes ? ` · ${item.quizCount} bài kiểm tra` : ''}
              </p>
            </div>
          </div>
        </div>

        <GradeSubjectSelect
          label="Môn học của khối của bài mới"
          value={target}
          error={fieldError}
          hint="Chọn sẵn môn của khối của bài mẫu. Sau khi xuất bản, thầy cô giao bài cho các lớp cùng khối."
          onChange={(id) => setPicked(id)}
        />

        {chosen && differentLevel && (
          <InlineMessage tone="warning">
            Khối {chosen.grade} thuộc cấp {chosen.schoolLevel}, khác cấp {item.schoolLevel} của bài mẫu. Nội dung đang theo khung của cấp bài mẫu; thầy cô nên xem lại hoặc
            nhờ AI soạn lại cho đúng cấp.
            {hasQuizzes && includeQuizzes && ` Câu hỏi có dạng không dùng được ở cấp ${chosen.schoolLevel} sẽ không được chép.`}
          </InlineMessage>
        )}
        {chosen && !differentLevel && (
          <p className="flex items-center gap-2 type-body-s text-on-surface-variant">
            <Badge tone="neutral">{`Cấp ${chosen.schoolLevel}`}</Badge> Cùng cấp với bài mẫu.
          </p>
        )}

        {hasQuizzes && (
          <CheckboxField
            label="Chép kèm bài kiểm tra"
            checked={includeQuizzes}
            onChange={(e) => setIncludeQuizzes(e.target.checked)}
            hint="Các bài kiểm tra được chép thành bài kiểm tra Nháp, giờ mở và giờ đóng để trống; câu đã ẩn hoặc thầy cô chưa được dùng sẽ không được chép."
          />
        )}

        <p className="type-body-s text-on-surface-variant">
          Bài học mới ở trạng thái Nháp, chưa giao lớp nào. Di sản đã ẩn không được chép. Dùng bài mẫu không tốn lượt AI và không thay đổi bài mẫu gốc.
        </p>

        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button type="submit" loading={saving}>
            <Icon name="copy" size={16} />
            Dùng bài mẫu
          </Button>
        </div>
      </form>
    </Modal>
  );
}
