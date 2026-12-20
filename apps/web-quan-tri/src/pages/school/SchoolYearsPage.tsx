import { MESSAGES, formatPlanDate } from '@dsvhvn/dung-chung';
import { errorMessage, type SchoolYear } from '@dsvhvn/dung-chung/api';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Icon, LoadingState, Table, Td, Th, Tr, useToast } from '@dsvhvn/dung-chung/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AreaPage, PageHeader } from '../../components/layout/PageHeader';
import { SchoolYearFormDialog } from '../../components/schoolYear/SchoolYearFormDialog';
import { suggestSchoolYearName } from '../../components/schoolYear/schoolYearForm';
import { queryKeys } from '../../lib/api/queryKeys';
import { orgSchoolYearsApi } from '../../lib/api/schoolYearEndpoints';

// Năm học — quản trị trường. Bảng năm học của trường (mới nhất trước): tên, ngày bắt đầu, ngày kết thúc, số lớp, trạng thái. Thêm năm
// học (bỏ trống ngày thì lấy 05/09 và 31/05 năm sau), sửa ngày (và tên khi chưa có lớp), đóng (cần xác nhận), mở lại. Giáo viên chỉ tạo
// được lớp trong năm học đang mở; trường chưa có năm học nào thì giáo viên chưa tạo được lớp.

type DialogState = { year?: SchoolYear } | null;

export default function SchoolYearsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: queryKeys.orgSchoolYears, queryFn: () => orgSchoolYearsApi.list().then((r) => r.data.items) });
  const [dialog, setDialog] = useState<DialogState>(null);
  const [closing, setClosing] = useState<SchoolYear | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: queryKeys.orgSchoolYears });

  const setOpen = async (year: SchoolYear, open: boolean) => {
    setBusyId(year.id);
    try {
      const { message } = open ? await orgSchoolYearsApi.reopen(year.id) : await orgSchoolYearsApi.close(year.id);
      toast.success(message ?? MESSAGES.success(open ? 'Mở lại năm học' : 'Đóng năm học'));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
      setClosing(null);
      refresh();
    }
  };

  const years = list.data ?? [];
  const openCount = years.filter((y) => y.status === 'ACTIVE').length;

  return (
    <AreaPage>
      <PageHeader
        title="Năm học"
        description={
          list.data && years.length > 0
            ? `${years.length} năm học, ${openCount} năm học đang mở. Giáo viên chỉ tạo được lớp trong năm học đang mở.`
            : 'Giáo viên chỉ tạo được lớp trong năm học đang mở của trường.'
        }
        actions={
          <Button onClick={() => setDialog({})}>
            <Icon name="plus" size={16} />
            Thêm năm học
          </Button>
        }
      />

      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : years.length === 0 ? (
        <EmptyState icon="calendar" title="Trường chưa có năm học nào.">
          Thêm năm học để giáo viên tạo được lớp. Năm học mặc định bắt đầu ngày 05/09 và kết thúc ngày 31/05 năm sau.
        </EmptyState>
      ) : (
        <Table caption="Năm học" busy={list.isFetching}>
          <thead>
            <tr>
              <Th>Năm học</Th>
              <Th>Ngày bắt đầu</Th>
              <Th>Ngày kết thúc</Th>
              <Th>Số lớp</Th>
              <Th>Trạng thái</Th>
              <Th className="text-right">Hành động</Th>
            </tr>
          </thead>
          <tbody>
            {years.map((year) => (
              <Tr key={year.id}>
                <Td className="type-mono-label font-medium text-on-surface">{year.name}</Td>
                <Td className="tabular-nums">{formatPlanDate(year.startDate)}</Td>
                <Td className="tabular-nums">{formatPlanDate(year.endDate)}</Td>
                <Td className="type-mono-label tabular-nums">{year.classCount}</Td>
                <Td>
                  <Badge tone={year.status === 'ACTIVE' ? 'success' : 'neutral'}>{year.status === 'ACTIVE' ? 'Đang mở' : 'Đã đóng'}</Badge>
                </Td>
                <Td>
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon" aria-label={`Sửa năm học ${year.name}`} onClick={() => setDialog({ year })}>
                      <Icon name="pencil" size={18} />
                    </Button>
                    {year.status === 'ACTIVE' ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Đóng năm học ${year.name}`}
                        disabled={busyId === year.id}
                        onClick={() => setClosing(year)}
                      >
                        <Icon name="lock" size={18} />
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Mở lại năm học ${year.name}`}
                        disabled={busyId === year.id}
                        onClick={() => void setOpen(year, true)}
                      >
                        <Icon name="unlock" size={18} />
                      </Button>
                    )}
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}

      {dialog && (
        <SchoolYearFormDialog
          key={dialog.year?.id ?? 'moi'}
          year={dialog.year}
          suggestedName={suggestSchoolYearName(years)}
          onClose={() => setDialog(null)}
          onSaved={(_saved, message) => {
            setDialog(null);
            toast.success(message ?? MESSAGES.success(dialog.year ? 'Lưu năm học' : 'Thêm năm học'));
            refresh();
          }}
        />
      )}

      <ConfirmDialog
        open={closing !== null}
        title="Đóng năm học?"
        confirmLabel="Đóng năm học"
        confirming={busyId !== null}
        onConfirm={() => closing && void setOpen(closing, false)}
        onClose={() => setClosing(null)}
      >
        {closing && MESSAGES.confirm('đóng năm học', closing.name)} Giáo viên không tạo được lớp mới trong năm học này; các lớp đang có giữ
        nguyên. Mở lại được bất cứ lúc nào.
      </ConfirmDialog>
    </AreaPage>
  );
}
