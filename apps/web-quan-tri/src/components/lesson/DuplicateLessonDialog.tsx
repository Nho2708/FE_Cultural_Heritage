import { splitApiError } from '@dsvhvn/dung-chung';
import type { DuplicateLessonResult } from '@dsvhvn/dung-chung/api';
import { Badge, Button, CheckboxField, Icon, InlineMessage, Modal } from '@dsvhvn/dung-chung/ui';
import { useState, type FormEvent } from 'react';
import { lessonsApi } from '../../lib/api/lessonEndpoints';
import { GradeSubjectSelect } from './GradeSubjectSelect';
import { gradeSubjectLabel, type GradeSubjectInfo } from './gradeSubjects';

// Nhân bản bài học: tạo bài Nháp mới chưa giao lớp nào cho một môn học của khối (chọn sẵn môn của khối của bài gốc; đổi sang khối khác được).
// Chép nội dung, các phần và các di sản đang xuất bản; di sản đã ẩn bị bỏ. Khối đích khác cấp thì vẫn chép, kèm lời nhắc xem lại hoặc nhờ
// AI soạn lại. Chép kèm các bài kiểm tra của bài (mặc định chọn khi bài có bài kiểm tra): mỗi bài kiểm tra thành bản Nháp, bỏ giờ mở và giờ
// đóng, bỏ câu đã ẩn và câu có dạng không dùng được ở cấp của khối đích. Cần gói hiệu lực; không tốn lượt AI. Không cần nhân bản để dạy lớp
// khác cùng khối: bài đã xuất bản giao được cho nhiều lớp.

export interface DuplicateSource {
  id: number;
  title: string | null;
  gradeSubjectId: number;
  grade: number;
  subjectName: string | null;
  schoolLevel: number;
  heritageCount: number;
  /** Số bài kiểm tra của bài nguồn; có thì hiện ô "Chép kèm các bài kiểm tra của bài". */
  quizCount?: number;
  isPublished: boolean;
}

interface DuplicateLessonDialogProps {
  source: DuplicateSource;
  onDone: (result: DuplicateLessonResult) => void;
  onClose: () => void;
}

export function DuplicateLessonDialog({ source, onDone, onClose }: DuplicateLessonDialogProps) {
  const own = source.gradeSubjectId > 0 ? source.gradeSubjectId : null;
  const [target, setTarget] = useState<number | null>(own);
  const [chosen, setChosen] = useState<GradeSubjectInfo | null>(
    own ? { id: own, grade: source.grade, schoolLevel: source.schoolLevel, subjectName: source.subjectName ?? '' } : null,
  );
  const [includeQuizzes, setIncludeQuizzes] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const hasQuizzes = (source.quizCount ?? 0) > 0;
  const differentLevel = chosen !== null && chosen.schoolLevel !== source.schoolLevel;
  const keep = own ? { id: own, grade: source.grade, subjectName: source.subjectName } : null;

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
      const body = { gradeSubjectId: target === own ? null : target, includeQuizzes: hasQuizzes && includeQuizzes };
      onDone((await lessonsApi.duplicate(source.id, body)).data);
    } catch (err) {
      const failure = splitApiError<'gradeSubjectId'>(err, ['gradeSubjectId']);
      setFieldError(failure.fields.gradeSubjectId ?? null);
      setError(failure.form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title="Nhân bản bài học" size="panel" busy={saving} onClose={onClose}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        {error && <InlineMessage tone="danger">{error}</InlineMessage>}
        <div>
          <p className="type-label text-on-surface">Bài nguồn</p>
          <div className="mt-2 flex items-start gap-3 rounded-md bg-surface-container-low px-4 py-3">
            <Icon name="book-open" size={20} className="mt-0.5 shrink-0 text-on-surface-variant" />
            <div className="min-w-0">
              <p className="type-label text-on-surface">
                {source.title} — {gradeSubjectLabel(source.grade, source.subjectName)}
              </p>
              <p className="type-body-s text-on-surface-variant">
                Cấp {source.schoolLevel} · {source.isPublished ? 'Đã xuất bản' : 'Chưa xuất bản'} · {source.heritageCount} di sản
                {hasQuizzes ? ` · ${source.quizCount} bài kiểm tra` : ''}
              </p>
            </div>
          </div>
        </div>

        <GradeSubjectSelect
          label="Môn học của khối của bài mới"
          value={target}
          keep={keep}
          error={fieldError}
          hint="Chọn sẵn môn của khối của bài gốc. Muốn dạy lớp khác cùng khối thì không cần nhân bản: hãy giao bài cho lớp đó."
          onChange={(id, info) => {
            setTarget(id);
            setChosen(info);
          }}
        />

        {chosen && differentLevel && (
          <InlineMessage tone="warning">
            Khối {chosen.grade} thuộc cấp {chosen.schoolLevel}, khác cấp {source.schoolLevel} của bài gốc. Nội dung đang theo khung của cấp bài gốc;
            bạn nên xem lại hoặc nhờ AI soạn lại cho đúng cấp.
            {hasQuizzes && includeQuizzes && ` Câu hỏi có dạng không dùng được ở cấp ${chosen.schoolLevel} sẽ không được chép.`}
          </InlineMessage>
        )}
        {chosen && !differentLevel && (
          <p className="flex items-center gap-2 type-body-s text-on-surface-variant">
            <Badge tone="neutral">{`Cấp ${chosen.schoolLevel}`}</Badge> Cùng cấp với bài gốc.
          </p>
        )}

        {hasQuizzes && (
          <CheckboxField
            label="Chép kèm các bài kiểm tra của bài"
            checked={includeQuizzes}
            onChange={(e) => setIncludeQuizzes(e.target.checked)}
            hint="Các bài kiểm tra được chép thành bài kiểm tra Nháp; giờ mở và giờ đóng để trống."
          />
        )}

        <p className="type-body-s text-on-surface-variant">
          Bài học mới ở trạng thái Nháp, chưa giao lớp nào. Di sản đã ẩn không được chép.{' '}
          {hasQuizzes && includeQuizzes ? 'Câu hỏi đã bị ẩn cũng không được chép. ' : hasQuizzes ? 'Không chép bài kiểm tra. ' : ''}
          Không chép lượt làm bài của học sinh.
        </p>

        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button type="submit" loading={saving}>
            <Icon name="copy" size={16} />
            Nhân bản
          </Button>
        </div>
      </form>
    </Modal>
  );
}
