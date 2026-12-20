import { MESSAGES, splitApiError } from '@dsvhvn/dung-chung';
import { errorMessage, type AdminSubject, type GradeCatalogItem, type GradeSubjectItem } from '@dsvhvn/dung-chung/api';
import {
  Badge,
  Blank,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  LoadingState,
  SelectField,
  Table,
  Td,
  Th,
  Tr,
  useToast,
} from '@dsvhvn/dung-chung/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { SubjectFormDialog } from '../../components/curriculum/SubjectFormDialog';
import { TOPIC_GRADES } from '../../components/curriculum/topicForm';
import { AreaPage, PageHeader } from '../../components/layout/PageHeader';
import { adminGradeSubjectsApi, adminSubjectsApi, gradesApi } from '../../lib/api/gradeSubjectEndpoints';
import { queryKeys } from '../../lib/api/queryKeys';

// Khối và môn học — quản trị hệ thống. Phần "Môn học": bảng môn (tên đúng văn bản chương trình, thứ tự, khối đang gắn, số chủ đề,
// trạng thái), thêm, sửa, ngừng dùng, dùng lại môn (không xóa cứng). Phần "Môn học theo khối": mỗi khối 6-12 một thẻ với các môn của khối,
// bỏ môn khỏi khối, gắn lại, gắn thêm môn. Khối 1-5 vẫn có trong danh mục nhưng web quản trị không hiện (hệ thống chỉ phục vụ cấp 2, 3).
// Ngừng môn hoặc bỏ môn khỏi khối: môn và chủ đề chương trình của môn ẩn với giáo viên, liên kết giữ nguyên để dùng lại. Câu lỗi lấy
// từ máy chủ (trùng tên môn, khối đã có môn, môn đang ngừng).

type Confirming = { kind: 'subject'; subject: AdminSubject } | { kind: 'detach'; grade: GradeCatalogItem; item: GradeSubjectItem } | null;

function gradeSubjectBadge(item: GradeSubjectItem) {
  if (!item.isActive) return <Badge tone="neutral">Đã bỏ khỏi khối</Badge>;
  if (!item.subjectIsActive) return <Badge tone="warning">Môn đang ngừng</Badge>;
  return <Badge tone="success">Đang dùng</Badge>;
}

interface GradeCardProps {
  grade: GradeCatalogItem;
  subjects: readonly AdminSubject[];
  busyKey: string | null;
  onDetach: (item: GradeSubjectItem) => void;
  onReattach: (item: GradeSubjectItem) => void;
  onAttach: (subjectId: number) => Promise<string | null>;
}

