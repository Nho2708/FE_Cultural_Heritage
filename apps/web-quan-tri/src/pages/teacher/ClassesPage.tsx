import { MESSAGES, focusFirstInvalid, splitApiError } from '@dsvhvn/dung-chung';
import { errorMessage, type ClassRoom, type SchoolYear } from '@dsvhvn/dung-chung/api';
import {
  Badge,
  Blank,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  InlineMessage,
  LoadingState,
  Pagination,
  SearchForm,
  SelectField,
  Table,
  Td,
  TextLink,
  Th,
  Tr,
  useToast,
} from '@dsvhvn/dung-chung/ui';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { PATHS } from '../../access/screens';
import { ClassFields, LevelBadge } from '../../components/classroom/ClassFields';
import { ClassRole } from '../../components/classroom/ClassRole';
import { ClassFormDialog } from '../../components/classroom/ClassFormDialog';
import {
  CLASS_FIELDS,
  GRADE_FILTER_OPTIONS,
  LEVEL_RULE_NOTE,
  NO_OPEN_SCHOOL_YEAR,
  classBody,
  defaultSchoolYearId,
  emptyClassValues,
  schoolYearOptions,
  validateClass,
  type ClassField,
  type ClassValues,
} from '../../components/classroom/classForm';
import { AreaPage, PageHeader } from '../../components/layout/PageHeader';
import { classesApi, type ClassListQuery } from '../../lib/api/classroomEndpoints';
import { queryKeys } from '../../lib/api/queryKeys';
import { teacherSchoolYearsApi } from '../../lib/api/schoolYearEndpoints';
import { PAGE_SIZE, useListParams } from '../../lib/listParams';

// Lớp học — giáo viên. Danh sách lớp giáo viên chủ nhiệm hoặc được phân công dạy (tên lớp, khối kèm cấp học, năm học, vai trò của thầy cô
// ở lớp: chủ nhiệm hay dạy môn nào, sĩ số, số bài học, số em chưa đăng nhập lần nào); khối "Tạo lớp" ngay trên trang (tên lớp, khối, năm học
// chọn trong các năm học đang mở của trường; người tạo là giáo viên chủ nhiệm); sửa và xóa mềm ở từng dòng chỉ với lớp chủ nhiệm; lọc theo khối và năm học. Trường chưa mở năm học nào thì khối "Tạo lớp" nhắc nhờ quản trị trường. Bấm tên lớp
// mở Chi tiết lớp. Xóa lớp vô hiệu mọi học sinh đang hoạt động của lớp; lớp còn bài kiểm tra đang mở thì máy chủ không cho xóa.

const GRADE_FILTER = new Map(GRADE_FILTER_OPTIONS.map((o) => [o.value, o.label]));

interface CreateClassCardProps {
  years: readonly SchoolYear[] | undefined;
  yearsLoading: boolean;
  onCreated: (message: string | null) => void;
}

function CreateClassCard({ years, yearsLoading, onCreated }: CreateClassCardProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setValues] = useState<ClassValues>(emptyClassValues);
  const yearOptions = schoolYearOptions(years);
  // Chưa chọn năm học thì dùng năm học chọn sẵn (năm học hiện hành nếu đang mở).
  const values: ClassValues = { ...draft, schoolYearId: draft.schoolYearId || defaultSchoolYearId(years) };
  const noOpenYear = !yearsLoading && yearOptions.length === 0;
  const [errors, setErrors] = useState<Partial<Record<ClassField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const found = validateClass(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstInvalid(formRef.current);

    setSaving(true);
    try {
      const { message } = await classesApi.create(classBody(values));
      setValues((v) => ({ ...v, name: '' }));
      onCreated(message);
    } catch (err) {
      const failure = splitApiError<ClassField>(err, CLASS_FIELDS);
      setErrors(failure.fields);
      setFormError(failure.form);
      focusFirstInvalid(formRef.current);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="tao-lop" className="rounded-md border border-border bg-surface p-5 dsvmd:p-6">
      <h2 id="tao-lop" className="type-h3 text-on-surface">
        Tạo lớp
      </h2>
      <form ref={formRef} noValidate onSubmit={submit} className="mt-4 flex flex-col gap-4">
        {noOpenYear && <InlineMessage tone="warning">{NO_OPEN_SCHOOL_YEAR}</InlineMessage>}
        {formError && <InlineMessage tone="danger">{formError}</InlineMessage>}
        <div className="grid gap-4 dsvmd:grid-cols-[1fr_1.4fr_1fr_auto] dsvmd:items-start">
          <ClassFields
            values={values}
            errors={errors}
            onChange={(field, value) => setValues((v) => ({ ...v, [field]: value }))}
            yearOptions={yearOptions}
            yearsLoading={yearsLoading}
          />
          <div className="dsvmd:pt-7">
            <Button type="submit" loading={saving} disabled={noOpenYear} className="h-11 w-full dsvmd:w-auto">
              <Icon name="plus" size={16} />
              Tạo lớp
            </Button>
          </div>
        </div>
        <p className="type-body-s text-on-surface-variant">{LEVEL_RULE_NOTE}</p>
      </form>
    </section>
  );
}

