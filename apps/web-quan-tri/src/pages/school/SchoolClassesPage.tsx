import { MESSAGES, formatDateTime, promotionTargets, transferTargets } from '@dsvhvn/dung-chung';
import { errorMessage, type ClassSubjectAssignment, type SchoolClassRow, type SchoolClassStudent } from '@dsvhvn/dung-chung/api';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  InlineMessage,
  LoadingState,
  SelectField,
  Table,
  Td,
  TextLink,
  Th,
  Tr,
  useToast,
} from '@dsvhvn/dung-chung/ui';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { pathOf } from '../../access/screens';
import { LevelBadge } from '../../components/classroom/ClassFields';
import { PromoteClassDialog } from '../../components/classroom/PromoteClassDialog';
import { TransferStudentDialog } from '../../components/classroom/TransferStudentDialog';
import { defaultSchoolYearId } from '../../components/classroom/classForm';
import { AreaPage, PageHeader } from '../../components/layout/PageHeader';
import { AssignTeacherDialog } from '../../components/schoolClass/AssignTeacherDialog';
import { ClassStudentsDialog } from '../../components/schoolClass/ClassStudentsDialog';
import { useOrgClassStudents } from '../../components/schoolClass/schoolClassQueries';
import { queryKeys } from '../../lib/api/queryKeys';
import { orgClassesApi, teachingAssignmentsApi } from '../../lib/api/schoolClassEndpoints';
import { orgSchoolYearsApi } from '../../lib/api/schoolYearEndpoints';
import { useListParams } from '../../lib/listParams';

// Lớp và phân công giảng dạy — quản trị trường. Chọn năm học (?nam-hoc=, mặc định năm học hiện hành đang mở) và khối (?khoi=); mỗi lớp một khối:
// giáo viên chủ nhiệm, sĩ số, rồi bảng các môn của khối với giáo viên được phân công dạy (phân công, đổi giáo viên, bỏ phân công). "Học sinh"
// mở danh sách học sinh của lớp (chuyển một em sang lớp khác cùng năm học); "Lên lớp" chuyển cả lớp sang lớp của năm học sau mà không tạo lại
// tài khoản. Năm học đã đóng chỉ xem. Câu từ chối của máy chủ (em đang làm bài, lớp đích đủ 60 em, môn đã có giáo viên…) hiện trong hộp thoại.

interface AssignTarget {
  classRow: SchoolClassRow;
  subject: ClassSubjectAssignment;
}

interface TransferTarget {
  classRow: SchoolClassRow;
  student: SchoolClassStudent;
}