/** Thẻ của một khối: các môn của khối và ô gắn thêm môn. */
function GradeCard({ grade, subjects, busyKey, onDetach, onReattach, onAttach }: GradeCardProps) {
  const [choice, setChoice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const headingId = `khoi-${grade.id}`;
  // Môn gắn thêm được: môn đang dùng chưa gắn (đang dùng) với khối này.
  const attached = new Set(grade.subjects.filter((s) => s.isActive).map((s) => s.subjectId));
  const candidates = subjects.filter((s) => s.isActive && !attached.has(s.id));
  const attaching = busyKey === `gan-${grade.id}`;

  const attach = async () => {
    if (!choice) return setError(MESSAGES.required('môn học'));
    const failed = await onAttach(Number(choice));
    setError(failed);
    if (!failed) setChoice('');
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 rounded-md border border-border bg-surface p-5">
      <h3 id={headingId} className="flex items-center gap-2 type-h3 text-on-surface">
        {grade.name}
        <Badge tone="neutral">{grade.schoolLevelName}</Badge>
      </h3>
      {grade.subjects.length === 0 ? (
        <p className="type-body-s text-on-surface-variant">Khối này chưa có môn học nào.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {grade.subjects.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="font-medium text-on-surface">{item.subjectName}</span>
                <span className="block type-body-s text-on-surface-variant">{`${item.topicCount} chủ đề đang dùng`}</span>
              </span>
              {gradeSubjectBadge(item)}
              {item.isActive ? (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Bỏ môn ${item.subjectName} khỏi ${grade.name.toLowerCase()}`}
                  disabled={busyKey !== null}
                  onClick={() => onDetach(item)}
                >
                  Bỏ khỏi khối
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Gắn lại môn ${item.subjectName} cho ${grade.name.toLowerCase()}`}
                  disabled={busyKey !== null}
                  onClick={() => onReattach(item)}
                >
                  Gắn lại
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-3 dsvsm:flex-row dsvsm:items-start">
        <SelectField
          label={`Gắn môn cho ${grade.name.toLowerCase()}`}
          value={choice}
          options={[
            { value: '', label: candidates.length ? 'Chọn môn học' : 'Không còn môn nào để gắn' },
            ...candidates.map((s) => ({ value: String(s.id), label: s.name })),
          ]}
          disabled={candidates.length === 0}
          error={error ?? undefined}
          onChange={(e) => {
            setChoice(e.target.value);
            setError(null);
          }}
          containerClassName="flex-1"
        />
        <div className="dsvsm:pt-7">
          <Button variant="secondary" loading={attaching} disabled={candidates.length === 0 || (busyKey !== null && !attaching)} onClick={() => void attach()}>
            <Icon name="plus" size={16} />
            Gắn môn
          </Button>
        </div>
      </div>
    </section>
  );
}

export default function GradeSubjectsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const subjects = useQuery({ queryKey: queryKeys.adminSubjects, queryFn: () => adminSubjectsApi.list().then((r) => r.data.items) });
  const catalog = useQuery({ queryKey: queryKeys.gradeCatalog(true), queryFn: () => gradesApi.catalog(true).then((r) => r.data.items) });
  const [editing, setEditing] = useState<{ subject?: AdminSubject } | null>(null);
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const grades = (catalog.data ?? []).filter((g) => TOPIC_GRADES.includes(g.id));
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminSubjects });
    void queryClient.invalidateQueries({ queryKey: queryKeys.grades });
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminTopics });
    void queryClient.invalidateQueries({ queryKey: queryKeys.teacherTopics });
  };

  /** Chạy một thao tác ghi: báo câu của máy chủ, làm mới danh sách. */
  const run = async (key: string, action: () => Promise<{ message: string | null }>, done: string) => {
    setBusyKey(key);
    try {
      const { message } = await action();
      toast.success(message ?? MESSAGES.success(done));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyKey(null);
      setConfirming(null);
      refresh();
    }
  };

  const setSubjectActive = (subject: AdminSubject, active: boolean) =>
    run(
      `mon-${subject.id}`,
      () => (active ? adminSubjectsApi.activate(subject.id) : adminSubjectsApi.deactivate(subject.id)),
      active ? 'Dùng lại môn học' : 'Ngừng dùng môn học',
    );

  const setLinkActive = (item: GradeSubjectItem, active: boolean) =>
    run(
      `lien-ket-${item.id}`,
      () => (active ? adminGradeSubjectsApi.activate(item.id) : adminGradeSubjectsApi.deactivate(item.id)),
      active ? 'Gắn lại môn học cho khối' : 'Bỏ môn học khỏi khối',
    );

  /** Gắn môn cho khối; trả câu lỗi để hiện dưới ô chọn của khối, null khi thành công. */
  const attach = async (gradeId: number, subjectId: number): Promise<string | null> => {
    setBusyKey(`gan-${gradeId}`);
    try {
      const { message } = await adminGradeSubjectsApi.add({ gradeId, subjectId });
      toast.success(message ?? MESSAGES.success('Gắn môn học cho khối'));
      return null;
    } catch (error) {
      const failure = splitApiError(error, ['gradeId', 'subjectId']);
      return failure.fields.subjectId ?? failure.fields.gradeId ?? failure.form ?? errorMessage(error);
    } finally {
      setBusyKey(null);
      refresh();
    }
  };

  const shownGrades = (subject: AdminSubject) => subject.grades.filter((g) => TOPIC_GRADES.includes(g));

  return (
    <AreaPage>
      <PageHeader
        title="Khối và môn học"
        description="Môn học theo Chương trình giáo dục phổ thông 2018 và môn của từng khối 6-12. Mỗi chủ đề chương trình thuộc một môn học của khối."
        actions={
          <Button onClick={() => setEditing({})}>
            <Icon name="plus" size={16} />
            Thêm môn học
          </Button>
        }
      />

      <section aria-labelledby="mon-hoc" className="flex flex-col gap-4">
        <h2 id="mon-hoc" className="type-h2 text-on-surface">
          Môn học
        </h2>
        {subjects.isPending ? (
          <LoadingState />
        ) : subjects.isError ? (
          <ErrorState error={subjects.error} onRetry={() => void subjects.refetch()} />
        ) : subjects.data.length === 0 ? (
          <EmptyState icon="list" title="Chưa có môn học nào.">
            Bấm "Thêm môn học" để tạo môn đầu tiên.
          </EmptyState>
        ) : (
          <Table caption="Môn học" busy={subjects.isFetching}>
            <thead>
              <tr>
                <Th>Tên môn</Th>
                <Th>Thứ tự</Th>
                <Th>Khối đang gắn</Th>
                <Th className="whitespace-normal!">Số chủ đề</Th>
                <Th>Trạng thái</Th>
                <Th className="text-right">Hành động</Th>
              </tr>
            </thead>
            <tbody>
              {subjects.data.map((subject) => (
                <Tr key={subject.id}>
                  <Td className="font-medium text-on-surface">{subject.name}</Td>
                  <Td className="type-mono-label tabular-nums">{subject.sortOrder}</Td>
                  <Td>{shownGrades(subject).length ? shownGrades(subject).map((g) => `Khối ${g}`).join(', ') : <Blank />}</Td>
                  <Td className="type-mono-label tabular-nums">{subject.topicCount}</Td>
                  <Td>
                    <Badge tone={subject.isActive ? 'success' : 'warning'}>{subject.isActive ? 'Đang dùng' : 'Đã ngừng dùng'}</Badge>
                  </Td>
                  <Td>
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" aria-label={`Sửa môn ${subject.name}`} onClick={() => setEditing({ subject })}>
                        <Icon name="pencil" size={18} />
                      </Button>
                      {subject.isActive ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Ngừng dùng môn ${subject.name}`}
                          disabled={busyKey !== null}
                          onClick={() => setConfirming({ kind: 'subject', subject })}
                        >
                          <Icon name="eye-off" size={18} />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Dùng lại môn ${subject.name}`}
                          disabled={busyKey !== null}
                          onClick={() => void setSubjectActive(subject, true)}
                        >
                          <Icon name="refresh" size={18} />
                        </Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>

      <section aria-labelledby="mon-theo-khoi" className="flex flex-col gap-4">
        <div>
          <h2 id="mon-theo-khoi" className="type-h2 text-on-surface">
            Môn học theo khối
          </h2>
          <p className="mt-1 type-body-s text-on-surface-variant">
            Giáo viên chỉ thấy môn đang dùng đã gắn với khối. Bỏ môn khỏi khối thì các chủ đề của môn ở khối đó ẩn với giáo viên; gắn lại được bất
            cứ lúc nào.
          </p>
        </div>
        {catalog.isPending ? (
          <LoadingState />
        ) : catalog.isError ? (
          <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
        ) : (
          <div className="grid gap-4 dsvlg:grid-cols-2">
            {grades.map((grade) => (
              <GradeCard
                key={grade.id}
                grade={grade}
                subjects={subjects.data ?? []}
                busyKey={busyKey}
                onDetach={(item) => setConfirming({ kind: 'detach', grade, item })}
                onReattach={(item) => void setLinkActive(item, true)}
                onAttach={(subjectId) => attach(grade.id, subjectId)}
              />
            ))}
          </div>
        )}
      </section>

      {editing && (
        <SubjectFormDialog
          key={editing.subject?.id ?? 'moi'}
          subject={editing.subject}
          onClose={() => setEditing(null)}
          onSaved={(_saved, message) => {
            setEditing(null);
            toast.success(message ?? MESSAGES.success(editing.subject ? 'Lưu môn học' : 'Thêm môn học'));
            refresh();
          }}
        />
      )}

      <ConfirmDialog
        open={confirming?.kind === 'subject'}
        title="Ngừng dùng môn học?"
        confirmLabel="Ngừng dùng"
        tone="danger"
        confirming={busyKey !== null}
        onConfirm={() => confirming?.kind === 'subject' && void setSubjectActive(confirming.subject, false)}
        onClose={() => setConfirming(null)}
      >
        {confirming?.kind === 'subject' && MESSAGES.confirm('ngừng dùng môn', confirming.subject.name)} Môn và các chủ đề chương trình của môn sẽ ẩn
        với giáo viên; môn vẫn gắn với các khối và dùng lại được bất cứ lúc nào.
      </ConfirmDialog>

      <ConfirmDialog
        open={confirming?.kind === 'detach'}
        title="Bỏ môn khỏi khối?"
        confirmLabel="Bỏ khỏi khối"
        tone="danger"
        confirming={busyKey !== null}
        onConfirm={() => confirming?.kind === 'detach' && void setLinkActive(confirming.item, false)}
        onClose={() => setConfirming(null)}
      >
        {confirming?.kind === 'detach' && (
          <>
            {MESSAGES.confirm(`bỏ khỏi ${confirming.grade.name.toLowerCase()} môn`, confirming.item.subjectName)}{' '}
            {`${confirming.item.topicCount} chủ đề chương trình của môn ở khối này sẽ ẩn với giáo viên; gắn lại được bất cứ lúc nào.`}
          </>
        )}
      </ConfirmDialog>
    </AreaPage>
  );
}