export default function ClassesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { params, update, page } = useListParams();
  const keyword = params.get('tu-khoa') ?? '';
  const gradeParam = params.get('khoi') ?? '';
  const grade = GRADE_FILTER.has(gradeParam) ? gradeParam : '';
  const years = useQuery({
    queryKey: queryKeys.teacherSchoolYears,
    queryFn: () => teacherSchoolYearsApi.list().then((r) => r.data.items),
  });
  const yearParam = params.get('nam-hoc') ?? '';
  const yearId = /^\d+$/.test(yearParam) ? yearParam : '';
  const yearFilterOptions = [
    { value: '', label: 'Tất cả năm học' },
    ...(years.data ?? []).map((y) => ({ value: String(y.id), label: y.status === 'CLOSED' ? `${y.name} (đã đóng)` : y.name })),
  ];
  const query: ClassListQuery = {
    keyword,
    grade: grade === '' ? '' : Number(grade),
    schoolYearId: yearId === '' ? '' : Number(yearId),
    page,
    pageSize: PAGE_SIZE,
  };

  const list = useQuery({
    queryKey: queryKeys.classList(query),
    queryFn: () => classesApi.list(query).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const [editing, setEditing] = useState<ClassRoom | null>(null);
  const [deleting, setDeleting] = useState<ClassRoom | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.classes });

  const remove = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const { message } = await classesApi.remove(deleting.id);
      toast.success(message ?? MESSAGES.success('Xóa lớp'));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleteBusy(false);
      setDeleting(null);
      void refresh();
    }
  };

  const items = list.data?.items ?? [];
  const summary =
    list.data &&
    (list.data.totalPages <= 1
      ? `Thầy cô có ${list.data.totalItems} lớp · ${items.reduce((sum, c) => sum + c.activeStudentCount, 0)} học sinh đang hoạt động.`
      : `Thầy cô có ${list.data.totalItems} lớp.`);

  return (
    <AreaPage>
      <PageHeader title="Lớp học" description={summary} />

      <CreateClassCard
        years={years.data}
        yearsLoading={years.isPending}
        onCreated={(message) => {
          toast.success(message ?? MESSAGES.success('Tạo lớp'));
          void refresh();
        }}
      />

      <div className="flex flex-col gap-3 dsvmd:flex-row dsvmd:items-end">
        <SearchForm
          key={keyword}
          label="Tìm lớp"
          placeholder="Tên lớp"
          value={keyword}
          onSearch={(value) => update({ 'tu-khoa': value })}
        />
        <SelectField
          label="Lọc theo khối"
          name="khoi"
          value={grade}
          options={GRADE_FILTER_OPTIONS}
          onChange={(e) => update({ khoi: e.target.value })}
          containerClassName="dsvmd:w-72"
        />
        <SelectField
          label="Lọc theo năm học"
          name="nam-hoc"
          value={yearId}
          options={yearFilterOptions}
          onChange={(e) => update({ 'nam-hoc': e.target.value })}
          containerClassName="dsvmd:w-60"
        />
      </div>

      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        keyword || grade || yearId ? (
          <EmptyState
            icon="search"
            title={MESSAGES.noResults}
            action={
              <Button variant="secondary" onClick={() => update({ 'tu-khoa': null, khoi: null, 'nam-hoc': null })}>
                Bỏ bộ lọc
              </Button>
            }
          />
        ) : (
          <EmptyState icon="users" title="Thầy cô chưa có lớp nào.">
            Tạo lớp ở khối phía trên, rồi thêm học sinh vào lớp để các em có tài khoản đăng nhập.
          </EmptyState>
        )
      ) : (
        <div>
          <Table caption="Lớp học" busy={list.isFetching}>
            <thead>
              <tr>
                <Th>Tên lớp</Th>
                <Th>Khối</Th>
                <Th>Năm học</Th>
                <Th>Thầy cô ở lớp</Th>
                <Th>Sĩ số</Th>
                <Th>Số bài học</Th>
                <Th>Chưa đăng nhập lần nào</Th>
                <Th className="text-right">Hành động</Th>
              </tr>
            </thead>
            <tbody>
              {items.map((classRoom) => (
                <Tr key={classRoom.id}>
                  <Td className="font-medium">
                    <TextLink to={PATHS.classRoom(classRoom.id)}>{classRoom.name}</TextLink>
                  </Td>
                  <Td>
                    <span className="inline-flex items-center gap-2 whitespace-nowrap">
                      Khối {classRoom.grade}
                      <LevelBadge level={classRoom.schoolLevel} />
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      <span className="type-mono-label">{classRoom.schoolYear}</span>
                      {classRoom.schoolYearStatus === 'CLOSED' && <Badge tone="neutral">Đã đóng</Badge>}
                    </span>
                  </Td>
                  <Td>
                    <ClassRole classRoom={classRoom} />
                  </Td>
                  <Td className="type-mono-label">{classRoom.activeStudentCount}</Td>
                  <Td className="type-mono-label">{classRoom.lessonCount}</Td>
                  <Td>
                    {classRoom.neverLoggedInCount > 0 ? (
                      <Badge tone="warning">{`${classRoom.neverLoggedInCount} em`}</Badge>
                    ) : classRoom.activeStudentCount > 0 ? (
                      <Badge tone="neutral">0 em</Badge>
                    ) : (
                      <Blank />
                    )}
                  </Td>
                  <Td>
                    {classRoom.isHomeroom && (
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Sửa lớp ${classRoom.name}`}
                          onClick={() => setEditing(classRoom)}
                        >
                          <Icon name="pencil" size={18} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Xóa lớp ${classRoom.name}`}
                          onClick={() => setDeleting(classRoom)}
                        >
                          <Icon name="trash" size={18} />
                        </Button>
                      </div>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <Pagination
            label="lớp"
            page={list.data.page}
            pageSize={list.data.pageSize}
            totalItems={list.data.totalItems}
            totalPages={list.data.totalPages}
            onChange={(next) => update({ trang: next })}
          />
        </div>
      )}
      <p className="type-body-s text-on-surface-variant">
        Bấm tên lớp để mở Chi tiết lớp. Chỉ giáo viên chủ nhiệm sửa, xóa lớp và quản lý học sinh; lớp được phân công dạy môn thì thầy cô giao bài
        của môn đó và xem kết quả. Xóa lớp là xóa mềm; lớp còn bài kiểm tra đang mở thì không xóa được.
      </p>

      {editing && (
        <ClassFormDialog
          key={editing.id}
          classRoom={editing}
          onSaved={(_, message) => {
            setEditing(null);
            toast.success(message ?? MESSAGES.success('Lưu lớp'));
            void refresh();
          }}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Xóa lớp"
        confirmLabel="Xóa"
        tone="danger"
        confirming={deleteBusy}
        onConfirm={() => void remove()}
        onClose={() => setDeleting(null)}
      >
        {deleting && (
          <>
            <p>{MESSAGES.confirm('xóa lớp', deleting.name)}</p>
            <p className="mt-2 type-body-s">
              {deleting.activeStudentCount > 0
                ? `${deleting.activeStudentCount} học sinh đang hoạt động của lớp bị vô hiệu và không đăng nhập được nữa. `
                : ''}
              Xóa lớp là xóa mềm.
            </p>
          </>
        )}
      </ConfirmDialog>
    </AreaPage>
  );
}