export default function SchoolClassesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { params, update } = useListParams();
  const years = useQuery({ queryKey: queryKeys.orgSchoolYears, queryFn: () => orgSchoolYearsApi.list().then((r) => r.data.items) });
  const yearParam = params.get('nam-hoc') ?? '';
  const yearId = Number(/^\d+$/.test(yearParam) ? yearParam : defaultSchoolYearId(years.data) || years.data?.[0]?.id || 0) || null;
  const year = years.data?.find((y) => y.id === yearId) ?? null;
  const readOnly = year?.status === 'CLOSED';
  const gradeParam = params.get('khoi') ?? '';

  const list = useQuery({
    queryKey: queryKeys.orgClassList(yearId),
    queryFn: () => orgClassesApi.list(yearId!).then((r) => r.data.items),
    enabled: yearId !== null,
    placeholderData: keepPreviousData,
  });

  const [assigning, setAssigning] = useState<AssignTarget | null>(null);
  const [unassigning, setUnassigning] = useState<AssignTarget | null>(null);
  const [unassignError, setUnassignError] = useState<string | null>(null);
  const [unassignBusy, setUnassignBusy] = useState(false);
  const [viewing, setViewing] = useState<SchoolClassRow | null>(null);
  const [transferring, setTransferring] = useState<TransferTarget | null>(null);
  const [promoting, setPromoting] = useState<SchoolClassRow | null>(null);

  // Lên lớp cần lớp của mọi năm học (lớp đích ở năm học sau); chỉ tải khi mở hộp thoại.
  const allClasses = useQuery({
    queryKey: queryKeys.orgClassList(null),
    queryFn: () => orgClassesApi.list().then((r) => r.data.items),
    enabled: promoting !== null,
  });
  const promotingStudents = useOrgClassStudents(promoting?.id ?? null);

  const yearStarts = useMemo(() => new Map((years.data ?? []).map((y) => [y.id, y.startDate])), [years.data]);
  const yearNames = useMemo(() => new Map((years.data ?? []).map((y) => [y.id, y.name])), [years.data]);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: queryKeys.orgClasses });

  const unassign = async () => {
    if (!unassigning?.subject.assignmentId) return;
    setUnassignBusy(true);
    setUnassignError(null);
    try {
      const { message } = await teachingAssignmentsApi.remove(unassigning.subject.assignmentId);
      toast.success(message ?? MESSAGES.success('Bỏ phân công giáo viên'));
      setUnassigning(null);
      refresh();
    } catch (err) {
      setUnassignError(errorMessage(err));
    } finally {
      setUnassignBusy(false);
    }
  };

  const all = list.data ?? [];
  const grades = [...new Set(all.map((c) => c.grade))].sort((a, b) => a - b);
  const grade = grades.includes(Number(gradeParam)) ? Number(gradeParam) : null;
  const shown = grade === null ? all : all.filter((c) => c.grade === grade);
  const missing = all.reduce((sum, c) => sum + c.subjects.filter((s) => s.gradeSubjectIsActive && s.assignmentId === null).length, 0);

  const yearOptions = (years.data ?? []).map((y) => ({ value: String(y.id), label: y.status === 'CLOSED' ? `${y.name} (đã đóng)` : y.name }));
  const gradeOptions = [{ value: '', label: 'Tất cả khối' }, ...grades.map((g) => ({ value: String(g), label: `Khối ${g}` }))];

  const description =
    list.data && year
      ? `Năm học ${year.name}: ${all.length} lớp${missing > 0 ? `, ${missing} môn chưa phân công giáo viên` : ', mọi môn đã có giáo viên'}.`
      : 'Xem lớp theo năm học, giáo viên chủ nhiệm và phân công giáo viên dạy từng môn của khối.';

  return (
    <AreaPage>
      <PageHeader title="Lớp và phân công giảng dạy" description={description} />

      {years.isPending ? (
        <LoadingState />
      ) : years.isError ? (
        <ErrorState error={years.error} onRetry={() => void years.refetch()} />
      ) : (years.data ?? []).length === 0 ? (
        <EmptyState icon="calendar" title="Trường chưa có năm học nào." action={<TextLink to={pathOf('schoolYears')}>Mở màn hình Năm học</TextLink>}>
          Thêm năm học để giáo viên tạo lớp, rồi phân công giáo viên dạy từng môn ở đây.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-col gap-3 dsvmd:flex-row dsvmd:items-end">
            <SelectField
              label="Năm học"
              name="nam-hoc"
              value={yearId ? String(yearId) : ''}
              options={yearOptions}
              onChange={(e) => update({ 'nam-hoc': e.target.value, khoi: null })}
              containerClassName="dsvmd:w-60"
            />
            <SelectField
              label="Khối"
              name="khoi"
              value={grade === null ? '' : String(grade)}
              options={gradeOptions}
              onChange={(e) => update({ khoi: e.target.value })}
              containerClassName="dsvmd:w-48"
            />
          </div>
          {readOnly && (
            <InlineMessage tone="info">
              Năm học {year?.name} đã đóng: chỉ xem lớp, học sinh và phân công; không đổi phân công, không chuyển lớp trong năm học này.
            </InlineMessage>
          )}

          {list.isPending ? (
            <LoadingState />
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : shown.length === 0 ? (
            <EmptyState icon="users" title={`Năm học ${year?.name ?? ''} chưa có lớp nào.`}>
              Giáo viên tạo lớp trong năm học đang mở và trở thành giáo viên chủ nhiệm của lớp đó.
            </EmptyState>
          ) : (
            <div className="flex flex-col gap-5">
              {shown.map((classRow) => (
                <ClassCard
                  key={classRow.id}
                  classRow={classRow}
                  readOnly={readOnly}
                  onAssign={(subject) => setAssigning({ classRow, subject })}
                  onUnassign={(subject) => {
                    setUnassignError(null);
                    setUnassigning({ classRow, subject });
                  }}
                  onStudents={() => setViewing(classRow)}
                  onPromote={() => setPromoting(classRow)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {assigning && (
        <AssignTeacherDialog
          classRow={assigning.classRow}
          subject={assigning.subject}
          onSaved={(message) => {
            setAssigning(null);
            toast.success(message);
            refresh();
          }}
          onClose={() => setAssigning(null)}
        />
      )}
      <ConfirmDialog
        open={unassigning !== null}
        title="Bỏ phân công giáo viên"
        confirmLabel="Bỏ phân công"
        tone="danger"
        confirming={unassignBusy}
        onConfirm={() => void unassign()}
        onClose={() => setUnassigning(null)}
      >
        {unassigning && (
          <>
            {unassignError && (
              <InlineMessage tone="danger" className="mb-3">
                {unassignError}
              </InlineMessage>
            )}
            <p>
              Bỏ phân công {unassigning.subject.teacherName} dạy môn {unassigning.subject.subjectName} lớp {unassigning.classRow.name}?
            </p>
            <p className="mt-2 type-body-s">Bài đã giao và kết quả của lớp giữ nguyên; giáo viên không còn giao được bài môn này cho lớp.</p>
          </>
        )}
      </ConfirmDialog>

      {viewing && (
        <ClassStudentsDialog
          classRow={all.find((c) => c.id === viewing.id) ?? viewing}
          readOnly={readOnly}
          onTransfer={(student) => setTransferring({ classRow: viewing, student })}
          onPromote={() => setPromoting(viewing)}
          onClose={() => setViewing(null)}
        />
      )}
      {transferring && (
        <TransferStudentDialog
          student={transferring.student}
          fromClassName={transferring.classRow.name}
          targets={transferTargets(all, transferring.classRow)}
          onTransfer={(targetClassId) => orgClassesApi.transfer(transferring.classRow.id, transferring.student.id, targetClassId)}
          onDone={(message) => {
            setTransferring(null);
            toast.success(message);
            refresh();
          }}
          onClose={() => setTransferring(null)}
        />
      )}
      {promoting && (
        <PromoteClassDialog
          fromClassName={promoting.name}
          students={promotingStudents.data?.filter((s) => s.enrollmentStatus === 'ACTIVE')}
          studentsLoading={promotingStudents.isPending}
          targets={promotionTargets(allClasses.data ?? [], promoting, yearStarts)}
          targetsLoading={allClasses.isPending}
          yearNames={yearNames}
          onPromote={(body) => orgClassesApi.promote(promoting.id, body)}
          onDone={(message) => {
            setPromoting(null);
            setViewing(null);
            toast.success(message);
            refresh();
          }}
          onClose={() => setPromoting(null)}
        />
      )}
    </AreaPage>
  );
}

interface ClassCardProps {
  classRow: SchoolClassRow;
  readOnly: boolean;
  onAssign: (subject: ClassSubjectAssignment) => void;
  onUnassign: (subject: ClassSubjectAssignment) => void;
  onStudents: () => void;
  onPromote: () => void;
}

/** Một lớp: giáo viên chủ nhiệm, sĩ số, các môn của khối và giáo viên dạy. */
function ClassCard({ classRow, readOnly, onAssign, onUnassign, onStudents, onPromote }: ClassCardProps) {
  const name = classRow.name ?? '';
  const headingId = `lop-${classRow.id}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4 dsvmd:p-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="type-h3 text-on-surface">
            Lớp {name}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 type-body-s text-on-surface-variant">
            <span className="inline-flex items-center gap-2">
              Khối {classRow.grade} <LevelBadge level={classRow.schoolLevel} />
            </span>
            <span>Giáo viên chủ nhiệm: {classRow.homeroomTeacherName ?? 'chưa rõ'}</span>
            <span>
              Sĩ số <strong className="type-mono-label text-on-surface">{`${classRow.activeStudentCount}/${classRow.maxStudents}`}</strong>
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={onStudents} aria-label={`Học sinh lớp ${name}`}>
            <Icon name="users" size={16} />
            Học sinh
          </Button>
          <Button variant="secondary" size="sm" onClick={onPromote} disabled={classRow.activeStudentCount === 0} aria-label={`Lên lớp ${name}`}>
            <Icon name="arrow-up" size={16} />
            Lên lớp
          </Button>
        </div>
      </div>

      {classRow.subjects.length === 0 ? (
        <p className="type-body-s text-on-surface-variant">Khối {classRow.grade} chưa có môn học nào đang dùng.</p>
      ) : (
        <Table caption={`Phân công giảng dạy lớp ${name}`}>
          <thead>
            <tr>
              <Th>Môn học</Th>
              <Th>Giáo viên dạy</Th>
              <Th>Phân công lúc</Th>
              <Th className="text-right">Hành động</Th>
            </tr>
          </thead>
          <tbody>
            {classRow.subjects.map((subject) => (
              <Tr key={subject.gradeSubjectId}>
                <Td className="font-medium">
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {subject.subjectName}
                    {!subject.gradeSubjectIsActive && <Badge tone="neutral">Ngừng dùng</Badge>}
                  </span>
                </Td>
                <Td>{subject.teacherName ?? <span className="text-on-surface-muted">Chưa phân công</span>}</Td>
                <Td className="type-mono-label whitespace-nowrap">{subject.assignedAt ? formatDateTime(subject.assignedAt) : ''}</Td>
                <Td>
                  {!readOnly && (
                    <div className="flex justify-end gap-1">
                      {subject.assignmentId !== null ? (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Đổi giáo viên dạy ${subject.subjectName} lớp ${name}`}
                            onClick={() => onAssign(subject)}
                          >
                            <Icon name="pencil" size={18} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Bỏ phân công ${subject.subjectName} lớp ${name}`}
                            onClick={() => onUnassign(subject)}
                          >
                            <Icon name="x" size={18} />
                          </Button>
                        </>
                      ) : (
                        subject.gradeSubjectIsActive && (
                          <Button
                            variant="secondary"
                            size="sm"
                            aria-label={`Phân công giáo viên dạy ${subject.subjectName} lớp ${name}`}
                            onClick={() => onAssign(subject)}
                          >
                            <Icon name="plus" size={16} />
                            Phân công
                          </Button>
                        )
                      )}
                    </div>
                  )}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  );
}
